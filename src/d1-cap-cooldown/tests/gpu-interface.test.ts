// The post-cap reentry cooldown's GPU interface (protocol v8, GPU Phase 14; no GPU and no market data needed): the pool
// structs grow to 928 bytes with the cooldown array (and the output's per-book counters); an OFF candidate encodes exactly
// the existing pool bytes (every cooldown 0, no capability bit) whatever the OFF form; a cooled book's sessions land in its
// slot with F_D1_CAP_COOLDOWN; the encoder refuses a cooldown without the book's cap; a pool domain's capability is
// derived by encoding (the bit only when a cooldown is reachable); the acceptance record's explicit capCooldown (and its
// requirement of holdCap) decides whether a cooldown-reaching domain is accepted.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { poolFixtureDoor } from '../../gpu-phase12/fixtures.ts';
import { randomPoolSubjects, searchPoolDomain } from '../../gpu-phase12/poolSubjects.ts';
import { FEATURE, PROTOCOL_VERSION, PoolIn, PoolOut, REFUSALS, SUPPORTED } from '../../gpu-backend/layout.ts';
import { encodePoolTask, poolCooldownFeature } from '../../gpu-backend/encode.ts';
import { d1PoolDomain } from '../../gpu-backend/domain.ts';
import { type AcceptanceRecord, poolCapabilityProblem } from '../../gpu-backend/acceptance.ts';
import { canonicalCandidate } from '../../d1-pools/config.ts';
import { canonicalPoolDomain } from '../../d1-pools/genome.ts';
import { bookIdsOf, topologyOf } from '../../d1-pools/topology.ts';
import { COOLDOWN_REASON } from '../config.ts';

const door = poolFixtureDoor(5, { n: 4, sessions: 120 });
const t = topologyOf(door.symbols);
const ids = bookIdsOf(t);
const subjects = randomPoolSubjects(t, 6, 'A04D-GPU-IF', 'mixed');
const capAll = {
  version: 1 as const,
  books: Object.fromEntries(ids.map((b) => [b, { mode: 'on' as const, days: 10 }]))
};
const task = (pool: unknown) => ({ k: 'x', pool: pool as never, options: {}, detail: false });
const cdAt = (j: number) => PoolIn.offsets.cooldown! + 4 * j;

test('protocol v8: the cooldown bit 43 is supported; the pool structs are 928 bytes; R_COOLDOWN is the refusal reason 5', () => {
  assert.equal(PROTOCOL_VERSION, 8);
  assert.equal(FEATURE.D1_CAP_COOLDOWN, 1n << 43n);
  assert.ok((SUPPORTED & FEATURE.D1_CAP_COOLDOWN) !== 0n);
  assert.equal(SUPPORTED & (1n << 44n), 0n);
  assert.equal(PoolIn.size, 928);
  assert.equal(PoolOut.size, 928);
  assert.equal(REFUSALS[5], COOLDOWN_REASON);
});

test('an OFF candidate encodes the same bytes whatever the OFF form (absent, null, empty, every book off): every cooldown 0, no bit', () => {
  for (const s of subjects)
    for (const cap of [null, capAll]) {
      const ref = encodePoolTask(door, task(canonicalCandidate({ ...s.cand, cap })), 0, 0);

      assert.equal(ref.features & FEATURE.D1_CAP_COOLDOWN, 0n);
      for (let j = 0; j < 5; j++) assert.equal(ref.bytes.readInt32LE(cdAt(j)), 0);
      for (const cooldown of [
        null,
        { version: 1, books: {} },
        { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'off' }])) }
      ]) {
        const e = encodePoolTask(door, task({ ...s.cand, cap, cooldown }), 0, 0);

        assert.ok(e.bytes.equals(ref.bytes));
        assert.equal(e.features, ref.features);
      }
    }
});

test("a cooled book's sessions land in its slot with the capability bit; the other slots stay 0", () => {
  for (const [j, b] of ids.entries()) {
    const c = canonicalCandidate({
      ...subjects[0]!.cand,
      cap: capAll,
      cooldown: { version: 1, books: { [b]: { mode: 'on', sessions: j + 2 } } }
    });
    const e = encodePoolTask(door, task(c), 0, 0);

    assert.ok((e.features & FEATURE.D1_CAP_COOLDOWN) !== 0n);
    for (let k = 0; k < 5; k++) assert.equal(e.bytes.readInt32LE(cdAt(k)), k === j ? j + 2 : 0);
    for (let k = 0; k < 3; k++) assert.equal(e.bytes.readInt32LE(PoolIn.offsets.pad2! + 4 * k), 0);
  }
  assert.throws(() => poolCooldownFeature(2, null), /without the book's unconditional maximum hold/);
  assert.throws(() => poolCooldownFeature(253, 10), /sessions must be an integer/);
  assert.equal(poolCooldownFeature(null, 10), 0n);
});

test('the domain capability is derived by encoding: the cooldown bit only when a cooldown is reachable', () => {
  const base = searchPoolDomain(t, 'mixed');
  const cap = {
    version: 1,
    books: { [ids[0]!]: { mode: 'search', allowOff: true, days: [5, 30] }, [ids[1]!]: { mode: 'fixed', days: 30 } }
  };
  const none = d1PoolDomain(canonicalPoolDomain({ ...base, cap }));
  const fixed = d1PoolDomain(
    canonicalPoolDomain({
      ...base,
      cap,
      cooldown: { version: 1, books: { [ids[1]!]: { mode: 'fixed', sessions: 2 } } }
    })
  );
  const search = d1PoolDomain(
    canonicalPoolDomain({
      ...base,
      cap,
      cooldown: { version: 1, books: { [ids[0]!]: { mode: 'search', allowOff: true, sessions: [1, 10] } } }
    })
  );

  assert.equal(none.features & FEATURE.D1_CAP_COOLDOWN, 0n);
  assert.ok((fixed.features & FEATURE.D1_CAP_COOLDOWN) !== 0n);
  assert.ok((search.features & FEATURE.D1_CAP_COOLDOWN) !== 0n);
  assert.notEqual(fixed.pool.domainHash, none.pool.domainHash);
});

test("the record's explicit capCooldown decides a cooldown-reaching domain; it requires holdCap", () => {
  const pc = {
    kind: 'd1-only shared-capital pool',
    maxBooks: 5,
    sizes: [1, 2, 3, 4, 5],
    emergency: ['off', 'fixed', 'search'],
    topologyVersion: 1,
    candidateVersion: 1,
    protocolVersion: 8,
    datasetVersion: 3
  };
  const holdCap = {
    kind: 'unconditional maximum hold',
    version: 1,
    minDays: 1,
    maxDays: 3650,
    modes: ['off', 'fixed', 'search'],
    topologies: 'd1-only pools'
  };
  const capCooldown = {
    kind: 'post-cap reentry cooldown',
    version: 1,
    minSessions: 1,
    maxSessions: 252,
    unit: 'exchange trading sessions',
    trigger: 'funded unconditional maximum hold exit',
    modes: ['off', 'fixed', 'search'],
    requires: 'holdCap',
    topologies: 'd1-only pools'
  };
  const rec = (x: Record<string, unknown>) => ({ poolCapability: { ...pc, ...x } }) as unknown as AcceptanceRecord;

  assert.match(poolCapabilityProblem(rec({ holdCap }), 4, true, true)!, /accepts no post-cap reentry cooldown/);
  assert.equal(poolCapabilityProblem(rec({ holdCap, capCooldown }), 4, true, true), null);
  assert.equal(poolCapabilityProblem(rec({ holdCap }), 4, true, false), null);
  assert.match(
    poolCapabilityProblem(rec({ holdCap, capCooldown: { ...capCooldown, trigger: 'any exit' } }), 4, true, true)!,
    /malformed post-cap-reentry-cooldown/
  );
  assert.match(poolCapabilityProblem(rec({ capCooldown }), 4, true, true)!, /unconditional maximum hold/);
  assert.match(poolCapabilityProblem(rec({ capCooldown }), 4, false, true)!, /without the unconditional maximum hold/);
});
