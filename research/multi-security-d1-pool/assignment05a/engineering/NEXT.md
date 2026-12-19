# MSD1-A05A — next decisions (Gate A05A-ENG-READY)

The engineering work is complete offline. **Nothing is authorized beyond it**: the allowance is still 0 requested
evaluations, 0 GPU-job seconds and no market-data reads. No pilot, campaign or later activity is queued or reserved.

## D1. Real engineering acceptance (EA): approve, amend or decline

The request is unchanged since it was sent on 2026-12-19 at 11:52:50Z: `acceptance/DECISION_REQUEST.md` (`8be50af2…`),
`acceptance/ACCEPTANCE_REQUEST.json` (`73c686f3…`).

**Exact proposed limits (integers; both bind; one neutral retry included):**
- requested evaluations **7,968** (GPU 5,613 + CPU 2,355)
- GPU jobs **13**
- GPU-job seconds **1,170**, with a hard stop for any job at **120 s**
- CPU wall **90 min**; total wall **4 h**; storage **3 GiB**
- market data: **8 verified SD03 prefix files** (D19 DE, GDX, IBB, XME, SLV, KBE, XLB; D21 DE)
- items EA-0…EA-5 as itemized in the request

The parity branch, recomputed from the final diff, is still **neither §2 nor §2a**: `parity/PARITY_BRANCH.v2.json`, 0
evaluation-manifest and 0 enforcement files among the changed files.

Approving EA also approves the first production use of the HG-2 campaign-tool snapshot (`hostguard/HG2_UPGRADE.md`),
in the acceptance-only manifest. If you approve, the work stops at **Gate A05A-ENG**.

Reply with one of: "Approve EA as itemized", an amended item or limit, or "Decline".

## D2. Engineering resolutions to confirm (or overrule) before EA or the pilot

`ENGINEERING_RESOLUTIONS.md`:
- **ER-4**: promotion slots (¼ by profit, the rest in Pareto order)
- **ER-5**: NSGA-II operators
- **ER-6**: refinement with no backfill
- **ER-9**: shortlist of 3 by profit + 7 by R
- **ER-16**: analytic one-book causal removal

None changes the frozen protocol's arms, budgets, objectives or qualification.

## D3. Measure B path retention in future runs (brief §5)

The measure is implemented and verified (`risk/MEASURE_B.md`), but A05A's slice records do not yet carry per-session
realized and liquidation paths, because the path is computed inside the accepted evaluation path and not returned.

- **(b) — recommended:** a report-only CPU diagnostic replay (purpose `diagnostic`) of each sealed composition
  primary's slices, after each cutoff is sealed, on the same pinned doors, for both bases. It needs its own small
  itemized limit when the campaign is approved.
- **(a):** return `portfolioPath` points from the evaluation path. This changes evaluation-manifest files, so it needs a
  §2 full parity cycle.

## D5. Campaign-tool fix for a pre-existing defect (optional; with the HG-2 release or later)

The SD05 F1 supervision-loss escalation can come one 60 s watchdog pass late. The cause is that `util.iso_of` rounds
the failure onset up past its true time (rate ≈ 3e-4 of failure streaks; `evidence/f1-onset-rounding/`). The proposed
fix is to measure the elapsed time from the stored onset, with a 1 ms tolerance. It needs a tested tool release and
your approval before installation. It is not applied: neither the installed `6726b14b` nor the HG-2 tree contains it.

## D4. Later, not now: the pilot (G3b)

The pilot spec is `pilot/PILOT_SPEC.v2.json`, inert. If EA passes, the pilot is timing-only (P0, P1, P2, P5, PA):
normal 1,287,099 requested / 2,101 GPU-job s; worst case 2,814,367 / 7,800.

The modelled conservative full-campaign forecast fails §7.3 even at zero prior spend (−10,443.96 s). The pilot measures
the real rates. A measured forecast that fails stops at the sizing gate for your decision, and nothing is shrunk to fit.

The integrated study report generator (`MATRIX.md` §4, reporting) is to be built before the campaign's analysis.
