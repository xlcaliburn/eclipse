# Iteration 67 — The power economy, three ways: marks that carry power, reactors you can actually find, missiles that hit (specced 2026-09-08)

> **Status: Stage A (67.2, reactor stratum) and Stage B (67.1, marks
> carry power) IMPLEMENTED and verified (2026-09-08); Stage C (67.3,
> guided missiles, D4) remains DEFERRED — not built.** `npx tsc -b
> --force` clean after each stage; `npx vitest run` green throughout
> (1027 after Stage A; 1031 after Stage B); `npx vite build` clean; sim
> smoke (`agent.test.ts`, all 7 commanders) zero `rejectedDispatch`
> after each stage. `npm run balance` (fixtures) was
> byte-identical baseline → Stage A(a) → Stage A(b) → Stage B, as
> predicted (fixtures never call `drawShopOffers`/`canEquip`/
> `powerBudget`). `npm run balance:full` (n=500/commander): Stage A(a)
> (slot only, old policy) moved every named commander's act-1 clear by
> ≤1.4pp vs the pre-67 baseline — the ">2pp" Fission-price trigger did
> NOT fire, confirming the old policy was near-inert, as 67.4 predicted.
> Stage A(b) (+ `reactor1` in policy) moved several commanders 3.0-3.8pp
> further (merchant, engineer, spymaster, warlord) — over the >3pp
> "policy is doing the work" line, reported per 64's discipline, no
> tuning applied (the direction is DOWN: an early reactor buy trades
> tempo other early buys would have provided, at n=500/current
> mid-flight-tree noise levels this is not chased further). Stage B's
> `balance:full` table came back byte-identical to Stage A(b)'s — the
> exact "regression tripwire, not a measurement" result 67.4 predicted
> (the floor agent's `upgradeMark` only marks the cheapest, usually
> common, hull, which is D1's own "common II is +0" case). Mobile
> (375px) live-checked: the shop's 9-card grid (3 category sub-grids:
> weapon 3 / defense 3-4 / systems 2) holds 60.8's 2-column floor with
> zero horizontal overflow (`body.scrollWidth === window.innerWidth`
> exactly); the shipyard's mark-upgrade row renders its new "+1
> universal slot, +N power" detail cleanly at the same width. See the
> implementing session's final report for the full MARK_POWER table,
> per-commander balance numbers, and file list. Not committed — left in
> the working tree per instruction.
>
> **Original spec status (pre-implementation, 2026-09-08): decisions
> D1-D3, D5-D6 CONFIRMED; D4 (missiles, 67.3) explicitly DEFERRED —
> "I think I will leave missiles as is for now."** Every line ref below
> is approximate — re-read the file before editing.
>
> **Concurrency warning**: iteration 65 (commander roster rework) is
> IMPLEMENTED but UNCOMMITTED in this same tree as of this spec (`git
> status` shows `scripts/sim/policy.ts`, `scripts/sim/agent.ts`,
> `src/game/combatEngine.ts`, `src/components/FleetPanel.tsx`,
> `FleetOverlay.tsx` and ~15 more modified). 67 touches four of those same
> files (policy.ts, agent.ts, combatEngine.ts, FleetPanel/FleetOverlay).
> Commit 65 before starting 67, or every `git stash` before/after
> measurement in 67's Verification section will be measuring 65 too.

## Motivation (tester feedback, STROBE, verbatim)

Problem 1 — hull marks:

> "I'd like to see 'upgrading' ships give them additional power"
> "There could be a specific ship type that gets more when you upgrade
> it versus others"
> "I think +1 for the first upgrade"
> "And +2 for the second"
> "Only for rare+ ships"
> "Upgrading common ships only gives +1 power on the second upgrade"
> "As the ship upgrade is right now, I don't feel incentivized to ever
> use it because the ship never had enough power for the additional
> slots"

Problem 2 — reactor supply:

> "the power banks '+3 power' items are quite sparse"

(The "+3 power" item is the Fission reactor, `reactor1`, common, 3cr.)

Problem 3 — missiles:

> "Missiles are incredibly underwhelming because if the dice system I
> think" (sic — "because of")

## Grounding (verified 2026-09-08; line refs approximate — re-read first)

### Problem 1 — a mark is a slot with no plant behind it

- `src/game/ship.ts` `effectiveSlotLayout` (~410-424): `const markBonus =
  mark ? mark - 1 : 0;` appended as `'universal'` slots. Mark II = +1
  slot, III = +2. **Confirmed.**
- `src/game/ship.ts` `powerBudget(frameId, equipped)` (~475-477):
  `getFrame(frameId).power + equippedPowerGen(equipped)`. **No `mark`
  parameter exists** — the budget cannot see a mark. Its own comment
  (~466-474) and `layoutFeasibility`'s (~505-512) both document this as
  deliberate: "Someone will eventually read 'a bay upgrade doesn't add
  power' as a bug — it isn't; a marked-up ship wants a reactor." That is
  iteration 58's granted-slot rule, applied to marks by iteration 59.3
  (`plans/iteration-59.md` ~117-119, ~183). STROBE's report is exactly the
  reading that comment predicted.
- `src/game/ship.test.ts` ~679-690 pins the rule: "a mark slot carries no
  power … `powerBudget('interceptor', atBudget)` unmoved by the mark."
  This test must be flipped, not deleted (67.1).
- `src/components/ShipyardMarkSection.tsx` ~41-42 and ~71: explainer copy
  "(no extra power — bring a reactor if you fill it)" and the button
  detail "+1 universal slot". `src/wiki/Wiki.tsx` ~420-423 says the same.
- Pricing: `src/game/reducer/shop.ts` `markUpgradeCost` (~375-384):
  `ceil(frameCost(...) × 0.5)` for II, `× 0.75` for III, off the
  commander-discounted frame cost. `canUpgradeMark` (~397-401): shipyard
  only, not a mercenary, mark < 3. `UPGRADE_MARK` (~607-622) just sets
  `mark: targetMark`.
- **Why the slot is structurally dead**: iteration 58.1 standardized
  innate power to `slotCount + TIER_INDEX[rarity]` (`frames.ts` ~76-82;
  `types.ts` `TIER_INDEX` common 0 / rare 1 / epic 2 / legendary 3). So a
  common hull has exactly 1 power per slot — a full loadout of common
  parts (draw 1 each, `RARITY_POWER`) consumes 100% of innate power, and
  the mark's extra slot arrives with 0. A rare+ hull's 1-3 points of tier
  slack is what 58 intended to be spent on its first rare/epic part, so by
  the time a player is marking, it is usually gone too.
- **Frame rarity IS available where marks are computed**: `Frame.rarity`
  is a required field (`frames.ts` ~61); `getFrame(ship.frameId).rarity`
  is one call away from anything holding a `frameId`. One wrinkle: the
  Flagship (`'cruiser'`) carries `rarity: 'common'` with the comment
  "never sold — the starting ship, rarity is unused but required"
  (~116). A rare-vs-common split keyed naively off that field would
  classify the run's most-marked hull as common. See D2.
- The roster by rarity (for the split): common — Interceptor (innate 3),
  Derelict (2), Corvette (3), Frigate (3), Sloop (3), Picket (3); rare —
  Bastion (5), Freighter (5), Disruptor (5), Gunboat (5); epic —
  Dreadnought (10), Cruiser (6), Destroyer (7), Battleship (8);
  legendary — Aegis (10), Valkyrie (9), Titan (12); Flagship 8 (exception).
- Mark prices at today's frame costs (II / III, no discounts):
  Interceptor 3/5, Frigate 4/6, Corvette 4/6, Bastion 6/9, Freighter and
  Disruptor 7/10, Gunboat 7/11, Flagship 7/11, Cruiser 11/17, Destroyer
  12/18, Battleship 14/21, Dreadnought 15/23, Valkyrie 19/29, Aegis 21/32,
  Titan 24/36.
- Reactor ladder for comparison (`parts.ts` ~723-758): Fission +3 / 3cr,
  Fusion +5 / 6cr, Tachyon +7 / 10cr, Zero-point +9 / 15cr, each
  occupying one systems/universal slot, `power` (draw) 0.
- **Bastion detail**: `W D D D`, zero systems/universal slots, so it can
  never host a reactor (its documented 58.1 exception). A mark is the ONLY
  way a Bastion ever gets a universal slot — and therefore the only way
  it ever gets reactor access. Whatever power a mark grants matters most
  on exactly this hull.
- Sim: `scripts/sim/agent.ts` `upgradeMark` (~371-389) marks only at
  fleet cap with spare credits, cheapest hull first; `canFit` passes
  `ship.mark` into `canEquip`, so a mark-aware `powerBudget` reaches the
  agent for free.

### Problem 2 — one shop slot, seventeen parts, four reactors

- `src/game/reducer/shop.ts` ~227-232: `SYSTEMS_POOL = PARTS.filter(p =>
  p.type === 'computer' || p.type === 'drive' || p.type === 'reactor')`,
  with the comment: "how often that's enough exposure for a reactor
  specifically is 58's own open question #1, not something to fix here."
  `plans/iteration-58.md` ~283 ("Open questions 1. Reactor availability:
  is the 1-of-8 systems stratum enough exposure?") confirms it was flagged
  and deferred. STROBE's report is independent confirmation, not news.
- `drawShopOffers` (~414-433): fixed 8-slot layout `[W, W, W, D, D, D,
  SYSTEMS, ACTIVE]`; `SHOP_OFFER_COUNT = 8` (~40); Armada mandate slices
  off the last (active) slot. `SIGNATURE_SLOT` (~323-330): engineer 7,
  spymaster 3, warlord 0, **admiral 6**, corsair 1, breaker 2.
- `drawRarityWeighted` (~276-297): roll a tier by `RARITY_WEIGHTS`
  (common 0.73 / rare 0.20 / epic 0.05 / legendary 0.02, ~238-243), then
  uniform within (pool ∩ tier ∖ taken), falling back down then up a tier.
  The three pools are disjoint by type and the systems draw precedes the
  active draw, so `taken` never affects the systems slot's odds.
- **SYSTEMS_POOL today, counted from `parts.ts`** (17 parts):
  - computer (8): comp1 C, comp2 R, comp3 E, uplink2 E, override E,
    tacrelay E, ecm E, commandmatrix L
  - drive (5): init1 C, init2 R, thrusters R, init3 E, vectorsync L
  - reactor (4): reactor1 C, reactor2 R, reactor3 E, reactor4 L
  - by tier: **common 3, rare 4, epic 7, legendary 3**
- **Per-store-visit odds of a reactor in the systems slot**:
  `0.73×(1/3) + 0.20×(1/4) + 0.05×(1/7) + 0.02×(1/3)` = 0.243 + 0.050 +
  0.007 + 0.007 = **30.7%** for any reactor; **Fission 24.3%**, Fusion
  5.0%, Tachyon 0.7%, Zero-point 0.7%. At most one reactor per visit
  (single slot, unique offers), so a 3-hull fleet needs three separate
  reactor sightings — expected **~10 store visits** — to reactor every
  hull once. Shipyards sell no parts, so this is store-only supply.
- **The Admiral almost never sees one.** `SIGNATURE_SLOT.admiral = 6` IS
  the systems slot: `drawShopOffers` overwrites it with `uplink2` whenever
  uplink2 wasn't already drawn (~429-431). uplink2 can only be drawn into
  slot 6 (epic roll 5% × 1/7 ≈ 0.7%) or slot 7 (epic roll 5% × 1/10 of
  the epic actives ≈ 0.5%), so the Admiral's systems slot survives ~1.2%
  of visits and shows a reactor in ~0.4% of them. The commander with the
  widest fleet cap (5) — the most hulls to power — is effectively locked
  out of reactors. Pre-existing since iteration 41's slot indices met
  58.4's pool merge; nobody noticed because the sim can't tell (below).
- **The sim's reactor policy is nearly inert today.** `scripts/sim/
  policy.ts` (~42-60, 58.6) puts `reactor2` (Fusion) — not `reactor1` —
  third in `BASE_PART_PRIORITY`, and in the alpha/tank/outspeed lists.
  Fusion appears in 5.0% of store visits. Iteration 58's stage-(b)
  "reactors + policy" measurement, and its "no loosening needed"
  conclusion, were therefore taken with an agent that got a reactor on
  roughly one store visit in twenty. This spec's 67.2 measurement must
  separate the supply change from the policy change (67.4).

### Problem 3 — one volley, taxed twice, at act-1 hit rates

- `src/game/combatEngine.ts` `advanceRound` (~1101-1102): `const
  isMissilePhase = state.round === 0; phase = isMissilePhase ? 'missile'
  : 'cannon'`. `fireShip` (~550) reads `ship.stats.missiles` only when
  `phase === 'missile'`. Round 0 happens once. **Confirmed**: base
  missiles fire exactly once per combat; cannons fire every round.
- The one exception is iteration 63.3's Reload drones (`parts.ts`
  ~816-826, epic hull part, 8cr, active): `advanceRound` ~1268-1290 fires
  every player ship's missiles once more at the end of the armed round.
  Player-only by construction (no enemy part grants it); never used by
  AUTO_RESOLVE / the sim (actives are buttons).
- Flak (~569-583): during `phase === 'missile'`, each opposing die is
  cancelled — `continue`d before it is even rolled — while the fleet's
  persistent `flakRemaining` pool (63.3) has any left. Enemy flak sources:
  Flak fortress (`enemies.ts` ~331-335, flak 2, `MID_POOL_ACT2`), the
  **flak-screens counter-protocol** (~970-972: `+1 flak PER ENEMY GROUP
  MEMBER`, so an 8-ship Empress under flak-screens cancels 8 player
  missile dice), and the Void Citadel (flak 2). Uncommon in act 1,
  structural in act 2 whenever flak-screens is the drafted counter.
- Hit math (`hitRule.ts`): nat 6 hits, nat 1 misses, else `raw +
  computer − piloting ≥ 6`. So `p = clamp(1 + computer − piloting, 1, 5)
  / 6`: **1/6 at parity, 1/3 with +1 computer, 1/2 with +2**. Iteration
  62's convergence (+1 computer/round from round 8) is round-gated and
  "can never reach round 0" (its own comment, ~17-27) — cannons get the
  ramp, missiles never do. The Corsair's Forewarned and the piloting
  capacitor's +3 both DO apply in the missile phase.
- Fire-control override (~738-745): a player-side round modifier that
  rerolls each missed die once — the only reroll machinery in the engine,
  and the natural seam for 67.3.
- Missile parts today (`kind: 'missile'` in `parts.ts`), with the cannon
  peer the "missile discount" pricing comments (~86-88, ~136, ~331, ~394,
  ~461) anchor them against:

  | Missile | Rarity | Dice | Cost | Cannon peer | Peer cost | Discount |
  |---|---|---|---|---|---|---|
  | Light missile | common | 1d×1 | 2 | Ion cannon 1d×1 | 3 | 33% |
  | Missile rack | rare | 2d×1 | 5 | Twin autocannon 2d×1 | 6 | 17% |
  | Heavy torpedo | epic | 1d×3 | 7 | Siege cannon 1d×3 | 9 | 22% |
  | Cluster missile | epic | 3d×1 | 8 | Ion battery 3d×1 | 9 | 11% |
  | Homing missile | epic | 1d×2, bypasses taunt | 7 | Plasma 1d×2 | 6 | +17% premium |

- **Expected lifetime damage.** A missile with N dice of damage D deals
  `N·D·p` once. Its cannon peer deals `N·D·p·R` over R cannon rounds
  (needing the shooter alive each round — a real but second-order
  discount). Iteration 62's fixture table calls 4.5-6.5 average rounds
  "long"; convergence caps fights at ~13; ordinary act-1 fights run about
  2-4 cannon rounds. At the act-1 norm `p = 1/3` (computer 1 vs piloting
  0):

  | Part | E today | Peer at R=2 | R=3 | R=4 |
  |---|---|---|---|---|
  | Light missile (2cr) | 0.33 | 0.67 | 1.00 | 1.33 |
  | Missile rack (5cr) | 0.67 | 1.33 | 2.00 | 2.67 |
  | Heavy torpedo (7cr) | 1.00 | 2.00 | 3.00 | 4.00 |
  | Cluster missile (8cr) | 1.00 | 2.00 | 3.00 | 4.00 |
  | Homing (7cr) | 0.67 | 1.33 | 2.00 | 2.67 |

  Per credit: the rack's 0.4·p vs the twin autocannon's 0.33·p·R — the
  cannon is ahead in any fight lasting more than ~1.2 rounds. A 17%
  discount is buying a ~3× output gap at R=3. What the discount is
  actually paying for — killing a ship before it fires at all — is real
  but is not what the tester experiences at 1/3 per die: a rack rolls
  2 dice once, hits zero of them 44% of the time, and there is no next
  round. "Because of the dice system" is a precise diagnosis: it is the
  single-sample variance, not just the mean.
- **Enemy missiles are everywhere** (`enemies.ts`): Missile frigate (2d),
  Missile swarm (3×2d), GCDS (2d), Torpedo boats (2×1d×3), drones (5×1d),
  Carrier tender (2d), Hive Mother (4×2d), Empress (8×2d = 16 dice),
  Citadel pickets. The Missile swarm's own comment (~113-116) records it
  being redesigned AWAY from all-missile because "one alpha-strike volley
  and then dead weight." Any engine-level, symmetric missile buff
  rebalances every one of those. A part-level flag on the five player
  missile parts (the iteration-42 pattern: `bypassTaunt`, `chipOnMiss`,
  `executeAtHp`) is player-only by data, with zero enemy special-casing.
- Alpha build (iteration 63): `buildTags: ['alpha']` on all five missile
  parts + `reloaddrones` + `override` (`Wiki.tsx` `BUILD_INFO.alpha`
  ~302-306: "missiles fire once, before any cannon round"). 63's status
  notes measured parts/valuation (63.1-63.3, including Reload drones)
  moving NOTHING in the sim — so nothing in 63 was tuned against missiles
  being exactly this weak; the build simply has no measured baseline.
  The Corsair (65) is the build's champion (Forewarned in the missile
  phase + signature Homing) and measured 9.4% act-1 clear.
- Sim: `runSim.ts` runs every `ARCHETYPES` entry (~181-190) through the
  no-trap / no-dominant gate, including `alpha-missile` (`policy.ts`
  ~102-113: missile, torpedo, reactor2, flak, …). The balanced floor
  agent's `BASE_PART_PRIORITY` has no missile part, but its first-choice
  escort (Interceptor) and the Admiral's two starters carry
  `STARTING_FIT` light-missiles, so commander rows will move a little.

## 67.0 How the three problems interact (read before 67.1-67.3)

These are one economy, not three silos:

- **Marks ↔ reactors (P1 ↔ P2).** Marks are shipyard-only; reactors are
  store-only. A mark that carries a little power lets its slot take a
  common part without a reactor — reactor demand for THAT slot drops at
  the margin. But every marked slot is one more part drawing power, and
  67.1's grants (+1 to +3) are smaller than any reactor (+3 to +9), so a
  marked fleet's total reactor demand goes UP, not down: more slots →
  more parts → more draw. The two fixes are complementary and neither
  substitutes for the other: 67.1 makes the mark feel like an upgrade at
  the moment of purchase (the tester's actual complaint), 67.2 makes the
  reactor a player can then fit into it findable. **Implementation order
  is 67.2 first** — 67.1's whole measurable effect (do marked ships fill
  their slots?) depends on reactors being reachable at all, and today the
  sim's agent can barely find one.
- **Reactors ↔ missiles (P2 ↔ P3).** Missile parts draw power like any
  other (common 1 → epic 3). The canonical alpha hull — a Gunboat
  (`W W W U`, innate 5) carrying rack + torpedo + cluster — draws 2+3+3 =
  8 against 5 innate: the alpha build is one of the MOST reactor-dependent
  builds in the game, and `alpha-missile`'s policy list has reactor2 third.
  67.2 is a direct, unmeasured buff to alpha before 67.3 touches a single
  missile stat. Measure 67.2 before 67.3 so the two aren't confounded.
  67.2's new slot does not touch the 3 weapon or 3 defense slots, so
  missile and flak exposure are unchanged by it.
- **Marks ↔ missiles (P1 ↔ P3).** A mark raises `weaponCeiling` by 1
  (universal accepts weapons), so a marked alpha hull can add a rack; the
  67.1 grant covers a Light missile (1) on rare+ II, or a rack (2) on
  rare+ III. Nothing else couples them.
- **Reactor identity survives all three.** After 67.1, the reactor is
  still the only +5/+7/+9 in the game and the only power source purchasable
  at a store; after 67.2 it is a category with its own stratum, which is
  what 58 always described it as ("a slot that isn't a gun").

## 67.1 Marks carry a plant (Problem 1)

A hull mark grants power alongside its slot. The grant is keyed off the
FRAME's rarity — the tester's "specific ship type gets more" — and keeps
every number below the smallest reactor.

### The grant table (see D1 for the alternative reading)

| Frame tier | Mark II (total) | Mark III (total) |
|---|---|---|
| rare / epic / legendary — and the Flagship (D2) | **+1** | **+3** (+1, then +2 more — STROBE's literal increments) |
| common | **+0** | **+1** |

Why these hold up against the existing curve:

- A rare+ mark II slot exactly fits one common part (draw 1); mark III's
  two slots fit a common + a rare, or one epic — the mark is a real,
  self-contained upgrade again. On a common hull, mark III finally gives
  its two slots one point between them; mark II stays a slot-only
  purchase (the tester's own "only +1 on the second upgrade").
- It never substitutes for a reactor. Fission is +3 for 3cr and one slot;
  mark III on a Gunboat is 18cr for +2 slots and +3 power, and on a Titan
  60cr. Marks buy ROOM with a little power attached; reactors buy POWER at
  the cost of room. The synergy is the intended one from 58/59: the mark
  slot is where the reactor goes (mark II + Fission in it = +4 power, net
  0 slots).
- Bastion (rare, no reactor access without a mark) gets +1 at II — the
  one hull for which this changes what's buildable at all, and it is a
  rare, so the split lands on the right side of it.
- Tuning concern, stated plainly: the hulls players (and the sim's
  `framePriority`) mark most cheaply are all common — Interceptor II is
  3cr — and under the split their mark II slot stays as dead as today.
  For Interceptor/Corvette/Picket/Destroyer/Valkyrie that is fine (they
  have a systems slot, so 67.2's reactors fix it); for Derelict (`W U`),
  Frigate (`W W U`) and Sloop it is not. D1 offers the formula-consistent
  alternative (every granted slot carries 58.1's own 1 power) if the user
  would rather the split be "rare+ gets MORE" than "common gets nothing at
  II."

### Mechanism (`src/game/ship.ts`)

- New exported `MARK_POWER` table and `markPowerBonus(frameId, mark?: 2 |
  3): number` beside `effectiveSlotLayout`. Tier classification:
  `frameId === 'cruiser' || getFrame(frameId).rarity !== 'common'` ⇒
  rare+ (the Flagship exception is explicit and commented, mirroring
  58.1's Bastion/Flagship exceptions — do NOT read the placeholder
  `rarity` field for it).
- `powerBudget(frameId, equipped, mark?)` gains a trailing optional
  `mark` (the same threading precedent `effectiveSlotLayout` used in
  59.3 — "every existing positional call site keeps compiling"): `frame
  .power + markPowerBonus(frameId, mark) + equippedPowerGen(equipped)`.
- `layoutFeasibility` already receives `mark` — pass it through. Every
  `canEquip`/`layoutCanHold`/`equipBlockReason` caller (reducer EQUIP,
  `agent.canFit`, `budget.hasRoom`) picks the grant up with no change.
- `canUnequip(frameId, equipped, partId, mark?)` and
  `unequipBlockReason` gain the same trailing param; sweep the three
  callers (`reducer.ts` UNEQUIP ~1085, `FleetPanel.tsx` ~248,
  `FleetOverlay.tsx` ~151) to pass `ship.mark`. Without this, unequipping
  a reactor from a marked ship would be refused against the unmarked
  budget — a dead click of exactly the kind 58.3's guard exists to
  prevent.
- Rewrite the two "a marked-up ship wants a reactor" comment blocks
  (~466-476, ~505-512) to state the new rule: bonus slots from bays /
  Lone flagship / Warlord still carry no power (unchanged — 58's rule
  survives for them); marks are the one granted-slot source that does,
  and why.
- No `RunState` change, no `SAVE_VERSION` bump — `mark` is already
  persisted; a v10 save simply gains the power on load.

### UI / copy

- `FleetPanel.tsx` (~213-235) and `FleetOverlay.tsx` (~90): call
  `powerBudget(ship.frameId, ship.equipped, ship.mark)`. `PowerPipRow`'s
  `base` (= `budget − reactorGen`) then includes the mark grant as
  innate-looking power. Recommended: leave it there (the ship label
  already reads "Gunboat II"; a third caption style fights 60.8's
  declutter) — but if the pip row has a "(+N from reactors)" suffix,
  append "(+N from mark)" in the same style when `markPowerBonus > 0`.
- `ShipyardMarkSection.tsx`: the explainer loses "(no extra power — bring
  a reactor if you fill it)"; the button detail becomes "+1 universal
  slot" plus ", +N power" when `markPowerBonus(frameId, target) −
  markPowerBonus(frameId, current) > 0` (computed, never hand-typed —
  the Flagship and the common/rare+ split must render from the same
  helper the reducer enforces).
- `Wiki.tsx` ~420-423: "each step granting +1 universal slot (no extra
  power…)" → the grant table, data-driven from `MARK_POWER`.
- `plans/iteration-59.md`: append a one-line status note pointing here
  (its "no power" rule is superseded), the way 52's row points at 59.

## 67.2 Reactors get their own stratum (Problem 2)

### The change (`src/game/reducer/shop.ts`)

- `SHOP_OFFER_COUNT` 8 → **9**. Layout becomes `[W, W, W, D, D, D,
  SYSTEMS, REACTOR, ACTIVE]`.
- `SYSTEMS_POOL` reverts to computer + drive only (keep the name — it is
  still the systems stratum; update the 58.4 comment, which must now say
  the open question is CLOSED here). New `REACTOR_POOL = PARTS.filter(p =>
  p.type === 'reactor')`, drawn through the same `drawRarityWeighted` —
  exactly one reactor per tier, so the tier roll IS the reactor pick:
  **Fission 73% / Fusion 20% / Tachyon 5% / Zero-point 2%, every store
  visit**. The fallback walk never triggers (no other pool can have taken
  a reactor before this draw).
- `SIGNATURE_SLOT.engineer` 7 → **8** (the active slot moved). Admiral
  stays 6 — and note the pre-existing signature-overwrite problem above
  is now moot for REACTORS specifically (the reactor slot is not the
  Admiral's signature slot), while remaining true for computers/drives.
  That residual is out of scope (67.5) but recorded.
- Armada mandate: `slice(0, SHOP_OFFER_COUNT − 1)` still drops the last
  (active) slot — verify by test that a mandate shop has 8 offers and
  still contains a reactor.
- Computer/drive exposure is unchanged in absolute terms (their slot is
  untouched; the 4 reactors leaving the pool actually RAISES each
  computer/drive part's odds slightly: e.g. comp1 1/3 → 1/2 of the common
  roll).

### Why a slot, not a reweight (alternatives in D3)

The shop's own stated philosophy (`shop.ts` ~218-224, iteration 7): "a
flat uniform draw … can no longer reliably surface an answer to a given
threat," so offers are stratified by category. Iteration 58 made power a
category with structural necessity (every rare+ part needs slack the
innate cut removed), gave it a wiki section, a part-card border, and its
own type — and then left it sharing one slot with 13 other parts. A
dedicated stratum is the philosophically consistent fix, it makes the
reactor ladder a ladder (you SEE the next rung), and it is the only option
that also fixes the Admiral's lockout as a side effect.

### Economy read

An extra 3cr common on offer at every store visit. 58's "Calibration
intent" priced reactors on the slot they occupy, not on scarcity — so no
reprice is proposed. A fully-reactored 3-hull fleet costs 9cr and three
slots; the slot is the brake, as 58 designed. Loosen/tighten trigger for
the measurement pass: if 67.2's stage (a) (slot only, old policy) moves
act-1 clear by more than 2pp on its own, the lever is Fission's price
(3 → 4cr), never the slot; if stage (b) (slot + `reactor1` in policy)
moves it more than 3pp, the policy change is doing the work — report,
don't tune (64's discipline).

### UI

- `ShopScreen.tsx`: a 9th `PartCard` in the offer grid. 60.8 set a
  2-column floor at every width; 9 cards is 5 rows at 2-up and a clean
  3×3 at 3-up. **This touches the shop grid at ≤720px, so the CLAUDE.md
  mobile exception applies: one live check that the 9-card grid fits
  with no horizontal overflow.**
- `Wiki.tsx` ~291-293 ("Reactors — the shop's systems stratum") → "their
  own guaranteed shop slot, one every visit."

### Sim (`scripts/sim/policy.ts`, `agent.ts`)

- Every list that has `reactor2` gets `reactor1` inserted immediately
  before it (balanced, tank-taunt, alpha-missile, outspeed). `wide` and
  `tall` keep their documented no-reactor reasoning. Kept dumb and honest:
  it buys the first reactor it sees in priority order, no lookahead.
- No new actions — `HANDLED_ACTIONS` is unchanged.
- Stage the measurement: (a) slot only, (b) slot + policy (67.4).

## 67.3 Guided missiles — a miss is rerolled once (Problem 3)

### The recommendation (D4 holds the alternatives)

Every player missile weapon gains **`rerollMiss: true`**: a die that
misses is rolled once more. Part-level (the iteration-42 flag pattern), so
enemy missile alphas — sixteen dice on the Empress — are untouched by
construction; flak still cancels a die BEFORE it rolls, so it is never
rerolled (flak keeps its full identity as the hard counter); Reload
drones' second volley inherits the flag.

### Why this and not the others

- It fixes the diagnosed cause. The complaint is single-sample variance
  at act-1 hit rates. `p → 1 − (1 − p)²`:

  | p (to-hit) | today | guided | change |
  |---|---|---|---|
  | 1/6 (parity) | 0.167 | 0.306 | +83% |
  | 1/3 (+1 computer) | 0.333 | 0.556 | +67% |
  | 1/2 | 0.500 | 0.750 | +50% |
  | 2/3 | 0.667 | 0.889 | +33% |
  | 5/6 (cap) | 0.833 | 0.972 | +17% |

  The buff is largest exactly where the whiff is worst and self-limits at
  high computer — it cannot create a sure thing (the nat-1 rule caps at
  5/6 per roll).
- Lifetime damage at `p = 1/3`: rack 0.67 → 1.11, torpedo/cluster 1.00 →
  1.67, homing 0.67 → 1.11. A guided rack now equals its cannon peer at
  R≈1.7 rounds and sits at ~55% of it at R=3 — for 17% less credit, all
  of it landing before the enemy acts. That is an honest price for the
  missile discount; the discount stays.
- It uses an existing seam. Fire-control override's reroll block
  (`fireShip` ~738-745) becomes a reroll COUNT: `(weapon.rerollMiss ? 1 :
  0) + (override armed for this ship ? 1 : 0)`, loop `while (!hit &&
  rerollsLeft--)`, each with its own log line ("Guidance package corrects
  the miss — rerolls N." vs the existing override text). The Rift-cannon
  nat-1 branch `continue`s before either, unchanged.
- It leaves Reload drones' identity intact: a second full volley is still
  the only way to fire missiles twice, and it gets better in proportion
  (D5 covers the one stacking question).
- It leaves enemies alone. A symmetric engine rule (option b's refire
  cadence, or a phase-level computer bonus) would re-buff the Missile
  swarm the roster explicitly redesigned away from, and the Empress.

### Rejected / alternative directions (D4)

- (b) **Missiles refire on a cadence** (e.g. every 4th round, mirroring CP
  regen): symmetric, so every missile enemy needs re-review; at 2-4-round
  fights it adds ≤1 volley; and it collides head-on with Reload drones.
- (b') **Make Reload drones accessible** (demote to rare, or a common
  "reload rack"): missiles stay bad for every player who hasn't found one
  specific hull part — which is the state the tester is describing.
- (c) **Reprice** (rack 5 → 4, torpedo 7 → 5, cluster 8 → 6): does not
  address "underwhelming"; makes missiles cheap filler.
- (a') **Raw stat buff** (+1 damage or +1 die on every missile part): a
  similar mean shift without the variance fix; Cluster at 3d×2 starts
  dominating its cannon peer and destabilizes the alpha kit far more than
  a reroll does.

### Data / copy

- `types.ts`: `Part['weapon'].rerollMiss?: boolean` and
  `WeaponStats.rerollMiss?: boolean` (with the "see Part['weapon']"
  comment the other flags carry); `ship.ts` `deriveStats` (~143) copies
  it into the `missiles` entry the way it copies `bypassTaunt`.
- `parts.ts`: the five missile parts set it; descriptions gain "a miss is
  rerolled once" — e.g. "2 missile dice, 1 damage each (fires once, before
  cannons; misses reroll once)". Keep the missile-discount comments.
- `Wiki.tsx` `BUILD_INFO.alpha.plan` and the "Phase order" rules line
  say missiles are guided.
- Any player-side hit-chance preview (grep `hitChance`/`incomingFire`
  in `src/components`): the ENEMY incoming-fire preview needs nothing
  (enemies lack the flag); if a player-side to-hit readout exists, it
  must show the guided probability — the 62 preview-parity rule.

## 67.4 Is the balance sim fit to measure this? (read before building)

Partly. Be honest about which numbers mean what:

- **Problem 2 — yes, after the policy change, and only if staged.** Today
  the agent's reactor priority fires ~5% of visits (Grounding). Stage (a)
  (slot only) isolates supply; stage (b) (+ `reactor1` in lists) isolates
  the policy. Every commander row moves in (b); (a) alone should barely
  move, which is itself the finding that the policy was inert. Record
  both tables in status notes; re-baseline `baseline.json` after (b) and
  say so (65's discipline).
- **Problem 1 — as a regression tripwire, not a measurement.** `upgradeMark`
  fires only at fleet cap with spare credits, cheapest hull first — in
  every archetype that is a common hull, which under D1's split gets +0
  at II. The sim will read ~0pp for 67.1 and that is NOT evidence the
  design is inert; it is evidence the floor agent doesn't mark the hulls
  the split targets. Under D1's alternative B the sim would see a small
  positive. Either way: `balance:full` before/after, expect noise, report.
- **Problem 3 — yes for the passive reroll, blind to the capstone.**
  `runSim.ts`'s archetype table runs `alpha-missile` through the
  no-trap / no-dominant gate — that row is the primary readout, and the
  Corsair's commander row is the secondary one. AUTO_RESOLVE never presses
  actives, so Reload drones and override are invisible; the sim measures
  guided missiles WITHOUT the D5 stacking case at all. If D5 chooses
  "stack," the human ceiling is above what the sim reports — write that
  in status notes so the alpha row isn't over-read. `npm run balance`
  (fixtures): enemy missile alphas are unchanged by construction; any
  hand-built fixture equipping a player missile part will move — diff it
  and attribute.
- The bigger gap, already on record since 66.5: orders/actives widen the
  human-vs-sim gap; 67.3's reroll and 66's Point-defense screen /
  Countermeasures are both missile-phase levers the sim never touches.

## 67.5 Out of scope

- The Admiral's `SIGNATURE_SLOT = 6` overwriting the systems slot for
  computers/drives (67.2 fixes it for reactors only). A separate,
  pre-existing shop bug worth its own small pass: insert the signature
  part into an EMPTY-of-same-type slot or append, rather than overwrite.
- Enemy flak / flak-screens tuning (the "second tax"). 66's PD screen and
  Countermeasures are the player's mirror; leave the counter alone.
- Reactor repricing (trigger only, 67.2).
- Marks granting anything beyond slot + power (59's "one effect per
  mechanic" parked item stays parked; power is the slot's plant, not a
  second effect).
- Bay / Lone-flagship / Warlord bonus slots: still no power (58's rule
  stands for them — they are free or protocol-granted; marks are paid).

## User decisions — CONFIRMED 2026-09-08 (D4 deferred)

- **D1 — CONFIRMED, literal**: rare+ II +1 / III +3 total; common II +0
  / III +1, exactly as STROBE proposed. Alternative B (common also +1 at
  II) was offered and declined — the gap it would have patched
  (Derelict/Frigate/Sloop's mark-II slot stays dead, no systems slot to
  put a reactor in either) is accepted as-is.
- **D2 — CONFIRMED**: the Flagship is treated as rare+ for
  `markPowerBonus` purposes, via an explicit exception (its `rarity:
  'common'` field is a documented placeholder — do not read it for this).
- **D3 — CONFIRMED**: reactors get a dedicated 9th shop-offer slot
  (67.2) — one guaranteed reactor draw every store visit, fixing the
  Admiral's near-total lockout as a side effect.
- **D4 — DEFERRED, out of scope this pass.** User, verbatim: "i think i
  will leave missiels as is for now." 67.3 (guided missiles) and every
  missile-specific measurement in 67.4/Verification stays specced for a
  future pass but is NOT built now. Do not touch `parts.ts`'s missile
  parts, `combatEngine.ts`'s `fireShip` reroll logic, or
  `types.ts`'s `WeaponStats` for this iteration.
- **D5 — CONFIRMED**: moot for this pass (D4 deferred — no guided
  reroll exists yet to stack with Fire-control override). Recorded for
  whenever 67.3 is revisited: override stacks with the guided reroll
  (two rerolls), not a cap-at-one precedence rule.
- **D6 — CONFIRMED, revised scope**: build order is 67.2 (reactors)
  then 67.1 (marks) — 67.3 (missiles) drops out of the sequence entirely
  per D4, not merely deferred to last.

## Implementation plan (staged — verify the bar after each stage)

### Stage A — reactor stratum (67.2)
`src/game/reducer/shop.ts`, `reducer.test.ts`, `ShopScreen.tsx`,
`Wiki.tsx`, `scripts/sim/policy.ts`.
- `SHOP_OFFER_COUNT = 9`; `REACTOR_POOL`; `SYSTEMS_POOL` back to
  computer/drive; slot 7 = reactor draw; `SIGNATURE_SLOT.engineer = 8`;
  comments updated (the 58.4 open-question comment now says "closed by
  67.2").
- Tests: the ~2653 "draws exactly 8 offers: 3/3/1/1" test becomes 9 with
  "exactly one reactor"; Armada mandate → 8 offers, reactor present,
  active absent; engineer's dcbay lands in slot 8; admiral's uplink2 in
  slot 6 AND a reactor still present in slot 7 (the lockout regression
  pin); the two `SHOP_OFFER_COUNT`-driven tests pass unchanged; a
  seed-sweep asserting the reactor slot's tier distribution is the
  `RARITY_WEIGHTS` distribution (every tier has exactly one reactor).
- `persistence.ts`: confirm `isValidRunState` has no `shopOffers.length
  === 8` assumption (a mid-visit v10 save with 8 offers must still load).
- Measure stage (a) with the OLD policy, then insert `reactor1` and
  measure stage (b).

### Stage B — marks carry power (67.1)
`src/game/ship.ts`, `ship.test.ts`, `reducer.ts` (UNEQUIP), `FleetPanel
.tsx`, `FleetOverlay.tsx`, `ShipyardMarkSection.tsx`, `Wiki.tsx`,
`plans/iteration-59.md` (pointer).
- `MARK_POWER`, `markPowerBonus`, `powerBudget(…, mark?)`,
  `canUnequip(…, mark?)`, `unequipBlockReason(…, mark?)`; sweep callers.
- Tests: flip ~679-690 into a table-driven check of every frame ×
  mark against `MARK_POWER` (Flagship classified rare+; Bastion II
  budget 6; a common hull II still reports "Not enough power" — the
  deliberately preserved case under D1-A); `canUnequip` of a reactor on
  a marked ship honors the grant; `equipBlockReason` on a rare+ II with a
  common part in the new slot returns null; the 58.1 frame-formula guard
  stays green untouched (frame literals don't change).
- Sim: `agent.canFit` already passes `ship.mark` — no change; measure.

### Stage C — guided missiles (67.3) — OUT OF SCOPE, D4 deferred
Not built this pass. Left specced above (67.3/67.4) for whenever D4 is
revisited; do not implement any of it now.

## Verification

- `npx tsc -b --force` clean; `npx vitest run` green; `npx vite build`
  clean; sim smoke (`agent.test.ts`) zero `rejectedDispatch` across all
  7 commanders after each stage (a 9th offer is exactly the kind of
  shop-shape change that could desync the agent's model of legal buys).
- `npm run balance` before/after each stage via `git stash` (with
  iteration 65 committed first — see the concurrency warning), diffed
  and attributed: stage A/B should be byte-identical (fixtures never call
  `drawShopOffers`/`canEquip`/`powerBudget` — the standing 52.6 fact);
  stage C moves only matchups whose player fixture carries a missile
  part, and every enemy-missile matchup's ENEMY side is unchanged.
- `npm run balance:full` (n=500/commander) after stage A(a), A(b), B —
  three tables, each attributable. Triggers: 67.2's price trigger; 64's
  "report, don't tune" discipline everywhere else. (Stage C's
  measurement guidance in 67.4 stays specced for whenever D4 is
  revisited — not run this pass.)
- Mobile (≤720px) live check of the 9-card shop grid (CLAUDE.md's
  exception — the shop grid is a mobile surface 60.8 already verified at
  8 cards). Nothing else here is mobile-specific.
- No `SAVE_VERSION` bump in any stage (no `RunState` shape change; `mark`
  and `shopOffers` already round-trip).

## Notes from the planning pass

Three findings surfaced during grounding that weren't part of the
original tester reports, all folded into the sections above rather than
listed separately: (1) `SIGNATURE_SLOT.admiral = 6` is the systems slot,
so the Admiral sees a reactor in roughly 0.4% of store visits — the
commander with the widest fleet cap is the one most locked out; (2) the
sim's 58.6 `reactor2` policy has been firing on ~5% of visits since
iteration 58 shipped, meaning that iteration's own "no loosening needed"
reactor conclusion was measured with an agent that could barely find one;
(3) the `flak-screens` counter-protocol adds +1 flak per enemy group
*member*, so an 8-ship Empress under it cancels 8 player missile dice in
one phase — the missile class's "second tax" is much larger in that one
matchup than the general case.
