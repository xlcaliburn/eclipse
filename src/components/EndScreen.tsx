import { useEffect } from 'react';
import { playSfx } from '../audio';
import type { CommanderId } from '../game/commanders';
import { frameDisplayName } from '../game/frames';
import type { ProtocolId } from '../game/protocols';
import { effectiveSlotLayout, playerShipLabel, upgradeCapFor } from '../game/ship';
import { seedToCode } from '../game/seedCode';
import type { PlayerShipState, RunStats } from '../game/types';
import { ShipBlueprint } from './ShipBlueprint';
import { FrameSilhouette } from './ShipSilhouette';
import { UpgradeBadgeRow } from './UpgradeBadgeRow';
import { useCopyToClipboard } from './useCopyToClipboard';

interface EndScreenProps {
  outcome: 'victory' | 'defeat';
  column: number;
  act: 1 | 2;
  credits: number;
  visitedCount: number;
  fleet: PlayerShipState[];
  // Iteration 66: needed for an accurate per-ship slot layout/augment cap in
  // the postgame Hangar recap below (Warlord's bonus Flagship slot, the
  // Lone-flagship protocol's +2, hull-mark bonus slots) — without these a
  // Warlord/lone-flagship/marked run's recap would under-report real slot
  // counts, same accuracy concern effectiveSlotLayout's own comment raises.
  commanderId?: CommanderId;
  protocols?: ProtocolId[];
  // Iteration 18: the run's cumulative record (optional — a resumed pre-18
  // save has none) and, for dailies, the copyable result.
  runStats?: RunStats;
  dailyShare?: string;
  // Iteration 27: the run's seed, so a loss (the moment a player most wants
  // to "run it back") can be replayed exactly — null for a daily run, same
  // suppression reasoning as SettingsScreen's SeedRow (today's seed is
  // shared by every player attempting today's daily; surfacing it here
  // would let a defeated player peek at it before a possible second visit
  // to the landing screen's daily section).
  seed: number | null;
  onNewRun: () => void;
}

export function EndScreen({
  outcome,
  column,
  act,
  credits,
  visitedCount,
  fleet,
  commanderId,
  protocols,
  runStats,
  dailyShare,
  seed,
  onNewRun,
}: EndScreenProps) {
  const won = outcome === 'victory';
  const [copied, copyShareText] = useCopyToClipboard();
  const [seedCopied, copySeedText] = useCopyToClipboard();

  // Once per mount — this screen only ever renders once per run's end, so
  // there's no risk of the cue re-firing on an unrelated re-render.
  useEffect(() => {
    playSfx(won ? 'victory' : 'defeat');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- fires exactly once, on mount

  // The run's most decorated surviving hull — no MVP line when nothing
  // survived or nobody scored a kill.
  const mvpIndex = fleet.reduce(
    (best, ship, i) => ((ship.kills ?? 0) > (fleet[best]?.kills ?? 0) ? i : best),
    0,
  );
  const mvp = (fleet[mvpIndex]?.kills ?? 0) > 0 ? fleet[mvpIndex] : undefined;

  return (
    <div className={`end-screen${won ? ' end-screen--victory' : ' end-screen--defeat'}`}>
      <h2 className={won ? 'verdict verdict--win' : 'verdict verdict--loss'}>
        {won ? 'Victory' : 'Defeat'}
      </h2>
      <p>
        {won
          ? 'The final boss falls — the long war is won.'
          : `Your fleet was destroyed in act ${act}, column ${column + 1}.`}
      </p>

      <dl className="end-screen__stats stat-grid">
        <dt>Systems explored</dt>
        <dd>{visitedCount}</dd>
        <dt>Total credits earned</dt>
        <dd>{credits}</dd>
        <dt>Ships owned</dt>
        <dd>{fleet.length}</dd>
        {runStats && (
          <>
            <dt>Fights won</dt>
            <dd>{runStats.fightsWon}</dd>
            <dt>Damage dealt / taken</dt>
            <dd>
              {runStats.damageDealt} / {runStats.damageTaken}
            </dd>
            {runStats.shipsLost.length > 0 && (
              <>
                <dt>Ships lost</dt>
                <dd>{runStats.shipsLost.join(', ')}</dd>
              </>
            )}
            {mvp && (
              <>
                <dt>Most kills</dt>
                <dd>
                  {playerShipLabel(fleet, mvpIndex)} — {mvp.kills}
                </dd>
              </>
            )}
          </>
        )}
      </dl>

      {/* Iteration 66: the postgame Hangar — a tester specifically asked for
          "a postgame hangar screen where you can see what gear you had on
          your ships. Mostly for sending screenshots," and a second quote
          from the same feedback ("This is the loadout I had when I finally
          beat this encounter") wasn't scoped to wins. Shown on BOTH victory
          and defeat, deliberately — "here's what killed me" is exactly as
          screenshot-worthy as "here's what won it," and gating this on
          `won` the way the old victory-only silhouette row used to would
          silently drop the more common outcome (most runs end in defeat)
          from the one screen built to answer "what did I have." This
          section replaces that row outright rather than keeping both
          — a bare frame silhouette with no loadout detail was always a
          weak stand-in for the real thing, and every ship's frame is
          still visible here too, via FrameSilhouette in each card's
          header. */}
      <section className="end-screen__hangar">
        <h3 className="end-screen__hangar-title">Hangar</h3>
        <div className="end-screen__hangar-grid">
          {fleet.map((ship, i) => {
            const layout = effectiveSlotLayout(ship.frameId, ship.upgrades, protocols, commanderId, ship.mark);
            const emptyAugmentSlots = upgradeCapFor(ship, commanderId) - ship.upgrades.length;
            return (
              <div key={i} className="hangar-card">
                <div className="ship-card__header">
                  <FrameSilhouette frameId={ship.frameId} size={32} />
                  <span className="ship-card__name">
                    {playerShipLabel(fleet, i)}
                    <span className="ship-card__frame">{frameDisplayName(ship.frameId, ship.mark)}</span>
                    {(ship.kills ?? 0) > 0 && (
                      <span
                        className="ship-card__kills"
                        title={`${ship.kills} kill${ship.kills === 1 ? '' : 's'} · survived ${ship.fightsSurvived ?? 0} fight${(ship.fightsSurvived ?? 0) === 1 ? '' : 's'}`}
                      >
                        ☠ {ship.kills}
                      </span>
                    )}
                  </span>
                </div>
                <UpgradeBadgeRow upgrades={ship.upgrades} emptySlots={emptyAugmentSlots} />
                <ShipBlueprint layout={layout} equipped={ship.equipped} />
              </div>
            );
          })}
        </div>
      </section>

      {dailyShare && (
        <div className="end-screen__daily">
          <pre className="daily-share">{dailyShare}</pre>
          <button type="button" className="shop-button" onClick={() => copyShareText(dailyShare)}>
            {copied ? 'Copied!' : 'Copy result'}
          </button>
        </div>
      )}

      {seed !== null && (
        <div className="end-screen__seed">
          <p className="hint">
            {won ? 'Run it back, or hand this sector to someone else:' : 'Want another shot at this exact sector?'}
          </p>
          <p className="settings-row__seed-code">{seedToCode(seed)}</p>
          <button type="button" className="shop-button" onClick={() => copySeedText(seedToCode(seed))}>
            {seedCopied ? 'Copied!' : 'Copy seed'}
          </button>
        </div>
      )}

      <button type="button" className="continue-button" onClick={onNewRun}>
        New run
      </button>
    </div>
  );
}
