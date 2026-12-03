// N/emergency integration — the separate, hash-pinned reconciliation of the D1GEP study's erratum E1 (brief §4). The
// sealed validation record (research/d1-gdx-emergency-protection/results/validation/validation-record.json, sha256
// 2f04c697…) reports `baseline.anchorChecks` net = false and dd = false because its seal tool compared dollars rounded
// to the cent with integer cents (AMENDMENTS.md E1). The record is NEVER rewritten. This tool re-verifies every
// numerical anchor of the study independently, from three sources, and writes a new record beside the integration:
//   1. the sealed record's own values against the committed anchors, both sides in integer cents (the corrected test);
//   2. the recovered per-row details (their sha256 = the sealed row-detail maps' pins, so they ARE the sealed evidence);
//   3. the production replays of this integration (tools/n-emergency/verify-replay.ts output) and the CLI's research
//      reference (summary.json `research`), computed from the pinned byte prefixes.
//   node --no-maglev --experimental-transform-types tools/n-emergency/e1-reconcile.ts <out json>
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const study = path.join(root, 'research/d1-gdx-emergency-protection');
const evidence = path.join(root, 'docs/integrations/2026-12-03-n-emergency/evidence');
const out = process.argv[2];
if (!out) throw new Error('usage: e1-reconcile.ts <out json>');

const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
const cents = (x: number) => Math.round(x * 100);
const read = (f: string) => fs.readFileSync(f);
const json = <T>(f: string) => JSON.parse(read(f).toString('utf8')) as T;

// the sealed records, verified against the study's seals
const seals = read(path.join(study, 'results/seals.jsonl')).toString('utf8').trim().split('\n').map((l) => JSON.parse(l) as { file: string; sha256: string });
const sealOf = (rel: string) => {
  const s = seals.find((x) => x.file === rel);
  const h = sha(read(path.join(root, rel)));

  if (!s || s.sha256 !== h) throw new Error(`${rel}: sha256 ${h} differs from its seal`);
  return h;
};
const valRel = 'research/d1-gdx-emergency-protection/results/validation/validation-record.json';
const valSha = sealOf(valRel);
const val = json<{ baseline: { historicalNet: number; historicalDd: number; lots: number; validationChange: number; validationResetDd: number; anchorChecks: Record<string, boolean> } }>(path.join(root, valRel));
const manifestSha = sealOf('research/d1-gdx-emergency-protection/results/final/MANIFEST.json');
const manifest = json<{ baseline: { fullNet: number; fullDd: number; fullLots: number } }>(path.join(study, 'results/final/MANIFEST.json'));
const freezeSha = sealOf('research/d1-gdx-emergency-protection/results/freeze/development-freeze.json');

// the committed anchors (src/d1-gdx-emergency-protection/context.ts `anchors`, PROTOCOL.md §1), read from the source text
const ctx = read(path.join(root, 'src/d1-gdx-emergency-protection/context.ts')).toString('utf8');
const anchorBlock = (name: string) => {
  const m = new RegExp(`${name}: \\{([^}]*)\\}`).exec(ctx);

  if (!m) throw new Error(`anchor ${name} not found`);
  return Object.fromEntries(
    m[1]!
      .split(',')
      .map((kv) => kv.split(':').map((x) => x.trim()))
      .map(([k, v]) => [k!, Number(v!.replaceAll('_', ''))])
  ) as Record<string, number>;
};
const anchors = { development: anchorBlock('development'), validation: anchorBlock('validation'), final20261201: anchorBlock('final20261201') };

// the recovered details (their sha256 must be the sealed maps' pins)
const maps = { DEV: 'development/row-detail-map.csv', VAL: 'validation/row-detail-map-VAL.csv', FINAL: 'final/row-detail-map-FINAL.csv' } as const;
const detail = (kind: keyof typeof maps, id: string) => {
  const text = read(path.join(evidence, 'reference-details', kind, `${id}.detail.json`)).toString('utf8').replace(/\n$/, '');
  const pinned = read(path.join(study, 'results', maps[kind])).toString('utf8').split('\n').find((l) => l.startsWith(`${id},`))!.split(',')[1];

  if (sha(text) !== pinned) throw new Error(`${kind} ${id}: the recovered detail is not the sealed one`);
  return { pinned, summary: (JSON.parse(text) as { summary: { net: number; dd: number; lots: number; worstD1LiqLoss: number } }).summary };
};
const dDev = detail('DEV', 'BASE');
const dVal = detail('VAL', 'BASE');
const dFin = detail('FINAL', 'BASE');

// the production replays of this integration
const rv = json<{ results: { stage?: string; id?: string; net?: number; dd?: number; lots?: number; byteIdentical?: boolean }[] }>(path.join(evidence, 'replay-verification.json'));
const prod = (stage: string) => rv.results.find((x) => x.stage === stage && x.id === 'BASE')!;
const cli = json<{ research: { net: number; dd: number; lots: number; equalsSealed: boolean } }>(path.join(evidence, 'cli/n-original-through-2026-12-01/summary.json'));

const eq = (a: number, b: number) => cents(a) === cents(b);
const checks = {
  sealedRecordCorrected: {
    method: 'the sealed record’s own baseline values against the committed validation anchors, BOTH sides in integer cents (Math.round(x × 100))',
    net: eq(val.baseline.historicalNet, anchors.validation.net!),
    dd: eq(val.baseline.historicalDd, anchors.validation.dd!),
    lots: val.baseline.lots === anchors.validation.lots
  },
  recoveredDetails: {
    method: 'the recovered BASE details (sha256 = the sealed row-detail maps’ pins) against the committed anchors, in integer cents',
    development: { pinned: dDev.pinned, net: eq(dDev.summary.net, anchors.development.net!), dd: eq(dDev.summary.dd, anchors.development.dd!), lots: dDev.summary.lots === anchors.development.lots, worstD1Liq: eq(dDev.summary.worstD1LiqLoss, anchors.development.worstD1Liq!) },
    validation: { pinned: dVal.pinned, net: eq(dVal.summary.net, anchors.validation.net!), dd: eq(dVal.summary.dd, anchors.validation.dd!), lots: dVal.summary.lots === anchors.validation.lots },
    final: { pinned: dFin.pinned, net: eq(dFin.summary.net, anchors.final20261201.net!), dd: eq(dFin.summary.dd, anchors.final20261201.dd!), lots: dFin.summary.lots === anchors.final20261201.lots }
  },
  productionReplays: {
    method: 'this integration’s production-path replays of N/original (overlay OFF) from the pinned byte prefixes (tools/n-emergency/verify-replay.ts), and the CLI’s research reference',
    development: { net: eq(prod('DEV').net!, anchors.development.net!), dd: eq(prod('DEV').dd!, anchors.development.dd!), lots: prod('DEV').lots === anchors.development.lots, detailByteIdentical: prod('DEV').byteIdentical },
    validation: { net: eq(prod('VAL').net!, anchors.validation.net!), dd: eq(prod('VAL').dd!, anchors.validation.dd!), lots: prod('VAL').lots === anchors.validation.lots, detailByteIdentical: prod('VAL').byteIdentical },
    final: { net: eq(prod('FINAL').net!, anchors.final20261201.net!), dd: eq(prod('FINAL').dd!, anchors.final20261201.dd!), lots: prod('FINAL').lots === anchors.final20261201.lots, detailByteIdentical: prod('FINAL').byteIdentical },
    cliResearchReference: { net: eq(cli.research.net, anchors.validation.net!), dd: eq(cli.research.dd, anchors.validation.dd!), lots: cli.research.lots === anchors.validation.lots, equalsSealed: cli.research.equalsSealed }
  },
  finalManifest: { net: eq(manifest.baseline.fullNet, anchors.final20261201.net!), dd: eq(manifest.baseline.fullDd, anchors.final20261201.dd!), lots: manifest.baseline.fullLots === anchors.final20261201.lots }
};

const flat = (o: unknown): boolean[] =>
  typeof o === 'boolean' ? [o] : o && typeof o === 'object' ? Object.entries(o).filter(([k]) => k !== 'pinned' && k !== 'method').flatMap(([, v]) => flat(v)) : [];
const all = flat(checks);
const record = {
  kind: 'd1gep erratum E1 reconciliation (separate record; the sealed validation record is not rewritten)',
  integration: 'docs/integrations/2026-12-03-n-emergency (N/emergency)',
  erratum: 'research/d1-gdx-emergency-protection/AMENDMENTS.md E1 (2026-12-03T00:31:08Z)',
  sealedRecord: { file: valRel, sha256: valSha, anchorChecksAsSealed: val.baseline.anchorChecks, values: { historicalNet: val.baseline.historicalNet, historicalDd: val.baseline.historicalDd, lots: val.baseline.lots, validationChange: val.baseline.validationChange, validationResetDd: val.baseline.validationResetDd } },
  otherSeals: { developmentFreeze: freezeSha, finalManifest: manifestSha },
  committedAnchors: anchors,
  checks,
  correctedAnchorChecks: { net: checks.sealedRecordCorrected.net, dd: checks.sealedRecordCorrected.dd, lots: checks.sealedRecordCorrected.lots },
  conclusion: all.every(Boolean)
    ? 'every numerical anchor of the study agrees to the cent with the sealed values, the recovered sealed details and the independent production replays; the sealed flags net = false and dd = false were caused only by the unit bug E1'
    : 'MISMATCH — see checks',
  allChecksPass: all.every(Boolean),
  checksEvaluated: all.length
};

fs.writeFileSync(out, `${JSON.stringify(record, null, 1)}\n`);
console.log(`${record.allChecksPass ? 'ALL PASS' : 'MISMATCH'}: ${all.filter(Boolean).length}/${all.length} checks; sha256 ${sha(read(out))}`);
if (!record.allChecksPass) process.exitCode = 1;
