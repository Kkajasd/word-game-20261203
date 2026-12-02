// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, steered by a simple autopilot, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
//
// The play autopilot tries every column for the falling letter, places it on a copy of the
// grid, and takes the column that spells a word; failing that, the column with the lowest
// stack, so words keep forming and the well stays tidy. The end autopilot drops letters
// at random, so the well overflows the way a hurried player overflows it.

import { STEP, WELL } from './config.js';
import { scanGrid } from './world.js';
import { ONE_AWAY } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_LETTERS = 26;
const END_LETTERS = 200;

/** Height of the stack in a column: how many letters are already piled there. */
function stackHeight(grid, col) {
  let height = 0;
  for (let row = WELL.rows - 1; row >= 0; row -= 1) {
    if (grid[row][col] === '') break;
    height += 1;
  }
  return height;
}

/**
 * Score a candidate placement: words spelled first, then rows that are on their way to a
 * word (their letter runs start dictionary words), then a low stack, then the centre.
 */
function placementScore(grid, col, letter) {
  let landing = -1;
  for (let r = WELL.rows - 1; r >= 0; r -= 1) {
    if (grid[r][col] === '') {
      landing = r;
      break;
    }
  }
  if (landing < 0) return -10000;
  const copy = grid.map((r) => r.slice());
  copy[landing][col] = letter;
  const words = scanGrid(copy);
  const wordScore = words.reduce((sum, w) => sum + w.word.length * w.word.length, 0);
  // Potential: the contiguous run holding the new letter, in its row and in its column —
  // only when the whole run, exactly as it stands, is one letter away from a word. A
  // long run is not nearer a word than a short one, so sub-runs do not count: counting
  // them would reward piling letters into one tall tower. Gaps break a run.
  let potential = 0;
  const runLetters = (cells, at) => {
    let start = at;
    while (start > 0 && cells[start - 1] !== '') start -= 1;
    let end = at;
    while (end < cells.length - 1 && cells[end + 1] !== '') end += 1;
    return cells.slice(start, end + 1);
  };
  for (const run of [runLetters(copy[landing], col), runLetters(copy.map((r) => r[col]), landing)]) {
    if (run.length >= 2 && run.length <= 4) {
      const target = ONE_AWAY.get([...run].sort().join(''));
      if (target !== undefined) potential += target * 6;
    }
  }
  const height = stackHeight(copy, col);
  const centre = Math.abs(col - (WELL.cols - 1) / 2);
  return wordScore * 100 + potential * 6 - height * 3 - centre;
}

/** The best column for the falling letter, by placementScore. */
export function bestColumn(world, random) {
  const { grid, falling } = world.state;
  let best = 0;
  let bestScore = -Infinity;
  for (let col = 0; col < WELL.cols; col += 1) {
    const score = placementScore(grid, col, falling.letter);
    if (score > bestScore || (score === bestScore && random() < 0.5)) {
      bestScore = score;
      best = col;
    }
  }
  return best;
}

/**
 * The best move: which hand letter to drop, and in which column. Tries every letter in
 * the hand in every column and takes the highest placement score.
 */
export function bestMove(world, random) {
  const { grid, hand } = world.state;
  let best = { index: 0, col: 0 };
  let bestScore = -Infinity;
  for (let index = 0; index < hand.length; index += 1) {
    for (let col = 0; col < WELL.cols; col += 1) {
      const score = placementScore(grid, col, hand[index]);
      if (score > bestScore || (score === bestScore && random() < 0.5)) {
        bestScore = score;
        best = { index, col };
      }
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const letters = name === 'end' ? END_LETTERS : PLAY_LETTERS;
  for (let index = 0; index < letters; index += 1) {
    if (world.state.over) break;
    if (name === 'end') {
      world.selectHand(Math.floor(random() * world.state.hand.length));
      world.dropInColumn(Math.floor(random() * WELL.cols));
    } else {
      const move = bestMove(world, random);
      world.selectHand(move.index);
      world.dropInColumn(move.col);
    }
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
