// Assignment 4 S5: seal the ONE evaluation vintage (door.ts pinVintage; refuses before the sealed, committed formal
// validation and refuses a second pin).
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/final/pin.ts [--through YYYY-MM-DD]
import { pinVintage } from './door.ts';

const args = process.argv.slice(2);
const through = args.includes('--through') ? args[args.indexOf('--through') + 1] : undefined;
const v = await pinVintage(through ? { through } : {});

console.log(JSON.stringify({ end: v.end, sessions: v.sessions, pins: Object.fromEntries(Object.entries(v.pins).map(([s, p]) => [s, { bytes: p.bytes, sha256: p.sha256, rows: p.rows, lastRowUtc: p.lastRowUtc }])) }, null, 1));
