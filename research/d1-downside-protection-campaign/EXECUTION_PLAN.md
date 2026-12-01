# EXECUTION PLAN — D1 downside-protection campaign (for Assignment 3 onward)

Engineering projections only; the method, domains, gates and budget rules are frozen in `PROTOCOL.md` and are not changed
by any measurement here (§12's predeclared rule: time = measured requested evaluations per second by door and schedule;
storage = measured archive bytes per fresh evaluation). Nothing here is a guaranteed finish time.

## 1. Order of stages

| # | Stage | Command (RUN_COMMANDS.md) | Door | Gate before it |
|---|---|---|---|---|
| 1 | C19 training: broad (all 45 strata × replicates) → escalation rounds → refine-plan → refinement | `main.ts search --cutoff C19 …`, `refine-plan`, `search --kind refine` | D19 | protocol freeze; `results/authorization/campaign-launch.json` |
| 2 | C19 qualification → selection (Q7, 95 % dual retention, roles, label, Pareto) | `qualify`, `select` | D19 | stage 1 sealed |
| 3 | C19 slice (D19 → D21) | slice runner (R11, to implement before C21) | D21 | C19 selection sealed |
| 4–9 | C21, C23 the same | | D21, D23 | previous slice sealed |
| 10 | sequential verdict | (R11) | — | C23 slice sealed |
| 11 | C24 training (broad ×4, informed ×2, refinement ×2) → qualification → selection | as stage 1–2 | D24 | sequential sealed |
| 12 | catalog freeze; validation (FULL, once) | (R11; Assignment 4) | FULL | C24 selection; the user's FULL authorization |

## 2. Budget (deterministic caps; requested evaluations)

| Track | Strata | C19 lanes / cap (M) | C21 lanes / cap (M) | C23 lanes / cap (M) | C24 lanes / cap (M) | Total cap (M) |
|---|---:|---|---|---|---|---:|
| T0 | 3 | 27 / 3.30 | 27 / 3.30 | 27 / 3.30 | 72 / 9.68 | 19.59 |
| T1 | 9 | 27 / 3.30 | 27 / 3.30 | 27 / 3.30 | 72 / 9.68 | 19.59 |
| T1V | 8 | 24 / 2.94 | 24 / 2.94 | 24 / 2.94 | 64 / 8.61 | 17.42 |
| T3 | 3 | 9 / 1.10 | 9 / 1.10 | 9 / 1.10 | 24 / 3.23 | 6.53 |
| T4 | 3 | 9 / 1.10 | 9 / 1.10 | 9 / 1.10 | 24 / 3.23 | 6.53 |
| T5 | 9 | 27 / 3.30 | 27 / 3.30 | 27 / 3.30 | 72 / 9.68 | 19.59 |
| T6 | 3 | 9 / 1.10 | 9 / 1.10 | 9 / 1.10 | 24 / 3.23 | 6.53 |
| T7 | 7 | 21 / 2.57 | 21 / 2.57 | 21 / 2.57 | 56 / 7.53 | 15.24 |
| **Total** | 45 | 153 / 18.72 | 153 / 18.72 | 153 / 18.72 | 408 / 54.88 | 111.03 |

Expected ≈ 40–55 % of the caps (P5-NS executed ≈ 45 % of its caps); escalation ceiling +54.2 M (mirrored in T0).

## 3. Time and storage projections (from the pilot's measured rates)

{{PROJECTIONS}}

## 4. Concurrency, memory, storage guard

{{RESOURCES}}

## 5. Handoffs

Each completed job/stage: a compact report bundle (job summary, receipts summary, seals); each assignment: the consolidated
ZIP (`tools/d1-downside-protection/build-handoff.sh <NN> <remote-verified commit>`), verified with `unzip -t`, never committed.
