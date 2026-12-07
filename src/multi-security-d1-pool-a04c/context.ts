// MSD1-A04C (assignment 04C): chronological failure diagnosis and causal pooled selection — a NON-OFFICIAL CPU
// diagnostic (GPU_POLICY_PURPOSE=diagnostic; zero official evaluations). Constants and paths; every value here is frozen
// by the protocol freeze (assignment04c/results/protocol-freeze.json); a change after it is an amendment (AMENDMENTS.md).
//
// Owner decisions (brief §0): COPX is DENYLISTED (no new COPX-containing configuration, even on the CPU or as a
// reference); A04E is cancelled (canonical fills only; A04B's adapter is never used here); no search, no cooldown logic.
import path from 'node:path';
import { A04_CAP_GRID } from '../d1-hold-cap/domain.ts';
import { researchDir, repoRoot } from '../multi-security-d1-pool/context.ts';
import { DEVELOPMENT, VALIDATION_SEALED } from '../multi-security-d1-pool-a03/context.ts';

export { DEVELOPMENT, VALIDATION_SEALED, researchDir, repoRoot };

export const PROTOCOL_ID = 'MSD1-A04C';
export const PROTOCOL_VERSION = '1.0.0';
export const a04cDir = path.join(researchDir, 'assignment04c');
export const a04cResults = path.join(a04cDir, 'results');
export const a04cCache = path.join(a04cDir, 'cache'); // git-ignored scratch (logs)
export const sealsLogA04C = path.join(a04cResults, 'seals.jsonl');
export const doorLogA04C = path.join(a04cResults, 'doors.jsonl');
export const ledgerA04C = path.join(a04cResults, 'ledger.jsonl'); // one line per replay batch (the budget's accounting)
export const freezeFileA04C = path.join(a04cResults, 'protocol-freeze.json');
export const protocolFileA04C = path.join(a04cDir, 'PROTOCOL.md');
export const manifestFileA04C = path.join(a04cDir, 'MANIFEST.json');
export const adoptionFileA04C = path.join(a04cDir, 'STANDARD_ADOPTION.json');
export const briefFileA04C = path.join(a04cDir, 'brief', 'BRIEF.md');
export const codeDirA04C = import.meta.dirname;

// ----- universe (brief §0, §1.1) -----
export const ACTIVE_UNIVERSE = ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'] as const;
export const DENYLIST = ['COPX'] as const;
export const MAX_BOOKS = 5; // 1–5 distinct eligible books at every layer, CPU diagnostics included
export type ActiveSym = (typeof ACTIVE_UNIVERSE)[number];

// ----- economics and risk (canonical; unchanged) -----
export const BUDGET = 100_000;
export const LIMITS = { markedDd: 40_000, principalLoss: 25_000, bankedDd: 25_000, secondaryMarkedDd: 35_000 } as const;
export const POLICY_ID = 're-40-25-25@1.0.0';

// ----- folds: each cutoff's TRAINING door (selection) and its OUTER door (the next slice, scored after the freeze) -----
export type Cut = 'C19' | 'C21' | 'C23';
export type A04CDoor = 'D19' | 'D21' | 'D23' | 'D24';
export const A04C_DOORS: readonly A04CDoor[] = ['D19', 'D21', 'D23', 'D24'];
export interface FoldSpec {
  cut: Cut;
  train: A04CDoor; // the cutoff's own door: every selection input comes from it (ends at the boundary)
  outer: A04CDoor; // the next door (continuous run from 2016-01-04; the slice after the boundary)
  boundary: string; // the cutoff close
  slice: [string, string];
}
export const FOLDS: readonly FoldSpec[] = [
  { cut: 'C19', train: 'D19', outer: 'D21', boundary: '2019-12-31', slice: ['2020-01-02', '2021-12-31'] },
  { cut: 'C21', train: 'D21', outer: 'D23', boundary: '2021-12-31', slice: ['2022-01-03', '2023-12-29'] },
  { cut: 'C23', train: 'D23', outer: 'D24', boundary: '2023-12-29', slice: ['2024-01-02', '2024-12-31'] }
];
export const foldOf = (cut: string) => {
  const f = FOLDS.find((x) => x.cut === cut);

  if (!f) throw new Error(`unknown cutoff ${cut}`);
  return f;
};

// ----- the cap grid: A04's frozen common-cap grid (calendar days), OFF first -----
export const CAP_GRID: readonly number[] = [...A04_CAP_GRID];

// ----- selector roles (A01's sealed role holders at each cutoff) -----
export const ROLE_BANK = ['robust-profit', 'actual-profit', 'balanced', 'lower-drawdown', 'DA-robust-profit'] as const;
export type BankRole = (typeof ROLE_BANK)[number];

// ----- budget and stop conditions (brief §6) -----
export const MAX_REPLAYS = 5_000; // new fixed-configuration canonical CPU diagnostic replays (every attempt counted)
export const MAX_REPLAY_SECONDS = 8 * 3600; // cumulative diagnostic replay wall-clock
export const storage = { reserveGiB: 100, warnGiB: 120 } as const;
