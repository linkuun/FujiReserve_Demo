/* FujiReserve static demo – Manager Report (Báo cáo).
   Renders the same HTML as Views/Manager/Report/Index.cshtml (English text); numbers follow ReportService.GetReportAsync.
   Daily figures come from Fuji.dayStats() (same source as the dashboard trend chart). */
(function (g) {
  'use strict';
  var F = g.Fuji, D = g.FujiDemo; if (!F || !D) return;
  function esc(s) { return D.esc(String(s)); }
  function f(v) { return String(Math.round(v * 100) / 100); }                  // "0.##"
  function r1(v) { return Math.round(v * 10) / 10; }
  function dmy(d) { var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function dm(d) { var p = d.split('-'); return p[2] + '/' + p[1]; }
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function dow(d) { return DOW[new Date(F.dayNum(d) * 86400000).getUTCDay()]; }
  var NS_WARN = 20;                                                              // ManagerDashboardViewModel.NoShowWarningThresholdPercent

  function build(from, to) {
    var days = F.dayNum(to) - F.dayNum(from);
    if (days > 90) from = F.addDays(to, -89);                                    // ReportService: clamp to 90 days
    var n = F.dayNum(to) - F.dayNum(from) + 1, daily = [], i;
    for (i = 0; i < n; i++) {
      var d = F.addDays(from, i), s = F.dayStats(d), fin = s.checkedOut + s.cancelled + s.noShow;
      daily.push({ date: d, total: s.total, online: s.online, walkIn: s.walkin, seated: s.seated, cancelled: s.cancelled, noShow: s.noShow, guests: s.guests, noShowRate: fin > 0 ? r1(s.noShow / fin * 100) : 0 });
    }
    var vm = { from: from, to: to, days: n, daily: daily, total: 0, guests: 0, online: 0, walkIn: 0, seated: 0, checkedOut: 0, cancelled: 0, noShow: 0 };
    for (i = 0; i < n; i++) { var x = F.dayStats(daily[i].date); vm.total += x.total; vm.guests += x.guests; vm.online += x.online; vm.walkIn += x.walkin; vm.seated += x.seated; vm.checkedOut += x.checkedOut; vm.cancelled += x.cancelled; vm.noShow += x.noShow; }
    var finished = vm.checkedOut + vm.cancelled + vm.noShow;
    vm.noShowRate = finished > 0 ? r1(vm.noShow / finished * 100) : 0;
    vm.occupancy = vm.total > 0 ? r1(vm.checkedOut / vm.total * 100) : 0;
    return vm;
  }

  function spark(vals) {
    if (vals.length < 2) return '';
    var max = Math.max(1, Math.max.apply(null, vals));
    return vals.map(function (v, i) { return f(280 * i / (vals.length - 1)) + ',' + f(32 - 28 * v / max); }).join(' ');
  }

  function chartSvg(vm) {
    var days = vm.daily, n = days.length, chartW = 900, leftPad = 40, baseline = 180, topY = 20, plotW = chartW - leftPad - 20, plotH = baseline - topY;
    var rawMax = Math.max(1, Math.max(Math.max.apply(null, days.map(function (d) { return d.total; })), Math.max.apply(null, days.map(function (d) { return d.seated; }))));
    var niceMax = Math.floor((rawMax + 9) / 10) * 10, step = n > 0 ? plotW / n : plotW, barW = Math.max(4, Math.min(44, step * 0.55)), today = F.state().date;
    var bars = '', labels = '', pts = [], i;
    for (i = 0; i < n; i++) {
      var d = days[i], cx = leftPad + step * i + step / 2, barH = d.total / niceMax * plotH, barY = baseline - barH, barX = cx - barW / 2, isToday = d.date === today;
      bars += '<rect x="' + f(barX) + '" y="' + f(barY) + '" width="' + f(barW) + '" height="' + f(barH) + '" rx="4" fill="' + (isToday ? 'var(--fuji-coral-dark)' : 'var(--fuji-coral)') + '"><title>' + dmy(d.date) + ': ' + d.total + ' booking' + (d.total === 1 ? '' : 's') + '</title></rect>';
      pts.push({ x: cx, y: baseline - d.seated / niceMax * plotH });
      if (vm.days <= 14 || +d.date.split('-')[2] === 1) labels += '<text x="' + f(cx) + '" y="202" text-anchor="middle" font-size="12" font-weight="' + (isToday ? '700' : '600') + '" fill="' + (isToday ? 'var(--fuji-coral)' : 'var(--fuji-gray-600)') + '">' + dm(d.date) + '</text>';
    }
    var path = '', dots = '';
    if (pts.length >= 2) {
      path = 'M' + f(pts[0].x) + ',' + f(pts[0].y);
      for (i = 0; i < pts.length - 1; i++) {
        var p0 = i === 0 ? pts[0] : pts[i - 1], p1 = pts[i], p2 = pts[i + 1], p3 = i + 2 < pts.length ? pts[i + 2] : pts[i + 1];
        var c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6, c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
        var top = Math.min(p1.y, p2.y), bot = Math.max(p1.y, p2.y);
        c1y = Math.min(bot, Math.max(top, c1y)); c2y = Math.min(bot, Math.max(top, c2y));
        path += ' C' + f(c1x) + ',' + f(c1y) + ' ' + f(c2x) + ',' + f(c2y) + ' ' + f(p2.x) + ',' + f(p2.y);
      }
    }
    pts.forEach(function (p) { dots += '<circle cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="3" fill="var(--fuji-navy)"/>'; });
    var grid = '';
    for (var k = 0; k <= 3; k++) {
      var gy = baseline - plotH * k / 3, gv = Math.floor(niceMax * k / 3);
      grid += '<line x1="' + f(leftPad) + '" y1="' + f(gy) + '" x2="' + f(chartW - 20) + '" y2="' + f(gy) + '" stroke="#eef1f5" stroke-width="1"/>';
      grid += '<text x="' + f(leftPad - 6) + '" y="' + f(gy + 4) + '" text-anchor="end" font-size="12" fill="var(--fuji-gray-600)">' + gv + '</text>';
    }
    var label = vm.from === vm.to ? dmy(vm.from) : dmy(vm.from) + ' \u2013 ' + dmy(vm.to);
    return '            <svg viewBox="0 0 900 220" width="100%" height="260" role="img"\n                 aria-label="Bar chart of total bookings and line of seated guests for ' + label + '">\n                ' + grid + '\n                ' + bars + '\n' +
      (path ? '                    <path d="' + path + '" fill="none" stroke="var(--fuji-navy)" stroke-width="2.5" stroke-linecap="round"/>\n' : '') + '                ' + dots + '\n                ' + labels + '\n            </svg>\n' +
      '            <div class="rpt-chart-legend">\n                <span class="d-flex align-items-center gap-1">\n                    <span class="rpt-legend-dot" style="background:var(--fuji-coral)"></span>\n                    Total bookings\n                </span>\n                <span class="d-flex align-items-center gap-1"\n                      title="Seated = bookings that were assigned a table (guests actually sat down), including online guests who arrived and walk-ins, even after checkout.">\n                    <span class="rpt-legend-line"></span>\n                    Seated\n                </span>\n            </div>\n';
  }

  function pageHtml(from, to) {
    var today = F.state().date, vm = build(from, to), h = '';
    var label = vm.from === vm.to ? dmy(vm.from) : dmy(vm.from) + ' \u2013 ' + dmy(vm.to);
    // filter
    h += '<div class="fuji-card rpt-filter-card mb-4">\n    <div class="fuji-card-body">\n        <form method="get" class="rpt-filter">\n            <div>\n                <label class="rpt-filter-label">From date</label>\n                <input type="date"\n                       name="from"\n                       value="' + vm.from + '"\n                       max="' + vm.to + '"\n                       class="rpt-date-input" />\n            </div>\n            <div>\n                <label class="rpt-filter-label">To date</label>\n                <input type="date"\n                       name="to"\n                       value="' + vm.to + '"\n                       max="' + today + '"\n                       class="rpt-date-input" />\n            </div>\n            <div class="d-flex gap-2">\n                <button type="submit" class="btn btn-staff-primary btn-sm px-4">\n                    <i class="bi bi-search me-1"></i>View report\n                </button>\n' +
      '                <a href="report.html?from=' + F.addDays(today, -6) + '&to=' + today + '"\n                   class="btn btn-staff-outline btn-sm">7 days</a>\n                <a href="report.html?from=' + F.addDays(today, -29) + '&to=' + today + '"\n                   class="btn btn-staff-outline btn-sm">30 days</a>\n            </div>\n        </form>\n    </div>\n</div>\n\n';
    // row 1
    var nsColor = vm.noShowRate > NS_WARN ? 'var(--fuji-danger)' : 'var(--fuji-success-dark)';
    var sb = spark(vm.daily.map(function (d) { return d.total; })), sg = spark(vm.daily.map(function (d) { return d.guests; }));
    var totalOW = vm.online + vm.walkIn, onlinePct = totalOW === 0 ? 0 : Math.round(vm.online / totalOW * 100), walkinPct = totalOW === 0 ? 0 : 100 - onlinePct;
    h += '<div class="rpt-top mb-4">\n\n    <div class="rpt-kpi-stack">\n';
    [['Total bookings', vm.total, sb, 'Bookings per day'], ['Total guests', vm.guests, sg, 'Guests per day']].forEach(function (k) {
      h += '        <div class="fuji-kpi-card">\n            <div class="fuji-kpi-top"><span class="fuji-kpi-label">' + k[0] + '</span></div>\n            <div class="fuji-kpi-value">' + k[1] + '</div>\n' +
        (k[2].length ? '                <svg class="fuji-kpi-spark" viewBox="0 0 280 36" preserveAspectRatio="none" role="img" aria-label="' + k[3] + '"><polyline points="' + k[2] + '" /></svg>\n' : '') +
        '            <div class="fuji-kpi-foot">Last ' + vm.days + (vm.days === 1 ? ' day' : ' days') + '</div>\n        </div>\n';
    });
    h += '    </div>\n\n';
    h += D.ring('Completion rate', vm.occupancy, 'var(--fuji-success-dark)', vm.occupancy + '%', vm.checkedOut + ' / ' + vm.total + ' bookings', [[vm.checkedOut + ' completed', 'var(--fuji-success-dark)'], [(vm.total - vm.checkedOut) + ' not completed', 'var(--fuji-gray-300)']]);
    h += D.ring('No-show rate', vm.noShowRate, nsColor, vm.noShowRate + '%', vm.noShow + ' / ' + vm.total + ' bookings', [[vm.noShow + ' no-show', nsColor], [(vm.total - vm.noShow) + ' remaining', 'var(--fuji-gray-300)']]);
    h += D.ring('Booking source', onlinePct, 'var(--fuji-primary)', String(totalOW), 'bookings', [['Online \u00B7 ' + vm.online + ' (' + onlinePct + '%)', 'var(--fuji-primary)'], ['Walk-in \u00B7 ' + vm.walkIn + ' (' + walkinPct + '%)', 'var(--fuji-navy)']], totalOW === 0 ? 'var(--fuji-gray-200)' : 'var(--fuji-navy)');
    h += '\n</div>\n\n';
    // row 2
    h += '<div class="fuji-card mb-4">\n    <div class="fuji-card-header">\n        <h5 class="fuji-card-title">\n            <i class="bi bi-bar-chart-line"></i>\n            Bookings by day\n        </h5>\n        <span class="text-muted small">' + label + ' \u00B7 ' + vm.days + (vm.days === 1 ? ' day' : ' days') + '</span>\n    </div>\n    <div class="fuji-card-body">\n';
    h += vm.daily.some(function (d) { return d.total > 0; }) ? chartSvg(vm) : '            <div class="fuji-empty py-4">\n                <i class="bi bi-bar-chart"></i>\n                <p>No data in this period</p>\n            </div>\n';
    h += '    </div>\n</div>\n\n';
    // row 3
    h += '<div class="fuji-card">\n    <div class="fuji-card-header">\n        <h5 class="fuji-card-title">\n            <i class="bi bi-table"></i>\n            Details by day\n        </h5>\n        <span class="text-muted small">' + vm.total + (vm.total === 1 ? ' booking' : ' bookings') + ' \u00B7 ' + vm.days + (vm.days === 1 ? ' day' : ' days') + '</span>\n    </div>\n\n';
    h += '        <div class="table-responsive">\n            <table class="fuji-table">\n                <thead>\n                    <tr>\n                        <th>Date</th>\n                        <th class="text-center">Total</th>\n                        <th class="text-center">Online</th>\n                        <th class="text-center">Walk-in</th>\n                        <th class="text-center">Seated</th>\n                        <th class="text-center">Cancelled</th>\n                        <th class="text-center">No-show</th>\n                        <th class="text-center">Guests</th>\n                        <th class="text-center">No-show %</th>\n                    </tr>\n                </thead>\n                <tbody>\n';
    function dash(v, wrap) { return v > 0 ? (wrap ? wrap(v) : String(v)) : '\u2014'; }
    vm.daily.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (d) {
      var isToday = d.date === today, cls = (isToday ? 'rpt-row-today' : '') + ' ' + (d.total === 0 ? 'text-muted' : '');
      var nsCls = d.noShowRate > 30 ? 'text-danger fw-700' : d.noShowRate > 15 ? 'text-warning fw-600' : 'text-success';
      h += '                        <tr class="' + cls + '">\n                            <td>\n                                <div class="fw-600">' + dmy(d.date) + '</div>\n                                <div class="text-muted small">' + dow(d.date) + (isToday ? '\n                                        <span class="rpt-badge-today ms-1">Today</span>' : '') + '\n                                </div>\n                            </td>\n' +
        '                            <td class="text-center fw-700">\n                                ' + dash(d.total) + '\n                            </td>\n' +
        '                            <td class="text-center">\n                                ' + dash(d.online) + '\n                            </td>\n' +
        '                            <td class="text-center">\n                                ' + dash(d.walkIn) + '\n                            </td>\n' +
        '                            <td class="text-center">\n                                ' + (d.seated > 0 ? '<span class="text-success fw-600">' + d.seated + '</span>' : '<span class="text-muted">\u2014</span>') + '\n                            </td>\n' +
        '                            <td class="text-center">\n                                ' + (d.cancelled > 0 ? '<span class="text-secondary">' + d.cancelled + '</span>' : '<span class="text-muted">\u2014</span>') + '\n                            </td>\n' +
        '                            <td class="text-center">\n                                ' + (d.noShow > 0 ? '<span class="text-danger fw-600">' + d.noShow + '</span>' : '<span class="text-muted">\u2014</span>') + '\n                            </td>\n' +
        '                            <td class="text-center fw-600">\n                                ' + dash(d.guests) + '\n                            </td>\n' +
        '                            <td class="text-center">\n                                ' + (d.noShowRate > 0 ? '<span class="' + nsCls + '">' + d.noShowRate + '%</span>' : '<span class="text-muted">\u2014</span>') + '\n                            </td>\n                        </tr>\n';
    });
    h += '                </tbody>\n                <tfoot>\n                    <tr class="rpt-table-footer">\n                        <td><strong>Total</strong></td>\n                        <td class="text-center fw-700">' + vm.total + '</td>\n                        <td class="text-center fw-600">' + vm.online + '</td>\n                        <td class="text-center fw-600">' + vm.walkIn + '</td>\n                        <td class="text-center fw-600 text-success">' + vm.seated + '</td>\n                        <td class="text-center fw-600 text-secondary">' + vm.cancelled + '</td>\n                        <td class="text-center fw-600 text-danger">' + vm.noShow + '</td>\n                        <td class="text-center fw-700">' + vm.guests + '</td>\n                        <td class="text-center fw-700\n                            ' + (vm.noShowRate > NS_WARN ? 'text-danger' : 'text-success') + '">\n                            ' + vm.noShowRate + '%\n                        </td>\n                    </tr>\n                </tfoot>\n            </table>\n        </div>\n</div>\n';
    return h;
  }

  g.FujiReport = { pageHtml: pageHtml, build: build };
})(window);
