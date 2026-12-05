// GPU Phase 12 tests: the synthetic pool doors of poolDataset.test.ts and, run as a script, one concurrent WRITER process
// of the v3 pool dataset (the atomic publication is a cross-process contract, as for v2: src/gpu-backend/tests/
// datasetChild.ts).
//   node --experimental-transform-types src/d1-pools/tests/poolDatasetChild.ts write <root> <tag> <rounds> <startAt> <gapMs>
//   node --experimental-transform-types src/d1-pools/tests/poolDatasetChild.ts loop  <root>        (exports until killed)
import fs from 'node:fs';
import path from 'node:path';
import { sessionOf, weekdays } from '../../d1-risk-controls/tests/fixtures.ts';
import { Rng, deriveSeed } from '../../optimizer/rng.ts';
import { DatasetCacheError, exportPoolDataset } from '../../gpu-backend/dataset.ts';
import { fixturePoolDoorOf } from '../door.ts';

// a small seeded pool door of `n` symbols; `tag` changes the prices (another dataset under the same door name)
export const testPoolDoor = (name: string, tag: string, sessions: number, n = 4) => {
  const rng = new Rng(deriveSeed('gpu-backend', 'pool-dataset-test', tag));
  const dates = weekdays(sessions, '2017-01-02');
  const symbols = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].slice(0, n);
  const make = (p0: number) => {
    let p = p0;

    return dates.map((date) => {
      p = Math.max(1, Math.round(p * (1 + (rng.next() - 0.5) * 0.04) * 4) / 4);
      const bars = Array.from({ length: 5 }, () => {
        const o = p;

        p = Math.max(1, Math.round(p * (1 + (rng.next() - 0.5) * 0.01) * 4) / 4);
        return { o, c: p };
      });

      return sessionOf(date, bars);
    });
  };

  return fixturePoolDoorOf(name, Object.fromEntries(symbols.map((s, i) => [s, make(20 + 30 * i)])), symbols);
};

export const POOL_NAME = 'pool-dataset-test';
export const poolTargetOf = (dir: string) => path.join(dir, `fixture_${POOL_NAME}.gb3ds`);

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [mode, root, ...rest] = process.argv.slice(2);

  if (mode === 'write') {
    const [tag, rounds, startAt, gap] = rest as [string, string, string, string];
    const door = testPoolDoor(POOL_NAME, tag, 120);
    const out: { round: number; outcome: string; sha256?: string }[] = [];

    for (let r = 0; r < Number(rounds); r++) {
      const at = Number(startAt) + r * Number(gap);

      while (Date.now() < at) {
        /* wait for the round's instant (every writer starts together) */
      }
      try {
        const x = exportPoolDataset(door, path.join(root!, `r${r}`));

        out.push({ round: r, outcome: x.published, sha256: x.sha256 });
      } catch (e) {
        out.push({ round: r, outcome: e instanceof DatasetCacheError ? e.code : `error ${(e as Error).message}` });
      }
    }
    console.log(JSON.stringify({ out }));
  } else if (mode === 'loop') {
    const door = testPoolDoor(POOL_NAME, 'a', 260);

    console.log('started');
    for (let k = 0; ; k++) {
      fs.mkdirSync(path.join(root!, `k${k}`), { recursive: true });
      exportPoolDataset(door, path.join(root!, `k${k}`));
    }
  }
}
