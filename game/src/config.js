// Wordforge configuration: every number the rules of the game hang on, in one place.
//
// Wordforge is a two-minute blacksmith word game. Letter tiles arrive on the rack, the
// player builds a word on the anvil, and forging it (Enter) scores its letter values times
// a length bonus times the heat multiplier. Forging quickly stokes the forge: a hot forge
// pays double or triple and gilds the best tile on the rack.

/** Seconds on the clock for one round. */
export const ROUND_SECONDS = 120;

/** Tiles the rack holds; the anvil can hold at most this many too. */
export const RACK_SIZE = 7;

/** A word needs at least this many letters to be forged. */
export const MIN_WORD = 3;

/** Heat runs 0..100: forging adds it, waiting lets the forge cool. */
export const HEAT_PER_FORGE = 26;
export const HEAT_COOL_PER_SECOND = 3.2;
export const HEAT_QUENCH_COST = 15;

/** At or above this heat the forge pays double; at HEAT_TRIPLE it pays triple. */
export const HEAT_DOUBLE = 35;
export const HEAT_TRIPLE = 70;

/** A hint (the smith points at a word hiding in the rack) costs this many points. */
export const HINT_COST = 15;

/** How many tiles of each letter the bag holds (a generous, vowel-friendly mix). */
export const BAG_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2,
  N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};

/** What each letter is worth on its tile, before length and heat multipliers. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** The heat multiplier for a heat reading: the whole twist of the game in one function. */
export function heatMultiplier(heat) {
  if (heat >= HEAT_TRIPLE) return 3;
  if (heat >= HEAT_DOUBLE) return 2;
  return 1;
}
