# NEXT — handoff for assignment 02 (and blockers for later stages)

Assignment 01 stops here. Nothing below is authorized or started; assignment 02 needs the user's separate authorization.

## 1. Inputs for assignment 02 (training-only opportunity and contention analysis)

| Input | Where | Notes |
|---|---|---|
| Frozen candidates (per symbol: primary + ≤ 2 alternates, or a diagnostic) | `frozen_candidates.json` (sealed; sha256 in `CHECKSUMS.sha256`) | full parameter JSON (`cfg`), canonical id (`riskId2`; identify a phenotype by (symbol, id)), training evidence, selection reason, chronological label |
| Training trade ledgers | `trades/<SYM>-<role>.csv`, `trades/ALL_TRADES.csv` | entry/exit UTC + ET, raw and cost-adjusted prices, shares, notional, costs, interest, gross/net, MAE ($, %, time), peak-to-trough, open flag |
| Decision / event traces | `signals/<SYM>-<role>.csv`, `signals/ALL_EVENTS.csv` | event types below |
| Annual tables | `annual/<SYM>-<role>.csv` | zero-trade years included |
| Per-symbol metrics | `results/diagnostics/exports.json` | the three canonical downside metrics with instants, activity, time invested |
| Doors and data pins | `data/DOOR_PINS.json`, `STANDARD_ADOPTION.json dataPins` | D19–D24 byte prefixes per symbol; the 2026-10-23 prefix pins (bytes, sha256) |

**Event types** (`signals/`): `decision` — the entry opportunity the symbol's standalone D1 state machine generated (a
deep-dip trailing-buy trigger, `kind = deep`, or a post-exit continuation trigger, `kind = continuation`), with its time and
decision price; `entry_fill` — the actual entry (next-minute open / closing print / next session's open, engine rule);
`exit_fill` / `partial_exit_fill` — exits with the engine's reason; `open_at_window_end` — a lot still open at 2024-12-31
(marked, not closed). In a standalone run every decision is funded.

**Why this trace is the right input for a pool analysis.** In the accepted pooled engine every D1 book is a VIRTUAL book run
standalone on its own symbol (`src/vg-d1-growth-joint/books.ts`: "a funding refusal never feeds back into a book"); the pool
only decides which virtual trades are funded. So each symbol's standalone decisions and virtual holding intervals above are
exactly the opportunity stream a shared $100,000 pool would contend over (with the same fixed phenotypes), and the overlap
of symbol A's virtual intervals with symbol B's decisions measures the contention directly — no new engine is needed for
assignment 02's timing/overlap statistics.

**What the trace does not contain (instrumentation for assignment 02, if wanted).** The D1 book arms only while it is flat
(its own virtual trade closed), so it does not generate entries that would have arisen while its own lot was held, and it
does not expose the dip ARMING instant (close ≥ X below the L-session high) before the trailing-buy trigger. Recommended,
without changing semantics: an observe-only hook in a copy of the study's diagnostics tool that replays the frozen
`ShadowBook` (`src/multi-etf-allocator/shadow.ts`) and records, per session, (a) the arming condition (X below the reference
high) as a boolean interval, and (b) a second, stateless "would-arm" detector run beside the book that ignores the book's
position — both written as event intervals, never fed back. Its parity test: the book's own trades are unchanged
(byte-identical ledger) with the hook enabled.

## 1a. What assignment 01 found that the next stages must carry

- **All seven symbols have a qualified primary and two distinct alternates** (`frozen_candidates.json`;
  `standalone_summary.csv`).
  - Primary phenotypes: COPX `rc1-8edb911cee427540` (D.D0), ITB `rc2-33ee42500f44d770` (D.B1), DE `rc1-4a985757632f1489`
    (D.A1), DIS `rc2-165a9b9c30304401` (D.D0), IYT `rc1-0f5065b22a890100` (D.B0), VGT `rc2-0816a8235281780d` (D.C0),
    GDX `rc2-05ce8774e617d115` (D.B1).
  - Identify each phenotype by (symbol, id). Use the frozen `cfg` JSON, never a re-derived one.
- **No symbol's procedure is chronologically supported** (REPORT §8). Every candidate's `deploymentLabel` is "research
  baseline without chronological support". Later pool stages should run their own chronological check and must not
  assume the standalone ranking carries forward.
- **Occupancy matters for contention.** Profitable D1 lots run until the trailing stop; the maximum hold only exits a lot
  below break-even. Virtual holds therefore reach 447 days (ITB), 329 (DE) and 323 (VGT, cell C0 without a maximum hold).
  Invested shares of sessions range from 14 % (DIS) to 47 % (ITB) (REPORT §6). Long overlapping holds will dominate
  first-eligible contention in a one-slot pool.
- **Concentration.** 2020 makes 46–59 % of the net of GDX, IYT, DE and VGT. One DE lot is 66 % of DE's net. Report
  contribution in absolute dollars beside shares (brief §7).
- **Execution cost.** COPX (30 % minute coverage) and IYT are thin. The stresses (REPORT §7) show primaries keep
  90–98 % of their net at 20 bps per side, but DE A1 does not ($227k → $73k). Prefer primaries.

## 2. Blocker for assignment 03 (the 120-subset pool screen) — must be resolved before it starts

**The accepted GPU pool engine has exactly TWO symbol slots** (`src/vg-d1-growth-joint/context.ts`: `symbols = ['GDX',
'VGT']`; the CUDA port mirrors it). Assignment 01 used one slot per symbol. Pairs (21 of the 120 subsets) can run on the
accepted evaluator unchanged (one symbol per slot; both D1 books on, Growth off). **Subsets of 3–7 symbols (99 of 120)
cannot.** The repository's N-symbol D1 allocators (`src/multi-etf-allocator/`, `src/d1-robust/`, `src/joint-16-etf-d1/`) are
frozen, pre-standard CPU engines on the original D1 (no RC 1 / RC 2 controls, other conventions); under standard §9 a
decision-bearing pool screen is an official evaluation and must run on the attested GPU evaluator.
Options for the user (none taken here): (a) extend Priority 3's pool to N symbol slots in TypeScript with its CUDA
counterpart and a new GPU acceptance (standard §9.6–§9.9; docs/gpu/PARITY_CHECKLIST.md) — engineering that needs approval;
(b) restrict the screen to pairs; (c) an explicitly approved, labelled non-official CPU screen (a departure, §9.8).

## 3. Other open items

- **Validation end:** the brief's 2026-10-23 versus R1's 2026-10-30 (PROTOCOL.md AD7). Confirm before any validation
  assignment; this study's adoption manifest pins 2026-10-23.
- **Data:** COPX is thin (median ≈ 30 % of regular minutes traded in 2016–2024, median ≈ $2.7 M daily dollar volume); the
  5 bps modelled cost may understate its real execution cost for a $100,000 order. DE and COPX have hundreds of sessions
  without a closing-print bar (they close at the last regular trade — canonical, disclosed). GDX's closing-print proxy is
  5.2 % from the official close on 2020-03-18 (the program's known data-path finding).
- **Prior exposure:** the 2025-01-01 → 2026-10-23 interval is previously examined history (VGT/GDX results, the user's
  charts); it can only be a retrospective validation, never a pristine holdout.

## 4. Status and restart commands

Assignment 01 is **complete**: nothing is pending. To reproduce, see:
- `RUN_COMMANDS.md`. The official chain `MSD1_PARALLEL=2 /bin/bash research/multi-security-d1-pool/chains/chain.sh C19 C21
  C23 C24` is idempotent: sealed stages refuse to rerun, and an interrupted job resumes from its archive with `--resume`.
- `frozen_candidates_reproduce.json`, for the per-candidate CPU replay inputs and command.
- `RESEARCH_RECOVERY.md`, the final checkpoint.

The job archives needed for a mid-stage resume are local and git-ignored (`cache/jobs/<job>/archive.sqlite.zst`, listed in
`storage/JOB_ACTIONS.jsonl`).
