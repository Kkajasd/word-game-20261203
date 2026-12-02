// WORDROP hand-in: copies game/ and screenshots/ to the output directory
// and writes the dossier the gate scorer re-derives with buildDossier.
// Node 22, standard library only. Run from the repo root:
//
//   node main.ts
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repo root is the directory holding this file; every input path is
// resolved against it so the program works from any working directory.
const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));

const rawOutput = process.env.MAKEFUN_OUTPUT_DIR;
const outputDir = rawOutput !== undefined && rawOutput.trim() !== ''
  ? resolve(rawOutput)
  : '/output';

// Never hand the entry in on top of the repository itself: copying game/
// into the repo root would corrupt the source the dossier is built from.
if (outputDir === repoRoot) {
  console.error('main.ts: MAKEFUN_OUTPUT_DIR must not be the repository root');
  process.exit(1);
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function requireDirectory(path: string, label: string): void {
  let stats;
  try {
    stats = statSync(path);
  } catch {
    fail(`${label} is missing: ${path}`);
  }
  if (!stats!.isDirectory()) {
    fail(`${label} is not a directory: ${path}`);
  }
}

function copyTree(source: string, target: string, label: string): void {
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true, dereference: false });
  console.log(`main.ts: copied ${label}/ -> ${target}`);
}

requireDirectory(gameDir, 'game/');
requireDirectory(shotsDir, 'screenshots/');

mkdirSync(outputDir, { recursive: true });

copyTree(gameDir, join(outputDir, 'game'), 'game');
copyTree(shotsDir, join(outputDir, 'screenshots'), 'screenshots');

// buildDossier reads game/ and screenshots/ out of the output directory
// itself, so the dossier it writes is exactly the one the gate scorer
// re-derives from the handed-in files.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

const dossierPath = join(outputDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
console.log(`main.ts: wrote dossier.json (${dossier.length} bytes) -> ${dossierPath}`);
console.log(`main.ts: done, output in ${outputDir}`);
