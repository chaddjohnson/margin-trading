// The campaign's PRE-FREEZE SEALED-FORM OUTCOME REGRESSION (Assignment 2 brief §7): the outcome joins on REAL immutable
// recorded results — Assignment 1's sealed screening summaries (7,125 rows; RC 3 identities with several mechanisms and
// exits per book, RC 1/RC 2 identities, two subjects) read through their sealed file and its sha256 seal — joined by
// (arm, id) to the frozen design's canonical identities: every design member matches exactly one row; duplicated,
// missing, cross-arm and empty-identity rows refuse (fail closed); labels never join. And the sealed-form path of the
// qualification evidence (per-lot rows stripped, store round trip) yields the same selection inputs as the live form.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { IdentityJoinError, joinByIdentity } from '../../research-outcome/identityJoin.ts';
import { design } from '../../d1-downside-protection/grid.ts';
import { decode as storeDecode, encode as storeEncode } from '../../growth140-vgt-s8m/store.ts';
import { sEvidenceOf, sealedForm } from '../fold.ts';
import { joinCatalogEvidence } from '../outcome.ts';
import type { QEvidence } from '../qualify.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const sealed = path.join(repoRoot, 'research/d1-downside-protection/results/screening/summaries.jsonl.gz');
const SEAL = 'a38f3453c894ef71c441f5a0e5f0c8d54d3f377da2328a344a7350426061fa26';

describe('outcome joins on real immutable records (Assignment 1 sealed screening)', () => {
  const bytes = fs.readFileSync(sealed);

  it('the sealed file is the sealed one', () => assert.equal(createHash('sha256').update(bytes).digest('hex'), SEAL));

  const rows = zlib
    .gunzipSync(bytes)
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { id: string; canonicalId: string; summary: { net: number } })
    .map((r) => ({ arm: r.id.split('/')[0]!, id: r.canonicalId, label: r.id, net: r.summary.net }));
  const members = design().map((c) => ({ arm: c.id.split('/')[0]!, id: c.canonicalId, label: c.id }));

  it('every design member (RC 1 / RC 2 / multi-mechanism RC 3 identities) matches exactly one sealed row', () => {
    const r = joinByIdentity(members, rows, { what: 'design ↔ sealed screening' });

    assert.equal(r.pairs.length, 7125);
    assert.ok(r.pairs.every((p) => p.finalist.label === p.row.label));
    assert.ok(new Set(members.map((m) => m.id)).size > 7000);
    assert.ok(members.some((m) => m.id.startsWith('rc3-')) && members.some((m) => m.id.startsWith('rc1-')));
  });

  it('a duplicated row refuses', () =>
    assert.throws(() => joinByIdentity(members, [...rows, rows[17]!]), IdentityJoinError));
  it('a missing row refuses', () => assert.throws(() => joinByIdentity(members, rows.slice(1)), IdentityJoinError));
  it('a duplicated member refuses', () =>
    assert.throws(() => joinByIdentity([...members, members[3]!], rows), IdentityJoinError));
  it('a row under another arm only refuses (cross-arm)', () => {
    const moved = rows.map((r, i) => (i === 5 ? { ...r, arm: r.arm === 'N' ? 'L' : 'N' } : r));

    assert.throws(() => joinByIdentity(members, moved), IdentityJoinError);
  });
  it('an empty identity refuses; a label never joins', () => {
    assert.throws(() => joinByIdentity([{ arm: 'N', id: '' }], rows), IdentityJoinError);
    assert.throws(() => joinByIdentity([{ arm: 'N', id: members[0]!.label }], rows), IdentityJoinError);
  });
});

describe('the sealed form of the qualification evidence', () => {
  const ev = (id: string, track: string): QEvidence =>
    ({
      label: `${track} ${id}`,
      id,
      track,
      stratum: `${track}/x`,
      stage: track === 'control' ? 'control' : 'broad',
      lane: 'l',
      pick: track === 'control' ? 'N/original' : 'profit',
      replicate: 1,
      cfg: {} as never,
      classKey: 'k',
      mechanisms: 'm',
      centre: { net: 300_000.5, dd: 20_000.25 } as never,
      risk: { rows: [{ lot: 1 }, { lot: 2 }], mae: { worst: -1 } } as never,
      select: { robust: 200_000 } as never,
      confirm: { robust: 199_000, p90Dd: 25_000 } as never,
      selectRobust: 200_000,
      confirmRobust: 199_000,
      d1: {
        centre: { principalLossLiquidation: 7_000 } as never,
        select: { p90: 8_000 } as never,
        confirm: { p90: 8_100 } as never
      },
      stress: {},
      removal: {},
      p0: { gates: {} } as never,
      qualified16: true,
      participation: {} as never,
      confirmP10Unrounded: 150_000.125,
      draws: { select: { drawn: 256, unique: 256 }, confirm: { drawn: 384, unique: 384 } }
    }) as unknown as QEvidence;

  it('per-lot rows are stripped (count kept) and the selection inputs survive the store round trip unchanged', () => {
    const live = [ev('rc3-aaaa', 'T1'), ev('rc1-f1a8b57cb02455c3', 'control')];
    const sealedRows = storeDecode<QEvidence[]>(storeEncode(live.map(sealedForm)));

    assert.equal((sealedRows[0]!.risk as unknown as { rows?: unknown; rowsKept: number }).rows, undefined);
    assert.equal((sealedRows[0]!.risk as unknown as { rowsKept: number }).rowsKept, 2);
    assert.deepEqual(sealedRows.map(sEvidenceOf), live.map(sEvidenceOf));

    const joined = joinCatalogEvidence(
      [
        { arm: 'T1/broad', id: 'rc3-aaaa', label: 'primary', roles: ['primary'] },
        { arm: 'control', id: 'rc1-f1a8b57cb02455c3', label: 'N/original', roles: ['control'] }
      ],
      sealedRows
    );

    assert.equal(joined.length, 2);
    assert.throws(
      () => joinCatalogEvidence([{ arm: 'T1/broad', id: 'rc3-bbbb', label: 'x', roles: [] }], sealedRows),
      IdentityJoinError
    );
  });
});
