// Keyboard and pointer input. Left/right are queued as single column moves (a tap moves
// one column; holding a key repeats at a calm rate), while one-shot presses (drop, pause,
// restart, start) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DROP = 4;
export const ACTION_RESTART = 8;

/** Milliseconds between repeated moves while a direction key is held. */
const REPEAT_MS = 130;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const DROP = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const SELECT = new Map([['Digit1', 0], ['Digit2', 1], ['Digit3', 2]]);

export function createInput(target, onColumnClick) {
  let down = false;
  let actions = 0;
  let moves = 0;
  let select = -1;
  let lastRepeat = 0;

  function queueMove(direction, now, repeat) {
    if (repeat && now - lastRepeat < REPEAT_MS) return;
    lastRepeat = now;
    moves += direction;
  }

  window.addEventListener('keydown', (event) => {
    const now = performance.now();
    if (LEFT.has(event.code)) queueMove(-1, now, event.repeat);
    else if (RIGHT.has(event.code)) queueMove(1, now, event.repeat);
    else if (DOWN.has(event.code)) {
      down = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (DROP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DROP;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (SELECT.has(event.code)) {
      if (!event.repeat) select = SELECT.get(event.code);
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    down = false;
  });
  target.addEventListener('pointerdown', (event) => {
    onColumnClick(event);
  });

  return {
    /** True while the fast-fall key is held. */
    fast() {
      return down;
    },
    /** The column moves queued since the last call: -1, 0 or 1 per press. */
    takeMoves() {
      const taken = moves;
      moves = 0;
      return Math.max(-1, Math.min(1, taken));
    },
    /** The hand letter picked since the last call: 0, 1, 2, or -1 for none. */
    takeSelect() {
      const taken = select;
      select = -1;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
