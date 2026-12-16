# OPS01A — recovery and rollback

## 1. The production watchdog (user units)

`install-watchdog` adds a new read-only snapshot and rewrites only the tool's own two unit files
(`~/.config/systemd/user/mt-campaign-watchdog.{service,timer}`, both headed "Installed by tools/campaign/campaign.py
install-watchdog"). It then runs `systemctl --user daemon-reload` and `enable --now` on the timer. The previous snapshot
is never removed: snapshots are content-addressed under `~/.local/state/margin-trading/campaigns/.tools/<digest16>/`,
read-only, and verified before use.

| Release | Policy | Snapshot |
|---|---|---|
| OPS01 (previous) | 1.0.0 | `.tools/2ea226df9112d422` (tool digest `2ea226df9112d42256970f0713762b344ec64765ac5d044f3843a1eac329b20d`) |
| OPS01A (this assignment) | 2.0.0 | `.tools/efc24c8304ad1f1d` (tool digest `efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78`) |

**Roll back to OPS01.** Only when no campaign is active (`campaign.py status`); a running campaign keeps its own
pinned snapshot either way. Use the PATH that the units were installed with:

```bash
env PATH=/home/chad/.local/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 -I -B /home/chad/.local/state/margin-trading/campaigns/.tools/2ea226df9112d422/campaign.py install-watchdog
```

Then verify the rollback:

```bash
systemctl --user cat mt-campaign-watchdog.service | grep ExecStart
```

```bash
python3 tools/campaign/campaign.py watchdog-status
```

The `ExecStart` line must name `.tools/2ea226df9112d422`, and `watchdog-status` must show a last pass under 2 minutes
ago. The unit texts of both releases are byte-identical apart from the snapshot path:
`evidence/deploy/units-before/` and `evidence/deploy/units-after/`.

**Remove the watchdog entirely** (no campaign may be active): `python3 tools/campaign/campaign.py uninstall-watchdog`.
It disables the timer and deletes only the two files the tool wrote.

## 2. Repository

- **Task branch:** `engineering/campaign-operations-hardening` holds every commit of this assignment, including its
  evidence and the handoff ZIP. Nothing on it was force-pushed or rewritten.
- **`main`:** received one integration commit (reusable code, tests, policy and documentation only). To revert it, run
  `git revert <that commit>` on a branch and integrate that branch normally; never reset `main`. The commit id is in
  `VERIFY.md` §8.
- **`research/multi-security-d1-pool`:** received a merge of `main` plus a roadmap/recovery commit. Revert them the
  same way if needed. The merge touched no sealed file: `VERIFY.md` §9 has the seal check.

## 3. Campaigns started under 2.0.0

- A campaign pins its snapshot at `init`. Rolling back the watchdog does not change any campaign's supervisor.
- A 2.0.0 manifest (with `checkpoint.verify` and a progress contract) still validates under 1.0.0. 1.0.0 ignores the
  new fields and their guarantees.
- After a rollback, start new campaigns only with a deliberate decision recorded in the task's checkpoint: under 1.0.0
  the F1–F6 guarantees do not hold.

## 4. Recovering this assignment after an interruption

Read, in this order:
1. `WORK_RECOVERY.md`: the top screen and the stage table.
2. `brief/OPS01A_BRIEF.md`.
3. `TRACEABILITY.md`.

Then run `python3 tools/campaign/campaign.py status`. This assignment never ran a production campaign. Its acceptance
runs use disposable roots under `~/.cache/mt-campaign-acceptance/` and units prefixed `mtcacc`. The harness stops its
own slices at the end of a run, so never run two harness runs at once.
