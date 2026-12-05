// S1: the D24 development reproduction of N/original (policy OFF) through the study's runner AND RC 2's own path
// (risk-metrics replay = runWithControls2), compared field by field, and against the sealed development anchors.
// Run inside the sandbox: tools/d1-gdx-emergency-protection/sandbox.sh node … legacyRunner.ts d1gep-baseline <this file>
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { replay, reconcile, toLedger } from '../../src/vg-l0-risk-metrics/engine.ts';
import { tradeRisk, markedDrawdown, portfolioPath, bankedDrawdown, realizedDrawdown } from '../../src/vg-l0-risk-metrics/metrics.ts';
import { openDoor } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { runRow } from '../../src/d1-gdx-emergency-protection/run.ts';
import { anchors, cents, nOriginal, resultsDir, vOptions } from '../../src/d1-gdx-emergency-protection/context.ts';

const t0 = Date.now();
const door = await openDoor('DEV', 'S1 baseline reproduction (policy OFF)');
const subject = nOriginal();
const tA = Date.now();
const mine = runRow(door, subject, null, vOptions);
const tB = Date.now();
const ref = replay(door, { quad: subject.quad, controls: subject.controls }, vOptions);
const tC = Date.now();
const refLedger = toLedger(ref);
const strip = (b: unknown) => {
  const { em, ...rest } = b as Record<string, unknown>;

  void em;
  return rest;
};
const checks: Record<string, boolean> = {
  booksEqual: isDeepStrictEqual(mine.books.map(strip), ref.books),
  poolEqual: isDeepStrictEqual(mine.result, ref.result),
  recordEqual: isDeepStrictEqual(mine.rec, ref.rec),
  ledgerEqual: isDeepStrictEqual(mine.ledger, refLedger)
};
const rc = reconcile(ref, refLedger);
const pts = portfolioPath(mine.ledger);
const risks = mine.ledger.lots.map((l) => tradeRisk(l, mine.ledger.endT));
const gdxRisks = risks.filter((r) => r.book === 'D1:GDX');
const worstD1Liq = Math.max(...risks.filter((r) => r.book.startsWith('D1')).map((r) => r.principalLossLiq));
const out = {
  kind: 'd1gep S1 baseline reproduction',
  door: door.name,
  sessions: door.sessions,
  from: door.from,
  to: door.to,
  checks,
  reconcile: rc,
  net: mine.result.net,
  dd: mine.result.dd.max,
  lots: mine.result.lots.length,
  worstD1Liq,
  worstGdxLiq: Math.max(...gdxRisks.map((r) => r.principalLossLiq)),
  ddLiq: markedDrawdown(pts, 'liquidation').max,
  bankedLiq: bankedDrawdown(pts, 'liquidation').max,
  realizedDd: realizedDrawdown(pts).max,
  anchors: anchors.development,
  anchorChecks: {
    net: cents(mine.result.net) === anchors.development.net,
    dd: cents(mine.result.dd.max) === anchors.development.dd,
    lots: mine.result.lots.length === anchors.development.lots,
    worstD1Liq: cents(worstD1Liq) === anchors.development.worstD1Liq
  },
  emergencyLogPolicy: mine.gdx.em.policy,
  timingsMs: { open: tA - t0, mine: tB - tA, ref: tC - tB }
};

fs.mkdirSync(path.join(resultsDir, 'engineering'), { recursive: true });
fs.writeFileSync(path.join(resultsDir, 'engineering', 'baseline-dev.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(out, null, 1));
if (!Object.values(checks).every(Boolean) || !Object.values(out.anchorChecks).every(Boolean)) process.exit(1);
