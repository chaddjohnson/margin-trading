# Assignment 4 reports (index)

Main report: `research/d1-downside-protection/ASSIGNMENT_04_REPORT.md`. Execution / reporting design:
`../../FINAL_EVALUATION_EXECUTION.md`. Amendments AM2, AM3: `../../AMENDMENTS.md`.

| Report | Content | Machine-readable source |
|---|---|---|
| `validation.md` | the formal validation (once): V1–V3 counts, by track, named subjects with neighbourhood statistics, every member | `results/validation/validation.json` (sealed) |
| `final-evaluation.md` | four-window results (development, validation, post-validation, all history) for the named subjects, distributions by track, every member | `results/final/subjects.csv`, `windows.csv`, `per-year.csv`, `ledgers.csv.gz` |
| `ablations.md` | the 840 report-only ablations: summary by kind, every ablation of the named members | `results/final/ablation-joins.csv` / `.json` |
| `episode-lot45.md` | the November 2026 GDX lot-45 forensic comparison: reference verification, named subjects, counts, mechanism-attributable mitigations, every member | `results/final/episode-lot45.csv` / `.json` |
| `reconciliation.md` | continuous CPU runs vs the sealed GPU validation: 418/418 exact | `results/final/reconciliation.json` |
| `STRATEGY_LAB.md` | Strategy Lab feasibility, the research-only exports, safe scratch-instance commands | — |

Generation: `tools/d1dp-campaign/final/assemble.ts tables|episode`, `tools/d1dp-campaign/final/report.py`
(commands in `../../RUN_COMMANDS.md`, Assignment 4 section).
