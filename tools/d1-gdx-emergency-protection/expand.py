#!/usr/bin/env python3
"""Expand one logical row's complete stage record from a content-addressed detail bundle (RUN_COMMANDS.md §6).
  python3 -I expand.py <stage dir> <logical id> <output dir>
<stage dir> holds row-detail-map*.csv and details-*.jsonl.gz (results/development, results/validation, results/final, or
the same folders inside a handoff ZIP). Verifies the stored detail's sha256 over its exact stored bytes, then writes:
detail.json, lots.csv (the funded ledger), gdx-virtual.csv (every D1·GDX virtual trade with provenance and emergency
facts), events.jsonl (chronological: emergency exits and competing triggers, restriction armings, new lows, every close
with S / R / the row family's release evaluation, refusals, releases, open-at-end, decline-gate events and refusals),
matching-<window>.csv (every incumbent funded trade's class, pairing and harm), windows.csv and episodes.json."""
import csv
import glob
import gzip
import hashlib
import json
import os
import sys


def main():
    stage, rid, out = sys.argv[1:4]
    maps = glob.glob(os.path.join(stage, "row-detail-map*.csv"))
    bundles = glob.glob(os.path.join(stage, "details-*.jsonl.gz"))
    if len(maps) != 1 or len(bundles) != 1:
        sys.exit(f"expected one map and one bundle in {stage}")
    h = None
    with open(maps[0]) as fh:
        for row in csv.DictReader(fh):
            if row["id"] == rid:
                h = row["detailSha256"]
    if h is None:
        sys.exit(f"{rid} is not in {maps[0]}")
    prefix = '{"detailSha256":"' + h + '","detail":'
    raw = None
    with gzip.open(bundles[0], "rt", encoding="utf-8") as fh:
        for line in fh:
            if line.startswith(prefix):
                raw = line.rstrip("\n")[len(prefix):-1]
                break
    if raw is None:
        sys.exit(f"detail {h} not found")
    if hashlib.sha256(raw.encode("utf-8")).hexdigest() != h:
        sys.exit("detail sha256 mismatch")
    d = json.loads(raw)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "detail.json"), "w") as fh:
        json.dump({"id": rid, "detailSha256": h, "detail": d}, fh, indent=1)

    def write_csv(name, rows):
        if not rows:
            open(os.path.join(out, name), "w").write("")
            return
        cols = []
        for r in rows:
            for k in r:
                if k not in cols:
                    cols.append(k)
        with open(os.path.join(out, name), "w", newline="") as fh:
            wr = csv.DictWriter(fh, fieldnames=cols)
            wr.writeheader()
            for r in rows:
                wr.writerow({k: (json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v) for k, v in r.items()})

    lots = []
    for l in d["lots"]:
        x = {k: v for k, v in l.items() if k not in ("windows", "emergency")}
        for wn, wv in l["windows"].items():
            x[f"window_{wn}"] = wv
        x["emergency"] = l["emergency"]
        lots.append(x)
    write_csv("lots.csv", lots)
    write_csv("gdx-virtual.csv", d["gdxVirtual"])
    write_csv("windows.csv", d["windows"])
    for wn, m in d["matching"].items():
        write_csv(f"matching-{wn}.csv", m["funded"] + [{"baseLot": None, "book": x["book"], "rowLot": x["rowLot"], "rowNet": x["net"], "cls": x["cls"]} for x in m["rowOnly"]])
        write_csv(f"matching-{wn}-virtual-gdx.csv", m["virtual"])
    with open(os.path.join(out, "episodes.json"), "w") as fh:
        json.dump(d["episodes"], fh, indent=1)

    ev = []
    for t in d["emergency"]["trades"]:
        if t.get("trigger"):
            ev.append({"t": t["trigger"]["fillT"], "type": "emergency exit", "trade": t["trade"], **t["trigger"]})
        for c in t.get("competing", []):
            ev.append({"date": c["session"], "type": "competing triggers", "trade": t["trade"], **c})
    for e in d["restriction"]["episodes"]:
        ev.append({**e["armed"]})
        for nl in e["newLows"]:
            ev.append({"date": nl[0], "utc": nl[1], "type": "new low", "previous": nl[2], "low": nl[3]})
        for c in e["closes"]:
            date, close, low, S, stable, rec, rel, comp = c
            ev.append({"date": date, "type": "close", "close": close, "low": low, "S": S, "R": close / low - 1,
                       "stable": None if stable < 0 else bool(stable), "recovered": None if rec < 0 else bool(rec), "release": bool(rel), "complete": bool(comp)})
        for r in e["refusals"]:
            ev.append({**r})
        if e.get("released"):
            ev.append({**e["released"]})
        if e.get("openAtEnd"):
            ev.append({**e["openAtEnd"]})
    for g in d["restriction"]["gateRefusals"]:
        ev.append({"type": "arming refused (decline gate)", **g})
    for g in d["restriction"]["gate"]["events"]:
        ev.append({"source": "decline gate", **g})
    ev.sort(key=lambda e: (e.get("date") or "", e.get("t") or 0))
    with open(os.path.join(out, "events.jsonl"), "w") as fh:
        for e in ev:
            fh.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(json.dumps({"id": rid, "detailSha256": h, "lots": len(lots), "gdxVirtual": len(d["gdxVirtual"]), "events": len(ev), "out": os.path.abspath(out)}))


if __name__ == "__main__":
    main()
