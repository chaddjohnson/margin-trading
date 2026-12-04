// gpu-phase12: src/gpu-phase9/doorSpec.ts (this study's door log) plus the one-ulp emergency boundary doors (boundary.ts):
// a door named so that a child process can rebuild the identical door (a market door or window, a seeded adversarial
// fixture, or a seeded boundary door).
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { type DoorKey, openDoor } from './context.ts';
import { fixtureDoor } from '../gpu-phase5/fixtures.ts';
import { boundaryDoor } from './boundary.ts';

export type DoorSpec =
  | { kind: 'market'; name: DoorKey }
  | { kind: 'fixture'; seed: number; sessions: number }
  | { kind: 'boundary'; seed: number; sessions: number };

export const doorLabel = (d: DoorSpec) =>
  d.kind === 'market' ? d.name : d.kind === 'fixture' ? `S${d.seed}` : `B${d.seed}`;
export const resolveDoor = async (d: DoorSpec, purpose: string): Promise<Door> =>
  d.kind === 'market'
    ? openDoor(d.name, purpose)
    : d.kind === 'fixture'
      ? fixtureDoor(d.seed, d.sessions)
      : boundaryDoor(d.seed, d.sessions);
