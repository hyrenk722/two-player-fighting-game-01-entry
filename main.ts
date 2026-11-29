// Ember Clash — the entry program (Node 22, standard library only).
//
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// /output is a mount point in the grader: this program never removes it, it
// only creates directories inside it and copies files into it.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isPlainFile(path: string): boolean {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

function countGameEntries(dir: string): number {
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    count += 1;
    if (entry.isDirectory()) count += countGameEntries(join(dir, entry.name));
  }
  return count;
}

// Refuse early, with a plain message, when the entry breaks a cap the
// scorer would refuse anyway. buildDossier still makes the final call.
function validate(): string | null {
  const gameDir = join(here, 'game');
  if (!isPlainFile(join(gameDir, 'index.html'))) return 'game/index.html is missing';
  if (countGameEntries(gameDir) > CAPS.game_max_files) return 'game/ holds too many files';
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) return 'screenshots/ is missing';
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) return `screenshots/ holds ${shots.length} images (needs 3 or 4)`;
  for (const name of shots) {
    if (!isPlainFile(join(shotsDir, name))) return `screenshots/${name} is not a plain file`;
  }
  return null;
}

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

const problem = validate();
if (problem) {
  console.error(`main.ts: entry refused: ${problem}`);
  process.exitCode = 1;
} else {
  copyEntry();
  writeDossier();
}
