/* snippets.js: shared text for the wiki.
 *
 * A paragraph that several pages need is written once, on the "Shared text"
 * page (shared.html). A page uses it with a placeholder:
 *
 *   <p data-snippet="colour-rules" data-title="Colour rules"><a href="shared.html#s-colour-rules">Colour rules (shared text)</a></p>
 *
 * When the page loads, this script fetches shared.html once and fills each
 * placeholder with the text of the matching block (the element with id
 * "s-colour-rules" there). Change the block on the Shared text page and every
 * page that uses it changes. If the shared page can't be loaded, the
 * placeholder simply stays a link to it.
 */
(function () {
  'use strict';
  var base = (document.currentScript && document.currentScript.src) || location.href;
  var SHARED = new URL('shared.html', base).href;
  var cache = null;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function load() {
    if (cache) return cache;
    cache = fetch(SHARED, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('shared text: HTTP ' + r.status);
      return r.text();
    }).then(function (text) {
      var doc = new DOMParser().parseFromString(text, 'text/html');
      var map = {};
      doc.querySelectorAll('[id^="s-"] > .snippet-body').forEach(function (b) {
        map[b.parentNode.id.slice(2)] = b.innerHTML.trim();
      });
      return map;
    });
    return cache;
  }
  // The link a placeholder shows until (or if) it is filled.
  function placeholder(el) {
    var n = el.getAttribute('data-snippet');
    var t = el.getAttribute('data-title') || n;
    el.removeAttribute('data-snippet-filled');
    el.innerHTML = '<a href="shared.html#s-' + esc(n) + '">' + esc(t) + ' (shared text)</a>';
  }
  function fill(root) {
    root = root || document;
    var els = root.querySelectorAll('[data-snippet]');
    if (!els.length) return Promise.resolve();
    return load().then(function (map) {
      els.forEach(function (el) {
        var n = el.getAttribute('data-snippet');
        if (Object.prototype.hasOwnProperty.call(map, n)) {
          el.innerHTML = map[n];
          el.setAttribute('data-snippet-filled', '');
        }
      });
    }).catch(function () { /* leave the links */ });
  }

  window.agbtSnippets = { fill: fill, placeholder: placeholder };
  window.agbtSnippets.ready = fill(document);
})();
