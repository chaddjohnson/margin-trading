#!/usr/bin/env python3
"""D1GEP stage handoff ZIP (brief section 11): a self-contained archive of the given repository paths (files or
directories, relative to the worktree root) under a top-level folder, with MANIFEST.sha256 (sha256 and bytes of every
file) and MANIFEST.json, integrity-tested after writing (zipfile.testzip and a re-hash of every member against the
manifest). Run with python3 -I from the worktree root:
  python3 -I tools/d1-gdx-emergency-protection/bundle.py <zip path> <top folder> <source commit> <path>...
Refuses existing output files (never overwrites) and anything under data/ or node_modules/."""
import hashlib
import json
import os
import sys
import zipfile
from datetime import datetime, timezone


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    out, top, commit, *paths = sys.argv[1:]
    if os.path.exists(out):
        sys.exit(f"{out} exists; a handoff archive is never overwritten")
    files = []
    for p in paths:
        if p.startswith(("data/", "node_modules", "/")) or ".." in p.split("/"):
            sys.exit(f"refused path {p}")
        if os.path.isdir(p):
            for root, _, names in os.walk(p):
                for n in sorted(names):
                    files.append(os.path.join(root, n))
        elif os.path.isfile(p):
            files.append(p)
        else:
            sys.exit(f"missing {p}")
    files = sorted(set(files))
    entries = [{"path": f, "bytes": os.path.getsize(f), "sha256": sha256_file(f)} for f in files]
    manifest_txt = "".join(f"{e['sha256']}  {e['bytes']:>12}  {e['path']}\n" for e in entries)
    meta = {
        "kind": "d1gep handoff archive",
        "created": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "sourceCommit": commit,
        "branch": "research/d1-gdx-emergency-protection",
        "files": len(entries),
        "bytes": sum(e["bytes"] for e in entries),
        "verify": "sha256sum -c is not directly applicable (bytes column); use: python3 -c \"import hashlib,sys;[print('OK' if hashlib.sha256(open(l.split()[2],'rb').read()).hexdigest()==l.split()[0] else 'BAD',l.split()[2]) for l in open('MANIFEST.sha256')]\" inside the extracted folder",
    }
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    tmp = out + ".partial"
    with zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for e in entries:
            z.write(e["path"], f"{top}/{e['path']}")
        z.writestr(f"{top}/MANIFEST.sha256", manifest_txt)
        z.writestr(f"{top}/MANIFEST.json", json.dumps({**meta, "entries": entries}, indent=1) + "\n")
    with zipfile.ZipFile(tmp) as z:
        bad = z.testzip()
        if bad:
            sys.exit(f"zip integrity failure at {bad}")
        for e in entries:
            if hashlib.sha256(z.read(f"{top}/{e['path']}")).hexdigest() != e["sha256"]:
                sys.exit(f"member hash mismatch {e['path']}")
    os.rename(tmp, out)
    print(json.dumps({"zip": os.path.abspath(out), "bytes": os.path.getsize(out), "sha256": sha256_file(out), "files": len(entries) + 2, "sourceCommit": commit}, indent=1))


if __name__ == "__main__":
    main()
