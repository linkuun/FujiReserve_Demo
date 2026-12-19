/* FujiReserve static demo – Table map (Sơ đồ bàn) + Walk-in adapter.
   Renders the same HTML as Views/Staff/Timeline/Index.cshtml, _TimelineRow.cshtml and Views/Staff/WalkIn/_WalkInFormPartial.cshtml
   (English text) and answers: GET /timeline/checkoccupied, GET /walkin?tableId=, POST /walkin/assign.
   Block positions follow TimelineService.GetTimelineAsync; walk-in rules follow BookingService.AssignWalkInAsync. */
(function (g) {
  'use strict';
  var F = g.Fuji, B = g.FujiBookings; if (!F || !B) return;
  function S() { return F.state(); }
  var esc = B.esc;
  function css(n) { return String(Math.round(n * 1000) / 1000); }
  function tableObj(id) { return B.tableObj(id); }

  /* ───────────── TimelineService ───────────── */
  function timelineVM(date) {
    var open = F.C.OPEN, close = F.C.CLOSE, total = close - open, tStart = F.abs(date, open), tEnd = F.abs(date, close), n = F.nowAbs();
    var isToday = date === S().date;
    function rowOf(t) {
      var blocks = [], cur = false;
      S().bookings.forEach(function (b) {
        if (b.tables.indexOf(t.id) < 0) return;
        if (b.status !== 'confirmed' && b.status !== 'seated' && b.status !== 'completed') return;
        var st = F.abs(b.date, b.start), en = F.abs(b.date, F.endOf(b));
        if (isToday && b.status !== 'completed' && st <= n && en > n) cur = true;
        if (!(st < tEnd && en > tStart)) return;
        var eff = (b.status === 'completed' && b.outAt != null) ? b.outAt : en;
        var bs = Math.max(st, tStart), be = Math.min(eff, tEnd);
        if (bs >= be) return;
        var left = Math.min(100, Math.max(0, (bs - tStart) / total * 100));
        var width = Math.min(100 - left, Math.max(0.5, (be - bs) / total * 100));
        blocks.push({ b: b, left: left, width: width, st: st, en: en });
      });
      blocks.sort(function (a, c) { return a.st - c.st; });
      return { t: t, blocks: blocks, occupiedNow: cur };
    }
    function sorted(floor) { return F.TABLES.filter(function (t) { return t.active && t.floor === floor; }).sort(function (a, c) { return a.cap - c.cap || a.id - c.id; }).map(rowOf); }
    var avail = 0, reserved = 0, seated = 0;
    F.usable().forEach(function (t) { var s = F.tableState(t.id); if (s === 'free') avail++; else if (s === 'reserved') reserved++; else seated++; });
    return { date: date, isToday: isToday, open: open, close: close, total: total, floor1: sorted(1), floor2: sorted(2), avail: avail, reserved: reserved, seated: seated };
  }

  /* ───────────── _TimelineRow.cshtml ───────────── */
  function rowHtml(r) {
    var t = r.t, h = '<div class="tl-row"\n     data-table-id="' + t.id + '"\n     data-table-name="' + esc(t.name) + '"\n     data-capacity="' + t.cap + '"\n     data-occupied="' + (r.occupiedNow ? 'true' : 'false') + '">\n\n' +
      '    <div class="tl-row-label">\n        <div class="tl-row-name">' + esc(t.name) + '</div>\n        <div class="tl-row-capacity">\n            <i class="bi bi-people"></i> ' + t.cap + '\n        </div>\n    </div>\n\n    <div class="tl-row-track" data-table-id="' + t.id + '">\n';
    r.blocks.forEach(function (k) {
      var b = k.b, cls = b.status === 'seated' ? 'block-seated' : b.status === 'completed' ? 'block-checkedout' : 'block-confirmed', walk = b.source === 'walkin';
      h += '            <a href="bookings.html?detail=' + b.id + '"\n               class="tl-block js-open-detail ' + cls + '"\n               style="left:' + css(k.left) + '%;width:' + css(k.width) + '%"\n               data-id="' + b.id + '"\n               data-guest="' + esc(b.name) + '"\n               data-phone="' + esc(b.phone) + '"\n               data-party="' + b.party + '"\n               data-time="' + B.hmAbs(k.st) + ' \u2013 ' + B.hmAbs(k.en) + '"\n               data-notes="' + esc(b.note) + '"\n               data-type="' + (walk ? 'WalkIn' : 'Online') + '">\n' +
        '                <i class="bi ' + (walk ? 'bi-person-walking' : 'bi-globe2') + ' tl-block-icon"></i>\n                <span class="tl-block-text">' + esc(b.name) + '</span>\n            </a>\n';
    });
    return h + '    </div>\n</div>\n';
  }

  /* ───────────── Timeline/Index.cshtml (toolbar + timeline card) ───────────── */
  function pageHtml(date) {
    var vm = timelineVM(date), today = S().date, px = 1.8, width = Math.round(vm.total * px);
    var h = '<div class="tl-toolbar">\n    <div class="tl-legend-row">\n';
    if (vm.isToday) {
      h += '            <span class="tl-legend-chip tone-mint">\n                <span class="dot"></span>Available (<span id="cntAvail">' + vm.avail + '</span>)\n            </span>\n' +
        '            <span class="tl-legend-chip tone-sky">\n                <span class="dot"></span>Reserved (<span id="cntReserved">' + vm.reserved + '</span>)\n            </span>\n' +
        '            <span class="tl-legend-chip tone-gold">\n                <span class="dot"></span>In use (<span id="cntSeated">' + vm.seated + '</span>)\n            </span>\n';
    } else {
      h += '            <span class="tl-legend-note">\n                <i class="bi bi-info-circle me-1"></i>Table status figures are only shown when viewing "Today"\n            </span>\n';
    }
    h += '    </div>\n\n    <div class="tl-date-nav">\n        <a class="tl-date-btn"\n           href="timeline.html?date=' + F.addDays(date, -1) + '">\n            <i class="bi bi-chevron-left"></i>\n        </a>\n\n' +
      '        <form method="get" class="tl-date-form">\n            <input type="date"\n                   name="date"\n                   value="' + date + '"\n                   onchange="this.form.submit()" />\n        </form>\n\n' +
      '        <a class="tl-date-btn"\n           href="timeline.html?date=' + F.addDays(date, 1) + '">\n            <i class="bi bi-chevron-right"></i>\n        </a>\n    </div>\n';
    if (!vm.isToday) h += '\n        <a class="tl-btn-pill tone-outline"\n           href="timeline.html?date=' + today + '">\n            <i class="bi bi-calendar-event"></i>Today\n        </a>\n';
    if (vm.isToday) h += '\n        <button type="button"\n                class="tl-btn-pill tone-coral"\n                id="btnNowReset">\n            <i class="bi bi-record-circle"></i>Current time\n        </button>\n';
    h += '</div>\n\n<div class="fuji-card tl-wrapper">\n\n    <div class="tl-scroll-outer" id="tlScrollOuter">\n        <div class="tl-scroll-inner" id="tlScrollInner"\n             style="width:' + width + 'px">\n\n';
    if (vm.isToday) h += '                <div class="tl-now-line" id="tlNowLine">\n                    <div class="tl-now-badge" id="tlNowBadge">--:--</div>\n                </div>\n\n';
    h += '            <div class="tl-ruler" id="tlRuler">\n';
    var m;
    for (m = vm.open; m <= vm.close; m += 30) h += '                    <div class="tl-ruler-tick ' + (m % 60 === 0 ? 'tl-ruler-tick--major' : '') + '"\n                         style="left:' + css((m - vm.open) / vm.total * 100) + '%">\n                    </div>\n';
    for (m = vm.open; m <= vm.close; m += 60) h += '                    <div class="tl-ruler-mark ' + (m === vm.open ? 'tl-ruler-mark--first' : m === vm.close ? 'tl-ruler-mark--last' : '') + '" style="left:' + css((m - vm.open) / vm.total * 100) + '%">\n                        <span>' + F.fmt(m) + '</span>\n                    </div>\n';
    h += '            </div>\n\n';
    [[1, vm.floor1, 'bi-building'], [2, vm.floor2, 'bi-building-up']].forEach(function (f) {
      h += '            <div class="tl-floor-row">\n                <div class="tl-floor-row-label">\n                    <span class="tl-floor-badge"><i class="bi ' + f[2] + '"></i></span>\n                </div>\n                <div class="tl-floor-row-track">Floor ' + f[0] + '</div>\n            </div>\n';
      f[1].forEach(function (r) { h += rowHtml(r); });
    });
    h += '\n        </div>\n    </div>\n</div>\n';
    window.__timelineConfig = { isToday: vm.isToday, openHour: Math.floor(vm.open / 60), openMinute: vm.open % 60, closeHour: Math.floor(vm.close / 60), closeMinute: vm.close % 60, totalMinutes: vm.total, pxPerMinute: px };
    return h;
  }

  /* ───────────── WalkIn/_WalkInFormPartial.cshtml ───────────── */
  function walkInFormHtml(t, v) {
    v = v || {}; var n = F.nowAbs(), party = v.party != null ? v.party : 1;
    return '<div class="wi-head">\n    <div class="wi-head-title">\n        <span class="wi-icon-badge"><i class="bi bi-person-walking"></i></span>\n        Walk-in \u2013 ' + esc(t.name) + '\n    </div>\n    <button type="button" class="wi-head-close" id="btnCloseWalkInModal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n' +
      '<div class="wi-chip-strip">\n    <div class="wi-chip-row">\n        <div class="wi-chip"><span class="wi-chip-bar"></span>' + t.cap + ' guests</div>\n        <div class="wi-chip"><span class="wi-chip-bar"></span>Floor ' + t.floor + '</div>\n        <div class="wi-chip"><span class="wi-chip-bar"></span>' + B.hmAbs(n) + ' \u2013 ' + B.hmAbs(n + F.C.DUR) + '</div>\n    </div>\n</div>\n\n' +
      '<div class="wi-body">\n    <form id="walkInForm" action="/WalkIn/Assign" method="post">\n        <input name="__RequestVerificationToken" type="hidden" value="demo-token" />\n        <input type="hidden" id="TableId" name="TableId" value="' + t.id + '" />\n        <input type="hidden" id="TableName" name="TableName" value="' + esc(t.name) + '" />\n        <input type="hidden" id="TableCapacity" name="TableCapacity" value="' + t.cap + '" />\n        <input type="hidden" id="Floor" name="Floor" value="' + t.floor + '" />\n        <input type="hidden" id="BookingTime" name="BookingTime" value="' + F.addDays(F.DATE0, Math.floor(n / 1440)) + 'T' + B.hmAbs(n) + ':00" />\n\n' +
      '        <div class="wi-row-2">\n            <div class="wi-field">\n                <label class="wi-label">Party size <span class="text-danger">*</span></label>\n                <div class="wi-stepper">\n                    <button type="button" class="wi-btn-step" id="btnPartyMinus">\u2013</button>\n                    <input id="partySizeInput" name="PartySize" class="wi-party-display"\n                           type="number" min="1" max="' + t.cap + '" inputmode="numeric" value="' + party + '" />\n                    <button type="button" class="wi-btn-step" id="btnPartyPlus">+</button>\n                </div>\n                <div class="wi-hint">Up to ' + t.cap + ' guests</div>\n                <span class="text-danger small">' + esc(v.partyErr || '') + '</span>\n            </div>\n' +
      '            <div class="wi-field">\n                <label class="wi-label">Phone <span class="wi-opt">(optional)</span></label>\n                <div class="wi-input-wrap">\n                    <i class="bi bi-telephone wi-field-icon"></i>\n                    <input id="GuestPhone" name="GuestPhone" type="tel" placeholder="Phone number" value="' + esc(v.phone || '') + '" />\n                </div>\n            </div>\n        </div>\n\n' +
      '        <div class="wi-field">\n            <label class="wi-label">Guest name <span class="wi-opt">(optional)</span></label>\n            <div class="wi-input-wrap">\n                <i class="bi bi-person wi-field-icon"></i>\n                <input id="GuestName" name="GuestName" placeholder="Leave blank if not needed" value="' + esc(v.name || '') + '" />\n            </div>\n        </div>\n\n' +
      '        <div class="wi-btn-row">\n            <button type="button" class="wi-btn-cancel" id="btnCancelWalkIn">Cancel</button>\n            <button type="submit" class="wi-btn-confirm">\n                <i class="bi bi-check-lg"></i>Confirm \u2013 Seat now\n            </button>\n        </div>\n    </form>\n</div>';
  }

  /* ───────────── fetch routing ───────────── */
  function res(body, type, status) { return Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': type } })); }
  var prev = g.fetch ? g.fetch.bind(g) : null;
  g.fetch = function (url, opts) {
    var raw = String(url && url.url ? url.url : url), path = raw.split('?')[0].replace(/^https?:\/\/[^/]+/, '').toLowerCase(), q = new URLSearchParams(raw.split('?')[1] || '');
    var method = String((opts && opts.method) || 'GET').toUpperCase(), n = F.nowAbs(), id, t;
    if (/\/timeline\/checkoccupied$/.test(path)) {
      id = +q.get('tableId');
      var occ = S().bookings.some(function (b) { return (b.status === 'confirmed' || b.status === 'seated') && b.tables.indexOf(id) > -1 && F.abs(b.date, b.start) <= n && F.abs(b.date, F.endOf(b)) > n; });
      return res({ occupied: occ }, 'application/json');
    }
    if (/\/walkin$/.test(path) && method === 'GET') {
      id = +q.get('tableId'); t = tableObj(id);
      var free = t && F.freeTables(S().date, S().now, F.C.DUR, 0).some(function (x) { return x.id === id; });
      if (!free) return res({ success: false, error: 'This table is no longer free at the selected time.' }, 'application/json');
      return res(walkInFormHtml(t), 'text/html');
    }
    if (/\/walkin\/assign$/.test(path) && method === 'POST') {
      var fd = opts.body; id = +fd.get('TableId'); t = tableObj(id);
      var party = parseInt(fd.get('PartySize'), 10), name = fd.get('GuestName') || '', phone = fd.get('GuestPhone') || '';
      if (!t) return res({ success: false, error: 'Table not found.' }, 'application/json');
      if (isNaN(party) || party < 1 || party > 100) return res(walkInFormHtml(t, { party: isNaN(party) ? 1 : party, name: name, phone: phone, partyErr: isNaN(party) ? 'Please enter the number of guests' : 'Party size must be between 1 and 100' }), 'text/html');
      if (party > t.cap) return res({ success: false, error: 'Party size (' + party + ') exceeds the table capacity (' + t.cap + ').' }, 'application/json');
      var r = F.walkin(id, party, name, phone.trim() || '\u2014');
      return res(r.ok ? { success: true, bookingId: r.booking.id } : { success: false, error: r.error }, 'application/json');
    }
    return prev ? prev(url, opts) : Promise.reject(new Error('offline demo'));
  };

  g.FujiTables = { pageHtml: pageHtml, timelineVM: timelineVM };
})(window);
