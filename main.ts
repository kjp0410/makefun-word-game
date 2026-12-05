// Wordforge — the hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a browser and play).
// This program hands it in the make.fun way: it copies game/ and screenshots/ from beside
// this file into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally)
// and writes dossier.json there with buildDossier from the vendored house library, so the
// dossier the judge reads is built from exactly the files submitted.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It is deterministic: the same repository always produces the same dossier bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty, as the competition's rules state them: the dossier text
// is capped, screenshots are few and small, and game/ stays well inside the output budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this message matters locally:
  // it names the first refusal (a cap or a broken rule) to fix before submitting again.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
