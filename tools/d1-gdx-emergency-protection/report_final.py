#!/usr/bin/env python3
"""Final tables (report-only; manual post-validation evaluation after 2026-10-30) from the sealed final outputs:
writes research/d1-gdx-emergency-protection/reports/FINAL_TABLES.md and reports/tables/*.csv (compact per-trade
comparison of prior winners harmed and prior losers affected, for every row). Run from the worktree root with python3 -I."""
import csv
import gzip
import json
import os
import statistics as st
from collections import Counter, defaultdict

import sys
R = sys.argv[1] if len(sys.argv) > 1 else "research/d1-gdx-emergency-protection/results/final/"
OUT = sys.argv[2] if len(sys.argv) > 2 else "research/d1-gdx-emergency-protection/reports/FINAL_TABLES.md"
TAB = sys.argv[3] if len(sys.argv) > 3 else "research/d1-gdx-emergency-protection/reports/tables/"
rows = list(csv.DictReader(open(R + "all-configurations.csv")))
by = {r["id"]: r for r in rows}
man = json.load(open(R + "MANIFEST.json"))
f = lambda r, k: float(r[k]) if r.get(k) not in ("", None) else None
money = lambda x: "" if x is None else f"{x:,.2f}"
m0 = lambda x: "" if x is None else f"{x:,.0f}"
B = by["BASE"]
L = []
w = L.append
os.makedirs(TAB, exist_ok=True)


def table(head, body):
    w("| " + " | ".join(head) + " |")
    w("|" + "|".join("---:" if i else "---" for i in range(len(head))) + "|")
    for b in body:
        w("| " + " | ".join("" if x is None else str(x) for x in b) + " |")
    w("")


def summary(ids):
    body = []
    for i in ids:
        r = by[i]
        body.append([f"`{i}`", money(f(r, "dev_net")), money(f(r, "val_change")), money(f(r, "pre_change")), money(f(r, "post_change")), money(f(r, "full_net")),
                     money(f(r, "full_dd")), money(f(r, "full_worstGdxLiqLoss")), money(f(r, "full_worstRealizedGdx")), r["hist_harmedOrEliminated"], r["preEp_harmedOrEliminated"],
                     r["lot45_state"], r["lot45_outcome"], money(f(r, "lot45_net")), money(f(r, "lot45_initialLossAvoided")), money(f(r, "lot45_windowGdx")),
                     money(f(r, "lot45_windowGdxVsBase")), money(f(r, "post_gdx"))])
    table(["Row", "Dev net", "Val. P&L", "10-30→11-11", "Post-val. P&L", "Full net (→" + man["vintage"]["endpoint"] + ")", "Full DD", "Worst GDX liq. loss (all)",
           "Worst realized GDX", "Winners harmed →10-30", "→11-11", "Lot-45 state", "Outcome", "Matched lot net", "Initial loss avoided", "Window GDX (11-11→11-20)",
           "vs N/orig.", "Post-val. GDX"], body)


w(f"# Final tables — continuous runs 2016-01-04 → {man['vintage']['endpoint']} (manual post-validation evaluation after 2026-10-30)")
w("")
w("Category: formal historical research through 2026-10-30 (reproduced exactly); **manual post-validation evaluation** after it — informational,")
w("never a selection, ranking or adoption input; November 2026 and lot 45 motivated the study (prior exposure). Non-official CPU diagnostic.")
w(f"Reconciliation: {man['reconciliation']['exact']} / {man['reconciliation']['rows']} rows exact against the frozen development and sealed validation prefixes.")
w(f"N/original: full net ${f(B,'full_net'):,.2f}, DD ${f(B,'full_dd'):,.2f}, {B['full_lots']} lots, post-validation P&L ${f(B,'post_change'):,.2f}. Lot-45 reference: {json.dumps(man['reference'])}.")
w("")

w("## 1. N/original, the exact-8 % stop-only control and representative 8 % rows")
w("")
eight = [r for r in rows if r["tBps"] == "800"]
pick = ["BASE", "E-T0800-NONE", "E-T0800-STAB-n03", "E-T0800-STAB-n10", "E-T0800-REC-r0300", "E-T0800-AND-n02-r0350", "E-T0800-AND-n08-r0100", "E-T0800-OR-n03-r0450", "E-T0800-OR-n09-r0750"]
pick = [p for p in pick if p in by]
best_full = max(eight, key=lambda r: f(r, "full_net"))["id"]
worst_full = min(eight, key=lambda r: f(r, "full_net"))["id"]
summary(pick + [x for x in (best_full, worst_full) if x not in pick])
w(f"(`{best_full}`: the highest full-history net among the 8 % rows; `{worst_full}`: the lowest.)")
w("")

w("## 2. Lot-45 episode by family and threshold (every row; descriptive)")
w("")
body = []
for fam in ["NONE", "STAB", "REC", "AND", "OR"]:
    for t in range(700, 1001, 25):
        rs = [r for r in rows if r["family"] == fam and r["tBps"] == str(t)]
        oc = Counter(r["lot45_outcome"] for r in rs)
        wg = [f(r, "lot45_windowGdx") for r in rs]
        body.append([fam, f"{t/100:.2f} %", len(rs), oc.get("unchanged", 0) + oc.get("unchanged (different entry)", 0), oc.get("reduced", 0), oc.get("avoided (not entered)", 0) + oc.get("avoided (entered, net ≥ 0)", 0),
                     oc.get("worsened", 0), sum(r["lot45_emergencyExecuted"] == "true" for r in rs), m0(st.median([f(r, "lot45_net") for r in rs if f(r, "lot45_net") is not None] or [0])),
                     m0(min(wg)), m0(st.median(wg)), m0(max(wg)), sum(x > f(B, "lot45_windowGdx") + 1 for x in wg), sum(r["lot45_initialLossAvoidedGivenBack"] == "1" for r in rs),
                     m0(st.median([f(r, "post_change") for r in rs])), m0(st.median([f(r, "full_net") for r in rs]))])
table(["Family", "T", "Rows", "Unchanged", "Reduced", "Avoided", "Worsened", "Emergency exit on the matched lot", "Median matched-lot net", "Window GDX min", "median", "max",
       "Window GDX better than N/orig.", "Initial saving given back", "Median post-val. P&L", "Median full net"], body)

w("## 3. Descriptive intersections (not selection gates)")
w("")
for k, lab in [("all", "all 4,238 policy rows"), ("exact8pct", "the 326 exact-8 % policy rows")]:
    x = man["intersections"][k]
    w(f"**{lab}:** (a) reduces the corresponding funded trade's loss {x['a_reducesCorrespondingTradeLoss_entered']} (entered) + corresponding trade not entered {x['a_correspondingTradeNotEntered']};"
      f" (b) reduces the cumulative D1·GDX episode loss (11-11 → 11-20 close) {x['b_reducesCumulativeGdxEpisodeLoss']}; (c) both {x['c_both']};"
      f" (d) harms no prior profitable trade through 2026-10-30 {x['d_harmsNoPriorWinnerThrough20261030']}; (e) (a or not entered) ∧ (b) ∧ (d) ∧ ≥ 95 % development and full-history net retention {x['e_jointWith95pctDevAndFullRetention']}"
      f" — of {x['rows']}. Outcomes {json.dumps(x['outcomes'], ensure_ascii=False)}; states {json.dumps(x['states'], ensure_ascii=False)}; ambiguous correspondences {x['ambiguous']}.")
    w("")

w("## 4. Rows that reduce both the matched loss and the window GDX loss (all of them, grouped by behaviour)")
w("")
both = [r for r in rows if r["int_c_both"] == "1"]
groups = defaultdict(list)
for r in both:
    groups[r["full_signature"]].append(r["id"])
body = []
for sig, ids in sorted(groups.items(), key=lambda kv: -f(by[kv[1][0]], "full_net")):
    r = by[ids[0]]
    body.append([len(ids), f"`{ids[0]}`" + (f" (+{len(ids)-1})" if len(ids) > 1 else ""), r["lot45_outcome"], money(f(r, "lot45_net")), money(f(r, "lot45_windowGdx")), money(f(r, "post_change")),
                 money(f(r, "full_net")), money(f(r, "full_dd")), r["hist_harmedOrEliminated"], money(f(r, "hist_harmDollars")), money(f(r, "dev_net")), r["dev_rank"]])
table(["Rows", "Representative", "Outcome", "Matched net", "Window GDX", "Post-val. P&L", "Full net", "Full DD", "Winners harmed →10-30", "Harm $", "Dev net", "Dev rank"], body)

w("## 5. Pre-November behaviour preservation (through 2026-10-30, boundary lot marked) and through the 2026-11-11 close")
w("")
pol = [r for r in rows if r["id"] != "BASE"]
for lab, key in [("through 2026-10-30", "hist_harmedOrEliminated"), ("through 2026-11-11", "preEp_harmedOrEliminated")]:
    zh = [r for r in pol if r[key] == "0"]
    w(f"- {lab}: {len(zh)} of {len(pol)} policy rows harm no incumbent profitable funded trade (families {dict(Counter(r['family'] for r in zh))}, T {dict(Counter(r['tBps'] for r in zh))}); exact-8 %: {sum(r['tBps']=='800' for r in zh)} of 326.")
w("")

w("## 6. N/original's D1·GDX funded lots that marked ≥ 6 % liquidation-basis loss (near-threshold trades), and the June / July 2026 losses")
w("")
nt = list(csv.DictReader(open(R + "base-gdx-near-threshold-lots.csv")))
table(["Lot", "Entry (ET)", "Exit (ET)", "Exit reason", "Net", "Worst liq. loss", "%", "Date", "Signed MAE"],
      [[x["lot"], x["entryEt"][:16], (x["exitEt"] or "")[:16], x["exitReason"], money(f(x, "net")), money(f(x, "principalLossLiq")), f"{float(x['principalLossLiqPct'])*100:.2f} %", x["principalLossDate"], money(f(x, "maeSigned"))] for x in nt])

# per-trade comparison table (every row): prior winners harmed and prior losers affected, full window
mp = {l.split(",")[0]: l.strip().split(",")[1] for l in open(R + "row-detail-map-FINAL.csv").readlines()[1:]}
inv = defaultdict(list)
for i, h in mp.items():
    inv[h].append(i)
ntlots = {int(x["lot"]) for x in nt}
per_trade = []
nt_effect = defaultdict(Counter)
base_lots = {}
example = {}
want_examples = set(pick) | {best_full, worst_full}
with gzip.open(R + "details-FINAL.jsonl.gz", "rt") as fh:
    for line in fh:
        x = json.loads(line)
        d = x["detail"]
        ids = inv[x["detailSha256"]]
        if "BASE" in ids:
            base_lots = {l["lot"]: l for l in d["lots"]}
        m = d["matching"]["full"]
        for fm in m["funded"]:
            if fm["cls"] == "identical":
                continue
            for i in ids:
                per_trade.append({"id": i, "baseLot": fm["baseLot"], "book": fm["book"], "baseNet": round(fm["baseNet"], 2), "class": fm["cls"], "rowLot": fm["rowLot"],
                                  "rowNet": None if fm["rowNet"] is None else round(fm["rowNet"], 2), "harm": None if fm["harm"] is None else round(fm["harm"], 2),
                                  "winner": 1 if fm["baseNet"] > 0.01 else 0, "detail": fm["detail"]})
        for fm in m["funded"]:
            if fm["baseLot"] in ntlots:
                for i in ids:
                    if by[i]["tBps"] == "800":
                        nt_effect[fm["baseLot"]][fm["cls"] + (" (worse)" if fm["delta"] is not None and fm["delta"] < -0.01 else " (better)" if fm["delta"] is not None and fm["delta"] > 0.01 else "")] += 1
        for i in ids:
            if i in want_examples:
                example[i] = d
with open(TAB + "per-trade-changes-full.csv", "w", newline="") as fh:
    wr = csv.DictWriter(fh, fieldnames=list(per_trade[0].keys()))
    wr.writeheader()
    wr.writerows(per_trade)
w(f"Effect of the 326 exact-8 % rows on these lots (class counts, full history): ")
w("")
table(["Lot", "Effect over the 326 exact-8 % rows"], [[k, "; ".join(f"{c} {n}" for c, n in sorted(v.items()))] for k, v in sorted(nt_effect.items())])
w(f"Compact per-trade table of every changed incumbent funded trade for every row: `reports/tables/per-trade-changes-full.csv` ({len(per_trade):,} rows).")
w("")

w("## 7. The lot-45 window in detail for the representative rows (funded D1·GDX lots and restrictions in 2026-11-11 close → 11-20 close)")
w("")
body = []
for i in pick + [x for x in (best_full, worst_full) if x not in pick]:
    r = by[i]
    body.append([f"`{i}`", r["lot45_state"], r["lot45_entryEt"], r["lot45_exitEt"], r["lot45_exitReason"], r["lot45_emergencyKind"], r["lot45_emergencyFillRaw"], money(f(r, "lot45_net")), money(f(r, "lot45_principalLossLiq")),
                 r["lot45_windowGdxLotsDetail"], r["lot45_restrictionsArmedDetail"], r["lot45_restrictionRefusedSessions"], money(f(r, "lot45_windowGdx")), money(f(r, "lot45_windowPortfolio")), money(f(r, "lot45_windowGdxVsSameTNone"))])
table(["Row", "State", "Matched entry", "Exit", "Exit reason", "Emergency kind", "Emergency fill", "Matched net", "Liq. principal loss", "All funded GDX lots in window", "Restrictions armed in window",
       "Refused sessions", "Window GDX", "Window portfolio", "Window GDX vs same-T NONE"], body)

w("## 8. Post-validation and full-history profile by family and threshold")
w("")
body = []
for fam in ["NONE", "STAB", "REC", "AND", "OR"]:
    for t in range(700, 1001, 25):
        rs = [r for r in rows if r["family"] == fam and r["tBps"] == str(t)]
        pv = [f(r, "post_change") for r in rs]
        fn = [f(r, "full_net") for r in rs]
        body.append([fam, f"{t/100:.2f} %", len(rs), m0(min(pv)), m0(st.median(pv)), m0(max(pv)), sum(x > f(B, "post_change") + 0.005 for x in pv), m0(min(fn)), m0(st.median(fn)), m0(max(fn)),
                     sum(x >= f(B, "full_net") - 0.005 for x in fn), money(min(f(r, "full_worstGdxLiqLoss") for r in rs)), money(max(f(r, "full_worstGdxLiqLoss") for r in rs)),
                     m0(st.median([f(r, "full_dd") for r in rs]))])
table(["Family", "T", "Rows", "Post-val. min", "median", "max", "> N/orig.", "Full net min", "median", "max", "≥ N/orig.", "Worst GDX loss min", "max", "Median full DD"], body)

open(OUT, "w").write("\n".join(L) + "\n")
print(OUT, len(L), "per-trade rows", len(per_trade))
