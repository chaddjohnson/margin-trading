// margin-replay — the command line of a replay (pure; tested in tools/margin-replay/tests/args.test.ts).
import { isSession } from './calendar.ts';

export class ReplayError extends Error {
  constructor(
    readonly code: number,
    message: string
  ) {
    super(message);
  }
}

// Exit status (also documented in margin-replay.sh and README.md).
export const EXIT = { ok: 0, other: 1, usage: 2, policy: 3, data: 4, config: 5, verification: 6 } as const;

export const VARIANT_NAMES = ['N/emergency', 'N/original'] as const;
export type VariantName = (typeof VARIANT_NAMES)[number];

export interface ReplayArgs {
  variant: VariantName;
  to: string | null; // the requested inclusive US market date (null: the latest validated complete common session)
  out: string | null; // the output directory (null: the default runs directory)
  writeOutputs: boolean;
  manifest: string | null; // a dataset manifest every byte read must match
}

export const USAGE = `usage: margin-replay <N/emergency | N/original> [--to YYYY-MM-DD] [--out DIR | --no-out] [--manifest FILE]
  --to       the last US market date included (inclusive, America/New_York); default: the latest complete session that
             BOTH local files hold. A date without a session (weekend, holiday) means the last session before it.
  --out      write the CSV/JSON outputs into DIR (default: a directory named after the run under $MARGIN_REPLAY_RUNS)
  --no-out   print only
  --manifest require the data files to equal this dataset manifest (set by the wrapper for a pinned dataset)`;

const isDate = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`);

  return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === d;
};

export const parseArgs = (argv: readonly string[], env: Record<string, string | undefined> = {}): ReplayArgs => {
  const rest = [...argv];
  let variant: string | undefined;
  let to: string | null = null;
  let out: string | null = null;
  let writeOutputs = true;
  let manifest: string | null = env.MARGIN_REPLAY_DATASET_MANIFEST ?? null;
  const value = (flag: string) => {
    const v = rest.shift();

    if (v === undefined || v.startsWith('--')) throw new ReplayError(EXIT.usage, `${flag} needs a value\n${USAGE}`);
    return v;
  };

  while (rest.length) {
    const a = rest.shift()!;

    if (a === '--to') to = value(a);
    else if (a === '--out') out = value(a);
    else if (a === '--no-out') writeOutputs = false;
    else if (a === '--manifest') manifest = value(a);
    else if (a === '--help' || a === '-h') throw new ReplayError(EXIT.ok, USAGE);
    else if (a.startsWith('-')) throw new ReplayError(EXIT.usage, `unknown option '${a}'\n${USAGE}`);
    else if (variant === undefined) variant = a;
    else throw new ReplayError(EXIT.usage, `unexpected argument '${a}'\n${USAGE}`);
  }

  if (variant === undefined) throw new ReplayError(EXIT.usage, `name the variant\n${USAGE}`);
  if (!(VARIANT_NAMES as readonly string[]).includes(variant))
    throw new ReplayError(EXIT.usage, `unknown variant '${variant}': only ${VARIANT_NAMES.join(' and ')} can be replayed`);
  if (to !== null && !isDate(to)) throw new ReplayError(EXIT.usage, `--to ${to} is not a YYYY-MM-DD date`);
  if (out !== null && !writeOutputs) throw new ReplayError(EXIT.usage, '--out and --no-out exclude each other');
  return { variant: variant as VariantName, to, out, writeOutputs, manifest };
};

// The last session on or before a requested inclusive date (the NYSE calendar of src/lib/calendar.ts); a date outside
// the calendar's coverage (or with no session in it before the date) is a usage error.
export const sessionOnOrBefore = (date: string) => {
  try {
    let d = date;

    for (let i = 0; i < 10 && !isSession(d); i++) d = new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    if (isSession(d)) return d;
  } catch (e) {
    throw new ReplayError(EXIT.usage, `--to ${date}: ${(e as Error).message}`);
  }
  throw new ReplayError(EXIT.usage, `no session within 10 days before ${date}`);
};
