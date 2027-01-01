/**
 * Input Abstraction Layer.
 * Maps raw keyboard codes into semantic gameplay InputAction identifiers
 * so simulation, stage controllers, and UI modals never scatter raw key-code checks.
 */

export type InputAction =
  | 'MOVE_UP'
  | 'MOVE_DOWN'
  | 'MOVE_LEFT'
  | 'MOVE_RIGHT'
  | 'INTERACT'
  | 'CONFIRM'
  | 'CANCEL'
  | 'TOGGLE_PAUSE'
  | 'TOGGLE_BACKPACK'
  | 'CYCLE_SEED'
  | 'TOGGLE_MUTE'
  | 'SELECT_TOOL_1'
  | 'SELECT_TOOL_2'
  | 'SELECT_TOOL_3'
  | 'SELECT_TOOL_4'
  | 'SELECT_TOOL_5'
  | 'SELECT_TOOL_6'
  | 'ZOOM_IN'
  | 'ZOOM_OUT';

const KEY_CODE_TO_ACTION: Readonly<Record<string, InputAction>> = {
  KeyW: 'MOVE_UP',
  ArrowUp: 'MOVE_UP',
  KeyS: 'MOVE_DOWN',
  ArrowDown: 'MOVE_DOWN',
  KeyA: 'MOVE_LEFT',
  ArrowLeft: 'MOVE_LEFT',
  KeyD: 'MOVE_RIGHT',
  ArrowRight: 'MOVE_RIGHT',
  KeyE: 'INTERACT',
  Space: 'INTERACT',
  Enter: 'CONFIRM',
  Escape: 'CANCEL',
  KeyP: 'TOGGLE_PAUSE',
  KeyI: 'TOGGLE_BACKPACK',
  Tab: 'TOGGLE_BACKPACK',
  KeyQ: 'CYCLE_SEED',
  KeyM: 'TOGGLE_MUTE',
  Digit1: 'SELECT_TOOL_1',
  Digit2: 'SELECT_TOOL_2',
  Digit3: 'SELECT_TOOL_3',
  Digit4: 'SELECT_TOOL_4',
  Digit5: 'SELECT_TOOL_5',
  Digit6: 'SELECT_TOOL_6',
  Equal: 'ZOOM_IN',
  NumpadAdd: 'ZOOM_IN',
  Minus: 'ZOOM_OUT',
  NumpadSubtract: 'ZOOM_OUT',
};

const TOOL_ACTION_INDEX: Readonly<Partial<Record<InputAction, number>>> = {
  SELECT_TOOL_1: 0,
  SELECT_TOOL_2: 1,
  SELECT_TOOL_3: 2,
  SELECT_TOOL_4: 3,
  SELECT_TOOL_5: 4,
  SELECT_TOOL_6: 5,
};

/** Maps a raw DOM KeyboardEvent.code string to a semantic InputAction (or null if unbound). */
export function mapKeyCodeToAction(code: string): InputAction | null {
  return KEY_CODE_TO_ACTION[code] ?? null;
}

/** Returns true if the semantic action represents continuous directional movement. */
export function isMoveAction(action: InputAction): boolean {
  return (
    action === 'MOVE_UP' ||
    action === 'MOVE_DOWN' ||
    action === 'MOVE_LEFT' ||
    action === 'MOVE_RIGHT'
  );
}

/** Returns the zero-based tool belt index for SELECT_TOOL_1..6, or null for non-tool actions. */
export function getToolIndexForAction(action: InputAction): number | null {
  return TOOL_ACTION_INDEX[action] ?? null;
}

/** Computes an unnormalized movement vector from a set of held semantic actions. */
export function getMoveVectorFromActions(heldActions: ReadonlySet<InputAction>): {
  vx: number;
  vy: number;
} {
  let vx = 0;
  let vy = 0;
  if (heldActions.has('MOVE_LEFT')) vx -= 1;
  if (heldActions.has('MOVE_RIGHT')) vx += 1;
  if (heldActions.has('MOVE_UP')) vy -= 1;
  if (heldActions.has('MOVE_DOWN')) vy += 1;
  return { vx, vy };
}
