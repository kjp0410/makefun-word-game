// Wordforge input: mouse and keyboard, translated into game moves. Clicking a rack tile
// lays it on the anvil; clicking an anvil tile takes it back. The keyboard does the same
// by letter, so a fast player never touches the mouse: type to build, Enter to forge,
// Backspace to take a tile back, Q to quench, H for a hint, R to play again at the end.

import { SCREEN_END, SCREEN_PLAY, SCREEN_START } from './render.js';

/**
 * Wire every input on the page to `controller`, which owns the game state and decides
 * what each move does (and which sound it makes). `screen()` reports the current screen
 * so keys go to the right place (Enter starts the round on the start screen, forges
 * during play, and does nothing at the end, where R restarts).
 */
export function bindInput(controller, screen) {
  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-zone]');
    if (target !== null) {
      controller.tileClicked(target.dataset.zone, Number(target.dataset.index));
      return;
    }
    if (event.target.closest('#forge-btn') !== null) controller.forge();
    else if (event.target.closest('#quench-btn') !== null) controller.quench();
    else if (event.target.closest('#hint-btn') !== null) controller.hint();
    else if (event.target.closest('#start-btn') !== null) controller.start();
    else if (event.target.closest('#again-btn') !== null) controller.start();
  });

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const here = screen();
    if (here === SCREEN_START) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        controller.start();
      }
      return;
    }
    if (here === SCREEN_END) {
      if (event.key.toLowerCase() === 'r' || event.key === 'Enter') controller.start();
      return;
    }
    if (here !== SCREEN_PLAY) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      controller.typeLetter(event.key.toUpperCase());
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      controller.takeBack();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      controller.forge();
    } else if (event.key.toLowerCase() === 'q') {
      controller.quench();
    } else if (event.key.toLowerCase() === 'h') {
      controller.hint();
    }
  });
}
