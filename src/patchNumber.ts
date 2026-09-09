// 2026-08-13: the player-facing patch number shown in the corner
// (BuildTag).
// 2026-09-09 (user direction, superseding this file's original rule):
// bumped by 1 on every push to prod, not once per patch-notes batch —
// the number needs to move in lockstep with what's actually live so a
// bug report can always be pinned to a build. The commit hash in
// BuildTag's hover tooltip still covers "which exact build" at
// sub-patch precision.
export const PATCH_NUMBER = 3;
