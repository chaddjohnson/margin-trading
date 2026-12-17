// re-run the committed validateSymbol on the published dataset; compare with its VALIDATION.json (read-only)
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { validateSymbol } from '/home/chad/projects/margin-trading-replay/tools/margin-replay/dataset.ts';

const ds = process.argv[2]!;
const published = JSON.parse(fs.readFileSync(`${ds}/VALIDATION.json`, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(`${ds}/MANIFEST.json`, 'utf8'));
let ok = true;

for (const s of ['VGT', 'GDX'] as const) {
  const b = manifest.symbols[s].base;
  const v = await validateSymbol(`${ds}/data`, s, { bytes: b.bytes, sha256: b.sha256, latestCompleteSession: b.latestCompleteSession }, `${ds}/${manifest.symbols[s].download.file}`, manifest.through);
  const p = published.symbols.find((x: { symbol: string }) => x.symbol === s);
  const same = isDeepStrictEqual(JSON.parse(JSON.stringify(v)), p);

  ok &&= same;
  console.log(`${s}: committed validator ${same ? '=' : '≠'} published VALIDATION.json; errors ${v.errors.length}, anomalies ${v.anomalies.length}`);
  if (!same) for (const k of Object.keys(v)) if (!isDeepStrictEqual(JSON.parse(JSON.stringify((v as Record<string, unknown>)[k])), p[k])) console.log(`  differs: ${k}`);
}
console.log(ok ? 'REVALIDATION: identical' : 'REVALIDATION: DIFFERENT');
