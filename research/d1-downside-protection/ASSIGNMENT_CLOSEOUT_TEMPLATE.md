# Assignment / run close-out template — D1 downside protection program

Every later assignment and every official run of this program ends with these steps (Assignment 2 brief §9; campaign
`PROTOCOL.md` §15). Copy this list into the assignment's checkpoint and report and tick each item there. (The optimization
standard's own `docs/research/STUDY_PROTOCOL_TEMPLATE.md` is hash-pinned by the preflight and is not edited for this; a
change there needs the user's agreement as a standard change.)

1. **Per completed official job or stage:** `python3 -I tools/d1dp-campaign/stage-bundle.py <job>` — a compact run-specific
   bundle `research/d1-downside-protection-campaign/cache/bundles/<job>.zip` (git-ignored) with SUMMARY.md, the job's small
   records, a log excerpt, SHA256SUMS.txt and OMITTED.md; the manifest line in `results/bundles/BUNDLES.jsonl` is committed.
   Chains run it automatically after each job.
2. **Records:** seals verified (`main.ts verify`), checkpoint `RESEARCH_RECOVERY.md` updated (top screen COMPLETE /
   INCOMPLETE, hashes recomputed), report written (written analysis and Markdown tables only, no visuals).
3. **Git:** stage only task files (never `research/msft-d1-growth/`, `research/qqq-multi-hour-feasibility/` or other
   unrelated work), commit, `git push origin research/d1-downside-protection` (outside the sandbox), then
   `git ls-remote origin research/d1-downside-protection` = `git rev-parse HEAD`. No merge into `main`, no force-push, no
   deployment.
4. **Assignment ZIP:** `tools/d1-downside-protection/build-handoff.sh <NN> $(git rev-parse HEAD)` → `~/Downloads/
   d1-downside-protection-assignment-<NN>-handoff-<date>.zip` (report, decision register, protocol/specifications, execution
   plan, checkpoint, acceptance/parity/test/pilot summaries, tables, machine-readable JSON/CSV, per-job bundles, file and
   sha256 manifests, verified commands; large artifacts by path, bytes, sha256 and retrieval commands; never raw price files,
   databases, binaries, caches, credentials, tokens or unapproved later-window outputs). The script verifies `zip -T`,
   `unzip -t`, every checksum after extraction and a secrets / personal-data scan. Never committed.
5. **Report the ZIP:** its exact path, size in bytes and sha256 in the final report and the final message.
