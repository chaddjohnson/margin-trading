# MSD1-A02 — machine-readable outputs (training only, 2016-01-04 → 2024-12-31)

Conventions:

- **Units.** Dollars unless stated. Rates and shares are fractions (0.25 = 25 %). Sessions are indices into the common
  D24 calendar (2,264 sessions; `results/baseline/calendar.json`). Instants are UTC.
- **Primaries and roles.** "Primaries" are the A01 P candidates. Roles are P, A1, A2.
- **Virtual interval.** The closed interval [decision, final exit fill]. A lot open at 2024-12-31 is *censored* at the
  last close.
- **Contention** (`blocked`). A decision of B inside an interval of A. An exact-instant tie counts only when A precedes B
  in the lexical tie order.
- **Proxies.** Every `*_usd` attached to a contended opportunity is that lot's ORIGINAL standalone net, a counterfactual
  proxy that is never summable into a pool's P&L.
- **Emulated.** The accepted one-slot allocation computed from the traces (timing only; verified against `runPoolN`).

| File | Rows | Key columns |
|---|---|---|
| `results/baseline/baseline.json` | 21 candidates | `legacy.tradesCsv/signalsCsv.equal` (= A01 export bytes), `legacy.sealedCentre`, `pool.{candidateId, topologyId, lotsEqualLegacy, virtualTradesEqualLegacy, sealedCentre, envelope, deterministic}`, `calendarCheck` |
| `results/baseline/calendar.json` | 2,264 sessions | `dates`, `openTime`, `closeTime`, `firstBarTime` (Unix s) |
| `results/baseline/lots-extra.csv` | 680 lots of the 21 candidates | entry/exit session, hold days, net, partial fills, session and fill-minute dollar volume, participation = $100,000 ÷ dollar volume, closing-print flags |
| `results/hold/cap-path-marks.csv` | lot × cap (10 caps) | `beyond_cap` (1 = still open after the cap's first open), `remaining_days/sessions`, `cap_open_raw`, `cap_path_net_usd` (exit at that open × (1 − 5 bps), interest to that date), `delta_vs_original_usd`. A path diagnostic, not a backtest. |
| `results/hold/profiles.csv` | 21 candidates | closed-hold quantiles; `share_gt_Xd` / `count_gt_Xd` for X = 5…180; net and median MAE by hold bucket; censored days |
| `results/hold/caps.csv` | 21 × 10 caps | lots beyond the cap (winners/losers/censored), tail days and sessions, tail share of virtually active sessions, original net vs path mark, `other_primaries_decisions_in_tails` (primaries only; per competitor) |
| `results/hold/cap-competition-primaries.csv` | primary lot × cap × competitor | the competitors' decisions inside the cut tail and their original nets (proxy) |
| `results/complementarity/symbols.csv` | 21 candidates | decisions (deep/continuation), censored, virtually active sessions, idle gaps, decisions per year |
| `results/complementarity/pairs-ordered.csv` | 42 (A ≠ B, primaries) | coincidence A→B for exact / s0 / w1 / w3 / w5 (`matched`, `rate`, `independence` = share of sessions within w of a B decision); contention of B by A (`blocked_lexical`, ties, by kind, fills inside, per 100 A-active sessions); attached B outcomes (positive / negative / sums / quantiles / censored); `later_available` |
| `results/complementarity/pairs-unordered.csv` | 21 | symmetric shares per window, session Jaccard, overlap sessions (neither / only / both), overlap calendar days, pair CI, blocked both ways, emulated refused (lexical and reversed tie), `tie_order_changes_outcomes`, funded occupied sessions and their share of the virtual union |
| `results/complementarity/matrices/*.csv` | 7 × 7 | blocked rate and count (row blocks column), same-session and ±3 rates, both-active sessions, pair CI, Jaccard |
| `results/complementarity/roles-phenotype-pairs.csv` | 189 | every 3 × 3 role combination of every pair (the unordered-pair metrics plus blocked rates) |
| `results/complementarity/roles-sensitivity.csv` | 21 | min / median / max over the 9 role combinations; direction counts and `direction_consistent` |
| `results/complementarity/contended-opportunities.csv` | 484 | each contended (blocker, contended decision) row with instants, tie, fill inside, availability after the blocker's exit, and the original net (proxy) |
| `results/complementarity/cross-section.csv` | all + 9 years | sessions with k = 0…7 of the seven independent standalone primary traces virtually active (descriptive; not a pool) |
| `results/complementarity/annual-pairs.csv` | 21 × 9 years | decisions, blocked both ways, both-active sessions |
| `results/complementarity/folds-pairs.csv` | 3 folds × 2 bases × 21 | slice decisions (new), carried lots, blocked both ways, both-active sessions, symmetric shares. The bases are the then-selected fold primaries, and the frozen C24 primaries (in-sample). |
| `results/complementarity/groups.csv` | 112 pools | decisions, union decision / active sessions, CI, mean active books, histogram of active books, decisions inside another member (de-duplicated), emulated refused share, `descriptive_order_within_size` (predeclared), `original_priority` |
| `results/complementarity/emulator-verification.json` | 28 cases | emulator vs the CPU reference allocator funding log (equal / first difference) |
| `results/complementarity/summary.json` | — | counts, cross-section, folds, fold agreement (Spearman), category leaders |
| `results/folds/folds.json`, `results/folds/traces/*.csv` | 21 fold primaries | reproduction checks against the sealed slice records; trades (with `carried_into_slice`, `in_slice`) and decision traces |
| `results/execution/liquidity.csv` | 7 × 3 roles | audit liquidity (minute coverage, sessions < 50 %, median daily $ volume) and participation quantiles at entry and exit |
| `results/chronology/chronology.csv` | 7 | failure mode, sequential net/DD, slice nets, lots, next-slice breach shares, cells per cutoff, 2020 share, largest-lot share, the D-A verdict |
| `results/gpu-readiness/readiness.json` | — | the adapter example's output; per domain kind its features, coverage and size check; accepted sizes |
| `results/doors.jsonl` | every opening | door, bytes, sha256, last row, purpose, use |
| `amendment/A03-pools.csv` | 112 | book and tie order, `topology_id`, `door_pin` (MSD1-D24), `primary_candidate_id`, `primary_domain_hash`, genes (0), role candidates (9 … 243, all distinct), gate features, members |
| `amendment/A03-emergency-masks.csv` | 1,596 | pool, mask, genes (0), domain candidates (1), `domain_hash`, `candidate_id`, `supported_fractional`, `refused_whole_shares` |
| `amendment/A03-candidate-manifest.json` | — | universe, cap, exclusions, standalone references, ordering, counts, door spec and identity proof, emergency ablation, gate feature sets |
