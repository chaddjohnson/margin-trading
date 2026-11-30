// The predeclared development-only quote/trade sample (PROTOCOL.md Appendix A). Selection uses the NYSE calendar and a
// seeded draw only (no market data): per calendar quarter 2016Q1–2024Q4, 2 development sessions without replacement
// (mulberry32 seeded from sha256("qqq-multi-hour-feasibility|quote-sample|v1")), plus 7 predeclared hindsight-selected
// stress sessions. Windows (New York, half-open): 09:30:00–09:32, 10:00–10:01, 11:30–11:31, 13:00–13:01, 14:30–14:31,
// 15:30–15:31, 15:58–16:00 (early close: the windows before 13:00 and 12:58–13:00); quotes from 2 s before each window.
// Raw SIP records (Alpaca /v2/stocks/QQQ/quotes and /trades, feed=sip, the repository's .env credentials, never printed)
// go to the git-ignored cache as gzip JSONL with a done-marker per window (resumable); a manifest with hashes is written to
// results/execution/quote-sample-manifest.json.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --env-file=.env --experimental-transform-types tools/qqq-multi-hour-feasibility/quote-sample.ts [--plan]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { nyseEarlyCloses, nyseHolidays } from '../../src/lib/calendar.ts';
import { newYorkOffset } from '../../src/lib/session.ts';
import { cacheDir, chronology, rel, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { mulberry32, seedOf } from '../../src/qqq-multi-hour-feasibility/stats.ts';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../../src/gpu-backend/runtime.ts';

requireEngineRuntime('quote sample');
assertNonOfficialCpuRun('quote sample');

export const STRESS = ['2018-02-05', '2018-12-26', '2020-03-12', '2020-03-16', '2022-06-13', '2022-09-13', '2024-08-05'];
export const WINDOWS = [
  { id: 'w0930', from: '09:30:00', to: '09:32:00' },
  { id: 'w1000', from: '10:00:00', to: '10:01:00' },
  { id: 'w1130', from: '11:30:00', to: '11:31:00' },
  { id: 'w1300', from: '13:00:00', to: '13:01:00' },
  { id: 'w1430', from: '14:30:00', to: '14:31:00' },
  { id: 'w1530', from: '15:30:00', to: '15:31:00' },
  { id: 'w1558', from: '15:58:00', to: '16:00:00' }
];
export const EARLY_WINDOWS = [WINDOWS[0]!, WINDOWS[1]!, WINDOWS[2]!, { id: 'w1258', from: '12:58:00', to: '13:00:00' }];
export const LOOKBACK_MS = 2000;

const sessionsOf = (from: string, to: string) => {
  const out: string[] = [];

  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    const d = new Date(t);
    const date = d.toISOString().slice(0, 10);

    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !nyseHolidays.has(date)) out.push(date);
  }
  return out;
};

export const plan = () => {
  const all = sessionsOf(chronology.developmentFirst, chronology.developmentLast);
  const rnd = mulberry32(seedOf('qqq-multi-hour-feasibility|quote-sample|v1'));
  const picked: { date: string; kind: 'random' | 'stress'; quarter: string }[] = [];

  for (let y = 2016; y <= 2024; y++)
    for (let q = 1; q <= 4; q++) {
      const lo = `${y}-${String(3 * q - 2).padStart(2, '0')}-01`;
      const hi = `${y}-${String(3 * q).padStart(2, '0')}-31`;
      const pool = all.filter((d) => d >= lo && d <= hi);

      for (let i = 0; i < 2; i++) {
        const j = Math.floor(rnd() * pool.length);

        picked.push({ date: pool[j]!, kind: 'random', quarter: `${y}Q${q}` });
        pool.splice(j, 1);
      }
    }
  for (const d of STRESS) {
    if (!all.includes(d)) throw new Error(`stress session ${d} is not a development session`);
    picked.push({ date: d, kind: 'stress', quarter: `${d.slice(0, 4)}Q${Math.ceil(Number(d.slice(5, 7)) / 3)}` });
  }
  return picked.map((p) => ({ ...p, early: nyseEarlyCloses.has(p.date), windows: nyseEarlyCloses.has(p.date) ? EARLY_WINDOWS : WINDOWS }));
};

export const utcOf = (date: string, hms: string) => {
  const local = Date.parse(`${date}T${hms}Z`) / 1000;

  return local - newYorkOffset(local + 4.5 * 3600); // the offset at (about) the true UTC time; weekday sessions never straddle a DST switch
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lastRequest = 0;
let requests = 0;

const get = async (url: string): Promise<{ records: unknown[]; next: string | null }> => {
  for (let attempt = 0; ; attempt++) {
    const wait = lastRequest + 400 - Date.now();

    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    requests++;

    const r = await fetch(url, { headers: { 'APCA-API-KEY-ID': process.env.ALPACA_API_KEY!, 'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY! } }).catch((e: Error) => ({ ok: false, status: 0, statusText: e.message, json: async () => ({}) }) as unknown as Response);

    if (r.ok) {
      const j = (await r.json()) as { quotes?: unknown[]; trades?: unknown[]; next_page_token?: string | null };

      return { records: j.quotes ?? j.trades ?? [], next: j.next_page_token ?? null };
    }
    if (attempt >= 6 || (r.status >= 400 && r.status < 500 && r.status !== 429)) throw new Error(`HTTP ${r.status} ${r.statusText} after ${attempt + 1} attempt(s)`);
    await sleep(1000 * 2 ** attempt);
  }
};

const fetchAll = async (kind: 'quotes' | 'trades', startIso: string, endIso: string) => {
  const out: unknown[] = [];
  let token: string | null = null;
  let pages = 0;

  do {
    const u = new URL(`https://data.alpaca.markets/v2/stocks/QQQ/${kind}`);

    u.searchParams.set('start', startIso);
    u.searchParams.set('end', endIso);
    u.searchParams.set('feed', 'sip');
    u.searchParams.set('limit', '10000');
    if (token) u.searchParams.set('page_token', token);

    const r = await get(u.toString());

    out.push(...r.records);
    token = r.next;
    pages++;
  } while (token);
  return { records: out, pages };
};

const iso = (sec: number) => new Date(sec * 1000).toISOString();

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const P = plan();

  if (process.argv.includes('--plan')) {
    console.log(JSON.stringify(P.map((p) => ({ date: p.date, kind: p.kind, quarter: p.quarter, early: p.early })), null, 0));
    process.exit(0);
  }
  if (!process.env.ALPACA_API_KEY || !process.env.ALPACA_SECRET_KEY) throw new Error('the .env credentials are not loaded (node --env-file=.env)');

  const dir = path.join(cacheDir, 'quotes');
  const manifest: Record<string, unknown>[] = [];

  for (const s of P)
    for (const w of s.windows) {
      const base = path.join(dir, s.date, w.id);
      const marker = `${base}.done.json`;

      if (fs.existsSync(marker)) {
        manifest.push(JSON.parse(fs.readFileSync(marker, 'utf8')) as Record<string, unknown>);
        continue;
      }
      fs.mkdirSync(path.dirname(base), { recursive: true });

      const from = utcOf(s.date, w.from);
      const to = utcOf(s.date, w.to);
      const q = await fetchAll('quotes', iso(from - LOOKBACK_MS / 1000), new Date(to * 1000 - 1).toISOString());
      const t = await fetchAll('trades', iso(from), new Date(to * 1000 - 1).toISOString());
      const files: Record<string, string> = {};

      for (const [kind, x] of [['quotes', q], ['trades', t]] as const) {
        const gz = zlib.gzipSync(Buffer.from(x.records.map((r) => JSON.stringify(r)).join('\n')));

        fs.writeFileSync(`${base}.${kind}.jsonl.gz`, gz);
        files[kind] = createHash('sha256').update(gz).digest('hex');
      }

      const rec = { date: s.date, kind: s.kind, quarter: s.quarter, early: s.early, window: w.id, fromUtc: iso(from), toUtc: iso(to), quotes: q.records.length, quotePages: q.pages, trades: t.records.length, tradePages: t.pages, sha256: files, fetchedAt: new Date().toISOString() };

      fs.writeFileSync(marker, `${JSON.stringify(rec)}\n`);
      manifest.push(rec);
      console.log(`${s.date} ${w.id}: ${q.records.length} quotes (${q.pages} pages), ${t.records.length} trades (${t.pages} pages); requests so far ${requests}`);
    }

  const out = path.join(resultsDir, 'execution', 'quote-sample-manifest.json');

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify({ kind: 'qqq-multi-hour-feasibility quote/trade sample manifest', writtenAt: new Date().toISOString(), cache: rel(dir), sessions: P.length, windows: manifest.length, requestsThisRun: requests, entries: manifest }, null, 1)}\n`);
  console.log(`manifest: ${manifest.length} windows; ${requests} requests this run`);
}
