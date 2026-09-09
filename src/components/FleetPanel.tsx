import type { CommanderId } from '../game/commanders';
import { playerOutspeedGap, qualifiesForOutspeed } from '../game/combatEngine';
import type { CounterProtocolId } from '../game/counterProtocols';
import { frameDisplayName } from '../game/frames';
import { COMMODITY_LOT_PART_ID, getPart } from '../game/parts';
import type { ProtocolId } from '../game/protocols';
import { partSellPrice, REPAIR_COST_PER_HP, upgradeCapFor } from '../game/reducer';
import {
  deriveFleetStats,
  effectiveSlotLayout,
  effectiveSlots,
  equipBlockReason,
  equippedPower,
  equippedPowerGen,
  isMercenary,
  playerShipLabel,
  powerBudget,
  unequipBlockReason,
} from '../game/ship';
import type { PartId, PlayerShipState } from '../game/types';
import { PartCard } from './PartCard';
import { PowerPipRow } from './PowerPipRow';
import { CounterProtocolRow, ProtocolRow } from './SettingsScreen';
import { ShipBlueprint } from './ShipBlueprint';
import { StatBar } from './StatBar';
import { UpgradeBadgeRow } from './UpgradeBadgeRow';
import { FrameSilhouette } from './ShipSilhouette';

interface FleetPanelProps {
  fleet: PlayerShipState[];
  inventory: PartId[];
  selectedShipIndex: number;
  onSelectShip: (index: number) => void;
  onEquip: (shipIndex: number, partId: PartId) => void;
  onUnequip: (shipIndex: number, partId: PartId) => void;
  onSellPart?: (partId: PartId) => void; // shop only — sells an unequipped inventory part for floor(cost/2)
  onScuttle?: (shipIndex: number) => void; // shop only — decommissions a non-Flagship ship (iteration 8)
  // Iteration 17: the CURRENT enemy's fastest raw initiative, so each ship
  // card can show a static "would outspeed them" badge before the fight
  // starts. Undefined in contexts with no committed enemy (the shop) — no
  // badges render there, since there's nothing to compare against.
  outspeedFastestEnemyInitiative?: number;
  // Prep only. The pre-fight screen is a scanning screen — you're comparing
  // two fleets, not shopping — so parts start folded away and the panel
  // stays short enough to read against the enemy beside it. The shop leaves
  // this off: browsing parts is the entire point there.
  collapsibleParts?: boolean;
  // Iteration 21 (the Admiral, ace pilots): folded into each ship's derived
  // stats below so a 3+-kill veteran's +1 initiative shows here the same
  // way it affects the actual fight — one source of truth (ship.ts's
  // withAceBonus, via deriveFleetStats), not a display-only badge that
  // could drift from what combat actually does.
  commanderId?: CommanderId;
  // Iteration 28 (Protocols): folded into deriveFleetStats/effectiveSlots
  // below so a picked protocol's effect (twin-linked dice, Lone flagship's
  // +2 slots, etc.) shows here the same way the real fight/build sees it —
  // same reasoning as commanderId's ace bonus above.
  protocols?: ProtocolId[];
  // Iteration 30: same readout reasoning as protocols above.
  counterProtocol?: CounterProtocolId;
  // 2026-08-06: shop only — lets a damaged ship's Repair button show its
  // cost and disable when unaffordable. Undefined in Prep (no onBuyRepair
  // there either), same optional-prop-gated pattern as onScuttle/onSellPart.
  credits?: number;
  onBuyRepair?: (shipIndex: number) => void; // shop only — pay to fully heal a ship's damage
}

export function FleetPanel({
  fleet,
  inventory,
  selectedShipIndex,
  onSelectShip,
  onEquip,
  onUnequip,
  onSellPart,
  onScuttle,
  outspeedFastestEnemyInitiative,
  collapsibleParts,
  commanderId,
  protocols,
  counterProtocol,
  credits,
  onBuyRepair,
}: FleetPanelProps) {
  const selectedShip = fleet[selectedShipIndex];
  const selectedHasRoom = selectedShip
    ? selectedShip.equipped.length <
      effectiveSlots(selectedShip.frameId, selectedShip.upgrades, protocols, commanderId, selectedShip.mark)
    : false;

  const instructions =
    'Click a ship to select it, click inventory parts to equip them to it, and click an equipped part to remove it.';
  const outspeedGap = playerOutspeedGap(protocols);

  return (
    <section className="blueprint-panel">
      {/* The instructions are onboarding: essential once, clutter every
          fight after — one hover (or tap) away instead of a permanent
          header line. */}
      <button type="button" className="info-dot" title={instructions} aria-label={instructions}>
        i
      </button>

      {/* Iteration 29.4: same readout as Settings/FleetOverlay — a picked
          protocol is a permanent, silent hook everywhere else, easy to
          forget you have by the time you're back here fitting ships. */}
      {protocols?.map((id) => (
        <ProtocolRow key={id} protocolId={id} />
      ))}
      {counterProtocol && <CounterProtocolRow counterProtocolId={counterProtocol} />}

      {fleet.map((ship, shipIndex) => {
        const stats = deriveFleetStats([ship], commanderId, protocols)[0];
        const selected = shipIndex === selectedShipIndex;
        const outspeeding =
          outspeedFastestEnemyInitiative !== undefined &&
          qualifiesForOutspeed(stats.initiative, outspeedFastestEnemyInitiative, outspeedGap);
        return (
          <div
            key={shipIndex}
            className={`ship-card${selected ? ' ship-card--selected' : ''}${outspeeding ? ' ship-card--outspeeding' : ''}`}
            onClick={() => onSelectShip(shipIndex)}
          >
            <div className="ship-card__header">
              <FrameSilhouette frameId={ship.frameId} size={36} />
              <span className="ship-card__name">
                {outspeeding && (
                  <span
                    className="combat-ship__outspeed-mark"
                    aria-label="outspeeds the current enemy"
                    title={`Outspeeds this enemy — init ${stats.initiative} vs their fastest ${outspeedFastestEnemyInitiative}. Strikes twice each round.`}
                  >
                    ⚡×2{' '}
                  </span>
                )}
                {playerShipLabel(fleet, shipIndex)}
                {/* Iteration 18: named ships need the frame stated somewhere. */}
                <span className="ship-card__frame">{frameDisplayName(ship.frameId, ship.mark)}</span>
                {/* Iteration 65.2: a Merchant hire lasts 3 fights instead of
                    1 — surface the counter once it's actually informative
                    (a 1-fight hire's own name, "Mercenary escort", already
                    says everything a "1 fight left" badge would). */}
                {isMercenary(ship) && (ship.mercenaryFightsLeft ?? 1) > 1 && (
                  <span
                    className="ship-card__mercenary"
                    title="A hired escort — leaves the fleet once its remaining fights are used up."
                  >
                    Hired — {ship.mercenaryFightsLeft} fights left
                  </span>
                )}
                {(ship.kills ?? 0) > 0 && (
                  <span
                    className="ship-card__kills"
                    title={`${ship.kills} kill${ship.kills === 1 ? '' : 's'} · survived ${ship.fightsSurvived ?? 0} fight${(ship.fightsSurvived ?? 0) === 1 ? '' : 's'}`}
                  >
                    ☠ {ship.kills}
                  </span>
                )}
              </span>
              {onBuyRepair && ship.damage > 0 && (
                <button
                  type="button"
                  className="shop-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBuyRepair(shipIndex);
                  }}
                  disabled={credits !== undefined && credits < ship.damage * REPAIR_COST_PER_HP}
                >
                  Repair ({ship.damage * REPAIR_COST_PER_HP} cr)
                </button>
              )}
              {onScuttle && ship.frameId !== 'cruiser' && (
                <button
                  type="button"
                  className="shop-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Scuttle ${playerShipLabel(fleet, shipIndex)}? This cannot be undone.`)) {
                      onScuttle(shipIndex);
                    }
                  }}
                >
                  Scuttle
                </button>
              )}
            </div>
            {/* Iteration 13: same StatBar as the enemy panel and combat cards. */}
            <StatBar stats={stats} damage={ship.damage} />
            {/* 2026-08-13: the Engineer/rapid-drydocks over-repair bank
                (ship.ts's applyRepairBanking) was previously invisible until
                the fight it silently padded — a player reported confusion
                over "Ablative coating" absorbing damage with no such part
                equipped, which was actually this. Surfaces the bank right
                where the player is last looking before ENGAGE clears it. */}
            {(ship.overRepairBank ?? 0) > 0 && (
              <span
                className="ship-card__bank"
                title={`Over-repair banked ${ship.overRepairBank} temporary HP — absorbs damage first in the next fight only.`}
              >
                +{ship.overRepairBank} banked
              </span>
            )}
            {/* 2026-08-12: the slot shape, power meter, and augment badges
                all moved into the Items fold below (see ShipBlueprint). They
                used to render here unconditionally, which put a full-width
                band of colour on every ship on the prep screen — a screen
                the player is usually just passing through, not fitting on.
                The fold's summary line carries the numbers instead. In the
                shop (no fold — collapsibleParts unset), the same body
                renders open, so nothing is lost there. */}
            {(() => {
              const layout = effectiveSlotLayout(ship.frameId, ship.upgrades, protocols, commanderId, ship.mark);
              const power = equippedPower(ship.equipped);
              // Iteration 58.3: budget is innate + whatever's equipped
              // generates — reading `getFrame(...).power` alone here would
              // silently hide a carried reactor's grant. reactorGen is
              // split out to recover the frame's own flat number
              // (`budget - reactorGen`) for PowerPipRow's `base` prop.
              const budget = powerBudget(ship.frameId, ship.equipped, ship.mark);
              const reactorGen = equippedPowerGen(ship.equipped);
              const emptyAugmentSlots = upgradeCapFor(ship, commanderId) - ship.upgrades.length;
              // 2026-08-12: the power fraction used to render twice when
              // this ship's Items section was foldable — once in the fold
              // summary (visible whether open or closed) and again here
              // via PowerPipRow the moment you opened it. The summary is
              // the one that has to stay (it's the only power readout
              // visible while collapsed), so this block is now skipped
              // whenever a fold wraps it — kept only for the shop's
              // always-open layout (collapsibleParts unset), where there
              // is no summary line to duplicate.
              const powerRow = (
                <div className="blueprint__power">
                  <PowerPipRow used={power} budget={budget} base={budget - reactorGen} />
                </div>
              );
              const body = (
                <>
                  {/* 2026-08-08: always shown now, not just when something's
                      fitted — an open augment slot (dashed, dim) is exactly
                      the info a Warlord player needs to see at a glance, now
                      that the Flagship can hold 3. */}
                  <UpgradeBadgeRow upgrades={ship.upgrades} emptySlots={emptyAugmentSlots} />
                  <ShipBlueprint
                    layout={layout}
                    equipped={ship.equipped}
                    onUnequip={(partId) => onUnequip(shipIndex, partId)}
                    unequipBlockReason={(partId) => unequipBlockReason(ship.frameId, ship.equipped, partId, ship.mark)}
                  />
                  {!collapsibleParts && powerRow}
                </>
              );
              if (!collapsibleParts) return body;
              return (
                // onClick stops propagation because the whole card is a
                // select-ship target.
                <details className="parts-fold" onClick={(e) => e.stopPropagation()}>
                  <summary className="parts-fold__summary">
                    Items
                    <span className="parts-fold__summary-detail">
                      {ship.equipped.length}/{layout.length} slots · {power}/{budget} power
                      {ship.upgrades.length > 0 &&
                        ` · ${ship.upgrades.length} augment${ship.upgrades.length === 1 ? '' : 's'}`}
                    </span>
                  </summary>
                  {body}
                </details>
              );
            })()}
          </div>
        );
      })}

      {/* Folded on the prep screen for the same reason as the ship parts —
          the count in the summary is enough to tell you whether it's worth
          opening before a fight. */}
      {collapsibleParts && inventory.length > 0 ? (
        <details className="parts-fold parts-fold--inventory">
          <summary className="parts-fold__summary">
            Inventory · {inventory.length} spare part{inventory.length === 1 ? '' : 's'}
          </summary>
          {inventoryGrid()}
          {!selectedHasRoom && <p className="hint">Selected ship is full — select another ship or remove a part.</p>}
        </details>
      ) : (
        <>
          <h3 className="panel-subtitle">Inventory</h3>
          {inventory.length === 0 ? <p className="hint">No spare parts.</p> : inventoryGrid()}
          {!selectedHasRoom && inventory.length > 0 && (
            <p className="hint">Selected ship is full — select another ship or remove a part.</p>
          )}
        </>
      )}
    </section>
  );

  function inventoryGrid() {
    return (
        <div className="inventory-grid">
          {inventory.map((partId, i) => {
            // 2026-08-12 (iteration 52.2): per-part reason, not just a
            // blanket "ship is full" — a dead click on a part that can't
            // fit THIS ship's slot mix (e.g. a 2nd weapon on a Bastion) is
            // exactly the failure mode iteration 47.1 already had to fix
            // once for the Lone-flagship slot bug.
            const blockReason = selectedShip
              ? equipBlockReason(
                  selectedShip.frameId,
                  selectedShip.equipped,
                  partId,
                  selectedShip.upgrades,
                  protocols,
                  commanderId,
                  selectedShip.mark,
                )
              : 'No ship selected.';
            return (
            <div key={`${partId}-${i}`} className="inventory-item">
              <PartCard
                part={getPart(partId)}
                onClick={blockReason ? undefined : () => onEquip(selectedShipIndex, partId)}
                disabled={!!blockReason}
                showPower
                title={blockReason ?? undefined}
              />
              {/* A commodity lot has no half-cost salvage value (SELL_PART
                  refuses it outright, see reducer.ts) — equip it onto a
                  ship and SELL_COMMODITY_LOT is the only way to cash it in,
                  so no Sell button here for it. */}
              {onSellPart && partId !== COMMODITY_LOT_PART_ID && (
                <button
                  type="button"
                  className="shop-button"
                  onClick={() => {
                    const price = partSellPrice(partId);
                    if (window.confirm(`Sell ${getPart(partId).name} for ${price} credits?`)) onSellPart(partId);
                  }}
                >
                  Sell ({partSellPrice(partId)} cr)
                </button>
              )}
            </div>
            );
          })}
        </div>
    );
  }
}
