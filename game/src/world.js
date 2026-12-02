// The game's rules and state, with no drawing and no browser in it: the well, the falling
// letter, the hand of three letters to choose from, the deck, word scanning, collapse,
// cascades, score and the end of a game.
//
// A game: 56 letters, dealt three at a time as a hand. Each turn you pick one letter from
// the hand and steer it into a column; when it lands, every row and every column is
// scanned for runs of 3+ letters that rearrange into a dictionary word — order does not
// matter, the letters only need to belong to a word. A word clears, the letters above it
// drop, and the scan repeats (a cascade scores double, then triple). The game ends when
// the deck runs out — win at 1200 points — or when a letter lands in the top row and the
// well overflows.

import { DECK_SIZE, FALL_SECONDS_PER_ROW, FAST_FALL_MULTIPLIER, WELL, WIN_TARGET, WORD_POINTS } from './config.js';
import { createDeck } from './deck.js';
import { anagramWord } from './words.js';

export const EVENT_CLEAR = 1;
export const EVENT_OVERFLOW = 2;
export const EVENT_DECK_DONE = 4;

/** How many letters the hand holds: the player picks one of these to drop next. */
export const HAND_SIZE = 3;

/**
 * Scan a grid for runs of 3+ letters that rearrange into dictionary words, across rows
 * and down columns. Returns the words found as { word, cells } where cells lists
 * [row, col] pairs. Order does not matter: a run clears as the word its letters spell
 * when rearranged. A run longer than a word is split greedily from the start: the
 * longest word starting at each position wins, then scanning resumes after it.
 */
export function scanGrid(grid) {
  const found = [];
  function scanRun(letters, atCell) {
    let at = 0;
    while (at + 2 < letters.length) {
      let matched = 0;
      for (let len = Math.min(7, letters.length - at); len >= 3; len -= 1) {
        const word = anagramWord(letters.slice(at, at + len));
        if (word !== null) {
          const cells = [];
          for (let i = 0; i < len; i += 1) cells.push(atCell(at + i));
          found.push({ word, cells });
          matched = len;
          break;
        }
      }
      at += matched === 0 ? 1 : matched;
    }
  }
  // Rows, left to right.
  for (let row = 0; row < WELL.rows; row += 1) {
    let col = 0;
    while (col < WELL.cols) {
      if (grid[row][col] === '') {
        col += 1;
        continue;
      }
      let end = col;
      while (end < WELL.cols && grid[row][end] !== '') end += 1;
      scanRun(grid[row].slice(col, end), (i) => [row, col + i]);
      col = end;
    }
  }
  // Columns, top to bottom.
  for (let col = 0; col < WELL.cols; col += 1) {
    let row = 0;
    while (row < WELL.rows) {
      if (grid[row][col] === '') {
        row += 1;
        continue;
      }
      let end = row;
      while (end < WELL.rows && grid[end][col] !== '') end += 1;
      const letters = [];
      for (let r = row; r < end; r += 1) letters.push(grid[r][col]);
      scanRun(letters, (i) => [row + i, col]);
      row = end;
    }
  }
  return found;
}

export function createWorld(random) {
  const state = {
    grid: [], // rows x cols of '' or a letter; row 0 is the top
    falling: { letter: '', col: 2, row: 0, progress: 0 },
    deck: [],
    deckIndex: 0,
    hand: [],
    selected: 0,
    score: 0,
    words: [], // { word, points, cascade } in the order they cleared
    clears: 0,
    over: false,
    won: false,
    lastClear: null, // { word, cells, points, cascade, at } for the renderer to flash
    elapsed: 0,
  };

  function emptyGrid() {
    const grid = [];
    for (let row = 0; row < WELL.rows; row += 1) grid.push(new Array(WELL.cols).fill(''));
    return grid;
  }

  /** Fill the hand back up to HAND_SIZE from the deck; false when nothing is left. */
  function refillHand() {
    while (state.hand.length < HAND_SIZE && state.deckIndex < state.deck.length) {
      state.hand.push(state.deck[state.deckIndex]);
      state.deckIndex += 1;
    }
    return state.hand.length > 0;
  }

  function dealFalling() {
    if (state.hand.length === 0) return false;
    state.selected = 0;
    state.falling.letter = state.hand[0];
    state.falling.col = Math.floor(WELL.cols / 2);
    state.falling.row = 0;
    state.falling.progress = 0;
    return true;
  }

  function reset() {
    state.grid = emptyGrid();
    state.deck = createDeck(random);
    state.deckIndex = 0;
    state.hand = [];
    state.score = 0;
    state.words = [];
    state.clears = 0;
    state.over = false;
    state.won = false;
    state.lastClear = null;
    state.elapsed = 0;
    refillHand();
    dealFalling();
  }

  /** Pick which letter of the hand falls next. */
  function selectHand(index) {
    if (index >= 0 && index < state.hand.length) {
      state.selected = index;
      state.falling.letter = state.hand[index];
    }
  }

  /** The row the falling letter would rest on in its column, or -1 when the column is full. */
  function landingRow(col) {
    for (let row = WELL.rows - 1; row >= 0; row -= 1) {
      if (state.grid[row][col] === '') return row;
    }
    return -1;
  }

  /** Drop every letter above each cleared cell down, as far as it can go. */
  function collapse(grid, cleared) {
    for (let col = 0; col < WELL.cols; col += 1) {
      let write = WELL.rows - 1;
      for (let row = WELL.rows - 1; row >= 0; row -= 1) {
        if (cleared.has(`${row},${col}`)) continue;
        grid[write][col] = grid[row][col];
        write -= 1;
      }
      for (let row = write; row >= 0; row -= 1) grid[row][col] = '';
    }
  }

  /**
   * Clear every word on the board, collapsing after each wave so new words can form.
   * Returns the events raised (EVENT_CLEAR when at least one word cleared).
   */
  function clearWords() {
    let events = 0;
    let cascade = 0;
    for (;;) {
      const found = scanGrid(state.grid);
      if (found.length === 0) break;
      cascade += 1;
      events |= EVENT_CLEAR;
      const cleared = new Set();
      for (const word of found) {
        const points = WORD_POINTS(word.word.length, cascade);
        state.score += points;
        state.words.push({ word: word.word, points, cascade });
        state.lastClear = { word: word.word, cells: word.cells, points, cascade, at: state.elapsed };
        for (const [row, col] of word.cells) cleared.add(`${row},${col}`);
      }
      state.clears += 1;
      collapse(state.grid, cleared);
    }
    return events;
  }

  /** Land the falling letter where it rests, then clear words and deal the next letter. */
  function land() {
    const { col, letter } = state.falling;
    const row = landingRow(col);
    if (row < 0) {
      state.over = true;
      state.won = false;
      return EVENT_OVERFLOW;
    }
    state.grid[row][col] = letter;
    let events = clearWords();
    if (row === 0) {
      state.over = true;
      state.won = false;
      return events | EVENT_OVERFLOW;
    }
    state.hand.splice(state.selected, 1);
    refillHand();
    if (!dealFalling()) {
      state.over = true;
      state.won = state.score >= WIN_TARGET;
      return events | EVENT_DECK_DONE;
    }
    return events;
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1; `fast` triples the fall speed. With
   * `harmless` set (the title screen's backdrop) the letter keeps falling and landing
   * forever without scoring, ending or dealing — it is only scenery.
   */
  function step(dt, direction, fast, harmless) {
    if (state.over) return 0;
    state.elapsed += dt;
    const falling = state.falling;
    if (direction !== 0) {
      const nextCol = falling.col + direction;
      if (nextCol >= 0 && nextCol < WELL.cols) falling.col = nextCol;
    }
    const speed = (fast ? FAST_FALL_MULTIPLIER : 1) / FALL_SECONDS_PER_ROW;
    falling.progress += dt * speed;
    const target = landingRow(falling.col);
    if (target < 0) {
      if (harmless) {
        falling.col = (falling.col + 1) % WELL.cols;
        falling.progress = 0;
        return 0;
      }
      return land();
    }
    const rowsToFall = target - falling.row;
    if (falling.progress >= rowsToFall + 1) {
      falling.row = target;
      falling.progress = 0;
      if (harmless) {
        // Scenery only: the letter never lands in the grid, it just starts again
        // at the top in a new column with a fresh letter.
        falling.letter = 'WORDROP'[Math.floor(random() * 7)];
        falling.col = Math.floor(random() * WELL.cols);
        falling.row = 0;
        return 0;
      }
      return land();
    }
    falling.row = Math.min(target, Math.floor(falling.progress));
    return 0;
  }

  /** Drop the falling letter onto its column at once. */
  function hardDrop() {
    if (state.over) return 0;
    const target = landingRow(state.falling.col);
    if (target < 0) return land();
    state.falling.row = target;
    state.falling.progress = 0;
    return land();
  }

  /** Move the falling letter to a column (mouse), then drop it there. */
  function dropInColumn(col) {
    if (state.over) return 0;
    state.falling.col = Math.max(0, Math.min(WELL.cols - 1, col));
    return hardDrop();
  }

  reset();
  return {
    state,
    reset,
    step,
    hardDrop,
    dropInColumn,
    selectHand,
    landingRow,
    scanWords: () => scanGrid(state.grid),
    remaining: () => state.deck.length - state.deckIndex + state.hand.length,
    target: WIN_TARGET,
    deckSize: DECK_SIZE,
  };
}
