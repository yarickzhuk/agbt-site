// trailer.js — the website's opening: the author's trailer, then the intro.
// Only on the website (index.html?site=1, loaded in the site's PLAY frame);
// itch and a plain visit boot as before.
//
// The trailer plays inside the game's own screen (the canvas's box, so the
// screen border is there all along) while the game loads underneath; the
// loading text is hidden meanwhile. It ends on the title
// logo held on black; over its last FADE seconds the picture and sound fade
// to black, and main.js starts the intro cutscene, which itself opens on
// black before the crystal forms out of dust. [X], Esc or a tap on the footage's own
// X SKIP corner jump straight
// to the fade.
//
// The site's PLAY click lets the frame start sound (allow="autoplay"). If a
// browser still blocks it, a PLAY card inside the frame takes the click.
import { input } from './input.js';
import { Audio } from './audio.js';

export const TRAILER_URL = 'site/media/trailer.mp4';
const FADE = 1.0;          // s: the logo fades to black
const TAIL_SILENCE = 1.2;  // s of silence the trailer ends on; the fade starts there

// The site can point at its own copy (GitHub Pages: ?trailer=../media/trailer.mp4).
function trailerUrl() {
  try { return new URLSearchParams(location.search).get('trailer') || TRAILER_URL; } catch (e) { return TRAILER_URL; }
}

// The website's opening plays once per browser, on the first boot of a tab
// (never on the game's own reloads: Stage Clear, TRY AGAIN, a LOAD...).
// Per direct report: "on the website trailer and a cutscene shows way too
// damn often". Before, ?site=1 survived every location.reload(), so the
// trailer replayed on each one, and every visit forced the intro too.
const SITE_SEEN_KEY = 'agbt_site_opening_seen';   // localStorage
export function shouldPlaySiteOpening() {
  if (!isSiteMode()) return false;
  try {
    if (sessionStorage.getItem('agbt_intro_seen')) return false;   // a reload inside this tab
    if (localStorage.getItem(SITE_SEEN_KEY)) return false;          // seen on an earlier visit
    localStorage.setItem(SITE_SEEN_KEY, '1');
  } catch (e) {}
  return true;
}

export function isSiteMode() {
  try { return new URLSearchParams(location.search).has('site'); } catch (e) { return false; }
}

// Starts the trailer now; resolves once it has faded to black (or failed).
export function playTrailer(url = trailerUrl()) {
  return new Promise(resolve => {
    const box = document.createElement('div');
    box.id = 'trailer';
    box.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:50;background:#000;display:flex;align-items:center;justify-content:center;transition:opacity ' + FADE + 's linear';
    const v = document.createElement('video');
    v.src = url; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'width:100%;height:100%;object-fit:contain;background:#000';
    // no skip button of its own: the trailer's footage already shows the
    // intro's "X  SKIP" in its bottom-right corner, so that one is made to
    // work (per direct request: "Remove yellow skip button and make so
    // 'skip x' could work"). [X] skips, and so does a tap or click on that
    // corner; this is an invisible hit area over it.
    const skip = document.createElement('div');
    skip.style.cssText = 'position:absolute;right:0;bottom:0;width:16%;height:11%;cursor:pointer';
    const card = document.createElement('button');
    card.textContent = 'PLAY';
    card.style.cssText = 'position:absolute;inset:0;margin:auto;width:220px;height:84px;background:#000;border:2px solid #00e6ff;color:#00e6ff;font:700 34px Tektur,monospace;letter-spacing:6px;cursor:pointer;display:none';
    let ending = false, done = false;
    box.append(v, skip, card);
    document.body.appendChild(box);
    const hideBoot = document.createElement('style');
    hideBoot.textContent = '#boot-status{visibility:hidden}';
    document.head.appendChild(hideBoot);
    // follow the game canvas's on-screen box (it's fitted once Pixi starts)
    const track = () => {
      if (done) return;
      const c = document.getElementById('game'), r = c && c.getBoundingClientRect();
      if (r && r.width > 50) Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      requestAnimationFrame(track);
    };
    track();

    const finish = () => {
      if (done) return; done = true;
      window.removeEventListener('keydown', onKey, true);
      if (host) host.removeEventListener('keydown', onKey, true);
      box.remove(); hideBoot.remove();
      input.endFrame();   // the skip key mustn't also skip the intro
      grabFocus();        // so the intro's own X SKIP hears the key
      resolve();
    };
    const fadeOut = () => {
      if (ending) return; ending = true;
      box.style.opacity = '0';
      const v0 = v.volume, t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / (FADE * 1000));
        v.volume = v0 * (1 - k);
        if (k < 1 && !done) requestAnimationFrame(step); else { v.pause(); finish(); }
      };
      requestAnimationFrame(step);
    };
    const onKey = e => {
      if (e.key === 'x' || e.key === 'X' || e.key === 'Escape') { e.stopPropagation(); fadeOut(); }
    };
    window.addEventListener('keydown', onKey, true);
    // on the website the PLAY click can leave keyboard focus on the page
    // around the frame, so X is listened for there too (same site)
    let host = null;
    try { if (window.parent !== window && window.parent.document) host = window.parent; } catch (e) {}
    if (host) host.addEventListener('keydown', onKey, true);
    const grabFocus = () => { try { if (window.frameElement) window.frameElement.focus(); window.focus(); } catch (e) {} };
    grabFocus();
    skip.addEventListener('pointerdown', e => { e.stopPropagation(); fadeOut(); });
    v.addEventListener('timeupdate', () => {
      if (v.duration && v.currentTime >= v.duration - TAIL_SILENCE) fadeOut();
    });
    v.addEventListener('ended', fadeOut);
    v.addEventListener('error', finish);   // no trailer file: straight to the intro

    const start = () => {
      Audio.unlock();
      v.play().then(() => { card.style.display = 'none'; })
        .catch(() => { card.style.display = 'block'; });
    };
    card.onclick = () => { card.style.display = 'none'; start(); };
    start();
  });
}
