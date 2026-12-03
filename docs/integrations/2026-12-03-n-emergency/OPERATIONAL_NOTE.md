# Operational note — N/emergency

- **What it is.** On 2026-12-03 you chose N/emergency for capital protection. It is N/original with one change on
  D1·GDX: an emergency stop at 9.75 % of the position's principal (liquidation-equivalent: 5 bps costs per side and
  accrued 11 % interest included). After any emergency exit — funded or virtual only — new D1·GDX entries are blocked
  until one completed session close meets both conditions: no new episode low in that session, and a close at least
  1.00 % above the episode low. N/original stays unchanged and remains the immutable reference.
- **The evidence is thin.** Two funded emergency exits make up the whole historical record (2016-01-04 → 2026-12-01):
  - July 2026, lot 40, adverse. A gap sold it at −$10,436.07; N/original's maximum hold realized −$9,113.94.
  - November 2026, lot 45, favourable. The stop sold it at −$9,750.00; N/original's protective stop realized
    −$16,225.15. This November episode is what motivated the study.
  - There was also one virtual-only exit (2022-07-05) that briefly restricted D1·GDX.
- **Costs and risks of the policy.**
  - A virtual (unfunded) emergency exit blocks D1·GDX entries too. Those entries could have been profitable.
  - A gap can make the realized loss larger than 9.75 %; it was 10.44 % in July 2026.
  - The policy is not demonstrated to generalize: there is no independent holdout and no prospective proof.
  - It is not statistically qualified and not deployment-qualified.
- **What it is not.** It is not a trading instruction. Strategy Lab and the CLI only replay history; no order is placed,
  and no live trading or further parameter search is authorized.
