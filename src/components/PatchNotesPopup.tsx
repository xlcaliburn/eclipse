interface PatchNotesPopupProps {
  patchNumber: number;
  notes: string[];
  onClose: () => void;
}

// 2026-09-09 ("for new patches, if the user has not seen it, do a
// popup... so people can read + also know when the changes are live"):
// fires once per patch, the first time a player boots the app on a
// build newer than the one they last saw — see LandingScreen's
// lastSeenPatch tracking (same fail-soft localStorage-dismissal shape
// as its own install-hint). Only ever shows the LATEST patch's notes —
// never a backlog spanning several missed versions, same as the request
// asked for. A standard modal (not OnboardingPopup's click-through
// `--tutorial` variant): this fires on the landing screen with nothing
// underneath it that needs to stay visible/interactive.
export function PatchNotesPopup({ patchNumber, notes, onClose }: PatchNotesPopupProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel patch-notes-popup" onClick={(e) => e.stopPropagation()}>
        <div className="modal-panel__header">
          <h2>Patch {patchNumber} — now live</h2>
        </div>
        <ul className="patch-notes-popup__list">
          {notes.map((note, i) => (
            <li key={i}>{note}</li>
          ))}
        </ul>
        <button type="button" className="continue-button" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
