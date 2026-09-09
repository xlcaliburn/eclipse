# Iteration 65 — The commander roster rework: two generalists, two new champions (specced 2026-08-13)

> **Status: IMPLEMENTED and MEASURED (2026-08-14).** All of 65.1-65.9
> landed in one pass. `npx tsc -b --force` clean, `npx vitest run` green
> (1023 passed, up from a 997-test pre-iteration baseline), `npx vite
> build` clean, sim smoke (`agent.test.ts`) zero `rejectedDispatch`
> including `corsair`/`breaker`. See "Implementation status notes" at the
> bottom for the full report, deviations, and before/after measurement
> table. Not committed — left in the working tree per instruction.
>
> The concurrency warning below is stale (iteration 64 and the
> difficulty-curve work it named are long since committed to `main`,
> confirmed via `git log` before this pass started) — kept here only as a
> historical note, not a live constraint.

## Motivation (user direction, 2026-08-13)

The iteration-63 builds pass (alpha/speed/tank/swarm/pierce/attrition)
raised the question of whether commanders map onto builds the way Slay
the Spire characters map onto archetypes. A roster audit found: speed
and pierce have no champion, alpha's only champion is the Spymaster,
and the Merchant/Spymaster are one-note. User direction, verbatim:

> *"let's add two new commanders. i actually like merchant the way it
> is, currently the shop does have two things built more so for the
> merchant's playstyle (we could flesh it out a bit more, eg allow them
> to keep hired guns for more multiple fights incentivizing them to go
> to more shops than others. i'm actually thinking spymaster should be
> reworked to one that has a bonus for events in the same way that
> merchants has a bias towards shops. both the spymaster and the
> merchant should end up becoming more of a 'general' playstyle where
> players can go either way."*

Approved roster (7 commanders, pick screen draws 3):

| Commander | Role | Builds |
|---|---|---|
| Merchant | generalist — shop bias | any |
| Spymaster | generalist — event bias (reworked) | any |
| Engineer | champion | attrition, tank |
| Warlord | champion | tank |
| Admiral | champion | swarm, speed-lite |
| **The Corsair** (new) | champion | alpha + speed (tempo) |
| **The Breaker** (new) | champion | pierce |

The design knock-on, approved in chat: generalizing the Spymaster
orphans the alpha build (Forewarned was its champion hook), so
**Forewarned transfers to the Corsair** verbatim.

## Grounding (verified 2026-08-13; line refs approximate — re-read first)

- `commanders.ts`: `CommanderId` union, `COMMANDERS` record with
  `bullets: string[]`, `COMMANDER_IDS` shuffle pool,
  `drawCommanderChoices` (shuffle + `.slice(0, 3)` — 3-of-7 needs no
  code change, only the "3 of the 5" comment).
- Mercenaries: `PlayerShipState.mercenary?: boolean` (`types.ts:266`);
  hired in `reducer/shop.ts` `BUY_MERCENARY` (~662, fit =
  `MERCENARY_FIT`); expire in `reducer.ts`'s combat-outcome fold (~477:
  "good for exactly this one fight", silently dropped from
  `survivingFleet`, no salvage, no lost-ships entry); repairs/upgrades
  refused on mercs (~984); WARP/act transition keeps mercs (~1494).
- Spymaster hooks today: vision (`visionStep`, `reducer.ts:565` — keep),
  free intel (`grantCommanderIntel` + the whole "Intelligence" section
  `reducer.ts:~570-646`, granted at ~1333, displayed via
  `intelText` — **remove entirely**, see 65.3), heat-free salvage claims
  (`events.ts:1179-1191` — generalize), 3 CP + `exploitEnabled`
  (`reducer.ts:~1053` / `combatEngine.ts:149` — keep), Forewarned
  (`CombatState.openingComputerBonus`, set from
  `CombatOrderOptions.openingComputerBonus` at `initCombat:856`, derived
  from commanderId in reducer's ENGAGE — **transfer to Corsair**).
- `events.ts`: `resolveEventChoice(eventId, choiceIndex, state, rng,
  {shipIndex, partId}): EventResolution` is pure (912-935); the reducer's
  `EVENT_CHOOSE` (~1632) draws `runRng(state)` and only commits
  `nextCounter()` on dispatch — so an outcome can be **previewed** by
  running the same call and discarding it: same seed + counter ⇒
  identical result to the eventual dispatch. `addHeat` appears at 8
  effect sites: positive deltas at 1182, 1190, 1203, 1254, 1267, 1418;
  **negative (heat-reducing) deltas at 1452 and 1463 — these must NOT
  be suppressed** by the new never-costs-heat rule.
- Fleet-stat commander folds (the pattern both new champions reuse):
  `ship.ts` `withAceBonus` (~204, `commanderId === 'admiral'`) inside
  `deriveFleetStats` (~243), shared with `deriveFleetForCombat` (~263
  comment). The engine already consumes `ship.stats.shieldPierce` in
  `fireShip`'s `effectiveShield` (`combatEngine.ts:526-529`) — so the
  Breaker's pierce perk is a stats fold, **zero engine change**.
- Signature stock: `SIGNATURE_PART` / `SIGNATURE_SLOT` /
  `SIGNATURE_DISCOUNT` (`reducer/shop.ts:291-310`); offer layout is 3
  weapon (slots 0-2) / 3 defense / 1 computer-drive / 1 active.
- `CommanderCrest.tsx`: one SVG per commander keyed off commanderId.
- Wiki: `BUILD_INFO.alpha.pairing` names "the Spymaster's Forewarned"
  and `.speed.pairing` names hulls/Ace pipeline (`Wiki.tsx:~249-280`) —
  both need updating; the Commanders section renders name + description
  + full `bullets` (added 2026-08-13), all data-driven — no wiki content
  to hand-write beyond the pairing strings.
- Sim: `scripts/sim/agent.ts` `COMMANDER_ROUTE_BIAS` (~214) per-node-type
  route weights; `commanderChoices` is seeded so a requested commander
  not offered ⇒ skipped run (~117-121). `scripts/sim/stats.ts`/`table.ts`
  render per-commander rows; `baseline.json` exists for gates.
- `persistence.ts`: `SAVE_VERSION = 9`.

## 65.1 Roster surgery (`commanders.ts`)

- `CommanderId` grows: `... | 'corsair' | 'breaker'`. `COMMANDER_IDS`
  lists all 7; `drawCommanderChoices` unchanged (now 3-of-7 — update the
  stale "3 of the 5" comment).
- Kits below are authoritative for `COMMANDERS` entries (descriptions:
  match the existing one-sentence flavor voice; bullets: exact
  mechanics, ≤4 per commander — the roster's new discipline). Where a
  bullet names a part, use the part's real display name from
  `parts.ts` (`getPart('homing').name`, `getPart('lance').name`) — do
  not trust the names written here.

### The Merchant (unchanged + one enriched bullet)

1. Cargo costs 3cr instead of 4cr
2. Mercenary hires cost 3cr instead of 5cr — **and stay for 3 fights
   instead of 1** (new, see 65.2)
3. +1 credit on every fight won

### The Spymaster (reworked — the event generalist)

Description rework: drop "every wreck along the way is free money"
(that was the free-intel line); the new identity is *knowing what's
behind every door* — vision, foreknowledge, and clean hands.

1. Sees 2 columns ahead on the map instead of 1 (kept)
2. **Foreknowledge: risky event options reveal their outcome before you
   commit** (new, see 65.3)
3. **Event choices never raise heat** (generalizes the salvage-claims
   perk, see 65.3)
4. 3 command points per fight instead of 2, and unlocks the Exploit
   weakness order (kept, folded into one bullet)

Removed: free intel after every fight won (the whole feature, see
65.3); Forewarned (→ Corsair, see 65.4).

### The Corsair (new — tempo champion: alpha + speed)

Flavor direction: a raider who wins the fight in the first exchange.

1. +1 initiative on every ship in the fleet
2. Forewarned: +1 computer for the whole fleet during the missile phase
   and the first cannon round (transferred verbatim from the Spymaster)
3. [Homing array] always in stock at shops, 2cr off (signature part)

### The Breaker (new — pierce champion)

Flavor direction: armor means nothing; every hull opens eventually.

1. Enemy piloting counts as 1 lower against your whole fleet
2. [Lance] always in stock at shops, 2cr off (signature part)
3. +1 credit for every enemy ship destroyed

Judgment call, recorded: the Breaker's third perk was left open in the
approved proposal ("kill bounty vs a hull discount"); kill bounty wins
because a Dreadnought discount would overlap the Warlord's and a bounty
pairs with pierce's reliable-damage identity. One-line revert if the
user disagrees.

## 65.2 Merchant — mercenaries persist 3 fights

Replace `PlayerShipState.mercenary?: boolean` with
`mercenaryFightsLeft?: number` (presence ⇒ this ship is a mercenary).
Add an exported helper `isMercenary(ship)` next to the type (or in
`ship.ts` — wherever avoids an import cycle) and sweep EVERY
`.mercenary` read through it: reducer ~477/~481 (combat-outcome fold),
~984/~989 (repair/upgrade refusal), ~1494/~1496 (WARP), `shop.ts`
~539/~681, plus any UI reads (FleetPanel/FleetOverlay badge — grep
`mercenary` across `src/`).

- `BUY_MERCENARY` sets `mercenaryFightsLeft: commanderId === 'merchant'
  ? MERCHANT_MERC_FIGHTS : 1` with `export const MERCHANT_MERC_FIGHTS =
  3` beside the other Merchant constants in `shop.ts`.
- Combat-outcome fold (reducer ~477): a surviving merc with
  `mercenaryFightsLeft > 1` now stays in `survivingFleet` with the
  counter decremented (damage persists like any ship — it fought, it's
  dented); at 1, it leaves exactly as today (no salvage, no lost-ships
  entry). A destroyed merc is simply gone either way, as today.
- Post-fight healing (Engineer / Regenerative plating) applies to a
  persisting merc like any surviving ship — no special-casing; the
  existing per-ship heal path just sees one more ship.
- Repairs/upgrades/marks stay refused on mercs (the ~984 guard's
  comment needs its "after one fight" wording updated, not its logic —
  a 3-fight rental is still a rental).
- UI: the mercenary badge (grep for where "Mercenary"/"Hired" renders)
  shows fights remaining when > 1 — e.g. "Hired — 2 fights left".
  Keep it to the existing badge, no new surface.

## 65.3 Spymaster rework

### Remove the free-intel feature entirely

`grantCommanderIntel` and the whole "Intelligence" section
(`reducer.ts:~570-646`), the grant site (~1333-1348), the `intelText`
field (`types.ts:429`) and its display surface (grep `intelText` —
RewardScreen or wherever it renders), and their tests. `visionStep`
(2-column vision) is separate machinery and stays. If `persistence.ts`
mirrors `intelText`, drop it there too (the SAVE_VERSION bump in 65.6
covers the shape change regardless).

### Events never raise heat

In `resolveEventChoice`, add one helper:

```ts
// Spymaster: event choices never RAISE heat (reductions still apply).
function eventHeat(state: RunState, delta: number): number {
  if (delta > 0 && state.commanderId === 'spymaster') return state.heat;
  return addHeat(state.heat, delta);
}
```

Sweep the positive `addHeat` sites (1182, 1190, 1203, 1254, 1267, 1418)
through it; the two negative sites (1452, 1463 — heat *reductions*)
must keep calling `addHeat` unconditionally. The salvage-claim options'
existing bespoke spymaster branching (1179-1191, including its
outcomeText fork) collapses into this helper — keep the spymaster
flavor text if it reads well, but one mechanism.

### Foreknowledge — risky options show their outcome

New selector in `reducer.ts` (NOT events.ts — it needs `runRng`, and
events.ts importing reducer would cycle):

```ts
// Spymaster Foreknowledge: what WOULD this option do? Pure preview —
// runs resolveEventChoice against the same rng the dispatch would use
// (runRng does not advance state.rngCounter until a dispatch commits
// nextCounter()), so the preview is exactly the outcome the player
// gets if they commit. Returns null when there is nothing to show.
export function previewEventOutcome(
  state: RunState,
  choiceIndex: number,
  opts: { shipIndex?: number; partId?: PartId } = {},
): string | null
```

Guards mirror `EVENT_CHOOSE` exactly (phase, unresolved, option exists,
requirement met); for `chooseShip`/`choosePart` options return null
until `opts` carries a selection. Return the resolution's
`outcomeText`.

UI (`EventScreen.tsx`): when `commanderId === 'spymaster'`, render the
preview under each enabled option — small, dim, prefixed so it reads as
espionage, e.g. `Foreknowledge: {text}`. For chooseShip/choosePart
options, the preview appears once the screen's existing ship/part
picker has a selection (re-derive per selection — outcomes can depend
on the chosen ship). No preview for other commanders, no layout
rework — a one-line addendum per option.

Correctness pin (test, 65.7): for a seeded event state, the previewed
text for option N must equal `currentEvent.outcomeText` after actually
dispatching `EVENT_CHOOSE` with N. This is the whole feature's
contract; if a future event resolution ever draws rng differently in
preview vs dispatch, this test is what catches it.

### Forewarned + intel bullets leave the select screen

Covered by the kit in 65.1 — `commanders.ts` bullets are the display.
Sweep any other surface that attributes Forewarned to the Spymaster:
`combatEngine.ts` comments (149, 156, 788, 913 mention "Spymaster
Forewarned" — update the attribution), any combat-log or HUD copy
(grep `Forewarned` across `src/`), and `BUILD_INFO.alpha.pairing` in
`Wiki.tsx` (see 65.5).

## 65.4 The Corsair — engine wiring

- **+1 fleet initiative**: fold in `deriveFleetStats`'s shared per-ship
  path (same spot as `withAceBonus` / the iteration-63 auras — verify
  `deriveFleetForCombat` shares it, per the ~263 comment):
  `commanderId === 'corsair'` ⇒ `initiative + 1` on every ship. It must
  reach `qualifiesForOutspeed` for free (test pins it, same as
  63.6's Vector sync test).
- **Forewarned**: in reducer's ENGAGE (and any other `initCombat` call
  site that passes `CombatOrderOptions` — grep `openingComputerBonus`),
  the commanderId that derives `openingComputerBonus: 1` flips
  `'spymaster'` → `'corsair'`. `exploitEnabled` stays spymaster-only.
  The combat-log/telegraph copy already reads the number, not the
  commander — verify no hardcoded "Spymaster" string in the round-1
  announcement.
- **Signature part**: `SIGNATURE_PART.corsair = 'homing'`,
  `SIGNATURE_SLOT.corsair = 1` (a weapon slot; warlord holds 0 — only
  one commander is active per run so collisions are impossible, distinct
  indices are just tidiness).
- Crest (`CommanderCrest.tsx`): new SVG — swept-wing / forward-arrow
  motif (speed), same stroke style and palette hooks as the existing
  five.

## 65.5 The Breaker — engine wiring

- **Enemy piloting −1**: fold in the same `deriveFleetStats` shared
  path: `commanderId === 'breaker'` ⇒ `shieldPierce: (stats.shieldPierce
  ?? 0) + 1` on every player ship. `fireShip` already subtracts
  `ship.stats.shieldPierce` from the target's shield
  (`combatEngine.ts:528`), floored at 0 — **zero engine change**, and it
  stacks with weapon-level pierce exactly like the existing part-level
  pierce does. Enemy fleets derive without a commanderId, so it is
  player-only by construction.
- **Kill bounty**: +1cr per destroyed enemy ship, credited where the
  Merchant's +1cr-per-win already lands in the combat-resolution path
  (grep for the merchant win-credit in reducer's CONTINUE fold) — count
  destroyed ships from the same per-ship outcome the fold already
  walks. Applies on any combat resolution (a loss that took two enemies
  down still pays 2cr — the bounty is per kill, not per win).
- **Signature part**: `SIGNATURE_PART.breaker = 'lance'`,
  `SIGNATURE_SLOT.breaker = 2` (weapon slot).
- Crest: cracked-shield / wedge-splitting-a-ring motif.
- Wiki `BUILD_INFO` pairing strings (`Wiki.tsx` ~249): `alpha.pairing`
  replaces "the Spymaster's Forewarned" with the Corsair; `speed.pairing`
  adds the Corsair; `pierce.pairing` replaces "Any weapon-heavy hull"
  with the Breaker + weapon-heavy hulls. Keep them one clause each.

## 65.6 Persistence

- `SAVE_VERSION` 9 → 10. Two shape changes force it regardless of
  validator tolerance: `mercenary: boolean` → `mercenaryFightsLeft:
  number` (a v9 merc would load as a permanent free ship — the exact
  hazard class the version gate exists for), and the `intelText`
  removal. The bump also moots any mid-run spymaster-semantics
  migration questions — old saves are simply invalid.
- `commanderId` validation (if persistence enumerates the union) learns
  the two new ids.

## 65.7 Sim (`scripts/sim/`)

- `COMMANDER_ROUTE_BIAS`: spymaster gains an event-node bias (mirror
  the magnitude of whatever merchant's shop bias is — read it, don't
  guess); corsair/breaker get no route bias (their perks are
  route-neutral).
- Agent liveness: the new commanders must survive full runs with zero
  `rejectedDispatch` (the reducer perks are all passive, so the
  existing generic policy should just work — the smoke test in
  `agent.test.ts` extends its archetype/commander matrix to cover both
  new ids).
- `runSim`/stats/table: the per-commander loop picks up the new ids
  from wherever it sources the list (verify it reads `COMMANDER_IDS`
  or extend its literal list); n=500 rows grow 6 → 8 (auto + 7).
  Foreknowledge/preview is UI-only and invisible to the sim; merc
  persistence and the Corsair/Breaker stat folds DO move sim outcomes.
- `baseline.json` / gates: check whether gates diff per-commander rows;
  if so, regenerate the baseline as part of the measurement step and
  say so in status notes.

## 65.8 Tests

- `commanders.test.ts`: 7 ids; `drawCommanderChoices` returns 3
  distinct; every kit has ≤4 bullets (pin the new discipline).
- Mercs (reducer tests): non-merchant hire still leaves after 1 fight;
  merchant hire survives 2 resolutions with the counter walking 3→2→1
  and leaves after the 3rd; a destroyed merc is gone mid-contract;
  repair/upgrade refusal unchanged; WARP keeps a mid-contract merc.
- Spymaster: each positive-heat event site is heat-free for spymaster
  and unchanged for others; the negative sites (1452/1463) still reduce
  heat FOR the spymaster (regression-pin the delta>0 guard); intel is
  gone (no `intelText` on a spymaster win).
- Foreknowledge: the preview-equals-dispatch parity pin (65.3);
  preview returns null for unmet requirements and for
  chooseShip options with no selection; `state.rngCounter` unchanged
  by preview.
- Corsair: fleet stats +1 initiative (and reaches
  `qualifiesForOutspeed`); ENGAGE sets `openingComputerBonus: 1` for
  corsair and 0 for spymaster now; `exploitEnabled` still
  spymaster-only.
- Breaker: fleet stats +1 shieldPierce; an engine fixture shows
  `effectiveShield` down 1 vs the same fight without the commander;
  kill bounty pays per destroyed enemy ship.
- Signature stock: corsair/breaker offers always contain their part at
  the discounted price (mirror the existing signature tests).

## 65.9 Measurement

`npm run balance` (fixture matchups — expect: byte-identical, fixtures
carry no commanderId) and `npm run balance:full` (n=500/commander)
before/after, report-only. Expected movement: merchant up a little
(3-fight mercs are a real buff), spymaster mixed (loses Forewarned,
gains heat-freedom the sim may not exploit), corsair/breaker land
somewhere sane against the existing spread. No tuning in this
iteration — record the table and stop. Note in status notes whether
the sim's generic policy visibly under-uses Foreknowledge (it will —
it's UI-only) so the row isn't over-read.

## Verification bar

`npx tsc -b --force` clean; `npx vitest run` green; `npx vite build`
clean; sim smoke (`agent.test.ts`) zero rejectedDispatch including the
two new commanders. General UI (select screen, event screen, wiki,
fleet badges) — no live browser pass per standing policy; nothing here
is mobile-specific.

## Open questions / parked

- The 2026-08-13 select-screen trim (top-3 bullets for
  Warlord/Admiral, removing the starting-ship section) was proposed
  separately and is NOT part of this spec — the Spymaster rework and
  the ≤4-bullet kit discipline land here, the rest still awaits the
  user's call.
- Merc repairs stay blocked for a 3-fight contract (recorded above);
  if playtests say a dented merc feels bad, a paid "re-arm" at shops is
  the natural follow-up, not a change here.
- The Breaker kill bounty vs hull-discount judgment call (65.1) — one
  line to swap if disliked.

## Implementation status notes (2026-08-14)

### What was built

All sections landed in spec order, re-verified (`tsc`/`vitest`) after
each: 65.1 roster surgery, 65.2 merc persistence, 65.3 Spymaster rework
(free-intel removal, `eventHeat`, `previewEventOutcome`), 65.4 Corsair,
65.5 Breaker, 65.6 persistence bump, 65.7 sim wiring, 65.8 tests, 65.9
measurement.

- **65.1**: `CommanderId` grew to 7 (`commanders.ts`); every kit trimmed
  to ≤4 bullets (Spymaster's free-intel + Forewarned bullets removed,
  folded into "3 CP + Exploit" as one bullet; Merchant's merc bullet
  absorbed the 3-fight change). `drawCommanderChoices` needed no code
  change, only its stale comment.
- **65.2**: `PlayerShipState.mercenary?: boolean` →
  `mercenaryFightsLeft?: number` (`types.ts`); `isMercenary(ship)`
  (`ship.ts`) is the one predicate every former `.mercenary` read now
  goes through — swept `reducer.ts` (`settleFleetAfterFight`'s
  post-fight fold, the commodity-lot EQUIP guard, the lone-flagship
  act-2-transition filter), `reducer/shop.ts` (`canUpgradeMark`,
  `BUY_MERCENARY`), `ship.ts`'s own `commissionedFleetSize` (not named in
  the spec's grounding, found by the exhaustive grep it asked for), and
  `scripts/sim/agent.ts`'s `canFit`. `mercenaryFights(commanderId)` (new,
  `reducer/shop.ts`) returns `MERCHANT_MERC_FIGHTS = 3` or
  `BASE_MERCENARY_FIGHTS = 1`. The post-fight fold decrements the counter
  on every surviving resolution and only drops the ship at 1→0; a
  destroyed mercenary is gone regardless of fights remaining, mid-contract
  or not. UI: `FleetPanel`/`FleetOverlay` ship-cards show "Hired — N
  fights left" (`.ship-card__mercenary`) once `mercenaryFightsLeft > 1`.
- **65.3**: The whole "Intelligence" section (`grantCommanderIntel`,
  `grantIntel`, `availableReveals`, `scannableRows`, the `RevealKind`
  type) deleted from `reducer.ts`; `RewardSummary.intelText` deleted from
  `types.ts`; the display line deleted from `RewardScreen.tsx`.
  `visionStep` (2-column vision) untouched. `events.ts` gained
  `eventHeat(state, delta)` — `delta > 0 && commanderId === 'spymaster'`
  short-circuits to `state.heat` unchanged, everything else (including
  every negative delta) still calls `addHeat`. Swept onto all 4 positive
  sites beyond salvage-claim's already-bespoke one (relic-signal's
  fragment grab, relic-core's forced take, customs-checkpoint's slip-past,
  derelict-flotilla's cut-a-hull-free); blackout-run's two negative sites
  left calling `addHeat` unconditionally, exactly per the spec's warning.
  `previewEventOutcome` (new, `reducer.ts`, not `events.ts` — needs
  `runRng`) mirrors `EVENT_CHOOSE`'s guards exactly and never calls
  `nextCounter()`, so `state.rngCounter` is untouched; the
  preview-equals-dispatch parity pin is in `reducer.test.ts`.
- **65.4 (Corsair)**: `+1 initiative` folded into `deriveFleetStats`
  (`ship.ts`), same shared per-ship path as the Admiral's ace bonus —
  confirmed `deriveFleetForCombat` shares it (it calls
  `deriveFleetStats` internally). `reducer.ts`'s ENGAGE now derives
  `openingComputerBonus` from `commanderId === 'corsair'`
  (`CORSAIR_FOREWARNED_COMPUTER`, renamed from
  `SPYMASTER_FOREWARNED_COMPUTER`, value unchanged); `exploitEnabled`/
  `commandPoints` stay keyed off `'spymaster'`, untouched. Every
  `combatEngine.ts` comment naming "Spymaster Forewarned" updated to
  attribute the Corsair (3 sites: `CombatState.openingComputerBonus`,
  `CombatOrderOptions`'s own doc comment, `advanceRound`'s per-round
  derivation) — no hardcoded "Spymaster" string existed in any
  combat-log/HUD copy to begin with (verified by grep). Signature:
  `SIGNATURE_PART.corsair = 'homing'`, `SIGNATURE_SLOT.corsair = 1`.
- **65.5 (Breaker)**: `shieldPierce: (stats.shieldPierce ?? 0) + 1`
  folded into the same `deriveFleetStats` path — genuinely zero
  `combatEngine.ts` change; `fireShip`'s existing
  `baseShield - ship.stats.shieldPierce - weapon.shieldPierce` already
  consumed it. Kill bounty: computed once near the top of `CONTINUE`
  (`fightStats.kills.reduce((a, b) => a + b, 0)`, gated on
  `commanderId === 'breaker'`) and added to `credits` in all 4 resolution
  branches — the defeat branch, both boss branches, and the normal
  win/elite branch — so a loss that still killed ships pays out, per the
  spec. Signature: `SIGNATURE_PART.breaker = 'lance'`,
  `SIGNATURE_SLOT.breaker = 2`.
- **65.6**: `SAVE_VERSION` 9 → 10 (`persistence.ts`), comment documents
  both forcing changes (the mercenary field's shape change, the
  `intelText` removal). Persistence doesn't shape-validate
  `commanderId` (it's a bare string union), so no enumeration to extend.
- **65.7**: `COMMANDER_ROUTE_BIAS.spymaster` event bias 5 → 30
  (`scripts/sim/policy.ts`), mirroring the Merchant's own `shop: 30`
  magnitude, per the user's framing of the rework; corsair/breaker get no
  route bias (route-neutral perks). `agent.test.ts`'s commander-liveness
  matrix extended to 7 ids (still zero `rejectedDispatch`).
  `scripts/runSim.ts`'s `COMMANDERS` literal (the one place that list is
  hand-maintained, not derived from `COMMAND_IDS`) extended to 7 — n=500
  rows now 8 (baseline + 7), confirmed in the actual `balance:full`
  output below.
- **65.8**: see file-by-file list further down — every item the spec's
  65.8 section named has a test, including the two correctness pins
  called out as load-bearing (bullet-cap discipline, Foreknowledge
  preview-equals-dispatch parity).
- **65.9**: `npm run balance` confirmed byte-identical via a git-stash
  before/after diff (not just "should be" — actually diffed).
  `npm run balance:full` run both before and after (git-stash), n=500;
  table below. `baseline.json` updated with `corsair: 0`/`breaker: 0`
  (see "baseline.json" below).

### Wiki / crest / UI touches

- `CommanderCrest.tsx`: two new inline SVGs, same 0-100 viewBox /
  `currentColor` / stroke idiom as the existing five — Corsair a
  swept-wing forward arrow, Breaker a wedge splitting a cracked ring
  (`var(--panel)` cutout, matching Engineer's cog-hub technique).
- `Wiki.tsx`'s `BUILD_INFO`: `alpha.pairing` now names the Corsair
  instead of the Spymaster; `speed.pairing` adds the Corsair's fleet-wide
  +1 initiative alongside the existing hull/protocol mentions;
  `pierce.pairing` now leads with the Breaker before "any weapon-heavy
  hull." No hand-written commander content needed — the Commanders
  section already renders `COMMANDERS` data-driven.
- `EventScreen.tsx`: Foreknowledge preview wired for
  `commanderId === 'spymaster'` only — see "Foreknowledge UI" deviation
  below for exactly how, and why it differs from a literal reading of the
  spec's UI paragraph.

### Final commander kit text (all 7, to catch copy drift)

**The Merchant** — *Money is the doctrine — better prices everywhere, and
a fleet that can simply buy its way through.*
1. Cargo costs 3cr instead of 4cr
2. Mercenary hires cost 3cr instead of 5cr — and stay for 3 fights
   instead of 1
3. +1 credit on every fight won

**The Engineer** — *The fleet quietly repairs past where it should
stop — damage that should be fatal barely slows it down.* (unchanged
this iteration)
1. +1 extra heal on every surviving ship after a win, stacking with
   Regenerative plating
2. Healing past a ship's damage banks the excess as temporary HP
   instead of wasting it

**The Warlord** — *Everything rides on one hull, built up past what a
single ship should carry.* (unchanged this iteration)
1. The Flagship can carry 3 augments instead of 1
2. The Flagship gets +1 extra item slot
3. Starts with one random augment already fitted to the Flagship
4. The Dreadnought costs 5cr less

**The Spymaster** (reworked) — *Knows what waits behind every door —
better vision, foreknowledge before a risky call, and a trail that never
gets any hotter.*
1. Sees 2 columns ahead on the map instead of 1
2. Foreknowledge: risky event options reveal their outcome before you
   commit
3. Event choices never raise heat
4. 3 command points per fight instead of 2, and unlocks the Exploit
   weakness order

**The Admiral** — *Starts wide with extra hulls already in formation —
more ships, cheaper ships, and veterans who only get sharper.* (unchanged
this iteration)
1. Fleet cap 5 instead of 4
2. Starts with two free, missile-fitted Interceptors — the fleet begins
   at 3 ships
3. Every hull costs 25% less
4. Any ship with 3+ kills gains +1 initiative

**The Corsair** (new) — *A raider who wins the fight in the first
exchange — every ship faster, every gun sharper, before the enemy can
answer.*
1. +1 initiative on every ship in the fleet
2. Forewarned: +1 computer for the whole fleet during the missile phase
   and the first cannon round
3. Homing missile always in stock at shops, 2cr off

**The Breaker** (new) — *Armor means nothing to the Breaker — every hull
opens eventually, and every kill pays for the next one.*
1. Enemy piloting counts as 1 lower against your whole fleet
2. Gauss lance always in stock at shops, 2cr off
3. +1 credit for every enemy ship destroyed

### Signature stock (exact values used)

| Commander | `SIGNATURE_PART` | `SIGNATURE_SLOT` | Discount |
|---|---|---|---|
| Corsair | `homing` (Homing missile) | 1 (2nd weapon slot) | 2cr |
| Breaker | `lance` (Gauss lance) | 2 (3rd weapon slot) | 2cr |

Both use the existing flat `SIGNATURE_DISCOUNT = 2` — no new discount
tier. Slot indices are distinct from every other commander's
(`warlord: 0`) purely for tidiness, as the spec notes — only one
commander is ever active per run, so collisions were never actually
possible.

### Deviations from the spec (recorded, with reasoning)

1. **Foreknowledge UI: per-candidate preview, not a staged-selection +
   confirm flow.** The spec's wording ("the preview appears once the
   screen's existing ship/part picker has a selection") could be read as
   requiring a new two-step interaction (pick a candidate, see the
   preview, then a separate confirm click) for `chooseShip`/`choosePart`
   options — but that would double the clicks needed to resolve those
   options for the Spymaster specifically, which reads as a real
   behavior change beyond "a one-line addendum per option" (the spec's
   own stated bound). Implemented instead as a preview PER CANDIDATE,
   visible before any click: `ShipPickRow`'s existing `noteFor` prop
   (already a generic "(note)" slot, used elsewhere for things like sell
   price) renders each ship's own Foreknowledge text; `choosePart`'s
   already-bespoke inline `PartCard` map (not a shared component) gets a
   `<p>` per part the same way. This still satisfies "before you commit"
   — arguably better, since the player sees every option's outcome
   before picking any of them — with zero commit-flow change and zero
   shared-component signature change. `previewEventOutcome`'s own
   contract (the correctness pin) is unaffected either way; this is a
   presentation choice on top of it.
2. **Breaker kill-bounty counting: `fightStats.kills` (the array
   `attributeFightStats` already builds), not a fresh scan of
   `combat.log`'s `destroyed`/enemy events.** The spec's own wording
   ("count destroyed ships from the same per-ship outcome the fold
   already walks") pointed at exactly this array — it's already computed
   once per `CONTINUE` and threaded through every branch below it. One
   documented consequence, inherited from `attributeFightStats` itself
   (unchanged by this iteration): a kill whose destroying hit can't be
   attributed to a specific player shooter (e.g., certain arc-projector/
   ramming-prow chains — see that function's own comment) is not counted
   toward the bounty, same as it's already not counted toward per-ship
   `kills` display. This is pre-existing under-attribution, not a new gap
   introduced here, and the spec's own phrasing points at this exact
   mechanism.
3. **`BUY_REPAIR` was never actually merc-guarded, contrary to the
   spec's grounding assumption — left exactly as found, per the parent
   task's explicit "don't touch merc-repair-refusal logic beyond comment
   wording" instruction.** Re-reading `reducer/shop.ts` found only ONE
   real merc refusal in the whole codebase: `canUpgradeMark` (hull
   marks). `BUY_REPAIR` (the shop's pay-for-a-full-heal action) has no
   `isMercenary` check at all, before or after this iteration — a
   mercenary CAN be repaired for credits today. The spec's grounding
   ("~984... repairs/upgrades refused on mercs") was approximate/stale
   (as its own header warned) and pointed at a reducer.ts line that, on
   re-read, has nothing to do with mercenaries any more. Only
   `canUpgradeMark`'s comment was updated ("one-fight rental" →
   language that covers the Merchant's 3-fight case); no new guard was
   added anywhere, matching the explicit scope boundary.
4. **`baseline.json` updated with `corsair: 0`/`breaker: 0`.** The spec
   says "flag if baseline.json needs regenerating"; both new commanders
   measured 0% full-run clear at n=500 (identical to all 5 existing
   commanders), so adding their entries is a zero-risk completion of the
   record (the regression gate's `0 -> 0` check can never fail), not a
   tuning decision. Left every existing value untouched.

### Measurement (65.9)

`npm run balance` (fixture matchups): confirmed **byte-identical**
before/after via `git stash` — the fixtures genuinely carry no
`commanderId`, and `deriveFleetStats`'s new corsair/breaker branches are
inert unless that commanderId is actually passed in, which `balance.ts`
never does.

`npm run balance:full` (n=500/commander), before → after (git-stash
before/after, not a re-run of the same code):

| commander | act-1 clear (before) | act-1 clear (after) | full-run clear |
|---|---|---|---|
| Baseline (auto-picked) | 10.4% [8.0-13.4] | 6.8% [4.9-9.4] | 0.0% both |
| merchant | 9.2% [7.0-12.1] | 9.6% [7.3-12.5] | 0.0% both |
| engineer | 13.8% [11.1-17.1] | 12.2% [9.6-15.4] | 0.0% both |
| spymaster | 8.4% [6.3-11.2] | 8.2% [6.1-10.9] | 0.0% both |
| admiral | 7.8% [5.8-10.5] | 6.8% [4.9-9.4] | 0.0% both |
| warlord | 13.0% [10.3-16.2] | 13.4% [10.7-16.7] | 0.0% both |
| corsair (new) | — | 9.4% [7.1-12.3] | 0.0% |
| breaker (new) | — | 9.4% [7.1-12.3] | 0.0% |

Every before/after pair for the 5 pre-existing commanders overlaps its
own confidence interval — no statistically distinguishable movement at
n=500. Reading against the spec's own predictions:

- **Merchant "up a little"**: 9.2% → 9.6%, technically up, well inside
  noise. The 3-fight mercenary buff is real but small relative to n=500's
  CI width at these clear rates; a larger n or a full-run-clear signal
  (currently 0% for everyone, floor effect) would be needed to resolve it
  further. Not tuned in response — per the spec, record and stop.
- **Spymaster "mixed"**: 8.4% → 8.2%, flat. Consistent with the spec's
  own prediction — losing Forewarned (a real per-fight combat bonus) is
  roughly offset by gaining heat-freedom, which **the sim's generic
  policy essentially cannot exploit** (see below).
- **Corsair/Breaker "land somewhere sane"**: both 9.4%, squarely inside
  the existing 6.8-13.4% spread across the whole roster (old and new
  alike) — neither a trap nor a runaway winner.
- **Baseline (auto-picked) moved 10.4% → 6.8%**, the largest single
  delta in the table, entirely a sampling-composition artifact: growing
  `COMMANDER_IDS` from 5 to 7 changes what `drawCommanderChoices`'s seeded
  shuffle offers per seed, which changes which commander `agent.ts` picks
  when none is requested (`state.commanderChoices[0]`), which changes
  every downstream rng draw for that run — same category of explained,
  non-regression drift iteration 64's own status notes flagged for a
  similar shuffle-pool-size change (its item 4). Not a real difficulty
  change; every per-commander row (the actual signal) overlaps its prior
  interval.

**Foreknowledge is invisible to this measurement, expected and by
design.** It's a pure UI preview — `previewEventOutcome` is never called
by anything on the `scripts/sim/agent.ts` decision path, and the
Spymaster's event choices themselves are made by the same generic
event-choice policy every commander uses (no commander-specific
branching in `runShop`/`step`'s event handling). So none of the Spymaster
numbers above should be read as "with or without Foreknowledge" — the
sim simply can't see it either way. Don't over-read the Spymaster row on
this basis in a future pass.

No tuning performed. `baseline.json` updated (see Deviations #4); no
other file changed as a result of this measurement step.

### Verification (final pass)

- `npx tsc -b --force`: clean.
- `npx vitest run`: **1023 passed** (up from a 997-test pre-iteration
  baseline captured via `git stash`/re-run — net +26 new tests: 5
  commander-roster/bullet-cap tests, 2 merc lifecycle tests (3-fight
  survival walk, mid-contract destruction) + 1 act-2-transition
  survival test, 6 `eventHeat` site tests, 6 `previewEventOutcome`
  tests, 7 Corsair/Breaker fleet-stat/engine-fixture/kill-bounty/
  exploit-guard tests, plus several pre-existing tests updated in place
  for the mercenary field rename and the intel-removal, which don't add
  to the count).
- `npx vite build`: clean.
- Sim smoke (`agent.test.ts`): 7 passed, zero `rejectedDispatch` across
  all 7 commanders including `corsair`/`breaker`.
- `npm run balance`: byte-identical before/after (git-stash diff).
- `npm run balance:full`: see table above.
