// MSD1-SD04 banks (brief §2 G2; PROTOCOL.md §4): the sealed SD03 per-cutoff banks, read-only. A cutoff's bank of a symbol
// is the list of DISTINCT qualified members of SD03's selection record results/selection/<C>.json (`banks.<S>.picks`, in
// pick order; a member holding several roles would appear once with all its roles), each joined by its label to the sealed
// evidence of results/selection/<C>/<S>.json. Diagnostic (non-qualified) seeds are not bank members. Every file is
// verified sealed (mode 0444) and equal to its sha256 in SD03's seals.jsonl BEFORE it is parsed; any difference stops.
// No member is pruned, merged or substituted; identical EVALUATION SUBJECTS are deduplicated later by canonical pool id.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { type Cfg, isPlainCfg } from '../multi-security-d1-pool-sd03/space.ts';
import { type CutoffKey, SYMBOLS, type Sym, cutoffKeys, sd03Dir } from './context.ts';

export interface BankMember {
  cutoff: CutoffKey;
  symbol: Sym;
  index: number; // position in the bank (pick order)
  label: string;
  id: string; // SD03 configuration id (A01 id + .h<days> / .e1)
  roles: string[];
  plain: boolean; // SD03 isPlainCfg: family A, no gate, cap OFF, emergency OFF
  cap: number | null;
  em: boolean;
  cfg: Cfg;
  centreNet: number; // SD03's sealed C-door centre (one-symbol door; identity reference for the pilot)
  centreDd: number;
  selectRobust: number;
}

export type Banks = Record<Sym, BankMember[]>;

const sha256 = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let sealIndex: Map<string, string> | null = null;
const sd03Seals = () => {
  if (!sealIndex) {
    sealIndex = new Map();
    for (const l of fs
      .readFileSync(path.join(sd03Dir, 'results', 'seals.jsonl'), 'utf8')
      .trim()
      .split('\n')) {
      const s = JSON.parse(l) as { file: string; sha256: string };

      sealIndex.set(s.file, s.sha256);
    }
  }
  return sealIndex;
};

export const sd03SelectionFile = (c: CutoffKey) => path.join(sd03Dir, 'results', 'selection', `${c}.json`);
export const sd03SymbolFile = (c: CutoffKey, s: Sym) => path.join(sd03Dir, 'results', 'selection', c, `${s}.json`);

// read a sealed SD03 record after verifying its mode and its sealed sha256 (store-encoded non-finite numbers decoded)
export const readSd03Sealed = <T>(file: string): T => {
  const r = path.relative(path.resolve(sd03Dir, '../../..'), file);
  const want = sd03Seals().get(r);

  if (!want) throw new Error(`${r} is not in SD03's seals.jsonl`);
  if ((fs.statSync(file).mode & 0o222) !== 0) throw new Error(`${r} is writable: not sealed`);
  if (sha256(file) !== want) throw new Error(`${r} differs from its sealed sha256 ${want.slice(0, 12)}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'), (_k, v) =>
    v === '__Inf' ? Infinity : v === '__-Inf' ? -Infinity : v === '__NaN' ? NaN : v
  ) as T;
};

interface Sd03Selection {
  cutoff: string;
  banks: Record<string, { picks: { role: string; label: string; id: string }[] }>;
  abstentions: unknown[];
}
interface Sd03Subject {
  label: string;
  id: string;
  qualified: boolean;
  plainPhenotype: boolean;
  cap: number | null;
  emergency: boolean;
  cfg: Cfg;
  centre: { net: number; dd: number };
  select: { robust: number };
}

const cache = new Map<CutoffKey, Banks>();

export const banksOf = (c: CutoffKey): Banks => {
  if (!cutoffKeys.includes(c)) throw new Error(`unknown cutoff ${c}`);

  const hit = cache.get(c);

  if (hit) return hit;

  const sel = readSd03Sealed<Sd03Selection>(sd03SelectionFile(c));

  if (sel.cutoff !== c) throw new Error(`SD03 selection ${c} names cutoff ${sel.cutoff}`);

  const out = {} as Banks;

  for (const s of SYMBOLS) {
    const picks = sel.banks[s]?.picks ?? [];

    if (!picks.length) throw new Error(`${c} ${s}: SD03 bank is empty (an abstention is never padded)`);

    const subjects = new Map(
      readSd03Sealed<{ subjects: Sd03Subject[] }>(sd03SymbolFile(c, s)).subjects.map((x) => [x.label, x])
    );
    const members: BankMember[] = [];

    for (const p of picks) {
      const prev = members.find((m) => m.label === p.label);

      if (prev) {
        prev.roles.push(p.role);
        continue;
      }

      const e = subjects.get(p.label);

      if (!e) throw new Error(`${c} ${s}: pick ${p.label} has no sealed evidence`);
      if (!e.qualified) throw new Error(`${c} ${s}: pick ${p.label} is not qualified`);
      if (e.id !== p.id) throw new Error(`${c} ${s}: pick ${p.label} id ${p.id} ≠ evidence ${e.id}`);
      if (isPlainCfg(e.cfg) !== e.plainPhenotype) throw new Error(`${c} ${s}: ${p.label} plain flag differs`);
      members.push({
        cutoff: c,
        symbol: s,
        index: members.length,
        label: p.label,
        id: e.id,
        roles: [p.role],
        plain: e.plainPhenotype,
        cap: e.cfg.sd3.cap,
        em: e.cfg.sd3.em,
        cfg: e.cfg,
        centreNet: e.centre.net,
        centreDd: e.centre.dd,
        selectRobust: e.select.robust
      });
    }
    if (new Set(members.map((m) => m.id)).size !== members.length)
      throw new Error(`${c} ${s}: two bank members share an SD03 configuration id`);
    out[s] = members;
  }
  cache.set(c, out);
  return out;
};

export const bankSizes = (c: CutoffKey) =>
  Object.fromEntries(SYMBOLS.map((s) => [s, banksOf(c)[s].length])) as Record<Sym, number>;
