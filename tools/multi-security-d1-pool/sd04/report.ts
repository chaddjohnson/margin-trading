// MSD1-SD04 report I/O (NON-OFFICIAL, purpose diagnostic, report-only; PROTOCOL.md 1.0.0 §14). Renders Markdown from the
// analysis documents (analysis.ts) and the sealed records; no evaluation, no market data; never an input of any official
// stage. Every command writes into --out <dir> (required): render into a scratch directory first, then into
// security-discovery04/ only after the earlier STOP reports are preserved (the final delivery).
//
//   rankings --out D   D/RANKINGS.md from analysis/rankings.json
//   banks --out D      D/POOL_BANKS.md from SD03's sealed banks (banksOf), each member's exact pool-book settings
//                      (poolCandidate of the one member) and every cutoff's sealed selection
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     tools/multi-security-d1-pool/sd04/report.ts <command> --out <dir>
import fs from 'node:fs';
import path from 'node:path';
import { decode as decodeStore } from '../../../src/growth140-vgt-s8m/store.ts';
import { banksOf } from '../../../src/multi-security-d1-pool-sd04/banks.ts';
import { poolCandidate } from '../../../src/multi-security-d1-pool-sd04/candidate.ts';
import { cutoffKeys, sd04Dir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { censusSizes } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { isSealed, readSealed, rel, sha256File } from '../../../src/multi-security-d1-pool-sd04/records.ts';
import { selectionFile } from '../../../src/multi-security-d1-pool-sd04/stages.ts';
import type { RankingsDoc, SelectionRec } from './analysis_build.ts';
import { type BankView, renderPoolBanks, renderRankings, settingsOf } from './report_render.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const outDir = () => {
  const d = opt('out');

  if (!d) throw new Error('--out <dir> is required');
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const put = (file: string, text: string) => {
  fs.writeFileSync(file, text);
  console.log(`wrote ${file} (${Buffer.byteLength(text)} bytes)`);
};

const rankings = () => {
  const src = path.join(sd04Dir, 'analysis', 'rankings.json');
  const doc = decodeStore<RankingsDoc>(fs.readFileSync(src, 'utf8'));

  put(path.join(outDir(), 'RANKINGS.md'), renderRankings(doc, { source: rel(src), sha256: sha256File(src) }));
};

const banks = () => {
  const all = Object.fromEntries(cutoffKeys.map((c) => [c, banksOf(c)]));
  const symbols = Object.keys(all.C24!) as (keyof (typeof all)['C24'])[];
  const view = Object.fromEntries(
    cutoffKeys.map((c) => [
      c,
      Object.fromEntries(
        symbols.map((s) => [
          s,
          all[c]![s].map(
            (m): BankView => ({
              index: m.index,
              label: m.label,
              id: m.id,
              roles: m.roles,
              plain: m.plain,
              cap: m.cap,
              em: m.em,
              centreNet: m.centreNet,
              centreDd: m.centreDd,
              selectRobust: m.selectRobust,
              settings: settingsOf(poolCandidate([{ symbol: s, cfg: m.cfg }]) as never)
            })
          )
        ])
      )
    ])
  );
  const selected = Object.fromEntries(
    cutoffKeys.map((c) => {
      const f = selectionFile(c);

      if (!isSealed(f)) return [c, []];
      return [
        c,
        readSealed<SelectionRec>(f)
          .subsets.filter((s) => s.selected)
          .map((s) => ({ subset: s.subset, key: s.selected!.key, id: s.selected!.id, robust: s.selected!.robust, p10: s.selected!.p10, p90Dd: s.selected!.p90Dd }))
      ];
    })
  );
  const sources = cutoffKeys
    .map((c) => (isSealed(selectionFile(c)) ? `\`${rel(selectionFile(c))}\` (\`${sha256File(selectionFile(c)).slice(0, 16)}…\`)` : `${c}: no sealed selection`))
    .join(', ');

  put(
    path.join(outDir(), 'POOL_BANKS.md'),
    renderPoolBanks({
      cutoffs: cutoffKeys,
      symbols,
      banks: view,
      census: Object.fromEntries(cutoffKeys.map((c) => [c, censusSizes(all[c]!)])),
      selected,
      sources: `SD03's sealed banks and the sealed SD04 selections ${sources}`
    })
  );
};

const cmd = args[0];

try {
  if (cmd === 'rankings') rankings();
  else if (cmd === 'banks') banks();
  else throw new Error('usage: report.ts rankings|banks --out <dir>');
} catch (e) {
  console.error(`report ${cmd}: ${(e as Error).stack ?? e}`);
  process.exitCode = 2;
}
