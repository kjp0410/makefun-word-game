// Wordforge, wired up: build the page, own the game state, answer the input, and run the
// round loop (cool the forge, run the clock, call time). With ?shot=start|play|end in the
// address it instead stages one fixed scene from shots.js and holds it still — that is
// how the entry's screenshots are taken, and how the game can be checked frame by frame.

import {
  bestWord, createGame, forgeAnvil, moveToAnvil, moveToRack, quenchRack, takeHint,
  tick, typeLetter as typeLetterMove,
} from './forge.js';
import { bindInput } from './input.js';
import { createRandom } from './random.js';
import {
  SCREEN_END, SCREEN_PLAY, SCREEN_START, buildLayout, render, showEnd, showScreen,
  updateMeters,
} from './render.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './sound.js';

const params = new URLSearchParams(location.search);
const handles = buildLayout(document.getElementById('app'));

let state = null;
let screen = SCREEN_START;
let hintedIds = null;
let lastBeepSecond = null;

function setScreen(next) {
  screen = next;
  showScreen(handles, next);
}

function freshDeal() {
  return createGame(createRandom((Date.now() % 2147483647) || 1));
}

/** The ids of the tiles that spell `word` from the current hand, for hint highlighting. */
function tileIdsFor(word) {
  const pool = [...state.rack, ...state.anvil];
  const ids = new Set();
  for (const letter of word) {
    const tile = pool.find((candidate) => candidate.letter === letter && !ids.has(candidate.id));
    if (tile !== undefined) ids.add(tile.id);
  }
  return ids;
}

const controller = {
  tileClicked(zone, index) {
    unlockAudio();
    if (screen !== SCREEN_PLAY) return;
    const moved = zone === 'rack' ? moveToAnvil(state, index) : moveToRack(state, index);
    if (moved) {
      hintedIds = null;
      sfx.place();
      render(handles, state, hintedIds);
    }
  },
  typeLetter(letter) {
    if (screen !== SCREEN_PLAY) return;
    if (typeLetterMove(state, letter)) {
      hintedIds = null;
      sfx.place();
      render(handles, state, hintedIds);
    }
  },
  takeBack() {
    if (screen !== SCREEN_PLAY) return;
    if (moveToRack(state, state.anvil.length - 1)) {
      sfx.unplace();
      render(handles, state, hintedIds);
    }
  },
  forge() {
    if (screen !== SCREEN_PLAY) return;
    hintedIds = null;
    const result = forgeAnvil(state);
    if (result.ok) sfx.forge(result.multiplier);
    else sfx.reject();
    render(handles, state, hintedIds);
  },
  quench() {
    if (screen !== SCREEN_PLAY) return;
    if (quenchRack(state)) {
      hintedIds = null;
      sfx.quench();
      render(handles, state, hintedIds);
    }
  },
  hint() {
    if (screen !== SCREEN_PLAY) return;
    const word = takeHint(state);
    if (word !== null) {
      hintedIds = tileIdsFor(word);
      sfx.hint();
    }
    render(handles, state, hintedIds);
  },
  start() {
    unlockAudio();
    state = freshDeal();
    hintedIds = null;
    lastBeepSecond = null;
    render(handles, state);
    setScreen(SCREEN_PLAY);
  },
};

const shot = params.get('shot');
if (shot !== null) {
  const staged = stageShot(shot, Number(params.get('seed') ?? 1) || 1);
  state = staged.state;
  render(handles, state);
  setScreen(staged.screen);
  if (staged.screen === SCREEN_END) showEnd(handles, state, bestWord(state));
} else {
  state = freshDeal();
  render(handles, state);
  setScreen(SCREEN_START);
}
bindInput(controller, () => screen);

// The round loop: while a round is live, cool the forge and run the clock down; beep the
// final seconds; when time runs out, strike the last clang and show the end screen.
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (screen === SCREEN_PLAY && state !== null && !state.over) {
    tick(state, dt);
    updateMeters(handles, state);
    const second = Math.ceil(state.timeLeft);
    if (second !== lastBeepSecond) {
      lastBeepSecond = second;
      if (second <= 5 && second > 0) sfx.tick();
    }
    if (state.over) {
      sfx.over();
      render(handles, state);
      showEnd(handles, state, bestWord(state));
      setScreen(SCREEN_END);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
