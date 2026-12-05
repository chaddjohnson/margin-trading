#!/usr/bin/env python3
"""Compact per-trade comparison (brief §8, §11): every incumbent funded trade that is not identical in a row (prior
winners harmed / helped / eliminated, prior losers improved / worsened, displaced or prevented trades) and every new
funded lot, for every logical row, through one matching window. Lot values at the window end use boundary marks.
  python3 -I per_trade.py <stage dir> <window> <out.csv>
<window>: development (DEV), historical (VAL: through 2026-10-30), throughPreEpisode / full (FINAL)."""
import csv
import glob
import gzip
import json
import os
import sys
from collections import defaultdict

stage, window, out = sys.argv[1:4]
mp = glob.glob(os.path.join(stage, "row-detail-map*.csv"))[0]
bundle = glob.glob(os.path.join(stage, "details-*.jsonl.gz"))[0]
inv = defaultdict(list)
with open(mp) as fh:
    for row in csv.DictReader(fh):
        inv[row["detailSha256"]].append(row["id"])
n = 0
with open(out, "w", newline="") as oh:
    wr = csv.writer(oh)
    wr.writerow(["id", "window", "kind", "book", "baseLot", "baseVid", "baseValue", "baseWinner", "class", "rowLot", "rowVid", "rowValue", "delta", "harm", "detail"])
    with gzip.open(bundle, "rt", encoding="utf-8") as fh:
        for line in fh:
            x = json.loads(line)
            m = x["detail"]["matching"].get(window)
            if m is None:
                sys.exit(f"window {window} not in this bundle")
            rows = []
            for f in m["funded"]:
                if f["cls"] == "identical":
                    continue
                kind = ("winner " + ("eliminated" if f["rowNet"] is None else "harmed" if (f["harm"] or 0) > 0.01 else "helped" if (f["delta"] or 0) > 0.01 else "changed, equal")) if f["baseNet"] > 0.01 else \
                       ("loser " + ("eliminated" if f["rowNet"] is None else "improved" if (f["delta"] or 0) > 0.01 else "worsened" if (f["delta"] or 0) < -0.01 else "changed, equal"))
                rows.append([window, kind, f["book"], f["baseLot"], f["baseVid"], round(f["baseNet"], 2), 1 if f["baseNet"] > 0.01 else 0, f["cls"], f["rowLot"], f["rowVid"],
                             None if f["rowNet"] is None else round(f["rowNet"], 2), None if f["delta"] is None else round(f["delta"], 2),
                             None if f["harm"] is None else round(f["harm"], 2), f["detail"]])
            for r in m["rowOnly"]:
                rows.append([window, "new funded lot", r["book"], None, None, None, None, r["cls"], r["rowLot"], r["vid"], round(r["net"], 2), None, None, ""])
            for i in inv[x["detailSha256"]]:
                for r in rows:
                    wr.writerow([i] + r)
                    n += 1
print(out, n)
