// The FROZEN diagnostic specification of PROTOCOL.md §5–§7 (its sha256 is in results/protocol-freeze.json). Every value
// here is a fixed diagnostic bin or convention, never an optimized strategy setting; nothing is selected or ranked by an
// outcome. Changing anything after the freeze is an amendment (AMENDMENTS.md), never silent.

export const SPEC = {
  version: '1.0.0',
  principal: 100_000, // one fixed $100,000 notional slot (descriptive per-observation accounting)
  // trading clock: scheduled regular-session minutes; overnight takes zero trading minutes
  horizons: [15, 30, 60, 120, 180, 240, 360, 480] as const,
  controlHorizons: [15, 30],
  primaryHorizons: [60, 120, 180, 240],
  extendedHorizons: [360, 480],
  // reference exits (predeclared, overnight): the next session's opening trade and its closing print
  nextSessionExits: ['nextOpen', 'nextClose'] as const,
  tolerance: 5, // a missing entry/exit minute: the first present bar within 5 trading minutes, else censored (never interpolated)
  clockStep: 15, // clock anchors k = 15, 30, …, N − 15 completed minutes
  warmupSessions: 21, // states need 20 prior close-to-close returns: anchors/events from the 22nd development session
  lookbacks: [15, 30, 60, 120] as const, // M1 trailing-return lookbacks (same-session; k ≥ L)
  // magnitude edges of the trailing-return / depth bins, fractions: [0, .25%), [.25, .5%), [.5, 1%), [1, 2%), [2%, ∞);
  // lower edge inclusive on |R|; sign separate (R = 0 is "up")
  magnitudeEdges: [0, 0.0025, 0.005, 0.01, 0.02] as const,
  breakoutWindows: [30, 60, 120] as const, // M2: close above the max high of the previous W completed minutes (current bar excluded)
  breakoutRefractory: 30, // minutes between two M2 events of one window
  orbMinutes: 30, // opening range = bars 0 … 29; ORB = first close above its high at t ≥ 30, once per session
  dipThresholds: [0.0025, 0.005, 0.01, 0.02] as const, // D: first close with DD ≥ d below the reference high
  dipRefs: ['S', 'X'] as const, // S = same-session running high (primary); X = trailing 390 scheduled minutes, cross-session (comparison)
  xWindow: 390,
  dipMinMinute: 15, // S-reference events only from completed minute t ≥ 15
  stabMinutes: 15, // stabilization: 15 completed minutes without a new low since arming, while DD ≥ d/2
  rebounds: [0.0025, 0.005] as const, // rebound confirmation: close ≥ post-arming low × (1 + r); common to D and M3
  pullbackDepths: [0.0025, 0.005] as const, // M3 pullback depth p from the session high
  pullbackTrendMin: 0.005, // M3 precondition at arming: session high ≥ opening trade × 1.005 and close ≥ opening trade
  rearmFraction: 0.5, // an episode re-arms only after DD < d/2 (p/2)
  xEpisodeMinutes: 390, // X-reference confirmations within 390 trading minutes of arming; S within the session
  barriers: [0.0025, 0.005, 0.01, 0.02] as const, // symmetric favourable/adverse first-passage levels
  strictTick: 0.01, // "penetration" variant: high ≥ target + $0.01
  costsBps: [0, 2, 5, 10, 20] as const, // per side; 5 = base case
  baseCostBps: 5,
  rates: [0.11, 0.14] as const, // simple annual financing on the principal, calendar nights (0 for same-session)
  baseRate: 0.11,
  volEdges: [0.15, 0.25, 0.4] as const, // annualized σ20 bins: <15%, 15–25%, 25–40%, ≥40%
  todEdges: [60, 270] as const, // anchor minute k: opening [0, 60) = 09:30–10:29, midday [60, 270) = 10:30–13:59, late ≥ 270
  matchedMinCell: 30, // matched-baseline cell fallback threshold
  bootstrap: {
    replicates: 2000,
    cluster: 'ISO week of the entry session',
    minWeeks: 20,
    minN: 30,
    seedLabel: 'qqq-multi-hour-feasibility|bootstrap|v1'
  },
  // noncausal hindsight periods (description only; never an entry input)
  periods: [
    { id: 'q4-2018-selloff', from: '2018-10-01', to: '2018-12-24' },
    { id: 'covid-crash', from: '2020-02-20', to: '2020-03-23' },
    { id: 'covid-recovery', from: '2020-03-24', to: '2020-12-31' },
    { id: 'decline-2022', from: '2022-01-03', to: '2022-12-30' }
  ]
} as const;

export type ExitName = `h${(typeof SPEC.horizons)[number]}` | 'nextOpen' | 'nextClose';
export const exitNames: ExitName[] = [...SPEC.horizons.map((h) => `h${h}` as ExitName), 'nextOpen', 'nextClose'];

export const volBin = (v: number) =>
  Number.isNaN(v) ? -1 : v < SPEC.volEdges[0] ? 0 : v < SPEC.volEdges[1] ? 1 : v < SPEC.volEdges[2] ? 2 : 3;
export const volBinName = ['vol<15%', 'vol15-25%', 'vol25-40%', 'vol>=40%'];
export const todOf = (k: number) => (k < SPEC.todEdges[0] ? 0 : k < SPEC.todEdges[1] ? 1 : 2);
export const todName = ['opening', 'midday', 'late'];
export const periodOf = (date: string) => SPEC.periods.find((p) => date >= p.from && date <= p.to)?.id ?? 'other';
// signed magnitude bin of a return: 0 … 4 for |R| in the edges; negative bins −1 … −5 (R < 0)
export const signedBin = (r: number) => {
  const a = Math.abs(r);
  let b = 0;

  for (let i = 1; i < SPEC.magnitudeEdges.length; i++) if (a >= SPEC.magnitudeEdges[i]!) b = i;
  return r < 0 ? -(b + 1) : b;
};
export const signedBinName = (b: number) => {
  const e = SPEC.magnitudeEdges.map((x) => x * 100);
  const i = b < 0 ? -b - 1 : b;
  const lo = e[i]!;
  const hi = e[i + 1];

  if (b < 0) return hi === undefined ? `<=-${lo}%` : lo === 0 ? `(-${hi},0)%` : `(-${hi},-${lo}]%`;
  return hi === undefined ? `>=+${lo}%` : `[+${lo},+${hi})%`;
};
