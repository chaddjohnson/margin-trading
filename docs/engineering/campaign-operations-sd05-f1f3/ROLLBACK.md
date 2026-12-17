# SD05 F1–F3 (campaign operations policy 2.1.1) — rollback

## 1. The production watchdog (user units)

`install-watchdog` adds a new read-only, content-addressed snapshot under
`~/.local/state/margin-trading/campaigns/.tools/<digest16>/` and rewrites only the tool's own two unit files
(`~/.config/systemd/user/mt-campaign-watchdog.{service,timer}`), then `daemon-reload` and `enable --now` on the timer.
No snapshot is ever removed; a campaign always keeps the snapshot it was started with.

| Release | Policy | Snapshot |
|---|---|---|
| OPS01 | 1.0.0 | `.tools/2ea226df9112d422` |
| OPS01A | 2.0.0 | `.tools/efc24c8304ad1f1d` |
| OPS01B (previous) | 2.1.0 | `.tools/e566dae3817bd59c` (tool digest `e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`) |
| SD05 F1–F3 (this change) | 2.1.1 | see the deployment record (study branch `research/multi-security-d1-pool`, `research/multi-security-d1-pool/security-discovery05/preliminary/deployment/`) |

**Roll back to 2.1.0.** Only when no campaign is active (`campaign.py status`). Use the PATH the units were installed
with:

```bash
env PATH=/home/chad/.local/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 -I -B /home/chad/.local/state/margin-trading/campaigns/.tools/e566dae3817bd59c/campaign.py install-watchdog
```

Verify: `systemctl --user cat mt-campaign-watchdog.service | grep ExecStart` names `.tools/e566dae3817bd59c`, exactly
one `mt-campaign-watchdog.timer` is enabled and active, and `python3 tools/campaign/campaign.py watchdog-status`
shows a last pass under 2 minutes ago. The unit texts of the two releases differ only in the snapshot path.

## 2. What a rollback gives up

- 2.1.0 reads 2.1.1 campaigns: manifests, identities and ledgers are unchanged; the new status fields
  (`supervision`, `enumeration`) and `watchdog.json` `campaigns` are ignored. Measured in both directions by
  `preliminary/checks/compat_probe_sd05.py` (study branch): every raw manifest and ledger of the OPS01, OPS01A and
  OPS01B acceptance evidence gives the same verdict under both versions.
- Without 2.1.1 the three defects return: a watchdog that cannot check a campaign never escalates (F1), a failed unit
  listing reads as empty at reconciliation and at the gate (F2), and ambiguous usage telemetry can be charged as the
  last record or as missing (F3).
- A campaign started under 2.1.1 keeps running its own 2.1.1 snapshot after a rollback of the watchdog; only the
  watchdog's passes revert.

## 3. Repository

- `main`: one merge of `engineering/campaign-operations-sd05-f1f3` (code, tests, policy 2.1.1, this provenance). Revert
  it with `git revert -m 1 <merge>` on a branch, integrated normally; never reset `main`.
- `research/multi-security-d1-pool`: a merge of `main`; revert the same way.
