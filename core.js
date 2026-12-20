// APL 2027 auction engine, shared by the operator panel (index.html) and the projector screen (screen.html).
// Both pages run in the same browser on the same laptop and sync through localStorage.
(function () {
  const KEY = window.APL_KEY || 'apl2027_auction_state_v2';
  const CH = ('BroadcastChannel' in window) ? new BroadcastChannel('apl2027') : null;

  function freshState() {
    const d = window.APL_DATA;
    return {
      settings: { budget: 3500, base: 100, squad: 15, minSquad: 10, minVillage: 2, title: 'APL 2027', subtitle: 'PLAYER AUCTION · ANSALO' },
      teams: d.teams.map(t => ({ ...t, leaders: t.leaders.map(l => ({ ...l })), adjust: 0 })),
      players: d.players.map(p => ({ ...p, status: p.leader ? 'leader' : 'pool', team: p.leader || null, price: 0, round: 0 })),
      current: null,          // { pid, bid, team, history: [{team,bid}] }
      round: 1,
      screen: { mode: 'idle', team: null },   // idle | live | sold | unsold | teams | squad
      event: null,            // { type, ts, pid, team, price }
      log: [], dataRev: d.rev || 0, listRev: d.listRev || 0,
      seq: 0
    };
  }

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.teams && s.players) { const D = window.APL_DATA.players; if ((s.listRev || 0) < 4 && (s.listRev || 0) < (window.APL_DATA.listRev || 0)) { s.players = D.map(p => ({ ...p, status: p.leader ? 'leader' : 'pool', team: p.leader || null, price: 0, round: 0 })); s.current = null; s.round = 1; s.screen = { mode: 'idle', team: null }; s.log = []; s.listRev = window.APL_DATA.listRev; } if ((s.listRev || 0) < (window.APL_DATA.listRev || 0)) { D.forEach(d => { const p = s.players.find(x => x.id === d.id); if (p) p.name = d.name; }); s.settings.squad = 0; s.listRev = window.APL_DATA.listRev; } s.players.forEach(p => { if (p.rating == null) { const d = D.find(x => x.id === p.id); p.rating = d ? d.rating || 0 : 0; } }); if ((s.dataRev || 0) < (window.APL_DATA.rev || 0)) { window.APL_DATA.teams.forEach(dt => { const st = s.teams.find(x => x.id === dt.id); if (st) st.leaders = dt.leaders.map(l => ({ ...l })); }); s.dataRev = window.APL_DATA.rev; } window.APL_DATA.teams.forEach(dt => { const st = s.teams.find(x => x.id === dt.id); if (st) dt.leaders.forEach(l => { if (st.leaders.length < 2 && !st.leaders.some(x => x.img === l.img)) st.leaders.push({ ...l }); }); }); D.forEach(d => { if (!s.players.some(p => p.id === d.id)) s.players.push({ ...d, status: d.leader ? 'leader' : 'pool', team: d.leader || null, price: 0, round: 0 }); }); return s; } } catch (e) {}
    return freshState();
  }
  function save(s) {
    s.seq = (s.seq || 0) + 1;
    localStorage.setItem(KEY, JSON.stringify(s));
    if (CH) CH.postMessage(s.seq);
  }
  function onChange(cb) {
    window.addEventListener('storage', e => { if (e.key === KEY) cb(load()); });
    if (CH) CH.onmessage = () => cb(load());
    let last = -1; setInterval(() => { const s = load(); if (s.seq !== last) { last = s.seq; cb(s); } }, 1500);
  }

  function inc(bid) { return bid < 300 ? 10 : bid < 600 ? 20 : bid < 1000 ? 30 : 50; }
  function nextBid(s) {
    const c = s.current; if (!c) return null;
    if (c.team == null) return Math.max(s.settings.base, c.bid || s.settings.base);
    return c.bid + inc(c.bid);
  }
  function teamStats(s, t) {
    const bought = s.players.filter(p => p.status === 'sold' && p.team === t.id);
    const spent = bought.reduce((a, p) => a + p.price, 0);
    const purse = s.settings.budget - spent + (t.adjust || 0);
    const count = bought.length;
    const village = bought.filter(p => p.isVillage).length;
    const lim = Number(s.settings.squad) || 0;   // 0 = no squad limit
    const villageNeed = Math.max(0, s.settings.minVillage - village);
    const slots = lim ? lim - count : Infinity;
    const minSq = s.settings.minSquad != null ? Number(s.settings.minSquad) || 0 : 10;   // must reach this many players
    const mustBuy = Math.max(0, minSq - count, villageNeed);
    const reserve = Math.max(0, mustBuy - 1) * s.settings.base;
    const maxBid = slots > 0 ? purse - reserve : 0;
    return { bought, spent, purse, count, village, slots, maxBid, villageNeed };
  }
  // why team t can't bid `amount` on the current player, or '' if it can
  function blockReason(s, t, amount) {
    const c = s.current; if (!c) return 'No player';
    const p = s.players.find(x => x.id === c.pid);
    const st = teamStats(s, t);
    if (st.slots <= 0) return 'Squad full';
    if (c.team === t.id) return 'Leading';
    if (amount > st.maxBid) return 'Max ₹' + st.maxBid;
    if (!p.isVillage && st.villageNeed >= st.slots) return 'Needs village player';
    if (!p.isVillage && st.villageNeed && amount > st.purse - st.villageNeed * s.settings.base) return 'Keep ₹' + st.villageNeed * s.settings.base + ' for village';
    return '';
  }
  function player(s, id) { return s.players.find(p => p.id === id); }
  function team(s, id) { return s.teams.find(t => t.id === id); }

  window.APL = { KEY, load, save, onChange, freshState, inc, nextBid, teamStats, blockReason, player, team };
})();
