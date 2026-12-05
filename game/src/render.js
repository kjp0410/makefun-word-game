// Wordforge rendering: builds the page's structure once, then repaints the moving parts.
// Tiles are real buttons, so the whole game is clickable and keyboard-focusable; the
// renderer is the only module that touches the DOM for display.

import { RACK_SIZE, heatMultiplier } from './config.js';
import { anvilWord, gildedTileId, previewScore } from './forge.js';

export const SCREEN_START = 'start';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function tileButton(tile, zone, index, gildedId, hintedIds) {
  const button = el('button', 'tile');
  button.type = 'button';
  button.dataset.zone = zone;
  button.dataset.index = String(index);
  button.setAttribute('aria-label', `tile ${tile.letter}, worth ${tile.value}`);
  if (tile.id === gildedId) button.classList.add('gilded');
  if (hintedIds !== null && hintedIds.has(tile.id)) button.classList.add('hinted');
  button.append(tile.letter);
  button.append(el('span', 'value', String(tile.value * (tile.id === gildedId ? 2 : 1))));
  return button;
}

function emptySlot() {
  const slot = el('div', 'tile slot');
  slot.setAttribute('aria-hidden', 'true');
  return slot;
}

const HOWTO_HTML = [
  'You are the smith. Letter tiles land on your <b>rack</b>; click them (or type their letters) to lay them on the <b>anvil</b>, spelling a word.',
  'Press <b>FORGE</b> to strike it in: a real word scores its letter values × a length bonus — and the twist is the <b>heat</b>. Every strike stokes the forge. Forge again while it is still hot and the next word pays <b>double</b>, then <b>triple</b>, and at full heat your best tile turns to <b>gold</b> and counts twice.',
  'Dawdle and the forge cools, so speed is points. Stuck? <b>Quench</b> for a fresh rack (it costs heat), or pay 15 for a <b>hint</b>. You have <b>two minutes</b>.',
];

/** Build the whole page structure inside #app and return the handles render() needs. */
export function buildLayout(root) {
  const topbar = el('header', 'topbar');
  const brand = el('div', 'brand');
  const flame = el('span', 'flame', 'W');
  brand.append(flame, 'ORDFORGE', el('span', 'tag', 'the blacksmith word game'));
  const stats = el('div', 'stats');
  const scoreStat = el('div', 'stat', 'Score');
  const scoreValue = el('b', null, '0');
  scoreValue.id = 'score';
  scoreStat.append(scoreValue);
  const timeStat = el('div', 'stat', 'Time');
  const timeValue = el('b', null, '2:00');
  timeValue.id = 'time';
  timeStat.append(timeValue);
  const heatStat = el('div', 'stat heatstat', 'Forge heat');
  const heatbar = el('span', 'heatbar');
  const heatfill = el('span', null);
  heatfill.id = 'heatfill';
  heatfill.style.display = 'block';
  heatbar.append(heatfill);
  const heatMult = el('b', null, '×1');
  heatMult.id = 'heatmult';
  heatStat.append(heatbar, heatMult);
  stats.append(scoreStat, timeStat, heatStat);
  topbar.append(brand, stats);

  const main = el('main');
  const left = el('div');
  const anvilZone = el('section', 'anvil-zone');
  anvilZone.append(el('div', 'zone-label', 'The anvil — the word you are building'));
  const anvil = el('div', 'tiles');
  anvil.id = 'anvil';
  const preview = el('div', 'preview');
  preview.id = 'preview';
  const actions = el('div', 'actions');
  const forgeBtn = el('button', 'action primary', 'FORGE IT');
  forgeBtn.type = 'button';
  forgeBtn.id = 'forge-btn';
  forgeBtn.append(el('span', 'key', '  (Enter)'));
  const quenchBtn = el('button', 'action', 'Quench rack');
  quenchBtn.type = 'button';
  quenchBtn.id = 'quench-btn';
  quenchBtn.append(el('span', 'key', '  (Q)'));
  const hintBtn = el('button', 'action', 'Hint −15');
  hintBtn.type = 'button';
  hintBtn.id = 'hint-btn';
  hintBtn.append(el('span', 'key', '  (H)'));
  actions.append(forgeBtn, quenchBtn, hintBtn);
  const message = el('p', 'message info');
  message.id = 'message';
  anvilZone.append(anvil, preview, actions, message);

  const rackZone = el('section', 'rack-zone');
  rackZone.append(el('div', 'zone-label', 'Your rack — click a tile, or type its letter'));
  const rack = el('div', 'tiles');
  rack.id = 'rack';
  const next = el('div', 'next', 'Next tiles off the belt:');
  next.id = 'next';
  rackZone.append(rack, next);
  left.append(anvilZone, rackZone);

  const side = el('aside', 'side');
  const forgedPanel = el('div', 'panel');
  forgedPanel.append(el('h3', null, 'Forged this round'));
  const forgedList = el('ul', null);
  forgedList.id = 'forged-list';
  forgedPanel.append(forgedList);
  const rulesPanel = el('div', 'panel');
  rulesPanel.append(el('h3', null, 'The smith’s rules'));
  const rules = el('ul');
  for (const line of [
    'Words need 3+ letters and must be ones the smith knows.',
    'Longer words multiply: points = letter values × (length − 2) × heat.',
    'Heat: +26 a strike, cooling always. ×2 at 35 heat, ×3 at 70.',
    'At 70+ heat your best tile is gilded and counts double.',
    'Quench swaps the rack for −15 heat. A hint costs 15 points.',
  ]) rules.append(el('li', null, line));
  rulesPanel.append(rules);
  side.append(forgedPanel, rulesPanel);
  main.append(left, side);

  const startScreen = buildOverlay('start-screen');
  const startCard = el('div', 'card');
  const title = el('h1');
  title.append(el('span', 'flame', 'W'), 'ORDFORGE');
  startCard.append(
    title,
    el('p', 'subtitle', 'the blacksmith word game'),
  );
  for (const paragraph of HOWTO_HTML) {
    const p = el('p', 'howto');
    p.innerHTML = paragraph;
    startCard.append(p);
  }
  const keys = el('p', 'howto keys', 'Controls: mouse clicks, or type letters · Enter forges · Backspace takes a tile back · Q quenches · H hints.');
  const startBtn = el('button', 'action primary', 'Start forging');
  startBtn.type = 'button';
  startBtn.id = 'start-btn';
  startCard.append(keys, startBtn);
  startScreen.append(startCard);

  const endScreen = buildOverlay('end-screen');
  endScreen.classList.add('hidden');
  const endCard = el('div', 'card');
  endCard.append(el('h1', null, 'TIME!'), el('p', 'subtitle', 'the forge cools'));
  const finalScore = el('p', 'final-score', 'Final score');
  const finalScoreValue = el('b', null, '0');
  finalScoreValue.id = 'final-score';
  finalScore.append(finalScoreValue);
  const endTable = el('table');
  endTable.id = 'end-table';
  const againBtn = el('button', 'action primary', 'Forge again');
  againBtn.type = 'button';
  againBtn.id = 'again-btn';
  againBtn.append(el('span', 'key', '  (R)'));
  endCard.append(finalScore, endTable, againBtn);
  endScreen.append(endCard);

  const status = el('p', null);
  status.id = 'status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  root.replaceChildren(topbar, main, startScreen, endScreen, status);
  return {
    score: scoreValue, time: timeValue, heatfill, heatMult,
    anvil, rack, preview, message, forgedList, next,
    forgeBtn, quenchBtn, hintBtn,
    startScreen, endScreen, finalScore: finalScoreValue, endTable, status,
  };
}

function buildOverlay(id) {
  const overlay = el('div', 'overlay');
  overlay.id = id;
  return overlay;
}

/** Format seconds as m:ss for the clock. */
export function formatTime(seconds) {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * Repaint everything that changes when tiles move or a word is forged. `hintedIds` is a
 * Set of tile ids the last hint pointed at, or null. Meters that change every frame
 * (clock, heat bar) are patched separately by updateMeters.
 */
export function render(handles, state, hintedIds = null) {
  const gildedId = gildedTileId(state);
  handles.anvil.replaceChildren(
    ...state.anvil.map((tile, index) => tileButton(tile, 'anvil', index, gildedId, hintedIds)),
    ...Array.from({ length: Math.max(0, 3 - state.anvil.length) }, emptySlot),
  );
  handles.rack.replaceChildren(
    ...state.rack.map((tile, index) => tileButton(tile, 'rack', index, gildedId, hintedIds)),
  );
  const word = anvilWord(state);
  if (word.length === 0) {
    handles.preview.innerHTML = '<span class="dim">Lay tiles on the anvil to build a word.</span>';
  } else {
    const scored = previewScore(state);
    handles.preview.textContent = scored.multiplier > 1
      ? `${word} — ${scored.base} × ${scored.lengthBonus} length × ${scored.multiplier} heat = ${scored.points} points`
      : `${word} — ${scored.base} × ${scored.lengthBonus} length = ${scored.points} points`;
  }
  handles.message.textContent = state.message;
  handles.message.className = `message ${state.messageKind}`;
  handles.status.textContent = state.message;

  const upcoming = state.bag.slice(-3).reverse();
  handles.next.replaceChildren(
    'Next tiles off the belt:',
    ...upcoming.map((tile) => el('span', 'mini', tile.letter)),
  );

  if (state.forged.length === 0) {
    handles.forgedList.replaceChildren(el('li', 'none', 'Nothing yet — the anvil is cold.'));
  } else {
    handles.forgedList.replaceChildren(
      ...[...state.forged].reverse().slice(0, 9).map((entry) => {
        const li = el('li');
        li.append(el('span', null, entry.word), el('span', 'pts', `+${entry.points}`));
        return li;
      }),
    );
  }
  handles.forgeBtn.disabled = state.over;
  handles.quenchBtn.disabled = state.over;
  handles.hintBtn.disabled = state.over || state.score < 15;
  updateMeters(handles, state);
}

/** Patch just the clock, score and heat — called every animation frame. */
export function updateMeters(handles, state) {
  handles.score.textContent = String(state.score);
  handles.time.textContent = formatTime(state.timeLeft);
  handles.time.style.color = state.timeLeft <= 10 && !state.over ? '#ff7a6b' : '';
  handles.heatfill.style.width = `${Math.round(state.heat)}%`;
  handles.heatMult.textContent = `×${heatMultiplier(state.heat)}`;
}

/** Fill and show the end screen for a finished round. */
export function showEnd(handles, state, best) {
  handles.finalScore.textContent = String(state.score);
  const rows = [
    ['Words forged', String(state.forged.length)],
    ['Best word', best === null ? '—' : `${best.word} (+${best.points})`],
    ['Rejected strikes', String(state.misses)],
    ['Hints taken', String(state.hintsUsed)],
    ['Tiles left in the bag', String(state.bag.length)],
  ];
  handles.endTable.replaceChildren(
    ...rows.map(([label, value]) => {
      const tr = el('tr');
      tr.append(el('td', null, label), el('td', null, value));
      return tr;
    }),
  );
  handles.endScreen.classList.remove('hidden');
}

/** Show or hide the two overlays for the given screen. */
export function showScreen(handles, screen) {
  handles.startScreen.classList.toggle('hidden', screen !== SCREEN_START);
  handles.endScreen.classList.toggle('hidden', screen !== SCREEN_END);
}
