import { useState } from 'react';
import { getEvent, meetsRequirement, reqTextFor } from '../game/events';
import { getPart } from '../game/parts';
import { previewEventOutcome } from '../game/reducer';
import type { PartId, RunState } from '../game/types';
import { PartCard } from './PartCard';
import { ShipPickRow } from './ShipPickRow';

interface EventScreenProps {
  state: RunState;
  onChoose: (choiceIndex: number, shipIndex?: number, partId?: PartId) => void;
  onContinue: () => void;
  onViewMap: () => void;
  onViewFleet: () => void;
}

export function EventScreen({ state, onChoose, onContinue, onViewMap, onViewFleet }: EventScreenProps) {
  const event = state.currentEvent!;
  const def = getEvent(event.eventId);
  const decided = event.outcomeText !== undefined;
  // Index of the option currently expanding an inline ship/card picker, if
  // any — reset whenever the event itself changes (map -> new event node).
  const [pickingIndex, setPickingIndex] = useState<number | null>(null);
  // Iteration 65.3 (Foreknowledge): Spymaster-only, a pure preview of what
  // an option would do, re-derived per candidate — never for other
  // commanders, never for a locked/unresolvable option.
  const isSpymaster = state.commanderId === 'spymaster';

  return (
    <div className="event-screen">
      <div className="map-screen__header">
        <button type="button" className="shop-button" onClick={onViewMap}>
          View map
        </button>
        <button type="button" className="shop-button" onClick={onViewFleet}>
          View fleet
        </button>
      </div>
      <h2>{def.title}</h2>
      <p className="event-screen__flavor">{def.flavor}</p>

      {!decided && (
        <div className="event-screen__choices">
          {def.options.map((option, i) => {
            const locked = option.requirement !== undefined && !meetsRequirement(option.requirement, state);
            if (locked) {
              return (
                <div key={i} className="event-screen__option event-screen__option--locked">
                  <button type="button" className="shop-button" disabled>
                    {option.label}
                  </button>
                  {reqTextFor(option) && <span className="event-screen__reqtext">{reqTextFor(option)}</span>}
                </div>
              );
            }

            if (pickingIndex === i && option.chooseShip) {
              return (
                <div key={i} className="event-screen__option event-screen__picker">
                  <p className="hint">Pick a ship:</p>
                  <ShipPickRow
                    fleet={state.fleet}
                    onPick={(shipIndex) => onChoose(i, shipIndex)}
                    // Foreknowledge (65.3): re-derived per candidate ship —
                    // the outcome can depend on which ship is chosen.
                    noteFor={
                      isSpymaster ? (_ship, shipIndex) => previewEventOutcome(state, i, { shipIndex }) : undefined
                    }
                  />
                  <button type="button" className="shop-button" onClick={() => setPickingIndex(null)}>
                    Back
                  </button>
                </div>
              );
            }

            if (pickingIndex === i && option.choosePart) {
              return (
                <div key={i} className="event-screen__option event-screen__picker">
                  <p className="hint">Pick a part:</p>
                  <div className="ship-picks">
                    {state.inventory.map((partId, partIndex) => {
                      // Foreknowledge (65.3): re-derived per candidate part.
                      const preview = isSpymaster ? previewEventOutcome(state, i, { partId }) : null;
                      return (
                        <div key={`${partId}-${partIndex}`} className="event-screen__part-pick">
                          <PartCard part={getPart(partId)} onClick={() => onChoose(i, undefined, partId)} />
                          {preview && <p className="hint event-screen__foreknowledge">Foreknowledge: {preview}</p>}
                        </div>
                      );
                    })}
                  </div>
                  <button type="button" className="shop-button" onClick={() => setPickingIndex(null)}>
                    Back
                  </button>
                </div>
              );
            }

            // Foreknowledge (65.3): plain options need no selection — the
            // preview is available up front.
            const preview =
              isSpymaster && !option.chooseShip && !option.choosePart ? previewEventOutcome(state, i) : null;
            return (
              <div key={i} className="event-screen__option">
                <button
                  type="button"
                  className="shop-button"
                  onClick={() => (option.chooseShip || option.choosePart ? setPickingIndex(i) : onChoose(i))}
                >
                  {option.label}
                </button>
                {preview && <p className="hint event-screen__foreknowledge">Foreknowledge: {preview}</p>}
              </div>
            );
          })}
        </div>
      )}

      {decided && (
        <>
          <p className="event-screen__outcome">{event.outcomeText}</p>
          <button type="button" className="continue-button" onClick={onContinue}>
            {event.ambushEnemy ? 'Face the ambush' : 'Back to map'}
          </button>
        </>
      )}
    </div>
  );
}
