// Writes src/multi-security-d1-pool/search.ts by the mechanical derivation of src/multi-security-d1-pool/derive.ts (the
// pilot's frozen lane + P9-MSFT's declared substitutions). The study test re-derives it and requires byte equality.
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/derive.ts
import fs from 'node:fs';
import { deriveSearchFromDisk, derivedSearchFile } from '../../src/multi-security-d1-pool/derive.ts';

fs.writeFileSync(derivedSearchFile, deriveSearchFromDisk());
console.log(`wrote ${derivedSearchFile}`);
