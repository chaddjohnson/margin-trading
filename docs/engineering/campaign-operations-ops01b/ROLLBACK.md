# OPS01B — recovery and rollback

## 1. The production watchdog (user units)

`install-watchdog` adds a new read-only snapshot and rewrites only the tool's own two unit files
(`~/.config/systemd/user/mt-campaign-watchdog.{service,timer}`), then `daemon-reload` and `enable --now` on the timer.
Snapshots are content-addressed under `~/.local/state/margin-trading/campaigns/.tools/<digest16>/`, read-only and
verified before use; none is ever removed.

| Release | Policy | Snapshot |
|---|---|---|
| OPS01 | 1.0.0 | `.tools/2ea226df9112d422` |
| OPS01A (previous) | 2.0.0 | `.tools/efc24c8304ad1f1d` (tool digest `efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78`) |
| OPS01B (this assignment) | 2.1.0 | `.tools/e566dae3817bd59c` (tool digest `e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`); deployment record `VERIFY.md` §10 (task branch) |

**Roll back to OPS01A.** Only when no campaign is active (`campaign.py status`); a campaign keeps its own pinned
snapshot either way. Use the PATH the units were installed with:

```bash
env PATH=/home/chad/.local/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 -I -B /home/chad/.local/state/margin-trading/campaigns/.tools/efc24c8304ad1f1d/campaign.py install-watchdog
```

Verify: `systemctl --user cat mt-campaign-watchdog.service | grep ExecStart` names `.tools/efc24c8304ad1f1d`, and
`python3 tools/campaign/campaign.py watchdog-status` shows a last pass under 2 minutes ago. The unit texts of both
releases differ only in the snapshot path (`evidence/deploy/units-before/`, `units-after/`).

## 2. Repository

- **Task branch** `engineering/campaign-operations-ops01b`: every commit of this assignment, its evidence and the
  handoff ZIP. Nothing force-pushed or rewritten.
- **`main`**: one integration commit (reusable code, tests, policy, documentation and compact provenance). Revert it
  with `git revert <commit>` on a branch, integrated normally; never reset `main`. The commit id is in `VERIFY.md` §8
  (task branch).
- **`research/multi-security-d1-pool`**: a merge of `main` plus a roadmap/recovery commit; revert the same way.

## 3. Campaigns and ledgers across the versions

- A 2.1.0 campaign (identity `ledgerWitness: 1`) requires its witness; the 2.0.0 code ignores the witness file.
  Measured over all 68 ledgers of the OPS01B acceptance run (`evidence/checks/ledger-rollback-probe.output.txt`):
  - a ledger **without** a `close` record (an active or failed campaign) replays under 2.0.0 with the same verdict as
    under 2.1.0 (18 ok, 4 incident, 1 deliberately corrupt);
  - a ledger **with** the gate's `close` record (45: every campaign that reached its gate) is reported `corrupt`
    (`unknown record kind 'close'`) by the 2.0.0 reader — fail closed, never misread. It affects only what a 2.0.0
    `status`/`budget check` displays for a finished campaign: the 2.0.0 watchdog acts only on active campaigns, whose
    ledgers carry no `close` record. Read a finished 2.1.0 campaign with its own pinned snapshot
    (`<root>/.tools/<digest16>/campaign.py`, digest in its `identity.json`).
  - The 2.1.0 guarantees (§15.7) do not hold for anything run under 2.0.0.
- A 2.0.0 campaign's ledger is a legacy ledger under 2.1.0: never witnessed, never migrated; meaning checks apply when
  2.1.0 code reads it.
- Manifests (`evidence/checks/compat-probe.output.txt`): the 2.0.0 snapshot accepts 98 of the 99 manifests of the
  OPS01B acceptance run and a manifest that sets `monitor.launchGraceSeconds`/`launchQueryFailSeconds` (it ignores
  them); its one refusal, `s11-too-big`, is refused by 2.1.0 too. 2.1.0 additionally refuses `s28a-bad-peak` (a negative
  `diskPeakGiB`, B5), which 2.0.0 accepts. In the other direction, 2.1.0 accepts all 28 manifests of OPS01A's official
  run. After a rollback, a manifest's invalid disk peak is again not caught at `init`: check inputs by hand.

## 4. Recovering this assignment after an interruption

Read `WORK_RECOVERY.md` (top screen), then `PLAN.md`, `ACCEPTANCE_MATRIX.md`, `AMENDMENTS.md` and `VERIFY.md`. Check
`systemctl --user list-units 'mtcacc*'` (the acceptance prefix; nothing may be left) and `campaign.py status`.
