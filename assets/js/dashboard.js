/* Bot terminal dashboard: polls api.mintoro.app (every 15 s while a paper trade is open, else 60 s; 18 Dec 2026) and
   animates what changed. The live log comes from /v1/bots/{bot}/log, fetched only while the log panel is on screen. */
(function () {
  'use strict';
  var M = window.Mintoro, h = M.h;
  var BOT = document.body.getAttribute('data-bot');
  var DESC = {      // deliberately general: the strategy logic is not published
    'BOOK JUMP': 'Order-flow strategy (retired 23 Nov)',
    'BJ ABSORB': 'Order-flow strategy (retired 23 Nov)',
    'POC RETURN': 'Mean-reversion to key price levels (retired 26 Nov)',
    '1H RSI LONG (v1)': 'Momentum-exhaustion longs, first version (retired 27 Nov)',
    '1H RSI SHORT (v1)': 'Momentum-exhaustion shorts, first version (retired 27 Nov)',
    'EMA20 PULLBACK': 'Trend pullbacks, both sides (retired 27 Nov)',
    '1H RSI LONG': 'Momentum-exhaustion longs (retired 29 Nov)',
    '1H RSI SHORT': 'Momentum-exhaustion shorts (retired 29 Nov)',
    'EMA20 LONG': 'Trend pullbacks, long side (retired 29 Nov)',
    'EMA20 SHORT': 'Trend pullbacks, short side (retired 29 Nov)',
    '4H RETRACE LONG (v2)': 'Big-candle retracements, long side (retired 29 Nov, continues in the long book)',
    '4H RETRACE SHORT (v2)': 'Big-candle retracements, short side (retired 29 Nov, continues in the short book)',
    'LONG BOOK (v1)': 'Shared long book: big-candle retracements and range breakouts (retired 1 Dec)',
    'SHORT BOOK (v1)': 'Shared short book: big-candle retracements and range breakdowns (retired 1 Dec)',
    '4H RETRACE LONG (v3)': 'Big-candle retracements, long side (1–4 Dec, retired 4 Dec)',
    '4H RETRACE SHORT (v3)': 'Big-candle retracements, short side (1–4 Dec, retired 4 Dec)',
    'WILD SHORT NEUTRAL': 'Market-neutral $1,000 book: short the 30 most volatile coins, long the top 150, rebalanced daily (retired 16 Dec; trades = days, won / lost = up / down days)',
    '4H RETRACE LONG': 'Big-candle retracements, long side · up to 3 trades',
    '4H RETRACE SHORT': 'Big-candle retracements, short side · up to 3 trades',
    'FIB 61.8 LONG': 'Pullbacks after a strong move up, long side · up to 3 trades',
    'FIB 61.8 SHORT': 'Pullbacks after a strong move down, short side · up to 3 trades',
    '2H RSI SHORT': 'Momentum-exhaustion shorts',
    '2H RSI LONG': 'Momentum-exhaustion longs',
    '1H BREAKOUT': 'Range breakouts, long side',
    '1H BREAKDOWN': 'Range breakdowns, short side',
    // 16 Dec 2026: four more NSE paper books
    'BIG GAP SHORT': 'Shorts the futures that open 8%+ below the median stock · up to 2 a day · flat by 15:15',
    'SNAP-BACK 3%': 'Fades 3% 15-minute moves vs the market, cash intraday · up to 2 at once · 60-min hold',
    'BULL FLAG MIDLINE': 'Hourly bull flags, bought back above the midline · up to 3 trades · held up to 2 days',
    'BEAR FLAG MIDLINE': 'Hourly bear flags, shorted back below the midline · up to 3 trades · held up to 2 days',
    'FUNDING FLUSH': 'Shorted coins 5 min after a funding settlement at −0.10% or lower after a 4h drop · retired 20 Dec 2026',
    '4H BREADTH BREAKOUT': 'Trades 4h breakouts of the top 50 when at least 25% break out the same way · up to 5 · trailing stop',
    // 19 Dec 2026; 30 Dec 2026: split into a LONG and a SHORT book, the first one retired as v1
    'MOMENTUM 15M v1 (60-min exit)': 'Followed a top-100 coin that moved 10% more than the market in 15 min, both sides · up to 4 · out after 60 min · retired 30 Dec 2026',
    'MOMENTUM 15M LONG': 'Buys a top-100 coin that rises 10% more than the market in 15 min · up to 4 · breakeven at +8%, 15% trail, out after 72 h',
    'MOMENTUM 15M SHORT': 'Shorts a top-100 coin that falls 10% more than the market in 15 min · up to 4 · breakeven at +8%, 15% trail, out after 72 h'
  };
  var ICON = { 'LONG BOOK': 'LB', 'SHORT BOOK': 'SB', 'EMA20 LONG': 'EL', 'EMA20 SHORT': 'ES', '4H RETRACE LONG': '4L', '4H RETRACE SHORT': '4S', 'FIB 61.8 LONG': 'FL', 'FIB 61.8 SHORT': 'FS', 'POC RETURN': 'POC', '1H RSI LONG': 'RL', '1H RSI SHORT': 'RS', '2H RSI SHORT': '2S', '2H RSI LONG': '2L', '1H BREAKOUT': 'BO', '1H BREAKDOWN': 'BD', 'BIG GAP SHORT': 'GS', 'SNAP-BACK 3%': 'SB', 'BULL FLAG MIDLINE': 'BF', 'BEAR FLAG MIDLINE': 'RF', 'FUNDING FLUSH': 'FF', '4H BREADTH BREAKOUT': '4B', 'MOMENTUM 15M v1 (60-min exit)': 'MM', 'MOMENTUM 15M LONG': 'ML', 'MOMENTUM 15M SHORT': 'MS' };
  var KIND = { ENTRY: 'ENTER', RSI1H_SIGNAL: 'SIGNAL', RSI1H_SKIP: 'SKIP', RSI1H_SCAN: 'SCAN', POC_ORDER: 'ORDER', POC_FILLED: 'FILL',
    POC_MISSED: 'MISS', POC_ORDER_CANCELLED: 'CANCEL', RSI1H_STOP_WIDENED: 'STOP', BREAKEVEN: 'BE', POC_BUILT: 'POC', STARTED: 'START', PARTIAL: 'HALF' };

  // colour follows the book, never its position (six validated slots, site.css --c0..--c5)
  var COLOR = { 'LONG BOOK': 0, 'SHORT BOOK': 4, '1H RSI LONG': 0, '1H RSI SHORT': 1, 'EMA20 LONG': 2, 'EMA20 SHORT': 3,
    '4H RETRACE LONG': 4, '4H RETRACE SHORT': 5, 'FIB 61.8 LONG': 0, 'FIB 61.8 SHORT': 1,
    'FUNDING FLUSH': 5, '4H BREADTH BREAKOUT': 2,       // 16 Dec 2026: the running crypto books, fixed
    'MOMENTUM 15M v1 (60-min exit)': 3, 'MOMENTUM 15M LONG': 3, 'MOMENTUM 15M SHORT': 1 };   // 30 Dec 2026
  // 15 Dec 2026: the NSE 2H RSI books stopped paper trading (their signals continue as alerts)
  function descOf(b) {
    if (BOT === 'nse' && b.state === 'retired' && /^2H RSI/.test(b.name)) return DESC[b.name] + ' (paper trading retired 15 Dec; signals continue as alerts)';
    return DESC[b.name] || '';
  }
  function colorOf(name, i) { return COLOR[name] !== undefined ? COLOR[name] : i % 6; }
  function q(f) { return document.querySelector('[data-f="' + f + '"]'); }
  var cur = BOT === 'nse' ? 'INR' : 'USD';
  var state = { seen: {}, seenCount: 0, first: true, hot: 0, lastLine: null };
  var orb = null, orbX = null;

  function evKey(e) { return [e.time, e.kind, e.symbol, e.value, e.book, e.strategy].join('|'); }
  function kindClass(e) {
    if (e.kind === 'EXIT' || e.kind === 'PARTIAL') return e.value >= 0 ? 'k-exit-win' : 'k-exit-loss';
    if (e.kind === 'ENTRY' || e.kind === 'POC_FILLED') return 'k-entry';
    if (e.kind === 'RSI1H_SIGNAL' || e.kind === 'BREAKEVEN' || e.kind === 'RSI1H_STOP_WIDENED') return 'k-arm';
    if (e.kind.indexOf('POC') === 0 || e.kind === 'RSI1H_SCAN') return 'k-order';
    return 'k-skip';
  }
  function evValue(e) {
    if (e.value === null || e.value === undefined) return e.side || '';
    if (e.kind === 'EXIT' || e.kind === 'PARTIAL') return M.money(e.value, cur, { signed: true });
    if (e.kind === 'RSI1H_SCAN') return e.value + ' coins';
    return M.price(e.value);
  }
  function evTime(t) {
    if (!t) return '--:--';
    return t.slice(0, 10) === M.todayIST() ? M.hhmm(t) : M.dayMonth(t) + ' ' + M.hhmm(t);
  }

  // ---------- header ----------
  function runLine(ok, text) {
    var run = q('run');
    run.classList.toggle('reconnect', !ok);
    q('dot').className = 'dot' + (ok ? '' : ' off');
    q('runtext').textContent = text;
  }
  function chip(events) {
    var e = events.filter(function (x) { return x.kind === 'ENTRY' || x.kind === 'EXIT'; })[0];
    if (!e) return 'Scanning for setups';
    if (e.kind === 'ENTRY') return 'Last entry: ' + M.shortSym(e.symbol) + ' · ' + evTime(e.time) + ' IST';
    return 'Last close: ' + M.shortSym(e.symbol) + ' ' + M.money(e.value, cur, { signed: true }) + ' · ' + evTime(e.time) + ' IST';
  }

  // ---------- sparklines (28 Nov 2026) ----------
  // A tiny SVG line: values -> polyline; colour from a CSS class. Redrawn only when the values change.
  function spark(el, vals, up) {
    if (!el) return;
    var key = vals.map(function (v) { return v.toFixed(2); }).join(',') + (up ? '+' : '-');
    if (el.getAttribute('data-keys') === key) return;
    el.setAttribute('data-keys', key);
    var c = vals.length > 1 ? M.curve(vals, 100, 28, 3) : null;
    el.innerHTML = c ? '<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">' +
      '<polygon class="sp-area" points="0,28 ' + c.line + ' 100,28"/><polyline class="sp-line" points="' + c.line + '"/>' +
      '<circle class="sp-dot" cx="' + c.last[0].toFixed(1) + '" cy="' + c.last[1].toFixed(1) + '" r="2.2"/></svg>' : '';
    el.classList.toggle('down', !up);
  }
  function bookUpnl(b) {
    return M.positions(b).reduce(function (a, p) { return a + (typeof p.unrealised_pnl === 'number' ? p.unrealised_pnl : 0); }, 0);
  }
  function bookCurve(b) {           // closed-trade balances, then the live balance (incl. open trades)
    var v = (b.equity || []).map(function (p) { return p.balance; }).filter(function (x) { return typeof x === 'number'; });
    if (!v.length && typeof b.start_balance === 'number') v.push(b.start_balance);
    if (typeof b.balance === 'number') v.push(b.balance + bookUpnl(b));
    return v;
  }

  // ---------- strategies ----------
  function isRunning(b) { return !b.state || b.state === 'running'; }
  function isCurrent(b) { return isRunning(b) || M.positions(b).length > 0; }   // a paused book stays here until its trades close
  function bookLine(b) {
    var ps = M.positions(b);
    if (b.state === 'paused') return ps.length ? 'Paused · closing ' + M.tradesLabel(ps) : 'Paused · no new trades';
    if (ps.length) return (ps.length > 1 ? 'In ' + ps.length + ' trades: ' : 'In trade: ') + M.tradesLabel(ps);
    var w = b.watch || [];
    if (!w.length) return 'Nothing armed · scanning';
    if (w[0].distance_pct !== undefined) return 'Next: ' + M.shortSym(w[0].symbol) + ' · ' + M.watchNote(w[0]).replace('POC ', '');
    if (w[0].detail !== undefined && w[0].rsi_2h === undefined) return 'Watching ' + b.watch_count + ' ranges';
    if (w[0].kind === 'funding') return 'Funding: ' + w.slice(0, 2).map(function (x) { return M.shortSym(x.symbol) + ' ' + M.watchNote(x).split(' · ')[0]; }).join(' · ');
    if (w[0].kind === 'pullback' || w[0].kind === 'retrace' || w[0].kind === 'fib' || w[0].kind === 'flag') return 'Armed: ' + w.slice(0, 3).map(function (x) { return M.shortSym(x.symbol) + ' ' + x.side; }).join(' · ');
    return 'Armed: ' + w.slice(0, 2).map(function (x) {
      var r = typeof x.rsi_1h === 'number' ? x.rsi_1h : x.rsi_2h;
      return M.shortSym(x.symbol) + ' ' + (typeof r === 'number' ? r.toFixed(1) : '');
    }).join(' · ');
  }
  var bookEls = {};
  function renderBooks(books) {
    var box = q('books'), keep = {};
    if (!box) return;                                // the strategy list is gone: the orb's channels show it
    books.forEach(function (b) { keep[b.name] = 1; });
    Object.keys(bookEls).forEach(function (n) { if (!keep[n]) { bookEls[n].remove(); delete bookEls[n]; } });
    books.forEach(function (b, i) {
      var el = bookEls[b.name];
      if (!el) {
        el = h('div', { class: 'strat bk-' + colorOf(b.name, i) },
          h('div', { class: 'row' },
            h('div', { class: 'who' }, h('div', { class: 'ic ic-' + colorOf(b.name, i), text: ICON[b.name] || b.name.slice(0, 2) }), h('div', { class: 'nm', text: b.name })),
            h('span', { class: 'st' })),
          h('p', { class: 'desc', text: descOf(b) }),
          h('p', { class: 'line' }),
          h('div', { class: 'strat-spark' }),
          h('p', { class: 'bal' }));
        bookEls[b.name] = el;
        box.appendChild(el);
      }
      var nOpen = M.positions(b).length, live = nOpen > 0, paused = b.state === 'paused';
      el.classList.toggle('active', live);
      el.classList.toggle('paused', paused && !live);
      var cv = bookCurve(b), upnl = bookUpnl(b);
      spark(el.querySelector('.strat-spark'), cv, cv[cv.length - 1] >= (b.start_balance || 0));
      el.classList.toggle('winning', live && upnl > 0);
      el.classList.toggle('losing', live && upnl < 0);
      el.querySelector('.st').textContent = live ? (nOpen > 1 ? nOpen + ' trades' : 'In trade') : paused ? 'Paused' : (b.watch_count ? 'Armed' : 'Scanning');
      el.querySelector('.line').textContent = bookLine(b);
      var pnl = b.balance !== null && b.start_balance !== null ? b.balance - b.start_balance : null;
      el.querySelector('.bal').textContent = M.money(b.balance, cur, { compact: true }) + ' (' + M.money(pnl, cur, { signed: true, compact: true }) +
        ') · ' + b.trades + ' trades · ' + b.wins + 'W / ' + b.losses + 'L' + (paused ? '' : ' · watching ' + b.watch_count);
    });
  }

  // ---------- balance by strategy ----------
  // The running strategies' balances add up to the headline balance; colours match the strategy icons.
  function splitBar(box, items, key, total) {
    var sig = items.map(function (it) { return it.b.name + ':' + (it.b[key] || 0).toFixed(2); }).join('|');
    if (box.getAttribute('data-keys') === sig) return;
    var fresh = box.getAttribute('data-keys') === null || box.children.length !== items.length;
    box.setAttribute('data-keys', sig);
    if (fresh) {
      box.textContent = '';
      items.forEach(function (it) { box.appendChild(h('span', { class: 'sw-' + it.c })); });
    }
    items.forEach(function (it, i) {
      var v = Math.max(0, it.b[key] || 0), pc = total ? v / total * 100 : 0, seg = box.children[i];
      seg.style.flexGrow = String(Math.max(pc, 0.5));
      seg.style.flexBasis = '0';
      seg.textContent = pc >= 9 ? Math.round(pc) + '%' : '';
      seg.title = it.b.name + ': ' + M.money(v, cur) + ' (' + pc.toFixed(1) + '%)';
    });
  }
  function renderSplit(d, current) {
    var sec = q('split');
    var items = current.map(function (b, i) { return { b: b, c: colorOf(b.name, i) }; }).filter(function (it) { return isRunning(it.b); });
    sec.hidden = items.length < 2;
    if (sec.hidden) return;
    var now = items.reduce(function (a, it) { return a + (it.b.balance || 0); }, 0);
    var start = items.reduce(function (a, it) { return a + (it.b.start_balance || 0); }, 0);
    q('splitsum').textContent = items.length + ' strategies · ' + M.money(now, cur, { compact: true }) + ' of ' + M.money(start, cur, { compact: true }) + ' start';
    splitBar(q('splitstart'), items, 'start_balance', start);
    splitBar(q('splitnow'), items, 'balance', now);
    var box = q('splitrows');
    var keys = items.map(function (it) { return it.b.name; }).join('|');
    box.setAttribute('data-n', items.length);
    if (box.getAttribute('data-keys') !== keys) {
      box.textContent = '';
      box.setAttribute('data-keys', keys);
      items.forEach(function (it) {
        var sw = h('i', { class: 'sw-' + it.c });
        box.appendChild(h('div', { class: 'split-card', 'data-k': it.b.name },
          h('div', { class: 'nm' }, sw, h('span', { text: it.b.name }), h('span', { class: 'tag', hidden: true })),
          h('div', { class: 'bal' }),
          h('div', { class: 'chg' }),
          h('p', { class: 'meta' }),
          h('div', { class: 'strats' })));
      });
    }
    items.forEach(function (it, i) {
      var b = it.b, el = box.children[i];
      var pnl = (b.balance || 0) - (b.start_balance || 0), pc = b.start_balance ? pnl / b.start_balance * 100 : 0;
      var share = now ? (b.balance || 0) / now * 100 : 0;
      var wr = b.trades ? Math.round(b.wins / b.trades * 100) + '% win rate' : 'no trades yet';
      M.tick(el.querySelector('.bal'), b.balance || 0, function (v) { return M.money(v, cur); });
      var chg = el.querySelector('.chg');
      chg.textContent = M.money(pnl, cur, { signed: true }) + ' (' + M.pct(pc, true) + ')';
      chg.className = 'chg ' + (pnl >= 0 ? 'accent' : 'red');
      var ps = M.positions(b), tag = el.querySelector('.tag');
      tag.hidden = !ps.length;
      if (ps.length) tag.textContent = ps.length > 1 ? ps.length + ' trades' : 'in trade';
      var priced = ps.filter(function (p) { return typeof p.unrealised_pnl === 'number'; });
      var upnl = priced.reduce(function (a, p) { return a + p.unrealised_pnl; }, 0);
      var open = ps.length && priced.length === ps.length
        ? ' · open trade' + (ps.length > 1 ? 's ' : ' ') + M.money(upnl, cur, { signed: true }) : '';
      // 1 Dec 2026: books with trade slots show their cash (balance minus margin in open trades) and slots in use
      var slots = typeof b.max_open === 'number' && typeof b.cash === 'number'
        ? '\nCash ' + M.money(b.cash, cur) + ' · ' + ps.length + ' of ' + b.max_open + ' trade slots in use' : '';
      el.querySelector('.meta').textContent = 'Started ' + M.money(b.start_balance, cur, { compact: true }) + ' · now ' + share.toFixed(1) +
        '% of balance\n' + b.trades + ' trades · ' + b.wins + 'W / ' + b.losses + 'L · ' + wr + open + slots;
      renderStrats(el.querySelector('.strats'), b.strategies);
    });
  }

  // shared books (29 Nov 2026): the book's split by strategy (trades, wins, P&L, open)
  function renderStrats(box, list) {
    box.hidden = !list || !list.length;
    if (box.hidden) return;
    box.textContent = '';
    list.forEach(function (s) {
      var wr = s.trades ? Math.round(s.wins / s.trades * 100) + '%' : '—';
      box.appendChild(h('div', { class: 'st-row' },
        h('span', { class: 'st-n', text: s.name }),
        h('span', { class: 'st-t', text: s.trades + ' trades · ' + s.wins + 'W / ' + s.losses + 'L · ' + wr + (s.open ? ' · ' + s.open + ' open' : '') }),
        h('span', { class: 'st-p ' + (s.pnl > 0 ? 'accent' : s.pnl < 0 ? 'red' : 'muted'), text: M.money(s.pnl, cur, { signed: true }) })));
    });
  }

  // ---------- past strategies (paused / retired) ----------
  // retired shared books (1 Dec 2026): their split by strategy, one line
  function splitText(list) {
    if (!list || !list.length) return '';
    return list.map(function (s) {
      return s.name + ' ' + s.trades + ' trades, ' + M.money(s.pnl, cur, { signed: true });
    }).join(' · ');
  }

  function lastTradeTime(b) {
    var eq = b.equity || [];
    return eq.length > 1 ? eq[eq.length - 1].time : null;
  }
  function renderPast(d) {
    var past = (d.books || []).filter(function (b) { return !isCurrent(b); });
    var sec = q('past');
    var wasHidden = sec.hidden;
    sec.hidden = !past.length;
    if (!past.length) return;
    if (wasHidden && location.hash === '#past') setTimeout(function () { sec.scrollIntoView({ block: 'start' }); }, 50);   // link from the apps page
    var pt = d.past_totals || past.reduce(function (a, b) {
      a.balance += b.balance || 0; a.start_balance += b.start_balance || 0;
      a.trades += b.trades; a.wins += b.wins; a.losses += b.losses; return a;
    }, { balance: 0, start_balance: 0, trades: 0, wins: 0, losses: 0 });
    var pnl = pt.balance - pt.start_balance;
    var sum = q('pastsum');
    sum.textContent = '';
    sum.appendChild(h('span', { text: past.length + (past.length === 1 ? ' strategy · ' : ' strategies · ') + pt.trades + ' trades · ' +
      pt.wins + 'W / ' + pt.losses + 'L · P&L ' }));
    sum.appendChild(h('b', { class: pnl >= 0 ? 'accent' : 'red', text: M.money(pnl, cur, { signed: true }) }));
    var body = q('pastrows'), rows = [];
    past.forEach(function (b) {
      var p = b.balance !== null && b.start_balance !== null ? b.balance - b.start_balance : null;
      var wr = b.trades ? Math.round(b.wins / b.trades * 100) + '%' : '—';
      var last = lastTradeTime(b);
      var ran = (b.since ? M.dayMonth(b.since) : '—') + ' – ' + (last ? M.dayMonth(last) : b.trades ? '—' : 'no trades');
      rows.push(h('tr', null,
        h('th', { scope: 'row' }, h('span', { class: 'pn', text: b.name }), h('span', { class: 'pd', text: descOf(b) }),
          splitText(b.strategies) ? h('span', { class: 'pd', text: splitText(b.strategies) }) : null),
        h('td', { 'data-label': 'Status' }, h('span', { class: 'pill ' + (b.state || 'retired'), text: b.state === 'paused' ? 'Paused' : 'Retired' })),
        h('td', { class: 'num', 'data-label': 'Active', text: ran }),
        h('td', { class: 'num', 'data-label': 'Trades', text: String(b.trades) + (b.trade_unit === 'days' ? ' days' : '') }),
        h('td', { class: 'num', 'data-label': 'Won / lost' }, h('span', { class: 'accent', text: String(b.wins) }), ' / ', h('span', { class: 'red', text: String(b.losses) })),
        h('td', { class: 'num', 'data-label': 'Win rate', text: wr }),
        h('td', { class: 'num ' + (p === null ? '' : p >= 0 ? 'accent' : 'red'), 'data-label': 'P&L', text: M.money(p, cur, { signed: true }) }),
        h('td', { class: 'num', 'data-label': 'Final balance', text: M.money(b.balance, cur) })));
    });
    var keys = rows.map(function (r) { return r.textContent; }).join('|');
    if (body.getAttribute('data-keys') !== keys) {
      body.textContent = '';
      body.setAttribute('data-keys', keys);
      rows.forEach(function (r) { body.appendChild(r); });
    }
  }

  // ---------- watch tiles ----------
  // Every watched instrument gets its turn: the highlight walks across the tiles, then the next page comes in.
  var PIPS = ['var(--warn)', 'var(--accent)', 'var(--blue)', 'var(--violet)', 'var(--red)', 'var(--accent)'];
  var watchAll = [], watchPage = 0;
  function pageSize() {     // one full row of tiles on wide screens, 3 rows (6 tiles) on phones
    var cols = (getComputedStyle(q('watch')).gridTemplateColumns || '').split(' ').filter(Boolean).length || 2;
    return cols >= 4 ? cols : cols * 3;
  }
  function renderWatch(books) {
    watchAll = M.topWatch(books, 1000);
    if (!q('watch')) { q('watching').textContent = 'Watching ' + watchAll.length; return; }
    var pages = Math.max(1, Math.ceil(watchAll.length / pageSize()));
    if (watchPage >= pages) watchPage = 0;
    drawWatch();
  }
  function drawWatch() {
    var ps = pageSize(), n = watchAll.length, from = Math.min(watchPage * ps, Math.max(0, n - 1)), top = watchAll.slice(from, from + ps);
    q('watching').textContent = 'Watching ' + n + (n > ps ? ' · ' + (from + 1) + '–' + (from + top.length) : '');
    var box = q('watch');
    var keys = top.map(function (t) { return t.w.symbol + t.w.side; }).join(',');
    if (box.getAttribute('data-keys') === keys) {
      top.forEach(function (t, i) { var c = box.children[i] && box.children[i].querySelector('.nt'); if (c) c.textContent = M.watchNote(t.w); });
      return;
    }
    var old = {};
    Array.prototype.forEach.call(box.children, function (c) { old[c.getAttribute('data-k')] = 1; });
    box.textContent = '';
    box.setAttribute('data-keys', keys);
    if (!top.length) { box.appendChild(h('p', { class: 'watch-empty', text: 'Nothing armed right now.' })); return; }
    top.forEach(function (t, i) {
      var k = t.w.symbol + t.w.side;
      var pip = h('span', { class: 'pip' });
      pip.style.background = PIPS[(from + i) % PIPS.length];
      box.appendChild(h('div', { class: 'watch' + (old[k] || state.first ? '' : ' new'), 'data-k': k, title: t.book },
        h('div', { class: 'row' }, h('span', { class: 'sym', text: M.shortSym(t.w.symbol) }), pip),
        h('div', { class: 'nt', text: M.watchNote(t.w) })));
    });
  }
  function cycleHot() {
    if (document.hidden || !q('watch')) return;
    var tiles = q('watch').querySelectorAll('.watch');
    if (state.hot >= tiles.length) {                 // walked past the last tile: next page
      state.hot = 0;
      var pages = Math.ceil(watchAll.length / pageSize());
      if (pages > 1) { watchPage = (watchPage + 1) % pages; drawWatch(); tiles = q('watch').querySelectorAll('.watch'); }
    }
    tiles.forEach(function (t, i) { t.classList.toggle('hot', i === state.hot); });
    state.hot++;
  }

  // ---------- scanning orb ----------
  function scanUniverse(books, events) {
    var scan = events.filter(function (e) { return e.kind === 'RSI1H_SCAN' && e.value; })[0];
    if (scan) return Math.round(scan.value);
    return books.reduce(function (m, b) { return Math.max(m, b.watch_count || 0); }, 0);
  }
  function renderOrb(d, books, events) {
    if (orbX) { renderOrbX(d, books, events); return; }
    if (!orb) return;
    var botUp = d.status === 'active', marketOpen = BOT !== 'nse' || M.nseMarketOpen();
    var scanning = botUp && marketOpen;
    var sc = d.scan || {};
    var syms = [], seen = {}, hot = [], hseen = {};
    function add(s) { s = M.shortSym(s || ''); if (s && !seen[s]) { seen[s] = 1; syms.push(s); } }
    function addHot(s) { s = M.shortSym(s || ''); if (s && !hseen[s]) { hseen[s] = 1; hot.push(s); } }
    (sc.universe || []).forEach(add);
    books.forEach(function (b) {
      (b.watch || []).forEach(function (w) { add(w.symbol); addHot(w.symbol); });
      M.positions(b).forEach(function (p) { add(p.symbol); addHot(p.symbol); });
    });
    if (!(sc.universe || []).length) events.forEach(function (e) { add(e.symbol); });
    var n = sc.count || (sc.universe || []).length || scanUniverse(books, events);
    var rings = books.map(function (b, i) {
      return { name: b.name, c: colorOf(b.name, i), trades: M.positions(b).map(function (p) {
        var pm = typeof p.pnl_pct_margin === 'number' ? p.pnl_pct_margin : null;
        return { sym: M.shortSym(p.symbol), pnl: p.unrealised_pnl || 0, pm: pm || 0,
          label: typeof p.unrealised_pnl === 'number' ? M.money(p.unrealised_pnl, cur, { signed: true }) + (pm !== null ? ' · ' + mpct(pm) : '') : '' };
      }) };
    });
    // mood: today's realised P&L + open trades, as a share of the running books' start; ±5% maps to ±1
    var start = books.reduce(function (a, b) { return a + (b.start_balance || 0); }, 0), day = M.todayIST(), today = 0;
    books.forEach(function (b) {
      (b.equity || []).forEach(function (p) { if (p.time && p.time.slice(0, 10) === day && typeof p.pnl === 'number') today += p.pnl; });
      today += bookUpnl(b);
    });
    orb.update({ running: scanning, symbols: syms, hot: hot, count: n, books: rings, mood: start ? today / start * 20 : 0 });
    q('orbdot').className = 'dot' + (scanning ? '' : ' off');
    q('orbtext').textContent = scanning
      ? 'Scanning ' + (n ? n + ' instruments' : 'the market') + ' for opportunities'
      : !botUp ? 'Resting · bot ' + d.status
      : 'Resting · NSE market closed · opens 09:15 IST (Mon–Fri)';
    var w = watchAll.length, sub = [];
    if (sc.last_full) sub.push((scanning ? 'Full scan hourly · last ' : 'Last full scan ') +
      (sc.last_full.slice(0, 10) === M.todayIST() ? '' : M.dayMonth(sc.last_full) + ' ') + M.hhmm(sc.last_full) + ' IST');
    if (scanning && w) sub.push(w + ' on watch');
    q('orbsub').textContent = sub.join(' · ');
  }

  // ---------- the orb (28 Nov 2026): strategy channels in -> orb ----------
  var chanEls = null;                                   // orb channel cards in book order (left and right columns)
  var ringC = {};                                        // strategy -> colour slot, for the orb's entry flashes
  function oxSpark(vals) {
    var c = vals.length > 1 ? M.curve(vals, 100, 22, 2) : null;
    return c ? '<svg viewBox="0 0 100 22" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,22 ' + c.line + ' 100,22"/><polyline points="' + c.line + '"/></svg>' : '';
  }
  function renderOrbX(d, books, events) {
    var botUp = d.status === 'active', marketOpen = BOT !== 'nse' || M.nseMarketOpen(), scanning = botUp && marketOpen;
    var sc = d.scan || {}, uni = (sc.universe || []).map(M.shortSym);
    var hot = {}, open = [], armed = 0, nOpen = 0;
    books.forEach(function (b, i) {
      armed += b.watch_count || 0;
      ringC[b.name] = colorOf(b.name, i);
      (b.watch || []).forEach(function (w) { hot[M.shortSym(w.symbol)] = colorOf(b.name, i); });
      M.positions(b).forEach(function (p) {
        nOpen++;
        open.push({ s: M.shortSym(p.symbol), b: colorOf(b.name, i), pnl: p.unrealised_pnl || 0, pm: p.pnl_pct_margin || 0,
          label: typeof p.unrealised_pnl === 'number' ? M.money(p.unrealised_pnl, cur, { signed: true }) : '' });
      });
    });
    var start = books.reduce(function (a, b) { return a + (b.start_balance || 0); }, 0), day = M.todayIST(), today = 0;
    books.forEach(function (b) {
      (b.equity || []).forEach(function (p) { if (p.time && p.time.slice(0, 10) === day && typeof p.pnl === 'number') today += p.pnl; });
      today += bookUpnl(b);
    });
    var mood = start ? Math.max(-1, Math.min(1, today / start * 20)) : 0;
    orbX.update({ running: scanning, universe: uni, hot: hot, open: open, mood: mood });
    setFace(scanning, nOpen, armed);
    var n = sc.count || uni.length;
    var what = BOT === 'nse' ? ' futures' : ' coins';
    q('orbdot').className = 'dot' + (scanning ? '' : ' off');
    q('orbtext').textContent = scanning ? 'Scanning ' + (n ? n + what : 'the market') + ' for opportunities'
      : !botUp ? 'Resting · bot ' + d.status : 'Resting · NSE market closed · opens 09:15 IST (Mon–Fri)';
    q('orbsub').textContent = sc.last_full ? ' · full scan hourly · last ' + M.hhmm(sc.last_full) + ' IST' : '';
    var head = q('orbhead');
    head.textContent = '';
    head.appendChild(h('b', { text: String(armed) })); head.appendChild(document.createTextNode(' armed · '));
    head.appendChild(h('b', { text: String(nOpen) })); head.appendChild(document.createTextNode(' in trade · mood '));
    head.appendChild(h('span', { class: mood >= 0 ? 'ox-up' : 'ox-down', text: mood >= 0 ? 'risk-on' : 'defensive' }));

    // channels: one per running strategy
    // 16 Dec 2026: alternate left / right of the orb (1st left, 2nd right, ...) so the pairs face each other
    var box = document.querySelector('[data-o="chans"]'), boxR = document.querySelector('[data-o="chansR"]') || box;
    var keys = books.map(function (b) { return b.name; }).join('|');
    if (box.getAttribute('data-keys') !== keys || !chanEls) {
      box.setAttribute('data-keys', keys); box.textContent = ''; if (boxR !== box) boxR.textContent = '';
      chanEls = [];
      books.forEach(function (b, i) {
        var el = h('div', { class: 'ox-chan', 'data-c': String(colorOf(b.name, i)) },
          h('div', { class: 'r1' }, h('span', { class: 'nm' }, h('i', { class: 'oi', 'aria-hidden': 'true', text: ICON[b.name] || b.name.slice(0, 2) }), b.name), h('span', { class: 'st' })),
          h('div', { class: 'sp' }),
          h('div', { class: 'r2' }, h('span', { class: 'bl' }), h('span', { class: 'ch' })),
          h('div', { class: 'sb' }),
          h('div', { class: 'sx' }),
          h('div', { class: 'nt' }));
        el.style.setProperty('--bk', 'var(--c' + colorOf(b.name, i) + ')');
        (i % 2 ? boxR : box).appendChild(el); chanEls.push(el);
      });
    }
    books.forEach(function (b, i) {
      var el = chanEls[i], ps = M.positions(b), live = ps.length > 0, u = bookUpnl(b), bal = (b.balance || 0) + u, chg = bal - (b.start_balance || 0);
      el.classList.toggle('live', live);
      el.querySelector('.st').textContent = live ? 'IN TRADE ×' + ps.length : b.watch_count ? 'ARMED ' + b.watch_count : 'SCANNING';
      el.querySelector('.bl').textContent = M.money(bal, cur);
      var ch = el.querySelector('.ch');
      ch.textContent = M.money(chg, cur, { signed: true }) + ' · ' + mpct(b.start_balance ? chg / b.start_balance * 100 : 0);
      ch.className = 'ch ' + (chg >= 0 ? 'ox-up' : 'ox-down');
      el.querySelector('.sb').textContent = b.trades + ' trades · ' + b.wins + 'W/' + b.losses + 'L' + (live ? ' · ' + ps.map(function (p) { return M.shortSym(p.symbol); }).join(' ') : '');
      var sp = el.querySelector('.sp'), cv = bookCurve(b), sk = cv.map(function (v) { return v.toFixed(2); }).join(',');
      if (sp.getAttribute('data-keys') !== sk) { sp.setAttribute('data-keys', sk); sp.innerHTML = oxSpark(cv); }
      var sx = el.querySelector('.sx'), st = b.stats;       // 30 Dec 2026: MOMENTUM 15M LONG / SHORT stats
      sx.hidden = !st;
      if (st) {
        sx.textContent = 'win ' + (st.win_pct === null ? '—' : st.win_pct.toFixed(0) + '%') +
          ' · avg ' + (st.avg_net_pct === null ? '—' : M.pct(st.avg_net_pct, true)) +
          ' · max DD ' + (typeof st.max_dd_pct === 'number' ? st.max_dd_pct.toFixed(1) + '%' : '—') +
          ' · funding ' + (typeof st.funding_total === 'number' ? M.money(-st.funding_total, cur, { signed: true }) : '—');
        sx.title = 'Win rate, average net % of margin per trade, max drawdown of the closed-trade balance, funding received (+) / paid (−)';
      }
      var nt = el.querySelector('.nt');                     // 16 Dec 2026: the book's own note (FLUSH / BREADTH)
      nt.textContent = b.note || '';
      nt.hidden = !b.note;
    });

  }

  // ---------- the bot's face: its mood follows what the bot is doing (28 Nov 2026) ----------
  // Asleep while the bot is stopped or the market is closed. Awake it takes turns: searching with a magnifying glass
  // (the scan), looking around, and thinking (more often while it holds trades or has coins armed).
  var face = { awake: null, i: 0, timer: 0, busy: 0 };
  var FACE_CYCLE = ['scan', 'look', 'scan', 'think'];
  function faceSet(mode) {
    var el = q('face');
    if (!el) return;
    ['scan', 'look', 'think', 'sleep'].forEach(function (m) { el.classList.toggle('m-' + m, m === mode); });
  }
  function faceStep() {
    if (!face.awake) return;
    var mode = FACE_CYCLE[face.i++ % FACE_CYCLE.length];
    if (mode === 'think' && !face.busy && Math.random() < 0.5) mode = 'look';
    faceSet(mode);
    face.timer = setTimeout(faceStep, mode === 'scan' ? 7000 : 4500);
  }
  function setFace(awake, nOpen, armed) {
    face.busy = nOpen + (armed ? 1 : 0);
    if (awake === face.awake) return;
    face.awake = awake;
    clearTimeout(face.timer);
    if (awake && !M.reduced()) faceStep(); else faceSet(awake ? 'scan' : 'sleep');
  }

  // ---------- open trades ----------
  function renderTrades(books, events) {
    var open = [];                                   // every open trade: {b: book, p: position, k: key}
    books.forEach(function (b) {
      M.positions(b).forEach(function (p) { open.push({ b: b, p: p, k: b.name + '|' + p.symbol }); });
    });
    var badge = q('openbadge');
    badge.textContent = open.length ? open.length + ' open' : 'Flat';
    badge.classList.toggle('flat', !open.length);
    var box = q('trades-open');
    var keys = open.map(function (o) { return o.k; }).join(',');
    if (box.getAttribute('data-keys') !== keys) {
      box.textContent = '';
      box.setAttribute('data-keys', keys);
      if (!open.length) box.appendChild(h('p', { class: 'flat-msg', text: 'No open trade. The bot is flat and scanning.' }));
      open.forEach(function (o) {
        box.appendChild(h('div', { class: 'trade', 'data-key': o.k },
          h('div', { class: 'head' }, h('span', { class: 'sym' }), h('span', { class: 'side' }), h('span', { class: 'pnl' })),
          h('div', { class: 'tbar', 'aria-hidden': 'true' },
            h('div', { class: 'tb-track' }, h('i', { class: 'tb-fill' }), h('i', { class: 'tb-stop' }), h('i', { class: 'tb-entry' }), h('i', { class: 'tb-now' })),
            h('div', { class: 'tb-lab' }, h('span', { class: 'l-stop' }), h('span', { class: 'l-entry', text: 'entry' }), h('span', { class: 'l-now' }))),
          h('dl', null,
            h('dt', { text: 'Strategy' }), h('dd', { 'data-x': 'book' }),
            h('dt', { text: 'Entry' }), h('dd', { 'data-x': 'entry' }),
            h('dt', { text: 'Now' }), h('dd', { 'data-x': 'now' }),
            h('dt', { text: 'Stop' }), h('dd', { 'data-x': 'stop' }),
            h('dt', { text: 'Hard stop', 'data-x': 'hard-t' }), h('dd', { 'data-x': 'hard' }),
            h('dt', { text: 'Size' }), h('dd', { 'data-x': 'size' }),
            h('dt', { text: 'Liquidation', 'data-x': 'liq-t' }), h('dd', { 'data-x': 'liq' }),
            h('dt', { text: 'If stopped', 'data-x': 'loss-t' }), h('dd', { 'data-x': 'loss' }),
            h('dt', { text: 'Exit', 'data-x': 'exit-t' }), h('dd', { 'data-x': 'exit' })),
          h('p', { class: 'mg', title: 'Margin', 'data-x': 'margin' })));
      });
    }
    open.forEach(function (o) {
      var b = o.b, p = o.p, el = null;
      for (var i = 0; i < box.children.length; i++) {
        if (box.children[i].getAttribute('data-key') === o.k) { el = box.children[i]; break; }
      }
      if (!el) return;
      el.querySelector('.sym').textContent = M.shortSym(p.symbol);
      el.querySelector('.side').textContent = p.side || '';
      var pnlEl = el.querySelector('.pnl');
      if (p.unrealised_pnl === null || p.unrealised_pnl === undefined) {
        pnlEl.textContent = 'open';
        pnlEl.className = 'pnl muted';
      } else {
        var pc = p.mark_price && p.entry ? (p.side === 'long' ? p.mark_price / p.entry - 1 : 1 - p.mark_price / p.entry) * 100 : null;
        var pm = typeof p.pnl_pct_margin === 'number' ? p.pnl_pct_margin : null;   // crypto: return on the margin used
        M.tick(pnlEl, p.unrealised_pnl, function (v) {
          return M.money(v, cur, { signed: true }) + (pm !== null ? ' · ' + mpct(pm)
            : pc === null ? '' : ' · ' + M.pct(pc, true));
        });
        pnlEl.className = 'pnl ' + (p.unrealised_pnl >= 0 ? 'accent' : 'red');
      }
      tradeBar(el, p);
      el.querySelector('[data-x="book"]').textContent = b.name + (p.strategy && p.strategy !== b.name ? ' · ' + p.strategy : '') + (p.tag ? ' · ' + p.tag : '') + ' · since ' + evTime(p.opened_at) + ' IST';
      el.querySelector('[data-x="entry"]').textContent = M.price(p.entry);
      el.querySelector('[data-x="now"]').textContent = p.mark_price === null || p.mark_price === undefined ? '— (waiting for the live price)'
        : M.price(p.mark_price) + (typeof p.price_move_pct === 'number' ? ' (price ' + M.pct(p.price_move_pct, true) + ')' : '');
      // stop: its price distance from the entry and, for crypto, what filling it means on the margin (fees incl.)
      var sp = p.entry && p.stop ? (Math.abs(p.stop / p.entry - 1) * 100).toFixed(2) + '%' : null;
      var sm = typeof p.stop_pct_margin === 'number' ? p.stop_pct_margin : null;
      // EMA20 PULLBACK: until breakeven the nearer stop is a 5m close beyond a level (close_stop); the hard stop then
      // gets its own row. The API's stop_price_pct / stop_pct_margin are for close_stop in that case.
      // 1H BREAKOUT (29 Nov 2026): the same, but only the distance is published (close_stop_pct), not the level
      var cp = typeof p.close_stop_pct === 'number';
      var cs = typeof p.close_stop === 'number' || cp;
      if (cs && typeof p.stop_price_pct === 'number') sp = p.stop_price_pct.toFixed(2) + '%';
      var where = p.side === 'long' ? 'below ' : 'above ';
      el.querySelector('[data-x="stop"]').textContent = cp
        ? (sp || '') + (sm === null ? '' : ' · ' + mpct(sm) + (sm > 0 ? ' locked' : ''))      // distance only, no level
        : (cs ? 'close ' + where + M.price(p.close_stop) : M.price(p.stop)) + (sp === null ? '' : sm === null ? ' (' + sp + ')'
          : ' (price ' + sp + ' · ' + mpct(sm) + (sm > 0 ? ' locked' : '') + ')');
      if (p.trail_rule === '15m') {                      // 18 Dec 2026: SNAP-BACK 3% follows each 15m candle
        el.querySelector('[data-x="stop"]').textContent += ' · trailing (15m candles)';
      }
      if (typeof p.active_stop === 'number') {           // 30 Dec 2026: MOMENTUM 15M LONG / SHORT
        el.querySelector('[data-x="stop"]').textContent = M.price(p.stop) + (p.breakeven_at ? ' (breakeven)' : '') +
          (typeof p.trail === 'number' ? ' · trail ' + M.price(p.trail) : '') +
          ' · active: ' + (p.active_kind === 'TRAIL' ? 'trail' : p.breakeven_at ? 'breakeven' : 'stop') + ' ' + M.price(p.active_stop) +
          (p.entry ? ' (' + M.pct((p.active_stop / p.entry - 1) * 100 * (p.side === 'short' ? -1 : 1), true) + ')' : '');
      }
      if (p.trail_on) {                                  // 17 Dec 2026: FUNDING FLUSH profit trail
        el.querySelector('[data-x="stop"]').textContent += ' · trail on' +
          (typeof p.locked_pct === 'number' ? ', locks ' + M.pct(p.locked_pct, true) : '');
      }
      el.querySelector('[data-x="hard-t"]').hidden = el.querySelector('[data-x="hard"]').hidden = !cs;
      el.querySelector('[data-x="hard"]').textContent = cs ? M.price(p.stop) +
        (p.entry ? ' (' + (Math.abs(p.stop / p.entry - 1) * 100).toFixed(2) + '%)' : '') : '';
      el.querySelector('[data-x="size"]').textContent = typeof p.qty === 'number'
        ? M.price(p.qty) + ' ' + M.shortSym(p.symbol) : M.price(p.size) + (BOT === 'nse' ? ' qty' : ' units');
      // liquidation price and the loss if the current stop fills (% of the strategy's balance); hidden when unknown
      var liq = typeof p.liq_price === 'number', loss = typeof p.loss_pct === 'number';
      el.querySelector('[data-x="liq-t"]').hidden = el.querySelector('[data-x="liq"]').hidden = !liq;
      el.querySelector('[data-x="liq"]').textContent = liq ? M.price(p.liq_price) +
        (p.entry ? ' (' + (Math.abs(p.liq_price / p.entry - 1) * 100).toFixed(2) + '%)' : '') : '';
      el.querySelector('[data-x="loss-t"]').hidden = el.querySelector('[data-x="loss"]').hidden = !loss;
      el.querySelector('[data-x="loss"]').textContent = !loss ? '' : p.loss_pct > 0
        ? '−' + p.loss_pct.toFixed(1) + '% of book' : '+' + (-p.loss_pct).toFixed(1) + '% of book locked in';
      // 16 Dec 2026: FUNDING FLUSH exits by a set time; 4H BREADTH BREAKOUT closes half at +2.5R
      var ex = typeof p.time_left_h === 'number'          // 30 Dec 2026: MOMENTUM 15M LONG / SHORT, 72 h limit
        ? Math.floor(p.time_left_h) + 'h ' + Math.round((p.time_left_h % 1) * 60) + 'm left · by ' + M.dayMonth(p.exit_by) + ' ' + M.hhmm(p.exit_by) + ' IST'
        : p.exit_by ? 'by ' + M.hhmm(p.exit_by) + ' IST' : p.half_closed
        ? 'half closed · ' + M.money(p.realised_pnl || 0, cur, { signed: true }) + ' banked' : '';
      el.querySelector('[data-x="exit-t"]').hidden = el.querySelector('[data-x="exit"]').hidden = !ex;
      el.querySelector('[data-x="exit"]').textContent = ex;
      var mg = el.querySelector('[data-x="margin"]');            // margin the position ties up, bottom right
      mg.hidden = typeof p.margin !== 'number';
      mg.textContent = '';
      if (typeof p.margin === 'number') {                // 17 Dec 2026: labelled
        mg.appendChild(h('span', { class: 'mg-k', text: 'Margin ' }));
        mg.appendChild(document.createTextNode(M.money(p.margin, cur)));
      }
      mg.setAttribute('aria-label', mg.textContent);
    });
  }

  // 6 Dec 2026, crypto: stop -> entry -> target in R (stop = -1R, entry = 0, target = its R). The left end always means
  // losing and the right end winning, for longs and shorts alike. Every level comes from the API (no strategy here).
  // 8 Dec 2026, NSE: the same bar on the spot levels. A trend-day trade has no target: the right end is the 3R trail
  // start (best_r + 1 once the trade has been past 3R), with a BE tick at be_at_r; a trade with a target keeps it.
  // 8 Dec 2026, crypto NSE4 books: the same trail-start / BE / trail-stop rules whenever the API sends trail_from_r /
  // be_at_r / loss_at_stop_pct (no square-off there: 24/7).
  function rBar(el, p) {
    var bar = el.querySelector('.rbar');
    var nse = BOT === 'nse';
    var r = p.r, entry = nse && typeof p.spot_entry === 'number' ? p.spot_entry : p.entry, now = p.mark_price;
    var hasT = typeof p.target === 'number';
    var ok = [r, entry, now, p.orig_stop, p.stop].every(function (v) { return typeof v === 'number'; }) && r > 0 &&
      (hasT || typeof p.trail_from_r === 'number');
    if (!ok) { if (bar) bar.hidden = true; return false; }
    if (!bar) {
      bar = h('div', { class: 'rbar' },
        h('div', { class: 'rb-cap', 'aria-hidden': 'true' }, h('span', { text: '← loss side' }), h('span', { class: 'rb-dir' }),
          h('span', { text: 'profit side →' })),
        h('div', { class: 'rb-nowrow' }, h('span', { class: 'rb-nowlab' })),
        h('div', { class: 'rb-track', 'aria-hidden': 'true' }, h('i', { class: 'rb-zone loss' }), h('i', { class: 'rb-zone win' }),
          h('i', { class: 'rb-fill' }), h('i', { class: 'rb-tick t-stop' }), h('i', { class: 'rb-tick t-entry' }),
          h('i', { class: 'rb-tick t-be' }), h('i', { class: 'rb-tick t-target' }), h('i', { class: 'rb-tick t-trail' }),
          h('i', { class: 'rb-dot' })),
        h('div', { class: 'rb-marks' },
          h('div', { class: 'rb-m m-stop' }, h('b', { text: 'STOP' }), h('span'), h('span', { class: 'pc' })),
          h('div', { class: 'rb-m m-entry' }, h('b', { text: 'ENTRY' }), h('span'), h('span', { class: 'pc' })),
          h('div', { class: 'rb-m m-be' }, h('b', { text: 'BE' })),
          h('div', { class: 'rb-m m-trail' }, h('b', { text: 'TRAIL STOP' }), h('span'), h('span', { class: 'pc' })),
          h('div', { class: 'rb-m m-target' }, h('b', { text: 'TARGET' }), h('span'), h('span', { class: 'pc' }))),
        h('p', { class: 'rb-dist' }));
      var old = el.querySelector('.tbar');
      old.parentNode.insertBefore(bar, old.nextSibling);
    }
    bar.hidden = false;
    var d = p.side === 'short' ? -1 : 1;
    function R(v) { return (v - entry) * d / r; }
    var best = typeof p.best_r === 'number' ? p.best_r : 0;
    var trailStart = !hasT && typeof p.trail_from_r === 'number' ? p.trail_from_r : null;
    var sR = -1, nR = R(now), cR = R(p.stop);
    var tR = hasT ? R(p.target) : trailStart;                    // the green right-hand marker
    var end = hasT ? tR : Math.max(trailStart, best > trailStart ? best + 1 : 0);
    var be = typeof p.be_at_r === 'number' && p.be_at_r > 0 && p.be_at_r < tR ? p.be_at_r : null;
    var moved = nse ? !!p.trail_moved : !!p.trail_moved && cR > sR;
    var atBE = moved && Math.abs(p.stop - entry) < (p.tick || 1e-9) / 2;
    var lo = Math.min(sR, nR), hi = Math.max(end, nR, 0.5);
    function f(v) { return (v - lo) / (hi - lo) * 100; }
    function pos(node, v) { node.style.left = f(v).toFixed(2) + '%'; }
    function span(node, a, b) { node.style.left = f(Math.min(a, b)).toFixed(2) + '%'; node.style.width = (Math.abs(b - a) / (hi - lo) * 100).toFixed(2) + '%'; }
    function sR1(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + 'R'; }
    function book(v) { return typeof v === 'number' ? (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1) + '% of book' : ''; }
    var dec = nse && p.tick ? Math.max(0, Math.min(4, Math.round(-Math.log10(p.tick) + 0.49))) : null;
    function px(v) {                                             // NSE: prices to the contract's tick size
      if (dec === null || typeof v !== 'number') return M.price(v);
      return v.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    }
    bar.querySelector('.rb-dir').textContent = d > 0 ? 'price rising = moving right (long)' : 'price falling = moving right (short)';
    span(bar.querySelector('.rb-zone.loss'), sR, 0);
    span(bar.querySelector('.rb-zone.win'), 0, hasT ? tR : hi);
    var up = nR >= 0, fill = bar.querySelector('.rb-fill');
    span(fill, 0, nR);
    fill.className = 'rb-fill ' + (up ? 'up' : 'down');
    pos(bar.querySelector('.t-stop'), sR);
    bar.querySelector('.t-stop').classList.toggle('off', moved);
    pos(bar.querySelector('.t-entry'), 0);
    var tb = bar.querySelector('.t-be');
    tb.hidden = be === null || moved;                            // once the stop has moved, breakeven has happened
    if (be !== null) pos(tb, be);
    pos(bar.querySelector('.t-target'), tR);
    var tt = bar.querySelector('.t-trail');
    tt.hidden = !moved;
    if (moved) pos(tt, cR);
    var dot = bar.querySelector('.rb-dot');
    pos(dot, nR);
    dot.className = 'rb-dot ' + (up ? 'up' : 'down');
    var nl = bar.querySelector('.rb-nowlab');
    nl.textContent = 'NOW ' + px(now) + ' (' + sR1(nR) + ')';
    nl.className = 'rb-nowlab ' + (up ? 'accent' : 'red');
    var NW = nl.parentNode.clientWidth, nx = f(nR) / 100 * NW, nw = nl.offsetWidth;   // over the dot, kept inside
    nl.style.left = Math.max(0, Math.min(nx - nw / 2, NW - nw)).toFixed(1) + 'px';
    // marks under the track: label, price, % of book; a mark that would overlap its left neighbour drops a row
    var ms = bar.querySelector('.m-stop'), me = bar.querySelector('.m-entry'), mt = bar.querySelector('.m-target'),
      mr = bar.querySelector('.m-trail'), mb = bar.querySelector('.m-be');
    var origLoss = typeof p.orig_loss_pct === 'number' ? p.orig_loss_pct : null;
    var nowLoss = typeof p.loss_at_stop_pct === 'number' ? p.loss_at_stop_pct : null;
    ms.children[1].textContent = px(p.orig_stop);
    ms.children[2].textContent = book(moved || nowLoss === null ? (origLoss === null ? null : -origLoss) : -nowLoss);
    ms.classList.toggle('off', moved);
    // stop at breakeven: one ENTRY = STOP mark (with the loss if it fills) instead of a BREAKEVEN mark on top of ENTRY
    me.children[0].textContent = atBE ? 'ENTRY = STOP (BE)' : 'ENTRY';
    me.children[1].textContent = px(entry);
    me.children[2].textContent = atBE && nowLoss !== null ? book(-nowLoss) : '';
    mb.hidden = be === null || moved;
    mt.children[0].textContent = hasT ? 'TARGET' : trailStart + 'R · TRAIL STARTS';
    mt.children[1].textContent = px(hasT ? p.target : p.trail_start_price);
    mt.children[2].textContent = book(hasT ? p.target_pct : p.trail_start_pct);
    mr.hidden = !moved || atBE;
    if (moved && !atBE) {
      mr.children[0].textContent = 'TRAIL STOP';
      mr.children[1].textContent = px(p.stop);
      mr.children[2].textContent = nowLoss === null ? '' : book(-nowLoss);
    }
    // label rows: each mark goes on the first of up to 3 rows where it starts >= 8px right of that row's last mark
    // (none free: the row whose last mark ends furthest left); the box grows 46px per row used
    var box = bar.querySelector('.rb-marks'), W = box.clientWidth, rows = [-1e9, -1e9, -1e9], used = 1;
    [[ms, sR], [me, 0], [mb, be], [mr, cR], [mt, tR]].filter(function (m) { return !m[0].hidden; })
      .sort(function (a, b) { return a[1] - b[1]; })
      .forEach(function (m) {
        var node = m[0], x = f(m[1]) / 100 * W, w = node.offsetWidth;
        var al = x < w / 2 ? 0 : x > W - w / 2 ? 1 : 0.5;          // ends: aligned to the edge, else centred
        node.style.left = (x / (W || 1) * 100).toFixed(2) + '%';
        node.style.transform = 'translateX(' + (-al * 100) + '%)';
        node.style.textAlign = al === 0 ? 'left' : al === 1 ? 'right' : 'center';
        var left = x - al * w, row = -1;
        for (var i = 0; i < rows.length && row < 0; i++) if (left >= rows[i] + 8) row = i;
        if (row < 0) row = rows.indexOf(Math.min.apply(null, rows));
        rows[row] = Math.max(rows[row], left + w);
        node.style.top = row * 46 + 'px';
        used = Math.max(used, row + 1);
      });
    box.style.height = used * 46 + 'px';
    var toStop = Math.max(nR - cR, 0).toFixed(1) + 'R to stop';
    // 16 Dec 2026: the newer NSE books have neither a target nor the 3R trail: they show their exit time instead
    var exitTxt = p.exit_by
      ? 'exits ' + (p.exit_by.slice(0, 10) !== String(p.opened_at || '').slice(0, 10) ? M.dayMonth(p.exit_by) + ' ' : '') + p.exit_by.slice(11, 16)
      : 'square-off 15:15';
    bar.querySelector('.rb-dist').textContent = 'Distance: ' + toStop + (hasT
      ? ' · ' + Math.max(tR - nR, 0).toFixed(1) + 'R to target'
      : trailStart !== null ? ' · ' + (best >= trailStart ? 'trailing' : Math.max(trailStart - nR, 0).toFixed(1) + 'R to trail start') : '') +
      (nse ? ' · ' + exitTxt : '');
    return true;
  }

  // stop -> entry -> now on one line: how far the trade has gone, and how close it is to its stop
  function tradeBar(el, p) {
    var bar = el.querySelector('.tbar');
    if (rBar(el, p)) { bar.hidden = true; return; }
    var stop = typeof p.active_stop === 'number' ? p.active_stop : typeof p.close_stop === 'number' ? p.close_stop
      : typeof p.close_stop_pct === 'number' && p.entry ? p.entry * (1 - (p.side === 'short' ? -1 : 1) * p.close_stop_pct / 100)
      : p.stop, now = p.mark_price, entry = p.entry;
    if (typeof stop !== 'number' || typeof now !== 'number' || typeof entry !== 'number' || !entry) { bar.hidden = true; return; }
    bar.hidden = false;
    var d = p.side === 'short' ? -1 : 1;                // left = against the trade, right = in its favour
    function x(v) { return (v / entry - 1) * 100 * d; }
    var xs = x(stop), xn = x(now), lo = Math.min(xs, 0, xn), hi = Math.max(xs, 0, xn);
    var span = Math.max(hi - lo, 0.2), pad = span * 0.12;
    lo -= pad; hi += pad;
    function at(v) { return ((v - lo) / (hi - lo) * 100).toFixed(2) + '%'; }
    function lab(node, v) {                             // keep labels inside the bar at the ends
      var f = (v - lo) / (hi - lo) * 100;
      node.style.left = f.toFixed(2) + '%';
      node.style.transform = f < 12 ? 'none' : f > 88 ? 'translateX(-100%)' : 'translateX(-50%)';
      return f;
    }
    var fill = el.querySelector('.tb-fill'), up = xn >= 0;
    fill.style.left = at(Math.min(0, xn)); fill.style.width = (Math.abs(xn) / (hi - lo) * 100).toFixed(2) + '%';
    fill.className = 'tb-fill ' + (up ? 'up' : 'down');
    el.querySelector('.tb-stop').style.left = at(xs);
    el.querySelector('.tb-stop').className = 'tb-stop' + (xs >= 0 ? ' locked' : '');
    el.querySelector('.tb-entry').style.left = at(0);
    var nw = el.querySelector('.tb-now');
    nw.style.left = at(xn); nw.className = 'tb-now ' + (up ? 'up' : 'down');
    var room = Math.abs(xn - xs);
    var ls = el.querySelector('.l-stop'), ln = el.querySelector('.l-now');
    ls.textContent = xs >= 0 ? 'stop · locked' : 'stop';
    var fs = lab(ls, xs), le = el.querySelector('.l-entry'), fe = lab(le, 0);
    le.hidden = Math.abs(fe - fs) < 16;                 // too close to the stop label: the stop label wins
    ln.textContent = 'now · ' + room.toFixed(2) + '% to stop';
    lab(ln, xn);
    ln.className = 'l-now ' + (up ? 'accent' : 'red');
  }

  // % of margin: whole numbers from 10% (+80%), one decimal below (−4.5%), true minus sign
  function mpct(v) {
    var a = Math.abs(v);
    return (v < 0 ? '−' : v > 0 ? '+' : '') + (a >= 10 ? a.toFixed(0) : a.toFixed(1)) + '%';
  }

  // ---------- log ----------
  // The API sends every line since the start of the newest line's day (at least 40). The box scrolls;
  // it sticks to the newest line unless the reader has scrolled up, then a button offers a jump back down.
  var logUnread = 0;
  function logAtBottom(box) { return box.scrollHeight - box.scrollTop - box.clientHeight < 24; }
  function logJump() {
    var btn = q('logjump');
    if (!btn) {
      btn = h('button', { type: 'button', class: 'log-jump', 'data-f': 'logjump', hidden: true });
      q('log').parentNode.insertBefore(btn, q('log').nextSibling);
      btn.addEventListener('click', function () { var box = q('log'); box.scrollTop = box.scrollHeight; });
      q('log').addEventListener('scroll', function () { if (logAtBottom(q('log'))) { logUnread = 0; btn.hidden = true; } }, { passive: true });
    }
    return btn;
  }
  function dayLabel(t) { return t.slice(0, 10) === M.todayIST() ? 'Today · ' + M.dayMonth(t) : M.dayMonth(t); }
  var logFirst = true;
  function renderLog(events) {
    var added = 0;
    events.forEach(function (e) {
      var k = evKey(e);
      if (!state.seen[k]) { state.seen[k] = logFirst ? 1 : 2; state.seenCount++; if (!logFirst) added++; }
    });
    var lines = events.slice().reverse(); // oldest first, newest at the bottom
    var box = q('log'), btn = logJump();
    var keys = lines.length + ':' + (lines.length ? evKey(lines[0]) + ',' + evKey(lines[lines.length - 1]) : '');
    if (box.getAttribute('data-keys') !== keys) {
      var stick = logFirst || logAtBottom(box), top = box.scrollTop;
      var frag = document.createDocumentFragment(), day = null;
      lines.forEach(function (e) {
        var d = (e.time || '').slice(0, 10);
        if (d && d !== day) { day = d; frag.appendChild(h('div', { class: 'log-day', text: dayLabel(e.time) })); }
        var cls = kindClass(e), fresh = state.seen[evKey(e)] === 2;
        frag.appendChild(h('div', { class: 'log-line' + (fresh ? ' new' : '') },
          h('div', { class: 'meta' },
            h('span', { class: 'muted', text: e.time ? M.hhmm(e.time) : '--:--' }), ' ',
            e.book && COLOR[e.book] !== undefined ? h('i', { class: 'bk-dot sw-' + COLOR[e.book], title: e.book }) : null,
            h('span', { class: cls + (e.kind === 'ENTRY' || e.kind === 'EXIT' || e.kind === 'PARTIAL' ? ' kb' : ''), text: KIND[e.kind] || e.kind }), ' ',
            h('span', { text: M.shortSym(e.symbol || '') }), ' ',
            h('span', { class: cls, text: evValue(e) })),
          h('div', { class: 'why', text: [e.book, e.strategy && e.strategy !== e.book ? e.strategy : null, e.tag || null,
            e.kind === 'EXIT' || e.kind === 'PARTIAL' ? e.reason : null].filter(Boolean).join(' · ') })));
        if (fresh) state.seen[evKey(e)] = 1;
      });
      box.textContent = '';
      box.appendChild(frag);
      box.setAttribute('data-keys', keys);
      if (stick) { box.scrollTop = box.scrollHeight; logUnread = 0; }
      else { box.scrollTop = top; logUnread += added; }
      Array.prototype.forEach.call(box.querySelectorAll('.new'), function (n) { setTimeout(function () { n.classList.remove('new'); }, 600); });
    }
    btn.hidden = !logUnread;
    btn.textContent = '↓ ' + logUnread + ' new line' + (logUnread === 1 ? '' : 's');
    var first = lines[0];
    var newest = lines[lines.length - 1];               // today's lines; before today's first line, the last session's
    q('loghead').textContent = !newest || !newest.time || newest.time.slice(0, 10) === M.todayIST() ? "Today's events" : 'Latest events · ' + M.dayMonth(newest.time);
    q('loglines').textContent = lines.length + ' lines' + (first && first.time ? ' · from ' + M.dayMonth(first.time) : '');
    M.tick(q('lineno'), state.seenCount, function (v) { return 'line #' + Math.round(v); });
    logFirst = false;
  }

  // 18 Dec 2026: the log is not in the bot payload; it is fetched from /v1/bots/{bot}/log when the panel scrolls into
  // view, then again with each payload poll while it stays on screen (and the tab is visible)
  var logOnScreen = false, logBusy = false;
  function loadLog() {
    if (logBusy || !logOnScreen || document.hidden) return;
    logBusy = true;
    M.fetchLog(BOT).then(function (d) { logBusy = false; renderLog(d.events || []); },
      function () { logBusy = false; /* keep the last lines */ });
  }
  function watchLog() {
    var box = q('log');
    if (!box) return;
    if (!window.IntersectionObserver) { logOnScreen = true; loadLog(); return; }
    new IntersectionObserver(function (ents) {
      var was = logOnScreen;
      logOnScreen = ents.some(function (e) { return e.isIntersecting; });
      if (logOnScreen && !was) loadLog();
    }).observe(box);
  }

  // ---------- equity ----------
  // Points are spaced by trade (each closed trade moves the curve), so the date ticks mark where each day starts.
  var eq = { pts: [], c: null, i: -1, start: 0, hideT: 0, bound: false };
  function eqTime(t) { return t ? M.dayMonth(t) + ', ' + M.hhmm(t) + ' IST' : ''; }
  function eqShow(i) {
    var n = eq.pts.length;
    if (n < 2 || !eq.c) return;
    i = Math.max(0, Math.min(n - 1, i));
    eq.i = i;
    var p = eq.pts[i], x = i / (n - 1) * 100, y = eq.c.y(p.v) / 180 * 100;
    var pin = q('eqpin'), cross = q('eqcross'), tip = q('eqtip'), plot = q('eqplot');
    pin.style.left = x + '%'; pin.style.top = y + '%'; pin.className = 'eq-pin' + (p.v < eq.start ? ' down' : '');
    cross.style.left = x + '%';
    var chg = p.v - eq.start, pc = eq.start ? chg / eq.start * 100 : 0;
    tip.textContent = '';
    tip.appendChild(h('b', { text: M.money(p.v, cur) }));
    tip.appendChild(h('span', { class: 'chg ' + (chg >= 0 ? 'accent' : 'red'), text: M.money(chg, cur, { signed: true }) + ' (' + M.pct(pc, true) + ')' }));
    tip.appendChild(h('span', { class: 't', text: ' · ' + (p.now ? 'now' : 'trade ' + i) }));
    tip.appendChild(h('span', { class: 't blk', text: eqTime(p.t) }));
    pin.hidden = cross.hidden = tip.hidden = false;
    var W = plot.clientWidth, tw = tip.offsetWidth, px = x / 100 * W;
    var left = px + 14 + tw > W ? px - 14 - tw : px + 14;           // beside the pin, flipped near the right edge
    tip.style.left = Math.max(0, Math.min(W - tw, left)) + 'px';
    tip.style.top = (y / 100 * 180 > 90 ? 0 : 90) + 'px';
  }
  function eqHide() { eq.i = -1; q('eqpin').hidden = q('eqcross').hidden = q('eqtip').hidden = true; }
  function eqBind() {
    if (eq.bound) return;
    eq.bound = true;
    var plot = q('eqplot');
    function at(ev) {
      var r = plot.getBoundingClientRect();
      return Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * (eq.pts.length - 1));
    }
    plot.addEventListener('pointerdown', function (ev) { clearTimeout(eq.hideT); eqShow(at(ev)); });
    plot.addEventListener('pointermove', function (ev) {
      if (ev.pointerType === 'mouse' || ev.buttons || ev.pressure) { clearTimeout(eq.hideT); eqShow(at(ev)); }
    });
    plot.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') eqHide(); });
    ['pointerup', 'pointercancel'].forEach(function (k) {
      plot.addEventListener(k, function (ev) {
        if (ev.pointerType !== 'mouse') { clearTimeout(eq.hideT); eq.hideT = setTimeout(eqHide, 3000); }
      });
    });
    plot.addEventListener('keydown', function (ev) {
      var n = eq.pts.length, i = eq.i < 0 ? n - 1 : eq.i;
      if (ev.key === 'ArrowLeft') i--; else if (ev.key === 'ArrowRight') i++;
      else if (ev.key === 'Home') i = 0; else if (ev.key === 'End') i = n - 1;
      else if (ev.key === 'Escape') { eqHide(); return; } else return;
      ev.preventDefault(); eqShow(i);
    });
    plot.addEventListener('blur', eqHide);
    window.addEventListener('resize', function () { if (eq.i >= 0) eqShow(eq.i); });
  }
  function eqAxis() {
    var axis = q('eqaxis'), n = eq.pts.length;
    axis.textContent = '';
    if (n < 2) return;
    var gap = (axis.clientWidth || 600) < 520 ? 22 : 11;       // minimum spacing between ticks, % of width
    var marks = [], prev = null;
    eq.pts.forEach(function (p, i) {
      var d = (p.t || '').slice(0, 10);                        // the live 'now' point is not a trade day
      if (d && d !== prev && !p.now) { marks.push({ i: i, t: p.t }); prev = d; }
    });
    if (!marks.length) return;                                  // no trade day yet (e.g. no running strategy)
    var last = n - 1, kept = [];
    marks.forEach(function (m) {
      var x = m.i / last * 100;
      if (kept.length && x - kept[kept.length - 1].x < gap) return;
      kept.push({ x: x, t: m.t });
    });
    var newest = marks[marks.length - 1], nx = newest.i / last * 100;   // always show the latest day
    if (kept[kept.length - 1].t !== newest.t) {
      while (kept.length > 1 && nx - kept[kept.length - 1].x < gap) kept.pop();
      if (kept.length === 1 && nx - kept[0].x < gap) kept = [];
      kept.push({ x: nx, t: newest.t });
    }
    kept.forEach(function (k) {
      var s = h('span', { class: k.x < gap / 2 ? 'first' : k.x > 100 - gap / 2 ? 'last' : '', text: M.dayMonth(k.t) });
      s.style.left = k.x + '%';
      axis.appendChild(s);
    });
  }
  function renderEquity(d) {
    var t = d.totals, now = t.balance + (t.unrealised_pnl || 0);
    eq.pts = (d.equity_total || []).filter(function (p) { return typeof p.balance === 'number' && !isNaN(p.balance); })
      .map(function (p) { return { t: p.time, v: p.balance }; });
    eq.pts.push({ t: d.generated_at, v: now, now: true });
    eq.start = t.start_balance;
    var c = M.curve(eq.pts.map(function (p) { return p.v; }), 1000, 180, 10);
    eq.c = c;
    q('start').textContent = M.money(t.start_balance, cur, { compact: true });
    var nowEl = q('now');
    M.tick(nowEl, now, function (v) { return M.money(v, cur, { compact: true }); });
    nowEl.className = now >= t.start_balance ? 'accent' : 'red';
    var since = (d.equity_total || [])[0];
    q('since').textContent = since && since.time ? 'Since ' + M.dayMonth(since.time) : '';
    eqBind();
    eqAxis();
    if (!c) { eqHide(); return; }
    // above the start balance green, below it red: one line and one area (filled to the start line) per colour, clipped at the start line
    var lines = [q('line'), q('linedn')], areas = [q('area'), q('areadn')], base = q('base');
    var yb = Math.max(-20, Math.min(200, c.y(t.start_balance)));
    if (lines[0].getAttribute('points') !== c.line || eq.yb !== yb) {
      eq.yb = yb;
      var pts = c.line.split(' '), x0 = pts[0].split(',')[0], x1 = pts[pts.length - 1].split(',')[0];
      lines.forEach(function (l) {
        l.setAttribute('points', c.line);
        l.classList.remove('draw'); void l.getBBox(); if (!M.reduced()) l.classList.add('draw');
      });
      areas.forEach(function (a) { a.setAttribute('points', x0 + ',' + yb.toFixed(1) + ' ' + c.line + ' ' + x1 + ',' + yb.toFixed(1)); });
    }
    q('clipup').setAttribute('height', (yb + 20).toFixed(1));
    q('clipdn').setAttribute('y', yb.toFixed(1));
    q('clipdn').setAttribute('height', (200 - yb).toFixed(1));
    var y = yb.toFixed(1);
    base.setAttribute('y1', y); base.setAttribute('y2', y);
    if (eq.i >= 0) eqShow(Math.min(eq.i, eq.pts.length - 1));
  }

  // ---------- daily P&L bars (26 Nov 2026) ----------
  // One bar per day (crypto: midnight to midnight New York time, EST/EDT handled by the API; NSE: one trading
  // session, IST), realised P&L of the running
  // strategies by trade close time, stacked by session: US market hours (NYSE regular hours) vs other hours.
  // Gains stack up from the zero line, losses down; the day's net sits above each bar.
  var dl = { days: [], key: '', i: -1, bound: false, scrolled: false };
  var WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function dlShort(v) {                                          // compact signed label that fits a narrow bar
    var a = Math.abs(v), s = v > 0 ? '+' : v < 0 ? '−' : '', t;
    if (cur === 'INR') t = a >= 1e5 ? (a / 1e5).toFixed(a >= 1e6 ? 0 : 1) + 'L' : a >= 1e4 ? Math.round(a / 1e3) + 'k'
      : a >= 1e3 ? (a / 1e3).toFixed(1) + 'k' : String(Math.round(a));
    else t = a >= 1e3 ? (a / 1e3).toFixed(1) + 'k' : a >= 10 ? String(Math.round(a)) : a.toFixed(1);
    return s + t;
  }
  function dlName(iso) {
    var dt = new Date(iso + 'T12:00:00Z');
    return WEEKDAY[dt.getUTCDay()] + ' ' + M.dayMonth(iso);
  }
  function dlBuild(days) {
    var box = q('daily');
    box.textContent = '';
    box.appendChild(h('div', { class: 'dl-zero' }));
    var prevMon = '';
    days.forEach(function (d, i) {
      var mon = M.dayMonth(d.date).split(' ')[1];
      var col = h('div', { class: 'dl-col' + (i === days.length - 1 ? ' today' : ''), 'data-i': String(i) },
        h('span', { class: 'dl-val' }),
        h('div', { class: 'dl-plot' },
          h('i', { class: 'dl-seg ot pos' }), h('i', { class: 'dl-seg us pos' }),
          h('i', { class: 'dl-seg ot neg' }), h('i', { class: 'dl-seg us neg' })),
        h('span', { class: 'dl-day' }, String(parseInt(d.date.slice(8, 10), 10)),
          h('span', { class: 'm', text: mon !== prevMon ? mon : '' })));
      prevMon = mon;
      box.appendChild(col);
    });
  }
  function dlShow(i) {
    var days = dl.days, box = q('daily'), tip = q('dailytip');
    if (i < 0 || i >= days.length) return;
    dl.i = i;
    var cols = box.querySelectorAll('.dl-col');
    cols.forEach(function (c, k) { c.classList.toggle('on', k === i); });
    var d = days[i];
    tip.textContent = '';
    tip.appendChild(h('span', { class: 't', text: dlName(d.date) + (BOT === 'nse' ? ' · session' : ' · New York day') }));
    tip.appendChild(h('b', { class: d.net > 0 ? 'accent' : d.net < 0 ? 'red' : '',
      text: d.trades ? M.money(d.net, cur, { signed: true }) : 'No closed trades' }));
    if (d.trades && BOT !== 'nse') {                             // NSE: one series, no US-session split
      [['us', 'US market hours', d.us], ['ot', 'Other hours', d.other]].forEach(function (r) {
        tip.appendChild(h('div', { class: 'row' }, h('span', null, h('i', { class: 'sw ' + r[0] }), r[1]),
          h('span', { text: M.money(r[2], cur, { signed: true }) })));
      });
    }
    if (d.trades) tip.appendChild(h('div', { class: 'row t' }, h('span', { text: 'Trades closed' }), h('span', { text: String(d.trades) })));
    tip.hidden = false;
    var panel = tip.parentNode, pr = panel.getBoundingClientRect(), cr = cols[i].getBoundingClientRect();
    var tw = tip.offsetWidth, left = cr.right - pr.left + 6;
    if (left + tw > pr.width - 8) left = cr.left - pr.left - tw - 6;            // flip near the right edge
    tip.style.left = Math.max(8, left) + 'px';
    tip.style.top = (cr.top - pr.top + 18) + 'px';
  }
  function dlHide() {
    dl.i = -1;
    q('dailytip').hidden = true;
    q('daily').querySelectorAll('.dl-col.on').forEach(function (c) { c.classList.remove('on'); });
  }
  function dlBind() {
    if (dl.bound) return;
    dl.bound = true;
    var box = q('daily');
    function idx(ev) {
      var c = ev.target.closest && ev.target.closest('.dl-col');
      return c ? parseInt(c.getAttribute('data-i'), 10) : -1;
    }
    box.addEventListener('pointermove', function (ev) {
      if (ev.pointerType === 'mouse') { var i = idx(ev); if (i >= 0 && i !== dl.i) dlShow(i); }
    });
    box.addEventListener('pointerdown', function (ev) {
      var i = idx(ev);
      clearTimeout(dl.hideT);
      if (i >= 0) dlShow(i);
    });
    box.addEventListener('pointerup', function (ev) {
      if (ev.pointerType !== 'mouse') { clearTimeout(dl.hideT); dl.hideT = setTimeout(dlHide, 3000); }
    });
    box.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') dlHide(); });
    box.addEventListener('keydown', function (ev) {
      var n = dl.days.length, i = dl.i < 0 ? n - 1 : dl.i;
      if (ev.key === 'ArrowLeft') i--; else if (ev.key === 'ArrowRight') i++;
      else if (ev.key === 'Home') i = 0; else if (ev.key === 'End') i = n - 1;
      else if (ev.key === 'Escape') { dlHide(); return; } else return;
      ev.preventDefault();
      dlShow(Math.max(0, Math.min(n - 1, i)));
    });
    box.addEventListener('blur', dlHide);
    window.addEventListener('resize', function () { if (dl.i >= 0) dlShow(dl.i); });
  }
  function renderDaily(d) {
    var box = q('daily');
    if (!box) return;
    var days = (d.daily && d.daily.days) || [];
    dl.days = days;
    var key = days.map(function (x) { return x.date; }).join(',');
    if (key !== dl.key) { dl.key = key; dlBuild(days); if (dl.i >= days.length) dlHide(); }
    dlBind();
    var pos = days.map(function (x) { return Math.max(x.us, 0) + Math.max(x.other, 0); });
    var neg = days.map(function (x) { return -(Math.min(x.us, 0) + Math.min(x.other, 0)); });
    var maxP = Math.max.apply(null, [0].concat(pos)), maxN = Math.max.apply(null, [0].concat(neg));
    if (!maxP && !maxN) maxP = maxN = 1;
    var H = 150, GAP = 2, unit = (H - 4) / (maxP + maxN), zero = 2 + maxP * unit;   // px from the top of the plot
    box.querySelector('.dl-zero').style.top = (18 + zero) + 'px';
    var cols = box.querySelectorAll('.dl-col');
    days.forEach(function (x, i) {
      var col = cols[i];
      if (!col) return;
      var segs = col.querySelectorAll('.dl-seg');                // ot pos, us pos, ot neg, us neg
      function place(el, v, from, up) {                           // returns where the next segment starts
        var hgt = Math.abs(v) * unit;
        el.hidden = !v;
        if (!v) return from;
        hgt = Math.max(2, hgt);
        el.style.height = hgt + 'px';
        el.style.top = (up ? from - hgt : from) + 'px';
        return up ? from - hgt - GAP : from + hgt + GAP;
      }
      var top = place(segs[0], Math.max(x.other, 0), zero, true);
      place(segs[1], Math.max(x.us, 0), x.other > 0 ? top : zero, true);
      var bot = place(segs[2], Math.min(x.other, 0), zero, false);
      place(segs[3], Math.min(x.us, 0), x.other < 0 ? bot : zero, false);
      segs[0].classList.toggle('end', !(x.us > 0)); segs[1].classList.add('end');
      segs[2].classList.toggle('end', !(x.us < 0)); segs[3].classList.add('end');
      var val = col.querySelector('.dl-val');
      val.textContent = x.trades ? dlShort(x.net) : '';
      val.className = 'dl-val' + (x.net > 0 ? ' up' : x.net < 0 ? ' down' : '');
      col.setAttribute('aria-label', dlName(x.date) + ': ' + (x.trades ? M.money(x.net, cur, { signed: true }) : 'no closed trades'));
    });
    var total = days.reduce(function (a, x) { return a + x.net; }, 0);
    var sum = q('dailysum');
    sum.textContent = days.length ? M.money(total, cur, { signed: true }) + ' in ' + days.length + ' ' + (BOT === 'nse' ? 'sessions' : 'days') : '—';
    sum.className = total > 0 ? 'accent' : total < 0 ? 'red' : '';
    q('dailyunit').textContent = BOT === 'nse' ? 'sessions' : 'days';
    q('dailynote').textContent = BOT === 'nse'
      ? 'One bar per trading session (the bot squares off by 15:15 IST). Realised P&L of the running strategies by close time.'
      : 'One bar per day, midnight to midnight New York time (10:30 IST in winter, 09:30 IST in summer), so each US session sits in a single bar. Realised P&L of the running strategies by close time; US market hours = NYSE 9:30–16:00 New York (20:00–02:30 IST in winter, 19:00–01:30 in summer), holidays excluded. The last bar is still running.';
    box.closest('.daily').classList.toggle('single', BOT === 'nse');
    var tb = q('dailytable').querySelector('tbody');
    tb.textContent = '';
    days.forEach(function (x) {
      tb.appendChild(h('tr', null, h('th', { scope: 'row', text: dlName(x.date) }),
        h('td', { text: M.money(x.us, cur, { signed: true }) }), h('td', { text: M.money(x.other, cur, { signed: true }) }),
        h('td', { text: M.money(x.net, cur, { signed: true }) }), h('td', { text: String(x.trades) })));
    });
    if (!dl.scrolled) {                                          // phones: start at the latest day
      var sc = q('dailyscroll');
      sc.scrollLeft = sc.scrollWidth;
      dl.scrolled = true;
    }
    if (dl.i >= 0) dlShow(dl.i);
  }

  // ---------- margin in trades vs free (28 Nov 2026) ----------
  // Per strategy: used = margin of its open trades, free = realised balance minus that (what the bot sizes new trades from).
  function renderMargin(books) {
    var sec = q('mg');
    if (!sec) return;
    var run = books.map(function (b, i) { return { b: b, c: colorOf(b.name, i) }; }).filter(function (it) { return isRunning(it.b); });
    sec.hidden = !run.length;
    if (!run.length) return;
    var U = 0, F = 0, nT = 0, rows = run.map(function (it) {
      var ps = M.positions(it.b), used = ps.reduce(function (a, p) { return a + (typeof p.margin === 'number' ? p.margin : 0); }, 0);
      var bal = it.b.balance || 0, free = Math.max(0, bal - used);
      U += used; F += free; nT += ps.length;
      return { it: it, used: used, free: free, bal: bal, n: ps.length };
    });
    var tot = U + F, pu = tot ? U / tot * 100 : 0;
    M.tick(q('mgused'), U, function (v) { return M.money(v, cur, { compact: true }); });
    M.tick(q('mgfree'), F, function (v) { return M.money(v, cur, { compact: true }); });
    q('mgnote').textContent = pu.toFixed(0) + '% of balance · ' + nT + ' trade' + (nT === 1 ? '' : 's');
    q('mgfreenote').textContent = (100 - pu).toFixed(0) + '% · ready for new trades';
    q('mgbar').style.width = pu.toFixed(1) + '%';
    var box = q('mgrows'), keys = run.map(function (it) { return it.b.name; }).join('|');
    if (box.getAttribute('data-keys') !== keys) {
      box.textContent = '';
      box.setAttribute('data-keys', keys);
      rows.forEach(function (r) {
        box.appendChild(h('div', { class: 'mg-row' }, h('i', { class: 'sw-' + r.it.c }), h('span', { class: 'n', text: r.it.b.name }),
          h('span', { class: 'u' }), h('div', { class: 'rb' }, h('span', { class: 'sw-' + r.it.c }))));
      });
    }
    rows.forEach(function (r, i) {
      var el = box.children[i], u = el.querySelector('.u');
      u.textContent = '';
      u.appendChild(h('b', { text: M.money(r.used, cur, { compact: true }) }));
      u.appendChild(document.createTextNode(' used · ' + M.money(r.free, cur, { compact: true }) + ' free'));
      el.querySelector('.rb span').style.width = (r.bal > 0 ? Math.min(100, r.used / r.bal * 100) : 0).toFixed(1) + '%';
      el.title = r.it.b.name + ': ' + r.n + ' open trade' + (r.n === 1 ? '' : 's');
    });
  }

  // ---------- open risk (28 Nov 2026) ----------
  // What every open trade loses if its current stop fills (fees incl.), added up; stops past the entry lock in profit.
  function renderRisk(books) {
    var v = q('openrisk'), s = q('openrisknote');
    if (!v) return;
    var loss = 0, lock = 0, n = 0, known = 0;
    books.forEach(function (b) {
      M.positions(b).forEach(function (p) {
        n++;
        if (typeof p.loss_pct !== 'number' || typeof b.balance !== 'number') return;
        known++;
        var usd = p.loss_pct / 100 * b.balance;
        if (usd > 0) loss += usd; else lock -= usd;
      });
    });
    if (!n) { v.textContent = '$0.00'; v.className = 'v'; s.textContent = 'flat · nothing at risk'; return; }
    if (!known) { v.textContent = '—'; v.className = 'v'; s.textContent = n + ' open'; return; }
    M.tick(v, -loss, function (x) { return M.money(x, cur); });
    v.className = 'v ' + (loss > 0 ? 'red' : 'accent');
    s.textContent = 'if every stop hits · ' + n + ' trade' + (n > 1 ? 's' : '') + (lock > 0 ? ' · ' + M.money(lock, cur) + ' locked in' : '');
  }

  // ---------- hero sparkline: today's balance (closed trades, then now) ----------
  function renderHeroSpark(d) {
    var el = q('herospark');
    if (!el) {
      var cell = q('balance') && q('balance').parentNode;
      if (!cell) return;
      el = h('div', { class: 'hero-spark', 'data-f': 'herospark' });
      cell.appendChild(el);
    }
    var t = d.totals, day = M.todayIST(), pts = (d.equity_total || []).filter(function (p) { return typeof p.balance === 'number'; });
    var before = pts.filter(function (p) { return (p.time || '').slice(0, 10) < day; });
    var vals = (before.length ? [before[before.length - 1].balance] : pts.length ? [pts[0].balance] : [])
      .concat(pts.filter(function (p) { return (p.time || '').slice(0, 10) === day; }).map(function (p) { return p.balance; }));
    var now = t.balance + (t.unrealised_pnl || 0);
    vals.push(now);
    if (vals.length < 2) vals.unshift(t.start_balance);
    spark(el, vals, now >= vals[0]);
    el.title = 'Today: ' + M.money(now - vals[0], cur, { signed: true });
  }

  // ---------- orb flashes: new entries and exits since the last poll ----------
  var orbSeen = null;
  function orbFlashes(events) {
    var keys = {}, fresh = [];
    events.forEach(function (e) {
      if (e.kind !== 'ENTRY' && e.kind !== 'EXIT') return;
      var k = evKey(e);
      keys[k] = 1;
      if (orbSeen && !orbSeen[k]) fresh.push(e);
    });
    orbSeen = keys;
    if (!orb || !orb.flash) return;
    fresh.reverse().forEach(function (e, i) {
      setTimeout(function () {
        orb.flash({ kind: e.kind === 'EXIT' ? 'exit' : 'entry', book: e.book, c: ringC[e.book] || 0, sym: M.shortSym(e.symbol), value: e.value,
          label: e.kind === 'EXIT' ? M.money(e.value, cur, { signed: true }) : '' });
      }, i * 900);
    });
  }

  // ---------- main ----------
  function render(d) {
    var all = d.books || [], events = d.events || [], t = d.totals;
    var books = all.filter(isCurrent);
    var running = d.status === 'active';
    var label = !running ? 'bot ' + d.status : BOT === 'nse' ? (M.nseMarketOpen() ? 'running · market open' : 'running · market closed') : 'running';
    runLine(running, label);
    var nRunAll = all.filter(isRunning).length;
    q('chip').textContent = nRunAll ? chip(events) : 'No strategy running';
    M.tick(q('balance'), t.balance, function (v) { return M.money(v, cur, { compact: true }); });
    M.tick(q('trades'), t.trades, function (v) { return String(Math.round(v)); });
    M.tick(q('wins'), t.wins, function (v) { return String(Math.round(v)); });
    M.tick(q('losses'), t.losses, function (v) { return String(Math.round(v)); });
    var nRun = books.filter(isRunning).length;
    if (q('online')) q('online').textContent = running ? nRun + ' running' : books.length + ' stopped';
    renderBooks(books);
    renderSplit(d, books);
    renderWatch(books.filter(isRunning));
    renderOrb(d, books.filter(isRunning), events);
    if (!nRunAll) q('orbtext').textContent = 'No strategy running · all strategies retired';
    var skipped = typeof d.skipped_recent === 'number' ? d.skipped_recent :
      events.slice(0, 40).filter(function (e) { return e.kind === 'SKIP' || e.kind === 'RSI1H_SKIP'; }).length;
    M.tick(q('skipped'), skipped, function (v) { return String(Math.round(v)); });
    var last = events.filter(function (e) { return e.kind === 'EXIT'; })[0];
    var lc = q('lastclose');
    lc.textContent = last ? M.money(last.value, cur, { signed: true }) : '—';
    lc.className = 'v ' + (last ? (last.value >= 0 ? 'accent' : 'red') : '');
    q('lastclosenote').textContent = last ? (last.reason ? last.reason + ' · ' : '') + M.shortSym(last.symbol) + ' · ' + (last.book || '') : 'No closed trade in the log';
    renderTrades(all, events);
    renderRisk(books);
    renderMargin(books);
    renderHeroSpark(d);
    orbFlashes(events);
    if (d.log === undefined) renderLog(events); else loadLog();     // new API: events = the newest entries / exits only
    renderEquity(d);
    renderDaily(d);
    renderPast(d);
    if (BOT === 'crypto') renderNeutral(d.neutral);
    if (BOT === 'crypto') renderClosed(all);
    if (BOT === 'nse') renderStraddle(d.straddle);
    state.first = false;
  }
  // 16 Dec 2026: the closed trades of FUNDING FLUSH and 4H BREADTH BREAKOUT (+ MOMENTUM 15M, 19 Dec), newest first (their books' equity points:
  // one per finished trade, the half exit included in it)
  var CT_BOOKS = { '4H BREADTH BREAKOUT': 1, 'MOMENTUM 15M LONG': 1, 'MOMENTUM 15M SHORT': 1 };   // 30 Dec 2026
  function renderClosed(books) {
    var box = q('ct');
    if (!box) return;
    var rows = [];
    books.forEach(function (b) {
      if (!CT_BOOKS[b.name]) return;
      (b.equity || []).forEach(function (p) { if (typeof p.pnl === 'number') rows.push({ b: b, p: p }); });
    });
    rows.sort(function (a, b) { return a.p.time < b.p.time ? 1 : a.p.time > b.p.time ? -1 : 0; });
    box.hidden = !books.some(function (b) { return CT_BOOKS[b.name]; });
    q('cthead').textContent = rows.length ? rows.length + ' closed' : 'No closed trade yet';
    var tb = q('cttable').querySelector('tbody'), key = rows.map(function (r) { return r.b.name + r.p.time + r.p.pnl; }).join('|');
    if (tb.getAttribute('data-keys') === key) return;
    tb.setAttribute('data-keys', key);
    tb.textContent = '';
    rows.slice(0, 60).forEach(function (r) {
      var p = r.p;
      tb.appendChild(h('tr', null,
        h('td', { class: 'd' }, h('i', { class: 'bk-dot sw-' + colorOf(r.b.name, 0), 'aria-hidden': 'true' }), ' ' + r.b.name),
        h('td', { class: 'c', text: M.shortSym(p.symbol || '') }),
        h('td', { class: 'd', text: p.side || '' }),
        h('td', { class: 'd', text: p.time ? M.dayMonth(p.time) + ', ' + M.hhmm(p.time) : '—' }),
        h('td', { class: 'd', text: p.reason || '' }),
        h('td', { class: 'num ' + (p.pnl > 0 ? 'accent' : p.pnl < 0 ? 'red' : '') },
          h('span', { class: 'ln', text: M.money(p.pnl, 'USD', { signed: true }) }),
          typeof p.pnl_pct === 'number' ? h('span', { class: 'ln sm', text: mpct(p.pnl_pct) }) : null),
        h('td', { class: 'num muted', text: M.money(p.balance, 'USD') })));
    });
  }

  // 11 Dec 2026: WILD SHORT NEUTRAL, a market-neutral book rebalanced daily (API "neutral"); no R bar, not in the
  // four books' totals, curve or orb
  function renderNeutral(n) {
    var box = q('nb');
    if (!box) return;
    box.hidden = !n;
    if (!n) return;
    var paused = n.state === 'paused';
    q('nbstate').textContent = paused ? 'Paused (drawdown stop)' : n.last_rebalance
      ? 'Rebalanced ' + M.dayMonth(n.last_rebalance) + ', ' + M.hhmm(n.last_rebalance) + ' IST' + (n.rebalance_skipped ? ' · skipped' : '')
      : 'First rebalance pending';
    q('nbeq').textContent = M.money(n.equity, 'USD');
    var se = q('nbeqnote');
    se.textContent = M.pct(n.pct_since_start, true) + ' since start (' + M.money(n.start_balance, 'USD') + ')';
    se.className = 's ' + (n.pct_since_start > 0 ? 'accent' : n.pct_since_start < 0 ? 'red' : '');
    var dv = q('nbday');
    dv.textContent = M.money(n.day_pnl, 'USD', { signed: true });
    dv.className = 'v ' + (n.day_pnl > 0 ? 'accent' : n.day_pnl < 0 ? 'red' : '');
    q('nbdaynote').textContent = M.pct(n.day_pnl_pct, true) + ' since 05:31 IST';
    q('nbgross').textContent = typeof n.gross_x === 'number' ? n.gross_x.toFixed(2) + '×' : '—';
    q('nbgrossnote').textContent = 'gross ' + M.money(n.gross, 'USD') + ' · net ' + M.money(n.net, 'USD', { signed: true }) +
      ' · ' + n.shorts + ' short / ' + n.longs + ' long';
    q('nbfees').textContent = M.money(n.fees_total, 'USD');
    q('nbfeesnote').textContent = 'fees total · funding ' + M.money(n.funding_total, 'USD', { signed: true }) +
      ' (today ' + M.money(n.day_fees, 'USD') + ' / ' + M.money(n.day_funding, 'USD', { signed: true }) + ')';
    var list = n.short_list || [];
    q('nbshortshead').textContent = list.length ? 'The ' + list.length + ' shorts · best first' : 'No short positions';
    var tb = q('nbshorts').querySelector('tbody');
    tb.textContent = '';
    list.forEach(function (r) {
      var u = r.unrealised_pnl;
      tb.appendChild(h('tr', null,
        h('td', { class: 'c', text: String(r.symbol || '').replace(/USDT$/, '') }),
        h('td', { class: 'num muted', text: M.money(r.notional, 'USD') }),
        h('td', { class: 'num ' + (u > 0 ? 'accent' : u < 0 ? 'red' : ''), text: M.money(u, 'USD', { signed: true }) })));
    });
  }
  // ---------- NIFTY STRADDLE (15 Dec 2026): its own book, today's state, one row per leg ----------
  function renderStraddle(sd) {
    var box = q('sd');
    if (!box) return;
    box.hidden = !sd;
    if (!sd) return;
    var t = sd.today || {}, st = t.status || 'waiting';
    var label = { waiting: 'Waiting', 'in trade': 'In trade', done: 'Done', skipped: 'Skipped', paused: 'Paused' }[st] || st;
    q('sdstate').textContent = label + (t.rule ? ' · rule ' + t.rule : '') + (t.reason && st !== 'in trade' ? ' · ' + t.reason : '');
    q('sdbal').textContent = M.money(sd.balance, 'INR');
    var bn = q('sdbalnote');
    bn.textContent = M.pct(sd.pct_since_start, true) + ' since start (' + M.money(sd.start_balance, 'INR') + ')';
    bn.className = 's ' + (sd.pct_since_start > 0 ? 'accent' : sd.pct_since_start < 0 ? 'red' : '');
    var legs = sd.legs || [], open = legs.filter(function (l) { return l.open; });
    var live = open.reduce(function (a, l) { return a + (typeof l.pnl === 'number' ? l.pnl : 0); }, 0);
    var closed = legs.filter(function (l) { return !l.open; }).reduce(function (a, l) { return a + (l.pnl || 0); }, 0);
    var day = legs.length ? live + closed : (t.net || 0);
    var dv = q('sdday');
    dv.textContent = legs.length || t.net ? M.money(day, 'INR', { signed: true }) : label;
    dv.className = 'v ' + (day > 0 ? 'accent' : day < 0 ? 'red' : '');
    q('sddaynote').textContent = st === 'waiting' && t.rule === 'B' && t.last_check && t.last_check.time
      ? 'last check ' + t.last_check.time + ': move ' + t.last_check.move_pct + '%, 60-min range ' + t.last_check.range60_pct + '%'
      : open.length ? open.length + ' leg(s) open · closes 15:15' : (t.reason || ' ');
    q('sdtrades').textContent = String(sd.trades || 0);
    q('sdtradesnote').textContent = sd.trades ? (sd.win_rate !== null ? sd.win_rate.toFixed(0) + '% won' : '') : 'no trade yet';
    q('sdexp').textContent = t.expiry ? M.dayMonth(t.expiry + 'T00:00:00+05:30') : '—';
    q('sdexpnote').textContent = typeof t.dte === 'number' ? t.dte + ' trading day(s) left → rule ' + (t.rule || '—') : ' ';
    var lb = q('sdlegs');
    lb.textContent = '';
    legs.forEach(function (l) {
      var e = l.entry, s = l.stop, p = typeof l.ltp === 'number' ? l.ltp : e;
      var hi = Math.max(s, p, e) * 1.02, f = function (v) { return Math.max(0, Math.min(100, v / hi * 100)); };
      var bar = h('div', { class: 'sd-bar', 'aria-hidden': 'true' },
        h('i', { class: 'sd-fill ' + (p > e ? 'loss' : 'gain'), style: 'left:' + f(Math.min(e, p)).toFixed(2) + '%;width:' + Math.abs(f(p) - f(e)).toFixed(2) + '%' }),
        h('i', { class: 'sd-entry', style: 'left:' + f(e).toFixed(2) + '%' }),
        h('i', { class: 'sd-stop', style: 'left:' + f(s).toFixed(2) + '%' }),
        h('i', { class: 'sd-now', style: 'left:' + f(p).toFixed(2) + '%' }));
      lb.appendChild(h('div', { class: 'sd-leg' + (l.open ? '' : ' closed') },
        h('div', { class: 'sd-head' },
          h('b', { text: 'NIFTY ' + l.strike + ' ' + l.type }), h('span', { class: 'al-side short', text: 'SHORT' }),
          h('span', { class: 'muted', text: (l.lots || 0) + ' lot · ' + (l.qty || 0) + ' qty' }),
          h('span', { class: 'sd-pnl ' + (l.pnl > 0 ? 'accent' : l.pnl < 0 ? 'red' : ''), text: typeof l.pnl === 'number' ? M.money(l.pnl, 'INR', { signed: true }) : '—' })),
        bar,
        h('div', { class: 'sd-lv' }, 'Entry ' + M.price(e) + ' · Stop ' + M.price(s) + ' (+' + (l.stop_pct || 0) + '%) · ' +
          (l.open ? 'LTP ' + M.price(p) : (l.exit_reason === 'stop' ? 'stopped' : 'closed ' + (l.exit_reason || '')) + ' @ ' + M.price(p) +
            (l.exit_time ? ' · ' + M.hhmm(l.exit_time) : '')))));
    });
  }
  function failed() {
    runLine(false, 'Reconnecting…');
    setFace(false, 0, 0);
    if (orbX) orbX.update({ running: false, universe: [], hot: {}, open: [] });
    else if (orb) orb.update({ running: false, symbols: [], hot: [] });
    q('orbdot').className = 'dot off';
    q('orbtext').textContent = 'Reconnecting…';
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (window.MintoroOrbX && q('orbx')) orb = orbX = window.MintoroOrbX(q('orbx'));
    else if (window.MintoroOrb && q('orb')) orb = window.MintoroOrb(q('orb'));
    M.poll(BOT, render, failed);
    watchLog();
    setInterval(cycleHot, 1500);
  });

  // ---------- nav bell: fresh alerts of this bot (15 Dec 2026), /v1/alerts/summary every 120 s (18 Dec 2026) ----------
  (function () {
    var bell = document.querySelector('[data-bell]'), n = bell && bell.querySelector('[data-bell-n]');
    if (!bell || !n) return;
    function run() {
      fetch('https://api.mintoro.app/v1/alerts/summary', { credentials: 'omit', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          var k = (d[bell.getAttribute('data-bell')] || {}).fresh || 0;
          n.textContent = k > 99 ? '99+' : String(k);
          n.hidden = !k;
          bell.setAttribute('aria-label', 'Trade alerts' + (k ? ', ' + k + ' fresh' : ''));
        }, function () { /* keep the last count */ });
    }
    run();
    setInterval(function () { if (!document.hidden) run(); }, 120000);
  })();
})();
