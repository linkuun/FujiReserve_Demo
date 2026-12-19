/* FujiReserve static demo – adapter between the original Staff/Manager front-end (assets/js/app, assets/css/app)
   and the browser-side demo data (assets/js/store.js). It does three things only:
   1) answers the few URLs the original JS fetches from the server (topbar stats, dashboard HTML, trend data),
   2) renders the same HTML the Razor views produce (English text),
   3) keeps the demo clock / role. */
(function (g) {
  'use strict';
  var F = g.Fuji; if (!F) return;
  function S() { return F.state(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return String(Math.round(n * 100) / 100); }

  // ---------- demo clock & role ----------
  function nowDate() { var s = S(), p = s.date.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], Math.floor(s.now / 60), s.now % 60, new Date().getSeconds()); }
  function role() { try { return sessionStorage.getItem('fuji_role') || 'Staff'; } catch (e) { return 'Staff'; } }
  function setRole(r) { try { sessionStorage.setItem('fuji_role', r); } catch (e) {} }

  // ---------- numbers shown on the dashboard (same rules as StaffDashboardService) ----------
  function topbarStats() {
    var n = F.nowAbs(), avail = 0, up = 0;
    F.usable().forEach(function (t) { if (F.tableState(t.id) === 'free') avail++; });
    S().bookings.forEach(function (b) { if (b.status === 'confirmed' && F.abs(b.date, b.start) <= n + 120) up++; });
    return { tablesAvailable: avail, upcomingCount: up, openTime: F.fmt(F.C.OPEN), closeTime: F.fmt(F.C.CLOSE) };
  }
  function dashboardVM() {
    var s = S(), n = F.nowAbs(), today = F.forDate(s.date);
    var seated = today.filter(function (b) { return b.source === 'online' && (b.status === 'seated' || b.status === 'completed'); }).length;
    var noShow = today.filter(function (b) { return b.status === 'noshow'; }).length;
    var resolved = seated + noShow;
    var st = F.usable().map(function (t) { return F.tableState(t.id); });
    var avail = st.filter(function (x) { return x === 'free'; }).length;
    var y = s.yesterday;
    var up = s.bookings.filter(function (b) { return b.status === 'confirmed' && F.abs(b.date, b.start) <= n + 120; })
      .sort(function (a, b) { return F.abs(a.date, a.start) - F.abs(b.date, b.start); }).slice(0, 10);
    var ending = s.bookings.filter(function (b) { var e = F.abs(b.date, F.endOf(b)); return b.status === 'seated' && e <= n + 30 && e > n; })
      .sort(function (a, b) { return F.abs(a.date, F.endOf(a)) - F.abs(b.date, F.endOf(b)); }).slice(0, 8);
    var peak = []; for (var i = 0; i < 16; i++) peak.push(0);
    today.forEach(function (b) { var h = Math.floor(b.start / 60); if (h >= 8 && h <= 23) peak[h - 8]++; });
    return {
      todayTotal: today.length, todaySeated: seated, todayNoShow: noShow, yesterdayTotal: y,
      trend: y > 0 ? Math.round((today.length - y) / y * 100) : null,
      rateSeated: resolved > 0 ? Math.round(seated / resolved * 100) : 100,
      rateNoShow: today.length > 0 ? Math.round(noShow / today.length * 100) : 0,
      tTotal: F.usable().length, tAvail: avail, tOcc: F.usable().length - avail,
      upcoming: up.map(function (b) {
        var diff = F.abs(b.date, b.start) - n;
        var txt = diff < 0 ? (-diff) + ' min late' : diff === 0 ? 'Due now' : diff < 60 ? 'in ' + diff + ' min' : 'in ' + Math.floor(diff / 60) + 'h' + pad(diff % 60);
        return { id: b.id, name: b.name, phone: b.phone, party: b.party, time: F.fmt(b.start), overdue: diff < 0, until: txt, table: F.tNames(b.tables) };
      }),
      ending: ending.map(function (b) {
        var left = Math.max(0, F.abs(b.date, F.endOf(b)) - n), t0 = F.TABLES.filter(function (t) { return t.id === b.tables[0]; })[0];
        var cap = 0; b.tables.forEach(function (id) { F.TABLES.forEach(function (t) { if (t.id === id) cap += t.cap; }); });
        return { name: F.tNames(b.tables), cap: cap, floor: t0 ? t0.floor : 1, left: left, disp: left < 60 ? '~' + left + ' min' : '~' + Math.floor(left / 60) + 'h' + pad(left % 60) };
      }),
      peak: peak
    };
  }

  // Manager dashboard numbers (ManagerDashboardService): no-show rate = no-shows / finished bookings (checked out + cancelled + no-show), 1 decimal; 8 upcoming rows
  function managerVM() {
    var m = dashboardVM(), today = F.forDate(S().date);
    var noShow = today.filter(function (b) { return b.status === 'noshow'; }).length;
    var fin = today.filter(function (b) { return b.status === 'completed' || b.status === 'cancelled' || b.status === 'noshow'; }).length;
    m.rateNoShow = fin > 0 ? Math.round(noShow / fin * 1000) / 10 : 0;
    m.upcoming = m.upcoming.slice(0, 8);
    return m;
  }
  function renderManagerDashboard() { return renderStaffDashboard({ vm: managerVM(), trendUrl: '/manager/trend', manager: true }); }

  // ---------- HTML identical to Views/Shared/_RingCard.cshtml + Views/Staff/Dashboard/_DashboardContent.cshtml ----------
  function ring(title, pct, color, big, small, legend, track) {
    pct = Math.max(0, Math.min(100, pct)); var p = p2(pct);
    return '<div class="fuji-ring-card">\n<div class="fuji-ring-title">' + esc(title) + '</div>\n<svg class="fuji-ring-svg" viewBox="0 0 36 36" role="img" aria-label="' + esc(title + ': ' + big) + '">\n' +
      '<circle cx="18" cy="18" r="15.2" fill="none" stroke="' + (track || 'var(--fuji-gray-200)') + '" stroke-width="3.4" />\n' +
      (pct > 0 ? '<circle cx="18" cy="18" r="15.2" fill="none" stroke="' + color + '" stroke-width="3.4" stroke-linecap="round" pathLength="100" stroke-dasharray="' + p + ' 100" transform="rotate(-90 18 18)" />\n' : '') +
      '<text x="18" y="18.5" text-anchor="middle" font-size="7" font-weight="700" fill="var(--fuji-gray-900)">' + esc(big) + '</text>\n' +
      (small ? '<text x="18" y="23.5" text-anchor="middle" font-size="3.2" fill="var(--fuji-gray-600)">' + esc(small) + '</text>' : '') +
      '\n</svg>\n<div class="fuji-ring-legend">\n' + legend.map(function (l) { return '<span><i class="fuji-ring-dot" style="background:' + l[1] + '"></i>' + esc(l[0]) + '</span>'; }).join('\n') + '\n</div>\n</div>\n';
  }
  function renderStaffDashboard(o) {
    o = o || {};
    var m = o.vm || dashboardVM(), h = '';
    var maxDay = Math.max(1, Math.max(m.todayTotal, m.yesterdayTotal)), yW = Math.floor(m.yesterdayTotal * 100 / maxDay), tW = Math.floor(m.todayTotal * 100 / maxDay);
    var nsColor = m.rateNoShow > 20 ? 'var(--fuji-danger)' : 'var(--fuji-success-dark)';
    h += '<div class="fuji-kpi-row mb-4">\n    <div class="fuji-kpi-card">\n        <div class="fuji-kpi-top">\n            <span class="fuji-kpi-label">Today\u2019s bookings</span>\n';
    if (m.trend !== null) { var tc = m.trend > 0 ? 'up' : m.trend < 0 ? 'down' : 'flat', ti = m.trend > 0 ? 'bi-arrow-up-right' : m.trend < 0 ? 'bi-arrow-down-right' : 'bi-dash'; h += '            <span class="fuji-kpi-chip ' + tc + '"><i class="bi ' + ti + '"></i>' + Math.abs(m.trend) + '%</span>\n'; }
    h += '        </div>\n        <div class="fuji-kpi-value">' + m.todayTotal + '</div>\n        <div class="fuji-kpi-cmp">\n' +
      '            <div class="fuji-kpi-cmp-row"><span>Yesterday</span><div class="fuji-kpi-cmp-bar"><i style="width:' + yW + '%"></i></div><b>' + m.yesterdayTotal + '</b></div>\n' +
      '            <div class="fuji-kpi-cmp-row"><span>Today</span><div class="fuji-kpi-cmp-bar"><i class="now" style="width:' + tW + '%"></i></div><b>' + m.todayTotal + '</b></div>\n        </div>\n' +
      '        <div class="fuji-kpi-foot">' + (m.trend !== null ? 'Compared with yesterday' : 'No data from yesterday to compare') + '</div>\n    </div>\n';
    h += ring('Confirmed \u2192 Seated', m.rateSeated, 'var(--fuji-success-dark)', m.rateSeated + '%', 'on time', [[m.todaySeated + ' arrived on time', 'var(--fuji-success-dark)'], [m.todayNoShow + ' no-show', 'var(--fuji-danger)']]);
    h += ring('Tables available', m.tTotal > 0 ? 100 * m.tAvail / m.tTotal : 0, 'var(--fuji-warning)', m.tAvail + '/' + m.tTotal, 'tables free', [[m.tAvail + ' available', 'var(--fuji-warning)'], [m.tOcc + ' in use', 'var(--fuji-gray-300)']]);
    h += ring('No-show rate', m.rateNoShow, nsColor, m.rateNoShow + '%', 'no-show', [[m.todayNoShow + ' no-show', nsColor], [m.todayTotal + ' total bookings', 'var(--fuji-gray-300)']]);
    h += '\n</div>\n\n';
    var od = m.upcoming.filter(function (b) { return b.overdue; });
    h += '<div class="fuji-flow-section mb-4">\n    <div class="fuji-flow-title">\n        <i class="bi bi-lightning-charge-fill" style="color:var(--fuji-primary);"></i>Real-time operations\n    </div>\n    <div class="fuji-flow-row">\n';
    h += '        <div class="fuji-flow-card">\n            <div class="fuji-flow-head">\n                <span class="fuji-flow-head-title">\n                    <i class="bi bi-clock-history" style="color:var(--fuji-primary);"></i>Upcoming (2 hours)\n                </span>\n                <span class="fuji-flow-badge">' + m.upcoming.length + '</span>\n            </div>\n            <div class="fuji-flow-list">\n';
    h += m.upcoming.length ? m.upcoming.map(function (b) {
      return '                <a href="bookings.html?detail=' + b.id + '" class="fuji-upcoming-item text-decoration-none">\n                    <div class="fuji-time-chip ' + (b.overdue ? 'overdue' : '') + '">' + b.time + '</div>\n                    <div class="fuji-upcoming-info">\n                        <div class="fuji-upcoming-name">' + esc(b.name) + '</div>\n                        <div class="fuji-upcoming-meta">' + b.party + ' ' + (b.party === 1 ? 'guest' : 'guests') + ' \u00B7 ' + esc(b.phone) + '</div>\n                        <div class="fuji-upcoming-meta ' + (b.overdue ? 'overdue-text' : '') + '">' + b.until + '</div>\n                    </div>\n                    <span class="fuji-upcoming-table">' + esc(b.table) + '</span>\n                </a>\n';
    }).join('') : '                <div class="fuji-flow-empty"><i class="bi bi-calendar-x"></i>No bookings in the next 2 hours</div>\n';
    h += '            </div>\n        </div>\n\n';
    h += '        <div class="fuji-flow-card">\n            <div class="fuji-flow-head">\n                <span class="fuji-flow-head-title">\n                    <i class="bi bi-hourglass-split" style="color:#22C55E;"></i>Tables ending soon\n                </span>\n                <span class="fuji-flow-badge">' + m.ending.length + '</span>\n            </div>\n            <div class="fuji-flow-list">\n';
    h += m.ending.length ? m.ending.map(function (t) {
      return '                <div class="fuji-ending-item">\n                    <div>\n                        <div class="fuji-ending-name">' + esc(t.name) + '</div>\n                        <div class="fuji-ending-sub">' + t.cap + ' seats \u00B7 Floor ' + t.floor + '</div>\n                    </div>\n                    <span class="fuji-ending-time ' + (t.left <= 10 ? 'soon' : '') + '">' + t.disp + '</span>\n                </div>\n';
    }).join('') : '                <div class="fuji-flow-empty"><i class="bi bi-check2-circle"></i>No tables are ending soon</div>\n';
    h += '            </div>\n        </div>\n\n';
    h += '        <div class="fuji-flow-card">\n            <div class="fuji-flow-head">\n                <span class="fuji-flow-head-title">\n                    <i class="bi bi-exclamation-triangle" style="color:var(--fuji-primary);"></i>Needs attention\n                </span>\n                <span class="fuji-flow-badge">' + od.length + '</span>\n            </div>\n            <div class="fuji-flow-list">\n';
    h += od.length ? od.map(function (b) {
      return '                <a href="bookings.html?detail=' + b.id + '" class="fuji-alert-item text-decoration-none">\n                    <span class="fuji-alert-icon"><i class="bi bi-hourglass-split"></i></span>\n                    <div>\n                        <div class="fuji-alert-name">' + esc(b.name) + '</div>\n                        <div class="fuji-alert-sub"><span class="phone">' + esc(b.phone) + '</span> \u00B7 ' + b.until + '</div>\n                    </div>\n                </a>\n';
    }).join('') : '                <div class="fuji-flow-empty"><i class="bi bi-emoji-smile"></i>Nothing needs attention</div>\n';
    h += '            </div>\n        </div>\n\n    </div>\n</div>\n\n';
    h += '<div class="fuji-flow-section ' + (o.manager ? 'mb-4' : 'mt-4') + '">\n    <div class="fuji-flow-title">\n        <i class="bi bi-graph-up-arrow" style="color:var(--fuji-primary);"></i>Trends &amp; analysis\n    </div>\n    <div class="fuji-trend-row">\n\n' +
      '        <div class="fuji-trend-card fuji-trend-chart" data-trend-url="' + (o.trendUrl || '/staff/dashboard/trend') + '">\n            <div class="fuji-trend-head">\n                <div class="fuji-trend-legend">\n                    <div class="fuji-trend-legend-item"><span class="fuji-trend-dot" style="background:var(--fuji-primary);"></span>Total bookings</div>\n                    <div class="fuji-trend-legend-item"><span class="fuji-trend-dot" style="background:#22C55E;"></span>Seated guests</div>\n                </div>\n                <div class="fuji-period-tabs">\n                    <button type="button" class="active" data-period="week">Week</button>\n                    <button type="button" data-period="month">Month</button>\n                    <button type="button" data-period="year">Year</button>\n                </div>\n            </div>\n            <div class="fuji-trend-svg"></div>\n        </div>\n\n' +
      '        <div class="fuji-heat-card">\n            <div class="fuji-flow-head-title" style="margin-bottom:0.7rem;">\n                <i class="bi bi-fire" style="color:var(--fuji-primary);"></i>Today\u2019s peak hours\n            </div>\n            <div class="fuji-heat-grid">\n';
    m.peak.forEach(function (c, i) {
      var bg, fg; if (c === 0) { bg = '#F3F4F5'; fg = '#C2C6CC'; } else if (c <= 2) { bg = '#FBE2DE'; fg = '#96281B'; } else if (c <= 4) { bg = '#F0AEA3'; fg = '#7A1F14'; } else if (c <= 7) { bg = '#DD6C58'; fg = '#FFFFFF'; } else { bg = '#C0392B'; fg = '#FFFFFF'; }
      h += '                <div class="fuji-heat-item">\n                    <div class="fuji-heat-cell" style="background:' + bg + '; color:' + fg + ';">' + c + '</div>\n                    <div class="fuji-heat-hour">' + (i + 8) + 'h</div>\n                </div>\n';
    });
    h += '            </div>\n        </div>\n\n    </div>\n</div>\n';
    return h;
  }

  // ---------- trend data (history is fixed demo data, the last point is today / this month) ----------
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function trend(period) {
    var s = S(), today = F.forDate(s.date), tb = today.length, ts = today.filter(function (b) { return b.status === 'seated' || b.status === 'completed'; }).reduce(function (a, b) { return a + b.party; }, 0);
    var out = [], p = s.date.split('-'), i;
    function day(back) { var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) - back * 86400000); return { dow: d.getUTCDay(), d: d.getUTCDate(), m: d.getUTCMonth() }; }
    if (period === 'month') {
      for (i = 29; i >= 0; i--) { var x = day(i), st = F.dayStats(F.addDays(s.date, -i)); out.push({ label: x.d + '/' + (x.m + 1), bookingCount: st.total, seatedGuests: st.seatedGuests }); }
    } else if (period === 'year') {
      var hist = [182, 171, 205, 224, 218, 243, 259, 251, 274, 298, 291], seat = [330, 312, 371, 405, 392, 441, 470, 455, 498, 540, 527], cm = +p[1] - 1;
      for (i = 11; i >= 0; i--) { var mi = ((cm - i) % 12 + 12) % 12, yr = (+p[0] - (cm - i < 0 ? 1 : 0)) % 100; out.push({ label: MON[mi] + '/' + pad(yr), bookingCount: i === 0 ? 96 + tb : hist[11 - i - 1 < 0 ? 0 : 10 - (i - 1)], seatedGuests: i === 0 ? 170 + ts : seat[11 - i - 1 < 0 ? 0 : 10 - (i - 1)] }); }
    } else {
      for (i = 6; i >= 0; i--) { var d = day(i), st2 = F.dayStats(F.addDays(s.date, -i)); out.push({ label: DOW[d.dow], bookingCount: st2.total, seatedGuests: st2.seatedGuests }); }
    }
    return out;
  }

  // ---------- answer the URLs the original JS asks the server for ----------
  var realFetch = g.fetch ? g.fetch.bind(g) : null;
  function jsonRes(o) { return Promise.resolve(new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
  function htmlRes(t) { return Promise.resolve(new Response(t, { status: 200, headers: { 'Content-Type': 'text/html' } })); }
  g.fetch = function (url, opts) {
    var raw = String(url && url.url ? url.url : url), path = raw.split('?')[0].replace(/^https?:\/\/[^/]+/, '').toLowerCase();
    var q = new URLSearchParams(raw.split('?')[1] || '');
    if (/\/topbar\/stats$/.test(path)) return jsonRes(topbarStats());
    if (/\/staff\/dashboard\/trend$/.test(path)) return jsonRes(trend(q.get('period') || 'week'));
    if (/\/staff\/data$/.test(path)) return htmlRes(renderStaffDashboard());
    if (/\/manager\/trend$/.test(path)) return jsonRes(trend(q.get('period') || 'week'));
    if (/\/manager\/data$/.test(path)) return htmlRes(renderManagerDashboard());
    return realFetch ? realFetch(url, opts) : Promise.reject(new Error('offline demo'));
  };

  // ---------- small floating demo bar (not part of the original UI) ----------
    function mountBar() {
    var st = document.createElement('style');
    st.textContent = '#fujiDemoBtn{display:flex;align-items:center;gap:10px;width:100%;margin-top:14px;padding:10px 12px;border:0;border-radius:10px;background:#7c3aed;color:#fff;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(124,58,237,.4);transition:background .15s}' +
      '#fujiDemoBtn:hover,#fujiDemoBtn.open{background:#6d28d9}#fujiDemoBtn .chev{margin-left:auto;font-size:12px;transition:transform .2s}#fujiDemoBtn.open .chev{transform:rotate(90deg)}' +
      '#fujiDemoMenu{position:fixed;z-index:10000;width:220px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:6px;box-shadow:0 12px 32px rgba(15,25,35,.25);display:none;font:500 14px Inter,system-ui,sans-serif}' +
      '#fujiDemoMenu.show{display:block}#fujiDemoMenu a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:8px;color:#1e293b;text-decoration:none}#fujiDemoMenu a:hover{background:#f3f4f6}#fujiDemoMenu a i{color:#7c3aed;font-size:15px}#fujiDemoMenu hr{margin:4px 0;border:0;border-top:1px solid #e2e8f0;opacity:1}';
    document.head.appendChild(st);
    var nav = document.querySelector('.fuji-sidebar-nav');
    var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'fujiDemoBtn';
    btn.innerHTML = '<i class="bi bi-sliders"></i><span>Demo tools</span><i class="bi bi-chevron-right chev"></i>';
    var menu = document.createElement('div'); menu.id = 'fujiDemoMenu';
    menu.innerHTML = '<a href="#" data-a="adv"><i class="bi bi-clock-history"></i>+15 min</a><a href="#" data-a="reset"><i class="bi bi-arrow-counterclockwise"></i>Reset data</a><a href="index.html"><i class="bi bi-person-badge"></i>Switch role</a><hr><a href="../index.html"><i class="bi bi-arrow-left"></i>Back to website</a>';
    (nav || document.body).appendChild(btn); document.body.appendChild(menu);
    function close() { menu.classList.remove('show'); btn.classList.remove('open'); }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var o = !menu.classList.contains('show'); close();
      if (!o) return;
      menu.classList.add('show'); btn.classList.add('open');
      var r = btn.getBoundingClientRect();
      menu.style.left = (r.right + 8) + 'px';
      menu.style.top = Math.max(8, Math.min(r.top, innerHeight - menu.offsetHeight - 8)) + 'px';
    });
    document.addEventListener('click', function (e) { if (!menu.contains(e.target)) close(); });
    menu.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-a]'); if (!a) return; e.preventDefault();
      if (a.getAttribute('data-a') === 'adv') F.advance(15); else F.reset(); location.reload();
    });
    mobileNotice();
  }

  // The back office is built for desktop screens: when the window is (or becomes) phone / small-tablet sized, ask the visitor to switch to a computer.
  function mobileNotice() {
    var mq = window.matchMedia('(max-width: 991.98px)'), KEY = 'fuji_mobile_ok';
    function get() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } }
    function set(v) { try { if (v) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (e) {} }
    function hide() { var n = document.getElementById('fujiMobileNotice'); if (n) n.remove(); }
    function show() {
      if (document.getElementById('fujiMobileNotice')) return;
      if (!document.getElementById('fujiMobileNoticeCss')) {
        var st = document.createElement('style'); st.id = 'fujiMobileNoticeCss';
        st.textContent = '#fujiMobileNotice{position:fixed;inset:0;z-index:20000;background:rgba(10,15,25,.74);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Inter,system-ui,sans-serif}' +
          '#fujiMobileNotice .mn-card{background:#fff;border-radius:20px;max-width:380px;width:100%;padding:28px 24px 22px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.4)}' +
'#fujiMobileNotice .mn-ic{position:relative;width:64px;height:64px;border-radius:50%;background:#fff3d6;color:#f5a623;display:flex;align-items:center;justify-content:center;margin:4px auto 20px;font-size:30px;animation:mnGlow 2.4s ease-in-out infinite}' +
          '#fujiMobileNotice .mn-ic i{display:block;line-height:1;animation:mnShake 2.4s ease-in-out infinite}' +
          '#fujiMobileNotice .mn-ic::before,#fujiMobileNotice .mn-ic::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid rgba(245,166,35,.6);animation:mnRing 2.4s ease-out infinite}' +
          '#fujiMobileNotice .mn-ic::after{animation-delay:1.2s}' +
          '@keyframes mnRing{0%{transform:scale(1);opacity:.9}100%{transform:scale(2);opacity:0}}' +
          '@keyframes mnGlow{0%,100%{box-shadow:0 0 12px 2px rgba(245,166,35,.35)}50%{box-shadow:0 0 30px 10px rgba(245,166,35,.6)}}' +
          '@keyframes mnShake{0%,55%,100%{transform:rotate(0)}62%{transform:rotate(-9deg)}70%{transform:rotate(9deg)}78%{transform:rotate(-5deg)}86%{transform:rotate(3deg)}}' +
          '@media (prefers-reduced-motion:reduce){#fujiMobileNotice .mn-ic,#fujiMobileNotice .mn-ic i,#fujiMobileNotice .mn-ic::before,#fujiMobileNotice .mn-ic::after{animation:none}}' +
          '#fujiMobileNotice h2{font-size:18px;font-weight:700;color:#111827;margin:0 0 8px}' +
          '#fujiMobileNotice p{font-size:14px;line-height:1.55;color:#5b6472;margin:0 0 20px}' +
          '#fujiMobileNotice button,#fujiMobileNotice a{display:block;width:100%;box-sizing:border-box;border:0;border-radius:12px;padding:12px 14px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;text-decoration:none}' +
          '#fujiMobileNotice .mn-go{background:#c0392b;color:#fff;margin-bottom:8px}#fujiMobileNotice .mn-web{background:#f1f3f7;color:#1f2937}';
        document.head.appendChild(st);
      }
      var n = document.createElement('div'); n.id = 'fujiMobileNotice'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', 'fujiMobileNoticeTitle');
      n.innerHTML = '<div class="mn-card"><div class="mn-ic"><i class="bi bi-exclamation-triangle-fill"></i></div><h2 id="fujiMobileNoticeTitle">Best viewed on a computer</h2><p>The staff and manager back office is designed for desktop screens. For the best experience, please switch to a computer or open this page in a wider window.</p><button type="button" class="mn-go">Continue anyway</button><a class="mn-web" href="../index.html">Back to website</a></div>';
      document.body.appendChild(n);
      var go = n.querySelector('.mn-go'); go.focus();
      function ok() { set(true); hide(); }
      go.addEventListener('click', ok);
      n.addEventListener('keydown', function (e) { if (e.key === 'Escape') ok(); });
    }
    function check() { if (mq.matches) { if (!get()) show(); } else { set(false); hide(); } }
    if (mq.addEventListener) mq.addEventListener('change', check); else mq.addListener(check);
    check();
  }
  g.FujiDemo = { nowDate: nowDate, role: role, setRole: setRole, renderStaffDashboard: renderStaffDashboard, renderManagerDashboard: renderManagerDashboard, ring: ring, p2: p2, mountBar: mountBar, topbarStats: topbarStats, esc: esc };
})(window);
