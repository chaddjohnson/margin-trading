// gpu-phase14 amendment A1 (NON-OFFICIAL diagnostic, purpose parity-test, the CPU reference only; inside the training-only
// sandbox): replays the subjects of the attempt-1 pool parity run D24-c5-common (chains/parity.sh: --door D24 --symbols
// COPX,DE,DIS,GDX,ITB --mode off --cap common --subjects 1000 --options base,cost10 --label CR24A) and lists every other
// book's decision at the instant of a cap exit, with whether the cap exit was FUNDED (the capped lot held the slot) and the
// decision's funding outcome (the CPU funding log, which the GPU output does not carry). The GPU census of that run counted
// 8 such decisions, 4 refused; CA's check expected all refused. Output: JSON on stdout.
//   GPU_POLICY_PURPOSE=parity-test tools/d1-cap-cooldown/sandbox.sh node --no-maglev --experimental-transform-types \
//     tools/gpu-phase14/cap-same-instant.ts > <json>
if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('cap-same-instant: GPU_POLICY_PURPOSE=parity-test is required');
const { resolvePoolDoor } = await import('../../src/gpu-phase14/poolDoorSpec.ts');
const { randomCappedPoolSubjects } = await import('../../src/gpu-phase14/poolSubjects.ts');
const { topologyOf } = await import('../../src/d1-pools/topology.ts');
const { runPoolCandidate } = await import('../../src/d1-pools/evaluate.ts');
const { CAP_REASON } = await import('../../src/d1-hold-cap/config.ts');
const { engineRuntime } = await import('../../src/gpu-backend/runtime.ts');

const door = await resolvePoolDoor({ kind: 'pool-market', name: 'D24', symbols: ['DE', 'DIS', 'GDX', 'ITB', 'IYT'] }, 'gpu-phase14 CA same-instant diagnostic');
const topology = topologyOf(door.symbols, undefined);
const opts: Record<string, object> = { base: {}, cost10: { friction: { costBps: 10 } } };
const tally = { decisions: 0, refused: 0, fundedExit: 0, fundedExitRefused: 0, virtualExit: 0, virtualExitRefused: 0 };
const cases: unknown[] = [];

for (const name of ['base', 'cost10']) {
  const subs = randomCappedPoolSubjects(topology, 1000, `PARITY-CR24A-${name}`, 'off', 'common', 0);

  for (const s of subs) {
    const x = runPoolCandidate(door, s.cand, opts[name], true);
    const lots = new Map<string, { s: number; t: number }>();

    for (const l of x.result.lots) lots.set(`${l.book}#${l.trade?.id}`, l as never);
    for (const b of x.books) {
      if (s.cand.cap?.books[b.book]?.mode !== 'on') continue;
      for (const tr of b.trades) {
        const f = tr.fills.at(-1);

        if (!f || tr.open || f.reason !== CAP_REASON) continue;
        const funded = lots.has(`${b.book}#${tr.id}`);

        for (const o of x.books) {
          if (o.book === b.book) continue;
          for (const d of o.trades) {
            if (d.dT !== f.t) continue;
            const granted = lots.has(`${o.book}#${d.id}`);
            const fr = x.result.funding.find((u) => u.book === o.book && u.trade === d.id);

            tally.decisions++;
            if (!granted) tally.refused++;
            if (funded) {
              tally.fundedExit++;
              if (!granted) tally.fundedExitRefused++;
            } else {
              tally.virtualExit++;
              if (!granted) tally.virtualExitRefused++;
            }
            const holder = x.result.lots.find((l) => l.entryT <= f.t && (l.open || l.fills.at(-1)!.t >= f.t));

            cases.push({
              subject: s.key,
              options: name,
              cappedBook: b.book,
              capDays: (s.cand.cap!.books[b.book] as { days?: number }).days,
              capExit: door.dates[f.s],
              capExitT: f.t,
              capExitFunded: funded,
              decidingBook: o.book,
              decisionT: d.dT,
              funding: fr ? { outcome: fr.outcome, reason: fr.reason, occupantBook: fr.occupantBook } : null,
              granted,
              slotHolderAtInstant: holder ? `${holder.book}#${holder.trade?.id}` : null
            });
          }
        }
      }
    }
  }
}
console.log(JSON.stringify({ kind: 'gpu-phase14 A1 same-instant diagnostic (CPU reference, non-official)', t: new Date().toISOString(), runtime: engineRuntime(), tally, cases }, null, 1));
