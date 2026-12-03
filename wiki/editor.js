/* editor.js: a built-in edit mode for the wiki pages.
 *
 * It is hidden from visitors. Open any wiki page once with ?edit=1 (for example
 * /wiki/delta.html?edit=1) and an "Edit page" button appears on this device.
 * Edit mode lets you change the text of the page right where it is, then
 * "Download page" saves the edited page as an .html file.
 *
 * Nothing is published by this: edits stay on your device (as a draft in this
 * browser) until you put the downloaded file into the site's source (the wiki
 * folder of the game repo) and the site is rebuilt. Visitors can't change the
 * live site with it, and it needs no password for that reason.
 */
(function () {
  'use strict';
  var KEY = 'agbt_wiki_editor';
  var qs = '';
  try { qs = location.search; } catch (e) {}
  try {
    if (/[?&]edit=1(&|$)/.test(qs)) localStorage.setItem(KEY, '1');
    if (/[?&]edit=0(&|$)/.test(qs)) localStorage.removeItem(KEY);
  } catch (e) {}
  var enabled = false;
  try { enabled = localStorage.getItem(KEY) === '1'; } catch (e) {}
  if (!enabled) return;

  var main = document.querySelector('main');
  if (!main) return;
  var page = (location.pathname.split('/').pop() || 'index.html');
  var DRAFT = 'agbt_wiki_draft:' + location.pathname;
  var editing = false;
  function hash(str) { var h = 5381; for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return String(h); }
  // Shared text (snippets.js): a block that was filled in from the Shared text page is put back to its
  // placeholder whenever the page is saved, so a page never gets a frozen copy of shared text.
  function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function unfill(root) {
    root.querySelectorAll('[data-snippet]').forEach(function (el) {
      var n = el.getAttribute('data-snippet'), tt = el.getAttribute('data-title') || n;
      el.innerHTML = '<a href="shared.html#s-' + esc(n) + '">' + esc(tt) + ' (shared text)</a>';
      el.removeAttribute('data-snippet-filled'); el.removeAttribute('contenteditable');
    });
  }
  function snapshot() { var c = main.cloneNode(true); unfill(c); return c.innerHTML; }
  function prepSnippets() {   // shared blocks can't be typed into here; they are edited once on the Shared text page
    main.querySelectorAll('[data-snippet]').forEach(function (el) { el.setAttribute('contenteditable', 'false'); });
    var api = window.agbtSnippets;
    return api ? api.fill(main) : Promise.resolve();
  }
  var BASE = hash(snapshot());   // the published version of this page, before any draft is applied
  var ORIG_HTML = snapshot();
  var ORIG_TITLE = document.title;
  var ORIG_DESC = (document.querySelector('meta[name="description"]') || { getAttribute: function () { return ''; } }).getAttribute('content');
  // Reset to default asks for a password. This is a speed bump, not security: the page's code is public,
  // so the password is only stored as a hash, and the reset can only ever touch your own browser's draft.
  var RESET_HASH = 'c86d70f82a26a51042f620657db445151c0e8a15844a8849f61bf7d773bfb62b';

  var css = document.createElement('style');
  css.id = 'wiki-editor-style';
  css.setAttribute('data-editor-ui', '');
  css.textContent =
    '.wed-btn{font:700 .8rem/1 Tektur,monospace;letter-spacing:.12em;text-transform:uppercase;background:#000;color:#ffe400;border:1.5px solid #ffe400;padding:10px 14px;cursor:pointer}' +
    '.wed-btn:hover,.wed-btn:focus-visible{background:#ffe400;color:#000;outline:none}' +
    '#wed-open{position:fixed;right:16px;bottom:16px;z-index:50}' +
    '#wed-bar{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:#0c0b12;border-bottom:1px solid #ffe400;padding:8px 16px}' +
    '#wed-bar .wed-btn{padding:8px 10px;font-size:.72rem}' +
    '#wed-bar .wed-gap{flex:1 1 20px}' +
    '#wed-note{flex-basis:100%;font:400 .8rem/1.4 "Chakra Petch",system-ui,sans-serif;color:#9a96ad}' +
    'main.wed-on{outline:2px dashed #ffe400;outline-offset:8px;min-height:60vh}' +
    'main.wed-on a{cursor:text}' +
    'main.wed-on [data-snippet]{outline:1px dotted #9a96ad;outline-offset:2px;cursor:not-allowed}' +
    'main.wed-on p[data-snippet]::before,main.wed-on div[data-snippet]::before{content:"Shared text: edit it on the Shared text page";display:block;font:600 .62rem/1 Tektur,monospace;letter-spacing:.14em;text-transform:uppercase;color:#9a96ad;margin-bottom:5px}';
  document.head.appendChild(css);

  function ui(el) { el.setAttribute('data-editor-ui', ''); return el; }
  function btn(label, title, fn, id) {
    var b = ui(document.createElement('button'));
    b.type = 'button'; b.className = 'wed-btn'; b.textContent = label; b.title = title || label;
    if (id) b.id = id;
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keep the text selection
    b.addEventListener('click', fn);
    return b;
  }
  function cmd(name, val) { document.execCommand(name, false, val || null); main.focus(); }
  function safeUrl(u) {
    u = (u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|\/|\.\/|\.\.\/|#)/i.test(u) || /^[\w\-./]+\.html?(#.*)?$/i.test(u)) return u;
    return '';
  }

  var openBtn = btn('Edit page', 'Edit this page in your browser', startEdit, 'wed-open');
  document.body.appendChild(openBtn);
  var bar = null;

  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify({ base: BASE, html: snapshot() })); } catch (e) {} }
  var t = null;
  function onInput() { clearTimeout(t); t = setTimeout(saveDraft, 400); }
  function blockLinks(e) {
    var a = e.target.closest && e.target.closest('a');
    if (a && editing && !(e.ctrlKey || e.metaKey)) e.preventDefault();
  }

  function startEdit() {
    if (editing) return;
    editing = true;
    var note = '';
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (d && d.base === BASE && typeof d.html === 'string') {
        main.innerHTML = d.html; note = 'Restored your saved draft of this page. ';
        var inf = JSON.parse(localStorage.getItem(DRAFT + ':info') || 'null');
        if (inf && inf.base === BASE) applyInfo(inf.t, inf.d);
      } else if (d) {   // the page was published again since this draft: it no longer applies
        localStorage.removeItem(DRAFT); localStorage.removeItem(DRAFT + ':info');
      }
    } catch (e) {}
    main.setAttribute('contenteditable', 'true');
    main.setAttribute('spellcheck', 'true');
    main.classList.add('wed-on');
    prepSnippets();
    openBtn.style.display = 'none';
    bar = ui(document.createElement('div'));
    bar.id = 'wed-bar';
    bar.appendChild(btn('B', 'Bold', function () { cmd('bold'); }));
    bar.appendChild(btn('I', 'Italic', function () { cmd('italic'); }));
    bar.appendChild(btn('Heading', 'Make this line a heading', function () { cmd('formatBlock', 'h2'); }));
    bar.appendChild(btn('Text', 'Make this line normal text', function () { cmd('formatBlock', 'p'); }));
    bar.appendChild(btn('List', 'Bulleted list', function () { cmd('insertUnorderedList'); }));
    bar.appendChild(btn('Link', 'Add a link to the selected text', function () {
      var u = safeUrl(prompt('Link address (https://..., or a page like delta.html):', 'https://'));
      if (u) cmd('createLink', u);
    }));
    bar.appendChild(btn('Undo', 'Undo', function () { cmd('undo'); }));
    bar.appendChild(btn('Redo', 'Redo', function () { cmd('redo'); }));
    var gap = ui(document.createElement('span')); gap.className = 'wed-gap'; bar.appendChild(gap);
    if (page !== 'shared.html') bar.appendChild(btn('Shared text', 'Open the Shared text page, where text used on several pages is edited once', openShared));
    bar.appendChild(btn('Page info', 'Edit the page title and description', pageInfo));
    bar.appendChild(btn('Download page', 'Save the edited page as an HTML file', download));
    bar.appendChild(btn('Exit', 'Leave edit mode (your draft is kept)', exit));
    bar.appendChild(btn('Reset to default', 'Throw away your edits and go back to the published page (asks for a password)', reset));
    var n = ui(document.createElement('div'));
    n.id = 'wed-note';
    n.textContent = note + 'Editing is only on your device. Press Download page to save the file, then put it in the site\'s wiki folder to publish it. Reset to default (password) goes back to the published page. Dotted blocks are shared text, edited once on the Shared text page. Ctrl+click follows a link.';
    bar.appendChild(n);
    document.body.insertBefore(bar, document.body.firstChild);
    main.addEventListener('input', onInput);
    main.addEventListener('click', blockLinks, true);
    main.focus();
  }

  function setMeta(sel, attr, val) {
    var el = document.querySelector(sel);
    if (el) el.setAttribute(attr, val);
  }
  function pageInfo() {
    var title = document.title;
    var descEl = document.querySelector('meta[name="description"]');
    var desc = descEl ? descEl.getAttribute('content') : '';
    var nt = prompt('Page title (shown in the browser tab and in search results):', title);
    if (nt === null) return;
    var nd = prompt('Short description (shown in search results and link previews):', desc);
    if (nd === null) return;
    nt = nt.trim() || title;
    applyInfo(nt, nd);
    try { localStorage.setItem(DRAFT + ':info', JSON.stringify({ base: BASE, t: nt, d: nd })); } catch (e) {}
  }
  function applyInfo(nt, nd) {
    document.title = nt;
    setMeta('meta[property="og:title"]', 'content', nt);
    var descEl = document.querySelector('meta[name="description"]');
    if (descEl) { descEl.setAttribute('content', nd); setMeta('meta[property="og:description"]', 'content', nd); }
  }

  function cleanHtml() {
    var root = document.documentElement.cloneNode(true);
    root.querySelectorAll('[data-editor-ui]').forEach(function (el) { el.remove(); });
    root.querySelectorAll('script[src$="editor.js"]').forEach(function (el) { el.remove(); });
    unfill(root);
    var m = root.querySelector('main');
    if (m) {
      m.removeAttribute('contenteditable'); m.removeAttribute('spellcheck');
      m.classList.remove('wed-on'); if (!m.getAttribute('class')) m.removeAttribute('class');
    }
    // keep the script tag the page had, so edit mode keeps working after it is published
    var body = root.querySelector('body');
    var s = document.createElement('script'); s.src = 'editor.js'; s.defer = true;
    if (body) { body.appendChild(document.createTextNode('\n')); body.appendChild(s); body.appendChild(document.createTextNode('\n')); }
    return '<!doctype html>\n' + root.outerHTML + '\n';
  }
  function download() {
    saveDraft();
    var blob = new Blob([cleanHtml()], { type: 'text/html' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = page;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function openShared() {
    saveDraft();
    location.href = new URL('shared.html', location.href).href;
  }
  function exit() {
    saveDraft();
    location.reload();   // back to the published page; the draft comes back next time you press Edit
  }
  function sha256(text) {
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.reject(new Error('no crypto'));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function reset() {
    var pw = prompt('Password to reset this page to the published version (this throws away your edits):');
    if (pw === null) return;
    sha256('agbt-wiki-reset:' + pw).then(function (h) {
      if (h !== RESET_HASH) { alert('Wrong password. Nothing was changed.'); return; }
      try { localStorage.removeItem(DRAFT); localStorage.removeItem(DRAFT + ':info'); } catch (e) {}
      main.innerHTML = ORIG_HTML;
      prepSnippets();
      applyInfo(ORIG_TITLE, ORIG_DESC);
      var n = document.getElementById('wed-note');
      if (n) n.textContent = 'Reset: this page is back to the published version, and your draft was deleted.';
      main.focus();
    }, function () {
      alert('Reset needs a secure (https) page, so it can check the password. Open the page from the website.');
    });
  }
})();
