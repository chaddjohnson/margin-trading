/* global process, fetch, setTimeout, console */
// N/emergency integration — an HTTP smoke test of a Strategy Lab server (read-only towards research: it creates replays
// in the server's own disposable portfolio cache only, never a run). Checks the catalog (seven candidates, the six earlier
// entries byte-identical to their known entry sha256), replays N/original and N/emergency on the Research and All
// windows, and verifies the figures and the emergency ledger. The token is read from a file and never printed.
//   node --no-maglev tools/n-emergency/strategy-lab-smoke.mjs <base url> <token file> [--out <json>]
import { readFileSync, writeFileSync } from 'node:fs';

const [base, tokenFile] = process.argv.slice(2);
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const token = readFileSync(tokenFile, 'utf8').trim();
const H = { authorization: `Bearer ${token}` };
const get = async (p) => {
  const r = await fetch(base + p, { headers: H });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const post = async (p, body) => {
  const r = await fetch(base + p, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const replay = async (id, window) => {
  const t0 = Date.now();
  let t = (await post(`/api/portfolios/${id}/replay`, window ? { window } : {})).body;
  while (t && t.state !== 'completed' && t.state !== 'failed') {
    await new Promise((r) => setTimeout(r, 1000));
    t = (await get(`/api/portfolio-replays/tickets/${t.ticket}`)).body;
  }
  if (!t || t.state !== 'completed') throw new Error(`replay ${id} ${JSON.stringify(window)}: ${JSON.stringify(t)}`);
  const d = (await get(`/api/portfolio-replays/${t.replayId}`)).body;
  return { replayId: t.replayId, seconds: (Date.now() - t0) / 1000, cacheHit: t.cacheHit, m: d.metrics };
};
const problems = [];
const expect = (what, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${what}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
};

const health = (await get('/api/health')).body;
const runsBefore = (await get('/api/runs?limit=500')).body.length;
const catalog = (await get('/api/portfolios')).body;
const known = {
  'l0-primary': 'cd753c3b301f48f7',
  'c4-refined': '29906d9624117163',
  c4: '1fb91462ac659404',
  'vgt-d1-g4': '9144ea1fb6828326',
  'vgt-d1-g085': '70875892cc003ff7',
  'n-original': 'e6061df04d7e494f'
};
expect('catalog ids', catalog.candidates.map((c) => c.id), [...Object.keys(known), 'n-emergency']);
for (const [id, sha] of Object.entries(known)) expect(`${id} entrySha256`, catalog.candidates.find((c) => c.id === id).entrySha256.slice(0, 16), sha);
const ne = catalog.candidates.find((c) => c.id === 'n-emergency');
expect('n-emergency status', ne.status?.kind, 'user-selected-capital-protection');
expect('n-emergency overlay', ne.overlay, { kind: 'd1-gdx-emergency-principal-loss', version: 1, book: 'D1:GDX', policy: { family: 'AND', tBps: 975, n: 1, rBps: 100 } });

const res = {};
for (const [id, w] of [
  ['n-original', null],
  ['n-emergency', null],
  ['n-original', { mode: 'all' }],
  ['n-emergency', { mode: 'all' }]
]) {
  const r = await replay(id, w);
  const key = `${id} ${w ? w.mode : 'research'}`;
  const e = r.m.emergency;
  res[key] = {
    replayId: r.replayId,
    seconds: r.seconds,
    cacheHit: r.cacheHit,
    to: r.m.window.to,
    net: r.m.full.net,
    minuteDd: r.m.full.minuteDd.usd,
    positions: r.m.full.positions,
    parity: r.m.parity.status,
    trajectory: r.m.trajectory ? r.m.trajectory.identical : null,
    emergency: e ? { counts: e.ledger.counts, exits: e.ledger.exits.map((x) => [x.trade, x.scope, x.lot, x.session]), episodes: e.ledger.episodes.map((p) => [p.armed.date, p.armed.scope, p.released?.date ?? null]) } : null
  };
}
expect('N/original research', [res['n-original research'].net, res['n-original research'].minuteDd, res['n-original research'].parity, res['n-original research'].emergency], [482700.73, 20385.99, 'verified', null]);
expect('N/emergency research', [res['n-emergency research'].net, res['n-emergency research'].minuteDd, res['n-emergency research'].parity], [481378.6, 21550.66, 'verified']);
expect('N/emergency research exits', res['n-emergency research'].emergency.exits, [
  [27, 'virtual', null, '2022-07-05'],
  [43, 'funded', 40, '2026-07-17']
]);
const allTo = res['n-emergency all'].to;
if (allTo === '2026-12-01') {
  expect('N/original all', [res['n-original all'].net, res['n-original all'].minuteDd], [477002.83, 25794.56]);
  expect('N/emergency all', [res['n-emergency all'].net, res['n-emergency all'].minuteDd, res['n-emergency all'].positions], [482155.86, 21550.66, 46]);
  expect('N/emergency all episodes', res['n-emergency all'].emergency.episodes, [
    ['2022-07-05', 'virtual', '2022-07-07'],
    ['2026-07-17', 'funded', '2026-07-20'],
    ['2026-11-18', 'funded', '2026-11-23']
  ]);
}
expect('trajectories identical', [res['n-original all'].trajectory, res['n-emergency all'].trajectory], [true, true]);
expect('no run created', (await get('/api/runs?limit=500')).body.length, runsBefore);

const report = { base, health, catalog: catalog.candidates.map((c) => ({ id: c.id, entrySha256: c.entrySha256 })), results: res, problems, verdict: problems.length ? 'FAIL' : 'PASS' };
if (out) writeFileSync(out, `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify({ verdict: report.verdict, problems, results: Object.fromEntries(Object.entries(res).map(([k, v]) => [k, [v.to, v.net, v.minuteDd, v.parity, v.seconds]])) }, null, 1));
if (problems.length) process.exitCode = 1;
