# MSD1-SD05 — final verification and delivery record (detached from the ZIP)

This record covers evidence produced **after** the immutable handoff ZIP was built: the gate, independent
post-gate checks, the attachment in the conversation and the campaign's own records. It is deliberately **not** inside
the ZIP, and the ZIP does not reference it, so no checksum is circular. It is committed with the ZIP in the delivery
commit on `research/multi-security-d1-pool`. That commit's hash and push verification are recorded in
`../../RESEARCH_RECOVERY.md`, never here.

## 1. Outcome

**Gate SD05 reached** 2026-12-17T01:24:50.098Z (campaign `msd1-sd05`, state `complete`: "stopped at Gate SD05 for
owner review (terminal success; nothing further is started)"). A05A was not begun.

| Commit | Hash | Role |
|---|---|---|
| Protocol freeze | `e9d821847` | `PROTOCOL.md` 1.0.0 and `RULES.json` frozen before any addition was computed |
| Pre-launch | `4040bdfc453c` | code, reports, rehearsal; the campaign's start commit |
| **Source (archive)** | **`abe4c5e04ba1bd50ba5220eb8fd35e59fb972257`** | written by the campaign's commit stage: results, `TABLES.md`, seals, checkpoint, both roadmaps; pushed by its push stage (`ls-remote` = local, 01:24:24Z, one try) |
| Delivery | recorded in the checkpoint | this record, the ZIP, the package and push evidence, the campaign record |

## 2. The handoff ZIP

| Item | Value |
|---|---|
| Name | `multi-security-d1-pool-sd05-handoff.zip` (this directory) |
| Bytes | 8,639,644 |
| SHA-256 | `c0f25469f3bf3d50788097c6fa91b4120875becb497595a90d31c12b45c4b80d` |
| Git blob id | `c031ecfc293cacbfddf4a7d60891585fb07ba6a3` |
| Entries | 4,659 (4,657 files, `MANIFEST.tsv` with path, bytes and sha256, `SHA256SUMS`) under one top directory `multi-security-d1-pool-sd05-handoff/` |
| Built from | the source commit, via `git cat-file`; the identity file names the commit, the campaign and the three content hashes |
| Contents | `research/multi-security-d1-pool/security-discovery05/` (brief, protocol, rules, decision log, standard adoption, the preliminary F1–F3 evidence, rehearsal, results, reports, tables, campaign manifest; not `bundle/`), `tools/multi-security-d1-pool/sd05/`, the study checkpoint and both roadmaps, `docs/engineering/campaign-operations-sd05-f1f3/` (the preliminary patch's documentation and rollback), and the nine pinned SD04 inputs with SD04 `CHECKSUMS.sha256` |

**Verification.**

- **Packaging stage:** verified on a fresh extraction (4,657 files). It then reran the selection and the risk analysis
  from a second extraction, and all four canonical files were byte-identical (`package.json`).
- **Gate:** re-verified every completed stage's outputs against its completion marker, all 15 deliverables (§4) and
  the ZIP.
- **Independently after the gate (2026-12-17 ~01:25Z, a new scratch extraction):**
  - CRC test OK; 4,659 entries under one top directory; no absolute, `..` or backslash path; no duplicate;
  - all 4,657 `MANIFEST.tsv` rows match bytes and sha256; no unlisted or missing file; all `SHA256SUMS` rows match;
  - no `data/` path;
  - the largest member is SD04's `analysis/rankings.json` (4.1 MB).
- **Offline reproduction, repeated by hand from that extraction:**

  ```bash
  python3 -I -B tools/multi-security-d1-pool/sd05/sd05_select.py --repo <extracted root> --out <out>
  ```

  ```bash
  python3 -I -B tools/multi-security-d1-pool/sd05/risk.py --repo <extracted root> --freeze <out> --out <out>
  ```

  Both exit 0. `SD05_FREEZE.json`, `registry.json`, `SD05_FREEZE.csv` and `continuous-risk-exposure.json` are
  byte-identical to the sealed results: freeze content `ea06a208…`, risk content `0fdc23cc…`. **The enclosed evidence
  suffices to reproduce the freeze offline.**

**Disclosed exclusions.**

- SD04's 988 C24 round records (about 73 MB, already compressed) are read only by the independent verifier's raw
  cross-check. They remain at the source commit, pinned by the enclosed SD04 `CHECKSUMS.sha256`.
- The campaign's state outside Git (collected in `campaign-record/` after the gate).
- Market data, which is neither used nor enclosed.
- No secrets, credentials or licensed data are enclosed.

## 3. Conversation delivery

- **Attachment.** The ZIP was attached in the Claude conversation with SendUserFile as
  `multi-security-d1-pool-sd05-handoff.zip` (file id `b16771f0-f417-4bed-ab12-927a7c13df9a`).
- **Hash after attachment.** The SHA-256 recomputed on disk afterwards equals the registered hash.
- **Recorded.** `campaign.py handoff mark-delivered msd1-sd05 --sha256 c0f25469…` at 2026-12-17T01:25:44.580Z; the
  handoff state is `attached` (`campaign-record/handoff-deliveries.jsonl`).
- **Limitation.** The bytes received by the client are not observable from this session beyond the tool's delivery
  confirmation.

## 4. Gate deliverables (verified by the gate)

| Deliverable | Bytes | SHA-256 (first 16) |
|---|---:|---|
| `SUMMARY.md` | 8,594 | `b5cee6e93643c789` |
| `REPORT.md` | 18,035 | `a55a625442b6b0cd` |
| `VERIFY.md` | 9,204 | `a79575cd3103934b` |
| `NEXT.md` | 5,687 | `52c55e232776c7aa` |
| `TABLES.md` | 57,093 | `28aeeb924b66ed7a` |
| `CHECKSUMS.sha256` (4,625 rows; rechecked after the gate) | 600,530 | `29ec7fb3f4949a43` |
| `results/SD05_FREEZE.json` | 352,045 | `cba0f002f7ce7014` |
| `results/registry.json` | 985,179 | `ca60c68dad08b1ef` |
| `results/SD05_FREEZE.csv` | 18,854 | `9cf2ab0672f46c18` |
| `results/continuous-risk-exposure.json` | 587,148 | `04a2f18ad3c44045` |
| `results/verification.json` (59 of 59) | 10,227 | `60e7c60b03002aa5` |
| `results/determinism.json` (identical) | 2,024 | `fb3785d8bb9df38a` |
| `bundle/source-commit.json` | 144 | `ac1500fc27aeaaee` |
| `bundle/push-evidence.json` | 521 | `9a611bfb6b15339e` |
| `bundle/package.json` | 1,791 | `636f0ab7bb650a54` |

The sha256 sidecars of the four canonical files and of `storage.json` verify after the gate. The sealed records
(`PROTOCOL.md`, `RULES.json`, results) are read-only (0444).

## 5. Campaign health (`campaign-record/`, 72 files with `INDEX.tsv`)

| Stage | Attempts | Class | Exit | Runtime | Peak memory |
|---|---:|---|---:|---:|---:|
| preflight (+ boundary precondition) | 1 | success | 0 | 5.1 s | 87 MiB |
| select | 1 | success | 0 | 5.0 s | 167 MiB |
| risk | 1 | success | 0 | 5.0 s | 144 MiB |
| verify | 1 | success | 0 | 10.1 s | 288 MiB |
| report | 1 | success | 0 | 5.0 s | 69 MiB |
| seal | 1 | success | 0 | 5.1 s | 59 MiB |
| storage | 1 | success | 0 | 5.0 s | 59 MiB |
| commit | 1 | success | 0 | 5.1 s | 74 MiB |
| push | 1 | success | 0 | 10.1 s | 72 MiB |
| package | 1 | success | 0 | 10.1 s | 239 MiB |
| gate | — | reached | — | — | — |

Runtimes are measured to the supervisor's 5-second poll; peak memory is the unit's systemd peak.

- **Run.** Started 01:22:53Z and reached the gate 01:24:50Z (about 2 minutes). Supervisor `mtcsd-msd1-sd05-supervisor`
  (one launch, clean exit), tool snapshot `ad6d5ffc513907ab`, manifest as stored `df950d9869a1885b…` (file
  `../campaign/msd1-sd05.manifest.json` `ecab92a0b94bee94…`). The installed 60 s watchdog was passing throughout.
- **Retries and failures.** No retry, no failure, no quarantine, no memory step.
- **Budget.** The ledger closed at caps 0 / 0: nothing spent, reserved or open; no incident, warning or acknowledged
  incident (`budget-closed`).
- **Notifications (local only; no off-host sink configured, as authorized).** "campaign started" and
  "complete — Gate SD05" were each queued and closed (`notifications.jsonl`).
- **Units.** No `mtcsd-*` unit is left active.
- **Events.** One init, start, supervisor launch/start/exit, 10 attempt start/end pairs, 10 stage completions, gate
  reached, handoff ready and handoff attached; nothing else.
- **Collection.** `campaign-record/` was copied read-only from `~/.local/state/margin-trading/campaigns/msd1-sd05/`
  by `collect_campaign_record.py` (this directory) after `mark-delivered`.

## 6. Status of every item

| Status | Items |
|---|---|
| **Verified** | Preliminary F1–F3 and review fixes (`../preliminary/RESULTS.md`: unit 169/169, acceptance 31/31 with 200 checks, compatibility 0 differences, `main` `aad74708`, watchdog `ad6d5ffc…` deployed with rollback); reconciliation; the 60-composition freeze, registry and continuous risk (independent verifier 59/59, five-order determinism, offline reproduction twice); seals and checksums; the data boundary; zero evaluation and GPU accounting; the push (`ls-remote`); the ZIP's integrity; conversation attachment and `mark-delivered`; the rehearsal R1–R5 on the final code |
| **Simulated** | Host-restart recovery (no reboot authorized) |
| **Untested** | Any A05A runner, pilot or sizing (none exists or was built); off-host notification delivery |
| **Unavailable** | Flat-start continuous banked DD; continuous banked DD through C19 and C21; C24 metrics of the 5 C24 abstentions among the 60 |
| **Pending owner decision** | Gate SD05: acceptance of the freeze; the RF1 campaign-tool follow-up; an A05A brief (proposal in `../NEXT.md`); continuous risk's role in A05A |

## 7. Branches

- `research/multi-security-d1-pool`: SD05 study, evidence, ZIP and this record. Never merged into `main` by this
  assignment.
- `engineering/campaign-operations-sd05-f1f3` (`11bfd5f3`, pushed): the preliminary F1–F3 patch.
- `main` (`aad74708`): its focused integration (policy 2.1.1 and `tools/campaign`). No SD05 evidence is on `main`.
