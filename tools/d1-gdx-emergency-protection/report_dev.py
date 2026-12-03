#!/usr/bin/env python3
"""Development tables (report-only) from the sealed development freeze outputs: writes
research/d1-gdx-emergency-protection/reports/DEVELOPMENT_TABLES.md. Run from the worktree root with python3 -I."""
import csv
import gzip
import json
import statistics as st
from collections import Counter

D = "research/d1-gdx-emergency-protection/results/development/"
OUT = "research/d1-gdx-emergency-protection/reports/DEVELOPMENT_TABLES.md"
rows = list(csv.DictReader(open(D + "catalog-DEV.csv")))
by = {r["id"]: r for r in rows}
f = lambda r, k: float(r[k]) if r[k] not in ("", None) else None
money = lambda x: "" if x is None else f"{x:,.2f}"
m0 = lambda x: "" if x is None else f"{x:,.0f}"
base = by["BASE"]
L = []
w = L.append


def table(head, body):
    w("| " + " | ".join(head) + " |")
    w("|" + "|".join("---:" if i else "---" for i in range(len(head))) + "|")
    for b in body:
        w("| " + " | ".join(str(x) for x in b) + " |")
    w("")


def row_summary(ids):
    body = []
    for i in ids:
        r = by[i]
        body.append([f"`{i}`", money(f(r, "dev_net")), money(f(r, "dev_net") - f(base, "dev_net")), money(f(r, "dev_dd")), money(f(r, "dev_worstGdxLiqLoss")),
                     money(f(r, "dev_worstRealizedGdx")), r["dev_lots"], r["dev_emVirtual"], r["dev_emFunded"], r["dev_rsActivations"], r["dev_rsRefusedSessions"],
                     r["dev_harmedOrEliminated"], money(f(r, "dev_harmDollars")), r["dev_eliminated"], r["dev_changedTrades"], r["dev_newLots"],
                     money(f(r, "dev_episodeInitialAvoided")), money(f(r, "dev_episodeCumulativeAvoided")), r["dev_rank"], r["dev_pareto"]])
    table(["Row", "Net", "Δ net vs N/orig.", "Marked DD", "Worst funded GDX liq. loss", "Worst realized GDX", "Lots", "Em. exits (virtual)", "Em. exits (funded)",
           "Restrictions", "Refused sessions", "Winners harmed/elim.", "Harm $", "Eliminated", "Changed trades", "New lots", "Initial loss avoided (Σ ep.)",
           "Cumulative episode loss avoided (Σ)", "Order rank", "Pareto"], body)


w("# Development tables (DEV 2016-01-04 → 2024-12-31; non-official CPU diagnostic; frozen 8b78ca57…)")
w("")
w("Money in dollars; losses as positive magnitudes except ‘worst realized’ (signed net). ‘Winners harmed/elim.’ = incumbent profitable funded trades")
w("negatively affected (paired with a lower net by > $0.01) or eliminated (no funded counterpart; counted at their full baseline net).")
w("Episode figures: Σ over the row's emergency episodes (PROTOCOL.md §8): initial = first stopped funded trade vs the incumbent's same-setup")
w("funded trade; cumulative = D1·GDX funded marked contribution in the episode window vs the incumbent's (positive = loss avoided).")
w("")

w("## 1. N/original versus the exact-8 % stop-only control and the 8 % restriction families (selected rows)")
w("")
eight = [r for r in rows if r["tBps"] == "800"]
best = lambda fam: max((r for r in eight if r["family"] == fam), key=lambda r: (-f(r, "dev_harmedOrEliminated"), -f(r, "dev_harmDollars"), f(r, "dev_net")))["id"]
worst = lambda fam: min((r for r in eight if r["family"] == fam), key=lambda r: f(r, "dev_net"))["id"]
ids = ["BASE", "E-T0800-NONE"] + [x for fam in ["STAB", "REC", "AND", "OR"] for x in (best(fam), worst(fam))]
row_summary(ids)
w("Per family: the first row is the family's best 8 % row by (fewest harmed winners, least harm, highest net); the second its lowest-net 8 % row.")
w("")

w("## 2. Development profile by family and threshold")
w("")
sup = {(r["family"], r["tBps"]): r for r in csv.DictReader(open(D + "support-DEV.csv"))}
body = []
for fam in ["NONE", "STAB", "REC", "AND", "OR"]:
    for t in range(700, 1001, 25):
        rs = [r for r in rows if r["family"] == fam and r["tBps"] == str(t)]
        nets = [f(r, "dev_net") for r in rs]
        s = sup.get((fam, str(t)))
        body.append([fam, f"{t/100:.2f} %", len(rs), sum(r["dev_zeroHarm"] == "1" for r in rs), m0(min(nets)), m0(st.median(nets)), m0(max(nets)),
                     money(min(f(r, "dev_worstGdxLiqLoss") for r in rs)), money(max(f(r, "dev_worstGdxLiqLoss") for r in rs)),
                     st.median([f(r, "dev_harmedOrEliminated") for r in rs]), max(int(r["dev_emFunded"]) for r in rs), max(int(r["dev_emVirtual"]) for r in rs),
                     len({r["dev_signature"] for r in rs}), s["informativeEpisodes"] if s else "—", s["releaseParameters"] if s else "—"])
table(["Family", "T", "Rows", "Zero harm", "Net min", "Net median", "Net max", "Worst GDX loss min", "max", "Harmed median", "Funded em. exits max",
       "Virtual em. exits max", "Distinct behaviours", "Informative episodes", "Release parameters"], body)

w("## 3. The 8 % rows of STABILITY and RECOVERY (all), and the 8 % AND / OR distributions")
w("")
row_summary([r["id"] for r in eight if r["family"] in ("STAB", "REC")])
body = []
for fam in ["AND", "OR"]:
    rs = [r for r in eight if r["family"] == fam]
    for k, lab in [("dev_net", "net"), ("dev_dd", "marked DD"), ("dev_worstGdxLiqLoss", "worst GDX liq. loss"), ("dev_harmedOrEliminated", "winners harmed/elim."),
                   ("dev_harmDollars", "harm $"), ("dev_rsRefusedSessions", "refused sessions"), ("dev_episodeCumulativeAvoided", "cumulative ep. loss avoided")]:
        v = sorted(f(r, k) for r in rs)
        body.append([fam, lab, money(v[0]), money(st.quantiles(v, n=4)[0]), money(st.median(v)), money(st.quantiles(v, n=4)[2]), money(v[-1])])
table(["Family (T = 8 %, 150 rows)", "Statistic", "Min", "Q1", "Median", "Q3", "Max"], body)

w("## 4. The frozen descriptive development ordering (top 40 rank groups)")
w("")
groups = {}
for r in sorted(rows, key=lambda r: int(r["dev_order"])):
    groups.setdefault(r["dev_tieGroup"], []).append(r)
body = []
for g, rs in list(groups.items())[:40]:
    r = rs[0]
    fams = Counter(x["family"] for x in rs)
    body.append([g, len(rs), ", ".join(f"{k} {v}" for k, v in fams.items()), f"`{r['id']}`" + (" …" if len(rs) > 1 else ""), r["dev_harmedOrEliminated"], money(f(r, "dev_harmDollars")),
                 money(f(r, "dev_worstGdxLiqLoss")), money(f(r, "dev_net")), r["dev_changedTrades"], len({x["dev_signature"] for x in rs})])
table(["Tie group", "Rows", "Families", "First row (by id)", "Harmed/elim.", "Harm $", "Worst GDX loss", "Net", "Changed trades", "Behaviours"], body)

w("## 5. Pareto set (development) and the risk/profit frontier")
w("")
p = [r for r in rows if r["dev_pareto"] == "1"]
w(f"Pareto rows: {len(p)} ({', '.join(f'{k} {v}' for k, v in Counter(r['family'] for r in p).items())}); of them {sum(r['dev_zeroHarm'] == '1' for r in p)} are tied with N/original on every objective (zero harm, worst loss $8,092.81, net $388,031.02).")
w("")
body = []
for lvl in sorted({f(r, "dev_worstGdxLiqLoss") for r in rows}):
    rs = [r for r in rows if f(r, "dev_worstGdxLiqLoss") == lvl]
    bn = max(rs, key=lambda r: f(r, "dev_net"))
    bh = min(rs, key=lambda r: (f(r, "dev_harmedOrEliminated"), f(r, "dev_harmDollars"), -f(r, "dev_net")))
    body.append([money(lvl), len(rs), f"`{bn['id']}`", money(f(bn, "dev_net")), bn["dev_harmedOrEliminated"], f"`{bh['id']}`", bh["dev_harmedOrEliminated"], money(f(bh, "dev_harmDollars")), money(f(bh, "dev_net"))])
table(["Worst funded GDX liq. loss", "Rows", "Highest-net row", "Net", "Harmed/elim.", "Least-harm row", "Harmed/elim.", "Harm $", "Net"], body)

w("## 6. Restriction versus stop-only at the same threshold (paired, development)")
w("")
body = []
for fam in ["STAB", "REC", "AND", "OR"]:
    for t in range(700, 1001, 25):
        rs = [r for r in rows if r["family"] == fam and r["tBps"] == str(t)]
        d = [f(r, "dev_vsNoneDeltaNet") for r in rs]
        dh = [f(r, "dev_vsNoneDeltaHarmed") for r in rs]
        de = [f(r, "dev_vsNoneDeltaEpisodeCumulative") for r in rs]
        body.append([fam, f"{t/100:.2f} %", len(rs), sum(x > 0.005 for x in d), sum(abs(x) <= 0.005 for x in d), sum(x < -0.005 for x in d), m0(st.median(d)),
                     sum(x < 0 for x in dh), sum(x > 0 for x in dh), m0(st.median(de)), sum(r["dev_vsNoneSameBehaviour"] == "1" for r in rs)])
table(["Family", "T", "Rows", "Net better than NONE", "equal", "worse", "Median Δ net", "Fewer harmed winners", "More", "Median Δ cumulative ep. loss avoided", "Same behaviour as NONE"], body)

w("## 7. AND versus OR versus a single condition at the same (T, n, r)")
w("")
pr = list(csv.DictReader(open(D + "release-pairs-DEV.csv")))
body = []
for t in range(700, 1001, 25):
    ps = [x for x in pr if x["tBps"] == str(t)]
    body.append([f"{t/100:.2f} %", len(ps), sum(x["andEqualsOr"] == "1" for x in ps), sum(x["andEqualsStab"] == "1" for x in ps), sum(x["andEqualsRec"] == "1" for x in ps),
                 sum(float(x["AND_net"]) > float(x["OR_net"]) + 0.005 for x in ps), sum(float(x["OR_net"]) > float(x["AND_net"]) + 0.005 for x in ps),
                 sum(float(x["AND_harmed"]) < float(x["OR_harmed"]) for x in ps), sum(float(x["OR_harmed"]) < float(x["AND_harmed"]) for x in ps)])
table(["T", "(n, r) cells", "AND = OR (behaviour)", "AND = STAB(n)", "AND = REC(r)", "AND net > OR", "OR net > AND", "AND fewer harmed", "OR fewer harmed"], body)

w("## 8. Development stresses (report-only; BASE and every 8 % row under each stress, versus BASE under the same stress)")
w("")
sr = list(csv.DictReader(open(D + "stresses-DEV.csv")))
body = []
for s in ["next-open", "slip20", "cost10", "cost20", "rate14"]:
    rs = [x for x in sr if x["stress"] == s]
    b = [x for x in rs if x["id"] == "BASE"][0]
    pol = [x for x in rs if x["id"] != "BASE"]
    none = [x for x in rs if x["id"] == "E-T0800-NONE"][0]
    dn = [float(x["deltaNetVsStressedBase"]) for x in pol]
    body.append([s, money(float(b["net"])), money(float(b["worstGdxLiqLoss"])), money(float(none["deltaNetVsStressedBase"])), money(float(none["worstGdxLiqLoss"])),
                 m0(min(dn)), m0(st.median(dn)), m0(max(dn)), sum(float(x["harmedOrEliminated"]) == 0 for x in pol), money(min(float(x["worstGdxLiqLoss"]) for x in pol)), money(max(float(x["worstGdxLiqLoss"]) for x in pol))])
table(["Stress", "Stressed BASE net", "Stressed BASE worst GDX loss", "8 % NONE Δ net", "8 % NONE worst GDX loss", "8 % rows Δ net min", "median", "max", "8 % rows with zero harm", "worst GDX loss min", "max"], body)

w("## 9. Per-trade comparison: N/original's funded trades under the 8 % stop-only control and under `E-T0800-STAB-n03`")
w("")
mp = {l.split(",")[0]: l.strip().split(",")[1] for l in open(D + "row-detail-map.csv").readlines()[1:]}
want = {mp["E-T0800-NONE"]: "E-T0800-NONE", mp["E-T0800-STAB-n03"]: "E-T0800-STAB-n03", mp["BASE"]: "BASE"}
det = {}
with gzip.open(D + "details-DEV.jsonl.gz", "rt") as fh:
    for line in fh:
        x = json.loads(line)
        if x["detailSha256"] in want:
            det[want[x["detailSha256"]]] = x["detail"]
blots = {l["lot"]: l for l in det["BASE"]["lots"]}
for rid in ["E-T0800-NONE", "E-T0800-STAB-n03"]:
    d = det[rid]
    rl = {l["lot"]: l for l in d["lots"]}
    body = []
    for fm in d["matching"]["development"]["funded"]:
        if fm["cls"] == "identical":
            continue
        b = blots[fm["baseLot"]]
        r = rl.get(fm["rowLot"]) if fm["rowLot"] is not None else None
        body.append([fm["baseLot"], fm["book"], b["entryEt"][:16], b["exitReason"], money(b["net"]), fm["cls"], (r["entryEt"][:16] if r else "—"), (r["exitReason"] if r else "—"),
                     money(fm["rowNet"]), money(fm["harm"]) if fm["harm"] is not None else "(loser)", fm["detail"][:60]])
    for x in d["matching"]["development"]["rowOnly"]:
        r = rl[x["rowLot"]]
        body.append(["new", x["book"], "—", "—", "—", x["cls"], r["entryEt"][:16], r["exitReason"], money(x["net"]), "", ""])
    w(f"### `{rid}` (changed or new funded trades only; {d['matching']['development']['harm']['identicalTrades']} incumbent trades identical)")
    w("")
    table(["Incumbent lot", "Book", "Incumbent entry (ET)", "Incumbent exit", "Incumbent net", "Class", "Row entry (ET)", "Row exit", "Row net", "Harm", "Detail"], body)

w("## 10. Emergency episodes of the 8 % stop-only control and `E-T0800-STAB-n03` (development)")
w("")
ep = list(csv.DictReader(open(D + "episodes-DEV.csv")))
for rid in ["E-T0800-NONE", "E-T0800-STAB-n03"]:
    body = [[x["episode"], x["from"][:10], x["to"], x["emergencyExits"], x["fundedEmergencyExits"], x["firstFunded"], money(f(x, "firstNet")), money(f(x, "baseNet")), money(f(x, "initialLossAvoided")),
             money(f(x, "rowGdx")), money(f(x, "baseGdx")), money(f(x, "cumulativeLossAvoided")), x["reentries"], x["reentriesFunded"]] for x in ep if x["id"] == rid]
    w(f"### `{rid}`")
    w("")
    table(["Ep.", "From", "To", "Em. exits", "Funded", "First stopped funded", "Its net", "Incumbent same-setup net", "Initial loss avoided", "Row GDX in window", "Incumbent GDX in window",
           "Cumulative loss avoided", "Re-entries", "Funded re-entries"], body)

open(OUT, "w").write("\n".join(L) + "\n")
print(OUT, len(L))
