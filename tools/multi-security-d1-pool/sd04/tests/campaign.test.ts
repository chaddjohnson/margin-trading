// MSD1-SD04 campaign controller fixtures (PROTOCOL-1.2.0.md §7; no market data, no GPU): campaign.sh runs in a temporary
// git repository with stub stage commands (tests only; SD04_STUBS) that write fake records. Checks the order of steps (R1a
// after the first round-A job and before the rest; R1b after the first round-B job holding P2; R2 at C21), commits and their
// verification, the job-records tarballs, idempotent reruns, resume after a failure, and every stop (reprojection 3,
// reconciliation mismatch 4, a checkpoint without subjects 6, the disk reserve 7).
//
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test \
//     tools/multi-security-d1-pool/sd04/tests/campaign.test.ts
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CAMPAIGN = path.resolve(import.meta.dirname, '..', 'campaign.sh');
const S = 'research/multi-security-d1-pool/security-discovery04';
const dirs: string[] = [];

after(() => {
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
});

// the stubs: three superset doors per round (d1, d2, d3); plan-C keeps d1 and d2; P2 evidence only in d2's round-B record
// (so R1b needs a second round-B job); C19 slice rows only in d2's C21 round-A record (so R2 needs a second job)
const STUBS = String.raw`
CALLS=$SD04_TEST_DIR/calls.log
DOORS="d1 d2 d3"
P2_DOORS=${'$'}{P2_DOORS-d2}
SLICE_DOORS=${'$'}{SLICE_DOORS-d2}
next_of() { case $1 in C19) echo C21 ;; C21) echo C23 ;; C23) echo C24 ;; esac; }
round_doors() {
  local c=$1 r=$2 d
  for d in $DOORS; do
    if [ "$r" = C ]; then grep -qx "$d" "$S/results/$c/plan-C.json" 2>/dev/null || continue; fi
    [ -e "$S/results/$c/$r/$d.json.gz" ] || echo "$d"
  done
  return 0
}
official() {
  echo "official $*" >> "$CALLS"
  local cmd=$1 c="" r="" limit=999 d n=0
  shift
  while [ $# -gt 0 ]; do
    case $1 in --cutoff) c=$2; shift 2 ;; --round) r=$2; shift 2 ;; --limit) limit=$2; shift 2 ;; --note) shift 2 ;; *) shift ;; esac
  done
  mkdir -p "$S/results/$c"
  case $cmd in
    round)
      for d in $(round_doors "$c" "$r"); do
        [ $n -lt $limit ] || break
        mkdir -p "$S/results/jobs/sd04-$c-$r-$d"
        echo '{}' > "$S/results/jobs/sd04-$c-$r-$d/job.json"
        [ "${'$'}{FAIL_AT:-}" = "$c $r $d" ] && return 1
        echo '{}' > "$S/results/jobs/sd04-$c-$r-$d/complete.json"
        mkdir -p research/multi-security-d1-pool/results/gpu-attestations
        echo '{}' > "research/multi-security-d1-pool/results/gpu-attestations/sd04-$c-$r-$d.json"
        mkdir -p "$S/results/$c/$r"
        echo "$c $r $d" | gzip -n > "$S/results/$c/$r/$d.json.gz"
        n=$((n + 1))
      done
      [ "${'$'}{ROUND_EXIT3_AT:-}" = "$c $r" ] && return 3
      return 0 ;;
    plan-b) echo plan > "$S/results/$c/plan-B.json" ;;
    plan-c) printf '%s\n' d1 d2 > "$S/results/$c/plan-C.json" ;;
    select) echo '{}' > "$S/results/$c/selection.json" ;;
    reproject) [ "${'$'}{REPROJECT_EXIT:-}" = "$c" ] && return 3 ;;
    *) return 2 ;;
  esac
  return 0
}
recon() {
  echo "recon $*" >> "$CALLS"
  local c=${'$'}{3:-} d
  mkdir -p "$S/results/recon"
  case $1 in
    r1a)
      ls "$S/results/$c/A/"*.json.gz > /dev/null 2>&1 || return 5
      if [ "${'$'}{R1A_FAIL:-}" = "$c" ]; then echo '{"ok":false}' > "$S/results/recon/R1a-$c-d1.json"; return 4; fi
      echo '{"ok":true}' > "$S/results/recon/R1a-$c-d1.json" ;;
    r1b)
      for d in $P2_DOORS; do
        if [ -e "$S/results/$c/B/$d.json.gz" ]; then
          if [ "${'$'}{R1B_FAIL:-}" = "$c" ]; then echo '{"ok":false}' > "$S/results/recon/R1b-$c.json"; return 4; fi
          echo '{"ok":true}' > "$S/results/recon/R1b-$c.json"
          return 0
        fi
      done
      return 5 ;;
    r2)
      for d in $SLICE_DOORS; do
        if [ -e "$S/results/C21/A/$d.json.gz" ]; then
          [ -e "$S/results/replay/C19/$d.json.gz" ] || return 2
          echo '{"ok":true}' > "$S/results/recon/R2-C21-$d.json"
          return 0
        fi
      done
      return 5 ;;
    *) return 2 ;;
  esac
  return 0
}
replay() {
  echo "replay $*" >> "$CALLS"
  local d nx
  case $1 in
    replay)
      nx=$(next_of "$3")
      mkdir -p "$S/results/replay/$3"
      for d in $DOORS; do
        if [ -e "$S/results/$nx/A/$d.json.gz" ]; then echo "$d" | gzip -n > "$S/results/replay/$3/$d.json.gz"; fi
      done ;;
    replay-all) mkdir -p "$S/results/replay"; echo '{}' > "$S/results/replay/$3.json" ;;
    chains) mkdir -p "$S/results/chronology"; echo x | gzip -n > "$S/results/chronology/chains.json.gz" ;;
    *) return 2 ;;
  esac
  return 0
}
pending() { round_doors "$1" "$2" | wc -l | tr -d ' '; }
zstdclose() { echo "zstd $*" >> "$CALLS"; }
datasetclose() { echo "datasets $*" >> "$CALLS"; }
free_bytes() { echo "${'$'}{FREE:-999999999999999}"; }
`;

const git = (repo: string, ...a: string[]) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
const setup = () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sd04-campaign-'));

  dirs.push(repo);
  git(repo, 'init', '-q', '-b', 'test');
  git(repo, 'config', 'user.name', 'fixture');
  git(repo, 'config', 'user.email', 'fixture@example.invalid');
  fs.mkdirSync(path.join(repo, S, 'results'), { recursive: true });
  fs.writeFileSync(path.join(repo, S, 'results', '.keep'), '');
  fs.writeFileSync(path.join(repo, '.gitignore'), `${S}/results/jobs/\n`);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'init');
  fs.writeFileSync(path.join(repo, 'stubs.sh'), STUBS);
  return repo;
};
const run = (repo: string, env: Record<string, string> = {}, cutoffs = 'C19 C21 C23 C24') => {
  const r = spawnSync('bash', [CAMPAIGN], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH!,
      HOME: process.env.HOME!,
      SD04_REPO: repo,
      SD04_STUBS: path.join(repo, 'stubs.sh'),
      SD04_TEST_DIR: repo,
      SD04_CUTOFFS: cutoffs,
      ...env
    }
  });

  return { code: r.status, out: r.stdout + r.stderr };
};
const calls = (repo: string) =>
  fs.existsSync(path.join(repo, 'calls.log')) ? fs.readFileSync(path.join(repo, 'calls.log'), 'utf8').trim().split('\n') : [];
const statusRows = (repo: string) =>
  fs
    .readFileSync(path.join(repo, S, 'evidence', 'am4', 'campaign-status.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { step: string; state: string; exit?: number; head?: string });
const clean = (repo: string) => git(repo, 'status', '--porcelain', '--', `${S}/results`, `${S}/storage`) === '';
const idx = (cs: string[], s: string, from = 0) => {
  const i = cs.findIndex((c, j) => j >= from && c === s);

  assert.ok(i >= 0, `missing call: ${s}`);
  return i;
};

describe('campaign controller (stub stages)', () => {
  it('runs the whole campaign in the protocol order and commits every step', () => {
    const repo = setup();
    const r = run(repo);

    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /SD04-CAMPAIGN COMPLETE/);
    assert.ok(clean(repo));

    const cs = calls(repo);
    const a1 = idx(cs, 'official round --cutoff C19 --round A --limit 1 --resume --drop-datasets');
    const r1a = idx(cs, 'recon r1a --cutoff C19');
    const aRest = idx(cs, 'official round --cutoff C19 --round A --resume --drop-datasets');
    const zA = idx(cs, 'zstd sd04-C19-A-');
    const pb = idx(cs, 'official plan-b --cutoff C19');
    const b1 = idx(cs, 'official round --cutoff C19 --round B --limit 1 --resume --drop-datasets');
    const b2 = idx(cs, 'official round --cutoff C19 --round B --limit 1 --resume --drop-datasets', b1 + 1); // d1 has no P2
    const bRest = idx(cs, 'official round --cutoff C19 --round B --resume --drop-datasets');
    const pc = idx(cs, 'official plan-c --cutoff C19');
    const cr = idx(cs, 'official round --cutoff C19 --round C --resume --drop-datasets');
    const ds = idx(cs, 'datasets D19 C19');
    const sel = idx(cs, 'official select --cutoff C19');
    const rp = idx(cs, 'official reproject --cutoff C19 --note after select C19 (controller)');

    for (const [x, y] of [
      [a1, r1a],
      [r1a, aRest],
      [aRest, zA],
      [zA, pb],
      [pb, b1],
      [b1, b2],
      [b2, bRest],
      [bRest, pc],
      [pc, cr],
      [cr, ds],
      [ds, sel],
      [sel, rp]
    ])
      assert.ok(x! < y!, `${cs[x!]} before ${cs[y!]}`);
    // R1b ran pending once (after the first B job), then reconciled after the second
    assert.equal(cs.filter((c) => c === 'recon r1b --cutoff C19').length, 3);
    // C21: R2 needs the second round-A job (the slice rows are in d2), before the rest of round A
    const c21a1 = idx(cs, 'official round --cutoff C21 --round A --limit 1 --resume --drop-datasets');
    const c21a2 = idx(cs, 'official round --cutoff C21 --round A --limit 1 --resume --drop-datasets', c21a1 + 1);
    const r2 = cs.lastIndexOf('recon r2');
    const c21Rest = idx(cs, 'official round --cutoff C21 --round A --resume --drop-datasets');
    const rpl = idx(cs, 'replay replay-all --fold C19 --workers 6');

    assert.ok(c21a1 < c21a2 && c21a2 < r2 && r2 < c21Rest && c21Rest < rpl);
    assert.ok(fs.existsSync(path.join(repo, S, 'results', 'recon', 'R2-C21-d2.json')));
    // no R2 outside C21; replays of C21 and C23 at C23 and C24; chains once at the end
    assert.equal(cs.filter((c) => c === 'recon r2').length, 2);
    assert.ok(idx(cs, 'replay replay-all --fold C21 --workers 6') > idx(cs, 'official round --cutoff C23 --round A --resume --drop-datasets'));
    assert.equal(cs.filter((c) => c === 'replay chains').length, 1);
    assert.equal(cs.at(-1), 'replay chains');
    // round C ran only the plan-C remainder (d1, d2); the tarballs and their sha256 are committed
    assert.equal(fs.existsSync(path.join(repo, S, 'results', 'C19', 'C', 'd3.json.gz')), false);
    for (const c of ['C19', 'C24'])
      for (const rd of ['A', 'B', 'C']) {
        const tb = `${S}/results/${c}/${rd}/job-records.tar.zst`;

        assert.ok(git(repo, 'ls-files', tb, `${tb}.sha256`).split('\n').length === 2, tb);
        const listed = execFileSync('tar', ['--zstd', '-tf', path.join(repo, tb)], { encoding: 'utf8' });

        assert.ok(listed.includes(`sd04-${c}-${rd}-d1/complete.json`));
      }
    // the status file is JSON lines; every commit row carries a head that exists
    const rows = statusRows(repo);

    assert.equal(rows.at(-2)!.step, 'controller');
    assert.equal(rows.at(-2)!.state, 'complete');
    for (const x of rows.filter((x) => x.step.startsWith('commit:')))
      assert.equal(git(repo, 'cat-file', '-t', x.head!), 'commit');
    assert.ok(Number(git(repo, 'rev-list', '--count', 'HEAD')) > 40);
  });

  it('a rerun after completion runs no stage again', () => {
    const repo = setup();

    assert.equal(run(repo).code, 0);
    const n = calls(repo).length;
    const r = run(repo);

    assert.equal(r.code, 0, r.out);
    assert.deepEqual(calls(repo).slice(n), []);
    assert.ok(clean(repo));
  });

  it('an operational failure stops with its exit; the rerun resumes without repeating sealed steps', () => {
    const repo = setup();
    const r = run(repo, { FAIL_AT: 'C21 B d2' });

    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /STOP at B1 C21 \(exit 1\)|STOP at B C21 \(exit 1\)/);
    assert.ok(clean(repo)); // the records sealed before the failure are committed
    assert.ok(fs.existsSync(path.join(repo, S, 'results', 'jobs', 'sd04-C21-B-d2', 'job.json'))); // unpaired job
    assert.equal(fs.existsSync(path.join(repo, S, 'results', 'C21', 'B', 'd2.json.gz')), false);

    const n = calls(repo).length;
    const again = run(repo);

    assert.equal(again.code, 0, again.out);
    const rest = calls(repo).slice(n);

    assert.equal(rest.filter((c) => /--cutoff C19/.test(c) && c.startsWith('official round')).length, 0);
    assert.equal(rest.filter((c) => /official round --cutoff C21 --round A/.test(c)).length, 0);
    assert.ok(rest.includes('official round --cutoff C21 --round B --limit 1 --resume --drop-datasets'));
    assert.ok(fs.existsSync(path.join(repo, S, 'results', 'C21', 'B', 'd2.json.gz')));
  });

  it('a reconciliation mismatch stops (exit 4) before any further campaign work, its evidence committed', () => {
    for (const [env, file, last] of [
      [{ R1A_FAIL: 'C21' }, 'R1a-C21-d1.json', 'recon r1a --cutoff C21'],
      [{ R1B_FAIL: 'C19' }, 'R1b-C19.json', 'recon r1b --cutoff C19']
    ] as const) {
      const repo = setup();
      const r = run(repo, env);

      assert.equal(r.code, 4, r.out);
      assert.equal(git(repo, 'ls-files', `${S}/results/recon/${file}`), `${S}/results/recon/${file}`);
      assert.equal(calls(repo).at(-1), last);
      assert.ok(clean(repo));
    }
  });

  it('a reprojection beyond the bounds stops (exit 3) at the safe point; the rerun resumes there', () => {
    const repo = setup();
    const r = run(repo, { REPROJECT_EXIT: 'C19' });

    assert.equal(r.code, 3, r.out);
    assert.equal(git(repo, 'ls-files', `${S}/results/C19/selection.json`), `${S}/results/C19/selection.json`);
    assert.equal(
      calls(repo).some((c) => c.includes('C21')),
      false
    );

    const n = calls(repo).length;

    assert.equal(run(repo).code, 0);
    const rest = calls(repo).slice(n);

    assert.equal(rest[0], 'official reproject --cutoff C19 --note after select C19 (controller)');
    assert.equal(rest.filter((c) => c.startsWith('official select --cutoff C19')).length, 0);
  });

  it('an in-round drift stop (exit 3) stops the controller', () => {
    const repo = setup();
    const r = run(repo, { ROUND_EXIT3_AT: 'C19 B' });

    assert.equal(r.code, 3, r.out);
    assert.equal(
      calls(repo).some((c) => c.startsWith('official plan-c')),
      false
    );
  });

  it('a checkpoint that never gets subjects stops (exit 6)', () => {
    const repo = setup();
    const r = run(repo, { P2_DOORS: '' }, 'C19');

    assert.equal(r.code, 6, r.out);
    assert.match(r.out, /R1b C19 \(round B complete without P2 evidence\)/);
    assert.equal(
      calls(repo).some((c) => c.startsWith('official round --cutoff C19 --round B --resume')),
      false
    );
    const r2 = setup();

    assert.equal(run(r2, { SLICE_DOORS: '' }, 'C19 C21').code, 6);
  });

  it('commits every SD04 GPU attestation and none of another study', () => {
    const repo = setup();
    const att = 'research/multi-security-d1-pool/results/gpu-attestations';

    fs.mkdirSync(path.join(repo, att), { recursive: true });
    fs.writeFileSync(path.join(repo, att, 'a04-other-study.json'), '{}\n');
    assert.equal(run(repo, {}, 'C19').code, 0);
    const tracked = git(repo, 'ls-files', att).split('\n');

    assert.equal(tracked.length, 8); // C19: A d1–d3, B d1–d3, C d1–d2
    assert.ok(tracked.every((f) => path.basename(f).startsWith('sd04-')));
    assert.equal(git(repo, 'status', '--porcelain', '--', att), `?? ${att}/a04-other-study.json`);
  });

  it('never commits a change staged outside the campaign paths', () => {
    const repo = setup();

    fs.writeFileSync(path.join(repo, 'unrelated.md'), 'staged by someone else\n');
    git(repo, 'add', 'unrelated.md');
    assert.equal(run(repo, {}, 'C19').code, 0);
    assert.equal(git(repo, 'log', '--all', '--format=%H', '--', 'unrelated.md'), '');
    assert.equal(git(repo, 'diff', '--cached', '--name-only'), 'unrelated.md');
  });

  it('free space below the reserve stops (exit 7) before the round', () => {
    const repo = setup();
    const r = run(repo, { FREE: String(99 * 1024 ** 3) });

    assert.equal(r.code, 7, r.out);
    assert.equal(
      calls(repo).some((c) => c.startsWith('official')),
      false
    );
    const warn = setup();

    assert.equal(run(warn, { FREE: String(110 * 1024 ** 3) }, 'C19').code, 0);
    assert.ok(statusRows(warn).some((x) => x.state === 'warn'));
  });
});
