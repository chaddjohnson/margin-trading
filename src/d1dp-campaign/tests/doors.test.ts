// The campaign's door guard (src/d1dp-campaign/doors.ts) with an injected record state (no data is read): the official
// runner refuses validation / FULL, an out-of-order cutoff, a slice before its selection and the pilot outside D19 / D24
// or before the protocol freeze; and the fold order opens each door only after the sealed, committed record before it.
// Revision 2: training and slice doors also need the sealed, committed revision-2 freeze and launch authorization.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type DoorState,
  doorGuard,
  freezeFile,
  freezeFileR2,
  frozenCatalogFile,
  launchAuthorizationFile,
  fullAuthorizationFile,
  selectionFile,
  sequentialFile,
  sliceFile
} from '../doors.ts';

const state = (sealed: string[], committed = sealed): DoorState => ({
  exists: (f) => sealed.includes(f),
  sealed: (f) => sealed.includes(f),
  committed: (f) => committed.includes(f)
});
const refuses = (f: () => void, re: RegExp) => assert.throws(f, re);

describe('the campaign door guard', () => {
  it('the pilot: D19 and D24 only, only after the sealed and committed protocol freeze', () => {
    refuses(() => doorGuard('D19', 'pilot', 'p', state([])), /not sealed/);
    doorGuard('D19', 'pilot', 'p', state([freezeFile]));
    doorGuard('D24', 'pilot', 'p', state([freezeFile]));
    refuses(() => doorGuard('D21', 'pilot', 'p', state([freezeFile])), /D19 and D24 only/);
    refuses(() => doorGuard('FULL', 'pilot', 'p', state([freezeFile])), /D19 and D24 only/);
    refuses(() => doorGuard('D24', 'pilot', 'p', state([freezeFile], [])), /not committed/);
  });

  it('training doors open in fold order only', () => {
    const f = [freezeFile, freezeFileR2, launchAuthorizationFile];

    doorGuard('D19', 'training', 'C19', state(f));
    refuses(() => doorGuard('D21', 'training', 'C21', state(f)), /slices\/C19\.json is not sealed/);
    doorGuard('D21', 'training', 'C21', state([...f, sliceFile('C19')]));
    refuses(
      () => doorGuard('D24', 'training', 'C24', state([...f, sliceFile('C23')])),
      /sequential\.json is not sealed/
    );
    doorGuard('D24', 'training', 'C24', state([...f, sliceFile('C23'), sequentialFile]));
    refuses(() => doorGuard('FULL', 'training', 'x', state(f)), /never a training door/);
    refuses(() => doorGuard('D19', 'training', 'C19', state([])), /protocol-freeze\.json is not sealed/);
    refuses(() => doorGuard('D19', 'training', 'C19', state([freezeFile])), /protocol-freeze-r2\.json is not sealed/);
    refuses(
      () => doorGuard('D19', 'training', 'C19', state([freezeFile, freezeFileR2])),
      /campaign-launch\.json is not sealed/
    );
    refuses(
      () => doorGuard('D19', 'training', 'C19', state(f, [freezeFile, freezeFileR2])),
      /campaign-launch\.json is not committed/
    );
  });

  it('a slice opens only after its selection and only once', () => {
    const g = [freezeFileR2, launchAuthorizationFile];

    refuses(() => doorGuard('D21', 'slice', 'C19 slice', state([])), /protocol-freeze-r2\.json is not sealed/);
    refuses(() => doorGuard('D21', 'slice', 'C19 slice', state(g)), /selection\/C19\.json is not sealed/);
    refuses(
      () => doorGuard('D21', 'slice', 'C19 slice', state([...g, selectionFile('C19')], g)),
      /selection\/C19\.json is not committed/
    );
    doorGuard('D21', 'slice', 'C19 slice', state([...g, selectionFile('C19')]));
    refuses(
      () => doorGuard('D21', 'slice', 'C19 slice', state([...g, selectionFile('C19'), sliceFile('C19')])),
      /not repeated/
    );
    refuses(() => doorGuard('D19', 'slice', 'x', state([])), /not a slice door/);
  });

  it('validation (FULL) only after the C24 selection, the frozen catalog and the authorization; once', () => {
    refuses(
      () => doorGuard('FULL', 'validation', 'v', state([selectionFile('C24'), frozenCatalogFile])),
      /FULL-authorization\.json is not sealed/
    );
    refuses(() => doorGuard('D24', 'validation', 'v', state([])), /reads FULL/);

    const all = [selectionFile('C24'), frozenCatalogFile, fullAuthorizationFile];

    doorGuard('FULL', 'validation', 'v', state(all));
    refuses(() => doorGuard('FULL', 'validation', 'v', state([...all, sliceFile('C24')])), /opened once/);
    refuses(() => doorGuard('FULL', 'validation', 'v', state(all, [])), /not committed/);
  });

  it('engineering reads D19 only after the freeze; never FULL', () => {
    doorGuard('D24', 'engineering', 'e', state([]));
    refuses(() => doorGuard('D24', 'engineering', 'e', state([freezeFile])), /only before the protocol freeze/);
    doorGuard('D19', 'engineering', 'e', state([freezeFile]));
    refuses(() => doorGuard('FULL', 'engineering', 'e', state([])), /never reads FULL/);
  });
});
