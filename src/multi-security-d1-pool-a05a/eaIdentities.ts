// MSD1 A05A offline continuation §3A: EA-5 of the miniature engineering-acceptance program. These are the identity and
// causal-access gates G2, G4 and G5 on FIXTURE doors only (synthetic calm doors, the CPU reference evaluator, no
// market data, no GPU).
//
//   G4  the SD04 C19 selection of SD05-38 (rebuilt from the sealed SD04 record by the seed manifest, the production
//       path) with all but one book disabled, 5 runs, must equal each member's standalone 1-book run on a door made
//       of that member's own series, 5 runs.
//   G5  the SD04 C19 selections of SD05-01/-12/-24/-32/-38, each evaluated on the composition's own door (5 runs),
//       must equal the same candidate on a superset door (the composition's books plus other D19 symbols, up to the
//       pool door's 5). The superset row is the fixture
//       stand-in for SD04's sealed superset-door row; that row needs no new evaluation in the real EA.
//   G2  8 SD05-01 candidates (the EA-1 shortlist and the SD04/SD03 seeds), each on D19 and on D21 (16 runs): every
//       decision on or before D19's last session must be identical (entries, and exits that are not the door end).
//
// The evaluation counts are SIMULATED (fixture), and the 31 runs match the proposal's EA-5 CPU line:
// 5 + 5 + 5 + 16. Run by tools/multi-security-d1-pool/a05a/eng2/ea_mini.py:
//   node --no-maglev --experimental-transform-types eaIdentities.ts --gpu-results <EA-1 results root> --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { evaluatePool, evaluatePoolDetail } from '../d1-pools/evaluate.ts';
import { type PoolDoor, poolDoorOf } from '../d1-pools/door.ts';
import type { PoolCandidate } from '../d1-pools/config.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { Space, armDomain, compositionTopology } from './domain.ts';
import { buildSeedManifest } from './seeds.ts';
import { calmFixtureDoor, prefixDoorOf } from './fixtures.ts';
import { FIXTURE_SESSIONS, fixtureDoorOf } from './main.ts';
import { C0, CANON } from './context.ts';

const arg = (k: string) => {
  const i = process.argv.indexOf(k);

  return i > 0 ? process.argv[i + 1] : undefined;
};
const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const BOOKS: Record<string, string[]> = {
  'SD05-01': ['DE'],
  'SD05-12': ['DE', 'SLV'],
  'SD05-24': ['DE', 'XLB', 'SLV'],
  'SD05-32': ['DE', 'GDX', 'XME', 'KBE'],
  'SD05-38': ['DE', 'GDX', 'IBB', 'XME', 'KBE']
};
const canon = (x: unknown): string =>
  JSON.stringify(x, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v
  );
// a candidate restricted to one book (its topology, D1 phenotype, controls and per-book emergency/cap/cooldown)
const projectTo = (c: PoolCandidate, book: string): PoolCandidate => {
  const sym = book.replace(/^D1:/, '');
  const only = <T extends { books: Record<string, unknown> } | null | undefined>(x: T): T =>
    x && x.books[book] !== undefined ? ({ ...x, books: { [book]: x.books[book] } } as T) : (x ? null : x) as T;

  return {
    topology: compositionTopology([sym]),
    d1: { [book]: c.d1[book]! },
    controls: c.controls ? { [book]: c.controls[book]! } : null,
    emergency: only(c.emergency as never),
    ...(c.cap !== undefined ? { cap: only(c.cap as never) } : {}),
    ...(c.cooldown !== undefined ? { cooldown: only(c.cooldown as never) } : {})
  } as PoolCandidate;
};
// the pooled candidate with every book but `book` disabled: the disabled books' per-book policies (emergency, cap,
// cooldown) removed, because the engine refuses a policy on a disabled book ("a policy needs its book"; found here,
// review-2 continuation: the proposal's G4 wording disables books only). The enabled book keeps everything.
const keepOnly = (c: PoolCandidate, book: string): PoolCandidate => {
  const only = <T extends { books: Record<string, unknown> } | null | undefined>(x: T): T =>
    x ? (x.books[book] !== undefined ? ({ ...x, books: { [book]: x.books[book] } } as T) : (null as T)) : x;

  return {
    ...c,
    emergency: only(c.emergency as never),
    ...(c.cap !== undefined ? { cap: only(c.cap as never) } : {}),
    ...(c.cooldown !== undefined ? { cooldown: only(c.cooldown as never) } : {})
  } as PoolCandidate;
};
const subDoor = (d: PoolDoor, syms: readonly string[], name: string): PoolDoor =>
  poolDoorOf(name, syms.map((s) => d.sym[s]!), d.from, d.to);
// a record seen through the enabled book only (the pool-level economics, and that book's own row)
const economic = (r: Record<string, any>, book: string) => {
  const { id: _i, topology: _t, books, signature: _s, ...rest } = r;

  return { ...rest, book: books?.[book] };
};
const seedsOf = (composition: string) => {
  const books = BOOKS[composition]!;
  const space = new Space(armDomain(books, 'seeded'), 'seeded');
  const { manifest, candidates } = buildSeedManifest({ repoRoot, cutoff: 'C19', composition, books, job: `a05a-C19-${composition}-seeded`, space });

  return manifest.seeds.map((s, i) => ({ ...s, cand: candidates[i]! }));
};

const main = () => {
  requireEngineRuntime('MSD1-A05A EA-5 fixture identities');
  if ((process.env.GPU_POLICY_PURPOSE ?? '') === 'official-optimization') throw new Error('EA-5 fixture identities are never official');
  const gpuResults = arg('--gpu-results');
  const out = arg('--out');

  if (!gpuResults || !out) throw new Error('usage: eaIdentities.ts --gpu-results <dir> --out <json>');
  const checks: { gate: string; check: string; ok: boolean; detail?: unknown }[] = [];
  const evals = { G4: 0, G5: 0, G2: 0, controls: 0 };

  // G4 — the proposal's subject (SD04's SD05-38 C19 selection) and, because a selection can be idle on a short
  // synthetic door, a fixture-only non-vacuity control: the best EA-1 SD05-38 shortlist centre (10 more simulated
  // evaluations, outside the proposal's 31)
  const g4 = (label: string, cand: PoolCandidate, count: boolean) => {
    const books = BOOKS['SD05-38']!;
    const door = fixtureDoorOf(books, 'D19');
    const ids = Object.keys(cand.d1);
    const rows = ids.map((b) => {
      const enabled = Object.fromEntries(ids.map((x) => [x, x === b]));
      const pooled = evaluatePool(door, keepOnly(cand, b), { enabled });
      const alone = evaluatePool(subDoor(door, [b.replace(/^D1:/, '')], `standalone-${b}`), projectTo(cand, b), {});

      if (count) evals.G4 += 2;
      else evals.controls += 2;
      const a = economic(pooled as never, b);
      const x = economic(alone as never, b);
      const diff = Object.keys({ ...a, ...x }).filter((k) => canon((a as never)[k]) !== canon((x as never)[k]));

      return { book: b, lots: (alone as { lots: number }).lots, net: (alone as { net: number }).net, equal: diff.length === 0, diff };
    });

    checks.push({
      gate: 'G4',
      check: `G4: ${label} with all but one book disabled = each member's standalone 1-book run (5 + 5)`,
      ok: rows.length === 5 && rows.every((r) => r.equal),
      detail: rows
    });
    return rows;
  };
  {
    const sel = seedsOf('SD05-38').find((s) => s.source === 'SD04-selection');

    if (!sel) checks.push({ gate: 'G4', check: 'G4: SD05-38 has an SD04 C19 selection', ok: false });
    else g4(`SD05-38's SD04 C19 selection (${sel.candidateId})`, sel.cand, true);
    const r38 = JSON.parse(fs.readFileSync(path.join(gpuResults, 'C19', 'jobs', 'a05a-ea-C19-SD05-38-unseeded', 'result.json'), 'utf8'));
    const top = (r38.centres as { id: string; cand: PoolCandidate }[])[0]!;
    const rows = g4(`the EA-1 SD05-38 unseeded top centre ${top.id} (fixture non-vacuity control)`, top.cand, false);

    checks.push({
      gate: 'G4',
      check: 'G4: the identity is not vacuous (a member of the control trades)',
      ok: rows.some((r) => r.lots > 0),
      detail: rows.map((r) => [r.book, r.lots])
    });
  }

  // G5
  {
    const all = [...new Set(Object.values(BOOKS).flat())].sort((a, b) => CANON.indexOf(a as never) - CANON.indexOf(b as never));
    const rows = Object.entries(BOOKS).map(([comp, books]) => {
      const sel = seedsOf(comp).find((s) => s.source === 'SD04-selection');

      if (!sel) return { comp, equal: false, why: 'no SD04 C19 selection' };
      // a pool door holds at most 5 symbols: the composition's books plus other D19 symbols up to 5, in canonical order
      const extra = all.filter((x) => !books.includes(x)).slice(0, 5 - books.length);
      const syms = [...books, ...extra].sort((a, b) => CANON.indexOf(a as never) - CANON.indexOf(b as never));
      const sup = calmFixtureDoor(5005, syms, FIXTURE_SESSIONS.D19!, `superset-${comp}`);
      const own = evaluatePool(subDoor(sup, books, `own-${comp}`), sel.cand, {});
      const superset = evaluatePool(sup, sel.cand, {});

      evals.G5 += 1; // the superset row stands in for SD04's sealed one (the real EA evaluates only the own door)
      return { comp, candidate: sel.candidateId, supersetSymbols: syms, lots: (own as { lots: number }).lots, equal: canon(own) === canon(superset) };
    });

    checks.push({
      gate: 'G5',
      check: 'G5: SD04 C19 selections of SD05-01/-12/-24/-32/-38 on the own door = the superset-door row (5)',
      ok: rows.length === 5 && rows.every((r) => r.equal),
      detail: rows
    });
  }

  // G3 — accounting reconciliation of every detail record evaluated here (protocol §12: Σ lots = net; principal ≤ the
  // fixed $100,000 slot), on the G2 records (no extra evaluation)
  const g3: { id: string; lots: number; sumLots: number; net: number; peakPrincipal: number; ok: boolean }[] = [];
  const g3Of = (d: Record<string, any>, id: string) => {
    const rows = (d.risk?.rows ?? []) as { net: number }[];
    const sumLots = rows.reduce((t, r) => t + r.net, 0);
    const net = d.risk?.net as number;

    return {
      id,
      lots: rows.length,
      sumLots,
      net,
      peakPrincipal: d.peakPrincipal as number,
      // the record's net is rounded to cents: Σ of the unrounded lot nets must round to within half a cent of it
      ok: Math.abs(sumLots - net) <= 0.005 + 1e-9 && d.peakPrincipal <= C0 + 1e-6
    };
  };

  // G2
  {
    const books = BOOKS['SD05-01']!;
    const r = JSON.parse(fs.readFileSync(path.join(gpuResults, 'C19', 'jobs', 'a05a-ea-C19-SD05-01-unseeded', 'result.json'), 'utf8'));
    const shortlist = (r.centres as { id: string; cand: PoolCandidate }[]).map((c) => ({ id: c.id, cand: c.cand, from: 'EA-1 shortlist' }));
    const seeds = seedsOf('SD05-01').map((s) => ({ id: s.candidateId, cand: s.cand, from: s.source }));
    const cands = [...shortlist, ...seeds.filter((s) => !shortlist.some((x) => x.id === s.id))].slice(0, 8);
    const long = fixtureDoorOf(books, 'D21');
    const d19 = prefixDoorOf(long, FIXTURE_SESSIONS.D19!, 'a05a-D19-DE');
    const cut = d19.to;
    const decisions = (rows: Record<string, any>[], doorEnd: string) => ({
      entries: rows.filter((x) => x.entry <= cut).map((x) => [x.book, x.entry, x.entryRaw]),
      exits: rows.filter((x) => x.exit !== null && x.exit <= cut && !(x.exit === doorEnd && x.reason === 'end')).map((x) => [x.book, x.entry, x.exit, x.reason])
    });
    const rows = cands.map((c) => {
      const a = evaluatePoolDetail(d19, c.cand, {}) as Record<string, any>;
      const b = evaluatePoolDetail(long, c.cand, {}) as Record<string, any>;

      evals.G2 += 2;
      for (const d of [a, b]) g3.push(g3Of(d, c.id));
      const x = decisions(a.risk?.rows ?? [], d19.to);
      const y = decisions(b.risk?.rows ?? [], long.to);

      return { id: c.id, from: c.from, entries: x.entries.length, exits: x.exits.length, equal: canon(x) === canon(y) };
    });

    checks.push({
      gate: 'G2',
      check: `G2: 8 SD05-01 candidates on D19 and D21 — every decision on or before ${cut} identical (16)`,
      ok: rows.length === 8 && rows.every((r) => r.equal),
      detail: rows
    });
    checks.push({ gate: 'G2', check: 'G2: the causal check is not vacuous (decisions before the cutoff exist)', ok: rows.some((r) => r.entries > 0), detail: rows.map((r) => r.entries) });
  }

  checks.push({
    gate: 'G3',
    check: 'G3: Σ lot net = the record net and peak principal ≤ $100,000 on every G2 detail record (16)',
    ok: g3.length === 16 && g3.every((r) => r.ok),
    detail: g3
  });
  checks.push({ gate: 'G3', check: 'G3: not vacuous (some record has lots)', ok: g3.some((r) => r.lots > 0) });
  const total = evals.G4 + evals.G5 + evals.G2; // the proposal's subjects (controls are fixture-only)

  checks.push({ gate: 'G6', check: `EA-5: ${total} simulated CPU-reference evaluations = the proposal's 31 (G4 10, G5 5, G2 16)`, ok: total === 31, detail: evals });
  fs.writeFileSync(out, JSON.stringify({ schema: 'msd1-a05a-ea5-fixture/1', simulated: true, evaluations: evals, checks }, null, 1) + '\n');
};

main();
