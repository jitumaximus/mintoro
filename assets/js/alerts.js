/* Trade alerts page: polls api.mintoro.app/v1/alerts every 10 s (read-only), NSE / crypto tabs. */
(function () {
  'use strict';
  var M = window.Mintoro, h = M.h;
  var URL = 'https://api.mintoro.app/v1/alerts', POLL_MS = 10000;
  var tab = 'nse', data = null, busy = false;
  try { var t0 = localStorage.getItem('mintoro-alert-tab'); if (t0 === 'crypto' || t0 === 'nse') tab = t0; } catch (e) { /* default tab */ }
  function q(f) { return document.querySelector('[data-a="' + f + '"]'); }
  var STATUS = { fresh: 'fresh', expired: 'expired', stop: 'would have hit stop', target: 'would have hit target' };

  function px(v) { return typeof v === 'number' ? M.price(v) : '—'; }
  function when(t) {
    if (!t) return '—';
    return t.slice(0, 10) === M.todayIST() ? M.hhmm(t) : M.dayMonth(t) + ' ' + M.hhmm(t);
  }
  function row(a) {
    var side = a.side === 'short' ? 'SHORT' : 'LONG';
    var lim = typeof a.invalid_price === 'number' ? (a.side === 'short' ? 'or below ' : 'or above ') + M.price(a.invalid_price) : '';
    return h('tr', { class: 'al-row st-' + a.status },
      h('th', { scope: 'row' },
        h('span', { class: 'pn' }, h('span', { class: 'al-side ' + (a.side || 'long'), text: side }), ' ', M.shortSym(a.symbol || '')),
        h('span', { class: 'pd', text: (a.strategy || '') + ' · ' + when(a.time) + ' IST' })),
      h('td', { 'data-label': 'Status' }, h('span', { class: 'pill al-' + a.status, text: STATUS[a.status] || a.status }),
        a.status_at && a.status !== 'fresh' ? h('span', { class: 'pd', text: when(a.status_at) }) : null),
      h('td', { class: 'num', 'data-label': 'Entry', text: px(a.entry) }),
      h('td', { class: 'num', 'data-label': 'Stop' }, h('span', { class: 'pn', text: px(a.stop) }),
        h('span', { class: 'pd', text: typeof a.stop_pct === 'number' ? a.stop_pct.toFixed(2) + '%' : '' })),
      h('td', { class: 'num', 'data-label': 'Target', text: typeof a.target === 'number' ? px(a.target) : 'none (trail)' }),
      h('td', { class: 'al-size', 'data-label': 'Size', text: a.size_note || '—' }),
      h('td', { 'data-label': 'Valid until' }, h('span', { class: 'pn', text: when(a.valid_until) }), h('span', { class: 'pd', text: lim })));
  }
  function render() {
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab ? 'true' : 'false'); });
    document.getElementById('al-panel').setAttribute('aria-labelledby', 'al-tab-' + tab);
    if (!data) return;
    ['nse', 'crypto'].forEach(function (k) {
      var n = ((data[k] || {}).alerts || []).filter(function (a) { return a.status === 'fresh'; }).length;
      q('n-' + k).textContent = n ? n + ' fresh' : String(((data[k] || {}).alerts || []).length);
    });
    var d = data[tab] || {}, list = d.alerts || [];
    var c = { fresh: 0, expired: 0, stop: 0, target: 0 };
    list.forEach(function (a) { if (c[a.status] !== undefined) c[a.status]++; });
    q('counts').textContent = list.length + ' alerts · ' + c.fresh + ' fresh · ' + c.target + ' target · ' + c.stop + ' stop · ' + c.expired + ' expired';
    q('rule').textContent = (tab === 'nse' ? 'NSE stock futures: 1H BREAKOUT, 1H BREAKDOWN (normal setups from 09:30), 2H RSI LONG, 2H RSI SHORT. Size: lots for ₹2.5L at the book\'s sizing. '
      : 'Binance USDT-M perpetuals: 1H BREAKOUT, 1H BREAKDOWN, 2H RSI SHORT, 2H RSI LONG. Size: the book\'s notional (balance × 5x). ') + 'Valid ' + (d.valid || '') + '.';
    var body = q('rows'), keys = list.map(function (a) { return a.id + a.status; }).join('|');
    if (body.getAttribute('data-keys') !== keys) {
      body.textContent = '';
      list.forEach(function (a) { body.appendChild(row(a)); });
      body.setAttribute('data-keys', keys);
    }
    q('empty').hidden = list.length > 0;
  }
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
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tab]');
    if (!b) return;
    tab = b.getAttribute('data-tab');
    try { localStorage.setItem('mintoro-alert-tab', tab); } catch (err) { /* not remembered */ }
    render();
  });
  document.addEventListener('keydown', function (e) {        // arrow keys move between the two tabs
    var b = e.target.closest && e.target.closest('[data-tab]');
    if (!b || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    tab = tab === 'nse' ? 'crypto' : 'nse';
    document.querySelector('[data-tab="' + tab + '"]').focus();
    render();
  });
  render();
  run();
  setInterval(function () { if (!document.hidden) run(); }, POLL_MS);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
})();
