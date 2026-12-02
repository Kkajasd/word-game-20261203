// The letter deck: 56 tiles dealt in a shuffled order, weighted the way English is
// weighted — plenty of vowels and common consonants, a single Q, X and Z for spice.

import { DECK_SIZE } from './config.js';
import { shuffle } from './random.js';

/** How many of each letter go into the bag (sums to DECK_SIZE). */
const BAG = {
  A: 5, E: 6, I: 4, O: 4, U: 2,
  B: 1, C: 2, D: 2, F: 1, G: 2, H: 2, J: 1, K: 1, L: 2, M: 2,
  N: 2, P: 2, Q: 1, R: 2, S: 3, T: 3, V: 1, W: 1, X: 1, Y: 2, Z: 1,
};

/** Build a fresh shuffled deck of DECK_SIZE letters. */
export function createDeck(random) {
  const tiles = [];
  for (const [letter, count] of Object.entries(BAG)) {
    for (let i = 0; i < count; i += 1) tiles.push(letter);
  }
  if (tiles.length !== DECK_SIZE) throw new Error(`deck bag is ${tiles.length}, want ${DECK_SIZE}`);
  return shuffle(tiles, random);
}
