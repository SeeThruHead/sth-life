# house/shared-logic

Logic the client and server share lives once, in a pure domain module. The rule reports any 40-token window repeated between files under the same `src/`.

## Why

Logic copied between client and server drifts, so the two sides end up disagreeing about the same rule (a limit, a streak, a validation).

## Fix

Move the repeated lines into a pure domain module (types and pure functions only) and import it from both sides.
