// MSD1-SD04 engineering tests (CPU, data-safe: sealed SD03 JSON records and synthetic files only; no price row is read).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-sd04/tests/*.test.ts
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { candidateId } from '../../d1-pools/config.ts';
import { prefixFileOf } from '../../d1-pools/door.ts';
import { d1PoolDomain } from '../../gpu-backend/domain.ts';
import { FEATURE } from '../../gpu-backend/layout.ts';
import { candidateOf } from '../../multi-security-d1-pool-sd03/adapter.ts';
import { doorSpecOf } from '../../multi-security-d1-pool-sd03/doors.ts';
import { SYMBOLS, cutoffKeys } from '../context.ts';
import { banksOf } from '../banks.ts';
import {
  AdmissionError,
  admit,
  assignDoors,
  censusSizes,
  configAt,
  configCount,
  configIndexOf,
  configKey,
  parseConfigKey,
  subsetByName,
  subsets
} from '../enumerate.ts';
import { COLUMNS, confirmFamilies, poolCandidate, selectFamilies, unitsOf } from '../candidate.ts';
import { controlSample, frameOf, frameRef, globalP2List, plainConfigs, robustOrder, sampleIndices } from '../strata.ts';
import { GATE_CHARGE, domainOf, launchRefusal } from '../jobs.ts';
import { openSd04Door } from '../doors.ts';
import { P2_PER_CENTRE, STRESSES } from '../evidence.ts';
import { cutoffCounts } from '../plan.ts';

const capDays = (b: { mode: string; days?: number } | undefined) => (b && b.mode === 'on' ? b.days! : null);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sd04-test-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('enumeration (brief §5.1)', () => {
  it('has 1,023 subsets in canonical order: 11 / 55 / 165 / 330 / 462', () => {
    const s = subsets();

    assert.equal(s.length, 1023);
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((k) => s.filter((x) => x.size === k).length),
      [11, 55, 165, 330, 462]
    );
    assert.equal(s[0]!.name, 'DE');
    assert.equal(s[11]!.name, 'DE+GDX');
    assert.equal(s.at(-1)!.name, 'SLV+XLV+KBE+XBI+ITB');
    s.forEach((x, i) => assert.equal(x.index, i));
  });

  it('reproduces the brief census for every cutoff from the sealed SD03 banks', () => {
    const want = { C19: 1_388_649, C21: 936_209, C23: 1_148_099, C24: 1_148_099 };

    for (const c of cutoffKeys) assert.equal(censusSizes(banksOf(c)).total, want[c]);
    assert.deepEqual(censusSizes(banksOf('C24')).bySize, [51, 1181, 16391, 151491, 978985]);
  });

  it('maps configuration indices and member tuples both ways', () => {
    const banks = banksOf('C21');

    for (const s of [subsetByName('DE'), subsetByName('GDX+SLV'), subsetByName('DE+IBB+XLB+KBE+ITB')]) {
      const n = configCount(s, banks);

      for (const i of [0, 1, n >> 1, n - 1]) {
        const t = configAt(s, banks, i);

        assert.equal(configIndexOf(s, banks, t), i);
        assert.deepEqual(parseConfigKey(configKey(s, t)).tuple, t);
      }
      assert.throws(() => configAt(s, banks, n));
    }
  });

  it('refuses empty, oversize, duplicate, unknown and excluded requests before any data access', () => {
    for (const bad of [
      [],
      ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA'],
      ['DE', 'DE'],
      ['ZZZ'],
      ['COPX'],
      ['VGT'],
      ['IYT'],
      ['DIS']
    ])
      assert.throws(() => admit(bad), AdmissionError);
    assert.deepEqual(admit(['ITB', 'DE']), ['DE', 'ITB']);
  });

  it('assigns every subset to one 5-symbol superset door containing it', () => {
    const a = assignDoors(banksOf('C24'));

    assert.equal(a.supersets.length, 462);
    for (const s of subsets()) {
      const d = subsetByName(a.doorOf[s.name]!);

      assert.equal(d.size, 5);
      assert.ok(
        s.symbols.every((x) => d.symbols.includes(x)),
        `${s.name} on ${d.name}`
      );
    }
    assert.equal(
      Object.values(a.load).reduce((x, y) => x + y, 0),
      1_148_099
    );
  });
});

describe('banks (brief G2)', () => {
  it('keeps every distinct qualified member of every sealed SD03 bank', () => {
    for (const c of cutoffKeys) {
      const b = banksOf(c);

      for (const s of SYMBOLS) {
        assert.ok(b[s].length >= 1 && b[s].length <= 5);
        assert.equal(new Set(b[s].map((m) => m.id)).size, b[s].length);
        assert.ok(
          b[s].some((m) => m.plain),
          `${c} ${s} has a plain member`
        );
      }
    }
  });
});

describe('candidates (PROTOCOL.md §5.2)', () => {
  it('a one-book candidate is SD03’s own for every bank member', () => {
    for (const c of cutoffKeys)
      for (const s of SYMBOLS)
        for (const m of banksOf(c)[s])
          assert.equal(candidateId(poolCandidate([{ symbol: s, cfg: m.cfg }])), candidateId(candidateOf(s, m.cfg)));
  });

  it('keeps the book order, each member’s cap and emergency, and no cooldown', () => {
    const banks = banksOf('C24');
    const s = subsetByName('DE+GDX+IBB+XME+XLB');
    const t = configAt(s, banks, 7);
    const members = t.map((m, j) => ({ symbol: s.symbols[j]!, cfg: banks[s.symbols[j]!][m]!.cfg }));
    const cand = poolCandidate(members);

    assert.deepEqual(
      cand.topology.books.map((b) => b.id),
      s.symbols.map((x) => `D1:${x}`)
    );
    for (const m of members) {
      assert.equal(capDays(cand.cap?.books[`D1:${m.symbol}`]), m.cfg.sd3.cap);
      assert.equal(Boolean(cand.emergency?.books[`D1:${m.symbol}`]), m.cfg.sd3.em);
    }
    assert.equal((cand as { cooldown?: unknown }).cooldown, undefined);
    assert.throws(() => poolCandidate([...members].reverse()));
  });

  it('the superset domain reaches the cap and never a cooldown', () => {
    const f = d1PoolDomain(domainOf(['DE', 'GDX', 'IBB', 'XME', 'XLB']), { risk: true }).features;

    assert.notEqual(f & FEATURE.D1_HOLD_CAP, 0n);
    assert.equal(f & FEATURE.D1_CAP_COOLDOWN, 0n);
  });
});

describe('the joint instrument (PROTOCOL.md §6)', () => {
  it('uses common random numbers: the units depend on role, rep and cutoff only', () => {
    assert.equal(unitsOf('select', 1, 'C19').length, 128);
    assert.equal(unitsOf('select', 1, 'C19')[0]!.length, COLUMNS);
    assert.notDeepEqual(unitsOf('select', 1, 'C19')[0], unitsOf('confirm', 1, 'C19')[0]);
    assert.notDeepEqual(unitsOf('select', 1, 'C19')[0], unitsOf('select', 1, 'C21')[0]);
  });

  it('is deterministic, fixes cap and emergency, and drops the centre and repeats', () => {
    const banks = banksOf('C19');
    const s = subsetByName('DE+EWA');
    const t = configAt(s, banks, 3);
    const members = t.map((m, j) => ({ symbol: s.symbols[j]!, cfg: banks[s.symbols[j]!][m]!.cfg }));
    const a = selectFamilies(members, 'C19');
    const b = selectFamilies(members, 'C19');

    assert.deepEqual(
      a.map((f) => f.draws.map((d) => d.id)),
      b.map((f) => f.draws.map((d) => d.id))
    );
    for (const f of [...a, ...confirmFamilies(members, 'C19')]) {
      assert.ok(f.draws.length <= 128);
      assert.equal(f.draws.length + f.invalid + f.duplicates, 128);
      assert.ok(!f.draws.some((d) => d.id === candidateId(poolCandidate(members))));
      for (const d of f.draws)
        for (const m of members) {
          assert.equal(capDays(d.candidate.cap?.books[`D1:${m.symbol}`]), m.cfg.sd3.cap);
          assert.equal(Boolean(d.candidate.emergency?.books[`D1:${m.symbol}`]), m.cfg.sd3.em);
        }
    }
  });
});

describe('strata and orders (PROTOCOL.md §7–§8)', () => {
  it('samples without replacement, deterministically', () => {
    const x = sampleIndices(10_000, 500, [1, 2, 3, 4]);

    assert.equal(new Set(x).size, 500);
    assert.ok(x.every((i) => i >= 0 && i < 10_000));
    assert.deepEqual(x, sampleIndices(10_000, 500, [1, 2, 3, 4]));
    assert.notDeepEqual(x, sampleIndices(10_000, 500, [1, 2, 3, 5]));
    assert.deepEqual(sampleIndices(7, 500, [1, 2, 3, 4]), [0, 1, 2, 3, 4, 5, 6]);
  });

  it('maps frame positions to configurations and draws 500 controls per size 3–5', () => {
    const banks = banksOf('C24');

    for (const k of [3, 4, 5]) {
      const f = frameOf(k, banks);
      const n = f.reduce((a, x) => a + x.count, 0);
      const last = frameRef(f, n - 1);

      assert.equal(subsets()[last.subset]!.size, k);
      assert.equal(last.config, configCount(subsets()[last.subset]!, banks) - 1);
    }

    const ctrl = controlSample('C24', banks);

    for (const k of [3, 4, 5]) assert.equal(ctrl[k]!.length, 500);
  });

  it('lists the all-plain configurations of a subset', () => {
    const banks = banksOf('C19');
    const s = subsetByName('IBB+XME');
    const p = plainConfigs(s, banks);

    assert.equal(p.missing.length, 0);
    assert.equal(p.refs.length, banks.IBB.filter((m) => m.plain).length * banks.XME.filter((m) => m.plain).length);
  });

  it('orders by the SD03 band rule (2 % band, selection P10, then the ties)', () => {
    const r = (key: string, robust: number, p10: number, p90Dd = 1) => ({
      key,
      id: key,
      robust,
      p10,
      p90Dd,
      bdLiq: 0,
      dd: 0,
      plLiq: 0,
      activeInputs: 0
    });
    const o = robustOrder([r('a', 1000, 100), r('b', 985, 300), r('c', 900, 900), r('d', 1000, 100, 0)]);

    assert.deepEqual(
      o.map((x) => x.key),
      ['b', 'd', 'a', 'c']
    );
  });

  it('adds protected centres until 100 are listed', () => {
    const xs = Array.from({ length: 2000 }, (_v, i) => ({
      key: `k${i}`,
      id: `k${i}`,
      robust: 10_000 - i,
      p10: 0,
      p90Dd: 0,
      bdLiq: 0,
      dd: 0,
      plLiq: 0,
      activeInputs: 0,
      strata: i >= 900 ? ['S7'] : i < 50 ? ['S4'] : ['S2'],
      centreNet: i % 7 === 0 ? 1e6 - i : i,
      riskPass: i % 2 === 0
    }));
    const L = globalP2List(xs);

    assert.equal(L.top.length, 600);
    assert.equal(L.added.length, 50);
    assert.equal(L.protectedListed, 100);
    // the promotion guard: 250 further centres by centre net among risk-pass ones, none already listed
    assert.equal(L.profit.length, 250);

    const listed = new Set([...L.top, ...L.added].map((x) => x.key));

    assert.ok(L.profit.every((x) => x.riskPass && !listed.has(x.key)));
    assert.ok(L.profit.every((x, j) => j === 0 || L.profit[j - 1]!.centreNet >= x.centreNet));
    assert.ok(L.profit.length / (L.top.length + L.added.length + L.profit.length) >= 0.25);
  });

  it('counts the exact worst case of every cutoff', () => {
    const k = cutoffCounts('C24');

    assert.equal(k.census.total, 1_148_099);
    assert.equal(k.p2Centres, 1023 * 2 + 950);
    assert.equal(P2_PER_CENTRE, 394);
    assert.equal(Object.keys(STRESSES).length, 8);
  });
});

describe('doors and data boundary (brief §4)', () => {
  it('refuses unknown, FULL and post-2024 doors before reading a byte', async () => {
    for (const d of ['D25', 'FULL', 'V25']) await assert.rejects(() => openSd04Door(d as never, ['DE'], 'test'));
    await assert.rejects(() => openSd04Door('D24', ['DE', 'DE'], 'test'), AdmissionError);
    assert.ok(doorSpecOf('DE', 'D24').last <= '2024-12-31');
  });

  it('reads only the pinned byte prefix: future rows mutated or appended change nothing; truncation is refused', () => {
    const rows = ['"2024-12-31T15:59:00Z",1,1,1,1,100', '"2024-12-31T16:00:00Z",2,2,2,2,100'];
    const prefix = `${rows.join('\n')}\n`;
    const src = path.join(tmp, 'src.csv');
    const spec = {
      name: 'T',
      first: '2024-12-31',
      last: '2024-12-31',
      capUtc: '2025-01-01T05:00:00Z',
      symbols: [] as never[],
      splitsLedger: { file: '', sha256: '' },
      cacheDir: path.join(tmp, 'cache')
    };
    const p = {
      symbol: 'DE',
      file: src,
      bytes: Buffer.byteLength(prefix),
      sha256: createHash('sha256').update(prefix).digest('hex'),
      lastRowUtc: '2024-12-31T16:00:00Z',
      sessions: 1,
      splits: []
    };

    fs.writeFileSync(src, `${prefix}"2025-01-02T15:00:00Z",9,9,9,9,1\n`);

    const a = fs.readFileSync(prefixFileOf(spec, p, tmp));

    fs.writeFileSync(src, `${prefix}"2025-01-02T15:00:00Z",99,99,99,99,7\n"2026-01-02T15:00:00Z",1,1,1,1,1\n`);
    fs.rmSync(path.join(tmp, 'cache'), { recursive: true });

    const b = fs.readFileSync(prefixFileOf(spec, p, tmp));

    assert.deepEqual(a, b);
    fs.writeFileSync(src, prefix.slice(0, -5));
    fs.rmSync(path.join(tmp, 'cache'), { recursive: true });
    assert.throws(() => prefixFileOf(spec, p, tmp));
  });
});

describe('resource guard (brief G4)', () => {
  it('refuses a job past either ceiling or the disk reserve', () => {
    const o = { job: 'j', planned: 1_000_000, plannedHours: 0.5, diskBytes: 1e9 };

    assert.equal(launchRefusal({ requested: 0, gpuJobHours: 0 }, o, 300 * 1024 ** 3), null);
    assert.match(
      launchRefusal({ requested: 39_500_000 - GATE_CHARGE, gpuJobHours: 0 }, o, 300 * 1024 ** 3)!,
      /requested/
    );
    assert.match(launchRefusal({ requested: 0, gpuJobHours: 54.6 }, o, 300 * 1024 ** 3)!, /GPU-job hours/); // AM3: 55 h
    assert.match(launchRefusal({ requested: 0, gpuJobHours: 0 }, o, 100.5 * 1024 ** 3)!, /reserve/);
  });
});
