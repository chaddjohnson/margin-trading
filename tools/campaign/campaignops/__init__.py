"""Campaign operations for long-running work on Apollo (OPS01).

A persistent supervisor runs a campaign's declared stages as systemd user units; an independent watchdog timer keeps the
supervisor alive. Policy: docs/research/CAMPAIGN_OPERATIONS.md. Reference: tools/campaign/README.md.
Python standard library only; nothing here evaluates a strategy or reads market data.
"""

SCHEMA = 'mt-campaign/1'
STATUS_SCHEMA = 'mt-campaign-status/1'
TOOL = 'mt-campaign'
