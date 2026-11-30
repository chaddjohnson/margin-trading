# Standard compliance map — optimization standard 5.0.0 (`68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`)

Study scope `diagnostic` (PROTOCOL.md §0, AD1): a development-only descriptive feasibility study with infrastructure work.
It searches, ranks, selects and qualifies nothing, and opens no validation data. Every numbered item of the standard is
listed with its tag ([M] mandatory, [S] specify, [R] report-only, [A] amendment item) and how this study applies it, or
why it does not apply. Nothing is waived by silence. **There is no departure** (no [M] rule changed or omitted where it
applies).

| § | Tag | Item | Application in this study |
|---|---|---|---|
| 0.1 | — | When it applies | Applies through the adoption path for diagnostics (AD1). Not retroactive: no completed study is touched. |
| 0.2 | — | Requirement levels / general amendment rule | Everything PROTOCOL.md fixes is [A]; changes go to the append-only `AMENDMENTS.md`. |
| 0.3 | — | Terms (doors, frozen/sealed, marked net, DD, evidence categories) | Doors = physical byte-prefix copies verified before parsing (`data/DOOR_PINS.json`); sealed = 0444 + `results/seals.jsonl`; evidence category of every figure: formal historical research, development-only descriptive diagnostic. Marked net / minute DD: used only in the FSW benchmark simulator (never reported as P&L). |
| 0.4 | — | Precedence | The brief (user) > this protocol > standard 5.0.0. No brief/standard conflict on an [M] rule was found. |
| 1.1 | [M] | Development only for choices | Applies: every measurement reads D24 (2016-01-04 → 2024-12-31) or a shorter door; no choice of any kind is made from outcomes. |
| 1.2 | [M] | Validation only for frozen selections | Applies vacuously: no selection exists, and validation data are never opened for market analysis. |
| 1.3 | [M][S] | Explicit fixed windows, endpoint, data pins | Applies: R1 pinned; windows explicit; endpoint 2026-10-30 verified from timestamps only (AD2); `dataPins.QQQ` = byte prefix through 2026-10-30 (whole file, sha256 `54824d9c…`). |
| 1.4 | [M] | Freeze before opening | Not applicable (no validation opening). The protocol freeze precedes every outcome-bearing stage anyway. |
| 1.5 | [M] | No validation feedback | Applies vacuously: no validation result exists; no range, cell or design is changed from 2025–2026 data. |
| 1.6 | [M] | Previously examined history | Applies: PROTOCOL.md §2 discloses prior QQQ daily exposure (multi-asset-optimizer holdout 2024–2026-09-08, risk-management) and general market knowledge: "previously examined history, not an untouched holdout". |
| 1.7 | [M] | Continuous state | Not applicable (no funded run). The FSW benchmark simulator runs continuously over D24 (no reset), but its results are parity/timing only. |
| 1.8 | [M for search studies][S] | Earlier cutoffs, verdict, consequence | Not applicable (no search). D19/D21/D23 doors are prepared for a later study; §10 of the protocol records that the consequence must be frozen there. |
| 1.9 | [M] | Independent vs informed cutoff evidence | Not applicable (no lanes). |
| 1.10 | [M] | Report procedure failures | Applies in spirit: every failed attempt (the download failure), every empty/negative cell and any failed gate is reported. |
| 1.11 | [M] | Standard changes never reach into an active study | Applies: the study pins 5.0.0; a newer standard would be retained or adopted by amendment. |
| 1.12 | [M] | Appended data never move a window | Applies: windows are explicit dates; runners read only doors (physical prefixes); later appends cannot reach them. |
| 1.13 | [M] | Manual post-validation evaluation is informational | Not applicable: none is run. |
| 1.14 | [M] | Reproducible inputs after appends | Applies: doors are byte prefixes verified by size/sha256/last row; `tools/qqq-multi-hour-feasibility/doors.ts --verify` recomputes them as canonical prefixes. |
| 1.15 | [M] | Controlled prospective evaluation | Not applicable (scope is not `prospective`). |
| 1.16 | [M] | Evidence categories never interchanged | Applies: every report names the category (formal historical research, development-only diagnostic); no cross-category figure. |
| 2.1 | [M] | Risk budget ($35,000 on one fixed $100,000) | Applies as the declared reference (`risk` block). No figure of this study claims compliance with it: no funded replay; MAE/forward-return samples are never presented as portfolio DD. |
| 2.2 | [M] | Net profit central | Applies in measurement: net (after friction and financing) outcomes are reported beside gross; gross movement and cost headroom are kept apart. No objective is optimized. |
| 2.3 | [M][S] | Roles | Not applicable (no candidates); `objective.roles` empty; `prioritizes: not-applicable` (allowed for diagnostics by the preflight). |
| 2.4 | [M] | Pareto set / promotion guard | Not applicable (no candidates, no promotion). |
| 2.5 | [M][S] | Primary-selection rule | Not applicable; recorded as "none" in the manifest. No cell is called optimal or a winner. |
| 2.6 | [M] | No arbitrary vetoes | Applies: no activity or profit floors; all cells published; evidence strength (sessions, weeks, episodes) and concentration (years, excluding 2020, periods) reported. |
| 2.7 | [M] | Combined strategies | Not applicable. |
| 2.8 | [R] | Candidate consideration | Not applicable. |
| 2.9 | [R] | Participation attribution | Not applicable (no pool). |
| 3.1–3.5 | [M]/[S] | Incumbents, informed lanes, method comparisons, convention changes | Not applicable (no incumbents, lanes or methods). VGT figures are quoted as context only, never as a QQQ control (PRIOR_EVIDENCE_AND_INFRA_AUDIT.md). |
| 4.1–4.8 | [S]/[M]/[A] | Search method, budgets, coverage, lanes, extension, pilot, protected strata, reference methods | Not applicable (nothing is searched). The fixed panel is fully enumerated and published (§4.3's coverage spirit: every structural class of the panel has its cells). Budget fields are null with notes. |
| 5.1 | [M] | Gates before any large search | Not applicable as search gates. Analogues run: E1 tests, E2 doors, E3 causal access (shorter door = longer door's prefix), E4 runner guards; FSW CPU/GPU parity at zero tolerance (PROTOCOL.md §12). Execution stresses: 10 and 20 bps per side and 14 % financing are reported for every cell. |
| 5.2 | [M] | Optimize the funded portfolio | Not applicable (no optimization). Stated limitation: overlapping-observation statistics are not funded-portfolio results. |
| 5.3 | [M][S] | Perturbation specification | Not applicable (no candidate neighbourhoods). Uncertainty instead: the week-cluster bootstrap (PROTOCOL.md §8, seed and B fixed). |
| 5.4 | [M] | Local stability ≠ chronological reliability | Applies in spirit: annual, excluding-2020 and period strata are reported; no claim of prospective reliability. |
| 5.5 | [M] | p90 breach disclosure | Not applicable (no p90 constraints). |
| 5.6 | [M] | Conventions explicit; tests of simultaneous events, boundaries, endpoints | Applies: PROTOCOL.md §5 (clock, entry/exit, closing print, missing minutes, financing, dividends); tests cover same-bar ambiguity, gaps, the close, cross-session and year boundaries (FSW fixtures), censoring at the door end. |
| 5.7 | [M] | Failures are kept | Applies: the failed download attempt, failed tests or gates, and amendments are preserved. A parity failure would stop every "usable GPU" claim. |
| 5.8 | [R] | Tail severity | Not applicable (no neighbourhoods). Tail descriptions of outcomes (p10, MAE p10, gap first passages) are reported. |
| 5.9 | [R] | Chronological exposure disclosure | Not applicable (no fold primaries or candidates). |
| 6.1 | — | Context | Observed memory use is reported. |
| 6.2 | [M] | Aggregate containment (44G/48G/swap 0 slice) | Applies: every study process runs in `qqqmh.slice` with MemoryHigh=44G, MemoryMax=48G, MemorySwapMax=0. |
| 6.3 | [M for optimization] | Pilot benchmark before choosing | Diagnostic: observed use reported (AD3); the GPU/CPU throughput benchmark is brief content, not a search-pilot choice. A synthetic engineering pilot (no market data) preceded the freeze. |
| 6.4 | [M] | Recoverability | Applies: bounded queues/batches, atomic outputs, stage records bound to the freeze, interruption test (SIGKILL + rerun → identical bytes), killed worker / killed GPU process fail cleanly, no restart loops. |
| 6.5 | [S] | Resource contract | Applies: PROTOCOL.md §13 (slice, dispatch threshold 40 GiB, workers, GPU batch ≤ 65,536, VRAM budget 8 GiB + 3 GiB headroom, batch timeout 600 s). |
| 7.1 | [M] | Read before acting | Applies: standard read in full (from 2026-11-30T09:03:42Z), manifest recorded, preflight passed before the first substantive stage; every runner calls `requireStandardAdoption` (`guard.ts`). |
| 7.2 | [M] | Manifest contents | Applies: `STANDARD_ADOPTION.json` (version, sha256, times, protocol hash, date split and endpoint, objective `not-applicable`, risk, null budgets with notes, scope `diagnostic`, `evaluationBackend` non-official, `dateRanges`, `dataPins`, deviations AD1–AD4). |
| 7.3 | [M] | Adaptations vs departures | Applies: AD1–AD4 are adaptations; no departure. |
| 7.4 | [M] | Versioning | Applies: the standard, its registry and the preflight are not edited. |
| 7.5 | [M] | Studies pin their version | Applies: pinned 5.0.0. |
| 7.6 | — | Enforcement limits | Acknowledged: the preflight checks declarations; doors, the freeze guard, seals and the user's review cover the rest. |
| 7.7 | [M] | No visuals | Applies: Markdown, CSV, JSON/JSONL and code only. |
| 8 | — | Change log | Not edited. |
| 9.1 | [M] | Purposes | Applies: every run declares a non-official purpose (`diagnostic`, `benchmark`, `parity-test`); runners refuse a missing or official purpose. |
| 9.2–9.3 | [M] | GPU only for official evaluations; the single gate | Not applicable: no official evaluation exists. The official gate is not used or modified. |
| 9.4–9.5 | [M] | Capability coverage, receipts, conservation | Not applicable to non-official tools; the FSW adapter records its own per-batch timing, device, output checksum and counts. |
| 9.6 | [M] | Permanent CPU/GPU parity (TypeScript authoritative) | Applies to the FSW adapter: the TypeScript reference is authoritative; parity is bit-identical (zero tolerance). No file of the accepted evaluator's evaluation manifest changes. |
| 9.7 | [M] | Stale-port protection | Applies: `tools/gpu-backend/verify-acceptance.sh` is run at the start and at the end; it must stay VERIFIED. |
| 9.8 | [M] | Non-official CPU evaluation | Applies: all CPU work is under non-official purposes and never presented as optimization evidence. |
| 9.9 | [M] | Activation by the acceptance record | Not applicable (no official run); the record is re-verified, never written. |
| 9.10 | [M] | Merge gate and entrypoints | Applies: the new `src/qqq-multi-hour-feasibility/` contains no search machinery (no NSGA-II/Sobol import, worker `Pool` class, forked evaluation workers or search lanes), so the entrypoint audit needs no registry change; `npm test` (with the policy tests) is run before completion. |
| 9.11 | [M] | Manifest `evaluationBackend`; no evasion | Applies: `{ policy: "non-official-cpu", purpose: "diagnostic", justification }`; the study pins the current 5.0.0. |
| 9.12 | — | Enforcement limits | Acknowledged. |
