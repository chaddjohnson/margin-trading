# API survey for the A05A official core (2026-12-19; read-only agents over src/ only; file:line at b05367f0)

Pointer map for implementation; re-derive from the code before relying on a detail.

## Official path
- `openOfficialGpuSession(spec)` (src/gpu-backend/official.ts:250): spec `{study, job: JobContext, purpose:'official-optimization',
  door: PoolDoor, domain: d1PoolDomain(pd,{risk:true}) (domain.ts:254), poolDomain, plannedBatch, hostWorkers?}`. Checks in order:
  purpose, runtime (--no-maglev), acceptance/pins/source, job owner, binary/server/compat/device, capability, topology vs
  poolDomain (poolCapabilityProblem), smoke, memory, dataset export, parity (28 subjects PP:0..27 from the job's own pool
  domain + smoke = gate 29, not Lab evaluations), attestation → `research/multi-security-d1-pool/results/gpu-attestations/<runId>-<ISO>.json`.
  Returns `{server, pipeline, info, attestation, attestationFile, datasetFile}`; closed via `lab.close()` → `GpuPool.close()`.
- `openJob(o)` (src/gpu-jobs/jobs.ts:183): study must match `/^research\/[A-Za-z0-9][A-Za-z0-9_.-]*$/` (no nested slash) →
  use `research/multi-security-d1-pool` + `cacheRoot`/`resultsRoot`. Owns lock, job.json, events/receipts/telemetry jsonl,
  Lab archive, dataset cache. Helpers `labOptionsOf(job)`, `poolFilesOf(job)`.
- SD04 order (sd04/jobs.ts:274-452): requireStandardAdoption → openJob → open door → d1PoolDomain → openOfficialGpuSession →
  `new GpuPool({door, session, ...poolFilesOf(job), batchSize:8192, lingerMs:30, domainFeatures, log})` →
  `new EvalLab({...labOptionsOf(job), door:name, doorPin, purpose, pool, backend, codeDigest, maxFresh})` → lab.open() → body →
  lab.close('job-end'), job.complete, job.release; on error lab.close(kind), job.release.
- EvalLab (lab.ts): `evalMany(items: PoolItem[], tag)`; PoolItem `{pool: PoolCandidate, options: PoolEvalOptions, detail?, risk?}`;
  key = poolEvalKey + |detail + |risk; fresh/hits per tag (`tallies`), duplicate key inside one call counts neither;
  `maxFresh` enforced; `lab.compute` → {unique, fresh, archiveHits, workerSeconds, wallSeconds, tallies}. `PoolLike` (lab.ts:107)
  = start/run/requestStop/stopping/close (a CPU fixture pool can implement it).
- Records (src/d1-pools/evaluate.ts): PoolRec {id, topology, net, realized, unrealized, dd, ddDaily, lots, wins, losses,
  interest, costs, books{lots,…}, funded[], sessionsHeld, sessions, periods[{boundary,equity,after,dd}], signature, rc, em, cap?};
  envelope {bankedDdMarked, bankedDdLiquidation, principalLossMarked, principalLossLiquidation}; PoolDRec adds risk.rows.
- Stresses = `{friction: {...}}`: cost 0/10/20/2 bps (costBps), interest 14% (rate 0.14), stop slippage +25/+10 (stopSlippageBps),
  next-open (stopFill). Allowed option keys: friction, d1Arm, fundFrom, enabled, wholeShares, blackouts, boundaries.
  Slices: `{boundaries:[end]}` legacy, `{boundaries:[end], fundFrom: slice[0]}` flat start.
- Doors: SD03 DOOR_PINS (security-discovery03/data/DOOR_PINS.json) → `doorSpecOf` (sd03/doors.ts:41) → `openPinnedPoolDoor`
  (d1-pools/door.ts:223: size, sha, last row < capUtc, splits ledger, sessions) → `poolDoorOf` (shared calendar).
- CPU reference: `evaluatePool/evaluatePoolDetail(door,c,o,{cache:false})`, `envelopeOfPool`; purpose via
  `assertNonOfficialCpuRun` (purpose.ts:53), `requireEngineRuntime` (runtime.ts:70).
- Fixture doors: `fixturePoolDoorOf(label, histories)` (door.ts:86); generator `poolFixtureDoor(seed,{sessions,symbols,…})`
  (src/gpu-phase12/fixtures.ts:29).

## Search / selection pieces
- Sobol (optimizer/sobol.ts): `new Sobol({dimensions ≤16, scramble:{seed}})`, `next()`; A01 "Latin supercube": blocks of ≤16
  genes, block b>0 rows Fisher–Yates permuted (multi-security-d1-pool/space.ts:635).
- nsga2.ts (minimize): Scored{id,genome,objectives,violation}, constrainedDominates, fastNonDominatedSort, selectSurvivors,
  tournament, sbx, polynomialMutation, hypervolume2d; ParameterSpace via `spaceOf(levels)` trick (sd03/search.ts:179).
- rng.ts: `deriveSeed(...labels)` = sha256(labels.join('|'))[:16] → 4×u32 LE; `Rng` sfc32 (15 warm-up), next/int/nextUint32;
  state save/restore `rngState/rngRestore` (growth140-vgt-s8m/checkpoint.ts:107).
- Genome (d1-pools/genome.ts): poolGenes, canonicalPoolGenes (inactive → 0), decode/encodePoolGenes, samplePoolGenes,
  mutatePoolGenes, crossoverPoolGenes (per book), poolNeighbours (±1 active ordinal), poolDomainCount, fixedPoolDomain.
- Neighbourhood: `latinOffsets(n,dims,rng)` (study5-gdx-b5-three-etf/grid.ts:90); `perturbBook` (a03/instrument.ts:103; radii
  X10 Y2 stop10 hold2 L10 buffer10 P10 W20; controls d10 hx2 g10 k0 r5 c10; clipped to the box widened to the centre);
  SD04 `unitsOf(role,rep,cutoff,n)` 154 columns = 14 × 11 symbols (SD03 order), `familyOf` (sd04/candidate.ts:99; duplicates of the
  centre or earlier rows dropped; any invalid book → invalid row), `uniqueDraws`.
- Stats: `nbStats` (vg-d1-growth-joint/fitness.ts:38): failed neighbour = net −100,000 / DD +∞; robust = r2(½ median + ½ p10).
- Robust order: sd04/strata.ts:279 `robustOrder<T extends Rankable{key,id,robust,p10,p90Dd,bdLiq,dd,plLiq,activeInputs}>`, band 2 %.
- Qualification: sd03/qualify.ts:256 `verdictOfArm` → pilot qualify.ts:67 (Q1–Q6); policy `re-40-25-25` = RE_EXPERIMENTAL
  (risk-envelope/policy.ts:60); stresses list vg-l0-n-successor/qualify.ts:37.
- Chains: a04c/chains.ts:17 `chainOfRows`; switch charge $50 per open lot closed or adopted; SliceRow {label,id,boundary,
  boundaryEquity,sliceNet,sliceDd,closes,lots}.
- Seeds: sd04/banks.ts:83 `banksOf(C)` reads SD03 results/selection/<C>.json + <C>/<S>.json, verified by readSd03Sealed (0444 +
  seals.jsonl sha); sd04/candidate.ts:34 `poolCandidate(members)` (EM_POLICY AND 975/1/100; cap {mode:'on',days}).
- SD03 NSGA objectives `[-centre.net, -nb.robust, nb.p90Dd]`, violation parts net/dd/pl/bd/p90…/structure (multi-security-d1-pool/
  fitness.ts:58-90; vg-l0-risk-envelope-pilot/fitness.ts:154).
