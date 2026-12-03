#!/usr/bin/env python3
"""Validation tables (report-only) from the sealed validation outputs and the frozen development catalog: writes
research/d1-gdx-emergency-protection/reports/VALIDATION_TABLES.md. Run from the worktree root with python3 -I."""
import csv
import json
import statistics as st
from collections import Counter

R = "research/d1-gdx-emergency-protection/results/"
OUT = "research/d1-gdx-emergency-protection/reports/VALIDATION_TABLES.md"
val = {r["id"]: r for r in csv.DictReader(open(R + "validation/catalog-VAL.csv"))}
dev = {r["id"]: r for r in csv.DictReader(open(R + "development/catalog-DEV.csv"))}
rec = json.load(open(R + "validation/validation-record.json"))
f = lambda r, k: float(r[k]) if r.get(k) not in ("", None) else None
money = lambda x: "" if x is None else f"{x:,.2f}"
m0 = lambda x: "" if x is None else f"{x:,.0f}"
L = []
w = L.append
B = val["BASE"]


def table(head, body):
    w("| " + " | ".join(head) + " |")
    w("|" + "|".join("---:" if i else "---" for i in range(len(head))) + "|")
    for b in body:
        w("| " + " | ".join(str(x) for x in b) + " |")
    w("")


def rows_table(ids):
    body = []
    for i in ids:
        v, d = val[i], dev[i]
        body.append([f"`{i}`", money(f(d, "dev_net")), money(f(v, "val_change")), money(f(v, "val_change") - f(B, "val_change")), money(f(v, "val_resetDd")),
                     money(f(v, "hist_net")), money(f(v, "hist_dd")), v["hist_lots"], v["val_emVirtual"], v["val_emFunded"], v["val_rsActivations"], v["val_rsRefusedSessions"],
                     money(f(v, "val_worstGdxLiqLossEntered")), money(f(v, "hist_worstGdxLiqLoss")), v["hist_harmedOrEliminated"], money(f(v, "hist_harmDollars")),
                     v["hist_changedTrades"], v["hist_newLots"], d["dev_rank"], v["val_reconDevPrefix"]])
    table(["Row", "Dev net", "Validation P&L", "Δ vs N/orig.", "Val. reset DD", "Net through 2026-10-30", "Whole-run DD", "Lots", "Val. em. exits (virtual)",
           "Val. em. exits (funded)", "Val. restrictions", "Val. refused sessions", "Worst GDX liq. loss (entered in val.)", "Worst GDX liq. loss (2016→10-30)",
           "Winners harmed/elim. (→10-30)", "Harm $", "Changed trades", "New lots", "Dev rank", "Dev prefix reconciliation"], body)


w("# Validation tables (2025-01-02 → 2026-10-30, one continuous run from 2016-01-04; non-official CPU diagnostic)")
w("")
w(f"Sealed `results/validation/validation-record.json`. Previously examined history, not an untouched holdout. Baseline: net through 2026-10-30 ${f(B,'hist_net'):,.2f}, whole-run DD ${f(B,'hist_dd'):,.2f}, {B['hist_lots']} lots; validation P&L ${f(B,'val_change'):,.2f} (reset DD ${f(B,'val_resetDd'):,.2f}); anchors {json.dumps(rec['baseline']['anchorChecks'])}. Development-prefix reconciliation: {rec['reconciliation']['exact']} / {rec['reconciliation']['rows']} rows exact.")
w("")
eight = [i for i in val if val[i]["tBps"] == "800"]
w("## 1. N/original, the 8 % stop-only control and the 8 % STABILITY / RECOVERY rows")
w("")
rows_table(["BASE", "E-T0800-NONE"] + [i for i in eight if val[i]["family"] in ("STAB", "REC")])
w("## 2. Validation profile by family and threshold")
w("")
body = []
for fam in ["NONE", "STAB", "REC", "AND", "OR"]:
    for t in range(700, 1001, 25):
        ids = [i for i in val if val[i]["family"] == fam and val[i]["tBps"] == str(t)]
        ch = [f(val[i], "val_change") for i in ids]
        body.append([fam, f"{t/100:.2f} %", len(ids), m0(min(ch)), m0(st.median(ch)), m0(max(ch)), sum(c > f(B, "val_change") + 0.005 for c in ch),
                     sum(abs(c - f(B, "val_change")) <= 0.005 for c in ch), max(int(val[i]["val_emFunded"]) for i in ids), max(int(val[i]["val_emVirtual"]) for i in ids),
                     money(min(f(val[i], "val_worstGdxLiqLossEntered") for i in ids)), money(max(f(val[i], "val_worstGdxLiqLossEntered") for i in ids)),
                     sum(val[i]["hist_harmedOrEliminated"] == "0" for i in ids), sum(val[i]["hist_identicalToBase"] == "1" for i in ids)])
table(["Family", "T", "Rows", "Val. P&L min", "median", "max", "> N/orig.", "= N/orig.", "Funded em. exits (val.) max", "Virtual (val.) max",
       "Worst GDX loss entered in val. min", "max", "Zero harm through 10-30", "Identical behaviour through 10-30"], body)
w("## 3. The 8 % AND / OR rows (distribution)")
w("")
body = []
for fam in ["AND", "OR"]:
    ids = [i for i in eight if val[i]["family"] == fam]
    for k, lab in [("val_change", "validation P&L"), ("val_resetDd", "validation reset DD"), ("hist_net", "net through 10-30"), ("hist_dd", "whole-run DD"),
                   ("hist_worstGdxLiqLoss", "worst GDX liq. loss 2016→10-30"), ("hist_harmedOrEliminated", "winners harmed/elim. →10-30"), ("hist_harmDollars", "harm $ →10-30")]:
        v = sorted(f(val[i], k) for i in ids)
        q = st.quantiles(v, n=4)
        body.append([fam, lab, money(v[0]), money(q[0]), money(st.median(v)), money(q[2]), money(v[-1])])
table(["Family (8 %, 150 rows)", "Statistic", "Min", "Q1", "Median", "Q3", "Max"], body)
w("## 4. The frozen development frontier and top tie groups on validation (descriptive)")
w("")
front = [i for i in dev if dev[i]["dev_pareto"] == "1" and dev[i]["dev_zeroHarm"] == "0"]
rows_table(sorted(front, key=lambda i: int(dev[i]["dev_order"])))
groups = Counter(dev[i]["dev_tieGroup"] for i in dev)
body = []
for g in sorted(groups, key=lambda g: int(g[1:]))[:12]:
    ids = [i for i in dev if dev[i]["dev_tieGroup"] == g]
    ch = [f(val[i], "val_change") for i in ids]
    body.append([g, len(ids), m0(min(ch)), m0(st.median(ch)), m0(max(ch)), sum(val[i]["hist_harmedOrEliminated"] == "0" for i in ids)])
table(["Dev tie group", "Rows", "Validation P&L min", "median", "max", "Zero harm through 10-30"], body)
w("## 5. Behaviour preservation through 2026-10-30 (pre-November)")
w("")
pol = [i for i in val if i != "BASE"]
w(f"- Policy rows identical in behaviour to N/original through 2026-10-30 (funded and virtual): {sum(val[i]['hist_identicalToBase']=='1' for i in pol)} of {len(pol)}.")
w(f"- Policy rows harming no incumbent profitable funded trade through 2026-10-30 (boundary lot marked): {sum(val[i]['hist_harmedOrEliminated']=='0' for i in pol)} of {len(pol)}; with zero changed incumbent trades: {sum(val[i]['hist_changedTrades']=='0' for i in pol)}.")
w(f"- Of those zero-harm rows, how many lower the worst funded GDX liquidation loss 2016→10-30 below N/original's ${f(B,'hist_worstGdxLiqLoss'):,.2f}: {sum(val[i]['hist_harmedOrEliminated']=='0' and f(val[i],'hist_worstGdxLiqLoss') < f(B,'hist_worstGdxLiqLoss')-0.005 for i in pol)}.")
w(f"- Exact-8 % rows: identical {sum(val[i]['hist_identicalToBase']=='1' for i in eight)}, zero harm {sum(val[i]['hist_harmedOrEliminated']=='0' for i in eight)} of {len(eight)}.")
w("")
open(OUT, "w").write("\n".join(L) + "\n")
print(OUT, len(L))
