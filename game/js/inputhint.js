// Wrong-input hints (desktop only): the game is played on the keyboard, but
// streamers clicked the menus with the mouse or reached for a controller and
// sat there wondering why nothing happened. Nothing in the game reads the
// mouse or a gamepad, so either one is a sure sign the player is lost: a
// short note over the game says what to use instead. Phones have their own
// touch controls and never see it.
//
// First-time players only (per the author: "long term it may be annoying"):
// once a level has started on this device the player has clearly found the
// keyboard, so main.js calls markKeyboardLearned() and the note never shows
// again (localStorage, outside progress, so the fresh-tab wipe keeps it).
//
// DOM, not Pixi, so it shows over every screen (title, menus, levels,
// cutscenes) without touching any of them; it lives in #stage-wrap so it
// scales and turns with the game, like the touch controls.

import { getShowTips } from './settings.js';

const SHOW = 3.5;        // seconds on screen
const COOLDOWN = 8;      // seconds before the same hint can show again
const PAD_POLL = 400;    // ms between controller button checks

const MOUSE_TEXT = ['KEYBOARD ONLY - NO MOUSE', 'ARROWS MOVE  ·  Z / SPACE SELECTS'];
const PAD_TEXT = ['NO CONTROLLER SUPPORT', 'PLAY WITH THE KEYBOARD'];

const LEARNED_KEY = 'agbt_kb_learned';

let box = null, hideTimer = 0;

function learned() {
  try { return localStorage.getItem(LEARNED_KEY) === '1'; } catch (e) { return false; }
}

export function markKeyboardLearned() {
  try { localStorage.setItem(LEARNED_KEY, '1'); } catch (e) {}
}
const lastShown = { mouse: -1e9, pad: -1e9 };

function show(kind) {
  if (learned()) return;
  showLines(kind, kind === 'mouse' ? MOUSE_TEXT : PAD_TEXT, COOLDOWN);
}

// Shows `lines` unless this kind showed less than `gap` seconds ago.
function showLines(kind, lines, gap, atTop = false) {
  const now = performance.now();
  if (now - (lastShown[kind] ?? -1e9) < gap * 1000) return false;
  lastShown[kind] = now;
  box.replaceChildren(...lines.map((t, i) => {
    const d = document.createElement('div');
    // a line is text, or [text, colour] parts (the charge tip's cyan CYAN)
    if (Array.isArray(t)) {
      for (const [part, col] of t) {
        const sp = document.createElement('span');
        sp.textContent = part;
        if (col) sp.style.color = col;
        d.appendChild(sp);
      }
    } else d.textContent = t;
    d.style.cssText = i === 0
      ? 'font:700 26px Tektur,monospace;letter-spacing:3px'
      : 'font:600 16px Tektur,monospace;letter-spacing:2px;margin-top:8px';
    return d;
  }));
  // a level's tip sits near the top, clear of the ship and the hazards
  // around it; the wrong-input note near the bottom
  if (atTop) { box.style.top = '15%'; box.style.bottom = ''; } else { box.style.bottom = '9%'; box.style.top = ''; }
  box.style.opacity = '1';
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { box.style.opacity = '0'; }, SHOW * 1000);
  return true;
}

function ensureBox() {
  if (box) return true;
  const wrap = document.getElementById('stage-wrap');
  if (!wrap) return false;
  box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:50%;bottom:9%;transform:translateX(-50%);z-index:5;'
    + 'padding:14px 22px;background:rgba(0,0,0,.85);border:2px solid #FFE400;color:#FFE400;'
    + 'text-align:center;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .25s';
  wrap.appendChild(box);
  return true;
}

// Situation tips, in the same box (per direct request: "Add more tips",
// after the cyan one from streams). Each fires at the moment the player
// runs into the thing it explains, at most TIP_MAX times per device
// (localStorage agbt_tip_<id>, outside progress), TIP_GAP seconds apart.
// Game code calls world.tip(id) (main.js sets it); `m` is a phone.
const TIP_MAX = 2;
const TIP_GAP = 30;
const TIPS = {
  // a charged shot the player chose killed a one-hit cyan target (core.js)
  charge: m => [[['CYAN', '#00FFFF'], [' DIES TO ANY SHOT']], m ? 'NO NEED TO CHARGE - JUST TAP FIRE' : 'NO NEED TO CHARGE - JUST TAP'],
  // a plain shot broke on dark blue (bullet.js, bouncyball.js)
  darkblue: m => [[['DARK BLUE', '#3355FF'], [' NEEDS A CHARGED SHOT']], m ? 'HOLD FIRE, THEN LET GO' : 'HOLD Z, THEN LET GO'],
  // several shots broke on purple in one level (bullet.js)
  purple: () => [[['PURPLE', '#B300FF'], [' CAN\'T BE DESTROYED']], 'DODGE IT - SHOTS JUST BREAK ON IT'],
  // touched pink (trapcircledelta.js, polytope.js)
  pink: () => [[['PINK', '#FF00D4'], [' HITS FOR 2 HP']], 'STAY WELL CLEAR OF IT'],
  // a heal orb faded while the player was hurt (heal.js)
  orb: () => [[['GREEN ORBS', '#00FF52'], [' HEAL YOU']], 'GRAB THEM BEFORE THEY FADE'],
  // Plasmadrache's armoured belly took a few hits (plasmadrache.js)
  armor: () => ['HIS BELLY IS ARMOUR', 'HIT HIS HEAD, ARMS, WINGS OR LEGS'],
  // Game Over with no save made (main.js)
  save: m => ['TIP: SAVE MID-LEVEL', m ? 'TAP SAVE, AND LOAD TO COME BACK THERE' : '[SHIFT] SAVES  ·  [ENTER] LOADS'],
};

export function showTip(world, id) {
  const text = TIPS[id];
  if (!text || world.inTutorial || !getShowTips()) return;
  const key = 'agbt_tip_' + id;
  let n = 0;
  try { n = +localStorage.getItem(key) || 0; } catch (e) {}
  if (n >= TIP_MAX) return;
  if (!ensureBox()) return;
  if (!showLines('tip_' + id, text(world.isMobile), TIP_GAP, true)) return;
  try { localStorage.setItem(key, String(n + 1)); } catch (e) {}
}

export function initInputHints(world) {
  if (world.isMobile || learned()) return;
  const canvas = document.getElementById('game');
  if (!canvas || !ensureBox()) return;

  // a mouse click on the game (a touchscreen laptop's tap counts too: there
  // are no on-screen controls on a computer)
  canvas.addEventListener('mousedown', () => show('mouse'));
  canvas.addEventListener('wheel', () => show('mouse'), { passive: true });

  // a controller: 'gamepadconnected' fires on its first button press; after
  // that, poll for presses so a second try later gets the note again
  window.addEventListener('gamepadconnected', () => show('pad'));
  setInterval(() => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (p && p.buttons.some(b => b.pressed)) { show('pad'); return; }
    }
  }, PAD_POLL);
}
