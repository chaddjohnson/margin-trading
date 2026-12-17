# MSD1-SD05 — Freeze 60 D1 pool compositions for joint optimization

**Owner authorization, 17 December 2026.** Read this entire file through the end marker, including the diagnostic appendices. Execute the assignment on Apollo in `/home/chad/projects/margin-trading`. This is one assignment with a required preliminary correction and a research phase. Report and stop at **Gate SD05** (use the corresponding existing study gate ID if assigned). Do not begin A05A.

## 1. Decisions and intended outcome

I accept the independent OPS01B review and conditionally accept OPS01B. I authorize the three corrections below, their tests, focused integration into main, safe watchdog deployment, integration into the research branch, and SD05 through its verified, directly downloadable handoff. **Proceed automatically from the preliminary checks into SD05 if they pass.** There is no intervening owner gate and no separate OPS01C project. If safety, integrity or a substantive scientific decision prevents completion, preserve progress, explain the specific blocker and deliver the appropriate interim handoff.

The scientific deliverable is an immutable list of **60 distinct security sets** with auditable inclusion reasons and a reproducible selection method. Use existing SD04 evidence only. Select the compositions that merit later joint optimization. Do not select deployment phenotypes or run another screen. A protected exploration slot is a research opportunity, never a qualification.

The goal remains high, robust net profit on one shared capital pool under the existing risk limits, ideally exceeding N/original and N/emergency on comparable evidence. One through five securities are equally eligible. Pool size, number of trades and a headline in-sample winner are not objectives. Preserve the previously agreed finalist ideals without inventing new eligibility gates.

## 2. Establish the current state

- Read the applicable repository instructions, contribution rules, recovery guide, optimization standard, storage and GPU policies, `docs/research/CAMPAIGN_OPERATIONS.md` including §§15–17, and `tools/campaign/README.md`. Use the latest compatible versions present. Read the OPS01B brief, PLAN, REPORT, VERIFY, NEXT, ROLLBACK and amendments from its task branch where necessary.
- Read `research/multi-security-d1-pool/{ROADMAP,RESEARCH_RECOVERY}.md`, the applicable causal selection design, SD03 bank and eligibility decisions, and the final `security-discovery04/` protocols, amendments, errata, REPORT, RANKINGS, NEXT, VERIFY, data audit and machine-readable outputs. Distinguish the final SD04 reports from prior stop records. Record which decisions this brief resolves. Modified C below supersedes the earlier A/B/C proposals and the old 40-composition budget.
- Check real branches, remotes, ancestry, installed snapshot, active work, pending cleanup, campaign critical states, free space and any simultaneous storage maintenance. Historical references only — OPS01B task `engineering/campaign-operations-ops01b` at `9e04a653`, main `b0129ece`, study `research/multi-security-d1-pool` at `8ec0c924`. Preserve subsequent work. Use isolated clean worktrees and focused commits. Never reset, switch the owner's checkout, force-push, disrupt another workload or assume an old hash is current.
- Establish a durable recovery checkpoint from the start. Record exact code, inputs, pins, decisions, commands, observed state, next safe action and delivery status. Refresh at milestones and recover from disk after any compaction or session interruption. Reconcile live units and the ledger before resuming.
- No reboot, logout, shutdown, suspend, user-manager restart, phone or external notification setup, spending, new services, unrelated cleanup, deletion of user data or blanket unit stops. Local notification evidence is required. Protect sealed artifacts, prior handoffs, datasets and checkpoints. Follow current storage maintenance rules within this scope. Do not duplicate a separate cleanup assignment.
- No market-data access is necessary or authorized. Use sealed research outputs and synthetic engineering fixtures only. Zero new strategy evaluations, CPU replays of trades, GPU jobs, pilots, backtests, optimization, extra frozen-phenotype screening or validation. Do not open the former holdout or introduce a new data cutoff. Preserve SD04's own evidence boundaries and the separate history of full-period discovery. No trading logic, evaluator, GPU capability, economics or risk-policy changes.

## 3. Preliminary phase — close three reproduced defects

Keep this patch small. Use the existing supervisor, unit adapter, watchdog, notification, accounting and recovery mechanisms. No monitoring redesign. These F1–F3 labels refer to the **independent OPS01B review**, distinct from older OPS01A numbering.

### 3.1 Reproduce first

Retrieve the original `campaign-operations-ops01b-handoff.zip` from the OPS01B task branch's `docs/engineering/campaign-operations-ops01b/bundle/` using a read-only export or the verified original copy. Expected 2,983,826 bytes, SHA-256 `f6e60432c274ff6a13db6a9c8ca54ac182dd1ac339fcb325e3d272baf66157c7`, extracted tool digest `e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`. Verify the archive and payload. Where necessary use a verified export of the same tool, tests and dependencies. Never reset an active tree.

Appendices A and B contain the independent diagnostic and actual observations. **No second attachment is needed.** Extract the code preserving its final newline, inspect it and run against that archived snapshot only with temporary state. It imports the snapshot's test fixtures. It prints observations and exits successfully even when defects are present. Its digest guard is intentional. Compare behavior including the controls. Document any genuine difference. Freeze assertion-based regression tests or an explicit hashed acceptance matrix before editing product code. Retain the failing baseline and failed trials. Test the current candidate using repository tests, never a rejected digest or disabled guard as evidence. If a later revision already handles a case, demonstrate that and avoid redundant changes.

### 3.2 F1 — loss of per-campaign supervision

In `campaignops/watchdog.py`, an exception reading the supervisor's status can bypass the relaunch logic. The pass is timestamped while the campaign gets only error events. The independent fixture produced 13 failures over 720 simulated seconds with no escalation, critical state or notice.

- Keep overall watchdog liveness separate from the last successful check of each active campaign. Persist the onset, count and most recent reason for consecutive supervision failures across passes and process restarts. Surface the degraded condition in status and recovery output. A fresh timer pass alone cannot constitute a successful check.
- Allow a transient error to recover. Use the existing configured supervision or query-failure bounds where applicable. Beat the reproduced 12-minute failure case with the default 600-second bound, escalating by the first scheduled pass at or after the bound. Record exactly how the bound is applied. Do not count failed reads as relaunch attempts or launch based on unknown status.
- Persist an actionable unresolved critical incident, issue a rate-limited local blocker notification, refuse further admission, duplicate launch, resume and success while unresolved, retain reservations and continue bounded monitoring. Ensure the real supervisor and job admission paths honor the state. Preserve healthy campaigns and verified work. Never signal an unverified worker. Reconcile on restored visibility using the existing ownership and safe-stop rules and explicit owner-decision requirements.
- Cover temporary failure and recovery, persistent failure across passes and restart, a healthy simultaneous campaign, missing supervisor with a live worker, restored visibility, and original five-attempt exhaustion. Show the alert, durable state and actual prevention of further work.

### 3.3 F2 — inability to enumerate workers

In `campaignops/systemd.py:list_units` and `supervisor.py:reconcile` / `gate`, a nonzero listing with empty output can look like a verified empty list. A reloading service can also be missed.

- Require a successful trustworthy enumeration for startup reconciliation and terminal publication. Nonzero exit, timeout or unusable output means unknown, even with partial output. Use consistent running-state semantics including reloading. Preserve the correct exclusions for the supervisor and any verified adopted attempt.
- An unresolved check prevents admission, orphan clearance, premature reservation release, ledger close and successful delivery. Route persistent uncertainty through the existing bounded escalation mechanism. No foreign unit may be acted on. Recover safely once an authoritative check succeeds.
- Test both entry points. Cover a genuinely empty successful listing, active and reloading services, unsuccessful empty or partial output, timeout and recovered enumeration. Verify the absence of a terminal success marker, success notice, successful handoff registration and duplicate work in the failed cases. Show a healthy campaign can still complete once.

### 3.4 F3 — ambiguous usage telemetry

Inspect `campaignops/attempt.py:read_usage`, `budget.py:_settlement`, supervisor finalization and other readers feeding accounting. Detect duplicate fields before record selection can discard a possible usage record. Cover duplicated counters, repeated enclosing `amounts` objects and conflicting `kind` fields in either order. Include a malformed later record following a valid one. Preserve normal semantics for distinct valid reports.

- Preserve malformed evidence and all conflicting reported values relevant to accounting. Open a durable incident, preserve conservative coverage, and prevent last-key-wins, silent downgrade to missing or artificial headroom. Charge at least the reservation and the largest valid conflicting value per applicable counter under the existing malformed-telemetry policy. If the record cannot be safely reconciled, fail closed. Keep ambiguous reports distinct from verified consumption.
- Test through actual finalization, ledger replay and gate with a synthetic reservation of 80, cap 100, reports 120 and 0. Both object orders must protect at least 120 and a hard breach must still block after simulated acknowledgement. A conflicting kind with a possible 120 report cannot become missing usage charged at 80. Preserve valid fractional time, integer counter semantics, legitimate missing-telemetry behavior and idempotent retry. Never acknowledge a real incident on the owner's behalf.

### 3.5 Automatic acceptance, integration and deployment

- Run the full campaign unit suite (115 baseline tests plus additions), the established disposable-unit acceptance suite (29 scenarios, 183 existing checks or documented stronger equivalents), the end-to-end synthetic example and targeted checks for F1–F3. Retain the normal-interval test. Exercise changed lifecycle paths on disposable units where practical with controlled fault injection. Distinguish mocks, injected failures and real execution. No faults against production. Record exact results, tool/test hashes, exits, timelines, budget consequences and safe cleanup. Do not weaken assertions, shorten production bounds or hide failures.
- Run relevant source-only GPU policy, pinned-file and compatibility checks. Reconcile protocol and documentation changes narrowly. The OPS01B review found 69 ledgers including p1 (46 closed), and 80 prior raw manifest fixtures (79 accepted, one deliberately oversized). Distinguish full sets from compatibility samples. Preserve historical evidence and annotate counts rather than rewriting old reports. Never downgrade a live campaign. Retain the compatible ledger reader and tested rollback path.
- After tests pass, integrate only reusable patch, tests, necessary policy/recovery documentation and concise provenance into current main through normal protections. Push authorized focused branches. Preserve evidence on the task or study branch. Safely bring updated main into the study branch and check scope, protected seals and evaluator identity before and after. Keep sealed history unchanged. Distinguish known historical AM4 point-in-time differences, including `stop_check.py`, from new changes. Investigate actual new mismatches. Do not repair seals to make a check green.
- Deploy the verified snapshot by the existing user-level mechanism only when idle and safe. Preserve the previous installed version. Verify exact digest, expected service and timer differences, one enabled active timer and three successive successful normal-interval passes. Check campaign-level errors as well as pass timestamps. Document rollback. If already installed and correct, verify it without unnecessary deployment.
- **Automatic proceed rule.** Record the results against all three findings and the actual installed and research versions. If these conditions pass, begin SD05 without asking me again. Otherwise preserve the working release, fix routine in-scope failures and retry safely, or stop with a precise blocked handoff if a material issue remains. Do not launch an unattended study on an unverified snapshot.

## 4. SD05 — evidence-only composition freeze

Work under `research/multi-security-d1-pool/security-discovery05/` or the repository's existing SD05 equivalent. Preserve SD04. Use its final `NEXT.md` §2, `REPORT.md`, `analysis/rankings.json`, cutoff files, exports, slices, tested records and relevant sealed summaries. Pin the exact source versions and hashes. Use existing evidence and deterministic transformations only. No raw price series or fresh strategy evaluation.

### 4.1 Define the selection before producing the list

Record and hash a concise versioned protocol and machine-readable rule set before computing the final additions. Follow the optimization standard where applicable. Approved evidence-informed design must be described as retrospective. Cite the historical sources of the rules. Log changes and their impact. Do not adjust rankings in response to an unattractive selection.

- Reconcile the original **1,023** unordered one-to-five-security subsets of `DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB`. Use canonical set identity independent of textual order and phenotype. Preserve original book ordering separately wherever implementation semantics depend on it. Check for aliases, duplicates, unknown tickers and missing records.
- Reconcile SD04's reported 606 C24 qualified selections and 417 abstentions. Check chronological classes against 8 strict, 12 legacy-only, 184 unsupported, 819 incomplete and 0 blocked. Explain any discrepancies before relying on them. Never treat missing data as zero return or an abstention as a proven failure of joint optimization.
- Keep the approved non-technology universe, existing liquidity exclusions and eligibility decisions. No COPX, technology-heavy additions, new securities, Growth, cooldown search, A04E, execution-realism roadmap, new feature or allocator search. Do not silently drop a locked member. If new verified eligibility evidence conflicts with a locked composition, document it as an owner decision.

### 4.2 Modified Shortlist C — exact allocation

**Retain all 40 unique compositions in final SD04 NEXT §2 Shortlist B.** Reconstruct and verify the source table. It contains all 11 singles, 12 pairs, 8 triples, 6 four-security and 3 five-security sets. Preserve all eight strict chains. Freeze membership only. A candidate's old feature settings, cutoff rank or phenotype do not become mandatory A05 parameters.

**Add 20 distinct compositions outside B** using the following previously accepted split. This replaces the original generic Shortlist C proposal.

| Slots | Evidence group | Required rationale |
|---:|---|---|
| 5 | Omitted strong nominal or robust leaders | Capture compelling omitted C24 net and robustness evidence. Distinguish an exceptional single centre from a strong neighborhood. Show eligibility, qualification and risks separately. |
| 5 | Profitable chronological risk near-misses | Require actual profitable chronological evidence. Quantify failed caps, excess in dollars, affected slices and failure severity. Prefer credible, repairable near-misses to extreme risk. Never promote them to passing. |
| 3 | Promising legacy-supported or incomplete pools | Identify exactly what passed, failed or was unavailable. Explain the independent reason to explore a joint fit despite missing support. |
| 4 | Rescue and control representatives | Use actual probe provenance and cover both sources where available. Explain what ordinary nominal filtering missed. |
| 3 | Weaker representatives for from-scratch search | Use reproducible representative selection across relevant ranks or strata. Preserve meaningful contrasts without cherry-picking apparent winners. |

Specify objective group definitions, score fields and directions, exclusions, deterministic tie-breaking, handling of missing observations, bucket precedence and replacement rules. Use the table order as default priority, preserving feasible coverage of scarcer categories. Count each set once, retain secondary labels and log overlap resolutions. Take the next eligible unselected candidate under the published rule. If necessary use a deterministic reassignment among eligible overlaps to fill all quotas. Show the ranked alternatives and displaced rows. If exact coverage is genuinely impossible, demonstrate the shortfall and propose the smallest change for approval. Never pad with duplicates, change quotas silently or alter risk limits.

Explicitly account for these previously discussed examples, giving their actual evidence, disposition and reason. They are audit candidates, not eight additional guaranteed slots.

- DE+GDX+XME+SLV+KBE
- DE+GDX+XME+XLV+KBE
- DE+GDX+XME+KBE+ITB
- DE+GDX+XME+KBE+XBI
- GDX+XME+SLV+KBE+XBI
- GDX+XME+SLV+XLV+XBI
- DE+XLB+EWA+SLV+XLV
- DE+GDX+IBB+XME+ITB

### 4.3 Chronology, risk and evidence quality

- Keep `re-40-25-25@1.0.0` and SD04's precise definitions. Strict fixed-composition support requires complete C19 → C21 → C23 forward slices (2020–21, 2022–23, 2024), positive chained net, chained marked drawdown at most $40,000 and per-slice principal loss and banked-capital drawdown each at most $25,000. Preserve legacy, unsupported, incomplete and blocked labels. Keep continuing and flat-start results separate. C24 is the final development selection.
- Add a **supplementary continuous-risk classification** alongside the historical labels. Show continuous banked-capital DD across slice boundaries without resetting the high-water mark, its $25,000 pass/fail and the existing $35,000 report-only flag. Report continuous marked DD and principal loss using established definitions. Identify which complete chains meet all three caps continuously and show the positive-net condition separately. Where possible show cumulative risk through each slice and highlight previously strict chains that fail the continuous test. Check DE+XBI as a diagnostic against the published continuous banked DD of approximately $54,511.
- Use only existing compatible records or exact derivations from sufficient sealed evidence. Never infer continuous DD from per-slice maxima, combine incompatible curves or silently reset capital at a boundary. Mark unsupported calculations unavailable and explain the missing fields. Do not retroactively alter qualification or perform a new replay to fill gaps.
- Distinguish nominal census net, selected-centre net, neighborhood robust R, independent confirmation and forward-slice returns. Confirm the original draw basis and R formula. Preserve the rule that confirmation checks qualification and never ranks competing centres. Report evidence for parameter stability, drawdown, principal loss, occupancy, trade count, profit per held session, concentration and contribution where supported. Show uncertainty and low sample sizes. Avoid treating correlated pools as independent tests.
- Quantify composition exposure by size, symbol, high-overlap cluster and group. Compare B versus the incremental 20, including support rates, incomplete evidence, risk breaches and what each group adds. Flag overreliance on one book or one favorable period. Report weaknesses without adding post hoc quotas. Include comparable N/original and N/emergency evidence only with equivalent periods, economics and capital assumptions. Do not compare neighborhood R to a nominal benchmark as if they were identical measures.
- The 60 were informed by full SD04 development results and broader historical discovery. Chronology on this retrospectively selected universe is conditional. No claim of independent validation, future profitability or deployment readiness. Preserve cutoff-specific lineage. Later C24 winners, future ranks, feature values and outcomes must never seed or tune earlier searches. The eventual A05A design must distinguish fixed composition membership from cutoff-eligible training inputs.

### 4.4 Deliver a reproducible freeze

Provide a compact machine-readable registry of all source candidates with group eligibility, evidence IDs, ranks and selection or exclusion reasons. Include a human-readable table and canonical JSON/CSV for the 60 with stable IDs, canonical symbols, original subset references, slot group, rationale, chronological status, major profit and risk measures and missing-evidence flags. Link to exact source paths and row keys. Include the audited examples, overlap and replacement log, and evidence for the nearest excluded alternatives.

Use an independent verification path to reconstruct the set from source evidence and the frozen rules. Assert 60 unique sets, exact B membership, 20 distinct additions with 5/5/3/4/3 allocation, all singles, all strict chains, allowed sizes, valid source links, eligibility and zero forbidden tickers. Verify deterministic reruns, including reordered inputs and ties. Check critical metrics and group eligibility against raw sealed records rather than copied prose. Hash and seal the canonical freeze under the existing study conventions. Keep timestamps and volatile paths out of the reproducible content hash. No post-freeze substitutions without an explicit decision.

## 5. Campaign execution and operational obligations

- Apply the repository's supervision policy to long work. Use the corrected supervised campaign for SD05 with the existing independent user-level watchdog, pinned tool and scoped manifest. Monitor real state proactively through completion or a documented blocker. Before detaching, verify actual start, watchdog actions, worker identity, logs, recent meaningful progress, resource state and recovery path. During active work check fresh evidence at appropriate intervals, at transitions and after errors. Report failures and recovery without waiting for me to ask whether a task died. Never claim active monitoring or notification beyond observed capabilities.
- Before launch, record the SD05 runner's integration checks using small synthetic fixtures. Demonstrate ordinary completion, interruption and valid recovery, corrupted or missing trailing evidence rejected, no duplicate completed work, truthful accounting, storage refusal, advancing progress and verified downstream delivery. A short atomic deterministic stage may use the existing safe restart contract. For a resumable stage, verify identity, config, contiguity, hashes and both directions of result/reservation membership. Honor `MT_CHECKPOINT_EXPECT_DONE` and return the verified count. Include a tested checkpoint and recovery procedure.
- Follow actual policy and helper exit codes. For budgeted jobs reserve before work, durably bind the result to its reservation, settle measured usage, then advance progress. Keep completed work distinct from charged interruptions. Exit 3 requires a safe stop. Treat 2, 4 and 5 as fatal where defined. Use appropriate finite bounds for this evidence-only workload. No strategy-evaluation or GPU allowance may be consumed. Do not invent evaluation counts for file processing.
- Run storage preflight and disk admission before each batch using conservative finite nonnegative peaks. Only successful admission permits work. Preserve the 100 GiB hard reserve and 120 GiB warning or stricter current policy. Monitor runtime disk and resources. Use meaningful strictly increasing milestones, a realistic longest-stage timeout, normal 60-second watchdog interval and existing bounded recovery defaults. Do not loosen a hard bound to force completion.
- Chain the authorized selection, analysis, verification, reporting, storage accounting, packaging and terminal owner gate in the same manifest. Keep research decisions deterministic. No generated stage may authorize itself or alter the protocol. Retain all failed attempts, amendments and recovery evidence. Keep campaign artifact-ready and actual conversation delivery separate. If the campaign is detached, persist pending delivery and attach promptly when the Claude session can do so. No dependency on an off-host notification service.
- Preserve scheduled or active maintenance work. Record required post-campaign storage accounting and apply only already authorized, applicable retention rules. No new deletion authority is granted here.

## 6. Gate SD05 and handoff

Present the final freeze and resolve all disclosed discrepancies. Include a compact **proposal only** for A05A. Preserve the agreed design of 60 × 4 cutoffs × 3 arms = 720 core jobs, 50,000 evaluations per core job, 36 million core evaluations and approximately 37.3 million estimated total. Planning ceilings are 50 million requested evaluations and 40 GPU-job hours, subject to a separate brief, pilot and sizing gate. Explain assumptions and overhead without running a pilot or consuming those budgets.

Carry forward seeded, genuinely from-scratch and protected plain-D1 arms at each cutoff for every composition. Preserve independent per-book joint parameter search, existing unconditional hold-cap and fixed emergency-policy decisions, the protected plain baseline, cooldown OFF, cutoff restrictions, training qualification, stability and chronology requirements. Require separate real-runner checks before future A05A execution. No new A05A runner, search, validation or trading deployment in this assignment.

Deliver the exact brief, protocol and decision log, selection code and tests, input hashes, compact sufficient underlying evidence, inclusion and exclusion tables, continuous-risk diagnostics, frozen 60 and verification records. Include the preliminary patch or exact source diff, test reproductions and outputs, scoped integration, watchdog deployment and rollback evidence, command and resource logs, data-boundary audit, seal and checksum verification, limitations, `SUMMARY.md`, `REPORT.md`, `VERIFY.md` and `NEXT.md`. Update the study roadmap and recovery checkpoint. Preserve earlier records. State which items are verified, simulated, untested, unavailable or pending owner decision.

Use focused authorized Git commits and normal pushes. Verify remote hashes and scientific scope after integration. Keep SD05 evidence, ZIP and delivery record on the study/task branch and out of main. Do not mix engineering or study work with unrelated changes. Record the archive source commit separately from any later delivery commit. For evidence produced after the immutable ZIP is built, retain a detached final verification and delivery record, attached alongside the ZIP if needed. Avoid circular checksums.

**Attach the actual verified ZIP directly in this Claude conversation** under `multi-security-d1-pool-sd05-handoff.zip`. Apply §16 for all final, partial and blocked deliveries. Use distinct non-overwriting names for further deliveries. Include a complete internal checksum and size manifest. Verify safe unique paths, integrity, exact membership, hashes and sizes in a fresh extraction. Confirm that the enclosed evidence suffices to reproduce the freeze offline, and disclose any exclusions. Exclude secrets, licensed market data, unrelated files and unnecessary bulk archives. Record bytes and full SHA-256, verify the pushed blob and delivered bytes where observable, and honestly state any limitation. A Git path alone is insufficient. If attachment is genuinely unavailable, preserve verified pending status, report the exact constraint and provide the closest supported directly downloadable alternative such as verified parts. Never mark delivered prematurely.

Summarize F1–F3, actual campaign health, the 40+20 selection, major risks and exclusions, outstanding decisions and exact branches. Stop at Gate SD05 for my review. **Do not begin A05A.**

## Appendix A — independent observations script

Save as `ops01b_observations.py` with SHA-256 `149bf643fb543ec324188d260577a72168eef9624b13dc8e512f35646c35d7cd` if unchanged. Run with `python3 -IB ops01b_observations.py /absolute/path/to/extracted/repo/tools/campaign`. This is baseline evidence, never a post-fix acceptance test.

```python
"""Offline diagnostic for the supplied OPS01B snapshot. Temporary state and simulated systemd only."""
import os, sys, json, time, unittest, subprocess
from pathlib import Path
from unittest.mock import patch
tool = Path(sys.argv[1]).resolve()
sys.path[:0] = [str(tool/'tests'), str(tool)]
from campaignops import release
import test_ops01b as t
expected = 'e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b'
if release.digest() != expected:
    raise SystemExit('Not the archived 2.1.0 tool')
print('tool',expected)
t.setUpModule()
def report(label, **values):
    print(label, json.dumps(values,sort_keys=True))
def gate(test, mode):
    st,sup = test.ready()
    fs=t.FakeSystemd()
    unit=st.attempt_unit('work',1)
    if mode!='clear':
        fs.active(unit,'mock-other')
    if mode=='reloading':
        fs.units[unit].update(ActiveState='reloading',SubState='reload')
    calls=[]
    def manager(argv,*args,**kw):
        if argv[:3]==[t.S.SYSTEMCTL,'--user','list-units']:
            if mode.endswith('unavailable'):
                calls.append(1)
                return subprocess.CompletedProcess(argv,1,'','simulated listing failure')
            calls.append(0)
        return fs(argv,*args,**kw)
    with t.fake(manager):
        if mode.startswith('restart-'):
            sup.reconcile()
        else:
            sup.step(st.status())
    report('gate-'+mode,list_rc=calls,worker=(fs.units.get(unit) or {}).get('ActiveState'),
           state=st.status()['state'],terminal=os.path.exists(st.p('terminal.json')),
           success=any(n.get('kind')=='delivery-complete' for n in t.notifications(st)),
           gate_events=len(t.events(st,'gate-reached')))
def watchdog(test,mode):
    st,sup=t.setup_campaign(test,witness=True)
    fs=t.FakeSystemd()
    unit=st.supervisor_unit()
    worker=t.live_attempt(st,fs)
    if mode=='launch-fails': fs.plan(unit,'fail')
    start=time.time()
    actions=[]
    with t.fake(fs):
        for i in range(13):
            fs.show_fail=lambda u: u==unit and (mode=='query-fails' or (mode=='transient' and i==0))
            now=start+60*i
            with patch.object(t.W.time,'time',return_value=now),patch.object(t.W,'utcnow',return_value=t.iso_of(now)):
                actions.append(t.W.run_pass(st.root)['actions'][st.cid])
            if mode=='transient' and fs.starts(unit): break
    s=st.status()
    report('watchdog-'+mode,passes=len(actions),simulated_seconds=i*60,errors=len(t.events(st,'watchdog-error')),
           attempts=len(fs.starts(unit)),state=s['state'],critical=(s.get('critical') or {}).get('state'),
           worker=fs.units[worker]['ActiveState'],notices=[n['kind'] for n in t.notifications(st)],
           escalations=len(t.events(st,'watchdog-escalation')),last_action=actions[-1].split(':')[0])
def budget(test,mode,raw):
    st,sup=t.setup_campaign(test,witness=True)
    rid,_=sup.budget.reserve('one',{t.E:80},owner={'stage':'work','attempt':1})
    fs=t.FakeSystemd()
    t.live_attempt(st,fs,inv=None,reservation=rid,startedAt=t.iso_of(time.time()))
    d=Path(st.attempt_dir('work',1))
    d.mkdir(exist_ok=True,parents=True)
    (d/'progress.jsonl').write_text(raw+chr(10))
    t.write(d/'exit.json',{'exitCode':0,'signal':None})
    with t.fake(fs):
        sup.finalize(sup.stage('work'),st.status()['stages']['work']['attempts'][0],{'Result':'success'})
    entry=next(r for r in t.read_jsonl(st.p('budget.jsonl'))[0] if r['kind']=='settle')
    incidents=sup.budget.totals()['incidents']
    for incident in incidents:
        sup.budget.acknowledge(incident['id'],'simulated owner','fixture acknowledgement')
    with t.fake(t.FakeSystemd()):
        sup.step(st.status())
    report('usage-'+mode,charged=entry['charged'][t.E],telemetry=entry['telemetry'],incidents=len(incidents),
           gate_after_ack_if_any=st.status()['state'],terminal=os.path.exists(st.p('terminal.json')))
case=t.B6GateTests()
try:
    for mode in ('clear','active','unavailable','reloading','restart-active','restart-unavailable'): gate(case,mode)
    for mode in ('launch-fails','transient','query-fails'): watchdog(case,mode)
    budget(case,'counter','{"kind":"usage","amounts":{"requestedEvaluations":120,"requestedEvaluations":0}}')
    budget(case,'object','{"kind":"usage","amounts":{"requestedEvaluations":120},"amounts":{"requestedEvaluations":0}}')
    budget(case,'object-reversed','{"kind":"usage","amounts":{"requestedEvaluations":0},"amounts":{"requestedEvaluations":120}}')
    budget(case,'kind','{"kind":"usage","amounts":{"requestedEvaluations":120},"kind":"progress"}')
finally:
    case.doCleanups()
```

## Appendix B — observed output

SHA-256 of the output including its final newline is `8f3bf090d2fc1a2bc5d16cea3202bfccfe30f39d009947dafce2f8815325827d`. Compare substantive behavior. Paths and timing can vary.

```text
tool e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b
gate-clear {"gate_events": 1, "list_rc": [0], "state": "complete", "success": true, "terminal": true, "worker": null}
gate-active {"gate_events": 0, "list_rc": [0], "state": "failed", "success": false, "terminal": false, "worker": "active"}
gate-unavailable {"gate_events": 1, "list_rc": [1], "state": "complete", "success": true, "terminal": true, "worker": "active"}
gate-reloading {"gate_events": 1, "list_rc": [0], "state": "complete", "success": true, "terminal": true, "worker": "reloading"}
gate-restart-active {"gate_events": 0, "list_rc": [0], "state": "failed", "success": false, "terminal": false, "worker": "active"}
gate-restart-unavailable {"gate_events": 0, "list_rc": [1], "state": "running", "success": false, "terminal": false, "worker": "active"}
watchdog-launch-fails {"attempts": 5, "critical": "unresolved", "errors": 0, "escalations": 1, "last_action": "critical-unresolved", "notices": ["blocker", "blocker", "blocker", "blocker", "blocker", "blocker", "blocker"], "passes": 13, "simulated_seconds": 720, "state": "failed", "worker": "active"}
watchdog-transient {"attempts": 1, "critical": null, "errors": 1, "escalations": 0, "last_action": "restarted (started)", "notices": ["supervisor-restarted"], "passes": 2, "simulated_seconds": 60, "state": "running", "worker": "active"}
watchdog-query-fails {"attempts": 0, "critical": null, "errors": 13, "escalations": 0, "last_action": "error", "notices": [], "passes": 13, "simulated_seconds": 720, "state": "running", "worker": "active"}
usage-counter {"charged": 120, "gate_after_ack_if_any": "blocked", "incidents": 3, "telemetry": "malformed", "terminal": false}
usage-object {"charged": 80, "gate_after_ack_if_any": "complete", "incidents": 1, "telemetry": "malformed", "terminal": true}
usage-object-reversed {"charged": 120, "gate_after_ack_if_any": "blocked", "incidents": 3, "telemetry": "malformed", "terminal": false}
usage-kind {"charged": 80, "gate_after_ack_if_any": "complete", "incidents": 0, "telemetry": "missing", "terminal": true}
```

**END OF SD05 BRIEF — stop at Gate SD05. A05A requires separate owner authorization.**
