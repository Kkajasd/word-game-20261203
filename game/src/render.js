// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Letterpress look: cream paper, ink tiles, a red accent. The well sits left; the
// score, target, deck and words found sit right, so every screenshot reads at a glance.

import { FIELD, FONT, FONT_UI, HAND, PALETTE, WELL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** How long, in seconds, a cleared row stays flashed after the word vanishes. */
const FLASH_SECONDS = 0.7;
/** How many of the words found the side panel lists. */
const WORDS_SHOWN = 8;

const PANEL = { x: 600, width: 600, top: 150, line: 32, bottom: 64 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const targetLabel = cachedLabel('Target ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, family) {
    const key = `${size}|${family}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${family}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, family = FONT_UI) {
    context.font = font(size, family);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function tile(letter, x, y, size, falling) {
    context.fillStyle = falling ? PALETTE.falling : PALETTE.tile;
    context.fillRect(x + 2, y + 2, size - 4, size - 4);
    context.strokeStyle = PALETTE.tileEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
    text(letter, x + size / 2, y + size / 2 + size * 0.36, size * 0.56, PALETTE.ink, 'center', FONT);
  }

  function drawWell(state, screen) {
    const { x, y, cell, cols, rows } = WELL;
    context.fillStyle = PALETTE.paper;
    context.fillRect(x - 10, y - 10, cols * cell + 20, rows * cell + 20);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x - 10.5, y - 10.5, cols * cell + 21, rows * cell + 21);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        context.fillStyle = row === 0 ? '#efe6cf' : '#f3ecda';
        context.fillRect(x + col * cell + 2, y + row * cell + 2, cell - 4, cell - 4);
      }
    }
    // Column numbers, so a mouse player can aim.
    for (let col = 0; col < cols; col += 1) {
      text(String(col + 1), x + col * cell + cell / 2, y - 18, 15, PALETTE.muted, 'center');
    }
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const letter = state.grid[row][col];
        if (letter !== '') tile(letter, x + col * cell, y + row * cell, cell, false);
      }
    }
    // The falling letter, at its fractional height.
    if (!state.over && screen !== SCREEN_TITLE) {
      const falling = state.falling;
      const fy = y + Math.min(falling.progress, WELL.rows - 1) * cell;
      tile(falling.letter, x + falling.col * cell, fy, cell, true);
    }
    // Flash the cells a word just cleared from, and name the word above them. Only
    // while playing: on the game-over screen the centre panel would cover the label.
    const clear = state.lastClear;
    if (clear && screen === SCREEN_PLAY && state.elapsed - clear.at < FLASH_SECONDS) {
      const alpha = 1 - (state.elapsed - clear.at) / FLASH_SECONDS;
      context.fillStyle = `rgba(61, 122, 74, ${0.45 * alpha})`;
      for (const [row, col] of clear.cells) {
        context.fillRect(x + col * cell, y + row * cell, cell, cell);
      }
      const first = clear.cells[0];
      // The label sits on the cleared row itself, so a word cleared from the top row
      // never collides with the column numbers above the well.
      text(
        `${clear.word}  +${clear.points}${clear.cascade > 1 ? `  x${clear.cascade}` : ''}`,
        x + (cols * cell) / 2, y + first[0] * cell + cell / 2 + 9, 26, PALETTE.clear, 'center', FONT,
      );
    }
  }

  function drawSide(state, best, target, screen) {
    // On the title screen the centre panel covers the side column; drawing under it
    // would only poke out at its edges.
    if (screen === SCREEN_TITLE) return;
    const x = 580;
    const top = 96;
    text('WORDROP', x, top, 44, PALETTE.ink, 'left', FONT);
    text('Catch the letters. Spell the rows.', x, top + 34, 20, PALETTE.muted, 'left');
    text(scoreLabel(state.score), x, top + 92, 34, PALETTE.accent, 'left', FONT);
    text(targetLabel(target), x + 250, top + 92, 34, PALETTE.ink, 'left', FONT);
    // Target progress bar.
    const barX = x;
    const barY = top + 108;
    const barW = 560;
    context.fillStyle = '#ddd2b8';
    context.fillRect(barX, barY, barW, 14);
    context.fillStyle = PALETTE.clear;
    context.fillRect(barX, barY, Math.min(1, state.score / target) * barW, 14);
    text(bestLabel(best), x, top + 158, 22, PALETTE.muted, 'left');
    const left = state.deck.length - state.deckIndex + state.hand.length;
    text(`Letters left ${left}`, x + 180, top + 158, 22, PALETTE.ink, 'left', FONT);
    // On the game-over screen the centre panel carries the summary; the hand, the
    // words list and the controls stay out of its way.
    if (screen === SCREEN_OVER) return;
    // The hand: three letters to choose from, keys 1-3, the selected one raised.
    text('Choose a letter — press 1, 2 or 3, or click one', x, HAND.y - 30, 20, PALETTE.muted, 'left');
    for (let i = 0; i < state.hand.length; i += 1) {
      const hx = HAND.x + i * (HAND.cell + HAND.gap);
      const hy = HAND.y - (i === state.selected ? 8 : 0);
      tile(state.hand[i], hx, hy, HAND.cell, i === state.selected);
      if (i === state.selected) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 3;
        context.strokeRect(hx + 0.5, hy + 0.5, HAND.cell - 1, HAND.cell - 1);
      }
      text(String(i + 1), hx + HAND.cell / 2, hy + HAND.cell + 20, 16, PALETTE.muted, 'center');
    }
    // Words found, newest first.
    const wordsTop = HAND.y + 108;
    text('Words found', x, wordsTop, 22, PALETTE.ink, 'left', FONT);
    const words = state.words.slice(-WORDS_SHOWN).reverse();
    for (let i = 0; i < words.length; i += 1) {
      const entry = words[i];
      text(`${entry.word}  +${entry.points}${entry.cascade > 1 ? ` x${entry.cascade}` : ''}`, x, wordsTop + 32 + i * 26, 20, PALETTE.muted, 'left', FONT);
    }
    if (state.words.length === 0) {
      text('No words yet — spell one across a row or down a column.', x, wordsTop + 32, 20, PALETTE.muted, 'left');
    }
    text('← → move · ↓ fast fall · Space drop', x, 648, 19, PALETTE.muted, 'left');
    text('Click a column to drop there · P pause · R restart', x, 676, 19, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 0.5, y + 0.5, PANEL.width - 1, height - 1);
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.ink, 'center', FONT);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.accent, 'center', FONT);
  }

  const TITLE_LINES = [
    'Each turn, pick one of three letters — then steer it',
    'into a column of the well.',
    'Any row or column holding 3+ letters that can be',
    'REARRANGED into a real word clears and scores —',
    'order does not matter, the letters only need to',
    'belong to a word. Letters above drop down, so one',
    'clear can set off a cascade: double, then triple.',
    '',
    'The twist: you CHOOSE which letter falls, and words',
    'run both across and down. Plan ahead — a bad drop',
    'can bury a word you were one letter away from.',
    '',
    '56 letters a game. Reach 1200 points to win.',
    "If a letter lands in the top row, the well overflows.",
  ];
  const PAUSED_LINES = ['The letters will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the well, the side panel, then a screen panel when there is one. */
  function draw(state, screen, best, target) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWell(state, screen);
    drawSide(state, best, target, screen);
    if (screen === SCREEN_TITLE) {
      drawPanel('WORDROP', TITLE_LINES, 'Press Space or click to play');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = state.won ? 'You win!' : 'The well overflowed.';
      OVER_LINES[1] = `Score ${state.score}  ·  ${state.words.length} words found`;
      OVER_LINES[2] = state.won ? `${target} points reached — a fine harvest.` : 'So close — one more game?';
      drawPanel(state.won ? 'Harvest!' : 'Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
