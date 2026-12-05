// The lossless mapping between the adopted N/emergency overlay (src/gdx-emergency-overlay/overlay.ts: kind
// 'd1-gdx-emergency-principal-loss', version 1, book D1:GDX, one sealed-grid policy) and the generic per-book
// configuration (config.ts). The overlay keeps its own identity (`gep1-…`, configuration gep1-8776bac1b9faf51a for
// N/emergency) and its CPU replay path unchanged; this mapping only lets the SAME policy be evaluated by the generic
// path (CPU reference and the official GPU evaluator). It is kept outside the evaluation closure (evaluate.ts never
// imports the overlay module).
//
//   overlay {kind, version 1, book D1:GDX, policy P}  ⇄  {version 1, books: {D1:GDX: P}}
//
// Both directions validate (fail closed) and the round trip is the identity (tests: every one of the 4,238 policies).
import {
  type EmergencyOverlay,
  OVERLAY_BOOK,
  OVERLAY_KIND,
  OVERLAY_VERSION,
  canonicalOverlay
} from '../gdx-emergency-overlay/overlay.ts';
import { type EmergencyConfig, EmergencyConfigError, canonicalEmergency } from './config.ts';

export const emergencyOfOverlay = (o: EmergencyOverlay | null): EmergencyConfig | null => {
  if (o === null) return null;

  const c = canonicalOverlay(o);

  return canonicalEmergency({ version: 1, books: { [OVERLAY_BOOK]: c.policy } });
};

// The inverse: only a configuration whose single ON book is D1:GDX has an overlay form.
export const overlayOfEmergency = (x: unknown): EmergencyOverlay | null => {
  const c = canonicalEmergency(x);

  if (c === null) return null;
  if (c.books['D1:VGT'] || !c.books['D1:GDX'])
    throw new EmergencyConfigError([
      'only a configuration with D1:GDX alone has the N/emergency overlay form (the overlay applies to D1:GDX only)'
    ]);
  return canonicalOverlay({
    kind: OVERLAY_KIND,
    version: OVERLAY_VERSION,
    book: OVERLAY_BOOK,
    policy: c.books['D1:GDX']
  });
};
