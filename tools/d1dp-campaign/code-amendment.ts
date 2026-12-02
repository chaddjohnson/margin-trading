// Seal a CODE AMENDMENT of the campaign's code closure (the chain src/d1dp-campaign/freeze.ts allowedCodeDigests verifies:
// results/amendments/<id>.json {from, to}, sealed and committed). P5-NS's record schema (src/vg-l0-n-successor/main.ts
// codeAmendment: kind, id, why, from, to, head, t) with the campaign's own seal(). Fail closed: the code closure and the
// protocol documents must be committed (the record names the commit that contains the change), the revision-2 freeze
// must verify, the new digest must differ from the chain's head, and an amendment id is written once.
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/code-amendment.ts --id A1 --why "<text>" [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { activeFreeze, allowedCodeDigests, amendmentsDir } from '../../src/d1dp-campaign/freeze.ts';
import { codeDigest, dirtyCode, headCommit, rel, seal } from '../../src/d1dp-campaign/records.ts';
import { studyDocsR2 } from '../../src/d1dp-campaign/stages.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const id = opt('id');
const why = opt('why');

if (!id || !/^A\d+$/.test(id) || !why) throw new Error('--id A<n> --why <text>');

const dirty = dirtyCode(studyDocsR2);

if (dirty.length) throw new Error(`commit the code closure and the protocol documents first: ${dirty.slice(0, 5).join('; ')}`);

const freeze = activeFreeze({ requireRevision2: true, checkCode: false });
const chain = allowedCodeDigests(freeze.codeDigest);
const to = codeDigest();
const file = path.join(amendmentsDir, `${id}.json`);

if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
if (to === chain.at(-1)) throw new Error('the code closure equals the chain head: nothing to amend');

const record = { kind: 'code amendment', id, why, from: chain.at(-1)!, to, head: headCommit(), t: new Date().toISOString() };

if (args.includes('--dry-run')) console.log(JSON.stringify(record, null, 1));
else console.log(`sealed ${rel(file)} ${seal(file, record, `code amendment ${id}`)}: ${record.from.slice(0, 12)} → ${to.slice(0, 12)}`);
