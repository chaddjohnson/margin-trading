// A MINIATURE COMPLETE ORCHESTRATION (the user's Assignment 3 brief §4.4, §5) on synthetic records — no market data, no
// GPU, no later window: the stage planner (plan.ts) driven through C19 → slice → C21 → slice → C23 → slice → sequential →
// C24 → catalog over a simulated record store (sealed / committed sets, round decisions, triggers), with BOTH trigger
// branches (fired at C21 and C24, not at C19 and C23), mirrored main-phase rounds, T7V-phase rounds with and without a T0
// matching round, a commit gate before the trigger, the T7V work and the slice, restart from partial progress
// (idempotent), an unsealed record treated as absent, and the invariants: neither the selection nor any next door opens
// while required T7V work is pending; no later cutoff before its fold is complete; no validation step exists. Then the pure
// stage functions on synthetic records: the selection with the pre-trigger and final T0 references (matching members),
// absent and present T7V, the sequential verdict with an absent fold primary, the catalog (roles kept on dedupe,
// ablations, informed nominees) and the validation interface's refusals.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CutoffKey } from '../context.ts';
import { cutoffKeys } from '../context.ts';
import { type Probe, type Step, nextSteps, rec, sequentialStep } from '../plan.ts';
import type { Phase, RoundDecision, RoundStage } from '../rounds.ts';
import { newL0Cfg, selectionOf } from '../fold.ts';
import { sequentialRecordOf } from '../sequential.ts';
import { catalogOf, ablationsOf } from '../catalog.ts';
import { catalogSubjects, fullAuthorizationErrors, validationReadiness, validationTests } from '../validation.ts';
import { frozenCatalogFile, fullAuthorizationFile, selectionFile } from '../doors.ts';
import { cfgId } from '../space.ts';
import { cfgOfStratum, evidence, nOriginalCfgFixture, sev } from './fixtures.ts';
import type { QEvidence } from '../qualify.ts';

// ----- the simulated record store -----

type Fire = { strata: string[]; t0: boolean; part?: string; tracks: string[] };
// the scripted round outcomes: `${c} ${stage} ${phase} ${k}` → which tracks fire (absent: nothing fires)
const script: Record<string, Fire> = {
  'C19 broad main 1': { strata: ['T1/GDX/clamp'], t0: true, tracks: ['T1'] },
  'C21 broad t7v 1': { strata: ['T7V/V+B'], t0: true, part: 'm1', tracks: ['T7V'] },
  'C24 broad main 1': { strata: ['T5/sma/GDX'], t0: true, tracks: ['T5'] },
  'C24 broad main 2': { strata: ['T5/sma/GDX'], t0: true, tracks: ['T5'] },
  'C24 broad t7v 1': { strata: ['T7V/V'], t0: false, tracks: ['T7V'] },
  'C24 informed t7v 1': { strata: ['T7V/V+A3'], t0: true, part: 'm1', tracks: ['T7V'] }
};
const triggers: Record<CutoffKey, boolean> = { C19: false, C21: true, C23: false, C24: true };

class Store implements Probe {
  sealedSet = new Set<string>();
  committedSet = new Set<string>();
  decisions = new Map<string, RoundDecision>();
  trig = new Map<CutoffKey, boolean>();
  sealed = (f: string) => this.sealedSet.has(f);
  committed = (f: string) => this.committedSet.has(f);
  decision = (c: CutoffKey, s: RoundStage, ph: Phase, k: number) => this.decisions.get(`${c} ${s} ${ph} ${k}`) ?? null;
  triggerRun = (c: CutoffKey) => (this.trig.has(c) ? this.trig.get(c)! : null);
  run(step: Step) {
    if (step.args[0] === 'round') {
      const [, , c, , s, , ph, , k] = step.args as [
        string,
        string,
        CutoffKey,
        string,
        RoundStage,
        string,
        Phase,
        string,
        string
      ];
      const f = script[`${c} ${s} ${ph} ${k}`];
      const jobs = f ? f.tracks.map((t) => ({ track: t, part: `r${k}`, strata: f.strata, replicates: [1] })) : [];

      if (f?.t0) jobs.unshift({ track: 'T0', part: f.part ?? `r${k}`, strata: ['T0/r2-neither'], replicates: [1] });
      this.decisions.set(`${c} ${s} ${ph} ${k}`, {
        kind: 'd1dp-campaign replicate round decision',
        cutoff: c,
        stage: s,
        phase: ph,
        k: Number(k),
        rule: '',
        threshold: 0.02,
        strata: (f?.strata ?? ['none']).map((x) => ({ stratum: x, fired: Boolean(f) })) as never,
        t0: { runs: Boolean(f?.t0), part: f?.t0 ? (f.part ?? `r${k}`) : null, reason: '', replicates: [] },
        jobs: jobs as never
      });
    }
    if (step.args[0] === 't7v-trigger') this.trig.set(step.args[2] as CutoffKey, triggers[step.args[2] as CutoffKey]);
    this.sealedSet.add(step.record);
  }
  commitAll() {
    for (const f of this.sealedSet) this.committedSet.add(f);
  }
}

// drive the planner like the orchestrator: run every runnable step, commit when asked, until the cutoff is done
const drive = (st: Store, c: CutoffKey, log: string[], o: { stopAfter?: number } = {}) => {
  for (let guard = 0; guard < 500; guard++) {
    const n = nextSteps(st, c);

    if (n.done) return true;

    const seq = sequentialStep(st);

    if (c === 'C24' && seq) {
      log.push(seq.id);
      st.run(seq);
      continue;
    }
    if (!n.steps.length) {
      assert.ok(n.commit.length, `${c}: stuck — ${n.blocked}`);
      log.push(`commit ${n.commit.length}`);
      st.commitAll();
      continue;
    }
    for (const s of n.steps) {
      if (o.stopAfter !== undefined && log.length >= o.stopAfter) return false;
      log.push(s.id);
      st.run(s);
    }
  }
  throw new Error(
    `the planner did not converge at ${c}: last ${JSON.stringify(log.slice(-6))} next ${JSON.stringify(nextSteps(st, c))}`
  );
};

describe('the stage planner end to end (synthetic store)', () => {
  const st = new Store();
  const log: string[] = [];

  it('C19 … C24 complete in the frozen order with both trigger branches', () => {
    for (const c of cutoffKeys) {
      if (c === 'C24') {
        // the sequential verdict needs C23's committed slice, and C24 is blocked until it is committed
        assert.equal(nextSteps(st, 'C24').blocked, 'the sequential verdict is not sealed and committed');
      }
      assert.equal(drive(st, c, log), true);
    }
    assert.ok(st.committed(rec.catalog));
    assert.ok(!log.some((x) => /validat|FULL/.test(x)), 'no validation step exists in Assignment 3');
  });

  const at = (id: string) => log.indexOf(id);

  it('the trigger follows every main qualification and precedes T7V work and the selection; the selection precedes the slice', () => {
    for (const c of cutoffKeys) {
      const trig = at(`${c} t7v-trigger`);

      assert.ok(trig > 0);
      for (const t of ['T0', 'T1', 'T1V', 'T3', 'T4', 'T5', 'T6', 'T7'])
        assert.ok(at(`${c} qualify ${t}`) < trig, `${c} ${t}`);
      assert.ok(trig < at(`${c} select`));
      if (c !== 'C24') assert.ok(at(`${c} select`) < at(`${c} slice`));
      const t7vSteps = log.filter((x) => x.startsWith(`${c} `) && x.includes('T7V'));

      if (triggers[c]) {
        assert.ok(t7vSteps.length > 0);
        for (const x of t7vSteps) assert.ok(at(x) > trig && at(x) < at(`${c} select`), `${x} outside trigger → select`);
      } else assert.deepEqual(t7vSteps, [], `${c}: T7V work without a fired trigger`);
    }
  });

  it('T0 matching rounds and their qualification run only where a T7V round was not yet run by T0', () => {
    assert.ok(at('C21 search T0 broad m1') > at('C21 t7v-trigger'));
    assert.ok(at('C21 qualify T0 match') > at('C21 qualify T0') && at('C21 qualify T0 match') < at('C21 select'));
    assert.equal(at('C24 search T0 broad m1'), -1, 'C24: T0 had run broad round 1 in the main phase');
    assert.ok(at('C24 search T0 informed m1') > 0, 'C24: T0 had not run informed round 1');
    assert.ok(at('C24 qualify T0 match') < at('C24 select'));
    assert.equal(at('C19 qualify T0 match'), -1);
  });

  it('the cutoffs never interleave; C24 starts after the sequential verdict; informed lanes only at C24', () => {
    for (let i = 1; i < cutoffKeys.length; i++) {
      const firstOfNext = log.findIndex((x) => x.startsWith(`${cutoffKeys[i]} `));

      assert.ok(firstOfNext > at(`${cutoffKeys[i - 1]} ${cutoffKeys[i - 1] === 'C24' ? 'select' : 'slice'}`));
    }
    assert.ok(at('sequential') > at('C23 slice') && at('sequential') < log.findIndex((x) => x.startsWith('C24 ')));
    assert.ok(!log.some((x) => /^C(19|21|23) .*informed/.test(x)));
    assert.ok(at('catalog') > at('C24 select'));
  });

  it('restart from partial progress is idempotent; an unsealed record counts as absent', () => {
    const a = new Store();
    const la: string[] = [];

    drive(a, 'C19', la, { stopAfter: 9 });

    const n1 = nextSteps(a, 'C19');
    const n2 = nextSteps(a, 'C19');

    assert.deepEqual(n1, n2, 'the planner is a pure function of the store');
    assert.ok(
      n1.steps.every((s) => !la.includes(s.id)),
      'no completed step is proposed again'
    );

    const b = new Store();

    b.run({ id: 'x', evaluates: true, args: [], record: rec.search('C19-T1-broad-base') });
    b.sealedSet.delete(rec.search('C19-T1-broad-base')); // written but never sealed
    assert.ok(nextSteps(b, 'C19').steps.some((s) => s.id === 'C19 search T1 broad base'));
  });

  it('later cutoffs are blocked until the previous slice is sealed AND committed', () => {
    const s = new Store();

    assert.match(nextSteps(s, 'C21').blocked!, /C19's slice/);
    s.sealedSet.add(rec.slice('C19'));
    assert.match(nextSteps(s, 'C21').blocked!, /C19's slice/);
    assert.deepEqual(nextSteps(s, 'C21').commit, [rec.slice('C19')]);
  });
});

// ----- the pure stage functions on synthetic records -----

const nOrig = (cut = 'C19') =>
  evidence(
    'control',
    'control',
    0,
    { robust: 100_000, p90: 5000 },
    { pick: 'N/original', cfg: nOriginalCfgFixture(), stage: 'control' as never }
  );
const qual = (track: string, rows: QEvidence[]) => ({
  track: track as never,
  part: 'main' as const,
  file: `q/${track}`,
  sha256: 'x',
  rows
});

describe('the selection with the pre-trigger and final T0 references (pure)', () => {
  const t0a = evidence('T0', 'T0/r2-both-stops', 1, { robust: 101_000, p90: 5000, cp90: 5000 });
  const t0match = evidence('T0', 'T0/r2-GDX-stop', 2, { robust: 104_000, p90: 6000, cp90: 6500 });
  const others = ['T1', 'T1V', 'T3', 'T4', 'T5', 'T6', 'T7'].map((t, i) =>
    qual(t, [
      evidence(
        t,
        (
          {
            T1: 'T1/both/clamp',
            T1V: 'T1V/both/ret',
            T3: 'T3/both',
            T4: 'T4/adaptive/both',
            T5: 'T5/sma/both',
            T6: 'T6/cooldown/both',
            T7: 'T7/A1+B'
          } as Record<string, string>
        )[t]!,
        10 + i,
        { robust: 99_000, p90: 3000 + i, cp90: 4000 }
      )
    ])
  );
  const t7v = qual('T7V', [evidence('T7V', 'T7V/V+A3', 30, { robust: 99_500, p90: 2000, cp90: 4500 })]);

  it('T7V triggered with a matching round: the final reference = the strongest over main ∪ match; both recorded; T7V selected against the final', () => {
    const s = selectionOf({
      c: 'C21',
      evidence: [qual('T0', [t0a, nOrig()]), ...others, t7v, { ...qual('T0', [t0match]), part: 'match' }],
      trigger: { run: true, reason: 'fired', reference: { id: t0a.id } as never, file: 't', sha256: 'y' }
    });

    assert.equal(s.t0ReferencePreTrigger!.id, t0a.id);
    assert.equal(s.t0Reference!.id, t0match.id);
    assert.equal(s.t0ReferenceChanged, true);
    assert.ok('T7V' in s.primaries);
    // Q7 against the final reference's confirmation p90 (6,500): T7V's 4,500 passes; 95 % of 104,000 = 98,800 ≤ 99,500
    assert.equal(s.primaries.T7V, t7v.rows[0]!.id);
    assert.ok(s.sensitivityPreTriggerReference);
    assert.ok(s.subjects.some((x) => x.roles.includes('T0 reference (pre-trigger)')));
  });

  it('T7V not triggered: absent from the primaries, recorded as not run; T7V evidence without a trigger is refused', () => {
    const s = selectionOf({
      c: 'C19',
      evidence: [qual('T0', [t0a, nOrig()]), ...others],
      trigger: { run: false, reason: 'no eligible', reference: { id: t0a.id } as never, file: 't', sha256: 'y' }
    });

    assert.ok(!('T7V' in s.primaries));
    assert.deepEqual(
      s.notRun.map((x) => x.track),
      ['T7V']
    );
    assert.throws(
      () =>
        selectionOf({
          c: 'C19',
          evidence: [qual('T0', [t0a, nOrig()]), ...others, t7v],
          trigger: { run: false, reason: '', reference: { id: t0a.id } as never, file: 't', sha256: 'y' }
        }),
      /without a fired trigger/
    );
    assert.throws(
      () =>
        selectionOf({
          c: 'C19',
          evidence: [qual('T0', [t0a, nOrig()]), ...others],
          trigger: { run: true, reason: '', reference: { id: t0a.id } as never, file: 't', sha256: 'y' }
        }),
      /qualification is missing/
    );
  });

  it('a pre-trigger reference that differs from the sealed trigger’s is refused (no silent replacement)', () => {
    assert.throws(
      () =>
        selectionOf({
          c: 'C19',
          evidence: [qual('T0', [t0a, nOrig()]), ...others],
          trigger: { run: false, reason: '', reference: { id: 'other' } as never, file: 't', sha256: 'y' }
        }),
      /pre-trigger T0 reference differs/
    );
  });

  it('no qualified T0 member: no reference, every track "no qualifying improvement" (fail closed)', () => {
    const bad = evidence('T0', 'T0/r2-neither', 5, { robust: 1, p90: 1, q16: false });
    const s = selectionOf({
      c: 'C19',
      evidence: [qual('T0', [bad, nOrig()]), ...others],
      trigger: { run: false, reason: '', reference: null, file: 't', sha256: 'y' }
    });

    assert.equal(s.t0Reference, null);
    assert.ok(Object.values(s.primaries).every((p) => p === null));
  });
});

describe('the sequential verdict (pure; P5-NS chain)', () => {
  const row = (id: string, net: number, d1: number | null) => ({
    label: id,
    id,
    boundary: '2019-12-31',
    boundaryEquity: 50_000,
    sliceNet: net,
    sliceDd: 10_000,
    closes: [{ date: '2020-01-02', equity: 50_000 + net }],
    lots: [],
    roles: id === 'norig' ? ['control N/original'] : [],
    d1: { worstD1PrincipalLossMarked: d1, worstD1Realized: d1 === null ? null : -d1 }
  });
  const view = (primaries: Record<string, string | null>, run: boolean) => ({
    cutoff: 'C19' as const,
    primaries,
    t0Reference: { id: 't0' },
    t0: { primary: { primary: { id: 't0' } }, roles: {} },
    tracks: {},
    notRun: [],
    trigger: { run, reason: run ? 'fired' : 'not eligible' }
  });

  it('supported only with a primary at every fold; an absent T7V fold is labelled, never fabricated', () => {
    const rows = [row('a', 10_000, 3000), row('t0', 8_000, 4000), row('v', 9_000, 2000), row('norig', 7_000, 5000)];
    const sels = [
      view({ T1: 'a', T7V: null }, false),
      view({ T1: 'a', T7V: 'v' }, true),
      view({ T1: 'a', T7V: 'v' }, true)
    ];
    const r = sequentialRecordOf(sels as never, [{ rows }, { rows }, { rows }] as never);
    const T1 = r.procedures.find((p) => p.track === 'T1')!;
    const T7V = r.procedures.find((p) => p.track === 'T7V')!;
    const T3 = r.procedures.find((p) => p.track === 'T3')!;

    assert.equal(T1.supported, true);
    assert.equal(T1.net, 30_000);
    assert.deepEqual(
      T1.d1VsT0.map((x) => x.difference),
      [-1000, -1000, -1000]
    );
    assert.equal(T7V.supported, false);
    assert.match(T7V.label, /not independently chronologically supported \(conditional track absent at C19\)/);
    assert.match(T7V.absent[0]!.reason, /not triggered at C19/);
    assert.match(T3.verdict, /chronologically incomplete/);
  });

  it('a negative sequential net is "unsupported"', () => {
    const rows = [row('a', -1000, 3000), row('t0', 8_000, 4000), row('norig', 7_000, 5000)];
    const r = sequentialRecordOf(
      [view({ T1: 'a' }, false), view({ T1: 'a' }, false), view({ T1: 'a' }, false)] as never,
      [{ rows }, { rows }, { rows }] as never
    );

    assert.match(r.procedures.find((p) => p.track === 'T1')!.verdict, /^unsupported/);
  });
});

describe('the frozen catalog (pure) and the validation interface', () => {
  const t1 = evidence('T1', 'T1/both/clamp', 40, { robust: 99_000, p90: 3000, cp90: 4000 });
  const t1inf = evidence('T1', 'T1/GDX/clamp', 41, { robust: 98_000, p90: 3100, cp90: 4000 }, { stage: 'informed' });
  const t0 = evidence('T0', 'T0/r2-both-stops', 42, { robust: 100_000, p90: 5000, cp90: 5000 });
  const fold = evidence('T3', 'T3/both', 43, { robust: 90_000, p90: 2500, cp90: 3000 });
  const n0 = nOrig();
  const nl0 = evidence(
    'control',
    'control',
    0,
    { robust: 95_000, p90: 5000 },
    { pick: 'New L0', cfg: newL0Cfg(), stage: 'control' as never }
  );
  const c24 = {
    cutoff: 'C24' as const,
    qualification: [],
    t0Reference: sev(t0),
    t0ReferencePreTrigger: sev(t0),
    t0: { primary: { primary: { id: t0.id } as never }, roles: { 'robust-profit': { id: t0.id } as never } },
    tracks: {
      T1: {
        primary: { primary: { id: t1.id } as never },
        roles: { balanced: { id: t1.id } as never },
        pareto: { conventional: [], risk: [] }
      }
    },
    trigger: { run: false, reason: '' },
    subjects: []
  };
  const foldSel = {
    ...c24,
    cutoff: 'C19' as const,
    tracks: {
      T3: { primary: { primary: { id: fold.id } as never }, roles: {}, pareto: { conventional: [], risk: [] } }
    }
  };
  const ev = (c: CutoffKey) =>
    c === 'C24'
      ? [{ file: 'q', sha256: 'h', rows: [t1, t1inf, t0, n0, nl0] }]
      : [{ file: 'q19', sha256: 'h19', rows: [fold, t0, n0] }];

  it('members: primaries, roles, informed nominees, fold primaries and controls; identities deduplicated with every role kept', () => {
    const cat = catalogOf(c24 as never, [foldSel as never], ev);
    const byId = new Map(cat.members.map((m) => [m.id, m]));

    assert.ok(
      byId.get(t1.id)!.roles.includes('C24 primary T1') && byId.get(t1.id)!.roles.includes('C24 role T1/balanced')
    );
    assert.ok(byId.get(t1inf.id)!.roles.some((r) => r.startsWith('informed nominee T1')));
    assert.ok(byId.get(fold.id)!.roles.includes('fold primary C19 T3'));
    assert.ok(
      byId.get(t0.id)!.roles.includes('control: C24 T0 reference (final)') &&
        byId.get(t0.id)!.roles.includes('fold T0 reference C19')
    );
    assert.ok(byId.get(n0.id)!.roles.includes('control: N/original'));
    assert.ok([...byId.keys()].some((id) => byId.get(id)!.roles.some((r) => r.startsWith('control: New L0'))));
    assert.equal(new Set(cat.members.map((m) => m.id)).size, cat.members.length);
    // ablations only for members with RC 3 / T1V mechanisms: T1 (raw A1 on both books) → 2 single + all-OFF
    assert.equal(cat.ablations.filter((a) => a.of === t1.id).length, 3);
    assert.equal(cat.ablations.filter((a) => a.of === t0.id).length, 0);
    assert.ok(cat.ablations.every((a) => a.id === cfgId(a.cfg)));
  });

  it("an ablation's all-OFF variant is RC 3-free and keeps every other parameter", () => {
    const cfg = cfgOfStratum('T7V/V+A3+B', 3);
    const ab = ablationsOf(cfg);
    const all = ab.find((a) => a.which.startsWith('all new'))!;

    assert.ok(ab.length >= 4);
    assert.notEqual((all.cfg.controls as { version?: number } | null)?.version, 3);
    assert.deepEqual(all.cfg.d1, cfg.d1);
  });

  it('a member without sealed evidence is refused (fail closed)', () => {
    assert.throws(
      () =>
        catalogOf(
          { ...c24, tracks: { T1: { ...c24.tracks.T1, roles: { balanced: { id: 'ghost' } } } } } as never,
          [],
          ev
        ),
      /no sealed qualification evidence/
    );
  });

  it('the validation consumes the catalog but refuses without the FULL authorization (Assignment 4)', () => {
    const subs = catalogSubjects({
      members: [{ id: t1.id, label: 'x', roles: ['C24 primary T1'], cfg: t1.cfg, origins: [{ track: 'T1' }] }]
    });

    assert.equal(subs[0]!.id, t1.id);
    assert.throws(
      () => catalogSubjects({ members: [{ id: 'wrong', label: 'x', roles: [], cfg: t1.cfg, origins: [] }] }),
      /does not reproduce/
    );
    assert.deepEqual(validationTests({ sliceNet: 1, sliceDd: 35_000, wholeDd: 35_000.01 }), {
      V1: true,
      V2: true,
      V3: false
    });

    const files = new Set([selectionFile('C24'), frozenCatalogFile]);
    const r = validationReadiness({
      sealed: (f) => files.has(f),
      committed: (f) => files.has(f),
      exists: (f) => files.has(f),
      sha256: () => 'h',
      read: () => ({}) as never
    });

    assert.equal(r.ready, false);
    assert.ok(r.blockers.some((b) => b.includes('FULL-authorization.json does not exist')));
    assert.ok(
      fullAuthorizationErrors({ kind: 'x', schema: 1, assignment: 3, once: true } as never, {
        sealed: () => true,
        committed: () => true,
        exists: () => false,
        sha256: () => 'h',
        read: () => ({}) as never
      }).includes('assignment ≠ 4 (the formal validation is Assignment 4)')
    );
    void fullAuthorizationFile;
  });
});
