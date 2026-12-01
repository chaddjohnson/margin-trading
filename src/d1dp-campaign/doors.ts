// The campaign's data doors (PROTOCOL.md §3, §10) — opened only through these guards and logged in the study's own
// results/doors.jsonl (src/gpu-backend/doors.ts openStudyDoor: Priority 3's verified byte-prefix doors D19–D24 and its
// FULL door). P5-NS's guard (src/vg-l0-n-successor/doors.ts) with this study's paths, plus the engineering PILOT use:
//   pilot  D19 and D24 only, at any time after the protocol freeze, for the bounded engineering pilot (throughput,
//          resources, recovery); its archives are engineering-only, never selection evidence, never read by a fold;
//   D19    C19 training;
//   D21    C19's next slice 2020-01-02 → 2021-12-31: only after selection/C19.json is sealed AND committed;
//          C21's training door: only after slices/C19.json is sealed AND committed
//   D23    C21's next slice / C23's training door (after selection/C21.json, resp. slices/C21.json)
//   D24    C23's next slice / C24's training door (after selection/C23.json, resp. slices/C23.json AND sequential.json)
//   FULL   formal validation 2025-01-02 → 2026-10-30: only after selection/C24.json, FROZEN_CATALOG.json and
//          doors/FULL-authorization.json are sealed AND committed; opened ONCE by the validation job.
// Post-validation (later) data is NOT reachable through this module at all: it needs a separately authorized evaluation
// assignment with its own pinned vintage (PROTOCOL.md §11).
import fs from 'node:fs';
import path from 'node:path';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { type StudyDoor, openStudyDoor } from '../gpu-backend/doors.ts';
import { type CutoffKey, STUDY, researchDir, resultsDir } from './context.ts';
import { isCommitted, isSealed, rel } from './records.ts';

// revision 2 (AMENDMENTS.md AM1): training and slice doors also require the sealed, committed revision-2 freeze and the
// sealed, committed launch authorization (the stages verify both in full; the door checks their presence again)
export const freezeFileR2 = path.join(resultsDir, 'protocol-freeze-r2.json');
export const launchAuthorizationFile = path.join(resultsDir, 'authorization', 'campaign-launch.json');

export const freezeFile = path.join(resultsDir, 'protocol-freeze.json');
export const doorLog = path.join(resultsDir, 'doors.jsonl');
export const selectionFile = (cut: CutoffKey) => path.join(resultsDir, 'selection', `${cut}.json`);
export const sliceFile = (cut: CutoffKey) =>
  cut === 'C24'
    ? path.join(resultsDir, 'validation', 'validation.json')
    : path.join(resultsDir, 'slices', `${cut}.json`);
export const sequentialFile = path.join(resultsDir, 'sequential.json');
export const frozenCatalogFile = path.join(researchDir, 'FROZEN_CATALOG.json');
export const fullAuthorizationFile = path.join(resultsDir, 'doors', 'FULL-authorization.json');

export type DoorUse = 'training' | 'slice' | 'validation' | 'pilot' | 'engineering' | 'diagnostic';

export interface DoorState {
  exists: (file: string) => boolean;
  sealed: (file: string) => boolean;
  committed: (file: string) => boolean;
}
export const fsState: DoorState = {
  exists: (f) => fs.existsSync(f),
  sealed: (f) => isSealed(f),
  committed: (f) => isCommitted(f)
};

const trainingPrereq: Record<StudyDoor, CutoffKey | null> = {
  D19: null,
  D21: 'C19',
  D23: 'C21',
  D24: 'C23',
  FULL: null
};
const sliceOf: Partial<Record<StudyDoor, CutoffKey>> = { D21: 'C19', D23: 'C21', D24: 'C23' };

export const doorGuard = (name: StudyDoor, use: DoorUse, purpose: string, st: DoorState = fsState) => {
  const sealedCommitted = (file: string) => st.sealed(file) && st.committed(file);
  const require_ = (file: string, why: string) => {
    if (!st.sealed(file)) throw new Error(`${why}: ${rel(file)} is not sealed`);
    if (!st.committed(file)) throw new Error(`${why}: ${rel(file)} is not committed unchanged`);
  };

  if (!purpose) throw new Error('a door opening needs its purpose');
  if (use === 'pilot') {
    if (name !== 'D19' && name !== 'D24') throw new Error(`the engineering pilot reads D19 and D24 only (not ${name})`);
    require_(freezeFile, `${name} (pilot)`);
    return;
  }
  if (use === 'engineering') {
    if (name === 'D19') return;
    if (st.exists(freezeFile))
      throw new Error(`engineering reads ${name} only before the protocol freeze (after it: the pilot use, D19/D24)`);
    if (name === 'FULL') throw new Error('engineering never reads FULL');
    return;
  }
  if (use === 'training') {
    if (name === 'FULL') throw new Error('FULL is never a training door');
    require_(freezeFile, `${name} (training)`);
    require_(freezeFileR2, `${name} (training)`);
    require_(launchAuthorizationFile, `${name} (training)`);

    const prev = trainingPrereq[name];

    if (prev) require_(sliceFile(prev), `${name} (training)`);
    if (name === 'D24') require_(sequentialFile, 'D24 (C24 training)');
    return;
  }
  if (use === 'slice') {
    const cut = sliceOf[name];

    if (!cut) throw new Error(`${name} is not a slice door`);
    require_(freezeFileR2, `${name} (${cut} next slice)`);
    require_(launchAuthorizationFile, `${name} (${cut} next slice)`);
    require_(selectionFile(cut), `${name} (${cut} next slice)`);
    if (st.exists(sliceFile(cut)))
      throw new Error(`${name}: the ${cut} slice record is sealed; the official slice evaluation is not repeated`);
    return;
  }
  if (use === 'validation') {
    if (name !== 'FULL') throw new Error('the validation reads FULL');
    require_(selectionFile('C24'), 'FULL (C24 next slice)');
    require_(frozenCatalogFile, 'FULL (C24 next slice)');
    require_(fullAuthorizationFile, 'FULL (C24 next slice)');
    if (st.exists(sliceFile('C24'))) throw new Error('FULL: the validation is sealed; it is opened once');
    return;
  }
  if (name === 'FULL') {
    if (!sealedCommitted(sliceFile('C24')))
      throw new Error('FULL: diagnostics read it only after the sealed, committed validation');
  } else {
    const cut = sliceOf[name];

    if (cut && !sealedCommitted(sliceFile(cut)))
      throw new Error(`${name}: diagnostics only after the sealed ${cut} slice record`);
  }
};

export const openCampaignDoor = async (name: StudyDoor, use: DoorUse, purpose: string): Promise<Door> => {
  doorGuard(name, use, purpose);
  return openStudyDoor(`research/${STUDY}`, name, `${use}: ${purpose}`);
};
