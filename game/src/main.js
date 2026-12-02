// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the deck and the falling letters. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, HAND, STEP, WELL } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CLEAR, EVENT_DECK_DONE, EVENT_OVERFLOW } from './world.js';
import { ACTION_CONFIRM, ACTION_DROP, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed + 7919));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.target);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // A click inside the well drops the falling letter in that column; a click on a hand
  // letter picks it; a click anywhere else on the title or game-over screen starts the game.
  function logicalPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) * canvas.width) / rect.width;
    const y = ((clientY - rect.top) * canvas.height) / rect.height;
    return [(x - renderer.view.x) / renderer.view.scale, (y - renderer.view.y) / renderer.view.scale];
  }

  function columnAt(clientX, clientY) {
    const [logicalX, logicalY] = logicalPoint(clientX, clientY);
    if (logicalY < WELL.y - 20 || logicalY > WELL.y + WELL.rows * WELL.cell) return -1;
    const col = Math.floor((logicalX - WELL.x) / WELL.cell);
    return col >= 0 && col < WELL.cols ? col : -1;
  }

  function handAt(clientX, clientY) {
    const [logicalX, logicalY] = logicalPoint(clientX, clientY);
    if (logicalY < HAND.y - 8 || logicalY > HAND.y + HAND.cell) return -1;
    const index = Math.floor((logicalX - HAND.x) / (HAND.cell + HAND.gap));
    if (index < 0 || index >= world.state.hand.length) return -1;
    const within = logicalX - (HAND.x + index * (HAND.cell + HAND.gap));
    return within < HAND.cell ? index : -1;
  }

  const input = createInput(canvas, (event) => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const picked = handAt(event.clientX, event.clientY);
    if (picked >= 0) {
      world.selectHand(picked);
      return;
    }
    const col = columnAt(event.clientX, event.clientY);
    if (col >= 0) {
      const events = world.dropInColumn(col);
      afterStep(events);
    }
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and clears.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Spell words across the rows to clear them.');
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won
      ? `You win! Score ${world.state.score}. Best ${best}.`
      : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  /** React to what a step or a drop returned: a clear, an overflow, a finished deck. */
  function afterStep(events) {
    if (events & EVENT_CLEAR) {
      const last = world.state.lastClear;
      if (last) announce(`${last.word} cleared, ${last.points} points.`);
    }
    if (events & EVENT_OVERFLOW) endGame(false);
    else if (events & EVENT_DECK_DONE) endGame(world.state.won);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    if (actions & (ACTION_CONFIRM | ACTION_DROP) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_DROP && screen === SCREEN_PLAY) {
      afterStep(world.hardDrop());
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, false, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const picked = input.takeSelect();
    if (picked >= 0) world.selectHand(picked);
    const moves = input.takeMoves();
    const events = world.step(STEP, moves, input.fast(), false);
    afterStep(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.target);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordrop. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
