# OPS01 — next steps: Gate OPS01 (owner review)

OPS01 stops here. Nothing further has been started: no SD05 shortlist, A05 search, optimization, GPU acceptance
phase, data acquisition or deployment.

## 1. Decisions for the owner at Gate OPS01

| # | Decision | Recommendation |
|---|---|---|
| O1 | Accept OPS01: the campaign operations policy 1.0.0 (`docs/research/CAMPAIGN_OPERATIONS.md`) and the tool (`tools/campaign/`), merged into `main` | Accept. Acceptance: 17/17 real-unit scenarios, 92/92 checks (`VERIFY.md`). |
| O2 | Off-host (phone) notifications: optional, needs an owner configuration (§2) | Configure an access-controlled ntfy topic, or a self-hosted ntfy, if alerts away from Apollo are wanted. Local detection and recovery already work without it. |
| O3 | A real reboot test: optional. Only a simulated host restart was exercised, because the brief did not authorize a reboot | At a convenient time, run the 5-minute disposable check in §3. It is not required for SD05. |
| O4 | Authorize **SD05** under its own brief (§4) | Next step; it runs as the first production campaign. |

## 2. Optional phone notifications (owner configuration; not done, not verified)

Delivery to a phone has **not** been configured or verified. Only the local log and a local test sink were exercised
(acceptance s15). To enable it:

1. Choose a sink:
   - a self-hosted ntfy server; or
   - ntfy.sh with an account, an access token and a reserved topic.

   Do not use a public unauthenticated topic carrying project details. A paid service or a new external account is the
   owner's decision.
2. Put the token in its own file:

   ```bash
   install -m 600 /dev/null ~/.config/margin-trading/ntfy-token
   ```

   Then paste the token into that file.
3. Write `~/.config/margin-trading/campaign-notify.json` with mode `0600`. The tool ignores a world-readable config.

   ```json
   {"sinks": [{"name": "phone", "type": "ntfy", "url": "https://<ntfy-host>/<private-topic>",
               "tokenFile": "~/.config/margin-trading/ntfy-token", "enabled": true}]}
   ```

4. Test it:

   ```bash
   python3 tools/campaign/campaign.py notify-test --message "OPS01 phone test"
   ```

   Then confirm the message arrives on the phone. The local log records the delivery attempt and its HTTP status.

Messages carry the campaign ID, stage, state and a short reason. They never carry paths to credentials, secrets or
market data.

## 3. Optional real-reboot check (owner-authorized only)

Transient timers do not survive a reboot, so this check uses the **installed** watchdog and the default campaign root
with a disposable fixture campaign: synthetic work, no data, no GPU.

1. Write `~/.cache/mt-reboot-check/reboot-check.json`. Replace `<repo>` with the checkout path; `mkdir -p` the
   directory first.

   ```json
   {"schema": "mt-campaign/1", "campaign": "reboot-check", "workdir": "/home/chad/.cache/mt-reboot-check",
    "stages": [{"id": "work", "resume": "continue",
                "command": ["/usr/bin/python3", "-I", "-B", "<repo>/tools/campaign/fixtures/worker.py",
                            "--jobs", "900", "--job-seconds", "1", "--output", "out/r.json"],
                "resources": {"memoryHigh": "256M", "memoryMax": "512M"}, "timeouts": {"stallSeconds": 300}},
               {"id": "gate", "kind": "gate", "gate": "Gate REBOOT-CHECK"}]}
   ```

2. Start it:

   ```bash
   python3 tools/campaign/campaign.py init ~/.cache/mt-reboot-check/reboot-check.json
   ```

   ```bash
   python3 tools/campaign/campaign.py start reboot-check
   ```

   Then confirm `status reboot-check` shows it running.
3. Reboot Apollo. No login is needed afterwards (linger).
4. About 2 minutes after boot, check:

   ```bash
   python3 tools/campaign/campaign.py events reboot-check -n 20
   ```

   It should show `host-restart-detected` and a second attempt resumed from the checkpoint. The campaign then
   completes at `Gate REBOOT-CHECK`.
5. Afterwards, remove `~/.local/state/margin-trading/campaigns/reboot-check` and `~/.cache/mt-reboot-check` by literal
   path.

## 4. Recommended next step: SD05 (not started)

SD05, as recorded at Gate D3 (`docs/research/ROADMAP.md`, rows OPS01/MSD1; the research branch's
`research/multi-security-d1-pool/ROADMAP.md`), freezes a modified broad shortlist of 60 distinct compositions:
- SD04 shortlist B's 40;
- 20 across robust leaders, chronological near-misses, legacy/incomplete promising pools, rescue/control and weaker
  representative pools.

The exact 60 are SD05's work. A05A follows only under its own frozen protocol, sizing and acceptance:
- 720 search jobs, ≈ 37.3 M requested evaluations;
- hard ceilings 50 M evaluations / 40 GPU-job hours.

**Prerequisites for SD05:**
1. The research branch `research/multi-security-d1-pool` contains the merged `main` (done by OPS01, see `SUMMARY.md`),
   so `tools/campaign/` and the policy are available there.
2. The production watchdog is installed and passing:

   ```bash
   python3 tools/campaign/campaign.py watchdog-status
   ```

3. SD05's brief, then its manifest, covering every authorized stage up to its gate (`Gate SD05`), with per-stage
   resources and its hard caps, recorded in the study's checkpoint before `start`.
