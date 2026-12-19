// MSD1-A05A seeded-arm import (PROTOCOL.md §4.1, §4.3; brief 2026-12-19 §4: "deterministic seeding … cutoff-specific
// seed manifests; seal each cutoff before the next"; ER-3). For a composition at cutoff C (and only C):
//   1. SD04's selection at C for exactly this composition (results/<C>/selection.json, the subset's `selected`), when
//      present: rebuilt with SD04's own candidate builder from SD03's sealed C bank members, its id checked against SD04's;
//   2. SD03's bank members at C combined across the books: every combination of bank indices, ordered by the SUM of the
//      indices, then lexicographically (so each book's leading members come first), built with the same builder;
// distinct candidate identities, at most 64; each must encode into the seeded arm's domain (else rejected with reason).
// Every source file is verified against its study's seals.jsonl (sha256, and mode 0444 via SD04's reader) BEFORE use.
// A manifest names only cutoff-C sources; verifySeedManifest refuses a manifest of another cutoff or with any source of
// another cutoff (a later cutoff's seed can never reach an earlier search).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { candidateId, type PoolCandidate } from '../d1-pools/config.ts';
import { banksOf, readSd03Sealed, sd03SelectionFile, sd03SymbolFile } from '../multi-security-d1-pool-sd04/banks.ts';
import { poolCandidate } from '../multi-security-d1-pool-sd04/candidate.ts';
import type { Cutoff } from './context.ts';
import type { Space } from './domain.ts';

export const SEED_SCHEMA = 'msd1-a05a-seed-manifest/1';
// SD04's subset name: the books in canonical order joined by '+' (e.g. DE+GDX; a single book is its symbol)
export const subsetOf = (books: readonly string[]) => books.join('+');
export const MAX_SEEDS = 64;

const sha256 = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

export interface SeedEntry {
  rank: number;
  source: 'SD04-selection' | 'SD03-bank';
  key: string; // SD04's subset key form: SYM+SYM…#i.j… (bank indices in book order)
  members: { symbol: string; index: number; label: string; id: string }[];
  candidateId: string;
}

export interface SeedManifest {
  schema: typeof SEED_SCHEMA;
  cutoff: Cutoff;
  composition: string;
  books: string[];
  job: string;
  sources: { file: string; sha256: string; cutoff: Cutoff }[];
  max: number;
  considered: number;
  seeds: SeedEntry[];
  rejected: { key: string; reason: string }[];
}

interface Sd04Selection {
  cutoff: string;
  subsets: { subset: string; selected: { key: string; id: string; members: string[] } | null }[];
}

// SD04's sealed selection record, verified against SD04's seals.jsonl (last entry of the path) and mode 0444
export const readSd04Sealed = <T>(repoRoot: string, rel: string): T => {
  const seals = path.join(repoRoot, 'research/multi-security-d1-pool/security-discovery04/results/seals.jsonl');
  let want: string | null = null;

  for (const l of fs.readFileSync(seals, 'utf8').split('\n'))
    if (l.trim()) {
      const e = JSON.parse(l) as { file: string; sha256: string };

      if (e.file === rel) want = e.sha256;
    }
  if (!want) throw new Error(`${rel} is not in SD04's seals.jsonl`);

  const f = path.join(repoRoot, rel);

  if ((fs.statSync(f).mode & 0o222) !== 0) throw new Error(`${rel} is writable: not sealed`);
  if (sha256(f) !== want) throw new Error(`${rel} differs from its sealed sha256 ${want.slice(0, 12)}`);
  return JSON.parse(fs.readFileSync(f, 'utf8')) as T;
};

// the bank-index combinations in seed order: sum of indices, then lexicographic
export const comboOrder = (sizes: readonly number[]): number[][] => {
  let out: number[][] = [[]];

  for (const n of sizes) out = out.flatMap((t) => Array.from({ length: n }, (_v, i) => [...t, i]));
  return out.sort((a, b) => {
    const d = a.reduce((x, y) => x + y, 0) - b.reduce((x, y) => x + y, 0);

    if (d) return d;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
    return 0;
  });
};

export const buildSeedManifest = (o: {
  repoRoot: string;
  cutoff: Cutoff;
  composition: string;
  books: string[];
  job: string;
  space: Space; // the seeded arm's domain
  max?: number;
}): { manifest: SeedManifest; candidates: PoolCandidate[] } => {
  const max = o.max ?? MAX_SEEDS;
  const banks = banksOf(o.cutoff as never) as unknown as Record<
    string,
    { index: number; label: string; id: string; symbol: string; cfg: unknown }[]
  >;
  const rel = (f: string) => path.relative(o.repoRoot, f);
  const selRel = `research/multi-security-d1-pool/security-discovery04/results/${o.cutoff}/selection.json`;
  const sel = readSd04Sealed<Sd04Selection>(o.repoRoot, selRel);

  if (sel.cutoff !== o.cutoff) throw new Error(`${selRel} names cutoff ${sel.cutoff}`);

  const sources: SeedManifest['sources'] = [
    { file: selRel, sha256: sha256(path.join(o.repoRoot, selRel)), cutoff: o.cutoff },
    { file: rel(sd03SelectionFile(o.cutoff as never)), sha256: sha256(sd03SelectionFile(o.cutoff as never)), cutoff: o.cutoff },
    ...o.books.map((s) => ({
      file: rel(sd03SymbolFile(o.cutoff as never, s as never)),
      sha256: sha256(sd03SymbolFile(o.cutoff as never, s as never)),
      cutoff: o.cutoff
    }))
  ];
  const seeds: SeedEntry[] = [];
  const candidates: PoolCandidate[] = [];
  const rejected: SeedManifest['rejected'] = [];
  const seen = new Set<string>();
  let considered = 0;
  const add = (source: SeedEntry['source'], idx: number[], expectId?: string) => {
    considered++;

    const key = `${subsetOf(o.books)}#${idx.join('.')}`;
    const ms = o.books.map((s, i) => banks[s]![idx[i]!]!);
    const cand = poolCandidate(ms.map((m) => ({ symbol: m.symbol, cfg: m.cfg })) as never);
    const id = candidateId(cand);

    if (expectId && id !== expectId) throw new Error(`${key}: rebuilt ${id} ≠ SD04's ${expectId}`);
    if (seen.has(id)) return;
    seen.add(id);
    try {
      o.space.encode(cand);
    } catch (e) {
      rejected.push({ key, reason: `outside the seeded domain: ${(e as Error).message.slice(0, 160)}` });
      return;
    }
    seeds.push({
      rank: seeds.length + 1,
      source,
      key,
      members: ms.map((m) => ({ symbol: m.symbol, index: m.index, label: m.label, id: m.id })),
      candidateId: id
    });
    candidates.push(cand);
  };
  const sub = sel.subsets.find((x) => x.subset === subsetOf(o.books));

  if (sub?.selected) {
    const [syms, ix] = sub.selected.key.split('#');

    if (syms !== subsetOf(o.books)) throw new Error(`SD04 ${o.cutoff} ${sub.subset}: key ${sub.selected.key}`);
    add('SD04-selection', ix!.split('.').map(Number), sub.selected.id);
  }
  for (const idx of comboOrder(o.books.map((s) => banks[s]!.length))) {
    if (seeds.length >= max) break;
    add('SD03-bank', idx);
  }
  return {
    manifest: {
      schema: SEED_SCHEMA,
      cutoff: o.cutoff,
      composition: o.composition,
      books: [...o.books],
      job: o.job,
      sources,
      max,
      considered,
      seeds,
      rejected
    },
    candidates
  };
};

export class SeedError extends Error {
  readonly exitCode = 5;
}

// at use: the manifest belongs to this job and cutoff, every source is of THIS cutoff and still equal to its pin, every
// seed rebuilds to its identity inside the seeded domain (returns the candidates in seed order)
export const verifySeedManifest = (
  m: SeedManifest,
  job: { job: string; cutoff: Cutoff; composition: string; books: readonly string[] },
  space: Space,
  rebuild: (e: SeedEntry) => PoolCandidate,
  repoRoot: string
): PoolCandidate[] => {
  if (m.schema !== SEED_SCHEMA) throw new SeedError(`seed manifest schema ${String(m.schema)}`);
  if (m.job !== job.job || m.composition !== job.composition || m.books.join() !== job.books.join())
    throw new SeedError(`the seed manifest belongs to ${m.job}, not ${job.job}`);
  if (m.cutoff !== job.cutoff) throw new SeedError(`a ${m.cutoff} seed manifest cannot seed a ${job.cutoff} job`);
  for (const s of m.sources) {
    if (s.cutoff !== job.cutoff || !s.file.includes(`/${job.cutoff}`))
      throw new SeedError(`source ${s.file} (${s.cutoff}) is not of cutoff ${job.cutoff}: future or foreign seed refused`);
    if (sha256(path.join(repoRoot, s.file)) !== s.sha256) throw new SeedError(`source ${s.file} changed since the manifest`);
  }
  if (m.seeds.length > m.max || m.max > MAX_SEEDS) throw new SeedError(`more than ${MAX_SEEDS} seeds`);
  return m.seeds.map((e) => {
    const c = rebuild(e);

    if (candidateId(c) !== e.candidateId) throw new SeedError(`seed ${e.key} rebuilds to ${candidateId(c)}`);
    space.encode(c);
    return c;
  });
};

export const rebuildFromBanks = (cutoff: Cutoff) => (e: SeedEntry) => {
  const banks = banksOf(cutoff as never) as unknown as Record<string, { label: string; id: string; symbol: string; cfg: unknown }[]>;

  return poolCandidate(
    e.members.map((m) => {
      const b = banks[m.symbol]![m.index]!;

      if (b.label !== m.label || b.id !== m.id) throw new SeedError(`${e.key}: bank member ${m.symbol}#${m.index} changed`);
      return { symbol: b.symbol, cfg: b.cfg };
    }) as never
  );
};
