# SD04 sealed replay records survey (agent survey, 2026-12-18)

Provenance: a read-only subagent survey made during A05A preparation (this session). It is a pointer map, not a
sealed record. The A05A preparation reconstructs every figure independently from the sealed records
(`../risk/`), and that reconstruction, not this survey, is the evidence.

This adds to the report I already delivered; that report's findings are unchanged. The memory spike at about 17:38 and 17:42 UTC was caused by my scans. Nothing I started is still running (`pgrep` finds no Python scan), and I ran no further scans after your message.

**What caused the spike:**
- **Whole-file parsing.** Both reconstruction passes loaded each replay file completely, decompressed and parsed in one go. The C19 files are up to about 60 MB of JSON each, which becomes several times that as Python objects.
- **Path cache.** Each pass kept all 612 legacy chain-subject paths in memory as Python dicts for the whole run. Those paths have up to 110,680 points per subject.
- **Combined effect.** Together these probably took several GB per process, and two such passes ran back to back. The 48-second regex count scan also decompressed each file whole, but held only one at a time.

I wrote nothing under `research/` or anywhere else, and ran no replays or engine processes.

**If you want the numbers re-checked under the new limits** (`nice -n 10 ionice -c3`, under about 4 GiB RSS):
- Handle one chain at a time.
- Stream its three needed subjects with an incremental JSON parser (or `zcat` plus a key-anchored parser).
- Reduce each subject's path on the fly to what `continuousBankedDd` needs. That is the running max of `h`, the max drawdown given an incoming offset, `end.liq`, and the gap `g` from `max(h − liq)`.
- Because the drawdown depends on the incoming `h` and offset, either process the three folds in order for each chain, or keep per-subject reduced summaries.
- Don't cache raw paths.

**I found no file of SD04's own that maps a subset to its door.** Two ways to get it:
- Stream-scan the small C23 directory (48 MB gzip, 693 MB of JSON, files up to about 11 MB) and record only each subject's `subset` field. That is the method I used.
- Or ask the coordinator for the door assignment.

Without such a run, the figures stand as delivered: 204 of 204 chains matched the sealed value to the cent; 26 chains are at or below $25k through C19 and 2 through C21; for DE+XBI the C19 gap is −$22,386.83; and the illustrative variant that includes the gap changes 113 of 204 chains.