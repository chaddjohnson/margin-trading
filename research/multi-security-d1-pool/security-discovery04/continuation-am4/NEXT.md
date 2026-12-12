# MSD1-SD04 AM4 — next step: the owner's decision after the exit-3 stop

The AM4 campaign stopped at the frozen reprojection after its first job (`SUMMARY.md` §2). PROTOCOL-1.1.0 §5 says the
controller "stops at that safe checkpoint for the owner". It therefore does not resume without your decision. Every
option below keeps the scientific design, the sizing model, the 53.0 h / 36 M planning bounds and the 55 h / 40 M hard
ceilings unchanged. Figures come from `tools/multi-security-d1-pool/sd04/stop_check.py`
(`evidence/am4/stop/stop-check.log.txt`).

## 1. The numbers behind the decision

| Quantity | Value |
|---|---:|
| Spent (cumulative SD04) | 0.1691 GPU-job h, 151,854 requested |
| Remaining modelled evaluation time (unmultiplied) | 20.80 h |
| Remaining modelled overhead time (unmultiplied) | 19.06 h |
| Sealed projection (evaluation × 1.25, overhead × 1.753, + 1 %) | **60.17 h** (exceeds 53.0 h) |
| Same rule, overhead on the model's basis (1.034 → floor 1.25) | **50.49 h** (fits; margins 2.51 h to 53 h, 4.51 h to 55 h) |
| Overhead multiplier at which the projection reaches 53.0 h | 1.380 |
| Projected requested evaluations | 32,921,598 (≤ 36 M in every case) |
| Observed per-job overhead, parse excluded / model | 7.121 s / 6.890 s = 1.034 |
| Observed evaluation speed / model | 0.459 (the GPU ran about 2.2× faster than the sealed rates) |

**What a resumed controller would see.** It skips the sealed A1 job and R1a, then runs the remaining 461 C19 round-A
jobs in one process. Its first drift check, after 25 of those jobs, averages 26 jobs that include two cold parses.
Assuming the per-job overhead stays near the observed 7.12 s, the estimated overhead drift on the sealed basis is
(26 × 7.121 + 2 × 4.955) / (26 × 6.890) ≈ **1.09**. Under the floor that becomes 1.25, so the projection is ≈ 50.5 h and
the campaign continues. Later checks average over hundreds or thousands of jobs, so a single cold parse no longer
matters.

The gate stays fully live. A real sustained overhead drift above about 1.38, or slower evaluation than the remaining
margin allows, stops the campaign again. That later stop would be genuine.

Two small known effects are inside the margin:

- The controller runs two to four more round processes per cutoff than the model's three, for the R1a and R1b
  checkpoints. Each costs one parse plus a first-job surplus: 10.5 s at D19 to 24.8 s at D24, about 0.04–0.1 h in total.
- The ledger charges the actual figures anyway.

## 2. Options

| Id | Decision | Rules / code | Expected outcome | Recommendation |
|---|---|---|---|---|
| **D1** | **Resume the unchanged controller.** Your words are recorded append-only in `AMENDMENTS.md` (AM4 as-run, owner decision after the exit-3 stop) | none changed; same freeze, A3 digest and sizing record | the full C19 → C24 campaign under the frozen gates, with about 50.5 h projected; stops again only on a genuine gate; ends at Gate D3 | **recommended** |
| D2 | As D1, plus a narrow code amendment A4: `driftOf` would measure the actual overhead on the model's basis, excluding each round process's first-job symbol parse, which the model charges separately | sealed A4 and a new freeze link (an AM5) before the resume; tests | the same campaign; removes the artifact permanently | not recommended: it changes the code digest mid-campaign to relax a gate, and gains nothing after the first ~25 jobs |
| D3 | Close SD04 at this stop | — | this partial handoff is final; no rankings, no pooled results | not recommended |

No option raises a bound or a ceiling. None switches to Plan B/C or changes risk, economics or selection.

## 3. Owner decision S6-1

Please choose D1, D2 or D3. For **D1**, a one-line reply is enough, for example: *"Resume the SD04 AM4 campaign under D1."*
Claude then:

1. appends your words to `AMENDMENTS.md` (AM4 as-run);
2. commits;
3. relaunches the controller with the command in `../RUN_COMMANDS.md`, "AM4 stop and resume" — the same command as the
   first launch;
4. continues through Gate D3 without routine approvals, per the AM4 brief.

**After Gate D3, not now:** SD05 candidate proposals, and the A05/A06 budget alternatives.
