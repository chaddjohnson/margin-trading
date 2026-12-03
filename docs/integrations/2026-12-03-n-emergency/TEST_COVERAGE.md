# Test coverage map (brief §4)

Every test runs in `npm test`, Strategy Lab's Vitest suite or Playwright:
- the merged study's suite: `src/d1-gdx-emergency-protection/tests/`, 23 tests, the sealed engine's own tests;
- this integration's tests: `src/gdx-emergency-overlay/tests/`, the Strategy Lab tests and the browser tests.

Real-data tests skip without the git-ignored canonical files. The tables below map each item of the brief to its tests.

## Engine rules

| Brief item | Test(s) |
|---|---|
| OFF parity | study `book.test.ts` "policy OFF: the book is RC 2's exactly" (27 paths × 5 control sets × 4 frictions); `engine.test.ts` "OFF is the existing path exactly"; `realdata.test.ts` (N/original = its sealed figures and signature); `tools/n-emergency/verify-replay.ts` OFF parity at three real endpoints; catalog: the six existing entries are byte-identical (`portfolio-catalog.test.ts`) |
| Inclusive loss threshold | study "a low-triggered emergency exit fills at the level … exactly the threshold (inclusive)", "the resting level is the largest double with the inclusive trigger"; `oracle.test.ts` (independent predicate at the level and one ulp above, 3,095 level fills) |
| Cost/interest denominator and scale | study "the liquidation-equivalent loss equals an independent reconstruction"; `oracle.test.ts` "normalization by the modeled principal" (principals $25k–$1M) |
| Entry-day causality | study "entry session: post-fill observations trigger; pre-fill lows never do"; oracle (30 entry-session exits checked) |
| Gap / open / low fills | study "a gap through the level fills at the opening print …"; `oracle.test.ts` (2,606 gap, 544 minute-open and 3,095 low fills checked independently); `engine.test.ts` funded activation (a gap beyond the threshold) |
| Adaptive horizon boundary | study "horizon: active through age H (inclusive), off from H + 1; the adaptive latch extends it causally" |
| Maximum hold / trailing / protective precedence and tie labels | study "maximum hold at the open versus the emergency stop …", "labelling tie: a gap through both levels keeps the incumbent protective stop and arms nothing"; `engine.test.ts` "precedence: a gap through an ACTIVE trailing stop …" |

## Virtual and funded events

| Brief item | Test(s) |
|---|---|
| Virtual-only activation while another book is funded | `engine.test.ts` "virtual-only activation while D1·VGT holds the slot …"; real data: the 2022-07-05 virtual-only exit (`realdata.test.ts`, `portfolio-emergency.test.ts`, e2e) |
| Funded activation | `engine.test.ts` "funded activation …"; real data: lots 40 and 45 |
| No impact on other books' virtual state | study "the other books are identical in every row"; `engine.test.ts` (D1·VGT book deep-equal OFF/ON in both scenarios) |
| No double realized loss | `engine.test.ts` funded activation (one fill per lot; realized = Σ fills; the lot net = its virtual trade's) |

## Restriction and release

| Brief item | Test(s) |
|---|---|
| New / equal low handling | study "stability and recovery: counters, equal retest …"; `oracle.test.ts` (28,538 new lows and 9,450 equal retests replayed from raw bars) |
| Session counting | study (exit-session exclusion); oracle (S at every completed close) |
| Simultaneous AND at the close | study "AND / OR at one close"; oracle (release per family at one close, 4,633 releases) |
| Next-session eligibility | `engine.test.ts` (released 2021-03-11, eligible 2021-03-12, the incumbent's 03-11 decision prevented); oracle (no decision between the emergency fill and the release close); real data (eligibleFrom 2026-11-24) |
| Existing gate interaction | study "the decline gate keeps running beside the restriction" |
| No expiry | oracle (541 restrictions still open at the end, without any time limit); study "no expiry and the open-at-end record" |
| Repeated episodes | study "repeated episodes re-arm"; `engine.test.ts` funded activation (two episodes) |
| Open restriction at the endpoint | `realdata.test.ts` and `portfolio-emergency.test.ts` (endpoint 2026-11-20: armed 11-18, open, age 2) |

## Windows, identity and refusals

| Brief item | Test(s) |
|---|---|
| Custom windows | `realdata.test.ts` (isolated cold start), `portfolio-emergency.test.ts` (continuous reporting window 2026-11-02 → 2026-12-01 = the CLI's) |
| Cutoff prefix causality | study "causality: a truncated history reproduces every earlier decision …"; `realdata.test.ts` (the run to 2026-11-20 is a prefix of the run to 2026-12-01) |
| Serialization and cache separation | `overlay.test.ts` "identity: … key order and serialization never change it; policies are separated"; Strategy Lab's replay identity includes the catalog entry sha256 (overlay included), the window, the data fingerprint and the implementation fingerprint (`server/portfolios.ts`, unchanged) |
| Negative unsupported-feature requests | `overlay.test.ts` "fail closed …", "unsupported evaluation combinations …", "capability …", "cannot be smuggled …", "outside the GPU compatibility manifest …" |
| Sealed-form outcome regressions | `realdata.test.ts` (the study's own `analyzeRow` on the production replay hashes to the sealed validation details of BASE and the selected row); `verify-replay.ts` (all three endpoints) |

## Reference comparisons and other configurations

| Brief item | Test(s) |
|---|---|
| Independent synthetic oracle | `oracle.test.ts` (written from PROTOCOL §2.1 / §2.4; 400 paths × 6 policies × 3 control sets) |
| Reference replay, complete ledgers | `verify-replay.ts` (every lot, virtual trade, trigger, restriction event, window and match = the sealed details byte for byte); `portfolio-parity.test.ts` + `portfolio-ledgers.ts` "d1gep reference detail" (every funded lot, emergency exit and restriction episode against the recovered study ledger) |
| Existing N/original, New L0 and other configurations with the policy OFF | `portfolio-parity.test.ts` (all seven catalog candidates = their archived targets and ledgers); `portfolio-catalog.test.ts` (existing entries byte-identical); the full `npm test` (every earlier study's regression suite) |
