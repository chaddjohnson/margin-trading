// Cuts (once) and verifies the study's byte-prefix doors; writes research/qqq-multi-hour-feasibility/data/DOOR_PINS.json.
//   node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/doors.ts --cut
//   node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/doors.ts --verify
// Prints only sizes, hashes, row counts and timestamps (no price).
import fs from 'node:fs';
import path from 'node:path';
import { doorNames, doorPinsFile, rel } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { cutDoors, readPins, verifyDoor } from '../../src/qqq-multi-hour-feasibility/doors.ts';

const mode = process.argv[2];

if (mode === '--cut') {
  if (fs.existsSync(doorPinsFile)) throw new Error(`${rel(doorPinsFile)} exists (write-once); use --verify`);

  const pins = cutDoors();

  fs.mkdirSync(path.dirname(doorPinsFile), { recursive: true });
  fs.writeFileSync(doorPinsFile, `${JSON.stringify(pins, null, 1)}\n`);
  fs.chmodSync(doorPinsFile, 0o444);
  console.log(JSON.stringify(pins, null, 1));
} else if (mode === '--verify') {
  const pins = readPins();
  const again = cutDoors(new Date(pins.createdAt));

  for (const d of doorNames) {
    if (JSON.stringify(again.doors[d]) !== JSON.stringify(pins.doors[d])) throw new Error(`door ${d}: recomputed pin differs`);
    verifyDoor(d, pins, 'verify door pins');
    console.log(`ok ${d} ${pins.doors[d].bytes} bytes ${pins.doors[d].sha256} last ${pins.doors[d].lastRowUtc}`);
  }
  if (again.canonical.sha256 !== pins.canonical.sha256) console.log(`note: the canonical file changed since the pins (appended?): ${again.canonical.sha256}`);
} else throw new Error('use --cut or --verify');
