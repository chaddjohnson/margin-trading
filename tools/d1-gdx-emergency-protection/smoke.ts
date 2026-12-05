// S1 engineering smoke check on DEV (PROTOCOL.md §10: engineering facts only — identities, activity counts, timings,
// record sizes; no performance figure is printed or used).
import zlib from 'node:zlib';
import { openDoor } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { runRow } from '../../src/d1-gdx-emergency-protection/run.ts';
import { analyzeRow, baseContextOf, windowsFor } from '../../src/d1-gdx-emergency-protection/analysis.ts';
import { rowById } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { nOriginal, vOptions } from '../../src/d1-gdx-emergency-protection/context.ts';

const door = await openDoor('DEV', 'S1 engineering smoke (identities and activity only)');
const subject = nOriginal();
const wins = windowsFor('DEV', door.to);
const baseRun = runRow(door, subject, null, vOptions);
const base = baseContextOf(baseRun);
const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['BASE', 'E-T1000-NONE', 'E-T0800-NONE', 'E-T0700-NONE', 'E-T0800-STAB-n03', 'E-T0800-REC-r0300', 'E-T0800-AND-n10-r0800', 'E-T0700-OR-n01-r0100'];

for (const id of ids) {
  const row = rowById(id);
  const t0 = performance.now();
  const run = runRow(door, subject, row.policy, vOptions);
  const t1 = performance.now();
  const rec = analyzeRow(row, run, base, wins);
  const t2 = performance.now();
  const json = JSON.stringify(rec);
  const s = rec.summary as Record<string, any>;
  const m = rec.matching.development!;

  console.log(
    JSON.stringify({
      id,
      signatureEqualsBase: rec.signature === (id === 'BASE' ? rec.signature : undefined) || undefined,
      signature: rec.signature,
      label: s.label,
      emergency: s.emergency,
      restriction: { ...s.restriction, openAtEnd: Boolean(s.restriction.openAtEnd) },
      matchCounts: m.counts,
      changedTrades: m.harm.changedTrades,
      newLots: m.harm.newLots,
      windowIdentityError: (rec.windows[0] as any).identityError,
      ms: { run: Math.round(t1 - t0), analyze: Math.round(t2 - t1) },
      bytes: json.length,
      gzip: zlib.gzipSync(json).length
    })
  );
}
