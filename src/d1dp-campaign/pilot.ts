// The bounded ENGINEERING PILOT's shapes (PROTOCOL.md §12), frozen with the protocol before any pilot run. ENGINEERING
// ONLY: throughput, latency, memory, VRAM, storage, effective genome deduplication, checkpointing and recovery; never
// selection evidence, never read by a fold, never reported with a net or a risk value (stages.ts engineeringView).
// Subjects: the campaign genome's strata on the development doors D19 and D24 only; seeds derive from the lane keys
// (`pilot/<shape>/…`), never from a job name, so an interrupted and resumed job reproduces its uninterrupted twin.
//
//   P-D19-all      every one of the 45 strata, 1 lane each, pilot schedule, D19: reachability, canonicalization,
//                  asymmetric structures (T1V mixed methods, T7 asymmetric methods), every lane path
//   P-D24-mix      23 strata across all tracks (all 8 T1V, the T7 asymmetric patterns), pilot schedule, D24
//   P-D24-informed 4 strata with the informed seed library (C24 informed lane path), pilot schedule, D24
//   P-D24-refine   4 strata, refinement lanes seeded with N/original's projections (the refine path), pilot schedule
//   TP-D19, TP-D24 THROUGHPUT: 8 lanes (one stratum per track) with the STUDY broad schedule (the real lane latency profile),
//                  bounded by the lanes' deterministic caps
//   R-D19          the RECOVERY reference: 8 lanes, pilot schedule, D19 — run uninterrupted, then as R-D19-stop (graceful
//                  stop after 3,000 fresh evaluations), R-D19-term (SIGTERM through systemctl stop), R-D19-kill (unit
//                  SIGKILL), R-D19-srv (the GPU server process SIGKILLed), each resumed and compared with the reference
//                  (archive rows and full lane results identical)
// Maximum evaluations per shape = its lanes × the schedule's deterministic lane cap (budget.ts pilotLaneCaps / laneCaps).
import type { Kind } from './budget.ts';
import { structures } from './tracks.ts';
import type { PilotShape } from './stages.ts';

const one = [
  'T0/c-gated',
  'T1/both/clamp',
  'T1V/both/GDXret-VGTatr',
  'T3/both',
  'T4/adaptive/both',
  'T5/sma/both',
  'T6/cooldown/both',
  'T7/A1+A3+B'
];
const mix = [
  'T0/a-legacy',
  'T0/b-stops',
  'T0/c-gated',
  'T1/both/clamp',
  'T1/GDX/full',
  'T1/VGT/market',
  ...structures()
    .filter((s) => s.track === 'T1V')
    .map((s) => s.id),
  'T3/both',
  'T4/adaptive/both',
  'T5/upCloses/both',
  'T5/sma/GDX',
  'T5/rebound/VGT',
  'T6/cooldown/both',
  'T7/A1+B',
  'T7/A1+A3',
  'T7/A1+A3+B'
];
const shape = (
  id: string,
  door: 'D19' | 'D24',
  kind: Kind,
  strata: string[],
  schedule: 'pilot' | 'study' = 'pilot'
): PilotShape & { schedule: 'pilot' | 'study' } => ({
  id,
  door,
  kind,
  strata,
  replicates: [1],
  schedule
});

// REVISION 2 (AMENDMENTS.md AM1): the new strata's ENGINEERING shapes on the official path (D19 / D24, pilot schedule):
//   P2-D19-new / P2-D24-new  T0's four stop-presence strata and T7V's four strata, one lane each (reachability, the
//                            official gate's revision-2 parity subjects, canonicalization, asymmetric quarters)
//   P2-D24-informed          the informed path of T0/r2-both-stops and T7V/V+A3+B (the T7V projection)
// The revision-1 shapes above keep their revision-1 strata (their sealed pilot records are unchanged).
const newStrata = [
  'T0/r2-neither',
  'T0/r2-VGT-stop',
  'T0/r2-GDX-stop',
  'T0/r2-both-stops',
  'T7V/V',
  'T7V/V+B',
  'T7V/V+A3',
  'T7V/V+A3+B'
];

export const pilotShapes = (): Record<string, PilotShape & { schedule: 'pilot' | 'study' }> => ({
  'P2-D19-new': shape('P2-D19-new', 'D19', 'broad', newStrata),
  'P2-D24-new': shape('P2-D24-new', 'D24', 'broad', newStrata),
  'P2-D24-informed': shape('P2-D24-informed', 'D24', 'informed', ['T0/r2-both-stops', 'T7V/V+A3+B']),
  'P-D19-all': shape(
    'P-D19-all',
    'D19',
    'broad',
    structures().map((s) => s.id)
  ),
  'P-D24-mix': shape('P-D24-mix', 'D24', 'broad', mix),
  'P-D24-informed': shape('P-D24-informed', 'D24', 'informed', [
    'T0/b-stops',
    'T1/both/clamp',
    'T1V/both/atr',
    'T7/A1+A3+B'
  ]),
  'P-D24-refine': shape('P-D24-refine', 'D24', 'refine', [
    'T0/c-gated',
    'T3/both',
    'T5/rebound/both',
    'T6/cooldown/GDX'
  ]),
  'TP-D19': shape('TP-D19', 'D19', 'broad', one, 'study'),
  'TP-D24': shape('TP-D24', 'D24', 'broad', one, 'study'),
  'R-D19': shape('R-D19', 'D19', 'broad', one)
});

export const recoveryArms = ['stop', 'term', 'kill', 'srv'] as const;
