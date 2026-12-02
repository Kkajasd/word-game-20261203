// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The letter well: 5 columns, 8 rows. A word is a run of 3 or more letters in one row. */
export const WELL = { cols: 5, rows: 8, cell: 72, x: 110, y: 90 };

/** The hand of three letters to choose from, drawn in the side panel. */
export const HAND = { x: 580, y: 302, cell: 56, gap: 10 };

/** How many letters a game deals; the game ends when the deck runs out or the well overflows. */
export const DECK_SIZE = 56;

/** The score that wins the game when the deck runs out. */
export const WIN_TARGET = 1200;

/** Points for clearing a word: 10 times the square of its length, times the cascade. */
export const WORD_POINTS = (length, cascade) => 10 * length * length * cascade;

/** Seconds for a falling letter to cross one row; holding Down triples the speed. */
export const FALL_SECONDS_PER_ROW = 0.55;
export const FAST_FALL_MULTIPLIER = 3;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordrop.best';

/** Letterpress look: cream paper, dark ink, red accent, green for a cleared word. */
export const PALETTE = {
  backdrop: '#e9e2cf',
  paper: '#f7f2e3',
  ink: '#2b2620',
  muted: '#7a7264',
  accent: '#b3402a',
  tile: '#fffaf0',
  tileEdge: '#c9bfa4',
  falling: '#ffe9b0',
  clear: '#3d7a4a',
  panel: '#f2ecdb',
  panelEdge: '#b8ab8d',
  gold: '#8a6d1d',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
