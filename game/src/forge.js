// Wordforge game logic: the whole game as pure state and moves, with no DOM in sight, so
// it can be unit-tested in Node and staged deterministically for screenshots.
//
// A tile is { id, letter, value }. The rack holds the tiles in hand, the anvil holds the
// word being built, in order. Forging scores the anvil word; quenching swaps the rack.

import {
  BAG_COUNTS, HEAT_COOL_PER_SECOND, HEAT_PER_FORGE, HEAT_QUENCH_COST, HEAT_TRIPLE,
  HINT_COST, LETTER_VALUES, MIN_WORD, RACK_SIZE, ROUND_SECONDS, heatMultiplier,
} from './config.js';
import { shuffled } from './random.js';
import { isWord, WORDS_LONGEST_FIRST } from './words.js';

let nextTileId = 1;

function makeTile(letter) {
  const tile = { id: nextTileId, letter, value: LETTER_VALUES[letter] };
  nextTileId += 1;
  return tile;
}

/** A fresh shuffled bag of letters (as tile objects) for one round. */
export function createBag(random) {
  const letters = [];
  for (const [letter, count] of Object.entries(BAG_COUNTS)) {
    for (let i = 0; i < count; i += 1) letters.push(letter);
  }
  return shuffled(letters, random).map(makeTile);
}

/** A new round: full bag, a dealt rack, the clock full and the forge cold. */
export function createGame(random) {
  const state = {
    random,
    bag: createBag(random),
    rack: [],
    anvil: [],
    score: 0,
    heat: 0,
    timeLeft: ROUND_SECONDS,
    forged: [],
    misses: 0,
    hintsUsed: 0,
    over: false,
    message: 'Build a word on the anvil, then forge it.',
    messageKind: 'info',
  };
  refillRack(state);
  ensurePlayable(state);
  return state;
}

/** Draw tiles from the bag until the rack is full (or the bag runs dry). */
export function refillRack(state) {
  while (state.rack.length < RACK_SIZE && state.bag.length > 0) {
    state.rack.push(state.bag.pop());
  }
}

/** The letters of rack and anvil together, as one string. */
export function handLetters(state) {
  return [...state.rack, ...state.anvil].map((tile) => tile.letter).join('');
}

/** Can `word` be spelled from these letters (a multiset test)? */
export function canSpell(letters, word) {
  const pool = letters.toUpperCase().split('');
  for (const ch of word.toUpperCase()) {
    const at = pool.indexOf(ch);
    if (at === -1) return false;
    pool.splice(at, 1);
  }
  return true;
}

/** The longest listed word hiding in the hand, or null when there is none. */
export function findFormableWord(state) {
  const letters = handLetters(state);
  for (const word of WORDS_LONGEST_FIRST) {
    if (word.length >= MIN_WORD && word.length <= letters.length && canSpell(letters, word)) {
      return word.toUpperCase();
    }
  }
  return null;
}

/**
 * Keep the game flowing: while no listed word can be built from the hand, quietly swap a
 * random rack tile back into the bag for a fresh one. Capped, so a dry bag cannot loop.
 */
export function ensurePlayable(state) {
  let swaps = 0;
  while (!state.over && findFormableWord(state) === null && state.bag.length > 0 && swaps < 24) {
    const at = Math.floor(state.random() * state.rack.length);
    const [returned] = state.rack.splice(at, 1);
    state.bag.unshift(returned);
    refillRack(state);
    swaps += 1;
  }
}

/** Move the rack tile at `index` onto the anvil (the end of the word being built). */
export function moveToAnvil(state, index) {
  if (state.over || index < 0 || index >= state.rack.length) return false;
  const [tile] = state.rack.splice(index, 1);
  state.anvil.push(tile);
  return true;
}

/** Move the anvil tile at `index` back to the rack. */
export function moveToRack(state, index) {
  if (index < 0 || index >= state.anvil.length) return false;
  const [tile] = state.anvil.splice(index, 1);
  state.rack.push(tile);
  return true;
}

/** Type a letter: move the first matching rack tile to the anvil. */
export function typeLetter(state, letter) {
  const index = state.rack.findIndex((tile) => tile.letter === letter.toUpperCase());
  return index === -1 ? false : moveToAnvil(state, index);
}

/** The word currently on the anvil. */
export function anvilWord(state) {
  return state.anvil.map((tile) => tile.letter).join('');
}

/**
 * The tile the forge has gilded: while the heat is triple-hot, the most valuable tile in
 * the hand counts double when it is forged. Returns its id, or null when none is gilded.
 */
export function gildedTileId(state) {
  if (state.heat < HEAT_TRIPLE) return null;
  let best = null;
  for (const tile of [...state.rack, ...state.anvil]) {
    if (best === null || tile.value > best.value) best = tile;
  }
  return best === null ? null : best.id;
}

/** What the anvil word would score right now: { base, lengthBonus, multiplier, points }. */
export function previewScore(state) {
  const gilded = gildedTileId(state);
  const base = state.anvil.reduce(
    (sum, tile) => sum + tile.value * (tile.id === gilded ? 2 : 1),
    0,
  );
  const lengthBonus = Math.max(1, state.anvil.length - 2);
  const multiplier = heatMultiplier(state.heat);
  return { base, lengthBonus, multiplier, points: base * lengthBonus * multiplier };
}

/**
 * Forge the anvil word. On success the tiles are spent, the score and heat rise, and the
 * rack refills; on failure the tiles stay and the message says why. Returns a result the
 * renderer turns into feedback and sound.
 */
export function forgeAnvil(state) {
  const word = anvilWord(state);
  if (word.length < MIN_WORD) {
    state.misses += 1;
    state.message = `Too short — a forged word needs at least ${MIN_WORD} letters.`;
    state.messageKind = 'bad';
    return { ok: false, reason: 'short', word };
  }
  if (!isWord(word)) {
    state.misses += 1;
    state.message = `The forge rejects ${word} — the smith does not know that word.`;
    state.messageKind = 'bad';
    return { ok: false, reason: 'unknown', word };
  }
  const scored = previewScore(state);
  state.score += scored.points;
  state.forged.push({ word, points: scored.points });
  state.anvil = [];
  state.heat = Math.min(100, state.heat + HEAT_PER_FORGE);
  state.message = scored.multiplier > 1
    ? `Forged ${word}! +${scored.points} — the hot forge pays ×${scored.multiplier}.`
    : `Forged ${word}! +${scored.points}.`;
  state.messageKind = 'good';
  refillRack(state);
  ensurePlayable(state);
  return { ok: true, word, ...scored };
}

/** Quench: throw the whole rack back and draw fresh tiles, at the cost of some heat. */
export function quenchRack(state) {
  if (state.over || state.rack.length === 0) return false;
  state.bag = shuffled([...state.bag, ...state.rack], state.random);
  state.rack = [];
  state.heat = Math.max(0, state.heat - HEAT_QUENCH_COST);
  refillRack(state);
  ensurePlayable(state);
  state.message = 'Quenched! A fresh rack of tiles, and the forge cools a little.';
  state.messageKind = 'info';
  return true;
}

/**
 * Ask the smith for a hint: the longest word hiding in the hand, for HINT_COST points.
 * Returns the word (the renderer highlights tiles that spell it), or null when the hand
 * holds none or the player cannot pay.
 */
export function takeHint(state) {
  if (state.over || state.score < HINT_COST) return null;
  const word = findFormableWord(state);
  if (word === null) return null;
  state.score -= HINT_COST;
  state.hintsUsed += 1;
  state.message = `The smith squints at your tiles: “${word} is in there.” (−${HINT_COST})`;
  state.messageKind = 'info';
  return word;
}

/** Advance the round by dt seconds: the forge cools and the clock runs down. */
export function tick(state, dt) {
  if (state.over) return;
  state.heat = Math.max(0, state.heat - HEAT_COOL_PER_SECOND * dt);
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft <= 0) {
    state.over = true;
    state.message = 'Time! The forge cools. That is the round.';
    state.messageKind = 'info';
  }
}

/** The best word of the round so far, for the end screen. */
export function bestWord(state) {
  let best = null;
  for (const entry of state.forged) {
    if (best === null || entry.points > best.points) best = entry;
  }
  return best;
}
