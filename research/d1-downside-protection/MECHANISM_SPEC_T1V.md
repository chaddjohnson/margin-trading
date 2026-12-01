# MECHANISM_SPEC_T1V — volatility-normalized rate-of-decline exit (track T1V)

Status: **research-only, opt-in, default OFF; specified before any T1V variant was evaluated** (Assignment 2, decision D4).
Written 2026-12-01 after the development-only evidence `results/diagnostics/t1v-volatility.json` (sealed, sha256
`623526d86139bd48fec3d01700b33865f2080688cb7a67e3b68623399b7f5228`; baseline paths of the immutable benchmarks on D24, no
variant). It is a separate, separately budgeted track; it neither replaces nor modifies T1 (raw A1, MECHANISM_SPEC.md §3),
whose domains (PROTOCOL.md Appendix A) are unchanged.

## 1. Question and prior evidence

A raw decline threshold Q (A1) treats a 5% two-session fall the same in a calm and in a violent market. T1V asks whether
scaling the window-decline threshold to the instrument's own recent volatility separates harmful declines from ordinary
noise better, so that fewer recoverable winners are cut while severe losers are still exited.

Prior evidence that shaped the design (documented, not re-run):

| Source | Finding | Consequence for T1V |
|---|---|---|
| `research/risk-management/adaptive-reentry/COMPARISON.md` §7.6; `adaptive-discounts/ADAPTIVE_DISCOUNTS.md` (B1_vol) | NATR-scaled **re-entry** discounts were pro-cyclical: volatility explodes in crashes, the requirement widened exactly at the 2020/2023 bottoms | T1V's threshold also widens in crashes (§6 measures it). It is an **exit** threshold: widening means *fewer* exits in a crash — protection is weaker exactly when it is needed. The raw entry-loss guard L and the existing protective stop (A2, a T0 gene in every track) remain the absolute backstops; T1V never removes them |
| `research/trailing-buy-entry/PHASE3_ATR.md` | ATR-scaled rebounds adapted to crash volatility as intended but did not change the economics; snapshot vs rolling ATR added nothing | one estimate per session, two methods only, no snapshot/rolling variants |
| `research/risk-management/protective-exits/PROTECTIVE_EXITS.md` "Hypotheses (untested)" | "A volatility-scaled level might avoid the 2020 gap clusters" | T1V is the test of that hypothesis for D1's decline exit |
| Assignment 1 screening (SCREENING_RESULTS.md) | tight entry-session raw exits cut the March 2020 GDX recovery winners | the missed-recovery cost is the main thing T1V could reduce; reported per episode |

## 2. Trigger

For a funded or virtual long D1 position entered at raw fill E in session eS, at a completed minute of session s with
close P (MECHANISM_SPEC.md §2 conventions: completed minutes only, inclusive thresholds, tenths of a percentage point):

```
entryLoss      = 1 − P/E
windowDecline  = 1 − P/R(s, k)                       R: the 'clamp' reference (§3)
σ_d(s)         = the volatility estimate of §4 (known before session s opens)
threshold(s)   = max( (z × σ_d(s) × √k) / 10 , FLOOR )     FLOOR = 0.01 (1.0%), fixed constant
trigger        ⇔ entryLoss ≥ L/1000  AND  windowDecline ≥ threshold(s)        (the first such minute of the session)
```

The exact floating-point expression (CPU and CUDA, binary64, no FMA, evaluated left to right):
`thr = Math.max((z * sd * Math.sqrt(k)) / 10, 0.01)`; the comparisons are `1 - P / E >= L / 1000` and
`1 - P / R >= thr`. √k scales the one-session estimate to the k-session window (random-walk scaling, the same for both
methods). The raw A1 comparison `windowDecline ≥ Q/1000` is untouched for every non-T1V configuration.

## 3. Reference, activation, execution (identical to A1)

- **Reference: `clamp` only** (A1's primary, position-local): R = close of session s − k when s − k ≥ eS, else R = E (the
  window shortened to the position's own life). `full` and `market` stay T1 strata of raw A1; adding them to T1V would
  triple its strata without a new question (S2: `market` ≈ `clamp` on development paths).
- **Activation:** next-session (default) or entry-day (decision U2: both searchable), exactly A1's: entry-day evaluates
  from the fill minute's close onwards on the entry session.
- **Execution:** A1's in every respect — the decision at the signal minute's end, the fill at the first trade after it,
  carried to the next session's opening trade when none exists; A1's precedence against gapped stops, carried sales, the
  maximum hold, price stops and the buffered loss (MECHANISM_SPEC.md §3, §8); one exit per position; no fill at a price of
  its own minute; never a loss cap (gaps and the next trade can be lower than the signal close). The log and counters are
  A1's (`declineExits`, the decline log with P, R, entryLoss, windowDecline) plus the threshold used.

## 4. Volatility estimates (two predeclared methods, separate protected subfamilies)

With C_j = the session's closing value (`sClose`, the closing print when present), H_j / L_j = the session high / low,
for lookback n completed sessions, computed at the start of session s from sessions s − n … s − 1 and the close of s − n − 1:

| Method | σ_d(s) | Accumulation (exact order) |
|---|---|---|
| `ret` (close-return volatility) | sqrt( Σ r_j² / n ), r_j = C_j / C_{j−1} − 1 | j ascending; `acc = acc + r * r`; `Math.sqrt(acc / n)` |
| `atr` (average true range as a fraction of the prior close) | Σ ( max(H_j, C_{j−1}) − min(L_j, C_{j−1}) ) / C_{j−1} / n | j ascending; `acc = acc + (Math.max(H, c0) − Math.min(Lo, c0)) / c0`; `acc / n` |

- **Causality:** only sessions completed before s; never the current session's high, low, close or any later price.
  Pre-entry sessions are used (market volatility is context, not a decline reference). The estimate is constant within a
  session.
- **Root-mean-square** (zero mean) rather than the sample standard deviation: no drift estimate, no n − 1, one expression.
- **Simple returns** (no logarithm), so CPU and CUDA need only IEEE sqrt (correctly rounded on both).
- **Gaps:** both estimates include the overnight gap (close-to-close return; the true range spans the prior close).
- **Warm-up:** while s − n − 1 < 0 the estimate does not exist and T1V cannot trigger in that session (no fallback to a
  raw threshold). On the development door this affects only the first n + 1 sessions of 2016.
- **Degenerate volatility:** σ_d = 0 (a flat history, e.g. synthetic fixtures) gives threshold = FLOOR; a non-finite σ_d
  is impossible on valid data and fails closed on the GPU (status) and the CPU (throw) — never a silent fallback.
- **Splits:** the engine reads the door's adjusted series; ratios are scale-invariant (no VGT/GDX split in 2016–2024).

## 5. Parameters, units and identity

Per D1 book, independent values for D1·GDX and D1·VGT (no shared switch or value):

| Gene | Domain (campaign) | Engineering limits | Notes |
|---|---|---|---|
| T1V on/off | categorical | — | mutually exclusive with raw A1 on the same book (one `declineExit` per book) |
| method | {ret, atr} | — | pinned per protected stratum (§7) |
| L (`lossTenths`) | 20–100 | 1–999 | A1's magnitude guard, same domain as T1 |
| k (`lookbackSessions`) | 1–5 | 1–20 | A1's window, same domain as T1 |
| n (`scale.sessions`) | 10–60 sessions | 2–250 | volatility lookback |
| z (`scale.zTenths`) | 5–50 (0.5σ–5.0σ) | 1–999 | volatility multiple |
| activation | {next-session, entry-day} | — | as A1 |
| reference | `clamp` (fixed) | — | no gene |
| FLOOR | 1.0% (fixed) | — | no gene |

Configuration (`src/d1-risk-controls-rc3/config.ts`): `declineExit: { mode: 'on', lossTenths, lookbackSessions,
reference: 'clamp', scale: { method, sessions, zTenths }, activation? }` — `declineTenths` must be absent when `scale` is
present (Q is replaced, not combined). Canonical form keeps `scale` with fixed key order; raw A1 configurations have no
`scale` key, so **every existing RC 1/RC 2/RC 3 identity, key and record is byte-identical**. Identity: `rc3-…` (RC 3
canonical JSON includes `scale`), so distinct behaviour has a distinct identity. CUDA: three `GbD1In` fields
(`declVolMethod` 0 none / 1 ret / 2 atr, `declVolN`, `declVolZ`) and the capability bit `F_D1_DECLINE_VOL`.

## 6. Domain rationale (development-only evidence, sealed `t1v-volatility.json`)

- One-session volatility on D24 (median / p95 / max): GDX `ret` n20 1.95% / 3.45% / 9.2%, `atr` n20 2.66% / 4.42% / 13.2%;
  VGT `ret` n20 1.17% / 2.40% / 6.4%, `atr` n20 1.58% / 3.11% / 7.4%. In the 2020 crash (02-19 → 03-23) the n20 medians
  rise to 2.96% (GDX ret) and 2.54% (VGT ret): the threshold for a fixed z roughly doubles — the documented
  pro-cyclicality, now quantified for this exit.
- N/original's D1 virtual trades (S2's population; L = 2% guard, clamp): the largest volatility multiple a **losing** path
  reached is ≈ 1.6–3.2σ (GDX, k 1–3, n 20), a **winning** path ≈ 0.8–2.2σ (p95 0.8–1.5σ); VGT winners never reached 2%
  entry loss. Hence z 0.5–5.0σ spans the live region (≈ 0.5–3.3σ) with an inert margin above it, as A1's Q does.
- n 10–60: shorter windows react faster (n10 crash median 3.9% vs n60 2.1% for GDX); n < 10 is noise-dominated and the ATR
  study found no value in finer N choices.
- None of these figures came from validation or post-validation data; none refers to November 2026.

## 7. Track structure (campaign; OPTIMIZATION protocol §T1V)

Protected strata: T1V ON on GDX only / VGT only / both × method, with the method pinned per stratum for every ON book:
GDX-ret, GDX-atr, VGT-ret, VGT-atr, both-ret, both-atr, and the two asymmetric pairs (GDX-ret + VGT-atr, GDX-atr +
VGT-ret) = **8 strata**; activation a gene with a protected entry-day share (≥ ¼ of each stratum's initial population),
like T1. Every stratum jointly evolves the existing D1 genes and RC 1/RC 2 controls of both books (T0's genome). T1V is
**not** part of T7's base combinations; its eligibility for a later combination is decided only by the precommitted
development-only promotion rule of the campaign protocol (never by validation or later data).

## 8. Tests (`src/d1-risk-controls-rc3/tests/t1v.test.ts`) and parity

Synthetic chronology: the estimate equals a hand computation for both methods; it never reads the current or a later
session (truncated-history causality); warm-up sessions cannot trigger; a zero-volatility history uses the floor; equal
declines trigger in a calm and not in a volatile regime; a gap-down fills at the next trade (not a loss cap); entry-day
activation; carry to the next opening trade; precedence against stops, maximum hold and buffer exactly as A1; disabled
mode (no `scale`) byte-identical to raw A1 and to RC 2 when A1 is off; canonicalization and identity (scale present ⇒
distinct identity, raw A1 identities unchanged); validation errors (declineTenths with scale, reference ≠ clamp, out of
limits). CUDA: bit-identical records through the parity campaign (strata with T1V on both methods, adversarial fixtures
with flat and gapped histories, D19/D24 random genomes).
