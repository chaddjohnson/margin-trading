// The FSW reference semantics on the adversarial fixtures (bench/fixtures.ts): each fixture's CPU ledger must be exactly
// the expected trades (entry and exit bars, reason, financing nights). The CUDA kernel is compared with this reference by
// tools/qqq-multi-hour-feasibility/fsw-bench.ts (parity gate).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type FswTrade, simulate } from '../bench/fsw.ts';
import { fixtures } from '../bench/fixtures.ts';

describe('qqq-multi-hour-feasibility: FSW reference semantics on adversarial fixtures', () => {
  for (const f of fixtures())
    it(f.name, () => {
      const ledger: FswTrade[] = [];
      const rec = simulate(f.ds, f.config, ledger);
      const at = (g: number) => {
        let s = 0;

        while (f.ds.start[s + 1]! <= g && s + 1 < f.ds.nSess) s++;
        // g = start[s] + N[s] is the closing print of session s
        if (g === f.ds.start[s + 1] && s + 1 === f.ds.nSess) return [s, f.ds.N[s]!];
        return [s, g - f.ds.start[s]!];
      };

      assert.equal(rec.trades, f.expect.length, `trades: ${JSON.stringify(ledger)}`);
      f.expect.forEach((x, i) => {
        const t = ledger[i]!;
        const exit =
          t.exitG === f.ds.start[x.exitBar[0]]! + f.ds.N[x.exitBar[0]]!
            ? [x.exitBar[0], f.ds.N[x.exitBar[0]]!]
            : at(t.exitG);

        assert.deepEqual(at(t.entryG), x.entryBar, 'entry bar');
        assert.deepEqual(exit, x.exitBar, 'exit bar');
        assert.equal(t.reason, x.reason, 'reason');
        if (x.nights !== undefined) {
          const sIn = at(t.entryG)[0]!;
          const sOut = exit[0]!;

          assert.equal(f.ds.dayNumber[sOut]! - f.ds.dayNumber[sIn]!, x.nights, 'nights');
        }
      });
      assert.ok(Number.isFinite(rec.maxDD) && rec.maxDD >= 0);
    });
});
