// The victory screen's "support the developer" box, per direct request
// ("Add this on the victory screen, this will be active until game will be
// posted on Steam"). The author's own HTML and CSS, used as given, laid over
// the canvas as real links (a click or tap opens them in a new tab).
// TO REMOVE once the game is on Steam: set SUPPORT_BOX to false (or delete
// this file and its one call in menu.js's showVictory).
import { SCREEN_W, SCREEN_H } from './core.js';

export const SUPPORT_BOX = true;

const HTML = `
<div class="victory-support" role="region" aria-label="Support the developer">
  <p class="victory-support__title">Loop Broken.</p>
  <p class="victory-support__copy">
    You cleared Delta. Grab the OST + lore PDF ($3–$5) or claim a spot in the Hall of Fame.
  </p>
  <div class="victory-support__actions">
    <a class="victory-support__btn victory-support__btn--primary"
       href="https://oxygengames.itch.io/a-game-before-time" target="_blank" rel="noopener noreferrer">
      Support the Dev
    </a>
    <a class="victory-support__btn"
       href="https://ko-fi.com/oxygenum9000" target="_blank" rel="noopener noreferrer">
      Ko-fi Hall of Fame
    </a>
  </div>
</div>`;

const CSS = `
  .victory-support {
    margin-top: 1.25rem;
    padding: 1rem 1.25rem;
    border: 2px solid currentColor;
    border-radius: 6px;
    text-align: center;
  }
  .victory-support__title {
    margin: 0 0 0.25rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .victory-support__copy {
    margin: 0 0 0.85rem;
    font-size: 0.92rem;
    opacity: 0.85;
  }
  .victory-support__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.6rem;
  }
  .victory-support__btn {
    display: inline-block;
    padding: 0.55rem 1rem;
    border: 2px solid currentColor;
    border-radius: 4px;
    color: inherit;
    text-decoration: none;
    font-weight: 600;
  }
  .victory-support__btn--primary {
    background: currentColor;
    color: #0b0b0e;
  }
  /* "background: currentColor" reads the button's own (dark) text colour, so
     the primary button came out black on black; fill it with the box's colour */
  .victory-support .victory-support__btn--primary { background: #fff; border-color: #fff; }`;

// The box sits in the canvas's own 900x700 design space (a layer scaled to
// whatever size #stage-wrap is drawn at), under the victory screen's menu,
// so it lines up with the canvas text at any window size or phone turn.
const TOP = 524;     // design px: just under SHOW PASSWORD
const WIDTH = 720;

// Shows the box; returns a function that removes it.
export function showSupportBox() {
  const wrap = document.getElementById('stage-wrap');
  if (!SUPPORT_BOX || !wrap) return () => {};
  if (!document.getElementById('victory-support-css')) {
    const st = document.createElement('style');
    st.id = 'victory-support-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const layer = document.createElement('div');
  layer.style.cssText = `position:absolute;left:0;top:0;width:${SCREEN_W}px;height:${SCREEN_H}px;`
    + 'transform-origin:0 0;pointer-events:none;z-index:6;';
  layer.innerHTML = HTML;
  const box = layer.firstElementChild;
  box.style.cssText = `position:absolute;left:50%;top:${TOP}px;width:${WIDTH}px;margin-top:0;`
    + 'transform:translateX(-50%);box-sizing:border-box;pointer-events:auto;'
    + 'color:#fff;background:#000;font-family:Tektur,monospace;';
  wrap.appendChild(layer);
  const fit = () => { layer.style.transform = `scale(${wrap.clientWidth / SCREEN_W})`; };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(wrap);
  return () => { ro.disconnect(); layer.remove(); };
}
