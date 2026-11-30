// FSW CUDA kernel (PROTOCOL.md §12; non-official benchmark/parity adapter, isolated from src/gpu-backend). One thread
// simulates one configuration over the whole door, line for line with the AUTHORITATIVE TypeScript reference
// src/qqq-multi-hour-feasibility/bench/fsw.ts (same operation order, binary64; build with --fmad=false -prec-div=true
// -prec-sqrt=true -Xcompiler -ffp-contract=off). The host program reads the binary dataset and configurations written by
// bench/io.ts, times device initialisation, transfers and the kernel separately (cudaEvent), and writes the records
// (and, for the first --detail configurations, their trade ledgers) atomically (temporary file, then rename).
//
//   fsw <dataset.bin> <configs.bin> <out.bin> [--detail K] [--repeat R] [--block B] [--max-trades M]
#include <cuda_runtime.h>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#define CK(x)                                                                                    \
  do {                                                                                           \
    cudaError_t e_ = (x);                                                                        \
    if (e_ != cudaSuccess) {                                                                     \
      fprintf(stderr, "CUDA error %s at %s:%d\n", cudaGetErrorString(e_), __FILE__, __LINE__); \
      exit(3);                                                                                   \
    }                                                                                            \
  } while (0)

struct Ds {
  int nSess, firstSession, total;
  const int *N, *start, *day;
  const double *cp, *o, *h, *l, *c;
  const unsigned char *present;
  const double *rh0, *rh1, *rh2;
};

struct Cfg {
  double family, d, r, wIdx, T, S, H, carry, c, rate;
};

struct Rec {  // 72 bytes, the layout of bench/io.ts
  unsigned int trades, wins, stopExits, targetExits, timeExits, closeExits, gapExits, hashA, hashB, overflow;
  double realized, finalMarked, maxDD, heldMinutes;
};

struct Trade {  // 32 bytes
  int entryG, exitG, reason, pad;
  double entry, exit;
};

#define R_STOPGAP 1
#define R_TARGETGAP 2
#define R_TIME 3
#define R_STOP 4
#define R_TARGET 5
#define R_CLOSE 6
#define R_TIMEATCLOSE 7

__device__ __forceinline__ unsigned int fnv(unsigned int h, unsigned int w) { return (h ^ w) * 16777619u; }

__global__ void fswKernel(Ds ds, const Cfg *cfgs, int n, Rec *out, Trade *ledger, int detail, int maxTrades) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i >= n) return;
  const Cfg cf = cfgs[i];
  const double P = 100000.0;
  const int family = (int)cf.family;
  const int wIdx = (int)cf.wIdx;
  const double *rh = wIdx == 0 ? ds.rh0 : (wIdx == 1 ? ds.rh1 : ds.rh2);
  const int W = wIdx == 0 ? 30 : (wIdx == 1 ? 60 : 120);
  Rec rec;
  rec.trades = rec.wins = rec.stopExits = rec.targetExits = rec.timeExits = rec.closeExits = rec.gapExits = 0;
  rec.overflow = 0;
  rec.hashA = 2166136261u;
  rec.hashB = 0x811c9dc5u ^ 0x5bd1e995u;
  rec.heldMinutes = 0.0;
  bool holding = false, pending = false;
  double shares = 0, E = 0, stopLvl = 0, tgtLvl = INFINITY, realized = 0, peak = 0, maxDD = 0, mark = 0;
  int entryG = 0, entryDay = 0;
  Trade *myLedger = (ledger != nullptr && i < detail) ? ledger + (size_t)i * maxTrades : nullptr;

#define TRACK(m)                     \
  {                                  \
    double m_ = (m);                 \
    if (m_ > peak) peak = m_;        \
    double dd_ = peak - m_;          \
    if (dd_ > maxDD) maxDD = dd_;    \
  }

  auto closeLot = [&](double X, int s, int gExit, int reason) {
    int days = ds.day[s] - entryDay;
    double interest = P * cf.rate * (double)days / 365.0;
    double net = shares * X * (1.0 - cf.c) - P - interest;
    realized = realized + net;
    if (net - P * cf.c > 0) rec.wins++;
    if (myLedger != nullptr) {
      if ((int)rec.trades < maxTrades) {
        Trade t;
        t.entryG = entryG;
        t.exitG = gExit;
        t.reason = reason;
        t.pad = 0;
        t.entry = E;
        t.exit = X;
        myLedger[rec.trades] = t;
      } else
        rec.overflow = 1;
    }
    rec.trades++;
    rec.heldMinutes += (double)(gExit - entryG);
    if (reason == R_STOP || reason == R_STOPGAP) rec.stopExits++;
    if (reason == R_TARGET || reason == R_TARGETGAP) rec.targetExits++;
    if (reason == R_TIME || reason == R_TIMEATCLOSE) rec.timeExits++;
    if (reason == R_CLOSE) rec.closeExits++;
    if (reason == R_STOPGAP || reason == R_TARGETGAP) rec.gapExits++;
    unsigned long long eb = (unsigned long long)__double_as_longlong(E);
    unsigned long long xb = (unsigned long long)__double_as_longlong(X);
    unsigned int w[7] = {(unsigned int)entryG, (unsigned int)gExit, (unsigned int)reason, (unsigned int)(eb & 0xffffffffu),
                         (unsigned int)(eb >> 32), (unsigned int)(xb & 0xffffffffu), (unsigned int)(xb >> 32)};
    for (int k = 0; k < 7; k++) {
      rec.hashA = fnv(rec.hashA, w[k]);
      rec.hashB = fnv(rec.hashB, w[k]);
    }
    holding = false;
    TRACK(realized);
  };

  for (int s = ds.firstSession; s < ds.nSess; s++) {
    const int N = ds.N[s];
    const int g0 = ds.start[s];
    double hh = -INFINITY;
    bool armed = false, canArm = true, rebDone = true;
    double lmin = INFINITY;
    bool prevAbove = false;
    int lastEvt = -1000000;
    pending = false;
    for (int t = 0; t < N; t++) {
      const int g = g0 + t;
      if (!ds.present[g]) continue;
      const double O = ds.o[g], Hh = ds.h[g], L = ds.l[g], C = ds.c[g];
      bool entryBar = false;
      if (pending && !holding) {
        holding = true;
        pending = false;
        E = O;
        shares = P / E;
        entryG = g;
        entryDay = ds.day[s];
        realized = realized - P * cf.c;
        stopLvl = E * (1.0 - cf.S);
        tgtLvl = cf.T > 0 ? E * (1.0 + cf.T) : INFINITY;
        entryBar = true;
      }
      if (holding) {
        double X = NAN;
        int reason = 0;
        if (!entryBar) {
          if (O <= stopLvl) {
            X = O;
            reason = R_STOPGAP;
          } else if (O >= tgtLvl) {
            X = O;
            reason = R_TARGETGAP;
          } else if ((double)(g - entryG) >= cf.H) {
            X = O;
            reason = R_TIME;
          }
        }
        if (reason == 0) {
          if (L <= stopLvl) {
            X = stopLvl;
            reason = R_STOP;
          } else if (Hh >= tgtLvl) {
            X = tgtLvl;
            reason = R_TARGET;
          }
        }
        if (reason != 0) closeLot(X, s, g, reason);
      }
      if (holding) {
        double interest = P * cf.rate * (double)(ds.day[s] - entryDay) / 365.0;
        mark = realized + shares * C - P - interest;
        TRACK(mark);
      }
      bool signal = false;
      if (family == 0) {
        if (Hh > hh) hh = Hh;
        double dd = 1.0 - C / hh;
        if (armed) {
          if (L < lmin) lmin = L;
          if (!rebDone && C >= lmin * (1.0 + cf.r)) {
            signal = true;
            rebDone = true;
          }
        }
        if (!canArm && dd < cf.d * 0.5) canArm = true;
        if (canArm && t >= 15 && dd >= cf.d) {
          armed = true;
          canArm = false;
          lmin = L;
          rebDone = false;
        }
      } else if (t >= W) {
        double r = rh[g];
        if (!isnan(r)) {
          bool above = C > r;
          if (above && !prevAbove && t - lastEvt >= 30) {
            signal = true;
            lastEvt = t;
          }
          prevAbove = above;
        }
      }
      if (signal && !holding) pending = true;
    }
    pending = false;
    if (holding) {
      if ((double)(g0 + N - entryG) >= cf.H)
        closeLot(ds.cp[s], s, g0 + N, R_TIMEATCLOSE);
      else if (cf.carry == 0)
        closeLot(ds.cp[s], s, g0 + N, R_CLOSE);
    }
    if (holding) {
      double interest = P * cf.rate * (double)(ds.day[s] - entryDay) / 365.0;
      mark = realized + shares * ds.cp[s] - P - interest;
    } else
      mark = realized;
    TRACK(mark);
  }
  rec.realized = realized;
  rec.finalMarked = mark;
  rec.maxDD = maxDD;
  out[i] = rec;
}

static std::vector<char> readAll(const char *path) {
  FILE *f = fopen(path, "rb");
  if (!f) {
    fprintf(stderr, "cannot open %s\n", path);
    exit(2);
  }
  fseek(f, 0, SEEK_END);
  long n = ftell(f);
  fseek(f, 0, SEEK_SET);
  std::vector<char> b(n);
  if (n > 0 && fread(b.data(), 1, n, f) != (size_t)n) {
    fprintf(stderr, "short read %s\n", path);
    exit(2);
  }
  fclose(f);
  return b;
}

template <typename T>
static T *upload(const char *src, size_t count) {
  T *d = nullptr;
  CK(cudaMalloc(&d, count * sizeof(T) + 8));
  CK(cudaMemcpy(d, src, count * sizeof(T), cudaMemcpyHostToDevice));
  return d;
}

int main(int argc, char **argv) {
  if (argc < 4) {
    fprintf(stderr, "usage: fsw <dataset.bin> <configs.bin> <out.bin> [--detail K] [--repeat R] [--block B] [--max-trades M]\n");
    return 2;
  }
  int detail = 0, repeat = 1, block = 128, maxTrades = 4096;
  for (int a = 4; a + 1 < argc; a += 2) {
    std::string k = argv[a];
    int v = atoi(argv[a + 1]);
    if (k == "--detail") detail = v;
    else if (k == "--repeat") repeat = v;
    else if (k == "--block") block = v;
    else if (k == "--max-trades") maxTrades = v;
  }
  auto t0 = std::chrono::steady_clock::now();
  CK(cudaFree(0));  // context creation
  auto tInit = std::chrono::steady_clock::now();
  std::vector<char> dsb = readAll(argv[1]);
  std::vector<char> cfb = readAll(argv[2]);
  auto tRead = std::chrono::steady_clock::now();
  // dataset header: magic "QMHD", version, nSess, total, firstSession (5 × u32), then arrays (8-byte aligned)
  const unsigned int *hd = (const unsigned int *)dsb.data();
  if (memcmp(dsb.data(), "QMHD", 4) != 0 || hd[1] != 1) {
    fprintf(stderr, "bad dataset header\n");
    return 2;
  }
  const int nSess = hd[2], total = hd[3], firstSession = hd[4];
  size_t off = 24;
  auto take = [&](size_t bytes) {
    size_t at = off;
    off += (bytes + 7) & ~(size_t)7;
    if (off > dsb.size()) {
      fprintf(stderr, "dataset truncated\n");
      exit(2);
    }
    return dsb.data() + at;
  };
  const char *pN = take(4 * nSess), *pStart = take(4 * (nSess + 1)), *pDay = take(4 * nSess), *pCp = take(8 * nSess);
  const char *pO = take(8 * (size_t)total), *pH = take(8 * (size_t)total), *pL = take(8 * (size_t)total), *pC = take(8 * (size_t)total);
  const char *pPresent = take(total);
  const char *pR0 = take(8 * (size_t)total), *pR1 = take(8 * (size_t)total), *pR2 = take(8 * (size_t)total);
  if (memcmp(cfb.data(), "QMHC", 4) != 0) {
    fprintf(stderr, "bad configs header\n");
    return 2;
  }
  const int n = ((const unsigned int *)cfb.data())[1];
  size_t freeBefore = 0, totalMem = 0;
  CK(cudaMemGetInfo(&freeBefore, &totalMem));
  cudaEvent_t e0, e1, e2, e3;
  CK(cudaEventCreate(&e0));
  CK(cudaEventCreate(&e1));
  CK(cudaEventCreate(&e2));
  CK(cudaEventCreate(&e3));
  CK(cudaEventRecord(e0));
  Ds ds;
  ds.nSess = nSess;
  ds.firstSession = firstSession;
  ds.total = total;
  ds.N = upload<int>(pN, nSess);
  ds.start = upload<int>(pStart, nSess + 1);
  ds.day = upload<int>(pDay, nSess);
  ds.cp = upload<double>(pCp, nSess);
  ds.o = upload<double>(pO, total);
  ds.h = upload<double>(pH, total);
  ds.l = upload<double>(pL, total);
  ds.c = upload<double>(pC, total);
  ds.present = upload<unsigned char>(pPresent, total);
  ds.rh0 = upload<double>(pR0, total);
  ds.rh1 = upload<double>(pR1, total);
  ds.rh2 = upload<double>(pR2, total);
  Cfg *dCfg = upload<Cfg>(cfb.data() + 8, n);
  Rec *dOut = nullptr;
  CK(cudaMalloc(&dOut, sizeof(Rec) * (size_t)n));
  Trade *dLedger = nullptr;
  if (detail > 0) {
    if (detail > n) detail = n;
    CK(cudaMalloc(&dLedger, sizeof(Trade) * (size_t)detail * maxTrades));
  }
  CK(cudaEventRecord(e1));
  size_t freeAfter = 0;
  CK(cudaMemGetInfo(&freeAfter, &totalMem));
  float kernelMs = 0, best = 1e30f, sum = 0;
  for (int rep = 0; rep < repeat; rep++) {
    CK(cudaEventRecord(e2));
    fswKernel<<<(n + block - 1) / block, block>>>(ds, dCfg, n, dOut, dLedger, detail, maxTrades);
    CK(cudaGetLastError());
    CK(cudaEventRecord(e3));
    CK(cudaEventSynchronize(e3));
    CK(cudaEventElapsedTime(&kernelMs, e2, e3));
    sum += kernelMs;
    if (kernelMs < best) best = kernelMs;
  }
  float h2dMs = 0;
  CK(cudaEventElapsedTime(&h2dMs, e0, e1));
  std::vector<Rec> out(n);
  std::vector<Trade> led((size_t)detail * maxTrades);
  auto tD0 = std::chrono::steady_clock::now();
  CK(cudaMemcpy(out.data(), dOut, sizeof(Rec) * (size_t)n, cudaMemcpyDeviceToHost));
  if (detail > 0) CK(cudaMemcpy(led.data(), dLedger, sizeof(Trade) * led.size(), cudaMemcpyDeviceToHost));
  auto tD1 = std::chrono::steady_clock::now();
  std::string tmp = std::string(argv[3]) + ".tmp";
  FILE *f = fopen(tmp.c_str(), "wb");
  if (!f) {
    fprintf(stderr, "cannot write %s\n", tmp.c_str());
    return 2;
  }
  unsigned int hdr[4] = {0x52484d51u /* "QMHR" */, (unsigned int)n, (unsigned int)detail, (unsigned int)maxTrades};
  fwrite(hdr, 4, 4, f);
  fwrite(out.data(), sizeof(Rec), n, f);
  if (detail > 0) fwrite(led.data(), sizeof(Trade), led.size(), f);
  fclose(f);
  if (rename(tmp.c_str(), argv[3]) != 0) {
    fprintf(stderr, "rename failed\n");
    return 2;
  }
  auto tEnd = std::chrono::steady_clock::now();
  cudaDeviceProp prop;
  CK(cudaGetDeviceProperties(&prop, 0));
  char uuid[64];
  {
    const unsigned char *u = (const unsigned char *)prop.uuid.bytes;
    snprintf(uuid, sizeof uuid, "GPU-%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x", u[0], u[1], u[2], u[3], u[4], u[5], u[6], u[7], u[8], u[9],
             u[10], u[11], u[12], u[13], u[14], u[15]);
  }
  auto ms = [](auto a, auto b) { return std::chrono::duration<double, std::milli>(b - a).count(); };
  printf("{\"configs\":%d,\"repeat\":%d,\"block\":%d,\"detail\":%d,\"device\":\"%s\",\"uuid\":\"%s\",\"initMs\":%.3f,\"readMs\":%.3f,\"h2dAllocMs\":%.3f,"
         "\"kernelMsBest\":%.3f,\"kernelMsMean\":%.3f,\"d2hMs\":%.3f,\"writeMs\":%.3f,\"processMs\":%.3f,\"deviceBytesUsed\":%zu,\"deviceTotalBytes\":%zu}\n",
         n, repeat, block, detail, prop.name, uuid, ms(t0, tInit), ms(tInit, tRead), h2dMs, best, sum / repeat, ms(tD0, tD1), ms(tD1, tEnd), ms(t0, tEnd),
         freeBefore - freeAfter, totalMem);
  return 0;
}
