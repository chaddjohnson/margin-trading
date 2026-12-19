# MSD1 A05A — decision request: real engineering acceptance (itemized limits)

**Asked of the owner (brief 2026-12-19 §1, §7).** Approve, amend or decline the bounded, acceptance-only real run
below. Until you approve, the allowance stays **0 requested evaluations, 0 GPU-job seconds, no market-data reads**.
Engineering continues either way. Machine-readable request: `ACCEPTANCE_REQUEST.json` (sha256 `73c686f398d9fac0…`).

**Why this is the minimum.** The parity branch, computed from the actual diff against `b05367f0`, is **neither §2
nor §2a**: 55 changed files, none in the evaluation manifest, the enforcement group or the job module.
`verify-acceptance.sh` reports VERIFIED against the out-of-band pin `76ff80fd…`, and the policy gate passes 11/11.
A05A only uses accepted capabilities (≤ 5 books, emergency fixed/search, hold-cap search, cooldown OFF). So no GPU
parity campaign is needed. What remains is to prove **A05A's own code on real data**. The package does that in
miniature: the official path, CPU-reference parity, and G1–G8.

| Item | What | GPU requested | CPU reference | GPU jobs |
|---|---|---:|---:|---:|
| EA-0 | preflight; `verify-acceptance --rebuild` (gb14 `3bdfc8bd…`); verify 8 door-pin files; host admission | 0 | 0 | 0 |
| EA-1 | official MINI searches on D19: SD05-38 seeded / unseeded / plain, SD05-01 unseeded (416 + gate 29 each) | 1,780 | 0 | 4 |
| EA-2 | CPU-reference mini-optimization of the same 4 jobs, bit-for-bit comparison | 0 | 1,664 | 0 |
| EA-3 | G8 repeat + G7 faults on the official backend: graceful stop, D1 unit SIGKILL, own GPU-server SIGKILL (each attempt charged in full) | 3,115 | 0 | 7 |
| EA-4 | MINI confirmation of SD05-38 at C19 (pooled 4 × 34, arm leaders ≤ 3 × 34, causal ≤ 6, gate 29) + CPU reference | 273 | 244 | 1 |
| EA-5 | G4 single-book identity (SD05-38), G5 own door vs SD04's sealed row (SD05-01/-12/-24/-32/-38), G2 prefix invariance D19 vs D21 | 0 | 31 | 0 |
| | **Planned** | **5,168** | **1,939** | **12** |

**Proposed maxima (integers; both bind; one neutral retry included):** requested evaluations **7,968** (GPU 5,613 +
CPU 2,355); GPU jobs **13**; GPU-job seconds **1,170**, with a hard stop for any job at 120 s; CPU wall **90 min**;
total wall **4 h**; storage **3 GiB**; market data **8 verified SD03 prefix files**: D19 for DE, GDX, IBB, XME, SLV,
KBE and XLB, plus D21 for DE. Nothing from D23, D24, FULL, 2025 onward or validation is read. This is 0.016 % of the
50,000,000 requested-evaluation ceiling and 0.81 % of the 144,000 GPU-job-second ceiling, counted cumulatively.

**Stop conditions (no automatic retry):** any GPU ≠ CPU difference; any gate, attestation or STALE-record failure, or a
door-pin mismatch; any G2/G4/G5/G7/G8 mismatch; a projected spend above an item or package maximum (checked before
every job); any job reaching 120 s; a host-guard hold or critical verdict; admission below MemoryHigh + 8 GiB; disk
below 100 GiB; VRAM headroom below 3,072 MiB; any D1 swap; any read outside the data scope. **Retry:** at most one in
the whole package, and only for a classified neutral failure.

**Execution after approval only.** First I write a decision record quoting your approval, plus the dispatch-authority
file. Then a separate supervised acceptance-only campaign runs, ending at **Gate A05A-ENG**. It runs one GPU job at a
time, uses ≤ 8 host workers, and caps the slice at MemoryHigh 44 GiB / MemoryMax 48 GiB with no swap, at low priority.
**This also approves the first production use of the HG-2 host-guard tool snapshot** (`../hostguard/HG2_UPGRADE.md`;
258 campaign tests and the frozen H00–H10 regressions pass on disposable roots). The installed watchdog `6726b14b…`
stays unchanged. Nothing after Gate A05A-ENG is queued.

**P-E1 vs P4/G7.** G7 and G8, together with G2, G4 and G5, are engineering acceptance. They run here in miniature.
Pilot v2 therefore drops P3, P4, P6 and P7 and keeps only timing (P1, P2, P5, PA). G1 on D23/D24 comes with the first
pilot job per door. The pilot stays deferred (G3b).

**Context, not part of this approval.** The historical full-campaign GPU estimate of 140,403.6 s fails the §7.3 rule
even with zero prior spend: 1.10 × 140,403.6 = 154,443.96 s, which is 10,443.96 s over 144,000. If this package used
its full 1,170 s, the shortfall would be 11,613.96 s. Approving this package does not approve or size the campaign.

**Reply with one of:** "Approve EA as itemized" · an amended item or limit · "Decline". If no reply has arrived when
the offline work is done, I deliver the verified handoff at Gate A05A-ENG-READY with these exact limits.
