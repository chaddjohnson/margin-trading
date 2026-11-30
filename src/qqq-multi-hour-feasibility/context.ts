// QQQ multi-hour feasibility (Priorities 1 and 2): constants, paths and the fixed chronology. A development-only
// descriptive study (standard 5.0.0 scope `diagnostic`, non-official CPU purpose): it never searches, ranks or selects a
// strategy, and it never opens data after 2024-12-31 for market analysis (research/qqq-multi-hour-feasibility/PROTOCOL.md).
import path from 'node:path';

export const STUDY = 'research/qqq-multi-hour-feasibility';
export const SYMBOL = 'QQQ';
export const repoRoot = path.resolve(import.meta.dirname, '..', '..');
export const researchDir = path.join(repoRoot, STUDY);
export const resultsDir = path.join(researchDir, 'results');
export const cacheDir = path.join(researchDir, 'cache');
export const canonicalFile = path.join(repoRoot, 'data', SYMBOL, 'data.csv');
export const doorPinsFile = path.join(researchDir, 'data', 'DOOR_PINS.json');
export const doorLog = path.join(resultsDir, 'doors.jsonl');
export const freezeFile = path.join(resultsDir, 'protocol-freeze.json');

// Research date range R1 (config/research/date-ranges.json): development 2016-01-04 → 2024-12-31; the formal validation
// window 2025-01-02 → 2026-10-30 is NOT opened by this study (metadata-only coverage checks of the canonical file only).
export const chronology = {
  range: 'R1',
  developmentFirst: '2016-01-04',
  developmentLast: '2024-12-31',
  validationFirst: '2025-01-02',
  validationEnd: '2026-10-30'
} as const;

export type DoorName = 'D19' | 'D21' | 'D23' | 'D24';
export const doorNames: readonly DoorName[] = ['D19', 'D21', 'D23', 'D24'];
// Each door holds every canonical row whose UTC time is before the New York midnight after its last session (late
// December: EST, UTC−5). D24 is the development door; D19/D21/D23 are prepared earlier-cutoff prefixes for later work
// (their existence authorizes no search).
export const doorSpecs: Record<DoorName, { last: string; capUtc: string }> = {
  D19: { last: '2019-12-31', capUtc: '2020-01-01T05:00:00Z' },
  D21: { last: '2021-12-31', capUtc: '2022-01-01T05:00:00Z' },
  D23: { last: '2023-12-29', capUtc: '2023-12-30T05:00:00Z' },
  D24: { last: '2024-12-31', capUtc: '2025-01-01T05:00:00Z' }
};
export const doorFile = (d: DoorName) => path.join(cacheDir, 'doors', `${SYMBOL}-${d}.csv`);

export const rel = (p: string) => path.relative(repoRoot, p);
