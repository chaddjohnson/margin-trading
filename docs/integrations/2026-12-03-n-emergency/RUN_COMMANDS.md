# RUN_COMMANDS — N/emergency (verified; from the repository root on `main`)

Every evaluating Node process runs as `node --no-maglev …`; the npm scripts already pass the flag. A CPU evaluation
needs an explicit non-official purpose. N/emergency figures are manual (non-official CPU) evaluations: research
window = formal historical research of the study (reproduced exactly); after 2026-10-30 = MANUAL POST-VALIDATION
EVALUATION.

## Command line (the same plan, door and period attribution as Strategy Lab)

```bash
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --list                                  # N/emergency is listed with its status
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window research
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window all
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window custom --from 2016-01-04 --to 2026-12-01 --execution continuous
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window custom --from 2026-11-02 --to 2026-12-01 --execution continuous
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window custom --from 2026-11-02 --to 2026-12-01   # isolated (cold start)
# the unchanged reference, side by side
GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/original" --window all
# add --out <dir> for summary.json (with `emergency`: the whole-run and reporting-window ledgers), periods.md (with the
# emergency tables), emergency.json, book-states.json and the post-validation ledger/funding
```

- `summary.json` → `emergency.ledger`:
  - `exits[]`: every emergency exit, with `scope` `funded` (a lot was sold) or `virtual` (an unfunded shadow trade);
  - `episodes[]`: every restriction, with its refusals, the session-close evaluations, the release and `eligibleFrom`,
    or `openAtEnd`;
  - `counts`.
- `emergency.reporting` holds the same ledger restricted to the reporting window.
- An official purpose is refused: `GPU_POLICY_PURPOSE=official-optimization` → the legacy-runner gate exits 3, and the
  overlay refuses with `OVERLAY_OFFICIAL_REFUSED`.

## Strategy Lab

- Portfolios → **N/emergency**. Or open
  `http://100.68.60.114:4317/#/portfolio/n-emergency` on the tailnet (`http://127.0.0.1:4317/#/portfolio/n-emergency`
  on Apollo; the token comes from `npm --prefix apps/strategy-lab run token -- --print`).
- Windows: Research (the default), All, or Custom with continuous or isolated execution.
- The header shows the **USER-SELECTED CAPITAL PROTECTION** badge and note.
- The **Emergency protection (D1·GDX)** panel shows:
  - the counts for the whole run and for the reporting window;
  - every exit, FUNDED · P-n or VIRTUAL ONLY;
  - every restriction: source, refused D1·GDX sessions, new lows, release close, eligible-from date, open at the end;
  - the semantics.
- The funded emergency exits are ordinary exit markers whose reason is `emergency stop` / `emergency stop gap`; MAE and
  principal loss are in the positions ledger and the period table.
- N/original is unchanged.

## Verification (this integration's evidence)

```bash
# the study's own seals and code digest
python3 -I - <<'PY'
import json, hashlib
for l in open('research/d1-gdx-emergency-protection/results/seals.jsonl'):
    x = json.loads(l); print(x['file'], hashlib.sha256(open(x['file'], 'rb').read()).hexdigest() == x['sha256'])
PY
# the reference reproduction of the sealed row details with the study's own runner (scratch worktree of d6d4a7cc, data
# mounted read-only), then their check against the sealed maps
tools/n-emergency/repro-study-rows.sh <scratch worktree of d6d4a7cc> <out dir>
node --no-maglev --experimental-transform-types tools/n-emergency/repro-verify.ts <out dir> research/d1-gdx-emergency-protection/results
# the production path vs the sealed details at 2024-12-31, 2026-10-30, 2026-12-01 (byte-identical), OFF parity
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/n-emergency/verify-replay.ts \
  docs/integrations/2026-12-03-n-emergency/evidence/reference-details docs/integrations/2026-12-03-n-emergency/evidence/replay-verification.json
# the E1 reconciliation (a separate record; the sealed validation record is never rewritten)
node --no-maglev --experimental-transform-types tools/n-emergency/e1-reconcile.ts docs/integrations/2026-12-03-n-emergency/evidence/E1_RECONCILIATION.json
# suites
systemd-run --user --unit=<name> --collect -p MemoryHigh=44G -p MemoryMax=48G -p MemorySwapMax=0 -E PATH="$PATH" -E HOME="$HOME" --working-directory="$PWD" /bin/bash -c 'npm test'
npx tsc --noEmit
npx eslint src/gdx-emergency-overlay tools/n-emergency tools/manual-eval/pooled.ts
npm --prefix apps/strategy-lab run portfolio-parity -- --out <file>            # ALL VERIFIED (7 candidates)
(cd apps/strategy-lab && npm run typecheck && npm run lint && npm run test && npx vite build --outDir <scratch>/dist --emptyOutDir && STRATEGY_LAB_STATIC_DIR=<scratch>/dist npx playwright test)
# GPU acceptance (unchanged; no pinned file changed)
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4 --binary research/gpu-phase9/build/gb9 --device
```

In the isolated integration worktree every data-reading command ran inside `tools/n-emergency/sandbox.sh`. That script
mounts the live checkout and the canonical data read-only; no copies and no symlinks are made. In the main checkout,
the canonical `data/` is already in place.
