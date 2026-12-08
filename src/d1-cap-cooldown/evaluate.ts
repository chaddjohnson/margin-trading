// The post-cap reentry cooldown's counters in a D1-pool SEARCH RECORD (src/d1-pools/evaluate.ts recordOfPool): one entry
// per book with a cooldown ON, in the candidate's canonical book order, after `cap`. `refused` is the allocator's own count
// of the book's decisions refused by the cooldown (runPoolN's cooldownRefused; the GPU's per-book device counter
// GbPoolOut.cdRefused, decoded into the same field) — ONE function serves both sides. The number of arming events equals
// the record's cap[book].funded (every funded cap exit of a cooled book arms its window).
// An OFF candidate's record has no `cooldown` key at all (byte-identical to the existing record).
import type { CooldownConfigOf } from './config.ts';

export interface CooldownLite {
  sessions: number; // the book's cooldown (exchange trading sessions)
  refused: number; // the book's decisions refused by the cooldown
}

// The one constructor (key order)
export const cooldownLiteOf = (x: CooldownLite): CooldownLite => ({ sessions: x.sessions, refused: x.refused });

export const cooldownOfRun = (
  cd: CooldownConfigOf,
  result: { cooldownRefused?: Record<string, number> }
): Record<string, CooldownLite> => {
  const out: Record<string, CooldownLite> = {};

  for (const [b, v] of Object.entries(cd.books)) {
    if (v.mode !== 'on') continue;

    const refused = result.cooldownRefused?.[b];

    if (refused === undefined) throw new Error(`the pooled result carries no cooldown counter for ${b}`);
    out[b] = cooldownLiteOf({ sessions: v.sessions, refused });
  }
  return out;
};
