// 2026-09-09: player-facing patch notes, one short bullet list per
// PATCH_NUMBER (patchNumber.ts) — the data PatchNotesPopup.tsx reads to
// show "what's new" once, the first time a player boots the app on a
// build newer than the one they last saw (LandingScreen's lastSeenPatch
// tracking, same fail-soft localStorage pattern as its install-hint
// dismissal). Keep every entry SHORT — this is a glance, not the full
// commit-message-length notes given in chat; 4-6 tight bullets, no
// sub-bullets. Starts at patch 2 — patch 1 predates this system, so
// there's nothing to backfill for it (a player with no stored
// lastSeenPatch at all just sees the latest entry once, same as anyone
// who missed several patches — this is never a scrolling backlog).
export const PATCH_NOTES: Record<number, string[]> = {
  3: ["You'll now see a short popup like this one whenever there's something new — once per update, dismissable"],
  2: [
    '7 commanders now — Merchant & Spymaster reworked as generalists, plus two new champions: the Corsair (speed/alpha) and the Breaker (pierce)',
    '"Computer" stat renamed "Accuracy" (label only — nothing about how it works changed)',
    'New postgame Hangar screen — see (and screenshot) your full fleet loadout after a run ends',
    'Hull marks now grant power, not just slots — upgrading a ship is worth it again',
    'Reactors are much easier to find in shops (used to share one slot with 13 other parts)',
    'Fixed: a jittery combat "Next round" button, equip/unequip getting stuck outside Prep/Shop, and a rare save-loss bug',
  ],
};
