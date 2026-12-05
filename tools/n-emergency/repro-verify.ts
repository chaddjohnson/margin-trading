// N/emergency integration — verifies the reference reproduction (tools/n-emergency/repro-study-rows.sh) against the sealed
// D1GEP study: each reproduced row record is reduced to its detail exactly as the study's DetailWriter does
// (tools/d1-gdx-emergency-protection/stage-lib.ts: the record minus the identity keys, JSON.stringify, sha256) and
// compared with the pinned per-row detail sha256 of the stage's sealed map. On equality the reproduced detail IS the
// archived evidence (byte for byte); it is written out as <out>/<DOOR>/<id>.detail.json for the integration's checks.
//   node --no-maglev --experimental-transform-types tools/n-emergency/repro-verify.ts <repro out dir> <study results dir> [--json <file>]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const [outDir, resultsDir] = process.argv.slice(2);
if (!outDir || !resultsDir) throw new Error('usage: repro-verify.ts <repro out dir> <study results dir> [--json <file>]');
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : undefined;

// stage-lib.ts identityKeys (d6d4a7cc), verbatim
const identityKeys = new Set(['stageKey', 'stage', 'stress', 'code', 'ms', 'id', 'index', 'family', 'tBps', 'n', 'rBps', 'effective']);
const maps: Record<string, string> = {
  DEV: 'development/row-detail-map.csv',
  VAL: 'validation/row-detail-map-VAL.csv',
  FINAL: 'final/row-detail-map-FINAL.csv'
};
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');

const results: Record<string, unknown>[] = [];
let failures = 0;

for (const [door, rel] of Object.entries(maps)) {
  const mapFile = path.join(resultsDir, rel);
  const pinned = new Map(
    fs
      .readFileSync(mapFile, 'utf8')
      .trim()
      .split('\n')
      .slice(1)
      .map((l) => l.split(',') as [string, string])
  );
  const dir = path.join(outDir, door);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
    for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
      if (!line) continue;
      const rec = JSON.parse(line) as Record<string, unknown>;
      const detail = Object.fromEntries(Object.entries(rec).filter(([k]) => !identityKeys.has(k)));
      const json = JSON.stringify(detail);
      const h = sha(json);
      const want = pinned.get(String(rec.id));
      const ok = h === want;
      if (!ok) failures++;
      fs.writeFileSync(path.join(dir, `${String(rec.id)}.detail.json`), `${json}\n`);
      results.push({ door, id: rec.id, stageKey: rec.stageKey, code: rec.code, detailSha256: h, pinned: want ?? null, map: path.relative(path.dirname(resultsDir), mapFile), mapSha256: sha(fs.readFileSync(mapFile)), equal: ok });
      console.log(`${ok ? 'EQUAL   ' : 'MISMATCH'} ${door.padEnd(5)} ${String(rec.id).padEnd(24)} ${h} (pinned ${want ?? 'none'})`);
    }
  }
}
if (jsonOut) fs.writeFileSync(jsonOut, `${JSON.stringify({ kind: 'n-emergency reference reproduction of sealed D1GEP row details', results, failures }, null, 1)}\n`);
if (failures) {
  console.error(`${failures} reproduced detail(s) differ from the sealed maps`);
  process.exitCode = 1;
} else console.log(`all ${results.length} reproduced details equal the sealed maps byte for byte`);
