// MSD1-A04C runner (NON-OFFICIAL CPU diagnostic; GPU_POLICY_PURPOSE=diagnostic). PROTOCOL.md §6–§11.
//   plan                         write MANIFEST.json (deterministic; before the freeze)
//   freeze                       seal results/protocol-freeze.json (protocol, manifest, adoption, brief, code digest)
//   run --stage B0               baseline identity: 168 S0 fold runs + 30 capped runs vs the sealed A03/A04 records
//   run --stage T --cut C        training replays of every bank configuration of every pool (training door only)
//   select --cut C               the selectors on the sealed T record (no evaluation)
//   run --stage O --cut C        outer replays of the selected configurations
//   run --stage F --cut C        flat-boundary diagnostic of S0 (fundFrom = the slice's first session)
//   run --stage N10 --cut C      near-equivalent dispersion (one-book, A01's robust ordering, 10 distinct ledgers)
//   run --stage R                repeatability sample (fresh process; recompute and compare)
//   chain                        every arm's chains (legacy label, three-cap diagnostic, $35k, cash-inclusive)
//   audit                        the historical baselines from sealed A03/A04/A04B records (no replay)
//   status | verify
// Every replay is counted in results/ledger.jsonl; a stage refuses to start when it would cross 5,000 replays or 8 h.
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { textOf } from '../multi-security-d1-pool/records.ts';
import {
  A04C_DOORS,
  ACTIVE_UNIVERSE,
  CAP_GRID,
  type Cut,
  DENYLIST,
  FOLDS,
  LIMITS,
  MAX_REPLAYS,
  MAX_REPLAY_SECONDS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  ROLE_BANK,
  a04cDir,
  a04cResults,
  adoptionFileA04C,
  briefFileA04C,
  foldOf,
  freezeFileA04C,
  manifestFileA04C,
  protocolFileA04C,
  repoRoot,
  storage
} from './context.ts';
import { openA04CPoolDoor, poolsA04C, releaseDoorsA04C } from './doors.ts';
import { evidenceA01, holderOf, qualificationFilesA01, selectionFileA01, sliceFileA01 } from './bank.ts';
import { type Config, primaryConfig, roleConfig, s3Config, s3Order, lastTrainingYear, worstYearOf } from './configs.ts';
import { outer, train } from './replay.ts';
import { chainOfRows } from './chains.ts';
import { type Choice, type TrainEntry, assertTrainingRecord, poolChoices, uChoice } from './select.ts';
import {
  appendLedger,
  assertCommitted,
  codeDigestA04C,
  codeFilesA04C,
  guardBudget,
  headCommit,
  isCommitted,
  ledgerTotals,
  readSealedA04C,
  readSealedAny,
  rel,
  sealA04C,
  sealTextA04C,
  sha256File,
  verifySealsA04C
} from './records.ts';
import { candidateId } from '../d1-pools/config.ts';
import { poolCandidateOf } from '../multi-security-d1-pool-a03/candidates.ts';
import * as Space from '../multi-security-d1-pool/space.ts';
import { topologyA04C } from './doors.ts';

assertNonOfficialCpuRun('src/multi-security-d1-pool-a04c/main.ts');

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const r2 = (x: number) => Math.round(x * 100) / 100;
const CUTS: Cut[] = ['C19', 'C21', 'C23'];
const a03Dir = path.join(repoRoot, 'research/multi-security-d1-pool/assignment03');
const a04Dir = path.join(repoRoot, 'research/multi-security-d1-pool/assignment04');
const a03Record = (pool: string, cut: Cut) =>
  path.join(a03Dir, 'results/S5-CH', `a03-S5CH-${pool.replace(/\+/g, '.')}-${foldOf(cut).outer}-${cut}.json`);
const a04Record = (pool: string, cut: Cut) =>
  path.join(a04Dir, 'results/S2-CH', `a04-S2CH-${pool.replace(/\+/g, '.')}-${foldOf(cut).outer}-${cut}.json`);
const out = (...p: string[]) => path.join(a04cResults, ...p);
const labelOf = (cut: Cut) => `${cut}:fold primaries`;

// ----- guards -----
const freeGiB = () => {
  const s = fs.statfsSync(repoRoot);

  return (s.bavail * s.bsize) / 2 ** 30;
};

const guard = (planned: number) => {
  try {
    guardBudget(planned);
  } catch (e) {
    console.error(`STOP: ${(e as Error).message}`);
    process.exit(3);
  }

  const g = freeGiB();

  if (g <= storage.reserveGiB) {
    console.error(`STOP: ${g.toFixed(1)} GiB free ≤ the ${storage.reserveGiB} GiB reserve`);
    process.exit(4);
  }
  if (g < storage.warnGiB) console.warn(`WARN: ${g.toFixed(1)} GiB free < ${storage.warnGiB} GiB`);
};

const requireFreeze = () => {
  if (!fs.existsSync(freezeFileA04C)) throw new Error('the protocol is not frozen (run freeze first)');

  const f = readSealedA04C<{ protocolSha256: string; manifestSha256: string; codeDigest: string }>(freezeFileA04C);

  if (sha256File(protocolFileA04C) !== f.protocolSha256) throw new Error('PROTOCOL.md changed since the freeze');
  if (sha256File(manifestFileA04C) !== f.manifestSha256) throw new Error('MANIFEST.json changed since the freeze');

  const digest = codeDigestA04C();
  const amendDir = out('amendments');
  const amended = fs.existsSync(amendDir)
    ? fs
        .readdirSync(amendDir)
        .filter((x) => x.endsWith('.json'))
        .map((x) => readSealedA04C<{ codeDigest?: string }>(path.join(amendDir, x)).codeDigest)
    : [];

  if (digest !== f.codeDigest && !amended.includes(digest))
    throw new Error('the A04C code changed since the freeze (a sealed code amendment is required)');
  if (!isCommitted(freezeFileA04C)) throw new Error('the freeze record is not committed');
  requireStandardAdoption(a04cDir, { repoRoot });
  return f;
};

const timed = async <T>(stage: string, unit: string, planned: number, body: (count: () => void) => Promise<T>) => {
  guard(planned);

  let n = 0;
  const t0 = performance.now();
  let failed = 0;

  try {
    return await body(() => n++);
  } catch (e) {
    failed = 1;
    throw e;
  } finally {
    appendLedger({
      stage,
      unit,
      replays: n,
      seconds: r2((performance.now() - t0) / 1000),
      ...(failed ? { failed } : {})
    });
  }
};

// ----- the plan (MANIFEST.json) -----
const configsOf = (cut: Cut, symbols: string[]) => {
  const roles = ROLE_BANK.map((r) => roleConfig(cut, symbols, r));
  const caps = [null, ...CAP_GRID].map((n) => primaryConfig(cut, symbols, n));
  const s3 = s3Config(cut, symbols);

  return { roles, caps, s3 };
};

// A01's robust ordering over the qualified members (select.ts robustOrder: qualified first, selection robust net, centre BD,
// centre DD, centre PL, id, label), the first ten distinct funded-lot signatures
const n10Of = (cut: Cut, sym: string) => {
  const q = evidenceA01(cut, sym).filter((e) => e.qualified);
  const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
  const cs = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const o = [...q].sort(
    (a, b) =>
      cmp(b.select.robust, a.select.robust) ||
      cmp(a.envelope.centre.bankedDdLiquidation, b.envelope.centre.bankedDdLiquidation) ||
      cmp(a.centre.dd, b.centre.dd) ||
      cmp(a.envelope.centre.principalLossLiquidation, b.envelope.centre.principalLossLiquidation) ||
      cs(a.id, b.id) ||
      cs(a.label, b.label)
  );
  const seen = new Set<string>();
  const outE = [];

  for (const e of o) {
    if (seen.has(e.centre.signature)) continue;
    seen.add(e.centre.signature);
    outE.push(e);
    if (outE.length === 10) break;
  }
  return outE;
};

const b0CapSample = () => {
  const pools = poolsA04C().sort((a, b) => a.size - b.size || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  return CAP_GRID.flatMap((n, j) => CUTS.map((cut, c) => ({ pool: pools[(7 * j + 19 * c) % 56]!.key, cut, cap: n })));
};

const repeatSample = () => {
  const pools = poolsA04C().sort((a, b) => a.size - b.size || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const pick = (k: number, salt: number) => pools[(k * 13 + salt) % 56]!.key;

  return {
    B0: Array.from({ length: 10 }, (_, k) => ({ pool: pick(k, 3), cut: CUTS[k % 3]! })),
    T: Array.from({ length: 10 }, (_, k) => ({
      pool: pick(k, 29),
      cut: CUTS[(k + 1) % 3]!,
      bank: k % 2 ? `cap:${CAP_GRID[k % 10]}` : `role:${ROLE_BANK[k % 5]}`
    })),
    O: 'the first 10 outer records of results/O/<cut>.json in (cut, key) order'
  };
};

const plan = () => {
  const pools = poolsA04C();
  const inputs: { file: string; sha256: string }[] = [];
  const add = (f: string) => inputs.push({ file: rel(f), sha256: sha256File(f) });

  add(path.join(repoRoot, 'research/multi-security-d1-pool/data/DOOR_PINS.json'));
  for (const cut of CUTS)
    for (const s of ACTIVE_UNIVERSE) {
      add(selectionFileA01(cut, s));
      for (const f of qualificationFilesA01(cut, s)) add(f);
      add(sliceFileA01(cut, s));
    }
  for (const p of pools)
    for (const cut of CUTS) {
      add(a03Record(p.key, cut));
      add(a04Record(p.key, cut));
    }
  add(path.join(a03Dir, 'results/chronology/chronology.json'));
  add(path.join(a04Dir, 'results/chronology/chronology.json'));
  add(path.join(repoRoot, 'research/multi-security-d1-pool/assignment04b/analysis/folds.csv'));

  const bank = CUTS.map((cut) => ({
    cut,
    door: foldOf(cut).train,
    symbols: Object.fromEntries(
      ACTIVE_UNIVERSE.map((s) => {
        const ev = evidenceA01(cut, s);
        const q = ev.filter((e) => e.qualified);
        const s3 = s3Order(q, lastTrainingYear(cut))[0]!;

        return [
          s,
          {
            members: ev.length,
            qualified: q.length,
            roles: Object.fromEntries(
              ROLE_BANK.map((r) => {
                const h = holderOf(cut, s, r);

                return [r, h ? { label: h.label, id: h.id, cell: h.cell } : null];
              })
            ),
            s3: {
              label: s3.label,
              id: s3.id,
              cell: s3.cell,
              worstYear: worstYearOf(s3, lastTrainingYear(cut)),
              selectRobust: s3.select.robust
            },
            n10: n10Of(cut, s).map((e) => ({
              label: e.label,
              id: e.id,
              cell: e.cell,
              selectRobust: e.select.robust,
              signature: e.centre.signature
            }))
          }
        ];
      })
    )
  }));

  let trainDistinct = 0;
  const configs = CUTS.flatMap((cut) =>
    pools.map((p) => {
      const c = configsOf(cut, p.symbols);
      const all = [...c.roles, ...c.caps, c.s3].filter(Boolean) as Config[];
      const ids = new Set(all.map((x) => x.id));

      trainDistinct += ids.size;
      return {
        cut,
        pool: p.key,
        entries: all.map((x) => ({ key: x.key, bank: x.bank, id: x.id })),
        unavailable: [...ROLE_BANK.filter((_r, i) => !c.roles[i]).map((r) => `role:${r}`), ...(c.s3 ? [] : ['s3'])],
        distinct: ids.size
      };
    })
  );
  const choose = (n: number, k: number): number => (k === 0 ? 1 : (n * choose(n - 1, k - 1)) / k);
  const m = {
    kind: `${PROTOCOL_ID} ${PROTOCOL_VERSION} manifest (deterministic; written before the freeze)`,
    t: new Date().toISOString(),
    universe: { active: ACTIVE_UNIVERSE, denylist: DENYLIST, maxBooks: 5 },
    enumeration: {
      pools: pools.length,
      bySize: Object.fromEntries([2, 3, 4, 5].map((k) => [k, pools.filter((p) => p.size === k).length])),
      byCategory: Object.fromEntries(
        ['neither', 'VGT only', 'GDX only', 'both'].map((c) => [c, pools.filter((p) => p.category === c).length])
      ),
      threeRoleCombinationsPerCutoff: [2, 3, 4, 5].map((k) => choose(6, k) * 3 ** k),
      threeRoleCombinationsTotalPerCutoff: [2, 3, 4, 5].reduce((a, k) => a + choose(6, k) * 3 ** k, 0),
      note: 'enumeration check only (brief §1.1); the full 3-role combinations are not run (PROTOCOL.md §5)'
    },
    doors: A04C_DOORS,
    folds: FOLDS,
    capGrid: CAP_GRID,
    roleBank: ROLE_BANK,
    limits: LIMITS,
    budget: { maxReplays: MAX_REPLAYS, maxReplaySeconds: MAX_REPLAY_SECONDS },
    pools,
    bank,
    configs,
    planned: {
      pilot: 18,
      B0: 168 + 30,
      T: trainDistinct,
      O: '≤ 675 (the selected configurations not already replayed)',
      F: 168,
      N10: CUTS.length * ACTIVE_UNIVERSE.length * 10,
      R: 30
    },
    b0Cap: b0CapSample(),
    repeat: repeatSample(),
    inputs
  };

  fs.writeFileSync(manifestFileA04C, `${JSON.stringify(m, null, 1)}\n`);
  console.log(
    JSON.stringify({
      manifest: rel(manifestFileA04C),
      sha256: sha256File(manifestFileA04C),
      trainDistinct,
      inputs: inputs.length
    })
  );
};

const freeze = () => {
  if (fs.existsSync(freezeFileA04C)) throw new Error('already frozen');
  for (const f of [
    protocolFileA04C,
    manifestFileA04C,
    adoptionFileA04C,
    briefFileA04C,
    ...codeFilesA04C().map((x) => path.join(repoRoot, x))
  ])
    if (!isCommitted(f)) throw new Error(`${rel(f)} is not committed unchanged`);
  requireStandardAdoption(a04cDir, { repoRoot });

  const v = {
    kind: `${PROTOCOL_ID} ${PROTOCOL_VERSION} protocol freeze (before any new scored comparison)`,
    t: new Date().toISOString(),
    head: headCommit(),
    protocolSha256: sha256File(protocolFileA04C),
    manifestSha256: sha256File(manifestFileA04C),
    adoptionSha256: sha256File(adoptionFileA04C),
    briefSha256: sha256File(briefFileA04C),
    codeDigest: codeDigestA04C(),
    codeFiles: codeFilesA04C(),
    replaysBefore: ledgerTotals(),
    note: 'the only replays before the freeze are the pilot (identity and timing of known fold configurations; no selector scored)'
  };

  sealA04C(freezeFileA04C, v, 'freeze');
  console.log(
    JSON.stringify({ frozen: v.t, protocol: v.protocolSha256, manifest: v.manifestSha256, code: v.codeDigest })
  );
};

// ----- B0: baseline identity -----
interface A03Rec {
  row: Record<string, unknown> & { id: string };
  wholeRun: { net: number; envelope: Record<string, number> };
}
interface A04Rec {
  arms: {
    arm: string;
    id: string;
    row: Record<string, unknown>;
    wholeRun: { net: number; envelope: Record<string, number> };
    figures: { detailHash: string };
  }[];
}

const identity = (
  o: ReturnType<typeof outer>,
  sealedRow: Record<string, unknown>,
  sealedWhole: { net: number; envelope: Record<string, number> },
  hash: string | null
) => {
  const envKeys = ['bankedDdLiquidation', 'principalLossLiquidation', 'bankedDdMarked', 'principalLossMarked'] as const;
  const fields = Object.keys(sealedRow).filter(
    (k) => textOf((o.row as Record<string, unknown>)[k]) !== textOf(sealedRow[k])
  );

  return {
    id: o.id === sealedRow.id,
    row: fields.length === 0,
    rowFieldsDiffering: fields,
    wholeRunNet: o.wholeRun.net === sealedWhole.net,
    envelope: envKeys.every((k) => o.wholeRun.envelope[k] === sealedWhole.envelope[k]),
    detailHash: hash === null ? null : o.detailHash === hash
  };
};
const identityOk = (x: ReturnType<typeof identity>) =>
  x.id && x.row && x.wholeRunNet && x.envelope && x.detailHash !== false;

const runB0 = async () => {
  requireFreeze();

  const pools = poolsA04C();
  let mismatches = 0;

  for (const cut of CUTS) {
    const file = out('B0', `${cut}.json`);

    if (fs.existsSync(file)) {
      console.log(`skip B0 ${cut}: sealed`);
      continue;
    }

    const fold = foldOf(cut);
    const rows = await timed('B0', `B0-S0 ${cut}`, pools.length, async (count) => {
      const res = [];

      for (const p of pools) {
        const cfg = primaryConfig(cut, p.symbols, null);
        const { door } = await openA04CPoolDoor(p.symbols, fold.outer, `A04C B0 ${cut} ${p.key} (non-official)`);
        const o = outer(door, cfg.candidate, fold, labelOf(cut), {}, true);

        count();

        const a03 = readSealedAny<A03Rec>(a03Record(p.key, cut));
        const a04 = readSealedAny<A04Rec>(a04Record(p.key, cut)).arms.find((a) => a.arm === 'OFF')!;
        const idA03 = identity(o, a03.row, a03.wholeRun, null);
        const idA04 = identity(o, a04.row, a04.wholeRun, a04.figures.detailHash);
        const ok = identityOk(idA03) && identityOk(idA04);

        if (!ok) mismatches++;
        res.push({
          key: cfg.key,
          pool: p.key,
          cut,
          members: cfg.members,
          identity: { a03: idA03, a04: idA04, ok },
          outer: o
        });
      }
      return res;
    });

    sealA04C(
      file,
      {
        kind: 'MSD1-A04C B0 baseline identity (S0 fold runs; non-official CPU)',
        t: new Date().toISOString(),
        cut,
        door: fold.outer,
        mismatches: rows.filter((r) => !r.identity.ok).length,
        rows
      },
      `B0 ${cut}`
    );
    releaseDoorsA04C();
    console.log(`B0 ${cut}: ${rows.length} rows, ${rows.filter((r) => !r.identity.ok).length} mismatches`);
  }

  const capFile = out('B0', 'cap.json');

  if (!fs.existsSync(capFile)) {
    const sample = b0CapSample();
    const rows = await timed('B0', 'B0-CAP', sample.length, async (count) => {
      const res = [];

      for (const s of sample) {
        const p = poolsA04C().find((x) => x.key === s.pool)!;
        const fold = foldOf(s.cut);
        const cfg = primaryConfig(s.cut, p.symbols, s.cap);
        const { door } = await openA04CPoolDoor(
          p.symbols,
          fold.outer,
          `A04C B0-CAP ${s.cut} ${p.key} ${s.cap} (non-official)`
        );
        const o = outer(door, cfg.candidate, fold, labelOf(s.cut), {}, true);

        count();

        const a04 = readSealedAny<A04Rec>(a04Record(p.key, s.cut)).arms.find((a) => a.arm === `common:${s.cap}`)!;
        const id = identity(o, a04.row, a04.wholeRun, a04.figures.detailHash);

        if (!identityOk(id)) mismatches++;
        res.push({ key: cfg.key, pool: p.key, cut: s.cut, cap: s.cap, identity: { a04: id, ok: identityOk(id) } });
      }
      return res;
    });

    sealA04C(
      capFile,
      {
        kind: 'MSD1-A04C B0-CAP identity (capped fold runs vs A04 S2-CH; non-official CPU)',
        t: new Date().toISOString(),
        mismatches: rows.filter((r) => !r.identity.ok).length,
        rows
      },
      'B0 cap'
    );
    releaseDoorsA04C();
  }

  const all = [
    ...CUTS.map((c) => readSealedA04C<{ mismatches: number }>(out('B0', `${c}.json`)).mismatches),
    readSealedA04C<{ mismatches: number }>(capFile).mismatches
  ];
  const total = all.reduce((a, x) => a + x, 0);

  console.log(`B0: ${total} mismatches in the sealed records (this process: ${mismatches})`);
  if (total) {
    console.error('STOP: the baseline identity failed (PROTOCOL.md §6)');
    process.exit(2);
  }
};

const requireB0 = () => {
  for (const f of [...CUTS.map((c) => out('B0', `${c}.json`)), out('B0', 'cap.json')]) {
    if (readSealedA04C<{ mismatches: number }>(f).mismatches !== 0)
      throw new Error(`${rel(f)}: the baseline identity failed`);
    assertCommitted(f);
  }
};

// ----- T: training replays -----
const runT = async (cut: Cut) => {
  requireFreeze();
  requireB0();

  const file = out('T', `${cut}.json`);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed (never rerun)`);

  const fold = foldOf(cut);
  const pools = poolsA04C();
  const work = pools.map((p) => {
    const c = configsOf(cut, p.symbols);

    return { p, all: [...c.roles, ...c.caps, c.s3].filter(Boolean) as Config[] };
  });
  const planned = work.reduce((a, w) => a + new Set(w.all.map((x) => x.id)).size, 0);
  const entries = await timed('T', `T ${cut}`, planned, async (count) => {
    const res: TrainEntry[] = [];

    for (const w of work) {
      const { door } = await openA04CPoolDoor(
        w.p.symbols,
        fold.train,
        `A04C T ${cut} ${w.p.key} (training door; non-official)`
      );
      const byId = new Map<string, ReturnType<typeof train>>();

      for (const c of w.all) {
        let m = byId.get(c.id);

        if (!m) {
          m = train(door, c.candidate);
          count();
          byId.set(c.id, m);
        }
        if (m.end !== fold.boundary)
          throw new Error(`${cut} ${w.p.key}: the training door ends ${m.end}, not ${fold.boundary}`);
        res.push({
          key: c.key,
          cut,
          pool: c.pool,
          bank: c.bank,
          cap: c.cap,
          id: c.id,
          size: w.p.size,
          members: c.members,
          metrics: m
        });
      }
    }
    return res;
  });

  sealA04C(
    file,
    {
      kind: 'MSD1-A04C T training replays (training door only; non-official CPU)',
      t: new Date().toISOString(),
      cut,
      door: fold.train,
      boundary: fold.boundary,
      replays: planned,
      entries
    },
    `T ${cut}`
  );
  releaseDoorsA04C();
  console.log(`T ${cut}: ${entries.length} entries, ${planned} replays`);
};

// ----- select (no evaluation) -----
const choiceRow = (c: Choice) => ({
  arm: c.arm,
  cut: c.cut,
  pool: c.pool,
  abstain: c.chosen === null,
  key: c.chosen?.key ?? null,
  id: c.chosen?.id ?? null,
  bank: c.chosen?.bank ?? null,
  cap: c.chosen?.cap ?? null,
  members: c.chosen?.members ?? [],
  score: c.chosen ? c.chosen.metrics.net : null,
  gate: c.chosen ? c.chosen.metrics.gate : null,
  candidates: c.candidates,
  eligible: c.eligible,
  reason: c.reason
});

const runSelect = (cut: Cut) => {
  const f = requireFreeze();
  const tFile = out('T', `${cut}.json`);

  assertCommitted(tFile);

  const file = out('selection', `${cut}.json`);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  const T = readSealedA04C<{ door: string; entries: TrainEntry[] }>(tFile);

  for (const e of T.entries) assertTrainingRecord(cut, e.metrics.door);

  const pools = poolsA04C();
  const choices = [...pools.flatMap((p) => poolChoices(cut, p.key, T.entries)), uChoice(cut, T.entries)];
  const fold = foldOf(cut);
  const pins = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'research/multi-security-d1-pool/data/DOOR_PINS.json'), 'utf8')
  );
  const latest = Object.fromEntries(ACTIVE_UNIVERSE.map((s) => [s, pins.symbols[s].doors[fold.train].lastRowUtc]));
  const rows = choices.map(choiceRow);
  const rec = {
    kind: 'MSD1-A04C selection (no evaluation; inputs: the sealed T record of the training door only)',
    t: new Date().toISOString(),
    cut,
    trainingDoor: fold.train,
    boundary: fold.boundary,
    latestTrainingRowUtc: latest,
    tRecord: { file: rel(tFile), sha256: sha256File(tFile) },
    policyHash: { protocolSha256: f.protocolSha256, codeDigest: f.codeDigest },
    rows
  };
  const csv = [
    'cut,arm,pool,abstain,key,id,bank,cap,score,gate_pass,candidates,eligible,reason,training_door,latest_training_row_utc,protocol_sha256,code_digest',
    ...rows.map((r) =>
      [
        cut,
        r.arm,
        r.pool,
        r.abstain,
        r.key ?? '',
        r.id ?? '',
        r.bank ?? '',
        r.cap ?? '',
        r.score ?? '',
        r.gate ? r.gate.pass : '',
        r.candidates,
        r.eligible,
        `"${r.reason.replace(/"/g, "'")}"`,
        fold.train,
        Object.values(latest).sort().at(-1),
        f.protocolSha256,
        f.codeDigest
      ].join(',')
    )
  ].join('\n');

  sealA04C(file, rec, `selection ${cut}`);
  sealTextA04C(out('selection', `selection-${cut}.csv`), `${csv}\n`, `selection ${cut} csv`);
  console.log(`selection ${cut}: ${rows.length} choices, ${rows.filter((r) => r.abstain).length} abstentions`);
};

// ----- O: outer replays of the selected configurations -----
const configOfKey = (
  cut: Cut,
  key: string,
  members: TrainEntry['members'],
  cap: number | null,
  symbols: string[]
): Config => {
  // rebuild from the sealed members (labels / ids) through the bank, never from a later record
  const [, , bank] = key.split('|');
  let c: Config | null = null;

  if (bank!.startsWith('role:')) c = roleConfig(cut, symbols, bank!.slice(5) as never);
  else if (bank!.startsWith('cap:')) c = primaryConfig(cut, symbols, cap);
  else if (bank === 's3') c = s3Config(cut, symbols);
  if (!c || c.members.map((m) => m.id).join() !== members.map((m) => m.id).join())
    throw new Error(`${key}: cannot rebuild the selected configuration`);
  return c;
};

const runO = async (cut: Cut) => {
  requireFreeze();

  const sFile = out('selection', `${cut}.json`);

  assertCommitted(sFile);

  const file = out('O', `${cut}.json`);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  const S = readSealedA04C<{ rows: ReturnType<typeof choiceRow>[] }>(sFile);
  const B0 = readSealedA04C<{ rows: { key: string; outer: { id: string } }[] }>(out('B0', `${cut}.json`));
  const done = new Set(B0.rows.map((r) => r.outer.id));
  const want = new Map<string, ReturnType<typeof choiceRow>>();

  for (const r of S.rows)
    if (!r.abstain && ['S1', 'S2u', 'S3u', 'S4', 'U'].includes(r.arm) && !done.has(r.id!) && !want.has(r.id!))
      want.set(r.id!, r);

  const fold = foldOf(cut);
  const rows = await timed('O', `O ${cut}`, want.size, async (count) => {
    const res = [];

    for (const r of [...want.values()].sort((a, b) => (a.key! < b.key! ? -1 : 1))) {
      const pool = r.key!.split('|')[1]!;
      const symbols = pool.split('+');
      const c = configOfKey(cut, r.key!, r.members, r.cap, symbols);

      if (c.id !== r.id) throw new Error(`${r.key}: rebuilt id ${c.id} ≠ the sealed ${r.id}`);

      const { door } = await openA04CPoolDoor(symbols, fold.outer, `A04C O ${cut} ${r.key} (outer; non-official)`);
      const o = outer(door, c.candidate, fold, `${cut}:${c.bank}`, {}, c.cap !== null);

      count();

      // a capped fold-primary configuration is one of A04's sealed S2-CH arms: check it (id, chain row, detail hash)
      let a04 = null;

      if (c.bank.startsWith('cap:') && c.cap !== null) {
        const arm = readSealedAny<A04Rec>(a04Record(pool, cut)).arms.find((a) => a.arm === `common:${c.cap}`)!;
        const id = identity(
          { ...o, row: { ...o.row, label: arm.row.label as string } },
          arm.row,
          arm.wholeRun,
          arm.figures.detailHash
        );

        a04 = { ...id, ok: identityOk(id) };
        if (!a04.ok)
          throw new Error(`${r.key}: the outer replay differs from A04's sealed arm (${JSON.stringify(id)})`);
      }
      res.push({
        key: c.key,
        pool,
        id: c.id,
        bank: c.bank,
        cap: c.cap,
        members: c.members,
        a04Identity: a04,
        outer: o
      });
    }
    return res;
  });

  sealA04C(
    file,
    {
      kind: 'MSD1-A04C O outer replays of the selected configurations (non-official CPU)',
      t: new Date().toISOString(),
      cut,
      door: fold.outer,
      selection: { file: rel(sFile), sha256: sha256File(sFile) },
      rows
    },
    `O ${cut}`
  );
  releaseDoorsA04C();
  console.log(`O ${cut}: ${rows.length} outer replays`);
};

// ----- F: flat-boundary diagnostic -----
const runF = async (cut: Cut) => {
  requireFreeze();
  requireB0();

  const file = out('F', `${cut}.json`);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  const fold = foldOf(cut);
  const pools = poolsA04C();
  const rows = await timed('F', `F ${cut}`, pools.length, async (count) => {
    const res = [];

    for (const p of pools) {
      const cfg = primaryConfig(cut, p.symbols, null);
      const { door } = await openA04CPoolDoor(
        p.symbols,
        fold.outer,
        `A04C F ${cut} ${p.key} (outer, flat boundary; non-official)`
      );
      const o = outer(door, cfg.candidate, fold, `${cut}:fold primaries (flat boundary)`, { fundFrom: fold.slice[0] });

      count();
      if (o.row.boundaryEquity !== 0) throw new Error(`${cut} ${p.key}: a funded lot before the slice under fundFrom`);
      res.push({ key: cfg.key, pool: p.key, id: cfg.id, outer: o });
    }
    return res;
  });

  sealA04C(
    file,
    {
      kind: 'MSD1-A04C F flat-boundary diagnostic (fundFrom = the slice start; non-official CPU; never the legacy label)',
      t: new Date().toISOString(),
      cut,
      door: fold.outer,
      rows
    },
    `F ${cut}`
  );
  releaseDoorsA04C();
  console.log(`F ${cut}: ${rows.length}`);
};

// ----- N10: near-equivalent dispersion (one-book) -----
const runN10 = async (cut: Cut) => {
  requireFreeze();
  requireB0();

  const file = out('N10', `${cut}.json`);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  const fold = foldOf(cut);
  const rows = await timed('N10', `N10 ${cut}`, ACTIVE_UNIVERSE.length * 10, async (count) => {
    const res = [];

    for (const s of ACTIVE_UNIVERSE) {
      const slice = readSealedAny<{
        rows: { label: string; boundaryEquity: number; sliceNet: number; sliceDd: number; roles: string[] }[];
      }>(sliceFileA01(cut, s));
      const { door } = await openA04CPoolDoor([s], fold.outer, `A04C N10 ${cut} ${s} (outer, one-book; non-official)`);
      const topo = topologyA04C([s]);

      for (const [rank, e] of n10Of(cut, s).entries()) {
        const cand = poolCandidateOf(topo, [{ symbol: s, cfg: Space.canonicalCfg(e.cfg) }]);
        const o = outer(door, cand, fold, `${cut}:${s}:N10#${rank + 1}`);

        count();

        const a01 = slice.rows.find((x) => x.label === e.label) ?? null;

        res.push({
          symbol: s,
          rank: rank + 1,
          label: e.label,
          memberId: e.id,
          id: candidateId(cand),
          cell: e.cell,
          training: {
            selectRobust: e.select.robust,
            centreNet: e.centre.net,
            centreDd: e.centre.dd,
            lots: e.centre.lots,
            worstYear: worstYearOf(e, lastTrainingYear(cut))
          },
          slice: {
            net: o.slice.net,
            markedDd: o.slice.markedDd,
            bankedDdLiq: o.slice.bankedDdLiq,
            principalLossLiq: o.slice.principalLossLiq,
            lots: o.slice.lots,
            boundaryEquity: o.row.boundaryEquity
          },
          a01Slice: a01
            ? {
                identical:
                  a01.sliceNet === o.slice.net &&
                  a01.sliceDd === o.slice.markedDd &&
                  a01.boundaryEquity === o.row.boundaryEquity,
                roles: a01.roles
              }
            : null
        });
      }
    }
    return res;
  });

  const bad = rows.filter((r) => r.a01Slice && !r.a01Slice.identical);

  sealA04C(
    file,
    {
      kind: 'MSD1-A04C N10 near-equivalent dispersion (one-book; non-official CPU)',
      t: new Date().toISOString(),
      cut,
      door: fold.outer,
      a01Mismatches: bad.length,
      rows
    },
    `N10 ${cut}`
  );
  releaseDoorsA04C();
  console.log(`N10 ${cut}: ${rows.length} rows, ${bad.length} A01 slice mismatches`);
  if (bad.length) process.exit(2);
};

// ----- R: repeatability (a fresh process recomputes a predeclared sample) -----
const runR = async () => {
  requireFreeze();

  const file = out('R', 'repeat.json');

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  const smp = repeatSample();
  const rows = await timed('R', 'R repeat', 30, async (count) => {
    const res = [];

    for (const s of smp.B0) {
      const rec = readSealedA04C<{ rows: { pool: string; outer: unknown }[] }>(out('B0', `${s.cut}.json`)).rows.find(
        (r) => r.pool === s.pool
      )!;
      const p = poolsA04C().find((x) => x.key === s.pool)!;
      const { door } = await openA04CPoolDoor(p.symbols, foldOf(s.cut).outer, `A04C R B0 ${s.cut} ${s.pool}`);
      const o = outer(door, primaryConfig(s.cut, p.symbols, null).candidate, foldOf(s.cut), labelOf(s.cut), {}, true);

      count();
      res.push({ kind: 'B0', cut: s.cut, pool: s.pool, identical: textOf(o) === textOf(rec.outer) });
    }
    for (const s of smp.T) {
      const T = readSealedA04C<{ entries: TrainEntry[] }>(out('T', `${s.cut}.json`));
      const e = T.entries.find((x) => x.pool === s.pool && x.bank === s.bank);

      if (!e) {
        res.push({
          kind: 'T',
          cut: s.cut,
          pool: s.pool,
          bank: s.bank,
          identical: null,
          note: 'bank entry unavailable'
        });
        continue;
      }

      const p = poolsA04C().find((x) => x.key === s.pool)!;
      const c = configOfKey(s.cut, e.key, e.members, e.cap, p.symbols);
      const { door } = await openA04CPoolDoor(p.symbols, foldOf(s.cut).train, `A04C R T ${s.cut} ${s.pool}`);
      const m = train(door, c.candidate);

      count();
      res.push({ kind: 'T', cut: s.cut, pool: s.pool, bank: s.bank, identical: textOf(m) === textOf(e.metrics) });
    }

    const os = CUTS.flatMap((cut) =>
      readSealedA04C<{
        rows: {
          key: string;
          pool: string;
          bank: string;
          cap: number | null;
          members: TrainEntry['members'];
          outer: ReturnType<typeof outer>;
        }[];
      }>(out('O', `${cut}.json`)).rows.map((r) => ({ cut, r }))
    )
      .sort((a, b) => (a.cut < b.cut ? -1 : a.cut > b.cut ? 1 : a.r.key < b.r.key ? -1 : 1))
      .slice(0, 10);

    for (const { cut, r } of os) {
      const symbols = r.pool.split('+');
      const c = configOfKey(cut, r.key, r.members, r.cap, symbols);
      const { door } = await openA04CPoolDoor(symbols, foldOf(cut).outer, `A04C R O ${cut} ${r.key}`);
      const o = outer(door, c.candidate, foldOf(cut), `${cut}:${c.bank}`, {}, c.cap !== null);

      count();
      res.push({ kind: 'O', cut, key: r.key, identical: textOf(o) === textOf(r.outer) });
    }
    return res;
  });

  sealA04C(
    file,
    {
      kind: 'MSD1-A04C R repeatability (fresh process; non-official CPU)',
      t: new Date().toISOString(),
      rows,
      notIdentical: rows.filter((r) => r.identical === false).length
    },
    'R'
  );
  console.log(`R: ${rows.length} recomputed, ${rows.filter((r) => r.identical === false).length} not identical`);
  if (rows.some((r) => r.identical === false)) process.exit(2);
};

// ----- chains -----
type OuterRes = ReturnType<typeof outer>;

const runChain = () => {
  requireFreeze();

  const file = out('chains', 'chains.json');

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  const pools = poolsA04C();
  const B0 = Object.fromEntries(
    CUTS.map((c) => [c, readSealedA04C<{ rows: { pool: string; outer: OuterRes }[] }>(out('B0', `${c}.json`)).rows])
  );
  const O = Object.fromEntries(
    CUTS.map((c) => [c, readSealedA04C<{ rows: { id: string; outer: OuterRes }[] }>(out('O', `${c}.json`)).rows])
  );
  const F = Object.fromEntries(
    CUTS.map((c) => [c, readSealedA04C<{ rows: { pool: string; outer: OuterRes }[] }>(out('F', `${c}.json`)).rows])
  );
  const S = Object.fromEntries(
    CUTS.map((c) => [c, readSealedA04C<{ rows: ReturnType<typeof choiceRow>[] }>(out('selection', `${c}.json`)).rows])
  );
  const outerOf = (cut: Cut, id: string) =>
    B0[cut]!.find((r) => r.outer.id === id)?.outer ?? O[cut]!.find((r) => r.id === id)?.outer ?? null;
  const arms = ['S0', 'S0G', 'S1', 'S2', 'S2u', 'S3', 'S3u', 'S4'];
  const perPool = pools.map((p) => {
    const res: Record<string, unknown> = {};

    for (const arm of arms) {
      const rows = CUTS.map((cut) => {
        const ch = S[cut]!.find((r) => r.arm === arm && r.pool === p.key)!;

        if (ch.abstain) return null;

        const o = outerOf(cut, ch.id!);

        if (!o) throw new Error(`${arm} ${cut} ${p.key}: no outer replay of ${ch.id}`);
        return o;
      });

      res[arm] = {
        ...chainOfRows(rows),
        choices: CUTS.map((cut) => S[cut]!.find((r) => r.arm === arm && r.pool === p.key)!).map((c) => ({
          key: c.key,
          abstain: c.abstain,
          reason: c.reason
        }))
      };
    }
    res.F = chainOfRows(CUTS.map((cut) => F[cut]!.find((r) => r.pool === p.key)!.outer));
    return { pool: p.key, size: p.size, category: p.category, arms: res };
  });
  const uRows = CUTS.map((cut) => {
    const ch = S[cut]!.find((r) => r.arm === 'U')!;

    return ch.abstain ? null : outerOf(cut, ch.id!);
  });
  const U = { ...chainOfRows(uRows), choices: CUTS.map((cut) => S[cut]!.find((r) => r.arm === 'U')!) };

  sealA04C(
    file,
    {
      kind: 'MSD1-A04C chains (legacy label, three-cap diagnostic, $35k, cash-inclusive; non-official CPU)',
      t: new Date().toISOString(),
      arms: [...arms, 'F'],
      perPool,
      U
    },
    'chains'
  );
  console.log(`chains: ${perPool.length} pools × ${arms.length + 1} arms + U`);
};

// ----- audit: historical baselines from sealed records (no replay) -----
const runAudit = () => {
  const file = out('audit', 'baselines.json');

  if (fs.existsSync(file)) throw new Error(`${rel(file)} is sealed`);

  type Ch = {
    pool: string;
    category: string;
    size: number;
    supported: boolean;
    net: number;
    drawdown: number;
    within35: boolean;
    parts: { fold: string; sliceNet: number; sliceDd: number }[];
  };
  const a03 = readSealedAny<{ pools: Ch[] }>(path.join(a03Dir, 'results/chronology/chronology.json'));
  const a04 = readSealedAny<{
    pools: (Omit<Ch, 'supported' | 'net' | 'drawdown' | 'within35' | 'parts'> & {
      copx: boolean;
      chains: (Ch & { arm: string })[];
    })[];
  }>(path.join(a04Dir, 'results/chronology/chronology.json'));
  const copx = (k: string) => k.split('+').includes('COPX');
  const armsA04 = ['OFF', ...CAP_GRID.map((n) => `common:${n}`)];
  const supportedBy = Object.fromEntries(
    armsA04.map((a) => [a, a04.pools.filter((p) => p.chains.find((c) => c.arm === a)!.supported).map((p) => p.pool)])
  );
  const distinct = new Set(armsA04.filter((a) => a !== 'OFF').flatMap((a) => supportedBy[a]!));
  const folds = fs
    .readFileSync(path.join(repoRoot, 'research/multi-security-d1-pool/assignment04b/analysis/folds.csv'), 'utf8')
    .trim()
    .split('\n');
  const hdr = folds[0]!.split(',');
  const fr = folds.slice(1).map((l) => Object.fromEntries(l.split(',').map((v, i) => [hdr[i], v])));
  const chainsB = new Map<string, { copx: boolean; scen: Map<string, number> }>();

  for (const r of fr) {
    const k = r.pool!;
    const x = chainsB.get(k) ?? { copx: r.copx === 'true', scen: new Map() };

    x.scen.set(r.scenario!, Math.max(x.scen.get(r.scenario!) ?? 0, Number(r.sliceDd)));
    chainsB.set(k, x);
  }

  const a04bAllBreach = [...chainsB.entries()].filter(([, v]) =>
    [...v.scen.values()].every((d) => d > LIMITS.markedDd)
  );
  const cf = a04.pools.filter((p) => !copx(p.pool));
  const cfA03 = a03.pools.filter((p) => !copx(p.pool));
  const offEqual = cf.every(
    (p) =>
      textOf(p.chains.find((c) => c.arm === 'OFF')!.parts) === textOf(a03.pools.find((q) => q.pool === p.pool)!.parts)
  );
  const rec = {
    kind: 'MSD1-A04C historical baselines (read-only from sealed A03/A04/A04B records; no replay)',
    t: new Date().toISOString(),
    a03: {
      pools: a03.pools.length,
      supported: a03.pools.filter((p) => p.supported).length,
      copxFree: cfA03.length,
      copxFreeSupported: cfA03.filter((p) => p.supported).length
    },
    a04: {
      pools: a04.pools.length,
      supportedPerArm: Object.fromEntries(armsA04.map((a) => [a, supportedBy[a]!.length])),
      copxFreeSupportedPerArm: Object.fromEntries(
        armsA04.map((a) => [a, supportedBy[a]!.filter((k) => !copx(k)).length])
      ),
      distinctSupportedOverCaps: distinct.size,
      distinctCopxFree: [...distinct].filter((k) => !copx(k)).length,
      distinctCopxFreePools: [...distinct].filter((k) => !copx(k)).sort()
    },
    a04b: {
      chains: chainsB.size,
      copxFreeChains: [...chainsB.values()].filter((v) => !v.copx).length,
      aboveCeilingInEveryScenario: a04bAllBreach.length,
      copxFreeAboveCeilingInEveryScenario: a04bAllBreach.filter(([, v]) => !v.copx).length
    },
    copxFree56: {
      pools: cf.length,
      a03OffEqualsA04Off: offEqual,
      arms: Object.fromEntries(
        armsA04.map((a) => {
          const cs = cf.map((p) => ({
            pool: p.pool,
            category: p.category,
            size: p.size,
            c: p.chains.find((c) => c.arm === a)!
          }));
          const nets = cs.map((x) => x.c.net).sort((u, v) => u - v);
          const dds = cs.map((x) => x.c.drawdown).sort((u, v) => u - v);
          const med = (xs: number[]) =>
            xs.length % 2 ? xs[(xs.length - 1) / 2]! : (xs[xs.length / 2 - 1]! + xs[xs.length / 2]!) / 2;

          return [
            a,
            {
              n: cs.length,
              supported: cs.filter((x) => x.c.supported).length,
              supportedPools: cs.filter((x) => x.c.supported).map((x) => x.pool),
              profitable: cs.filter((x) => x.c.net > 0).length,
              ddWithin40: cs.filter((x) => x.c.drawdown <= LIMITS.markedDd).length,
              within35: cs.filter((x) => x.c.within35).length,
              medianNet: r2(med(nets)),
              medianDd: r2(med(dds)),
              bestNet: { pool: cs.reduce((u, v) => (v.c.net > u.c.net ? v : u)).pool, net: r2(nets.at(-1)!) },
              worstNet: { pool: cs.reduce((u, v) => (v.c.net < u.c.net ? v : u)).pool, net: r2(nets[0]!) },
              lowestDd: { pool: cs.reduce((u, v) => (v.c.drawdown < u.c.drawdown ? v : u)).pool, dd: r2(dds[0]!) },
              c19SliceAbove40: cs.filter((x) => x.c.parts[0]!.sliceDd > LIMITS.markedDd).length,
              c21SliceAbove40: cs.filter((x) => x.c.parts[1]!.sliceDd > LIMITS.markedDd).length,
              c23SliceAbove40: cs.filter((x) => x.c.parts[2]!.sliceDd > LIMITS.markedDd).length,
              missing: 0
            }
          ];
        })
      )
    }
  };

  sealA04C(file, rec, 'audit');
  console.log(
    JSON.stringify({
      a03: rec.a03,
      a04: {
        supportedPerArm: rec.a04.supportedPerArm,
        distinct: rec.a04.distinctSupportedOverCaps,
        copxFree: rec.a04.distinctCopxFree
      },
      a04b: rec.a04b
    })
  );
};

const status = () => {
  const t = ledgerTotals();

  console.log(
    JSON.stringify({
      frozen: fs.existsSync(freezeFileA04C),
      replays: t.replays,
      seconds: r2(t.seconds),
      bound: { replays: MAX_REPLAYS, seconds: MAX_REPLAY_SECONDS },
      seals: verifySealsA04C(),
      freeGiB: r2(freeGiB())
    })
  );
};

const main = async () => {
  if (cmd === 'plan') return plan();
  if (cmd === 'freeze') return freeze();
  if (cmd === 'status') return status();
  if (cmd === 'verify') {
    const v = verifySealsA04C();

    console.log(JSON.stringify(v));
    if (v.failed.length) process.exit(2);
    return;
  }
  if (cmd === 'audit') return runAudit();
  if (cmd === 'chain') return runChain();
  if (cmd === 'select') {
    const cuts = opt('cut') ? [opt('cut') as Cut] : CUTS;

    for (const c of cuts) runSelect(c);
    return;
  }
  if (cmd === 'run') {
    const stage = opt('stage');
    const cuts = opt('cut') ? [opt('cut') as Cut] : CUTS;

    if (stage === 'B0') return runB0();
    if (stage === 'R') return runR();
    for (const c of cuts) {
      if (stage === 'T') await runT(c);
      else if (stage === 'O') await runO(c);
      else if (stage === 'F') await runF(c);
      else if (stage === 'N10') await runN10(c);
      else throw new Error(`unknown stage ${stage}`);
    }
    return;
  }
  throw new Error(`unknown command ${cmd}`);
};

await main();
