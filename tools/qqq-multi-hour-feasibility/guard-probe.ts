// E4 probe: calls the study's frozen runner guard (src/qqq-multi-hour-feasibility/guard.ts guardRunner) and exits; it never
// opens a door. Used by engineering.ts to show that a missing or official purpose, or a process without --no-maglev, is
// refused before any data access.
import { guardRunner } from '../../src/qqq-multi-hour-feasibility/guard.ts';

const g = guardRunner('qqq-multi-hour-feasibility guard probe');

console.log(`guard passed: purpose ${g.purpose}`);
