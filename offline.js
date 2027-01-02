/* Page side of offline play: registers /sw.js and drives the "Play offline" button. */
(() => {
  if (!('serviceWorker' in navigator)) return;
  const btn = document.getElementById('offline-btn'), msg = document.getElementById('offline-msg');
  const mb = n => Math.max(1, Math.round(n / 1e6)) + ' MB';
  const say = t => { if (msg) { msg.textContent = t; msg.hidden = !t; } };
  const ask = (sw, what, onMsg) => new Promise(res => {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => { if (onMsg) onMsg(e.data); if (!e.data.type || e.data.type === 'done') res(e.data); };
    sw.postMessage(what, [ch.port2]);
  });
  let busy = false;
  const refresh = async reg => {
    const sw = reg.active; if (!sw || !btn) return;
    const s = await ask(sw, 'status');
    if (!s.total) return;
    btn.hidden = false;
    if (s.have === s.total) { btn.hidden = true; say('Ready to play offline'); }
    else { btn.textContent = 'Play offline (' + mb(s.bytesLeft) + ')'; say(''); }
  };
  navigator.serviceWorker.register('/sw.js').then(async reg => {
    const ready = await navigator.serviceWorker.ready;
    refresh(ready);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (busy) return; busy = true; btn.disabled = true;
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
      say('Saving the game…');
      const d = await ask(ready.active, 'download-all', p => {
        if (p.type === 'progress' && p.total) say('Saving the game… ' + Math.round(100 * p.done / p.total) + '%');
      });
      busy = false; btn.disabled = false;
      if (d.failed) say('Some files did not save. Check your connection and try again.');
      await refresh(ready);
    });
  }).catch(() => {});
})();
