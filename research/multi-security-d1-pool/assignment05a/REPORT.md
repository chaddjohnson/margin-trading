# MSD1 A05A preparation and shared-host pilot — report (blocked at Gate SD05)

**Recorded 2026-12-18T16:49:15Z.** Read-only stage 0 only. Reporting follows the written-tables-only standard (no
visuals).

## 1. Decision

Blocked at **Gate SD05**: none of the four decisions in brief §1.2 has a recorded owner decision. Under §1.2 this
handoff returns the decision list (`DECISIONS.json`, `NEXT.md` §1) and the existing evidence.

It does none of the following:

- dependent changes;
- runner construction;
- market-data reads;
- evaluations;
- passive host baselines;
- pilots.

There is no A05A execution authority. Nothing is queued.

## 2. Identity and starting state

| Item | Value |
|---|---|
| Repository | `/home/chad/projects/margin-trading` (Apollo), main checkout, the only study worktree |
| Branch / HEAD | `research/multi-security-d1-pool` @ `9dd7b4736cedfca015e22d6c413a61f1a6b1a06f`, equal to `origin` (ls-remote 2026-12-18) |
| `main` / `origin/main` | `5e13b61009f6…` (margin-replay), after `f584e3d5` (Storage Maintenance 02: policy 2.2.0, standard 6.0.0) |
| Untracked, not ours, preserved | `research/{d1-downside-protection-campaign,d1-downside-protection,gpu-phase10,msft-d1-growth,qqq-multi-hour-feasibility}/`, `tools/multi-security-d1-pool/sd04/__pycache__/` |
| Other worktrees, untouched | two locked Strategy Lab release worktrees; `margin-trading-replay` (`ops/new-l0-replay`, prunable) |
| Campaigns | `msd1-sd05` complete at Gate SD05; `sm02-cleanup` complete at its gate; watchdog passing (last pass < 60 s); 0 active `mtc*` services |
| Live or interrupted D1 units, locks, open ledgers | none. The `msd1-sd05` ledger: caps 0/0, spent `{}`, open `[]`, incidents `[]` |
| Existing A05A brief, protocol, pilot matrix, sizing, tests | none on any local or remote branch (path search for `a05`/`assignment05`) |

## 3. Gate SD05 decision record

| ID | Item | Requested in | Proposed in | Owner decision found | Status |
|---|---|---|---|---|---|
| SD05-G1 | Frozen 60 as conditional research membership, unchanged | SD05 NEXT §1.1 | draft §1.2 | none | unresolved |
| SD05-G2 | RF1 within preparation, own narrow test and acceptance | SD05 NEXT §1.2 | draft §1.2, §4 | none | unresolved |
| SD05-G3 | A05A preparation scope; whether a bounded pilot is authorized | SD05 NEXT §1.3 | draft §1.2–§1.4, §6 | none; no frozen pilot allowance | unresolved |
| SD05-G4 | Strict three-cap chronology kept; continuous risk supplementary | SD05 NEXT §1.4 | draft §1.2 | none | unresolved |

**Sources searched.** See `DECISIONS.json`, `searchedSources`:

- the study and SD05 records;
- both roadmaps (on HEAD and `main`);
- every commit since SD05;
- remote heads;
- every branch's file tree;
- the uploads;
- the campaign state.

The last owner-decision row in the study `ROADMAP.md` is 2026-12-17 (the SD05 brief, resolving Gate OPS01B). It
ends with "Stop at **Gate SD05**; do not begin A05A".

**Not equated with SD05 acceptance** (brief §1.2):

- OPS01B's conditional acceptance;
- the SD05 execution authorization;
- the Gate D3 A05A direction ("subject to its own frozen protocol, sizing and acceptance");
- the successful SD05 delivery.

**Interpretation.** The conversation asked to execute the attached brief. The brief makes Gate SD05 a precondition.
It calls these items proposals "awaiting confirmation", and it forbids inferring approval from "this draft". So the
instruction to run the assignment is not taken as confirmation of the four items.

## 4. Source of truth and continuity (brief §2, read-only part)

| Requirement | Result |
|---|---|
| SD05 source `abe4c5e0`, delivery `be7aa9ec`, checkpoint `9dd7b473` in history | PASS (ancestors of HEAD; not reset) |
| SD05 ZIP sha256 `c0f25469…`, 8,639,644 B | PASS; fresh extraction 4,657/4,657 `SHA256SUMS`; identity names source `abe4c5e0` |
| `SD05_FREEZE.json` file sha256 `cba0f002…` | PASS |
| Canonical content hash `ea06a208…` (sorted-key compact ASCII JSON without `contentSha256`, `sd05common.content_hash`) | PASS (recomputed) |
| Registry content hash `384dacf2…` recorded in the freeze | PASS |
| Protocol 1.0.0 `da42126f…`, `RULES.json` `c7c11630…` | PASS |
| Nine inputs: each file = its pin = SD04 `CHECKSUMS.sha256` | PASS 9/9 |
| 988 C24 round records omitted from the ZIP: present and pinned in SD04 CHECKSUMS | PASS 988/988 (SD04 CHECKSUMS 5,616/5,616) |
| Study CHECKSUMS 1,253/1,253; SD05 CHECKSUMS 4,625/4,625; seals 1,673 protected / 0 differ / 0 restored | PASS |
| Pre-delivery recovery note in the ZIP vs final state | reconciled: the ZIP snapshot (01:18:22Z, "IN PROGRESS", campaign RUNNING) predates the gate by design; the final record (`bundle/DELIVERY.md`, checkpoint at `9dd7b473`, campaign `complete`, handoff `attached`, ledger 0/0 closed) supersedes it. A packaging omission, not a scientific failure; SD05 must not be restarted from it |
| F1–F3 + R1–R7 implementation absent from the review package | recovered: `evidence/sd05-f1f3-r1r7.patch` = `git diff b0129ece 11bfd5f3` (sha256 `0165c94d…`, 204,272 B), byte-identical to the `aad74708` integration diff; trees `11bfd5f3` = `aad74708` = `d7f5161b…`; four commits `0ab215ad`, `a71da3e6`, `8bc06fc3`, `11bfd5f3` |
| Pinned campaign tool vs SD05 digest `ad6d5ffc…` | PASS on this branch and in the deployed watchdog snapshot (content re-hashed) |
| Current versions on Apollo | **conflict C1**: `main` has standard **6.0.0** (`ff6b9022…`, new [M] §6.6 storage lifecycle) and policy **2.2.0** (tool `73927f42…`, §18). The study branch has 5.0.0 (`68487de7…`) and 2.1.1 (`ad6d5ffc…`). The deployed watchdog is still `ad6d5ffc` (C2) |

**Requirements crosswalk.** These are read at version and hash level only. A full reading of the standard and policy
for the A05A protocol is preparation work under G3.

| Document | sha256 | Bearing on A05A |
|---|---|---|
| `CLAUDE.md` | `2fd6260c…` | GPU-only official evaluation, `--no-maglev`, supervised campaigns, §16 ZIP, commit and push |
| `AGENTS.md` | `e9b093f2…` | points to the documents below |
| `docs/claude/context-recovery.md` | `389ec58e…` | checkpoint top screen, verification of hashes |
| `docs/research/OPTIMIZATION_STANDARD.md` (branch) | `68487de7…` (5.0.0) | SD05 pin; `main` 6.0.0 adds the storage lifecycle |
| `docs/research/CAMPAIGN_OPERATIONS.md` (branch) | `b86ed584…` (2.1.1) | §15.7 reservation and settlement binding, §16 delivery; `main` 2.2.0 adds §18 |
| `docs/research/STORAGE_POLICY.md` (branch) | `c08a5eef…` | `main` adds §10 |
| `tools/campaign/README.md` (branch) | `9c86b88c…` | tool reference |
| SD05 brief / NEXT / REPORT / DELIVERY | `cf3d7ed8…` / `52c55e23…` / `a55a6254…` / `842fd4fb…` | the Gate SD05 items and the A05A proposal |

## 5. Existing evidence on the decision items

- **G1 (membership).**
  - The 60 are verified: 60 distinct; sizes 1–5 = 11/12/11/9/17; slots B 40, G1 5, G2 5, G3 3, G4 4, G5 3; only the
    11 names, in canonical book order; no COPX.
  - Name frequency: GDX 33, DE 31, XME 21, IBB 20, KBE 20, SLV 17, EWA 12, ITB 12, XLV 9, XBI 8, XLB 6.
  - Limitations are in SD05 `REPORT.md` §12 (retrospective, evidence-informed membership).
- **G2 (RF1).**
  - Still present: `tools/campaign/campaignops/supervisor.py:866` `unit_props['RuntimeMaxSec'] = str(max(1, int(guard)))`,
    identical on HEAD and `main`.
  - SD05 rehearsal evidence is in `security-discovery05/rehearsal/rf1/`.
  - Not reproduced here, because reproduction is preparation.
- **G3 (scope and pilot).** No pilot allowance, pilot matrix or GPU-second bound is recorded anywhere. The
  cumulative ceilings 50,000,000 / 144,000 s are untouched (spend 0 / 0).
- **G4 (continuous risk).** SD05's sealed results agree with the figures the draft quotes:
  - 2 of 204 complete legacy chains pass all three continuous caps (IBB+KBE and EWA, both strict).
  - 6 of the 8 strict chains fail the continuous banked-DD cap.
  - DE+XBI is $54,510.86.
  - 184 of 204 exceed the $35,000 report-only flag.
  - Flat-start continuous DD, and continuous DD through C19/C21, are reported **unavailable**: "SD04 did not retain
    the slice paths" (SD05 REPORT lines 149–150, 273).
  - Draft §3 asks for that claim to be checked against the sealed `security-discovery04/results/replay/` records and
    SD04's `replay.ts`/`replay_core.ts`. That is preparation work and was **not** done.

## 6. Measured, inferred, simulated, missing, untested

| Category | Items |
|---|---|
| Measured (this session, read-only) | every hash, count and ancestry check in §4; the campaign and unit state; the seal check |
| Inferred | that no owner decision exists outside the searched sources (the search covers every repository, remote, campaign and upload location reachable here) |
| Simulated | nothing |
| Missing | owner decisions G1–G4; a pilot allowance; host baseline; GPU sharing status; Multica activity evidence |
| Untested | RF1 fix; the A05A runner (it does not exist); SD04 continuous-path reconstruction; paired timings; projections |

## 7. Shared host

The Multica VM was not observed, inspected or touched, and no host counter was sampled. The brief's passive
observation is preparation work, which needs G3. No host-wide action was taken.

## 8. Amendments

None. No protocol, rule, threshold, pin or record was changed. The only repository changes are:

- this directory (`assignment05a/`);
- a new top screen in the study `RESEARCH_RECOVERY.md`;
- one row and the A05A status in the study `ROADMAP.md`;
- the MSD1 row in `docs/research/ROADMAP.md`.
