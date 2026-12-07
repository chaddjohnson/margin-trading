# MSD1-A04D — feature contract: the optional per-book post-cap reentry cooldown (frozen before implementation)

Status: **FROZEN** once its sha256 is recorded in `RESEARCH_RECOVERY.md` and the commit that adds this file exists, before
any implementation, acceptance or real-data result of the feature. Never edited afterwards; a change is an entry in
`AMENDMENTS.md` stating what existed when it was made. Brief: `brief/BRIEF.md` (sha256
`b82dc63e45ac6e04dc593f01577be1954af9de16bbbb92580a3f7d53f056bb89`, 92 lines + a final line without newline, 26,127
bytes, read in full to "**Stop after A04D handoff.**"), §3.1–§3.3.

## 1. State machine confirmed against the code (brief §3.1, before implementing)

- The virtual D1 books never see funding (`src/d1-pools/evaluate.ts`: each enabled book is run standalone; refusals never
  feed back). The allocator `runPoolN` (`src/d1-pools/pool.ts`; CUDA `poolCore`, `gb_pool.cuh`, one template for both
  topologies) replays the books' virtual trades on one minute timeline with one funded slot; at one instant, decisions
  (`decideUntil`) precede exits (`exitsAt`) and fills.
- A FUNDED exit is an exit fill of the lot that holds the slot (`exitFill(open, f)`), and every such fill carries the
  virtual fill's canonical reason (CPU string; GPU reason code in `GbLotFill.reason`). A funded unconditional-maximum-hold
  exit is therefore exactly a funded exit fill whose reason is `'unconditional maximum hold'` (`src/d1-hold-cap/config.ts`
  `CAP_REASON`, GPU `RS_CAP` = 14). It is distinguishable reliably on both engines; a virtual-only cap exit never reaches
  the allocator. **No blocker.**
- Because the cooldown restricts FUNDING only, it is an ALLOCATOR rule (`runPoolN` / `poolCore`), not a book rule: the
  virtual books (`d1Book`, the CPU books, the cap layer) are not changed, and the book cache key is unchanged.

## 2. Behaviour

1. **Configuration.** Per book, independently: OFF (default) or ON with an integer number N of **exchange trading
   sessions**, N ∈ 1 … 252 (the supported generic domain; ≈ one trading year; engineering validity, not a research box).
   Initial research domain OFF / 1 / 2 / 3 / 5 / 10 (A04D's pilot).
2. **Trigger.** A funded exit fill of book b whose canonical reason is `'unconditional maximum hold'` (the A04 cap exit;
   never the conditional legacy `'maximum hold'`), profitable, losing or zero. A virtual-only cap exit (the book's trade
   unfunded) never arms or restarts it. Every other exit reason (trailing, protective, emergency, gap variants, buffered
   intraday loss, conditional maximum hold) never arms or extends it; when such a decision takes precedence at a due cap's
   open (A04's precedence, unchanged), the exit keeps its reason and no cooldown is armed.
3. **Session counting.** The session index is the pool door's common calendar index (the canonical regular sessions of
   the door; every symbol of a pool door shares it, `poolDoorOf`): weekends and holidays are not sessions; an early close
   is a session; a session with few bars counts as one session. Not elapsed hours, not calendar days, not bars.
4. **Window.** A cap exit fill on session index S arms `blockedUntil[b] = S + N`. From the cap-exit instant, a decision of
   book b whose decision session `dS` satisfies `dS < S + N` is refused; eligibility resumes at the open of session S + N.
   S counts as session 1 (N = 1: the rest of the exit session is blocked, the next session's open is eligible; N = 2: the
   exit session and the next session are blocked). A cooldown extending past the door's end has no further effect.
5. **Order of evaluation at one instant.** Decisions precede same-instant exits (unchanged). A decision of book b at the
   instant of its own funded exit cannot occur (b's virtual trade is still open; the existing invariant
   `C_POOL_DECIDE_HOLDING` / the CPU throw). Every later decision of b is checked against the armed window before any
   allocation, so a same-session same-book reallocation after the exit is refused.
6. **Refusal.** The blocked decision is **refused**, never queued, deferred or resurrected at expiry; the book's virtual
   trade continues and exits exactly as before (no virtual state, high-water mark, continuation, re-entry or decline-gate
   condition changes; no feedback). Later decisions of the book after expiry are eligible under every other existing rule.
7. **Refusal reason and precedence.** A new canonical funding refusal reason `'post-cap cooldown'` (GPU refusal code
   `R_COOLDOWN` = 5). The reasons are tested in this order: component disabled → before the funding start → blackout →
   (the existing holding invariant) → **post-cap cooldown** → slot occupied → granted. (An eligibility condition precedes
   capacity, as the blackout does; the detail funding log keeps the occupant, so a cooldown refusal while another lot holds
   the slot is distinguishable from a binding one.)
8. **Other books.** Unaffected: the exit frees the slot at the exit instant under the existing allocator semantics;
   another book's later decision is granted or refused as before (a decision at the funded exit's own instant still sees
   the slot occupied).
9. **Emergency.** The emergency restriction is a book rule (virtual; no decision while active); the cooldown is an
   allocator rule. Funding needs both clear plus every legacy condition; neither resets, shortens or arms the other. No
   numerical emergency policy changes.
10. **Requires the cap.** A cooldown ON for a book whose hold cap is OFF is **refused** (configuration and domain
    validation, encoder, server admission). A cooldown on a disabled book is refused. Topologies: D1-only pools of 1–5
    books; the legacy topology never carries a cooldown. Six or more books remain refused.
11. **Not authorized here:** a global pool cooldown, a crash switch, a queue, a late-entry mechanism, a change to the
    existing loss-triggered re-entry rules, a change to the cap's age, exit or precedence.

## 3. Configuration, identity and record (CPU reference `src/d1-cap-cooldown/`)

- `PoolCandidate.cooldown?: { version: 1, books: { 'D1:<SYM>': { mode: 'on', sessions: N } | { mode: 'off' } } } | null`.
  Unknown keys, versions, books, non-integer, non-finite, zero, negative and out-of-domain values are refused before any
  data are read. Canonical form: ON books only, in topology book order; no ON book → no `cooldown` key.
- **OFF is never serialized**: a candidate's identity entry of a book gains `cooldown: N` (after `cap`) only when ON; every
  OFF candidate's identity (`dp1-…`), evaluation key, archive key and record is byte-identical to before.
- **Allocator option** `runPoolN(…, { cooldown: { 'D1:<SYM>': N } })`; absent = OFF (bit-identical behaviour and output).
- **Compact record**, only for a candidate with a cooldown: `cooldown: { 'D1:<SYM>': { sessions: N, refused: k } }` per
  cooled book (k = the book's decisions refused by the cooldown). The pooled result's `refusals` map gains
  `'post-cap cooldown'` when k > 0 (the existing per-reason map). The arming count equals the record's
  `cap[book].funded` (every funded cap exit arms).
- **Detail record:** each refused decision's funding row carries reason `'post-cap cooldown'` with its occupant fields.

## 4. Optimization domain (for later SD03/A05; the A04D pilot uses fixed values)

- `PoolDomain.cooldown?: { version: 1, books: { 'D1:<SYM>': { mode: 'off' } | { mode: 'fixed', sessions } |
  { mode: 'search', allowOff, sessions: [N1 < … < Nk] } } }`. A non-OFF cooldown mode requires the book's cap domain to be
  non-OFF (fixed or search); otherwise refused.
- Genes (appended after the cap genes): per searchable book an `on` gene (categorical, only with `allowOff`) and a
  `sessions` gene (ordinal, only with > 1 value). **Conditional activity:** when the book's decoded cap is OFF, every
  cooldown gene of the book is inactive (canonical level 0) and the decoded cooldown is OFF; when its `on` gene is 0, the
  `sessions` gene is inactive. A fixed cooldown applies whenever the book's cap is ON. Decode → encode is the identity on
  canonical genomes; a domain without a cooldown hashes, decodes and counts exactly as before.

## 5. GPU (CUDA counterpart; full checklist §2 cycle; new acceptance)

- Protocol **v8**. Feature bit **43** `F_D1_CAP_COOLDOWN` (bits 43–47 unused on every branch). Funding refusal code
  `R_COOLDOWN = 5` (detail funding log).
- `GbPoolIn` grows from 896 to **928** bytes: `int32_t cooldown[GB_MAX_POOL_BOOKS]` (0 = OFF, else 1 … 252) and 3 padding
  ints appended. `GbPoolOut` grows from 896 to **928** bytes: `int32_t cdRefused[GB_MAX_POOL_BOOKS]` and 3 padding ints
  appended. The legacy kind-0 structs (`GbCandIn`, `GbCandOut`, `GbD1In`, …) and dataset v3 are unchanged; a v7 server
  refuses a v8 batch and a v8 server a v7 batch (version check).
- The rule lives once in `poolCore` (the legacy instantiation passes no cooldown: OFF). Server admission: a cooldown only
  with the bit, only on a present book whose `capDays > 0`, never on an empty slot, within 0 … 252; the bit never on a
  legacy batch.
- Enforcement: the acceptance record's explicit `poolCapability.capCooldown = { kind: 'post-cap reentry cooldown',
  version: 1, minSessions: 1, maxSessions: 252, unit: 'exchange trading sessions', trigger: 'funded unconditional maximum
  hold exit', modes: ['off', 'fixed', 'search'], requires: 'holdCap', topologies: 'd1-only pools' }`; a cooldown-reaching
  official domain under a record without it is refused.

## 6. Acceptance requirements (brief §3.2–§3.3; the GPU Phase 14 protocol fixes the gates)

OFF identity (pre-feature records, cap OFF and ON; 1–2 and 3–5 books; A01 COPX-free candidates, A03 COPX-free
configurations and A04 COPX-free capped records with explicit and omitted OFF); CPU = GPU on complete canonical records
(record, books, pooled replay, funding log, envelope) for ≥ 100,000 seeded cooled candidates over 1–5 books, mixed
cap/cooldown/emergency, every option set; planted synthetic scenarios (virtual-only cap exits; funded profitable/losing cap
exits; non-cap reasons; precedence at a due cap; same-instant competing decisions; several same-book opportunities inside
the window; the exact expiry open; weekends, holidays, early close, sparse bars; door end; independent books; emergency
coexistence; no queue; blocked signals leaving the virtual book unchanged); a CPU census; deterministic keys and
serialization; invalid options and topologies refused before data access; mini-optimization identity with searchable and
fixed cooldown genes (GPU = CPU, worker counts, stop/kill/resume); sanitizer; negative and tamper cases; reproducible
build; RTX 5090 device check; throughput and VRAM for OFF / ON / mixed. Acceptance fixtures use synthetic books or eligible
real securities only (**no COPX empirical candidate in any new run**).
