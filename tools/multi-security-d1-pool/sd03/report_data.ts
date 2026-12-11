// MSD1-SD03 report data (NON-OFFICIAL, read-only; post-freeze helper, PROTOCOL.md §15). It reads ONLY sealed records of
// this study (selections, slices, CPU replays, chronology, ledger) and analyze.ts's outputs; it evaluates nothing, opens no
// door and reads no price. It (1) verifies analysis/rankings.json against the sealed C24 selection and chronology
// (exit 2 on any difference), (2) collects the per-fold figures the reports quote, (3) computes Gate D2's actual
// phenotype configuration count Σ_{S ⊆ eligible, 1 ≤ |S| ≤ 5} Π_{i∈S} b_i from the sealed C24 banks.
//
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd03/report_data.ts
//
// Writes research/multi-security-d1-pool/security-discovery03/analysis/report-data.json.
/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const repo = path.resolve(import.meta.dirname, '../../..');
const dir = path.join(repo, 'research/multi-security-d1-pool/security-discovery03');
const res = path.join(dir, 'results');
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const SYMBOLS = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB'];
const FOLDS = ['C19', 'C21', 'C23'] as const;
const CUTS = [...FOLDS, 'C24'] as const;
const problems: string[] = [];
const check = (ok: boolean, what: string) => {
  if (!ok) problems.push(what);
};

// every sealed file named by a record must hash as recorded
const verifyRef = (r: { file: string; sha256: string }) =>
  check(sha(path.join(repo, r.file)) === r.sha256, `hash differs: ${r.file}`);

// ----- per cutoff: selection -----
const selection: Record<string, Record<string, unknown>> = {};

for (const c of CUTS) {
  const agg = read(path.join(res, 'selection', `${c}.json`));

  selection[c] = {};
  for (const s of agg.symbols) verifyRef(s);
  check(agg.abstentions.length === 0 || Array.isArray(agg.abstentions), `${c}: abstentions field`);
  for (const sym of SYMBOLS) {
    const f = path.join(res, 'selection', c, `${sym}.json`);
    const d = read(f);
    const bank = d.bank;
    const byLabel = new Map([...d.plainRanking, ...d.ranking].map((r: { label: string }) => [r.label, r]));
    const leader = bank.abstain ? null : (byLabel.get(bank.leader) as Record<string, unknown> | undefined);

    check(bank.abstain || !!leader, `${c} ${sym}: the leader is not in the sealed ranking`);
    const picks = bank.abstain ? [] : bank.picks;
    const ids = new Set(picks.map((p: { id: string }) => p.id));
    const sigs = new Set(picks.map((p: { signature: string }) => p.signature));

    check(ids.size === picks.length && sigs.size === picks.length, `${c} ${sym}: bank picks not distinct`);
    selection[c][sym] = {
      abstain: !!bank.abstain,
      members: d.counts.members,
      qualified: d.counts.qualified,
      plainQualified: d.counts.plainQualified,
      capOnQualified: d.counts.capOnQualified,
      emOnQualified: d.counts.emOnQualified,
      secondary35Qualified: d.counts.secondary35Qualified,
      bankSize: picks.length,
      roles: picks.map((p: { role: string }) => p.role),
      shortfalls: bank.shortfalls.map((x: { role: string }) => x.role),
      picks: picks.map((p: { role: string; label: string; id: string; signature: string }) => {
        const r = byLabel.get(p.label) as Record<string, unknown> | undefined;

        return {
          role: p.role,
          label: p.label,
          id: p.id,
          signature: p.signature,
          cell: r?.cell,
          cap: r?.cap,
          emergency: r?.emergency,
          plain: r?.plainPhenotype,
          centreNet: r?.centreNet,
          centreDd: r?.centreDd,
          centreBdLiq: r?.centreBdLiq,
          centrePlLiq: r?.centrePlLiq,
          lots: r?.lots,
          avgHoldSessions: r?.avgHoldSessions,
          selectRobust: r?.selectRobust,
          selectMedian: r?.selectMedian,
          selectP10: r?.selectP10,
          selectP90Dd: r?.selectP90Dd,
          confirmRobust: r?.confirmRobust,
          confirmP10: r?.confirmP10,
          confirmP90Dd: r?.confirmP90Dd,
          secondary35: r?.secondary35
        };
      }),
      diagnostic: bank.diagnostic.map((x: { label: string; failed: string[] }) => ({
        label: x.label,
        failed: x.failed
      }))
    };
  }
}

// ----- per fold: slices and CPU replays -----
const slices: Record<string, Record<string, unknown>> = {};

for (const c of FOLDS) {
  const agg = read(path.join(res, 'slices', `${c}.json`));

  slices[c] = { window: agg.slice };
  for (const s of agg.symbols) {
    verifyRef(s);
    verifyRef(s.replay);
    const rp = read(path.join(repo, s.replay.file));

    check(
      rp.reconciled === rp.rows.length &&
        rp.mismatches.length === 0 &&
        rp.rows.every((r: { reconciled: boolean }) => r.reconciled),
      `${c} ${s.symbol}: replay not reconciled`
    );
    slices[c][s.symbol] = rp.rows.map(
      (r: { label: string; roles: string[]; legacy: Record<string, unknown>; flat?: Record<string, unknown> }) => ({
        label: r.label,
        roles: r.roles,
        net: r.legacy.net,
        markedDd: r.legacy.markedDd,
        bankedDdLiq: r.legacy.bankedDdLiq,
        principalLossLiq: r.legacy.principalLossLiq,
        threeCaps: r.legacy.threeCaps,
        secondary35: r.legacy.secondary35,
        lots: r.legacy.lots,
        flatNet: (r.flat as { net?: number } | undefined)?.net ?? null
      })
    );
  }
}

// ----- chronology -----
const chronoFile = path.join(res, 'chronology', 'chains.json');
const chrono = read(chronoFile);

for (const s of chrono.slices) verifyRef(s);

const chains: Record<string, unknown[]> = {};

for (const ch of chrono.chains) {
  (chains[ch.symbol] ??= []).push({
    bank: ch.bank,
    convention: ch.convention,
    complete: ch.complete,
    abstained: ch.abstained,
    net: ch.net,
    drawdown: ch.drawdown,
    supported: ch.supported,
    threeCap: ch.threeCap,
    within35: ch.within35,
    continuousBankedDdLiq: ch.continuousBankedDdLiq,
    parts: ch.parts.map((p: Record<string, unknown>) => ({
      fold: p.fold,
      sliceNet: p.sliceNet,
      sliceDd: p.sliceDd,
      sliceBankedDdLiq: p.sliceBankedDdLiq,
      slicePrincipalLossLiq: p.slicePrincipalLossLiq
    })),
    picks: ch.picks
  });
}

// ----- verify analysis/rankings.json against the sealed records -----
const rk = read(path.join(dir, 'analysis', 'rankings.json'));
const sel24 = read(path.join(res, 'selection', 'C24.json'));
const near = (a: unknown, b: unknown) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.005;

check(rk.rows.length === SYMBOLS.length, 'rankings: not 11 rows');
for (const row of rk.rows) {
  const s = selection.C24[row.symbol] as { picks: Record<string, unknown>[] };
  const lead = s.picks.find((p) => p.role === 'robust-leader')!;
  const plainPick = s.picks.find((p) => p.role === 'plain-d1');
  const mine = chains[row.symbol] as Record<string, unknown>[];
  const legacy = mine.find((c) => c.bank === 'fold leader' && c.convention === 'legacy')!;
  const flat = mine.find((c) => c.bank === 'fold leader' && c.convention === 'flat')!;
  const plain = mine.find((c) => c.bank === 'plain-D1')!;
  const L = row.leader;

  check(L.label === sel24.leaders[row.symbol] && L.label === lead.label, `rankings ${row.symbol}: leader label`);
  check(
    L.reconciled === true && Object.values(L.checks).every(Boolean),
    `rankings ${row.symbol}: leader CPU replay not reconciled`
  );
  for (const [k, a, v] of [
    ['robust', L.selection.selectRobust, lead.selectRobust],
    ['selectP50', L.selection.selectMedian, lead.selectMedian],
    ['selectP10', L.selection.selectP10, lead.selectP10],
    ['selectP90Dd', L.selection.selectP90Dd, lead.selectP90Dd],
    ['confirmP10', L.selection.confirmP10, lead.confirmP10],
    ['net (CPU) = sealed centre net', L.net, lead.centreNet],
    ['markedDd (CPU) = sealed centre DD', L.markedDd, lead.centreDd],
    ['chainNet', row.chain.net, legacy.net],
    ['chainDd', row.chain.drawdown, legacy.drawdown],
    ['chainFlatNet', row.chainFlat.net, flat.net],
    ['chainPlainNet', row.chainPlain.net, plain.net]
  ] as const)
    check(near(a, v), `rankings ${row.symbol}: ${k} ${a} ≠ sealed ${v}`);
  if (plainPick) check(near(row.plain?.net, plainPick.centreNet), `rankings ${row.symbol}: plain net`);
  check(L.selection.secondary35 === lead.secondary35, `rankings ${row.symbol}: secondary35`);
  check(row.chain.threeCap === legacy.threeCap, `rankings ${row.symbol}: chainThreeCap`);
  check(L.trades === lead.lots, `rankings ${row.symbol}: trades ${L.trades} ≠ sealed lots ${lead.lots}`);
}

// the ranks themselves, recomputed from the sealed values by the stated rules
const rows = (rk.rows as Record<string, any>[]).map((r) => ({
  symbol: r.symbol,
  trainingRank: r.trainingRank,
  riskQualifiedRank: r.riskQualifiedRank,
  chronologicalRank: r.chronologicalRank,
  robust: r.leader.selection.selectRobust,
  centreNet: r.leader.net,
  secondary35: r.leader.selection.secondary35,
  chainThreeCap: r.chain.threeCap,
  chainComplete: r.chain.complete,
  chainNet: r.chain.net
})) as Record<string, never>[];
const order = (xs: Record<string, never>[], key: (r: Record<string, never>) => number) =>
  [...xs].sort((a, b) => key(b) - key(a)).map((r) => r.symbol as string);
const trainingOrder = order(rows, (r) => r.robust);

trainingOrder.forEach((sym, i) =>
  check(rows.find((r) => r.symbol === sym)!.trainingRank === i + 1, `rankings ${sym}: training rank`)
);
order(
  rows.filter((r) => r.secondary35),
  (r) => r.robust
).forEach((sym, i) =>
  check(rows.find((r) => r.symbol === sym)!.riskQualifiedRank === i + 1, `rankings ${sym}: risk rank`)
);
[...rows]
  .sort((a, b) => Number(b.chainThreeCap) - Number(a.chainThreeCap) || (b.chainNet as number) - (a.chainNet as number))
  .forEach((r, i) => check(r.chronologicalRank === i + 1, `rankings ${r.symbol}: chronological rank`));

// nominal (C24 centre) net rank: report-only, derived from the sealed centre net
const nominalOrder = order(rows, (r) => r.centreNet);

// ----- Gate D2 counts -----
const subsetsSum = (b: number[], kMax = 5) => {
  // Σ over subsets of size 1..kMax of Π b_i (elementary symmetric polynomials e_1..e_kMax)
  const e = [1, ...Array(kMax).fill(0)];

  for (const x of b) for (let k = kMax; k >= 1; k--) e[k] += e[k - 1] * x;
  return { byK: e.slice(1), total: e.slice(1).reduce((a, v) => a + v, 0) };
};
const binom = (n: number, k: number) => {
  let r = 1;

  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};
const eligible = SYMBOLS.filter((s) => !(selection.C24[s] as { abstain: boolean }).abstain);
const b = Object.fromEntries(eligible.map((s) => [s, (selection.C24[s] as { bankSize: number }).bankSize]));
const legacySupported = SYMBOLS.filter(
  (s) =>
    (chains[s] as Record<string, unknown>[]).find((c) => c.bank === 'fold leader' && c.convention === 'legacy')!
      .supported
);
const threeCapSupported = SYMBOLS.filter(
  (s) =>
    (chains[s] as Record<string, unknown>[]).find((c) => c.bank === 'fold leader' && c.convention === 'legacy')!
      .threeCap
);
const subsetCount = (n: number) => [1, 2, 3, 4, 5].map((k) => binom(n, k));
const d2 = {
  eligible,
  bankSizes: b,
  subsets: { byK: subsetCount(eligible.length), total: subsetCount(eligible.length).reduce((a, v) => a + v, 0) },
  configurations: subsetsSum(eligible.map((s) => b[s])),
  referenceThreeEach: subsetsSum(eligible.map(() => 3)),
  plainOnly: subsetsSum(eligible.map(() => 1)),
  legacySupported,
  legacySupportedConfigurations: subsetsSum(legacySupported.map((s) => b[s])),
  threeCapSupported,
  threeCapSupportedConfigurations: subsetsSum(threeCapSupported.map((s) => b[s]))
};

check(
  d2.referenceThreeEach.total === 143_979 || eligible.length !== 11,
  'D2: the 143,979 reference does not reproduce'
);
check(d2.subsets.total === 1_023 || eligible.length !== 11, 'D2: the 1,023 reference does not reproduce');

// ----- ledger -----
const ledger = fs
  .readFileSync(path.join(res, 'ledger.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));
const ends = ledger.filter((e) => e.kind === 'end');
const byStage: Record<string, { jobs: number; hours: number; requested: number; fresh: number; hits: number }> = {};

for (const e of ends) {
  const k =
    e.stage === 'symbol'
      ? `symbol ${e.job.split('-')[1]}`
      : e.stage === 'slice'
        ? `slice ${e.job.split('-')[1]}`
        : e.stage;
  const t = (byStage[k] ??= { jobs: 0, hours: 0, requested: 0, fresh: 0, hits: 0 });

  t.jobs++;
  t.hours += e.wallSeconds / 3600;
  t.requested += e.requested;
  t.fresh += e.fresh;
  t.hits += e.hits;
}
check(
  ends.every((e) => e.outcome === 'complete'),
  'ledger: a non-complete job'
);
check(ledger.filter((e) => e.kind === 'start').length === ends.length, 'ledger: unpaired');

// replicate rounds
const rounds: Record<string, Record<string, boolean[]>> = {};

for (const c of CUTS)
  for (const f of fs.readdirSync(path.join(res, 'rounds', c)).sort()) {
    const [sym, n] = f.replace('.json', '').split('-');
    const r = read(path.join(res, 'rounds', c, f));

    ((rounds[c] ??= {})[sym] ??= [])[Number(n) - 1] = r.fired;
  }

const out = {
  kind: 'MSD1-SD03 report data (read-only; conditional, discovery-informed chronological evidence; development window)',
  t: new Date().toISOString(),
  sources: {
    rankings: { file: 'analysis/rankings.json', sha256: sha(path.join(dir, 'analysis', 'rankings.json')) },
    chronology: { file: 'results/chronology/chains.json', sha256: sha(chronoFile) },
    selectionC24: { file: 'results/selection/C24.json', sha256: sha(path.join(res, 'selection', 'C24.json')) }
  },
  checks: { problems },
  orders: { training: trainingOrder, nominal: nominalOrder },
  selection,
  slices,
  chains,
  rounds,
  ledger: { jobs: ends.length, byStage },
  d2
};

fs.writeFileSync(path.join(dir, 'analysis', 'report-data.json'), JSON.stringify(out, null, 1) + '\n');
console.log(
  JSON.stringify(
    { problems, d2: { ...d2, legacySupportedConfigurations: d2.legacySupportedConfigurations.total } },
    null,
    1
  )
);
if (problems.length) process.exit(2);
