// The D1·GDX emergency principal-loss overlay: the SUPPORTED, versioned, fail-closed configuration of the policy the
// completed study research/d1-gdx-emergency-protection/ (branch research/d1-gdx-emergency-protection d6d4a7cc, merged
// for this integration) implemented and evaluated. The engine is the study's own sealed code
// (src/d1-gdx-emergency-protection/: book.ts runD1BookEmergency, level.ts, policy.ts; evaluation-code digest f84d59f7…),
// used UNCHANGED; this module only defines what may be asked of it outside the study.
//
// The overlay is a separate object beside a portfolio's base configuration (Assignment 3 Cfg / RC 2 controls). It is
// never a field of the optimizer's genome, of the RC 2 configuration (validateRiskConfig2 refuses unknown keys) or of an
// official GPU task: the official path cannot carry it, and every request to evaluate it officially or on the GPU is
// refused (capability.ts). Absent overlay = OFF = the existing path, byte for byte.
//
// Fail closed (every rule below throws with an explanation):
//   - only kind 'd1-gdx-emergency-principal-loss', version 1, book 'D1:GDX' (D1·VGT, Growth·VGT and Growth·GDX are never
//     overlaid; Growth·GDX stays disabled in the supported portfolio);
//   - the policy must be one of the 4,238 policy rows the study evaluated (its grid: T ∈ 700…1000 bps step 25, n ∈ 1…10,
//     r ∈ 100…800 bps step 50; families NONE / STAB / REC / AND / OR) — an untested combination is refused, not
//     extrapolated;
//   - unknown keys, inactive parameters of the family (e.g. `n` on REC) and non-integer units are refused by the study's
//     own policyErrors; the canonical form keeps only the active parameters, so an inactive value can never change the
//     identity.
import { createHash } from 'node:crypto';
import {
  type EmergencyPolicy,
  canonicalPolicy,
  effectiveHash,
  grid,
  logicalId,
  policyErrors
} from '../d1-gdx-emergency-protection/policy.ts';

export const OVERLAY_KIND = 'd1-gdx-emergency-principal-loss';
export const OVERLAY_VERSION = 1;
export const OVERLAY_BOOK = 'D1:GDX';

// The sealed study the overlay's semantics come from (verified, never edited).
export const STUDY = {
  dir: 'research/d1-gdx-emergency-protection',
  branch: 'research/d1-gdx-emergency-protection',
  commit: 'd6d4a7cc157fa620191b82fc241619a22021c29f',
  protocolSha256: '0e92c95c7e07ab4590a5fbc1aabba9c0372ecbf39079589ca459cbc9d631ec87',
  codeDigest: 'f84d59f78046d91fdfd20d09231da0dbe8809ebc6667b4dbe707984ee1cd5783',
  finalManifestSha256: 'b348bd1580757b13241ace9f52d2eeb2b9989f8b486f767e20288561f9d019ed',
  validationRecordSha256: '2f04c69789ea6c9e99f11c088e38ef68856d32965b1eb4270a8da9654da12376'
} as const;

export interface EmergencyOverlay {
  kind: typeof OVERLAY_KIND;
  version: typeof OVERLAY_VERSION;
  book: typeof OVERLAY_BOOK;
  policy: EmergencyPolicy; // canonical: active parameters only
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

let tested: Set<string> | null = null;
// The study's evaluated policies (every logical row except BASE), as canonical effective keys.
const testedKeys = () =>
  (tested ??= new Set(
    grid()
      .filter((r) => r.policy)
      .map((r) => r.effective)
  ));

export const overlayErrors = (x: unknown): string[] => {
  if (!isObject(x)) return ['the emergency overlay must be an object'];

  const errors: string[] = [];

  for (const k of Object.keys(x))
    if (!['kind', 'version', 'book', 'policy'].includes(k)) errors.push(`unknown overlay key "${k}"`);
  if (x.kind !== OVERLAY_KIND) errors.push(`overlay kind must be "${OVERLAY_KIND}" (got ${JSON.stringify(x.kind)})`);
  if (x.version !== OVERLAY_VERSION)
    errors.push(`overlay version ${JSON.stringify(x.version)} is not supported (only ${OVERLAY_VERSION})`);
  if (x.book !== OVERLAY_BOOK)
    errors.push(
      `the emergency overlay applies to ${OVERLAY_BOOK} only (got ${JSON.stringify(x.book)}): D1·VGT, Growth·VGT and Growth·GDX are never overlaid`
    );

  const pe = policyErrors(x.policy);

  if (pe.length) errors.push(...pe.map((e) => `policy: ${e}`));
  else if (!testedKeys().has(JSON.stringify(canonicalPolicy(x.policy as EmergencyPolicy))))
    errors.push(
      `policy ${JSON.stringify(x.policy)} was not evaluated by ${STUDY.dir} (its grid: T 700…1000 bps step 25, n 1…10, r 100…800 bps step 50): untested combinations are refused, not extrapolated`
    );
  return errors;
};

export class OverlayError extends Error {
  constructor(message: string) {
    super(`emergency overlay: ${message}`);
  }
}

export const canonicalOverlay = (x: unknown): EmergencyOverlay => {
  const e = overlayErrors(x);

  if (e.length) throw new OverlayError(e.join('; '));
  return {
    kind: OVERLAY_KIND,
    version: OVERLAY_VERSION,
    book: OVERLAY_BOOK,
    policy: canonicalPolicy((x as EmergencyOverlay).policy)
  };
};

// Absent / null = OFF.
export const parseOverlay = (x: unknown): EmergencyOverlay | null =>
  x === undefined || x === null ? null : canonicalOverlay(x);

export const overlayJson = (o: EmergencyOverlay | null) => (o === null ? 'OFF' : JSON.stringify(canonicalOverlay(o)));

// The study's identities of the overlay's policy (logical id, e.g. E-T0975-AND-n01-r0100; effective hash).
export const studyRowOf = (o: EmergencyOverlay) => {
  const c = canonicalOverlay(o);

  return {
    logicalId: logicalId(c.policy),
    effectiveHash: effectiveHash(c.policy),
    effective: JSON.stringify(c.policy)
  };
};

// The identity of a configuration = base identity + overlay: "gep1-" + 16 hex of sha256("gep1#" + base id + "#" +
// canonical overlay JSON). OFF keeps the base identity unchanged.
export const overlaidId = (baseId: string, o: EmergencyOverlay | null) =>
  o === null
    ? baseId
    : `gep${OVERLAY_VERSION}-${createHash('sha256')
        .update(`gep${OVERLAY_VERSION}#${baseId}#${overlayJson(o)}`)
        .digest('hex')
        .slice(0, 16)}`;
