// gpu-phase14: a D1-pool door named so that a child process can rebuild the identical door — a seeded synthetic pool
// fixture (src/gpu-phase14/fixtures.ts), a seeded one-ulp emergency boundary pool door (poolBoundary.ts), or a real
// pinned development door of 1…5 symbols (poolDoors.ts).
import type { PoolDoor } from '../d1-pools/door.ts';
import { poolFixtureDoor } from './fixtures.ts';
import { type PoolDoorName, openPoolDoor } from './poolDoors.ts';
import { poolBoundaryDoor } from './poolBoundary.ts';

export type PoolDoorSpec =
  | { kind: 'pool-fixture'; seed: number; n: number; sessions: number; sparse?: boolean }
  | { kind: 'pool-boundary'; seed: number; n: number; sessions: number }
  | { kind: 'pool-market'; name: PoolDoorName; symbols: string[] };

export const poolDoorLabel = (d: PoolDoorSpec) =>
  d.kind === 'pool-fixture'
    ? `PF${d.seed}x${d.n}${d.sparse ? 's' : ''}`
    : d.kind === 'pool-boundary'
      ? `PB${d.seed}x${d.n}`
      : `${d.name}:${d.symbols.join('+')}`;

export const resolvePoolDoor = async (d: PoolDoorSpec, purpose: string): Promise<PoolDoor> =>
  d.kind === 'pool-fixture'
    ? poolFixtureDoor(d.seed, { n: d.n, sessions: d.sessions, sparse: d.sparse })
    : d.kind === 'pool-boundary'
      ? poolBoundaryDoor(d.seed, d.n, d.sessions)
      : openPoolDoor(d.name, d.symbols, purpose);
