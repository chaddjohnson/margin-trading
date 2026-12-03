// N/emergency (2026-12-03) on real data through the runner's own path (the shared manual-evaluation plan and door, the
// research-window reference, the bridge), against the command line's committed runs
// (docs/integrations/2026-12-03-n-emergency/evidence/cli/*/summary.json, `npm run manual-eval -- --subject "N/emergency"`):
// the period table AND the emergency ledger (every exit FUNDED or VIRTUAL ONLY, every restriction) agree field by field;
// the research window verifies against the sealed study row (its row signature included) and the recovered study
// ledger; the November chronology; an endpoint inside the episode leaves the restriction open; a later continuous
// reporting window restricts the ledger without changing the run. Skipped without data/VGT and data/GDX.
import './repo-cwd.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

import { type ManualRunPlan, openPlanDoor, planManualRun, researchPlan } from '../../../src/manual-eval/execute.ts';
import type { Door } from '../../../src/vg-d1-growth-joint/data.ts';
import { replayCandidate } from '../runner/portfolio-bridge.ts';
import { readCatalog } from '../runner/portfolio-catalog-read.ts';
import { compareLedgers } from '../runner/portfolio-ledgers.ts';
import { validateEvents } from '../shared/validate-events.ts';
import { hasData, REPO } from './portfolio-env.ts';

const RID = `PR-${'0'.repeat(64)}`;
const CLI = 'docs/integrations/2026-12-03-n-emergency/evidence/cli';
const cliOf = (dir: string) =>
  JSON.parse(readFileSync(join(REPO, CLI, dir, 'summary.json'), 'utf8')) as { periods: unknown[]; emergency: { ledger: unknown; reporting: unknown }; engine: { net: number; dd: number; lots: number } };

describe.skipIf(!hasData)('N/emergency: the CLI and Strategy Lab agree; the sealed study row is reproduced', () => {
  const catalog = readCatalog(REPO);
  const entry = catalog.candidates.find((c) => c.id === 'n-emergency')!;
  const research = researchPlan();
  let full: Door;
  let ref: ReturnType<typeof replayCandidate>;
  const run = async (p: ManualRunPlan) =>
    replayCandidate(await openPlanDoor(p, 'Strategy Lab N/emergency test (read-only)'), entry, RID, {
      plan: p,
      reference: { evaluation: ref.evaluation, parity: ref.metrics.parity }
    });

  beforeAll(async () => {
    full = await openPlanDoor(research, 'Strategy Lab N/emergency test (read-only)');
    ref = replayCandidate(full, entry, RID, { plan: research });
  }, 240_000);

  it('research window: verified against the sealed study row (incl. its row signature) and the recovered study ledger', () => {
    const m = ref.metrics;
    expect(m.parity.checks.filter((c) => !c.pass)).toEqual([]);
    expect(m.parity.status).toBe('verified');
    expect(m.parity.checks.some((c) => c.field.startsWith('D1GEP row signature') && c.pass)).toBe(true);
    expect([m.full.net, m.full.minuteDd.usd, m.validation!.net, m.development!.net]).toEqual([481378.6, 21550.66, 93347.58, 388031.02]);
    for (const l of compareLedgers(REPO, entry, ref)) expect({ ledger: l.ledger, problems: l.problems }).toEqual({ ledger: l.ledger, problems: [] });
    const cli = cliOf('n-emergency-research');
    expect(m.periods).toEqual(cli.periods);
    expect(m.emergency!.ledger).toEqual(cli.emergency.ledger);
    expect(m.emergency!.reporting).toEqual(cli.emergency.reporting);
    expect(m.emergency!.status).toBe(entry.status!.text);
  });

  it('through 2026-12-01 (continuous): the CLI’s period table and emergency ledger field by field; lots 40 and 45; the November chronology', async () => {
    const a = await run(planManualRun({ mode: 'custom', from: '2016-01-04', to: '2026-12-01', execution: 'continuous' }, 'continuous'));
    const cli = cliOf('n-emergency-through-2026-12-01');
    expect(a.metrics.periods).toEqual(cli.periods);
    expect(a.metrics.emergency!.ledger).toEqual(cli.emergency.ledger);
    expect(a.metrics.emergency!.reporting).toEqual(cli.emergency.reporting);
    expect([a.metrics.full.net, a.metrics.full.minuteDd.usd, a.metrics.full.positions]).toEqual([482155.86, 21550.66, 46]);
    expect(a.metrics.trajectory).toMatchObject({ identical: true, researchParity: 'verified' });
    const pos = (lot: number) => a.positions.find((p) => p.lot === lot)!;
    expect([pos(40).exitReason, Math.round(pos(40).net * 100) / 100]).toEqual(['emergency stop gap', -10436.07]);
    expect([pos(45).exitReason, Math.round(pos(45).net * 100) / 100, pos(45).fills.at(-1)!.t]).toEqual(['emergency stop', -9750, '2026-11-18T14:36:00Z']);
    const L = a.metrics.emergency!.ledger;
    expect(L.exits.map((x) => [x.trade, x.scope, x.lot])).toEqual([
      [27, 'virtual', null],
      [43, 'funded', 40],
      [48, 'funded', 45]
    ]);
    const nov = L.episodes.at(-1)!;
    expect([nov.armed.date, nov.armed.scope, nov.refusals.map((r) => r.date), nov.released?.date, nov.released?.eligibleFrom]).toEqual([
      '2026-11-18',
      'funded',
      ['2026-11-19', '2026-11-20', '2026-11-23'],
      '2026-11-23',
      '2026-11-24'
    ]);
    // the funded emergency exits are executed exit events; a virtual-only exit is never a chart fill
    expect(a.events.filter((e) => e.kind === 'executed_exit' && /emergency stop/.test(e.reason ?? ''))).toHaveLength(2);
    expect(validateEvents(a.events, RID, entry.symbols)).toEqual([]);
  });

  it('an endpoint inside the November episode leaves the restriction open; a later reporting window restricts the ledger only', async () => {
    const a = await run(planManualRun({ mode: 'custom', from: '2016-01-04', to: '2026-11-20', execution: 'continuous' }, 'continuous'));
    expect(a.metrics.emergency!.ledger).toEqual(cliOf('n-emergency-through-2026-11-20').emergency.ledger);
    const nov = a.metrics.emergency!.ledger.episodes.at(-1)!;
    expect(nov.released).toBeNull();
    expect(nov.openAtEnd).toMatchObject({ date: '2026-11-20', ageSessions: 2 });
    const b = await run(planManualRun({ mode: 'custom', from: '2026-11-02', to: '2026-12-01', execution: 'continuous' }, 'continuous'));
    const cli = cliOf('n-emergency-2026-11-02-2026-12-01-continuous');
    expect(b.metrics.periods).toEqual(cli.periods);
    expect(b.metrics.emergency!.reporting).toEqual(cli.emergency.reporting);
    expect(b.metrics.emergency!.reporting.window).toEqual({ from: '2026-11-02', to: '2026-12-01' });
    expect(b.metrics.emergency!.reporting.counts).toMatchObject({ emergencyExits: 1, funded: 1, virtualOnly: 0, refusedSessions: 3, releases: 1 });
    expect(b.metrics.emergency!.ledger.counts.emergencyExits).toBe(3); // the whole run is unchanged
  });
});
