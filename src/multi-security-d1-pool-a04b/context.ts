// MSD1-A04B (assignment 04B): execution feasibility of COPX and comparative capacity of the seven books — a NON-OFFICIAL
// CPU diagnostic (GPU_POLICY_PURPOSE=diagnostic). Constants and paths; every value here is frozen by the protocol freeze
// (assignment04b/results/protocol-freeze.json); a change after it is an amendment (AMENDMENTS.md).
import path from 'node:path';
import { researchDir } from '../multi-security-d1-pool/context.ts';
import { DEVELOPMENT, VALIDATION_SEALED } from '../multi-security-d1-pool-a03/context.ts';

export { DEVELOPMENT, VALIDATION_SEALED, researchDir };

export const PROTOCOL_ID = 'MSD1-A04B';
export const PROTOCOL_VERSION = '1.0.0';
export const a04bDir = path.join(researchDir, 'assignment04b');
export const a04bResults = path.join(a04bDir, 'results');
export const a04bCache = path.join(a04bDir, 'cache'); // git-ignored scratch (logs, temporary)
export const sealsLogA04B = path.join(a04bResults, 'seals.jsonl');
export const doorLogA04B = path.join(a04bResults, 'doors.jsonl');
export const freezeFileA04B = path.join(a04bResults, 'protocol-freeze.json');
export const protocolFileA04B = path.join(a04bDir, 'PROTOCOL.md');
export const manifestFileA04B = path.join(a04bDir, 'MANIFEST.json');
export const adoptionFileA04B = path.join(a04bDir, 'STANDARD_ADOPTION.json');
export const briefFileA04B = path.join(a04bDir, 'brief', 'BRIEF.md');
export const codeDirA04B = import.meta.dirname;

// ----- economics (canonical; brief §1.1) -----
export const BUDGET = 100_000; // the fixed, non-compounding shared principal; one funded slot
export const RATE = 0.11; // simple annual margin interest, calendar days ÷ 365 on session dates
export const CANONICAL_COST_BPS = 5;
export const UNIVERSE = ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'] as const;

// ----- budget and stop conditions (brief §5) -----
export const MAX_SCENARIOS = 5_000; // full diagnostic replays (every scenario of every subject, the pilot included)
export const MAX_REPLAY_SECONDS = 8 * 3600; // cumulative replay compute wall-clock
export const storage = { reserveGiB: 100, warnGiB: 120 } as const;
