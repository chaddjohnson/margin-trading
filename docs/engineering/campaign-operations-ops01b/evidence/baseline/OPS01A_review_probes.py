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
