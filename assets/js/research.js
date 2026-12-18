/* Research pages (16 Dec 2026), read-only from api.mintoro.app:
   - Liquidations (/v1/research/liquidations, rebuilt by the API every 5 min from the liq-recorder files)
   - Unlock calendar (/v1/research/unlocks, from DefiLlama's emissions dataset, refreshed daily)
   The page is chosen by <body data-research="liq|unlocks">. Times are IST. */
(function () {
  'use strict';
  var M = window.Mintoro, h = M.h;
  var PAGE = document.body.getAttribute('data-research');
  var API = 'https://api.mintoro.app/v1/research/' + (PAGE === 'liq' ? 'liquidations' : 'unlocks');
  var POLL_MS = PAGE === 'liq' ? 300000 : 600000;     // 18 Dec 2026: liquidations every 5 min, as the API rebuilds them
  function q(f) { return document.querySelector('[data-r="' + f + '"]'); }
  function usd(v) {                                   // $1.23M / $456K / $789
    if (typeof v !== 'number' || isNaN(v)) return '—';
    var a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return s + '$' + (a / 1e3).toFixed(0) + 'K';
    if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(1) + 'K';
    return s + '$' + a.toFixed(0);
  }
  function num(v) {
    if (typeof v !== 'number') return '—';
    var a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function coin(sym) { return M.shortSym(sym).replace(/USD[TC]$/, ''); }       // VANAUSDT -> VANA
  function when(t) { return t ? M.dayMonth(t) + ', ' + M.hhmm(t) : '—'; }
  function setRun(ok, text) {
    q('dot').className = 'dot' + (ok ? '' : ' off');
    q('runtext').textContent = text;
  }

  // ---------- liquidations ----------
  function splitBar(l, s) {
    var t = (l || 0) + (s || 0) || 1;
    return h('span', { class: 'rs-split', 'aria-hidden': 'true' },
      h('i', { class: 'lg', style: 'width:' + ((l || 0) / t * 100).toFixed(1) + '%' }),
      h('i', { class: 'sh', style: 'width:' + ((s || 0) / t * 100).toFixed(1) + '%' }));
  }
  function chart(hours) {
    var box = q('chart');
    var W = 1000, H = 240, mid = H / 2, n = hours.length || 1, bw = W / n;
    var mx = hours.reduce(function (m, x) { return Math.max(m, x.long_usd, x.short_usd); }, 0) || 1;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Liquidations per hour, last 7 days: shorts above the line, longs below">';
    s += '<line class="rs-zero" x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '"/>';
    hours.forEach(function (x, i) {
      var hs = x.short_usd / mx * (mid - 4), hl = x.long_usd / mx * (mid - 4), xx = (i * bw + bw * 0.12).toFixed(1), w = (bw * 0.76).toFixed(1);
      var tip = M.dayMonth(x.hour) + ' ' + M.hhmm(x.hour) + ' IST · shorts ' + usd(x.short_usd) + ' · longs ' + usd(x.long_usd);
      if (hs > 0.2) s += '<rect class="sh" x="' + xx + '" y="' + (mid - hs).toFixed(1) + '" width="' + w + '" height="' + hs.toFixed(1) + '"><title>' + tip + '</title></rect>';
      if (hl > 0.2) s += '<rect class="lg" x="' + xx + '" y="' + mid + '" width="' + w + '" height="' + hl.toFixed(1) + '"><title>' + tip + '</title></rect>';
    });
    s += '</svg>';
    box.innerHTML = s;
    var ax = q('axis');
    ax.textContent = '';
    hours.forEach(function (x, i) {
      if (M.hhmm(x.hour) === '05:30' || i === 0) {
        var lab = h('span', { text: M.dayMonth(x.hour) });
        lab.style.left = (i / n * 100).toFixed(2) + '%';
        ax.appendChild(lab);
      }
    });
    q('chartmax').textContent = 'top of scale ' + usd(mx) + ' per hour';
  }
  function renderLiq(d) {
    var t = d.last_24h || {};
    q('long24').textContent = usd(t.long_usd);
    q('short24').textContent = usd(t.short_usd);
    q('count24').textContent = (t.count || 0).toLocaleString('en-US') + ' liquidations';
    var tot = (t.long_usd || 0) + (t.short_usd || 0);
    q('ratio24').textContent = tot ? Math.round((t.long_usd || 0) / tot * 100) + '% longs · ' + Math.round((t.short_usd || 0) / tot * 100) + '% shorts' : 'no liquidations yet';
    q('since').textContent = d.recording_since ? 'recording since ' + when(d.recording_since) + ' IST' : 'recording just started';
    q('note').textContent = d.note || '';
    var tb = q('coins').querySelector('tbody');
    tb.textContent = '';
    (d.top_coins_24h || []).forEach(function (c) {
      tb.appendChild(h('tr', null,
        h('td', { class: 'c', text: coin(c.symbol) }),
        h('td', { class: 'num red', text: usd(c.long_usd) }),
        h('td', { class: 'num accent', text: usd(c.short_usd) }),
        h('td', { class: 'num', text: usd(c.long_usd + c.short_usd) }),
        h('td', { class: 'bar' }, splitBar(c.long_usd, c.short_usd))));
    });
    if (!tb.children.length) tb.appendChild(h('tr', null, h('td', { colspan: '5', class: 'muted', text: 'No complete minute recorded yet.' })));
    chart(d.hourly_7d || []);
    var bb = q('big').querySelector('tbody');
    bb.textContent = '';
    (d.biggest_today || []).forEach(function (b) {
      bb.appendChild(h('tr', null,
        h('td', { class: 'd', text: M.hhmm(b.time) }),
        h('td', { class: 'c', text: coin(b.symbol) }),
        h('td', { class: 'd ' + (b.liquidated === 'long' ? 'red' : 'accent'), text: b.liquidated }),
        h('td', { class: 'num', text: M.price(b.price) }),
        h('td', { class: 'num', text: usd(b.usd) })));
    });
    if (!bb.children.length) bb.appendChild(h('tr', null, h('td', { colspan: '5', class: 'muted', text: 'None today yet.' })));
    q('bighead').textContent = 'since ' + M.hhmm(d.today_from || '') + ' IST today';
  }

  // ---------- unlocks ----------
  var hideSmall = true, lastUnlocks = null;           // small = under 0.1% of supply and under $100K
  function small(u) { return (u.pct_circulating || 0) < 0.1 && (u.usd_value || 0) < 100000 && !u.team_or_investors; }
  function renderUnlocks(d) {
    lastUnlocks = d;
    var all = d.unlocks || [], list = hideSmall ? all.filter(function (u) { return !small(u); }) : all;
    var tg = q('small');
    tg.setAttribute('aria-pressed', hideSmall ? 'true' : 'false');
    tg.textContent = hideSmall ? 'Show small unlocks (' + (all.length - list.length) + ')' : 'Hide small unlocks';
    var tb = q('ul').querySelector('tbody');
    tb.textContent = '';
    var hi = 0, usdSum = 0;
    list.forEach(function (u) {
      if (u.highlight) hi++;
      usdSum += u.usd_value || 0;
      var tags = h('span', { class: 'rs-tags' },
        typeof u.pct_circulating === 'number' && u.pct_circulating >= 1 ? h('span', { class: 'rs-tag big', text: '≥1% supply' }) : null,
        u.team_or_investors ? h('span', { class: 'rs-tag ins', text: 'team / investors' }) : null);
      // 4 columns (fits a phone): date · coin with its category and tags · % of supply · value with the tokens
      tb.appendChild(h('tr', { class: u.highlight ? 'hl' : null, title: u.note || '' },
        h('td', { class: 'd nw', text: u.date ? M.dayMonth(u.date + 'T00:00:00Z') : '—' }),
        h('td', { class: 'c' }, h('span', { class: 'ln', text: coin(u.symbol) }),
          h('span', { class: 'ln sm' }, (u.category || '—') + ' ', tags)),
        h('td', { class: 'num' + (u.pct_circulating >= 1 ? ' red' : ''), text: typeof u.pct_circulating === 'number' ? u.pct_circulating.toFixed(2) + '%' + (u.pct_basis === 'schedule' ? '*' : '') : '—' }),
        h('td', { class: 'num' }, h('span', { class: 'ln', text: usd(u.usd_value) }),
          h('span', { class: 'ln sm', text: num(u.tokens) + ' tokens' }))));
    });
    if (!list.length) tb.appendChild(h('tr', null, h('td', { colspan: '4', class: 'muted', text: 'No cliff unlock for a Binance perpetual in the next 30 days in the data.' })));
    q('ucount').textContent = list.length + ' unlocks · ' + hi + ' highlighted · ' + usd(usdSum) + ' at today\'s prices';
    q('unote').textContent = (d.note || '') + (d.data_from ? ' Data from ' + d.source + ', ' + d.data_from.slice(0, 10) + '.' : '');
  }

  // ---------- poll ----------
  var busy = false;
  function load() {
    if (busy || document.hidden) return;
    busy = true;
    fetch(API, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      (PAGE === 'liq' ? renderLiq : renderUnlocks)(d);
      setRun(true, 'live · updated ' + M.hhmm(d.generated_at) + ' IST');
    }).catch(function () {
      setRun(false, 'data unavailable · retrying');
    }).then(function () { busy = false; });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var tg = q('small');
    if (tg) tg.addEventListener('click', function () { hideSmall = !hideSmall; if (lastUnlocks) renderUnlocks(lastUnlocks); });
    load();
    setInterval(load, POLL_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  });
})();
