# Wordrop — catch the letters, spell the rows

A small, complete, original word game: letters rain into a five-column well, and you build words out of them as they fall. An entry for [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Kkajasd/word-game-20261203/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Kkajasd/word-game-20261203/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

## Run

Serve `game/` with any static server and open `game/index.html` in desktop Chrome — no install, no network, keyboard and mouse. For local play: `node serve.ts`, then open http://localhost:8080.

`main.ts` (Node 22, standard library only) hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`. Outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`.

## The game

56 letters, dealt three at a time as a hand. Each turn you pick one letter from the hand and steer it into a column of the well; the letter falls and lands on the stack below.

**The wordplay twist — two of them:**

1. **You choose which letter falls.** Most falling-block games hand you whatever comes next; here you always pick from three letters, so every drop is a small decision: which letter fits the words you are building?
2. **Order does not matter.** Any row or column holding 3 or more letters that can be *rearranged* into a real English word clears and scores — the letters only need to belong to a word, in any order. A run of `C A T` clears as CAT, and so does `T C A`. Words run both across rows and down columns, so you are always building in two directions at once.

A cleared word drops the letters above it, and the scan repeats — one clear can set off a cascade worth double, then triple points. A 3-letter word scores 90, a 4-letter word 160, a 5-letter word 250, times the cascade.

**Win and lose:** the game ends when the deck runs out — reach 1,200 points to win — or when a letter lands in the top row and the well overflows. A perfect-play autopilot (used only for the screenshots) averages about 1,640 points; random play averages about 900, so the target sits where a thoughtful player wins about half the time.

## Controls

- `←` `→` or `A` `D` — move the falling letter between columns
- `1` `2` `3` — pick a letter from the hand (or click one)
- `↓` or `S` — fall faster
- `Space` — drop the letter at once
- Click a column — drop the falling letter there
- `P` — pause, `R` — restart, `Enter` — start

## Files

- `game/index.html` — the page; `game/src/main.js` boots the loop
- `game/src/world.js` — the rules: the well, the hand, word scanning, collapse, scoring
- `game/src/words.js` — the dictionary (2,597 words, 3–7 letters) and the anagram index
- `game/src/deck.js` — the 56-letter deck, weighted like English
- `game/src/render.js` — canvas drawing: the well, the hand, the side panel, the screens
- `game/src/input.js` — keyboard and pointer input
- `game/src/shots.js` — the screenshot scenes and the autopilot that stages them
- `game/src/config.js` — tuning numbers and colours; `game/src/random.js` — seeded random
- `screenshots/` — 1-start (how to play), 2-play (a round in progress), 3-end (game over)
- `shots.json` — the three screenshot scenes; `serve.ts` — a tiny static server for local play
- `vendor/makefun-game.ts` — the dossier house's library, unchanged from the kit

## License

MIT — see `LICENSE`.
