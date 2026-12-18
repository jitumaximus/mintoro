/* Trade alerts page (design A, timeline feed): polls api.mintoro.app/v1/alerts every 60 s (read-only; 30 s until 18 Dec 2026).
   Confidence (16 Dec 2026): the bot's score at alert time (live outcomes only) on each card + a minimum filter.
   Filters (market, strategy, min confidence, fresh only) are remembered in localStorage; days are grouped in IST. */
(function () {
  'use strict';
  var M = window.Mintoro, h = M.h;
  var URL = 'https://api.mintoro.app/v1/alerts', POLL_MS = 60000, KEY = 'mintoro-alert-filters';
  var F = { bot: 'nse', strategy: '', fresh: false, minconf: 0 };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) Object.assign(F, saved); } catch (e) { /* defaults */ }
  if (location.hash === '#nse' || location.hash === '#crypto') F.bot = location.hash.slice(1);
  var data = null, busy = false, openDay = {}, openCard = {};
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function q(f) { return document.querySelector('[data-a="' + f + '"]'); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) { /* not remembered */ } }

  // ---------- helpers ----------
  function dayOf(t) { return (t || '').slice(0, 10); }
  function dayName(d) {
    var dt = new Date(d + 'T12:00:00Z'), today = M.todayIST();
    var y = new Date(new Date(today + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10);
    var base = DAYS[dt.getUTCDay()] + ' ' + dt.getUTCDate() + ' ' + MON[dt.getUTCMonth()];
    return d === today ? 'Today · ' + base : d === y ? 'Yesterday · ' + base : base;
  }
  function minsLeft(a) { return a.valid_until ? (Date.parse(a.valid_until) - Date.now()) / 60000 : -1; }
  function sR(v) {
    if (typeof v !== 'number') return '';
    var x = Math.abs(v) < 0.05 ? 0 : v;                     // no "−0.0R"
    return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(1) + 'R';
  }
  function money(v) { return typeof v === 'number' ? M.money(v, F.bot === 'nse' ? 'INR' : 'USD', { signed: true }) : '—'; }
  /* outcome: {cls: fresh|won|lost|grey, chip, won: true/false/null} */
  function outcome(a) {
    var t = a.trade, left = minsLeft(a), live = !t || t.status === 'live';
    if (live && left > 0) return { cls: 'fresh', chip: 'Fresh · ' + Math.max(1, Math.ceil(left)) + ' min left', won: null };
    if (!t) return { cls: 'grey', chip: 'Expired', won: null };
    if (t.status === 'live') return { cls: 'grey', chip: 'Live · ' + sR(t.mark_r), won: null };
    var r = t.r, w = t.status === 'target' || (t.status !== 'stop' && r > 0);
    var label = { target: 'Target hit', stop: 'Stop hit', trail: 'Trail exit', breakeven: 'Breakeven', time: t.exit_time && t.exit_time.slice(11, 16) === '15:15' ? '15:15 exit' : 'Time exit' }[t.status] || t.status;
    return { cls: w ? 'won' : 'lost', chip: label + ' · ' + sR(r), won: w };
  }
  function sizeShort(a) {
    if (F.bot === 'crypto') return typeof a.size === 'number' ? '$' + Math.round(a.size).toLocaleString('en-US') : '';
    return a.size ? a.size + (a.size === 1 ? ' lot' : ' lots') : '1 lot > ₹2.5L';
  }

  var LEVEL = { L1: 'strategy, side, time, stop, market, breadth', L2: 'strategy, side, time of day, stop', L3: 'strategy and side' };
  function confLine(a) {
    var c = a.confidence;
    if (!c) return null;
    if (c.level === 'warm' || typeof c.score !== 'number') return h('div', { class: 'al-conf warm' }, h('span', { text: 'Warming up (n=' + c.n + ')' }));
    var band = c.score >= 70 ? 'hi' : c.score >= 50 ? 'mid' : 'lo';
    return h('div', { class: 'al-conf' },
      h('span', { class: 'al-score s-' + band, text: 'Confidence ' + c.score }),
      h('span', { text: ' · exp ' + (c.exp_r > 0 ? '+' : c.exp_r < 0 ? '−' : '') + Math.abs(c.exp_r || 0).toFixed(2) + 'R · n=' + c.n + ' (' + c.level + ')' }),
      c.thin ? h('span', { class: 'al-thin', text: 'thin data' }) : null);
  }
  function confDetail(a) {
    var c = a.confidence;
    if (!c) return 'not scored (alert from before the score existed)';
    var ctx = (c.market ? 'market ' + c.market : 'market —') + ' · ' + (c.breadth === 1 ? '1 other alert' : c.breadth + ' other alerts') + ' in the scan';
    if (c.level === 'warm') return 'Warming up: ' + c.n + ' similar live alerts resolved before this one (30 needed) · ' + ctx;
    return c.n + ' similar live alerts resolved before this one, matched on ' + LEVEL[c.level] + ' (' + c.level + ') · ' + ctx +
      (c.symbol_weight ? ' · this symbol\'s own record weighs ' + Math.round(c.symbol_weight * 100) + '%' : '') +
      ' · score = percentile of exp R among earlier scored alerts';
  }

  // ---------- rendering ----------
  function card(a) {
    var o = outcome(a), t = a.trade, open = !!openCard[a.id];
    var more = h('div', { class: 'al-more' },
      h('dl', null,
        h('dt', { text: 'Signal' }), h('dd', { text: a.detail || a.reason || '—' }),
        h('dt', { text: 'Valid until' }), h('dd', { text: (a.valid_until ? M.hhmm(a.valid_until) + ' IST' : '—') +
          (typeof a.invalid_price === 'number' ? ' or ' + (a.side === 'short' ? 'below ' : 'above ') + M.price(a.invalid_price) : '') }),
        h('dt', { text: 'Size' }), h('dd', { text: a.size_note || '—' }),
        h('dt', { text: 'Confidence' }), h('dd', { text: confDetail(a) }),
        h('dt', { text: 'Would-be trade' }), h('dd', { text: !t ? 'not followed' : t.status === 'live'
          ? 'open · now ' + sR(t.mark_r) + ' (' + money(t.pnl) + ')'
          : (t.exit_reason || t.status) + ' at ' + M.price(t.exit_price) + ' · ' + (t.exit_time ? M.hhmm(t.exit_time) + ' IST' : '') }),
        t && t.status !== 'live' ? h('dt', { text: 'Result' }) : null,
        t && t.status !== 'live' ? h('dd', { text: sR(t.r) + ' · ' + money(t.pnl) + ' after ' + money(-(t.charges || 0)).replace(/^[−+]/, '') + ' charges' }) : null,
        t ? h('dt', { text: 'Best / worst' }) : null,
        t ? h('dd', { text: sR(t.mfe_r) + ' / ' + sR(t.mae_r) + ' (max favourable / adverse)' }) : null));
    more.hidden = !open;
    var btn = h('button', { type: 'button', class: 'al-card', 'aria-expanded': open ? 'true' : 'false' },
      h('div', { class: 'al-top' },
        h('span', { class: 'al-sym', text: a.symbol || '—' }),
        h('span', { class: 'al-side ' + (a.side || 'long'), text: a.side === 'short' ? 'SHORT' : 'LONG' }),
        h('span', { class: 'al-chip c-' + o.cls, text: o.chip })),
      h('div', { class: 'al-why', text: (a.strategy || '') + ' · ' + (a.reason || '') }),
      confLine(a),
      h('div', { class: 'al-lv', text: 'Entry ' + M.price(a.entry) + ' · Stop ' + M.price(a.stop) +
        (typeof a.stop_pct === 'number' ? ' (' + a.stop_pct.toFixed(2) + '%)' : '') + ' · ' +
        (typeof a.target === 'number' ? 'Target ' + M.price(a.target) : 'no target') + ' · ' + sizeShort(a) }),
      more);
    btn.addEventListener('click', function (e) {
      if (window.getSelection && String(window.getSelection())) return;      // selecting text, not toggling
      openCard[a.id] = !openCard[a.id];
      btn.setAttribute('aria-expanded', openCard[a.id] ? 'true' : 'false');
      more.hidden = !openCard[a.id];
    });
    return h('li', { class: 'al-item o-' + o.cls },
      h('div', { class: 'al-rail' }, h('span', { class: 'al-time', text: M.hhmm(a.time) }), h('i', { class: 'al-dot', 'aria-hidden': 'true' })),
      btn);
  }
  function render() {
    document.querySelectorAll('[data-bot]').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-bot') === F.bot ? 'true' : 'false'); });
    q('strategy').value = F.strategy;
    q('fresh').setAttribute('aria-pressed', F.fresh ? 'true' : 'false');
    q('minconf').value = String(F.minconf || 0);
    if (!data) return;
    ['nse', 'crypto'].forEach(function (k) { var n = (data[k] || {}).fresh; q('n-' + k).textContent = n ? n : ''; });
    var d = data[F.bot] || {}, all = d.alerts || [];
    q('rule').textContent = (F.bot === 'nse' ? 'NSE stock futures · size: lots for ₹2.5L' : 'Binance USDT-M perpetuals · size: the book\'s notional (balance × 5x)') +
      ' · valid ' + (d.valid || '') + ' · last ' + (data.days || 14) + ' days';
    var list = all.filter(function (a) {
      var c = a.confidence;
      return (!F.strategy || a.strategy === F.strategy) && (!F.fresh || outcome(a).cls === 'fresh') &&
        (!F.minconf || (c && typeof c.score === 'number' && c.score >= F.minconf));
    });
    var feed = q('feed'), scroll = window.scrollY, days = [], by = {};
    list.forEach(function (a) { var k = dayOf(a.time); if (!by[k]) { by[k] = []; days.push(k); } by[k].push(a); });
    feed.textContent = '';
    if (!list.length) {
      feed.appendChild(h('p', { class: 'al-empty', text: F.fresh ? 'No fresh alerts right now.' : F.minconf ? 'No alerts with confidence ' + F.minconf + '+ for this filter (alerts still warming up have no score).' : 'No alerts for this filter in the last 14 days.' }));
      return;
    }
    var today = M.todayIST(), yday = new Date(new Date(today + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10);
    days.forEach(function (k) {
      var items = by[k], won = 0, lost = 0;
      items.forEach(function (a) { var o = outcome(a); if (o.won === true) won++; else if (o.won === false) lost++; });
      var open = openDay[k] !== undefined ? openDay[k] : (k === today || k === yday);
      var ol = h('ol', { class: 'al-list' });
      if (open) items.forEach(function (a) { ol.appendChild(card(a)); });
      ol.hidden = !open;
      var head = h('button', { type: 'button', class: 'al-dayhead', 'aria-expanded': open ? 'true' : 'false' },
        h('span', { class: 'al-dname', text: dayName(k) }),
        h('span', { class: 'al-dsum' }, items.length + (items.length === 1 ? ' alert' : ' alerts') + ' · ',
          h('b', { class: 'w', text: won + ' ✓' }), ' · ', h('b', { class: 'l', text: lost + ' ✗' })));
      head.addEventListener('click', function () {
        openDay[k] = !(openDay[k] !== undefined ? openDay[k] : (k === today || k === yday));
        render();
      });
      feed.appendChild(h('section', { class: 'al-day' }, head, ol));
    });
    window.scrollTo(0, scroll);
  }

  // ---------- data ----------
  function run() {
    if (busy) return;
    busy = true;
    fetch(URL, { credentials: 'omit', cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      busy = false;
      data = d;
      q('dot').className = 'dot';
      q('runtext').textContent = 'live · updated ' + M.hhmm(d.generated_at);
      render();
    }, function () {
      busy = false;
      q('dot').className = 'dot off';
      q('runtext').textContent = 'reconnecting…';
    });
  }
  document.querySelectorAll('[data-bot]').forEach(function (b) {
    b.addEventListener('click', function () { F.bot = b.getAttribute('data-bot'); save(); render(); });
  });
  q('strategy').addEventListener('change', function () { F.strategy = q('strategy').value; save(); render(); });
  q('minconf').addEventListener('change', function () { F.minconf = +q('minconf').value || 0; save(); render(); });
  q('fresh').addEventListener('click', function () { F.fresh = !F.fresh; save(); render(); });
  render();
  run();
  setInterval(function () { if (!document.hidden) run(); }, POLL_MS);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
})();
