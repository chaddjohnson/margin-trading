# OPS01B — Campaign reliability closure

Read the complete brief, including the end marker after the appendices. Execute OPS01B on Apollo in the `margin-trading` repository. The owner has accepted OPS01A conditionally and authorized this focused follow-up through verification, integration, safe deployment and delivery. Stop at **Gate OPS01B** for owner review. **Do not begin SD05 or A05A.**

## 1. Goal and boundaries

The owner should never have to ask whether a background task silently died. Failed recovery must become a visible, durable incident within the configured bounds. A worker that might be alive must remain accounted for. A restart must preserve completed work and expenditure. Close the eight items below with the smallest maintainable changes to the existing system. Retain the accepted notification and progress work. Aim to finish the dedicated infrastructure phase here.

- Repository on Apollo is `/home/chad/projects/margin-trading`. Read the applicable `CLAUDE.md`, `AGENTS.md`, contribution and recovery guidance, `docs/research/CAMPAIGN_OPERATIONS.md`, storage and GPU policies, and OPS01A's brief, verification, limitations, rollback and decision records. Inspect actual current branches, worktrees, ancestry, running units, campaign state, free space and installed release. Do not assume historical hashes are current.
- Use a dedicated engineering branch and isolated clean worktree based on current main. Preserve existing work, previous releases, sealed evidence, archives and dirty worktrees. No forced pushes, history rewrites, switching the owner's checkout for delivery, unrelated cleanup or blanket service stops.
- **No reboot, logout, shutdown, suspend, user-manager restart or disruption of unrelated work on Apollo.** No phone or external notification setup, credentials, off-host tests, new services, dependencies or spending. Use local notifications and existing isolated loopback tests only. Ordinary authorized Git operations and the requested Claude attachment are permitted.
- **No market-data access, backtesting, optimization or GPU evaluations.** Do not alter trading logic, scientific code, evaluator, search design, eligibility rules, budgets, data boundaries or seals. No unrestricted test command that reads market data. Synthetic fixtures, read-only resource checks and source-only compatibility checks are authorized.
- Apply campaign policy throughout. Watch short interactive commands through actual exit and inspect outputs. For detached, long or dependent unattended work, use the existing pinned supervision mechanism with bounded monitoring, heartbeat, meaningful progress, resource checks, recovery and local escalation through every authorized downstream stage. Keep the candidate release isolated from production during tests. Never rely on the candidate as its own sole monitor. Never infer health from a shell session, launch message, CPU activity or log growth alone. Persist current state, next step and recovery instructions across context loss. Do not leave a failed task waiting for an owner status inquiry.
- Proceed through routine work and corrections without approval pauses. Stop safely for actual integrity, authorization, scope or host-safety blockers. Preserve partial results and deliver a blocked handoff if necessary.

## 2. Establish the baseline and freeze expectations

OPS01A's historical anchors are main `12cc9711`, research `d7cf580c`, engineering branch `engineering/campaign-operations-hardening` at `29080e70`, and the archive source commit beginning `39b1345a`. Retrieve the original bundle from its task branch using a Git blob or an isolated export. Its expected path is `docs/engineering/campaign-operations-ops01a/bundle/campaign-operations-ops01a-handoff.zip`. Its size is 4,042,726 bytes and SHA-256 is `947aabc0bed0f0e48827574311b44e61ef66fabaff8a01d3612a815d63112c1e`. Verify its integrity, manifest and extracted tool digest. If necessary use a verified export of the same original sources. Compare against current code and installed snapshots without resetting anything.

**This Markdown file includes the independent review probes and observed output. No second upload is required.** If `OPS01A_independent_review.zip` is also attached, its SHA-256 is `e7a30c151a6ef71eb39f05f697ea407f72b4314736616731cb7b71a0affbc0c1`. Verify its SHA256SUMS and use the same probes once. Otherwise extract the Python code block in Appendix A into a temporary file named `OPS01A_review_probes.py`, retaining its final newline. The script SHA-256 is `6a47f3e90aa50d4530ed6a507dbe4378d1217c436cacf52b1d29c8986f479366`. If attachment formatting changes, inspect the difference and record it. The cases below are sufficient to make equivalent tests if an input is unavailable.

Inspect the script before running it. Run the unmodified probes against the **archived OPS01A** copy of `repo/tools/campaign` with its original fixtures and sibling storage helper. Use temporary campaign roots only. Never inject a fault into real campaign state or production units.

```bash
python3 -IB OPS01A_review_probes.py /absolute/path/to/extracted/repo/tools/campaign
```

The script pins tool digest `efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78`. It prints observations. Exit zero means the probes ran. **Do not remove the pin, treat rejection of the new digest as a passing test, or use this diagnostic unchanged as the post-fix suite.** Convert the cases to assertion-based repository tests against the candidate code. Retain the original evidence separately. The independent F3 probes simulate systemd responses, the terminal probe constructs a gate state directly, and the time probe is CPU-only. They establish possible failure paths, not incidents known to have occurred on Apollo.

Before production edits, record each gap, expected invariant, test, source location and failure evidence. Freeze tests or a concise acceptance matrix with hashes. Demonstrate the failures on the baseline where safe. If current code already resolves something, show the evidence and avoid redundant changes. Preserve failed trials and document any harness correction and its effect on assertions. Do not weaken existing protections.

## 3. Required corrections and acceptance criteria

### B1. Bound failed supervisor relaunches

Inspect `campaignops/watchdog.py` and the supervisor launch paths. Seven failed relaunches at simulated 60-second intervals with a limit of five previously left a campaign running with no restart history.

- Persist each actual restart attempt under the existing concurrency controls before issuing the launch. Count failures, exceptions, timeouts and interrupted launches within the configured rolling window. Avoid duplicate counts and duplicate launches. Keep successful adoption and normal startup intact.
- Demonstrate a dead supervisor with a live worker, repeated failed launches, a transient failure followed by recovery, and a watchdog interruption. With a limit of five, issue no sixth relaunch in that window. On exhaustion, visibly escalate, locally notify, prevent new work and drive the existing ownership-verified safe stop or unresolved critical path. A pass log containing an error alone is insufficient. Verify the same behavior for the hung-supervisor path where applicable.

### B2. Retain control and accounting across uncertain worker launches

Inspect `campaignops/systemd.py`, `supervisor.py`, `watchdog.py` and `safestop.py`. The current launch helper can start the unit successfully and then fail querying its properties. The baseline erased the current attempt, settled an 80-unit reservation at zero and returned watchdog idle without querying the worker.

- Distinguish proven non-start from uncertain launch, including a timeout or crash between start and identity persistence. Preserve the durable attempt, expected identity and reservation until reconciled. A failed query is not evidence that a worker is gone. Never infer ownership solely from a unit name, prefix or PID.
- Reconcile at bounded intervals using reliable campaign, stage, attempt, boot and unit invocation evidence. Adopt verified healthy work where appropriate. If recovery is exhausted, safely stop only the verified owned worker. If identity or termination remains uncertain, persist unresolved critical status, continue bounded monitoring and local escalation, and refuse duplicate work, resume and completion. Never act on a foreign unit. Preserve the initial heartbeat grace period and normal 60-second watchdog interval.
- Demonstrate an actual isolated worker launch with an injected post-launch property-read failure, a definite non-start, an ambiguous timeout, a supervisor interruption before identity capture, a foreign replacement, and eventual confirmed termination. Confirm zero release only for proven non-execution. Otherwise settle trustworthy actuals or conservatively charge the reservation once when execution has ended. Verify cleanup and accounting survive interruptions. Harness teardown cannot substitute for product recovery.

### B3. Validate ledger meaning and detect lost history

Inspect `campaignops/budget.py` and all admission, settlement and reconciliation callers. After 80 spent against 100, a contradiction between actual 80 and charged 0, truncation to empty, or deleting the used ledger each permitted a fresh 100 reservation.

- Replay and validate the accounting relationships under the ledger lock. Derive expected charges from the reservation, telemetry, valid actuals, missing or malformed counters, reconciliation and incident rules. Reject impossible or contradictory records, including inconsistent counter sets, identities and conflicting duplicate settlements. Ensure valid overruns remain fully recorded. Missing telemetry stays conservative. An acknowledgment must never create artificial headroom.
- Use small, independent durable evidence of prior ledger state sufficient to detect disappearance, zeroing and rollback to an older valid record boundary. Cover interruption between ledger and supporting-state writes, including the first mutation. Recover deterministically only where integrity is provable. Otherwise fail closed with actionable evidence. Never silently initialize over historical spend, discard genuine charges, repair corrupt history automatically or release a live worker's reservation.
- Test first use, clean restart, concurrent reservations, deletion, empty ledger, valid-prefix truncation, inconsistent charges, interrupted writes and normal idempotent retry. Document how existing intact ledgers and pinned snapshots remain usable, and how ambiguous legacy state is handled without undocumented migration. No database or generalized accounting redesign.

### B4. Reconcile checkpoint tails against evidence of completed work

Inspect the supervisor's checkpoint gate and `fixtures/worker.py`. Three jobs had completed and been charged. Removing only the newest checkpoint left a contiguous prefix. Job 2 then ran twice and final verification accepted seven charges for six jobs.

- Require a resumable stage's verifier to compare surviving results with durable completion evidence, prior verified progress and corresponding job-level accounting where applicable. Detect missing trailing records as well as interior gaps, mismatches and duplicate completed jobs. Bind results to the correct job and reservation. Distinguish an attempted or interrupted charge from proof of completed work. Account for crash ordering and stale progress without racing a writer.
- Prove the damaged case stops before a duplicate job, additional reservation or downstream acceptance. Also test loss of multiple trailing records and inconsistent final records. The valid interrupted case must complete six distinct jobs for 60 synthetic evaluations, with no duplicate completed work. Preserve existing authorized retries and explicit idempotent restart semantics, including their costs. No silent replay of sealed work. Keep scientific validation stage-specific. Do not implement SD05 or A05A adapters here.

### B5. Reject ambiguous budget arguments and invalid disk estimates

- Reject duplicate counter names in CLI parsing before values can overwrite one another. Cover both reserve and settle, including 120 followed by 0. Preserve evidence and keep uncertain spend covered. Reject ambiguous duplicate keys at relevant JSON budget boundaries as well. Preserve legitimate fractional time and integral evaluation semantics.
- Require finite, nonnegative storage peak estimates at manifest, preflight, stage and job admission boundaries. Reject negative values, NaN, infinities, booleans and malformed values. Retain the 100 GiB hard reserve and 120 GiB warning. Only an explicit successful admission permits the next job. Ensure the fixture checks every nonzero helper result, including argument errors.
- With injected 95 GiB free, peaks of zero, −10 and NaN must all prevent work. Distinguish bad input from valid resource refusal. Include positive controls above the reserve, warnings, runtime safe stopping and escalation. Never fill Apollo's filesystem or lower production thresholds for a test.

### B6. Make the terminal gate independently enforce accounting

The isolated gate accepted 120 spent against 100 with an open incident. Recheck applicable accounting immediately before terminal publication, including recovered paths. Prevent a false success for corrupt or missing required history, open incidents, unresolved reservations, spend beyond a hard ceiling, unresolved launches or cleanup. Preserve truthful records and any existing explicit owner-decision procedure. An acknowledgement cannot erase a breach or increase a cap. No success marker, success notification or successful handoff state on rejection. Retain the ability to produce a clearly labeled partial or blocked handoff.

Test the gate directly and through normal supervision. Include a clean exact-cap completion, uncapped work, a real overrun, missing or malformed telemetry, and outstanding charges. Ensure no path can silently mutate accounting after the final check and invalidate the published outcome.

### B7. Report elapsed time truthfully

Remove the synthetic worker's clipping of elapsed time to its reservation. Use measured monotonic elapsed time for the declared interval and preserve real overruns. A synthetic operation lasting at least 0.20 seconds with a 0.05-second reservation must report its actual elapsed time within stated measurement precision, raise the required incident and prevent further admission. Also test ordinary under-budget settlement. Do not loosen a cap to make the suite pass. This uses synthetic CPU work only.

### B8. Complete the permanent downloadable handoff policy

Update the authoritative §16 of `docs/research/CAMPAIGN_OPERATIONS.md` and the relevant lightweight checks. Keep existing pointers effective for every engineering, research, maintenance, documentation, partial and blocked handoff.

- Require distinct, non-overwriting names for final, partial and blocked archives, including repeated interim deliveries. Preserve earlier evidence.
- If the Claude surface genuinely cannot attach a ZIP or has a size limit, report the exact limitation, retain the verified archive and persistent pending status, and offer the nearest supported direct download such as verified smaller parts. Never claim attachment on the strength of Git delivery. Never require the owner to fetch a branch or use an unapproved external host.
- Keep the detached artifact-ready state separate from actual conversation attachment. Verify the ZIP and its manifest on fresh extraction before delivery. CRC alone does not establish manifest integrity. Preserve the existing agent delivery mechanism. No custom chat integration.

## 4. Verification and integration

1. Reuse the repository's existing tests and acceptance runner. Run the full campaign unit suite from a complete checkout, all 25 OPS01A scenarios with their 158 existing assertions or documented stronger equivalents, new targeted tests for B1–B8, and the existing synthetic end-to-end example through recovery, downstream analysis, verified artifact and owner gate. Preserve the normal-interval watchdog test. Use isolated disposable systemd user units for real lifecycle tests. Inject rare errors only at controlled boundaries. Label simulated, injected and real observations explicitly.
2. Collect raw evidence including exact commands, exit codes, test and tool hashes, event timelines, restart counts, relevant unit identities, status transitions, reservations and charges, checkpoint/job identities, resource peaks and cleanup. Demonstrate no leftover test units or reservations requiring attention. Record any intentionally unresolved fixture state before safe cleanup. Do not hide failures by reporting only a successful rerun.
3. Run relevant static, compatibility and source-only GPU policy checks. Verify existing study seals and checksums read-only without opening licensed market data. Preserve counts and useful diagnostic output. Distinguish pre-existing missing or ignored files from changes introduced here. Investigate any actual mismatch affecting the study. Avoid unrelated repairs. Update versioning, migration notes, recovery procedures and rollback instructions proportionately.
4. Commit and push the focused task branch. After acceptance, integrate only reusable changes, tests, guidance and compact provenance into main through normal repository protections. Keep large evidence and ZIPs on the task branch. Preserve OPS01 and OPS01A handoffs. Safely merge updated main into `research/multi-security-d1-pool` after cleanliness, ancestry and active-work checks. Update its living roadmap and recovery files only as appropriate. Verify remote refs, tree scope, scientific seals, evaluator fingerprint and the accepted tool digest after integration. If a checkout or protection blocks a step, preserve completed work and report what is pending.
5. Keep the installed OPS01A watchdog in service until a replacement is accepted. Deploy the verified snapshot through the existing user-level mechanism only when no campaign, unresolved worker, pending cleanup or unrelated workload would be disrupted. Preserve the prior release. Confirm the exact installed digest, one enabled active timer and three successive successful normal-interval passes from the replacement. Record unit diffs, timestamps and rollback procedure. No live campaign migration, reboot, logout or interruption of other work. If unsafe, leave the current watcher intact and report deployment pending.

## 5. Delivery and stop rule

Deliver a compact, auditable handoff under the appropriate OPS01B engineering directory. Include the exact brief, baseline evidence, regression plan and amendments, before/after results mapped to B1–B8, candidate source, fixtures, applicable policy and complete documentation files needed for offline unit tests, reports, verification, identity, exclusions, recovery, rollback and next decisions. Include raw acceptance and deployment evidence sufficient for independent verification. Exclude credentials, market data, unrelated files and unnecessary bulk archives. Test the supplied offline suite from the freshly extracted bundle, recording any environment-dependent exclusions.

Use `campaign-operations-ops01b-handoff.zip` for the final bundle. Use distinct `-partial-handoff.zip` or `-blocked-handoff.zip` names when applicable. Verify member hashes, sizes and archive integrity on fresh extraction. Record full SHA-256 and exact bytes, verify the pushed blob against those bytes, and **attach the actual ZIP directly in this Claude conversation**. Confirm the delivered bytes where observable and state any limitation precisely. Record delivery status outside the immutable archive as needed. A ready ZIP awaiting attachment remains pending. Do not ask the owner to retrieve it from Git.

Summarize what was reproduced, fixed, disproved, skipped or remains open. Separate synthetic validation from production observations and identify any missing evidence. Give branch and deployment status and explicit scope confirmations. If an acceptance criterion remains unmet, give a partial assessment. Do not declare success solely from a green matrix.

**Stop at Gate OPS01B.** The next proposed research assignment after owner review is SD05, freezing 60 distinct compositions from SD04 shortlist B's 40 plus 20 evidence-driven additions. A05A follows separately with 720 core jobs, 36 million core evaluations, approximately 37.3 million total, ceilings of 50 million evaluations and 40 GPU-job hours. Preserve all prior research decisions. Neither stage is authorized here. Each real runner must pass its own checkpoint, budget, progress, storage and downstream integration checks before launch. Do not add a new infrastructure project.

## Appendix A — Original independent diagnostic script

The following is baseline evidence for inspection and reproduction. Its digest check deliberately limits it to OPS01A.

```python
"""Diagnostic probes for OPS01A, using only scratch campaigns.
Run with python3 -IB OPS01A_review_probes.py /path/to/repo/tools/campaign
Requires the OPS01A Python source, fixtures and sibling storage helper.
No service is started or stopped. Systemd responses are simulated for F3.
Expected behavior is in the comments. Printed results are observations.
"""
import json, os, sys, time, subprocess, tempfile
from pathlib import Path
from unittest.mock import patch

tool = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(tool))
from campaignops import watchdog, systemd as S, supervisor, manifest, release
from campaignops.budget import Budget
from campaignops.store import Store

if release.digest() != "efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78":
    sys.exit("These probes target the archived OPS01A snapshot only. Use its extracted repo/tools/campaign.")


E = "requestedEvaluations"
def write(p, data):
    Path(p).write_text(json.dumps(data)+"\n")

def cli(*args, env=None):
    return subprocess.run([sys.executable, "-IB", str(tool/"campaign.py"), *args],
                          capture_output=True, text=True, env=env, timeout=15)

def setup(root):
    st = Store(root, "review")
    wd = Path(st.dir)
    wd.mkdir()
    m = manifest.normalize({"schema":"mt-campaign/1","campaign":st.cid,"workdir":str(wd),
        "budget":{"caps":{E:100}}, "stages":[
            {"id":"work","command":["/usr/bin/true"],"budget":{"reserve":{E:80}},
             "progress":{"milestoneSeconds":30},"timeouts":{"maxSeconds":180}},
            {"id":"gate","kind":"gate","gate":"Gate T"}]})
    write(st.p("manifest.json"),m)
    write(st.p("identity.json"),{"toolDir":str(tool),"python":sys.executable,
        "manifestSha256":manifest.manifest_sha256(m),"env":{"PATH":os.defpath,"HOME":root}})
    st.update(lambda x:x.update({"state":"running","current":None,"stages":{
        "work":{"state":"running","attempts":[]},"gate":{"state":"pending","attempts":[]}}}))
    with patch.object(S,"show",return_value={}):
        sup = supervisor.Supervisor(st)
    return st, sup, wd

print("Tool",release.digest())
for fault in ("contradiction","empty","missing"):
    with tempfile.TemporaryDirectory() as d:
        b=Budget(d,{E:100})
        rid,_=b.reserve("one",{E:80})
        b.settle(rid,{E:80},"complete")
        ledger=Path(b.path)
        if fault=="contradiction":
            rows=b.entries()
            rows[1]["charged"][E]=0  # actual still says 80
            ledger.write_text("".join(json.dumps(r)+"\n" for r in rows))
        elif fault=="empty":
            ledger.write_bytes(b"")
        else:
            ledger.unlink()
        # A previously used ledger that has lost spend must block new work.
        print("F1",fault,b.check(), "new reservation 100 accepted", b.reserve("two",{E:100})[1]["committed"])

with tempfile.TemporaryDirectory() as d:
    st,sup,wd=setup(d)
    rid,_=sup.budget.reserve("one",{E:80})
    cp=cli("--root",d,"budget","settle",st.cid,"--reservation",rid,
           "--amount",E+"=120","--amount",E+"=0")
    # Conflicting amounts must never silently become a clean zero.
    print("F1 duplicate CLI amount",cp.returncode,sup.budget.check(),sup.budget.totals()["spent"])
    if cp.returncode: print(cp.stderr)
    write(wd/"disk.json",{"availableBytes":95*2**30})
    for peak in ("0","-10","nan"):
        cp=cli("helper","disk-admit","--campaign-dir",str(wd),"--peak-gib",peak,
               env=dict(PATH=os.defpath,HOME=d,MT_CAMPAIGN_TEST_DISK_FILE=str(wd/"disk.json")))
        # Insufficient free space at 95 GiB must never produce exit 0.
        print("F6",peak,cp.returncode,cp.stdout.strip(),cp.stderr[:100])

with tempfile.TemporaryDirectory() as d:
    st,sup,wd=setup(d)
    ck=Path(st.checkpoint_dir("work"))
    ck.mkdir(parents=True)
    env=dict(PATH=os.defpath,HOME=d,MT_TOOL=str(tool/"campaign.py"),MT_CAMPAIGN_ID=st.cid,
        MT_CAMPAIGN_DIR=str(wd),MT_STAGE="work",MT_CHECKPOINT_DIR=str(ck),MT_PROGRESS_FILE=str(wd/"progress.jsonl"))
    cmd=[sys.executable,"-IB",str(tool/"fixtures/worker.py"),"--jobs","6","--job-seconds","0",
         "--reserve",E+"=10","--output",str(wd/"out.json")]
    # Controlled exit after three settled jobs. Lose only the most recent checkpoint.
    first=subprocess.run(cmd+["--fail","1:3:exit=75"],env=env,capture_output=True,text=True)
    assert first.returncode==75,first
    history={"attempts":[{"attempt":1,"progress":{"done":3,"checkpoint":"job-0002"}}]}
    (ck/"job-0002.json").unlink()
    stage=dict(sup.m["stages"][0],resume="continue",budget=None,
               checkpoint={"verify":{"command":cmd+["--verify-checkpoint"]}})
    # A recorded 3-job high-water mark cannot safely be resumed at 2.
    ok,resume=sup.checkpoint_gate(stage,history,2)
    print("F2 missing tail checkpoint, gate result",ok,resume)
    if ok and resume:
        subprocess.run(cmd,env=dict(env,MT_ATTEMPT="2",MT_RESUME="1"),check=True,capture_output=True)
        print("F2 final verifier",sup.verify_checkpoint(stage,"final",2),
              "spent",sup.budget.totals()["spent"],"jobs",
              [r["job"] for r in sup.budget.entries() if r["kind"]=="reserve"])

with tempfile.TemporaryDirectory() as d:
    st,sup,wd=setup(d)
    rid,_=sup.budget.reserve("work-a1",{E:80},owner={"stage":"work","attempt":1})
    stage=sup.m["stages"][0]
    # Simulate accepted systemd-run followed by failed systemctl show.
    # No service commands are executed. Leave an active simulated worker for the watchdog.
    calls=[]
    def fake_run(argv,**kwargs):
        calls.append(argv[0])
        if argv[0]==S.SYSTEMCTL and len(calls)>1 and calls[-2]==S.SYSTEMD_RUN:
            raise S.SystemdError("post-launch property query failed")
        return subprocess.CompletedProcess(argv,0,stdout="ActiveState=inactive\n",stderr="")
    with patch.object(S,"_run",side_effect=fake_run),patch.object(supervisor.Supervisor,"notify"):
        sup.launch_attempt(stage,1,stage["resources"],rid,180,"stage")
    assert calls[-2:]==[S.SYSTEMD_RUN,S.SYSTEMCTL],calls
    with patch.object(S,"_run",side_effect=AssertionError), patch.object(S,"show",return_value={"ActiveState":"active","InvocationID":"live"}) as show:
        action=watchdog.check_campaign(st,time.time()+900,True)
        print("F3 ambiguous launch",st.status()["state"],"current",st.status()["current"],
              "spent",sup.budget.totals()["spent"],"watchdog",action,"unit queries",show.call_count)

with tempfile.TemporaryDirectory() as d:
    st,sup,wd=setup(d)
    unit=st.attempt_unit("work",1)
    st.update(lambda x:x.update({"current":{"stage":"work","attempt":1},
        "stages":{"work":{"attempts":[{"attempt":1,"unit":unit,"state":"running"}]}}}))
    def simulated_show(name,*args):
        return {"ActiveState":"active","InvocationID":"live"} if name==unit else {"ActiveState":"inactive"}
    n=sup.mon["supervisorRestartLimit"]+2
    # Failed restart attempts should also consume a bounded allowance.
    with patch.object(S,"_run",side_effect=AssertionError), patch.object(S,"show",side_effect=simulated_show),patch.object(S,"set_slice",return_value=0), \
         patch.object(S,"launch",side_effect=S.SystemdError("synthetic start failure")) as launch, \
         patch.object(S,"linger",return_value="yes"),patch.object(S,"user_manager_state",return_value="running"), \
         patch.object(watchdog.N,"deliver_root",return_value={}):
        start=time.time()
        for i in range(n):
            with patch.object(watchdog.time,"time",return_value=start+60*i):
                result=watchdog.run_pass(d)
        s=st.status()
        print("F3 restart limit",n-2,"failed launches",launch.call_count,"state",s["state"],
              "restart history",s.get("watchdog"),"critical",s.get("critical"),"last action",result["actions"])

with tempfile.TemporaryDirectory() as d:
    st,sup,wd=setup(d)
    # A worker has reported an overrun. Suppose a gate is entered with that incident still open.
    # This tests the final barrier alone, not whether a normal path reaches it in this state.
    rid,_=sup.budget.reserve("one",{E:80})
    sup.budget.settle(rid,{E:120},"complete")
    Path(st.stage_dir("work")).mkdir(parents=True)
    write(st.p("stages","work","complete.json"),{"stage":"work","campaign":"review","outputs":[]})
    st.update(lambda x:x["stages"]["work"].update({"state":"complete"}))
    with patch.object(S,"list_units",return_value=[]),patch.object(supervisor.Supervisor,"notify"):
        sup.step(st.status())
    print("F1 isolated gate",st.status()["state"],"ledger",sup.budget.check()[0],
          "remaining",sup.budget.totals()["remaining"])

with tempfile.TemporaryDirectory() as d:
    st,sup,wd=setup(d)
    m=sup.m
    m["budget"]["caps"]={"gpuJobSeconds":1}
    write(st.p("manifest.json"),m)
    ck=wd/"checkpoints"
    ck.mkdir()
    env=dict(PATH=os.defpath,HOME=d,MT_TOOL=str(tool/"campaign.py"),MT_CAMPAIGN_ID=st.cid,
        MT_CAMPAIGN_DIR=str(wd),MT_STAGE="work",MT_CHECKPOINT_DIR=str(ck))
    # Synthetic elapsed time only. Uses sleep and a short CPU computation, no GPU.
    cmd=[sys.executable,"-IB",str(tool/"fixtures/worker.py"),"--jobs","1","--job-seconds","0.20",
         "--reserve","gpuJobSeconds=0.05","--output",str(wd/"out.json")]
    p=subprocess.run(cmd,env=env,capture_output=True,text=True,timeout=10)
    b=Budget.for_campaign(wd)
    print("F1 fixture time clipping",p.returncode,p.stdout.splitlines()[1:2],
          "reported",b.totals()["spent"],"check",b.check()[0])
```

## Appendix B — Observed baseline output

The original review ran on Linux with Python 3.12.16. Timing and local mount names may vary.

```text
Tool efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78
F1 contradiction ('ok', '') new reservation 100 accepted {'requestedEvaluations': 100}
F1 empty ('ok', '') new reservation 100 accepted {'requestedEvaluations': 100}
F1 missing ('ok', '') new reservation 100 accepted {'requestedEvaluations': 100}
F1 duplicate CLI amount 0 ('ok', '') {'requestedEvaluations': 0}
F6 0 77 disk-admit: REFUSED: 95.00 GiB available (injected test metric) − batch peak 0 B would leave less than the 100 GiB hard reserve on /tmp 
F6 -10 0 disk-admit: WARN: 95.00 GiB available (injected test metric); 105.00 GiB after the batch peak (reserve 100 GiB, warning 120 GiB) 
F6 nan 0 disk-admit: OK: 95.00 GiB available (injected test metric); nan B after the batch peak (reserve 100 GiB, warning 120 GiB) 
F2 missing tail checkpoint, gate result True True
F2 final verifier (True, '{"ok": true, "phase": "final", "jobs": 6, "problems": []}') spent {'requestedEvaluations': 70} jobs ['work-job-0', 'work-job-1', 'work-job-2', 'work-job-2', 'work-job-3', 'work-job-4', 'work-job-5']
F3 ambiguous launch failed current None spent {'requestedEvaluations': 0} watchdog idle unit queries 0
F3 restart limit 5 failed launches 7 state running restart history None critical None last action {'review': 'error: SystemdError: synthetic start failure'}
F1 isolated gate complete ledger incident remaining {'requestedEvaluations': -20}
F1 fixture time clipping 0 ['job 0 done in 0.20 s: c0f1975edf7e3afa'] reported {'gpuJobSeconds': 0.05} check ok
```

**End of OPS01B. Stop at Gate OPS01B for owner review.**
