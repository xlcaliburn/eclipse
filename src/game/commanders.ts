import { shuffle } from './rng';
import type { RngFn } from './rng';

// Iteration 21: the Warlord split into two — a wide fleet-of-cheap-hulls
// doctrine (the Admiral, new) and a tall one-capital-ship doctrine (the
// Warlord, reworked; keeps the id so old saves' commanderId still resolves).
// Iteration 65: the roster grows to 7 — the Merchant and Spymaster are
// generalized into "go either way" doctrines (shop bias / event bias), and
// two new champions fill the builds that had no commander of their own
// (the Corsair: alpha + speed; the Breaker: pierce). Forewarned transfers
// from the Spymaster to the Corsair verbatim — see each commander's own
// comment below.
export type CommanderId = 'merchant' | 'engineer' | 'warlord' | 'spymaster' | 'admiral' | 'corsair' | 'breaker';

export interface Commander {
  id: CommanderId;
  name: string;
  description: string;
  // 2026-08-08: the flavor description alone left players guessing at the
  // actual numbers behind it — these are the same mechanical effects,
  // spelled out plainly, point by point. Shown on the commander-select
  // screen alongside the prose above, not instead of it.
  // Iteration 65: capped at <= 4 per commander — a roster-wide discipline,
  // not just for the two new champions (commanders.test.ts pins this).
  bullets: string[];
}

export const COMMANDERS: Record<CommanderId, Commander> = {
  merchant: {
    id: 'merchant',
    name: 'The Merchant',
    description: 'Money is the doctrine — better prices everywhere, and a fleet that can simply buy its way through.',
    bullets: [
      'Cargo costs 3cr instead of 4cr',
      'Mercenary hires cost 3cr instead of 5cr — and stay for 3 fights instead of 1',
      '+1 credit on every fight won',
    ],
  },
  engineer: {
    id: 'engineer',
    name: 'The Engineer',
    description: 'The fleet quietly repairs past where it should stop — damage that should be fatal barely slows it down.',
    bullets: [
      '+1 extra heal on every surviving ship after a win, stacking with Regenerative plating',
      "Healing past a ship's damage banks the excess as temporary HP instead of wasting it",
    ],
  },
  warlord: {
    id: 'warlord',
    name: 'The Warlord',
    description: 'Everything rides on one hull, built up past what a single ship should carry.',
    bullets: [
      'The Flagship can carry 3 augments instead of 1',
      'The Flagship gets +1 extra item slot',
      'Starts with one random augment already fitted to the Flagship',
      'The Dreadnought costs 5cr less',
    ],
  },
  // Iteration 65 (reworked — the event generalist): the free-intel feature
  // is gone entirely (grantCommanderIntel — see reducer.ts) and Forewarned
  // moved to the Corsair; in its place, Foreknowledge (a pure preview, see
  // reducer.ts's previewEventOutcome) and a blanket "events never raise
  // heat" rule (see events.ts's eventHeat) — clean hands, not free money.
  spymaster: {
    id: 'spymaster',
    name: 'The Spymaster',
    description:
      'Knows what waits behind every door — better vision, foreknowledge before a risky call, and a trail that never gets any hotter.',
    bullets: [
      'Sees 2 columns ahead on the map instead of 1',
      'Foreknowledge: risky event options reveal their outcome before you commit',
      'Event choices never raise heat',
      '3 command points per fight instead of 2, and unlocks the Exploit weakness order',
    ],
  },
  admiral: {
    id: 'admiral',
    name: 'The Admiral',
    description: 'Starts wide with extra hulls already in formation — more ships, cheaper ships, and veterans who only get sharper.',
    bullets: [
      'Fleet cap 5 instead of 4',
      'Starts with two free, missile-fitted Interceptors — the fleet begins at 3 ships',
      'Every hull costs 25% less',
      'Any ship with 3+ kills gains +1 initiative',
    ],
  },
  // Iteration 65 (new — the tempo champion: alpha + speed). Forewarned is
  // transferred verbatim from the Spymaster, not reinvented — see
  // reducer.ts's ENGAGE and combatEngine.ts's own comments on
  // openingComputerBonus.
  corsair: {
    id: 'corsair',
    name: 'The Corsair',
    description: 'A raider who wins the fight in the first exchange — every ship faster, every gun sharper, before the enemy can answer.',
    bullets: [
      '+1 initiative on every ship in the fleet',
      'Forewarned: +1 accuracy for the whole fleet during the missile phase and the first cannon round',
      'Homing missile always in stock at shops, 2cr off',
    ],
  },
  // Iteration 65 (new — the pierce champion). Folds into deriveFleetStats's
  // shared per-ship path (same spot as withAceBonus/the iteration-63
  // auras) — see ship.ts.
  breaker: {
    id: 'breaker',
    name: 'The Breaker',
    description: 'Armor means nothing to the Breaker — every hull opens eventually, and every kill pays for the next one.',
    bullets: [
      'Enemy piloting counts as 1 lower against your whole fleet',
      'Gauss lance always in stock at shops, 2cr off',
      '+1 credit for every enemy ship destroyed',
    ],
  },
};

// Warlord's old id is kept (a reworked doctrine on the same commander, not
// a new one) — only the Admiral, Corsair, and Breaker are genuinely new
// ids; the shuffle pool below grows accordingly (4 -> 5 -> 7).
const COMMANDER_IDS: CommanderId[] = ['merchant', 'engineer', 'warlord', 'spymaster', 'admiral', 'corsair', 'breaker'];

export function getCommander(id: CommanderId): Commander {
  return COMMANDERS[id];
}

// 3 of the 7 commanders, seeded — the player picks one of these three to
// start the run with.
export function drawCommanderChoices(rng: RngFn): CommanderId[] {
  return shuffle(COMMANDER_IDS, rng).slice(0, 3);
}
