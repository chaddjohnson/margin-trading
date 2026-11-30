// QQQ development-window cash distributions (Alpaca corporate actions, data/corporate-actions/dividends-development.jsonl)
// joined to the D24 door: de-duplicated by (ex-date, rate), with the prior session's close and the distribution as a
// fraction of it — the size of the ex-date opening drop that the price-only convention keeps inside overnight returns.
// Writes results/data/dividends.json. Development only (ex-dates ≤ 2024-12-31).
import fs from 'node:fs';
import path from 'node:path';
import { researchDir, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions, sha256File } from '../../src/qqq-multi-hour-feasibility/doors.ts';

const src = path.join(researchDir, 'data', 'corporate-actions', 'dividends-development.jsonl');
const records = fs
  .readFileSync(src, 'utf8')
  .trim()
  .split('\n')
  .flatMap((l) => (JSON.parse(l) as { corporate_actions: { cash_dividends?: { ex_date: string; rate: number; special: boolean; payable_date?: string }[] } }).corporate_actions.cash_dividends ?? []);
const seen = new Map<string, (typeof records)[number][]>();

for (const r of records) (seen.get(`${r.ex_date}|${r.rate}`) ?? seen.set(`${r.ex_date}|${r.rate}`, []).get(`${r.ex_date}|${r.rate}`)!).push(r);

const p = buildPanel(await openDoorSessions('D24', 'data audit (distribution sizes at ex-dates)'));
const idx = new Map(p.date.map((d, s) => [d, s]));
const events = [...seen.entries()]
  .map(([key, rs]) => {
    const [ex, rate] = [rs[0]!.ex_date, rs[0]!.rate];
    const s = idx.get(ex);

    if (s === undefined || s === 0) throw new Error(`ex-date ${ex} is not a development session after the first`);
    return {
      exDate: ex,
      rate,
      special: rs[0]!.special,
      providerRecords: rs.length,
      priorClose: p.sessClose[s - 1]!,
      fractionOfPriorClose: rate / p.sessClose[s - 1]!,
      exDateOpeningGap: p.sessOpen[s]! / p.sessClose[s - 1]! - 1,
      key
    };
  })
  .sort((a, b) => a.exDate.localeCompare(b.exDate));
const fr = events.map((e) => e.fractionOfPriorClose).sort((a, b) => a - b);
const out = {
  kind: 'qqq-multi-hour-feasibility development distributions',
  source: { file: path.relative(path.join(researchDir, '..', '..'), src), sha256: sha256File(src), providerRecords: records.length },
  distinctEvents: events.length,
  duplicatesRemoved: records.length - events.length,
  fractionOfPriorClose: { min: fr[0], median: fr[Math.floor(fr.length / 2)], max: fr.at(-1), sum: fr.reduce((a, b) => a + b, 0) },
  convention:
    'price-only (raw prices, never dividend-adjusted): an observation holding QQQ over an ex-date night carries the opening drop of about one distribution; same-session observations never span an ex-date night',
  events
};

fs.mkdirSync(path.join(resultsDir, 'data'), { recursive: true });
fs.writeFileSync(path.join(resultsDir, 'data', 'dividends.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify({ ...out, events: undefined }, null, 1));
