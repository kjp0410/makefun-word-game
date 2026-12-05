// The screenshot scenes behind ?shot=start|play|end&seed=N. Each scene plays the real
// rules forward from a fresh, seeded deal — forging real words the rack actually holds —
// so a screenshot is a frame of the game as it is truly played, and the same seed always
// stages the same frame. shots.json names the three scenes the entry ships.

import { createGame, findFormableWord, forgeAnvil, typeLetter } from './forge.js';
import { createRandom } from './random.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START } from './render.js';

/** Lay every letter of `word` from the rack onto the anvil, in order. */
function playWord(state, word) {
  for (const letter of word) typeLetter(state, letter);
}

/** Find the longest word hiding in the hand, lay it on the anvil and forge it. */
function forgeFoundWord(state) {
  const word = findFormableWord(state);
  if (word === null) return false;
  playWord(state, word);
  return forgeAnvil(state).ok;
}

/**
 * Stage the named scene and return { state, screen } for main.js to render: the start
 * screen over a fresh deal, a hot mid-round moment (three words forged, a fourth built
 * on the anvil, the forge at triple heat), or the end of a full round.
 */
export function stageShot(name, seed) {
  const state = createGame(createRandom(seed));
  if (name === 'play') {
    forgeFoundWord(state);
    forgeFoundWord(state);
    forgeFoundWord(state);
    const next = findFormableWord(state);
    if (next !== null) playWord(state, next);
    state.timeLeft = 47;
    return { state, screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    for (let i = 0; i < 9; i += 1) {
      if (!forgeFoundWord(state)) break;
    }
    state.timeLeft = 0;
    state.over = true;
    state.message = 'Time! The forge cools. That is the round.';
    state.messageKind = 'info';
    return { state, screen: SCREEN_END };
  }
  return { state, screen: SCREEN_START };
}
