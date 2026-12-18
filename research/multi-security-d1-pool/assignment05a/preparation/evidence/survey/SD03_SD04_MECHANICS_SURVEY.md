# SD03/SD04 runner mechanics survey (agent survey, 2026-12-18)

Provenance: a read-only subagent survey made during A05A preparation (Explore agent, this session). It is a
pointer map with file:line references, not a sealed record; every figure used by the A05A protocol, the runner or
the pilot costing is re-derived from the cited files in its own evidence (see `../../pilot/` and `../../protocol/`).
R = research/multi-security-d1-pool, S = src, T = tools.


Path prefixes: **R** = /home/chad/projects/margin-trading/research/multi-security-d1-pool, **S** = /home/chad/projects/margin-trading/src, **T** = /home/chad/projects/margin-trading/tools.

**Context.** A05A preparation is authorized; the pilot is not, at 0 evaluations / 0 GPU-s (R/assignment05a/brief/CONTINUATION_2026-12-18_PREPARATION_AUTHORIZATION.md:13-18). No A05A protocol, runner, pilot matrix or sizing exists (R/assignment05a/REPORT.md:33). **SD04 ran no search:** it screened fixed SD03 phenotypes (R/security-discovery04/PROTOCOL.md:11-13, AD2 :353). SD03 is the only joint-search precedent, and its jobs were one-book.

### 1. Opening a job and per-job overhead
- **Opening sequence** (S/multi-security-d1-pool-sd04/jobs.ts `withSd4Job` :274-452):
  - adoption preflight, then ledger `usage()` and `launchRefusal` (:279-284, :200-214);
  - `openJob` (:290-304) with identity {protocol, stage, definition, pool-domain hash}, a shared dataset cache per door, and the ledger `start` row (:319);
  - `openSd04Door` ("door" phase, :369), then a check that the domain has the cap feature and no cooldown (:376-378);
  - `openOfficialGpuSession` ("session" phase, :380-389), `GpuPool` with batch 8192 / linger 30 ms / 8 workers (:392-400; S/multi-security-d1-pool-sd04/context.ts:98-106), then `EvalLab` with `maxFresh` = the planned bound (:404-415).
- **API shape.** `JobOptions` / `JobContext` are at S/gpu-jobs/jobs.ts:64-115 and `openJob` at :183. The wrapper S/gpu-backend/officialRunner.ts exits 3 before import unless purpose, preflight, gate import and `--no-maglev` all hold (:4-9, :30-56).
- **The 29 gate charge = 28 parity subjects + 1 smoke** (S/multi-security-d1-pool-sd04/jobs.ts:58-60; SD03 identical at S/multi-security-d1-pool-sd03/jobs.ts:52-53).
  - Parity = `poolParitySet(poolDomain, 2×14)`, seeded `deriveSeed('gpu-backend','preflight-pool', domainHash, i)`; odd i are detail runs (S/gpu-backend/official.ts:179-187, :514).
  - The 28 subjects are also replayed on the CPU (:516-535). Smoke is at :461. Dataset export is at :482.
  - The charge is nominal (EvalLab does not count it). It is added to the ledger per attempt (jobs.ts:176, :352). SD04: 4,006 attempts × 29 = 116,174 (R/security-discovery04/TABLES.md:394).
- **Door parse** (R/security-discovery04/analysis/door-timing.json):
  - fresh 5-symbol: 4.70 s (D19), 10.64 s (D24); one extra symbol 0.75 / 1.74 s; memoized ≈0;
  - 11-symbol: 10.2 / 16.2 / 21.8 / 24.6 s (R/security-discovery04/results/plan/sizing-AM4.json `parse11`).
- **Measured overhead, SD04 campaign** (my aggregation of R/security-discovery04/results/ledger.jsonl phases):
  - door phase median 0 s, because symbol doors are memoized per round process (S/multi-security-d1-pool-sd04/doors.ts:24-49);
  - session (dataset rebuild + gate; datasets were dropped after every job, R/security-discovery04/PROTOCOL-1.1.0.md:150-157): medians 6.3 / 10.0–10.2 / 13.7–14.1 / 15.1–15.6 s;
  - wall − body: 6.4–7.0 / 10.2–10.5 / 13.9–14.4 / 15.3–15.8 s (D19/D21/D23/D24);
  - NEXT gives 6.6 / 10.4 / 14.2 / 15.6 s (R/security-discovery04/NEXT.md:86).
  - Fresh-process pilot overhead was 11.5–25.0 s (R/security-discovery04/results/plan/sizing.json `overheadPerDoor`).
- **Throughput, SD04** (5-symbol superset doors, mixed 1–5 books, batched; aggregated from R/security-discovery04/results/plan/job-timing.jsonl, ms per fresh evaluation):

| Mode | D19 | D21 | D23 | D24 |
|---|---:|---:|---:|---:|
| P1 draws | 0.659 | 0.858 | 0.983 | 1.081 |
| P2 | 1.528 | 2.070 | 2.307 | 2.447 |
| Census | 0.754 | 1.186 | 1.304 | 1.378 |
| P2 single-centre runner-up calls | 2.95 | 3.15 | 3.72 | 4.39 |

- **By book count** (pilot small calls, R/security-discovery04/results/pilot/pilot-D19.json and pilot-D24.json `modes`, D19 / D24):
  - P1: 2-book 1.08 / 1.32 ms, 5-book 1.77 / 2.55 ms;
  - P2: 2-book 1.61 / 1.97 ms, 5-book 2.42 / 3.97 ms;
  - latency floor: a 5-evaluation call took 884 / 1,209 ms.
- **SD03, one-book doors:**
  - pilot rate 1,133 (D19) → 705 (D24) requested/s; job overhead 5.28 s (R/security-discovery03/results/plan/sizing-AM1.json);
  - campaign symbol jobs, overhead included: 2,393 / 2,025 / 1,600 / 1,506 requested/s (C19…C24; my aggregation of R/security-discovery03/results/ledger.jsonl).

### 2. What a search job contained, and how counts work
- **SD03 symbol-cutoff job** (R/security-discovery03/PROTOCOL.md:124-156; AM1 R/security-discovery03/AMENDMENTS.md:34-45):
  - 9 lane cells (8 D cells + protected P.A0) × 6 replicates = 54 broad lanes, plus ≤2 replicate rounds;
  - **broad lane** (S/vg-l0-full-joint/budgets.ts:82): screen 512 → promote 64 (+16 neighbours each) → 2 NSGA-II islands × 256 new (population 32, up to 16 islands, S/multi-security-d1-pool-sd03/budget.ts:24) → rung 2 12×64 → rung 3 6×128 → one refinement pass (refineN 16, ≤230 moves) → shortlist 3;
  - **refinement**: plain cell + ≤5 cells × L = 3 lanes (informed schedule, ≤24 seeds, 4 → 16 islands × 384, shortlist 6);
  - then qualification (650 per member) and matched references.
- **Lane caps:** 90,000 / 174,000 (budget.ts:62-65 via `laneWorstCase`, budgets.ts:101-112).
- **Actuals over 44 jobs** (my sums over R/security-discovery03/results/{search,qualification,matched}):
  - broad 42.49 M over 2,376 lanes (17,882 per lane); refine 34.31 M over 792 lanes (43,325); rounds 2.10 M over 117 lanes;
  - qualification 7.63 M (650 × 11,743 members); matched 0.17 M;
  - about 1.97 M requested per job.
- **Selection draws were added, not inside the lane budgets:** "symbol job = lanes × lane caps + 650 per shortlisted member" (R/security-discovery03/PROTOCOL.md:153). The 650 = 2 + 8 + 2×128 + 3×128 (S/multi-security-d1-pool-sd03/budget.ts:67-68).
- **SD04:** P1 = centre + 256 = 257 per centre (R/security-discovery04/PROTOCOL.md:139-141). P2 = 394, with the 256 selection draws "reused by identity" (S/multi-security-d1-pool-sd04/evidence.ts:13-18, :52).
- **The A05A planning basis never prices the 2×128 selection draws** (R/security-discovery04/NEXT.md:92-96; R/security-discovery05/NEXT.md:35-49). The brief requires proof of whether they are inside E (BRIEF.md:37; CONTINUATION:128).
  - If added for 10 centres per composition × cutoff: +614,400 requested.
  - If added per arm: +1,843,200.
- **Counting** (S/gpu-backend/lab.ts):
  - requested = fresh + hits;
  - hits = archive reads + in-flight waits (:286-296);
  - duplicate keys within one call count as neither (:281-283);
  - `maxFresh` applies to archivedAtOpen + fresh and is checked after a call, so a call can overshoot (:367-369);
  - ledger requested = fresh + hits + 29 (jobs.ts:176; R/security-discovery04/PROTOCOL-1.1.0.md:40-43).

### 3. Selection and qualification
- **Robust order:**
  - R = ½P50 + ½P10 of the pooled unique selection draws; failed draws count at −C0 (R/security-discovery04/PROTOCOL.md:110-112);
  - band = R ≥ R* − 2%·|R*|; inside the band, selection P10 descending; outside, R descending;
  - ties: selection P90 marked DD, centre banked DD (liquidation), centre marked DD, centre principal loss (liquidation), active inputs, id, key/label;
  - code: S/multi-security-d1-pool-sd03/select.ts:36-61 and S/multi-security-d1-pool-sd04/strata.ts:270-294.
- **Q1–Q6** (S/vg-l0-risk-envelope-pilot/qualify.ts:95-102; S/multi-security-d1-pool-a03/evidence.ts:81-100; S/multi-security-d1-pool-sd03/qualify.ts:11-17):
  - Q1: centre net > 0;
  - Q2: centre passes re-40-25-25 (marked DD ≤ $40k; principal loss and banked DD on the liquidation basis ≤ $25k);
  - Q3: unrounded confirmation P90 of each gated metric ≤ its limit;
  - Q4: unrounded confirmation P10 net > 0;
  - Q5: 10 bps stress net > 0 and its envelope passes;
  - Q6: every member book has ≥ 1 funded lot.
- **Eight stresses:** cost 0 / 2 / 10 / 20 bps, interest 14%, stop slippage +10 / +25 bps, next-open stops (S/vg-l0-risk-families/qualify.ts:90-96; S/vg-l0-full-joint/qualify.ts:112; S/vg-l0-n-successor/qualify.ts:37-41).
- **394** = detail centre + centre + 8 stresses + 3×128 (S/multi-security-d1-pool-sd04/evidence.ts:200-205). Detail must equal centre, and centre must equal the census row (:221-226).

### 4. Genome and pool configuration
- **Per searchable book** (S/d1-pools/genome.ts:252-292):
  - categorical: family A–D, gate, activation (entry-day / next-session);
  - 8 ordinal D1 genes: X, Y, stop, hold, L, buffer, P, W;
  - 6 controls: d, hx, g, k, r, c;
  - `em.on`, `cap.on` plus `cap.days` (10 levels; S/d1-hold-cap/domain.ts:132-133);
  - active genes by structure: :314-322.
- **SD04 job domain:** S/multi-security-d1-pool-sd04/jobs.ts:72-104. CAP_DAYS = 5…180 (S/multi-security-d1-pool-sd03/context.ts:88); EM_POLICY = AND/975/1/100 (:93).
- **Protected plain lane:** family A, no gate, cap OFF, emergency OFF; the activation gene stays free (R/security-discovery03/PROTOCOL.md:113-116).
- **poolCapability** in config/gpu-backend/acceptance.json (sha256 76ff80fd…): sizes 1–5, emergency off / fixed / search, holdCap 1–3650 days. Checked at S/gpu-backend/acceptance.ts:119-150.
- **Tie order** = book order = DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB (S/d1-pools/topology.ts:95; S/multi-security-d1-pool-sd03/context.ts:70).

### 5. Seeds
- **Derivation:** `deriveSeed` = SHA-256 of `labels.join('|')`, first four uint32 words, fed to sfc32 (S/optimizer/rng.ts:5-9).
- **SD03:** namespace `msd1-sd03` (S/multi-security-d1-pool-sd03/context.ts:81-82).
  - Lane keys `<C>/D/broad/<cell>/R<r>` and `<C>/D/refine/<cell>/R<r>` (S/multi-security-d1-pool-sd03/stages.ts:217, :243); the GA seed uses `seedOf('ga', index, …, seedKey)` (search.ts:354, :674).
  - Families use ('select'|'confirm', rep, cutoff) (S/multi-security-d1-pool-sd03/qualify.ts:315-317). The symbol never enters a seed.
- **SD04:** `seedOf('nbhd', role, rep, cutoff)` (S/multi-security-d1-pool-sd04/candidate.ts:76); rescue and control samples at S/multi-security-d1-pool-sd04/strata.ts:119, :218.
- **Seeded arm:**
  - SD04 NEXT says "from the SD03 banks and SD04 selections" (R/security-discovery04/NEXT.md:69);
  - SD05 NEXT says "only from that cutoff's own or earlier SD04 evidence"; no later seed or result may inform an earlier search (R/security-discovery05/NEXT.md:66-73);
  - records: R/security-discovery03/results/selection/<C>{.json,/<S>.json} and R/security-discovery04/results/<C>/selection.json.

### 6. Door pins
- **Pin file:** R/security-discovery03/data/DOOR_PINS.json, sha256 b3d62ac4…7967, pinned in R/security-discovery04/results/protocol-freeze.json `doorPinsSha256`.
  - Contents: first session 2016-01-04; D19/D21/D23/D24 last session 2019-12-31 / 2021-12-31 / 2023-12-29 / 2024-12-31; capUtc = the next day at 05:00Z; sessions 1,006 / 1,511 / 2,012 / 2,264.
  - There are 44 per-symbol byte-prefix pins (bytes, sha256, lastRowUtc). Example: DE D24 is 49,472,387 bytes, sha256 989b370f…, last row 2024-12-31T23:05Z.
  - Split ledger: config/market-events/splits.json, sha256 e5bde427….
- **Guards:**
  - refusal past 2024-12-31 or past capUtc (S/multi-security-d1-pool-sd03/doors.ts:49-50);
  - size, sha256, last row, splits and session count checked on open (S/d1-pools/door.ts:157-243);
  - SD04: only the four doors (S/multi-security-d1-pool-sd04/doors.ts:57), SD03's prefix file must already exist (:35-39), end-date check (:33), pool-door end check (:67).
  - Each superset door's pin (`poolDoorPin`) is logged in R/security-discovery04/results/doors.jsonl.

### 7. Checkpoints, sealing and exit codes
- **Ledger** (R/security-discovery04/results/ledger.jsonl): `start` {t, job, stage, planned} and `end` {outcome, wallSeconds, fresh, hits, requested, gateCharge, phases, parsed} (S/multi-security-d1-pool-sd04/jobs.ts:108-122, :342-361).
  - Pairing (:152-190): a resumed (superseded) start is charged its wall time to the next start plus its planned bound plus 29. That is conservative double-charging.
- **Job records:** R/…/results/jobs/<job>/{job.json, events, receipts, telemetry, complete.json} (S/gpu-jobs/jobs.ts:5-13). Archive and checkpoint live in cache/jobs/<job>.
- **Attestations:** R/results/gpu-attestations/<run>-<time>.json (S/gpu-backend/official.ts:31, :655).
- **Sealed records:** written once, mode 0444, logged in seals.jsonl (S/multi-security-d1-pool-sd04/records.ts:20-42); per-door gzip records.
- **Resume:** a door without a sealed record is pending (stages.ts:1552). An existing job requires `--resume` (:1588), and the identity must match exactly.
- **Stop latency:** a requested stop takes effect only at the next call (R/security-discovery04/AMENDMENTS.md:16-24).
- **Exit codes, campaign.sh** (T/multi-security-d1-pool/sd04/campaign.sh:18-21):
  - 0 complete; 3 reprojection safe stop; 4 reconciliation mismatch; 6 checkpoint without subjects; 7 disk below reserve; 8 commit not verified;
  - 2 for helper failures (:121-122, :148-150);
  - recon exit 5 = pending, which loops (:160-166);
  - `stop_check.py` exits 1 on any check failure.
- **Reference job adapter** (T/campaign/fixtures/job_adapter.py):
  - flow: reserve → child job → settle exactly once → progress;
  - exits 0 done, 3 budget refused, 70 integrity, 75 failed twice, 76 safe stop (:5-19, :103-148).

### 8. What is already written about A05A
- **SD04 NEXT §5 costing** (R/security-discovery04/NEXT.md:88-115) and the brief basis table (BRIEF.md:79-85): 36,000,000 + 945,600 + 20,880 = 36,966,480; with +1% = 37,336,145.
- **Ceilings:** 50 M requested / 144,000 GPU-job-s (BRIEF.md:77).
- **Example manifest** with "Gate A05A" and these caps: T/campaign/README.md:270-291.
- **My reproduction of the GPU-hour range:**
  - The low end matches: 11.96 h for 60 compositions, 7.98 h for 40, using job-timing P1/P2 rates plus the NEXT overheads × 1.01.
  - **The high end does not match exactly:** I get ≈25.1–25.5 h against the stated 25.9 h. I found no script that generates it.

### Flags
1. **Conflicting selection rule.** R/assignment04c/CAUSAL_SELECTION_DESIGN.md:111-115 chooses inside the band by "highest confirmation p10" and lists different tie-breaks. That contradicts SD03/SD04 (selection P10; confirmation never ranks) and the brief.
2. **Confirmation jobs are unpriced.** "Top 10 per composition and cutoff" (NEXT:93) is described in the brief as "across arms" (BRIEF:82). Ranking across arms needs jobs separate from the 720 arm jobs, so their 29-evaluation gates and overhead are not in the 720×29 line.
3. **Cap gene encodings differ.** SD03 uses a single 11-level ordinal gene (OFF last); the pool domain uses on/off plus 10 levels of days.
4. **Door choice is open.** SD04 used supersets, and its identity gate covered 1-book rows only (R/security-discovery04/PROTOCOL.md:53-54).
5. **Exit-3 collision.** officialRunner's exit 3 on a policy refusal collides with campaign.sh's exit 3 safe stop.
6. **Exit 5 meaning differs.** In SD04, recon exit 5 meant benign "pending"; the brief treats 5 as fatal.
7. **Header contradicts code.** S/multi-security-d1-pool-sd04/candidate.ts:16-17 says seed labels ('select'|'confirm', …), but the code at :76 uses 'nbhd'.
8. **Seed vs parameter wording.** SD05 says "no … SD04 centre becomes an A05 parameter" (R/security-discovery05/PROTOCOL.md:14-15), while the seeded arm takes SD04 selections. The protocol must state the distinction.
9. **E = 50,000 is far shallower than SD03.** It is ≈2.8 SD03 broad lanes and ≈2.5% of one SD03 job; A04C estimated ≈4 M per pool per cutoff (CAUSAL_SELECTION_DESIGN.md:155).
10. **Throughput depends on concurrency.** The SD03 pilot ran at 705–1,133 requested/s against 1,506–2,393 in the campaign, and calls have a latency floor of about 0.9–1.2 s. Sequential small generations would be latency-bound.
