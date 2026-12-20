// Live sync through Firebase. Public pages listen; the moderator panel (APL_ADMIN) writes.
(function () {
  const A = window.APL, KEY = A.KEY, ADMIN = !!window.APL_ADMIN;
  firebase.initializeApp(window.APL_FB);
  const ref = firebase.database().ref('auction/state');
  const cache = txt => { try { localStorage.setItem(KEY, txt); } catch (e) {} };
  if (!ADMIN) {
    const cbs = []; let first = true;
    A.onChange = cb => cbs.push(cb);
    ref.on('value', snap => {
      const txt = snap.val(); if (typeof txt !== 'string') return;
      cache(txt); const s = A.load(); s.__first = first; first = false; cbs.forEach(cb => cb(s));
    });
    return;
  }
  // Moderator panel
  const badge = document.createElement('div');
  badge.id = 'netstat';
  badge.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;padding:6px 12px;border-radius:20px;font:600 13px Inter,sans-serif;color:#fff;background:#666;box-shadow:0 4px 12px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center';
  const set = (ok, msg) => { badge.firstChild.textContent = msg; badge.style.background = ok ? '#1f9d55' : '#c62828'; };
  badge.innerHTML = '<span>Connecting…</span><a href="#" style="color:#fff;opacity:.8">Log out</a>';
  addEventListener('DOMContentLoaded', () => document.body.appendChild(badge));
  badge.lastChild.onclick = e => { e.preventDefault(); firebase.auth().signOut().then(() => location.href = 'admin.html'); };
  firebase.database().ref('.info/connected').on('value', s => set(!!s.val(), s.val() ? 'Live: connected' : 'Offline: bids are saved and will sync'));
  firebase.auth().onAuthStateChanged(u => { if (!u) location.href = 'admin.html'; });
  // another moderator device (or a reset elsewhere) changed the server: follow it
  ref.on('value', snap => {
    const txt = snap.val(); if (typeof txt !== 'string') return;
    let srv, loc; try { srv = JSON.parse(txt); loc = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return; }
    if (!loc || (srv.seq || 0) > (loc.seq || 0) || (srv.resetAt || 0) > (loc.resetAt || 0)) cache(txt);
  });
  const save0 = A.save;
  A.save = s => {
    save0(s);
    const txt = JSON.stringify(s);
    ref.set(txt).then(() => set(true, 'Live: saved #' + s.seq)).catch(err => set(false, 'Save failed: ' + (err.code || err.message)));
  };
})();
