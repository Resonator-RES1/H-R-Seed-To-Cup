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
  | 'CYCLE_HOTBAR_ROW'
  | 'CYCLE_SEED'
  | 'TOGGLE_MUTE'
  | 'TOGGLE_MAP'
  | 'SELECT_HOTBAR_1'
  | 'SELECT_HOTBAR_2'
  | 'SELECT_HOTBAR_3'
  | 'SELECT_HOTBAR_4'
  | 'SELECT_HOTBAR_5'
  | 'SELECT_HOTBAR_6'
  | 'SELECT_HOTBAR_7'
  | 'SELECT_HOTBAR_8'
  | 'SELECT_HOTBAR_9'
  | 'SELECT_HOTBAR_10'
  | 'ZOOM_IN'
  | 'ZOOM_OUT'
  | 'TOGGLE_DEV_TUNING';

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
  KeyB: 'TOGGLE_BACKPACK',
  Tab: 'CYCLE_HOTBAR_ROW',
  KeyQ: 'CYCLE_SEED',
  KeyM: 'TOGGLE_MAP',
  Digit1: 'SELECT_HOTBAR_1',
  Digit2: 'SELECT_HOTBAR_2',
  Digit3: 'SELECT_HOTBAR_3',
  Digit4: 'SELECT_HOTBAR_4',
  Digit5: 'SELECT_HOTBAR_5',
  Digit6: 'SELECT_HOTBAR_6',
  Digit7: 'SELECT_HOTBAR_7',
  Digit8: 'SELECT_HOTBAR_8',
  Digit9: 'SELECT_HOTBAR_9',
  Digit0: 'SELECT_HOTBAR_10',
  Equal: 'ZOOM_IN',
  NumpadAdd: 'ZOOM_IN',
  Minus: 'ZOOM_OUT',
  NumpadSubtract: 'ZOOM_OUT',
  F9: 'TOGGLE_DEV_TUNING',
};

const HOTBAR_ACTION_INDEX: Readonly<Partial<Record<InputAction, number>>> = {
  SELECT_HOTBAR_1: 0,
  SELECT_HOTBAR_2: 1,
  SELECT_HOTBAR_3: 2,
  SELECT_HOTBAR_4: 3,
  SELECT_HOTBAR_5: 4,
  SELECT_HOTBAR_6: 5,
  SELECT_HOTBAR_7: 6,
  SELECT_HOTBAR_8: 7,
  SELECT_HOTBAR_9: 8,
  SELECT_HOTBAR_10: 9,
};

/** Maps a raw DOM KeyboardEvent.code string to a semantic InputAction (or null if unbound). */
export function mapKeyCodeToAction(code: string, shiftKey = false): InputAction | null {
  if (code === 'KeyM' && shiftKey) return 'TOGGLE_MUTE';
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

/** Returns the zero-based hotbar column index (0..9) for SELECT_HOTBAR_1..10, or null otherwise. */
export function getHotbarIndexForAction(action: InputAction): number | null {
  return HOTBAR_ACTION_INDEX[action] ?? null;
}

/** Backwards-compatible alias for getHotbarIndexForAction. */
export function getToolIndexForAction(action: InputAction): number | null {
  return getHotbarIndexForAction(action);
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
