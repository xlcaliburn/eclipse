import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng';
import { COMMANDERS, drawCommanderChoices, getCommander } from './commanders';
import type { CommanderId } from './commanders';

const ALL_IDS: CommanderId[] = ['merchant', 'engineer', 'warlord', 'spymaster', 'admiral', 'corsair', 'breaker'];

describe('drawCommanderChoices (iteration 65: 7-commander roster)', () => {
  it('draws 3 distinct commanders out of the 7', () => {
    const choices = drawCommanderChoices(mulberry32(1));
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    for (const id of choices) expect(ALL_IDS).toContain(id);
  });

  it('is deterministic for a given seed', () => {
    expect(drawCommanderChoices(mulberry32(42))).toEqual(drawCommanderChoices(mulberry32(42)));
  });

  it('can draw every commander across enough seeds — nobody is orphaned, including the two new champions', () => {
    const seen = new Set<CommanderId>();
    for (let seed = 1; seed <= 60; seed++) {
      for (const id of drawCommanderChoices(mulberry32(seed))) seen.add(id);
    }
    expect(seen.size).toBe(7);
  });
});

describe('getCommander / COMMANDERS (iteration 21; 65.1 grew the roster to 7)', () => {
  it('has an entry, name, non-empty description, and at least one bullet for every id', () => {
    for (const id of ALL_IDS) {
      const commander = getCommander(id);
      expect(commander.id).toBe(id);
      expect(commander.name.length).toBeGreaterThan(0);
      expect(commander.description.length).toBeGreaterThan(0);
      expect(commander.bullets.length).toBeGreaterThan(0);
      for (const bullet of commander.bullets) expect(bullet.length).toBeGreaterThan(0);
    }
  });

  // Iteration 65: a new roster-wide discipline, not just for the two new
  // champions — every kit trims to <= 4 bullets.
  it('every commander kit has at most 4 bullets', () => {
    for (const id of ALL_IDS) {
      expect(getCommander(id).bullets.length).toBeLessThanOrEqual(4);
    }
  });

  it('the Warlord and Admiral are distinct commanders with distinct descriptions', () => {
    // The regression this guards: the Warlord's old (wide, free-ship) kit
    // must not still be its description now that the Admiral has that role.
    // Descriptions are deliberately allusive, not mechanical (iteration 22
    // simplification), so this checks the wide/tall framing survives rather
    // than pinning an exact mechanical phrase.
    expect(COMMANDERS.warlord.description).not.toEqual(COMMANDERS.admiral.description);
    expect(COMMANDERS.warlord.description).not.toContain('wide');
    expect(COMMANDERS.admiral.description).toContain('wide');
  });

  // 65.1/65.3: the free-intel feature and Forewarned both left the
  // Spymaster's kit — the removal is only really pinned by checking the
  // words are gone, since the mechanic itself (grantCommanderIntel) no
  // longer exists to test directly.
  it("the Spymaster's kit no longer mentions free intel or Forewarned", () => {
    const text = COMMANDERS.spymaster.bullets.join(' ') + COMMANDERS.spymaster.description;
    expect(text).not.toMatch(/free.*intel/i);
    expect(text).not.toMatch(/Forewarned/);
  });

  it("Forewarned is now the Corsair's, verbatim", () => {
    expect(COMMANDERS.corsair.bullets.some((b) => b.includes('Forewarned'))).toBe(true);
  });
});
