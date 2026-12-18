// margin-replay — the replay entry point (started through the GPU-policy gate: `npm run margin-replay -- …`, or the
// wrapper tools/margin-replay/margin-replay.sh). See tools/margin-replay/README.md.
//
//   GPU_POLICY_PURPOSE=cpu-reference npm run margin-replay -- N/emergency [--to YYYY-MM-DD] [--out DIR | --no-out]
//
// Prints the full chronological ledger of closed trades, the open real positions marked at the end of the data, the
// emergency/shadow diagnostics and the summary; writes summary.json, trades.csv, open-positions.csv,
// emergency-events.csv (N/emergency), shadow.json, report.txt and run-info.json (the only file with a clock) — one
// directory per run, replaced atomically. Nothing is downloaded and no data file is written.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../../src/vg-d1-growth-joint/context.ts';
import { EXIT, ReplayError, parseArgs } from './args.ts';
import { OPEN_COLUMNS, TRADE_COLUMNS, csv, reportText } from './format.ts';
import { runReplay, summaryOf } from './run.ts';

// the tool's code: the checkout's commit and whether its tools/margin-replay or src differ from it (provenance only)
const toolState = () => {
  try {
    const git = (...a: string[]) => execFileSync('git', ['-C', repoRoot, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

    return { commit: git('rev-parse', 'HEAD'), modified: git('status', '--porcelain', '--', 'tools/margin-replay', 'src', 'package.json') !== '' };
  } catch {
    return { commit: null, modified: null };
  }
};

const writeOutputs = (dir: string, files: Record<string, string>) => {
  const parent = path.dirname(dir);
  const temporary = path.join(parent, `.${path.basename(dir)}.tmp-${process.pid}`);

  fs.mkdirSync(temporary, { recursive: true });
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(temporary, name), content);
  if (fs.existsSync(dir)) {
    const previous = path.join(parent, `.${path.basename(dir)}.old-${process.pid}`);

    fs.renameSync(dir, previous);
    fs.renameSync(temporary, dir);
    fs.rmSync(previous, { recursive: true });
  } else fs.renameSync(temporary, dir);
};

try {
  const args = parseArgs(process.argv.slice(2), process.env);
  const result = await runReplay(args);
  const summary = summaryOf(result);
  const text = reportText(summary);

  process.stdout.write(text);

  if (args.writeOutputs) {
    const label = summary.data.dataset.id ?? `local-${createHash('sha256').update(`${summary.data.files.VGT!.sha256}\n${summary.data.files.GDX!.sha256}`).digest('hex').slice(0, 10)}`;
    const dir = path.resolve(
      args.out ?? path.join(process.env.MARGIN_REPLAY_RUNS ?? path.join(repoRoot, '.cache', 'margin-replay', 'runs'), `${result.variant.slug}_${summary.data.simulationStart}_${summary.data.lastIncludedSession}_${label}`)
    );
    const em = summary.emergency;
    const files: Record<string, string> = {
      'summary.json': `${JSON.stringify(summary, null, 1)}\n`,
      'trades.csv': csv(summary.closedTrades, TRADE_COLUMNS),
      'open-positions.csv': csv(summary.openPositions, OPEN_COLUMNS),
      'shadow.json': `${JSON.stringify({ note: summary.shadow.note, books: summary.shadow.books, funding: result.main.r.result.funding }, null, 1)}\n`,
      'report.txt': text,
      'run-info.json': `${JSON.stringify(
        {
          generated: new Date().toISOString(),
          seconds: result.seconds,
          node: process.version,
          purpose: process.env.GPU_POLICY_PURPOSE ?? null,
          repository: repoRoot,
          tool: toolState(),
          argv: process.argv.slice(2)
        },
        null,
        1
      )}\n`
    };

    if (em)
      files['emergency-events.csv'] = csv(
        [
          ...em.exits.map((x) => ({
            event: 'emergency exit',
            session: x.session,
            scope: x.scope === 'funded' ? 'FUNDED' : 'VIRTUAL ONLY',
            trade: x.lot,
            virtualTrade: x.trade,
            detail: `${x.reason} (${x.kind}) fill ${x.fillEt ?? ''} @ ${x.fillRaw}; level ${x.level}; loss at fill ${x.lossAtFill}`,
            fundedNet: x.fundedNet,
            virtualNet: x.virtualNet
          })),
          ...em.episodes.map((e) => ({
            event: 'restriction',
            session: e.armed.date,
            scope: e.armed.scope === 'funded' ? 'FUNDED' : 'VIRTUAL ONLY',
            trade: e.armed.lot,
            virtualTrade: e.armed.trade,
            detail: `refused sessions ${e.refusals.map((r) => r.date).join(' ') || 'none'}; new lows ${e.newLows}; ${e.released ? `released ${e.released.date} (${e.released.reason}), eligible from ${e.released.eligibleFrom}` : `open at the end (${e.openAtEnd?.date})`}`,
            fundedNet: null,
            virtualNet: null
          }))
        ].sort((a, b) => a.session.localeCompare(b.session)),
        ['event', 'session', 'scope', 'trade', 'virtualTrade', 'detail', 'fundedNet', 'virtualNet']
      );
    writeOutputs(dir, files);
    console.info(`\nwritten: ${dir}`);
  }
} catch (e) {
  if (e instanceof ReplayError) {
    (e.code === EXIT.ok ? console.info : console.error)(e.code === EXIT.ok ? e.message : `margin-replay: ${e.message}`);
    process.exitCode = e.code;
  } else {
    console.error(`margin-replay: ${(e as Error).stack ?? e}`);
    process.exitCode = EXIT.other;
  }
}
