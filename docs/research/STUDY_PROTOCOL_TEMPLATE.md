# Protocol — <study name>

<!--
Template for research/<study>/PROTOCOL.md under docs/research/OPTIMIZATION_STANDARD.md. Replace every <…>, delete
sections that do not apply (say "not applicable: <why>"), keep the numbering. Keep each answer exact: values,
formulas, paths, seeds. "Optimize robustly" is not an answer.
-->

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (written and committed before the
governed work). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only).

## 0. Standard adoption (optimization standard read and adopted)

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` version `<x.y.z>`, sha256 `<64 hex>` |
| Read / adopted (UTC, from `date -u`) | `<read time>` / `<adoption time>` |
| Adoption manifest | `research/<study>/STANDARD_ADOPTION.json` (checked by `npm run research-preflight -- --study research/<study>`) |
| Scope | `optimization` \| `continuation` \| `diagnostic` |
| Brief | `research/<study>/brief/BRIEF.md`, sha256 `<…>` |
| Branch / base commit | `<branch>` from `<sha>` |
| Evaluation backend (standard §9, from 3.0.0) | official optimization: the attested GPU evaluator through `openOfficialGpuSession` (`evaluationBackend` in the adoption manifest; acceptance `config/gpu-backend/acceptance.json`, binary sha256 `<…>`, compatibility digest `<…>`, device `<GPU UUID>`); no CPU fallback — or, for a diagnostic, the non-official CPU purpose and its justification |
| Reference method (standard §4.8, if the study reproduces one) | `docs/research/methods/<METHOD>.md` id `<id>` version `<x.y.z>`, sha256 `<64 hex>` (also `referenceMethod` in the adoption manifest), with the stage map, omissions and budget equivalence in §7 — or "none" |

### Adaptations and departures

| ID | Standard § | Kind | What and why | User agreement (departures only) |
|---|---|---|---|---|
| `<AD1>` | `<§>` | adaptation \| departure | `<exact change and justification>` | `<brief line or session instruction>` |

## 1. Question, objective and outcomes

- **Question:** `<one sentence>`.
- **Objective:** net profit (realized + marked unrealized, after costs and interest), with a maximum minute DD
  ≤ `<$35,000>` on `<one fixed $100,000 principal budget>` (standard §2.1).
- **Primary-selection rule:** `<actual profit | robust profit | compromise: formula>`. Ranking uses the selection
  families; confirmation decides qualification only.
- **Roles:** actual-profit, robust-profit, balanced, lower-drawdown. Give each one's exact formula (standard §2.3).
- **Pareto set:** centre net, centre DD, neighbourhood p10 net, neighbourhood p90 DD (reported).
- **Valid outcomes:** `<e.g. a frozen primary; none; failed qualification>`. A negative result is a result.

## 2. Prior knowledge and provenance

- **Already examined:** `<which windows, studies and outcomes>`. The validation window is therefore `<previously examined
  history | untouched>`.
- **Incumbents:** each one, with its source path and sha256, and how it was chosen (independent, informed,
  browser-chosen, and with which data in view).

## 3. Data, doors and windows

- **Research date range** (standard 4.0.0 §1.3): `<R1>` of `config/research/date-ranges.json` (its validation end
  `<2026-10-30>`). The windows below are fixed now, before the research; newer data never move them (§1.12).
- **Canonical files and data provenance:** per instrument, the byte-prefix pin of every row through the validation end
  (`npm run datasets -- prefix <SYMBOL> --through <end>`: bytes, sha256, rows, last row) and the file's vintage
  (`config/market-data/vintages.json`); the same pins go into `STANDARD_ADOPTION.json` `dataPins`.
- **Common complete endpoint:** `<the validation end>`, verified complete in every instrument's file by `<how>`.
- **Windows:**
  - development 2016-01-04 → 2024-12-31;
  - validation 2025-01-02 → `<the validation end>`;
  - earlier cutoffs `<C19/C21/C23>` with their doors (sizes, sha256, last rows).
- **Data access:** doors are byte-prefix copies or verified byte prefixes of the canonical files (`pin`); a stage that
  reads the canonical files through the shared loader uses `access: 'development'` / `'validation'`
  (`src/lib/evaluation.ts`), which refuses an end after the range's and reads nothing after it. Manual evaluations of
  later data are labelled "manual post-validation evaluation" and never enter selection, qualification or validation
  (§1.13). Evidence categories (standard 5.0.0 §0.3, §1.16): name each result's category; prospective evidence about a
  frozen configuration needs its own pre-registered study (scope `prospective`, §1.15), never this protocol's
  post-validation runs.
- **Continuity:** continuous runs, no reset at a boundary. Period P&L = the change of the marked net between boundary
  closes. Report the reset and the whole-run DD.
- **The door log:** `results/doors.jsonl`. Validation data stay closed until `<the guard record>` is sealed and committed.

## 4. Controls, incumbents and comparison arms

- **Exact controls** with reproduction targets to the cent, native and harmonized.
- **Informed studies:**
  - the selectable incumbents and fixed combinations, **or**
  - the no-improvement fallback (standard §3.2).
- **Method arms where relevant:** fixed pooled; separately optimized then pooled; joint; staged. For each arm give its
  budget and provenance.
- **A convention change** (standard §3.5, from 2.1.0): A the frozen incumbent under the original convention, B the same
  phenotype under the new one, C the study's selection under the new one; the decomposition and the cross rows; how the
  new convention is keyed and how the original default is verified unchanged.

## 5. Engine and conventions

- **Engines and their parity targets:** `<paths>`.
- **Economics:** principal budget; per-side costs; interest (rate, day count); stop fills; shares (fractional or whole);
  dividends.
- **Native → harmonized bridge:** start, arming, warm-up, friction, split handling.
- **Funding rules:** for a pool, the architecture, priority, reservations and minimum allocation, and the funding
  lifecycle of each family: the current virtual-book behaviour (a refused entry keeps its virtual trade) or an
  experimental lifecycle, which is labelled in every result and never becomes a default without the user's review.

## 6. Space

- **Parameters:** boxes and grids, with exact incumbent values representable on them.
- **Structure:** dependencies and inactive genes; identity and behavioural equivalence (the ledger signature);
  cells/strata with protected budgets.
- **Protected investigation of multi-component participation** (standard §4.7; multi-symbol Growth pools and other
  pools whose components can crowd one another out): `<protected stratum | reserved promotion slots | report-only lane
  | not protected, because …>`, its budget in proposals and evaluations, and how its members are promoted, qualified
  and selected (by default under the same gates and primary rule). Not an equal-activity rule, not a requirement that
  the winner fund every component.
- **Optional per-D1-book emergency protection** (GPU Phase 11; off unless declared here): per D1 book off / fixed policy
  / searchable ranges inside the supported domain (`src/d1-emergency/domain.ts`; narrowed, never widened), the domain
  hash (`emergencyDomainHash`), its conditional genes and their canonicalization, and its neighbourhood treatment; see
  [docs/gpu/D1_EMERGENCY.md](../gpu/D1_EMERGENCY.md).

## 7. Search, budget and stopping (search studies)

| Lane | Distinct proposals | Backend evaluations (centres / neighbours / folds) | Stages | Cap |
|---|---:|---:|---|---|
| `<independent cell × n>` | `<…>` | `<…>` | `<screen, islands, rungs, refinement>` | `<…>` |
| `<informed>` | `<…>` | `<…>` | `<…>` | `<…>` |

- **Extension policy:** the triggers (frontier, robust objective, new behaviour), the caps, and progress per 10,000
  evaluations.
- **Stopping conditions,** with the recorded condition. Budget exhausted is not convergence.
- **Promotion shares:** centre-profit, robust and diversity (standard §2.4).

## 8. Robustness instrument

- **Neighbours:** radii, the distribution, boundary treatment, categorical inputs, dependent inputs, normalization.
- **Seeds:** the derivation (`deriveSeed('<study>', …labels)`). Confirmation seeds are independent of ranking.
- **Fidelities and statistics:** robust = ½ median + ½ p10; the p90 DD; breaches (share, mean excess, worst);
  distinct ledgers; draws equal to the centre; clipping.

## 9. Qualification gates (all must hold) and report-only evidence

| Gate | Requirement |
|---|---|
| `<Q1…>` | `<exact rule>` |

**Report-only evidence:** stresses, toggles, causal family removal, episode concentration, participation labels.

**Tail severity beside frequency** (standard §5.8, report-only, never a gate or a tolerance): for each neighbourhood,
the p90 and p95 DD, the **worst-10% mean DD** (the mean of the ⌈0.1 × n⌉ largest drawdowns), the breach share with its
Wilson 95% interval, the mean excess among breaches, the worst DD, the distinct ledgers behind the breaches, and the
small and wide families beside the main radius.

**Candidate consideration records** (standard §2.8; only when the user directs that a candidate stay under
investigation):

| Candidate | Original gate verdict (as sealed) | Descriptive evidence | User-directed consideration (source, date, scope) |
|---|---|---|---|
| `<label, id>` | `<e.g. fails Q3: confirmation p90 DD $…>` | `<diagnostics, validation, report-only figures>` | `<brief line or session instruction>` |

Consideration never relabels a gate, changes a sealed outcome, approves deployment or sets a tolerance.

## 10. Chronological procedure tests

- **Cutoffs and doors:** the fold selections are sealed and committed before their slices.
- **Sequential policy and switch charges:** `<…>`.
- **The frozen verdict rule:** `<…>`.
- **The verdict's consequence** (standard §1.8, from 2.2.0; also `chronologicalConsequence` in the adoption manifest):
  `<default: "no chronological support: the final selection is not a deployment-qualified candidate without an explicit
  user decision" | an adaptation, justified>`. State also:
  - the label of an informed lane's selection ("no independent chronological test");
  - that "no qualifying candidate" is a valid outcome.

  It is governance only: never a fitness term, a ranking input or a gate.

## 11. Validation plan (frozen before validation data open)

- **What runs:** the frozen members, the controls, tests V1…, report-only perturbations and stresses.
- **Fixed in advance:** what a failure means. No new winner, no rescue search.

## 12. Engineering gates

- **Gates:** parity, causality, accounting identities, single-family identities and synthetic tests (standard §5.1,
  §5.6).
- A parity failure stops dependent stages.
- **GPU (standard §9, from 3.0.0):** the official gate's live preflight and attestation before each search stage (and
  on every resume); the reachable domain's capability coverage; the receipt ledger and conservation (CPU-scored = 0);
  any change to an evaluation dependency during the study needs its CUDA counterpart, fresh Apollo parity evidence
  and a new acceptance record before official use (docs/gpu/PARITY_CHECKLIST.md).

## 13. Resources and recoverability

- **Containment:** the slice with MemoryHigh 44G / MemoryMax 48G / swap 0; units one at a time, or under that aggregate
  cap.
- **Campaign supervision** ([CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md)):
  - the campaign manifest (path, campaign ID) covering every authorized stage, from the first expensive stage to
    commit/push, ending in this study's owner gate;
  - per-stage resources (`memoryHigh`/`memoryMax`, `heapMiB` sized from the pilot, preapproved `memoryRetry` steps,
    `diskPeakGiB`, VRAM);
  - stall windows for legitimately quiet phases;
  - exit-code classes for the runner's stop codes;
  - the hard caps as `budget.caps`;
  - whether a planning forecast is binding (default: advisory);
  - for `continue` stages: the checkpoint verifier (`checkpoint.verify`), the milestone contract
    (`progress.milestoneSeconds`) and `timeouts.maxSeconds`; per-job `helper disk-admit` for disk-heavy batches;
  - the handoff ZIP (`bundle/<study>-handoff.zip`, the gate's `handoff`), attached in the conversation at the gate or
    at any partial or blocked stop ([CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md) §16).
- **Execution settings:** workers, caches, the pressure threshold and the gc cadence.
- **Pilot:** the benchmark (optimization studies) and the interruption tests (graceful, unit kill, worker kill).
- **GPU (from 3.0.0):** batch size, VRAM budget, batch timeout and the server inside the slice; the benchmark measures
  end-to-end GPU throughput of the study's own jobs; the interruption tests include a killed GPU server.
- **Storage plan** ([STORAGE_POLICY.md](STORAGE_POLICY.md)): the peak simultaneous disk estimate (raw and compressed
  archives, records, WAL/SHM, datasets, logs, compression temporaries, the largest restore; unknowns refused) checked with
  `python3 -I tools/storage/storage_preflight.py plan` before the first expensive stage and re-planned with pilot-measured
  sizes; `monitor` between stages (100 GiB reserve, 120 GiB warning); compress-at-close; the dataset-cache policy.
- **Storage lifecycle (standard 6.0.0 §6.6; [STORAGE_POLICY.md](STORAGE_POLICY.md) §10):** the campaign manifest's
  `storage` block — the pinned estimate file (one item per category: outputs, temporary, verification,
  archive-restore, evidence, handoff), the study's output roots, and an explicit rule per output kind (`compress`
  with its reader, `duplicate` with the retained copy inside the study, `keep`), with `deferred` for outputs still
  needed by handoff verification or review and `notBefore` for retention dates; validation, holdout and prospective
  material is `keep` unless this protocol names its verified retained copy. The `storage-maintenance` stage sits
  immediately before the owner gate with its `diskPeakGiB`. A study without outputs states its opt-out and reason.

## 14. Integrity

- **The freeze records:** the protocol, amendments, brief and fixtures sha256; the code digest; the data and door pins;
  `HEAD`; budgets; the resource contract.
- **Sealed records:** write-once with `seals.jsonl`. Git does not keep the read-only bit: after a checkout, switch or
  merge that touches `research/`, check the modes (`tools/gpu-phase5/seal-protect.ts --check`; restore with `--apply`,
  which changes modes only of files whose content verifies; STORAGE_POLICY.md §7).
- **Checkpoint:** `RESEARCH_RECOVERY.md` per [context-recovery.md](../claude/context-recovery.md).

## 15. Reporting commitments

- **Format** (standard 2.0.0 §7.7, mandatory): written analysis, Markdown tables and machine-readable results (JSON,
  JSONL, CSV) only. No charts, plots, SVGs, screenshots, images, dashboards, HTML visual reports or PDFs, and no time
  spent rendering or inspecting graphics, unless the brief explicitly asks for one (a recorded departure).
- **Windows:** development, validation and full-history net, each with the realized/unrealized split.
- **Drawdown:** DD in dollars and as a percentage of the fixed budget, with its dates.
- **Activity and costs:** trades, wins/losses, exposure, interest and costs; family contributions (booked and
  causal); open positions; funding refusals.
- **Robustness:** neighbourhoods, the breach disclosure and the tail severity (standard §5.5, §5.8).
- **Participation attribution** (standard §2.9) for any unfunded, token or rarely funded component: signals, filters
  and eligibility, real capital competition (named occupants), virtual-state waiting and search/promotion attrition,
  each separately; all opportunities and independent episodes; actual versus virtual time invested.
- **Chronology:** fold and sequential results, including procedure failures, and the precommitted consequence of the
  verdict (standard §1.8).
- **Chronological exposure disclosure** (standard §5.9, from 2.2.0; report-only, never a gate, ranking input or
  tolerance). For each fold primary and final candidate:
  - the open-lot share of training net at each cutoff (state the ≤ 0 handling);
  - the largest open lot's market-value multiple and its give-back on the next slice;
  - the per-lot MAE distribution and loss severity (training and next slice);
  - the D1 maximum-hold-window tail stress on the declared reference history `<path, dates, disjoint | proxy |
    in-sample stress>`;
  - the training neighbourhood on the next slice (breach share with its Wilson interval, median and worst slice DD).

  Also state the evidence limits: previously examined history, and the $35,000 ceiling as a research criterion rather
  than a loss limit.
- **Search:** coverage and attrition; the stopping condition.
- **Compute and resources:** compute, and the observed memory and CPU use.
- **Limitations:** uncertainty and limitations, including "historical compliance is not a guarantee".
