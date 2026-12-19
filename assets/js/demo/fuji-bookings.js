/* FujiReserve static demo – Booking list (Danh sách booking) adapter.
   Renders the same HTML as Views/Staff/BookingManagement/* (English text) and answers the URLs the original
   front-end JS calls on the server:
     GET  /bookingmanagement/data | create | detail/{id} | edit/{id} | extendtime/{id}
     POST /bookingmanagement/create | edit | extendtime | seat/{id} | checkout/{id} | cancel/{id}
   Business rules live in store.js (same rules as BookingService). */
(function (g) {
  'use strict';
  var F = g.Fuji; if (!F) return;
  function S() { return F.state(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hmAbs(a) { return F.fmt(((a % 1440) + 1440) % 1440); }            // absolute minutes -> HH:mm
  function dayStr(a) { return F.addDays(F.DATE0, Math.floor(a / 1440)); }     // absolute minutes -> yyyy-mm-dd
  function dmy(a) { var p = dayStr(a).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function ddmm(d) { var p = d.split('-'); return p[2] + '/' + p[1]; }
  function tableObj(id) { for (var i = 0; i < F.TABLES.length; i++) if (F.TABLES[i].id === id) return F.TABLES[i]; return null; }
  function toMin(hhmm) { var p = String(hhmm || '').split(':'); return p.length >= 2 ? (+p[0]) * 60 + (+p[1]) : NaN; }

  /* ───────────── BookingCardDto (BookingBoardViewModel.cs) ───────────── */
  function toneOf(b) {
    var n = F.nowAbs(), st = F.abs(b.date, b.start);
    if (b.status === 'confirmed') return n > st ? 'red' : (st - n) / 60 <= 2 ? 'sky' : 'violet';
    return { seated: 'gold', completed: 'mint', noshow: 'red', cancelled: 'rose' }[b.status] || 'gold';
  }
  function minutesUntil(b) {
    var n = F.nowAbs(), st = F.abs(b.date, b.start), diff = st - n;
    if (b.status === 'noshow') return 'No-show';
    if (b.status === 'seated') { var m = n - (b.seatedAt != null ? b.seatedAt : st); return m >= 0 ? 'Seated ' + m + ' min' : ''; }
    if (b.status === 'completed') return 'Completed';
    if (b.status === 'cancelled') return 'Cancelled';
    if (diff <= 0) return 'Due now';
    if (diff < 60) return 'in ' + diff + ' min';
    return 'in ' + Math.floor(diff / 60) + 'h' + pad(diff % 60);
  }
  function dto(b) {
    var st = F.abs(b.date, b.start), en = F.abs(b.date, F.endOf(b)), tone = toneOf(b);
    return {
      bookingId: b.id, guestName: b.name, guestPhone: b.phone,
      bookingTime: dayStr(st) + 'T' + hmAbs(st) + ':00', endTime: dayStr(en) + 'T' + hmAbs(en) + ':00',
      partySize: b.party, tableName: F.tNames(b.tables),
      status: { confirmed: 1, seated: 2, completed: 3, cancelled: 4, noshow: 5 }[b.status], bookingType: b.source === 'walkin' ? 1 : 0,
      notes: b.note || null, seatedAt: b.seatedAt != null ? dayStr(b.seatedAt) + 'T' + hmAbs(b.seatedAt) + ':00' : null, cancelReason: b.reason || null,
      timeDisplay: F.fmt(b.start), isWalkIn: b.source === 'walkin', colorTone: tone,
      dotColorClass: 'bc-dot-' + tone, durationBadgeClass: b.status === 'noshow' ? 'bc-duration-noshow' : 'bc-duration-' + tone,
      isOverdue: b.status === 'confirmed' && F.nowAbs() > st, minutesUntilDisplay: minutesUntil(b)
    };
  }

  /* ───────────── BookingService.GetBookingBoardAsync ───────────── */
  function boardVM(date, search) {
    var n = F.nowAbs(), s = (search || '').trim().toLowerCase(), sp = s.replace(/[\s.\-]/g, '');
    var list = S().bookings.filter(function (b) {
      if (b.date !== date) return false;
      if (!s) return true;
      return b.name.toLowerCase().indexOf(s) > -1 || b.phone.replace(/[\s.\-]/g, '').indexOf(sp) > -1 || b.phone.indexOf(s) > -1;
    }).sort(function (a, b) { return a.start - b.start; });
    var vm = { date: date, searchTerm: search || '', upcoming: [], preOrdered: [], seated: [], checkedOut: [], noShow: [], cancelled: [] };
    list.forEach(function (b) {
      var d = dto(b), st = F.abs(b.date, b.start);
      if (b.status === 'confirmed') (st <= n + 120 ? vm.upcoming : vm.preOrdered).push(d);
      else if (b.status === 'seated') vm.seated.push(d);
      else if (b.status === 'completed') vm.checkedOut.push(d);
      else if (b.status === 'noshow') vm.noShow.push(d);
      else if (b.status === 'cancelled') vm.cancelled.push(d);
    });
    vm.totalCount = vm.upcoming.length + vm.preOrdered.length + vm.seated.length + vm.checkedOut.length + vm.noShow.length + vm.cancelled.length;
    return vm;
  }

  /* ───────────── _BoardCard.cshtml ───────────── */
  function cardHtml(m) {
    return '<a href="bookings.html?detail=' + m.bookingId + '" class="bc-card js-open-detail" data-id="' + m.bookingId + '">\n' +
      '    <div class="bc-card-top">\n        <span class="bc-card-time' + (m.isOverdue ? ' is-late' : '') + '">' + m.timeDisplay + '</span>\n        <span class="bc-card-duration ' + m.durationBadgeClass + '">' + esc(m.minutesUntilDisplay) + '</span>\n    </div>\n' +
      '    <div class="bc-card-name">' + esc(m.guestName) + '</div>\n' +
      '    <div class="bc-card-meta">\n        <span class="bc-card-table">' + esc(m.tableName) + '</span>\n        <span>' + m.partySize + (m.partySize === 1 ? ' guest' : ' guests') + '</span>\n    </div>\n' +
      '    <div class="bc-card-phone">' + esc(m.guestPhone) + '</div>\n' +
      (m.notes ? '    <div class="bc-card-note">' + esc(m.notes) + '</div>\n' : '') + '</a>';
  }

  /* ───────────── _BoardColumns.cshtml ───────────── */
  function columnsHtml(vm) {
    var cols = [
      ['upcoming', 'sky', 'Upcoming', 'bi-clock-history', 'No bookings'],
      ['preOrdered', 'violet', 'Pre-booked', 'bi-calendar3', 'No bookings'],
      ['seated', 'gold', 'Seated', 'bi-cup-hot', 'No guests yet'],
      ['noShow', 'red', 'No-show', 'bi-check-circle', 'No no-shows'],
      ['checkedOut', 'mint', 'Checked out', 'bi-check2-circle', 'No bookings checked out yet'],
      ['cancelled', 'rose', 'Cancelled', 'bi-x-circle', 'No cancelled bookings']
    ];
    var h = '<div class="bc-board">\n';
    cols.forEach(function (c) {
      var items = vm[c[0]];
      h += '\n    <div class="bc-column">\n        <div class="bc-column-header bc-header-' + c[1] + '">\n            <i class="bc-column-dot"></i>\n            <span class="bc-column-title">' + c[2] + '</span>\n            <span class="bc-column-count">' + items.length + '</span>\n        </div>\n        <div class="bc-column-body">\n';
      h += items.length ? items.map(cardHtml).join('\n') + '\n' : '            <div class="bc-empty">\n                <i class="bi ' + c[3] + '"></i>\n                <span>' + c[4] + '</span>\n            </div>\n';
      h += '        </div>\n    </div>\n';
    });
    h += '\n</div>\n\n<div id="bcFullData" style="display:none"\n';
    [['upcoming', 'upcoming'], ['preordered', 'preOrdered'], ['seated', 'seated'], ['checkedout', 'checkedOut'], ['noshow', 'noShow'], ['cancelled', 'cancelled']].forEach(function (k) {
      h += '     data-' + k[0] + '=\'' + JSON.stringify(vm[k[1]]).replace(/'/g, '&#39;') + '\'\n';
    });
    return h + '>\n</div>\n';
  }

  /* ───────────── Index.cshtml (toolbar + board) ───────────── */
  function boardPageHtml(date, search) {
    var vm = boardVM(date, search), isToday = date === S().date, qs = function (d) { return 'bookings.html?date=' + d + (search ? '&search=' + encodeURIComponent(search) : ''); };
    var h = '<div class="bc-toolbar">\n    <div class="bc-count-badge">\n        <span class="num-circle">' + vm.totalCount + '</span>\n        <span class="label">' + (vm.totalCount === 1 ? 'booking' : 'bookings') + ' ' + (isToday ? 'today' : 'on ' + ddmm(date)) + '</span>\n    </div>\n\n    <div class="bc-toolbar-right">\n\n';
    h += '        <div class="bc-date-nav">\n            <a class="bc-date-btn" href="' + qs(F.addDays(date, -1)) + '">\n                <i class="bi bi-chevron-left"></i>\n            </a>\n\n' +
      '            <form method="get" class="bc-date-form" id="boardFilterForm">\n                <input type="hidden" name="search" value="' + esc(search || '') + '" />\n                <input type="date" name="date" value="' + date + '" onchange="this.form.submit()" />\n            </form>\n\n' +
      '            <a class="bc-date-btn" href="' + qs(F.addDays(date, 1)) + '">\n                <i class="bi bi-chevron-right"></i>\n            </a>\n        </div>\n\n';
    h += '        <form method="get" class="bc-search-wrap">\n            <input type="hidden" name="date" value="' + date + '" />\n            <i class="bi bi-search bc-search-icon"></i>\n            <input type="text" name="search" value="' + esc(search || '') + '" placeholder="Name or phone..." />\n' +
      (search ? '            <a href="bookings.html?date=' + date + '" class="bc-search-clear">\n                <i class="bi bi-x-lg"></i>\n            </a>\n' : '') + '        </form>\n\n';
    h += '        <button type="button" class="bc-btn-create" id="btnOpenCreateBooking" data-url="/bookingmanagement/create">\n            <i class="bi bi-plus-lg"></i>Create new booking\n        </button>\n    </div>\n</div>\n\n';
    h += '<div id="boardColumnsWrap">\n' + columnsHtml(vm) + '</div>\n';
    return h;
  }

  /* ───────────── slots (SlotHelper.GenerateSlots) ───────────── */
  function genSlots(date) {
    var out = [], n = F.nowAbs();
    for (var t = F.C.OPEN; t <= F.C.CLOSE - F.C.DUR; t += F.C.SLOT) if (F.abs(date, t) >= n + F.C.LEAD) out.push(t);
    return out;
  }
  var TOKEN = '<input name="__RequestVerificationToken" type="hidden" value="demo-token" />';
  function fieldErr(errs, name) { return '<span class="text-danger small field-validation-' + (errs && errs[name] ? 'error' : 'valid') + '" data-valmsg-for="' + name + '" data-valmsg-replace="true">' + (errs && errs[name] ? esc(errs[name]) : '') + '</span>'; }
  function summary(list) { return list && list.length ? '<div class="text-danger mb-3 validation-summary-errors" data-valmsg-summary="true"><ul>' + list.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>' : '<div class="text-danger mb-3 validation-summary-valid" data-valmsg-summary="true"><ul></ul></div>'; }

  /* ───────────── _CreateFormPartial.cshtml ───────────── */
  function createFormHtml(m) {
    var e = m.errors || {};
    var slotsHtml = m.slots.map(function (t) { return '<div class="gz-select-option ' + (F.fmt(t) === m.slot ? 'is-selected' : '') + '" data-value="' + F.fmt(t) + '">' + F.fmt(t) + '</div>'; }).join('\n                    ');
    return '<form action="/BookingManagement/Create" method="post" id="createBookingForm" class="cb-body">\n    ' + TOKEN + '\n    ' + summary(m.summary) + '\n\n' +
      '    <div class="cb-field">\n        <label class="cb-label">Guest name</label>\n        <div class="cb-input-wrap">\n            <i class="bi bi-person cb-field-icon"></i>\n            <input type="text" id="GuestName" name="GuestName" value="' + esc(m.name) + '" />\n        </div>\n        ' + fieldErr(e, 'GuestName') + '\n    </div>\n\n' +
      '    <div class="cb-row-2">\n        <div class="cb-field">\n            <label class="cb-label">Phone number</label>\n            <div class="cb-input-wrap">\n                <i class="bi bi-telephone cb-field-icon"></i>\n                <input type="text" id="GuestPhone" name="GuestPhone" value="' + esc(m.phone) + '" />\n            </div>\n            ' + fieldErr(e, 'GuestPhone') + '\n        </div>\n' +
      '        <div class="cb-field">\n            <label class="cb-label">Email <span class="cb-opt">(optional)</span></label>\n            <div class="cb-input-wrap">\n                <i class="bi bi-envelope cb-field-icon"></i>\n                <input type="email" id="GuestEmail" name="GuestEmail" value="' + esc(m.email) + '" />\n            </div>\n            ' + fieldErr(e, 'GuestEmail') + '\n        </div>\n    </div>\n\n' +
      '    <div class="cb-row-3">\n        <div class="cb-field">\n            <label class="cb-label">Booking date</label>\n            <div class="cb-input-wrap">\n                <i class="bi bi-calendar3 cb-field-icon"></i>\n                <input type="date" id="BookingDate" name="BookingDate" value="' + m.date + '" />\n            </div>\n            ' + fieldErr(e, 'BookingDate') + '\n        </div>\n' +
      '        <div class="cb-field">\n            <label class="cb-label">Booking time</label>\n            <div class="gz-select-wrap" data-select>\n                <input type="hidden" id="bookingSlotHidden" name="BookingSlot" value="' + m.slot + '" />\n                <button type="button" class="gz-select-btn">\n                    <i class="bi bi-clock gz-select-icon"></i>\n                    <span class="gz-select-value">' + m.slot + '</span>\n                    <i class="bi bi-chevron-down gz-select-caret"></i>\n                </button>\n                <div class="gz-select-list">\n                    ' + slotsHtml + '\n                </div>\n            </div>\n            ' + fieldErr(e, 'BookingSlot') + '\n        </div>\n' +
      '        <div class="cb-field">\n            <label class="cb-label">Guests</label>\n            <div class="cb-input-wrap">\n                <i class="bi bi-people cb-field-icon"></i>\n                <input type="number" id="PartySize" name="PartySize" min="1" max="50" value="' + m.party + '" />\n            </div>\n            ' + fieldErr(e, 'PartySize') + '\n        </div>\n    </div>\n\n' +
      '    <div class="cb-field">\n        <label class="cb-label">Notes <span class="cb-opt">(optional)</span></label>\n        <div class="cb-input-wrap">\n            <i class="bi bi-chat-left-text cb-field-icon"></i>\n            <textarea id="Notes" name="Notes" rows="2">' + esc(m.notes) + '</textarea>\n        </div>\n    </div>\n\n' +
      '    <div class="cb-btn-row">\n        <button type="button" class="cb-btn-cancel js-create-cancel">Cancel</button>\n        <button type="submit" class="cb-btn-submit">\n            <i class="bi bi-check-circle"></i>Create booking\n        </button>\n    </div>\n</form>\n';
  }
  function createModel(date, slotStr, party) {
    var slots = genSlots(date), slot = slotStr || (slots.length ? F.fmt(slots[0]) : '00:00');
    return { name: '', phone: '', email: '', notes: '', date: date, slot: slot, party: party || 2, slots: slots };
  }
  function createPost(fd) {
    var m = { name: (fd.get('GuestName') || '').trim(), phone: (fd.get('GuestPhone') || '').trim(), email: (fd.get('GuestEmail') || '').trim(), notes: fd.get('Notes') || '', date: fd.get('BookingDate') || S().date, slot: fd.get('BookingSlot') || '', party: parseInt(fd.get('PartySize'), 10) };
    m.slots = genSlots(m.date); m.errors = {}; m.summary = [];
    if (!m.name) m.errors.GuestName = 'Please enter the guest name';
    if (!m.phone) m.errors.GuestPhone = 'Please enter the phone number';
    else if (!/^(0|\+84)[3-9][0-9]{8}$/.test(m.phone)) m.errors.GuestPhone = 'Invalid phone number';
    if (m.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.email)) m.errors.GuestEmail = 'Invalid email';
    if (!m.date) m.errors.BookingDate = 'Please choose a booking date';
    if (!/^\d{2}:\d{2}/.test(m.slot) || m.slot === '00:00' && !m.slots.length) m.errors.BookingSlot = 'Please choose a booking time';
    if (!(m.party >= 1 && m.party <= 50)) { m.errors.PartySize = 'Invalid party size'; m.party = isNaN(m.party) ? 2 : m.party; }
    if (Object.keys(m.errors).length) return { html: createFormHtml(m) };
    var start = toMin(m.slot), free = F.freeTables(m.date, start, F.C.DUR, 0), msg = null;
    if (abs0(m.date, start) < F.nowAbs() + F.C.LEAD) msg = 'Bookings must be made at least 1 hour in advance.';
    else if (!free.length) msg = 'No tables are available for this time slot.';
    else if (m.party > F.C.MAX_PARTY || !F.suggest(m.party, m.date, start, F.C.DUR)) msg = 'There are not enough seats for this party size.';
    if (msg) { m.summary = [msg]; return { html: createFormHtml(m) }; }
    var r = F.create({ name: m.name, phone: m.phone, email: m.email, note: m.notes, party: m.party, date: m.date, start: start, source: 'staff' });
    if (!r.ok) { m.summary = [r.error]; return { html: createFormHtml(m) }; }
    return { json: { success: true, bookingId: r.booking.id } };
  }
  function abs0(d, m) { return F.abs(d, m); }

  /* ───────────── _DetailFormPartial.cshtml ───────────── */
  function detailHtml(b) {
    var n = F.nowAbs(), st = F.abs(b.date, b.start), en = F.abs(b.date, F.endOf(b));
    var isC = b.status === 'confirmed', isS = b.status === 'seated';
    var canSeat = isC && n >= st, canCheckout = isS, canCancel = isC, canEdit = isC, canExtend = isC || isS, due = canSeat;
    var chipCls, chipLbl;
    if (isC && due) { chipCls = 'is-due'; chipLbl = 'Due now'; }
    else if (isC) { chipCls = 'is-ok'; chipLbl = 'Confirmed'; }
    else if (isS) { chipCls = 'is-sit'; chipLbl = 'Seated'; }
    else if (b.status === 'completed') { chipCls = 'is-ok'; chipLbl = 'Completed'; }
    else if (b.status === 'cancelled') { chipCls = 'is-bad'; chipLbl = 'Cancelled'; }
    else { chipCls = 'is-mute'; chipLbl = 'No-show'; }
    function hm(a) { return a != null ? hmAbs(a) : '\u2014'; }
    var steps = [];
    if (isC) { steps = [['Confirmed', hm(b.cAbs), due ? 'is-done' : 'is-now'], ['Due', F.fmt(b.start), due ? 'is-now' : ''], ['Seated', '\u2014', ''], ['Completed', '\u2014', '']]; }
    else if (isS) { steps = [['Confirmed', hm(b.cAbs), 'is-done'], ['Due', F.fmt(b.start), 'is-done'], ['Seated', hm(b.seatedAt), 'is-now'], ['Completed', '\u2014', '']]; }
    else if (b.status === 'completed') { steps = [['Confirmed', hm(b.cAbs), 'is-done'], ['Due', F.fmt(b.start), 'is-done'], ['Seated', hm(b.seatedAt), 'is-done'], ['Completed', hm(b.outAt), 'is-done']]; }
    else if (b.status === 'cancelled') { steps = [['Confirmed', hm(b.cAbs), 'is-done'], ['Cancelled', '\u2014', 'is-bad']]; }
    else { steps = [['Confirmed', hm(b.cAbs), 'is-done'], ['Due', F.fmt(b.start), 'is-done'], ['No-show', '\u2014', 'is-mute']]; }
    var tbs = b.tables.map(tableObj).filter(Boolean);
    var tableNames = tbs.length ? tbs.map(function (t) { return t.name; }).join(' + ') : '\u2014';
    var floors = []; tbs.forEach(function (t) { if (floors.indexOf(t.floor) < 0) floors.push(t.floor); });
    var floorText = tbs.length ? floors.map(function (f) { return 'Floor ' + f; }).join(' + ') : '\u2014';
    var cap = tbs.reduce(function (a, t) { return a + t.cap; }, 0);
    var noAction = !canSeat && !canCheckout && !canEdit && !canCancel && !canExtend;
    var endMsg = b.status === 'completed' ? 'Booking completed' : b.status === 'cancelled' ? 'Booking cancelled' : b.status === 'noshow' ? 'Booking marked as no-show' : 'Booking ended';

    var h = TOKEN + '\n<input type="hidden" id="gzBookingId" value="' + b.id + '" />\n\n';
    h += '<div class="gzd-head">\n    <div class="gzd-head-main">\n        <div class="gzd-title">Booking ' + F.code(b.id) + '</div>\n        <div class="gzd-meta">\n            ' + (b.source === 'walkin' ? 'Walk-in' : 'Online booking') + ' · Created at ' + hmAbs(b.cAbs) + ' ' + dmy(b.cAbs) + '\n' + (b.by ? '            <span>· by <b>' + esc(b.by) + '</b></span>\n' : '') + '        </div>\n    </div>\n' +
      '    <span class="gzd-chip ' + chipCls + '"><i class="gzd-chip-dot"></i>' + chipLbl + '</span>\n    <button type="button" class="gzd-close" data-bs-dismiss="modal" aria-label="Close"><i class="bi bi-x-lg"></i></button>\n</div>\n\n<div class="gzd-body">\n\n    <div class="gzd-steps">\n';
    steps.forEach(function (s, i) {
      var dot = s[2] === 'is-done' ? '<i class="bi bi-check-lg"></i>' : (s[2] === 'is-bad' || s[2] === 'is-mute') ? '<i class="bi bi-x-lg"></i>' : String(i + 1);
      h += '            <div class="gzd-step ' + s[2] + '">\n                <span class="gzd-dot">\n                    ' + dot + '\n                </span>\n                <span class="gzd-step-name">' + s[0] + '</span>\n                <small>' + s[1] + '</small>\n            </div>\n';
    });
    h += '    </div>\n\n    <div class="gzd-grid">\n' +
      '        <div class="gzd-tile">\n            <small><i class="bi bi-person"></i>Full name</small>\n            <b>' + esc(b.name) + '</b>\n        </div>\n' +
      '        <div class="gzd-tile">\n            <small><i class="bi bi-telephone"></i>Phone</small>\n            <b><a href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a></b>\n        </div>\n' +
      (b.email ? '            <div class="gzd-tile gzd-wide">\n                <small><i class="bi bi-envelope"></i>Email</small>\n                <b>' + esc(b.email) + '</b>\n            </div>\n' : '') +
      '        <div class="gzd-tile">\n            <small><i class="bi bi-clock"></i>Time</small>\n            <b>' + F.fmt(b.start) + ' \u2013 ' + hmAbs(en) + ', ' + dmy(st) + '</b>\n        </div>\n' +
      '        <div class="gzd-tile">\n            <small><i class="bi bi-people"></i>Party size</small>\n            <b>' + b.party + (b.party === 1 ? ' guest' : ' guests') + '</b>\n        </div>\n\n' +
      '        <div class="gzd-tile gzd-wide gzd-split">\n            <div>\n                <small><i class="bi bi-grid-3x3-gap"></i>Assigned table</small>\n                <b>' + esc(tableNames) + '</b>\n            </div>\n            <i class="gzd-vline"></i>\n            <div>\n                <small><i class="bi bi-geo-alt"></i>Location</small>\n                <b>' + floorText + '</b>\n' + (tbs.length ? '                <span class="gzd-sub">' + cap + ' seats</span>\n' : '') + '            </div>\n        </div>\n' +
      (b.note ? '\n            <div class="gzd-tile gzd-wide">\n                <small><i class="bi bi-chat-left-text"></i>Notes</small>\n                <b class="gzd-normal">' + esc(b.note) + '</b>\n            </div>\n' : '') + '    </div>\n\n';
    if (b.reason) h += '    <div class="gzd-note">\n        <i class="bi bi-info-circle"></i>\n        <div>\n            <small>' + (b.status === 'noshow' ? 'System note' : 'Cancellation reason') + '</small>\n            ' + esc(b.reason) + '\n        </div>\n    </div>\n\n';
    if (canCancel) h += '    <div class="gz-cancel-panel" id="gzCancelPanel">\n        <div class="gz-col-title" style="color:#b91c1c;">\n            <svg class="gz-icon" viewBox="0 0 24 24" stroke="#dc2626"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/></svg>\n            Confirm cancellation\n        </div>\n        <p style="font-size:var(--fuji-fs-sub);color:#64748b;margin-bottom:10px;">\n            The table will be released immediately.\n        </p>\n        <textarea id="gzCancelReason" rows="3" placeholder="Cancellation reason (required)..."></textarea>\n        <div class="d-flex gap-2 justify-content-end mt-2">\n            <button type="button" class="gz-action-btn neutral" style="width:auto;" id="gzCancelBack">Close</button>\n            <button type="button" class="gz-action-btn danger js-gz-action" data-action="cancel" style="width:auto;">\n                Confirm cancel\n            </button>\n        </div>\n    </div>\n';
    h += '</div>\n\n<div class="gzd-foot" id="gzActionPanel">\n';
    if (noAction) h += '        <span class="gzd-end"><i class="bi bi-check-lg"></i>' + endMsg + ' \u2014 no actions available.</span>\n        <span class="gzd-spacer"></span>\n        <button type="button" class="gzd-btn" data-bs-dismiss="modal">Close</button>\n';
    else {
      if (canCancel) h += '            <button type="button" class="gzd-btn is-danger js-gz-cancel-toggle">Cancel booking</button>\n';
      h += '        <span class="gzd-spacer"></span>\n';
      if (canEdit) h += '            <button type="button" class="gzd-btn js-gz-open-edit" data-id="' + b.id + '">\n                <i class="bi bi-pencil-square"></i>Edit\n            </button>\n';
      if (canExtend) h += '            <button type="button" class="gzd-btn js-gz-open-extend" data-id="' + b.id + '">\n                <i class="bi bi-clock-history"></i>Edit end time\n            </button>\n';
      if (canSeat) h += '            <button type="button" class="gzd-btn is-primary js-gz-action" data-action="seat">\n                <i class="bi bi-person-check"></i>Seat guest\n            </button>\n';
      if (canCheckout) h += '            <button type="button" class="gzd-btn is-primary js-gz-action" data-action="checkout">\n                <i class="bi bi-box-arrow-right"></i>Checkout\n            </button>\n';
    }
    return h + '</div>\n';
  }

  /* ───────────── _EditFormPartial.cshtml ───────────── */
  function editFormHtml(b, v) {
    v = v || {}; var e = v.errors || {};
    var date = v.date || b.date, start = v.start != null ? v.start : b.start, party = v.party != null ? v.party : b.party;
    var slots = genSlots(date), tableId = v.tableId || b.tables[0];
    var free = F.freeTables(date, start, F.C.DUR, 0).slice().sort(function (a, c) { return a.floor - c.floor || a.cap - c.cap || a.id - c.id; });
    if (!free.some(function (t) { return t.id === b.tables[0]; })) free.unshift(tableObj(b.tables[0]));
    var h = '<div class="cb-head">\n    <div class="cb-head-title">\n        <span class="cb-icon-badge"><i class="bi bi-pencil-square"></i></span>\n        Edit Booking ' + F.code(b.id) + '\n    </div>\n    <button type="button" class="cb-head-close" id="btnCloseEditModal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n';
    h += '<form id="editBookingForm" class="cb-body" action="/BookingManagement/Edit" method="post">\n    ' + TOKEN + '\n    <input type="hidden" id="BookingId" name="BookingId" value="' + b.id + '" />\n    ' + summary(v.summary) + '\n\n';
    function inp(icon, label, ctl, err) { return '        <div class="cb-field">\n            <label class="cb-label">' + label + '</label>\n            <div class="cb-input-wrap">\n                <i class="bi ' + icon + ' cb-field-icon"></i>\n                ' + ctl + '\n            </div>\n            ' + (err || '') + '\n        </div>\n'; }
    h += '    <div class="cb-row-2">\n' + inp('bi-person', 'Guest name', '<input type="text" id="GuestName" name="GuestName" value="' + esc(v.name != null ? v.name : b.name) + '" />', fieldErr(e, 'GuestName')) + inp('bi-telephone', 'Phone number', '<input type="tel" id="GuestPhone" name="GuestPhone" value="' + esc(v.phone != null ? v.phone : b.phone) + '" />', fieldErr(e, 'GuestPhone')) + '    </div>\n\n';
    h += '    <div class="cb-row-2">\n' + inp('bi-envelope', 'Email', '<input type="email" id="GuestEmail" name="GuestEmail" value="' + esc(v.email != null ? v.email : b.email) + '" />', fieldErr(e, 'GuestEmail')) + inp('bi-people', 'Guests', '<input type="number" id="PartySize" name="PartySize" min="1" max="100" value="' + party + '" />', fieldErr(e, 'PartySize')) + '    </div>\n\n';
    var slotOpts = slots.map(function (t) { return '<option value="' + F.fmt(t) + ':00"' + (t === start ? ' selected="selected"' : '') + '>' + F.fmt(t) + '</option>'; }).join('\n                    ');
    var tabOpts = free.map(function (t) { return '<option value="' + t.id + '"' + (t.id === tableId ? ' selected="selected"' : '') + '>' + t.name + ' (' + t.cap + ' seats \u00B7 Floor ' + t.floor + ')</option>'; }).join('\n                    ');
    h += '    <div class="cb-row-2">\n' + inp('bi-calendar3', 'Booking date', '<input type="date" id="BookingDate" name="BookingDate" value="' + date + '" />', fieldErr(e, 'BookingDate')) + inp('bi-clock', 'Booking time', '<select id="BookingSlot" name="BookingSlot">\n                    ' + slotOpts + '\n                </select>', fieldErr(e, 'BookingSlot')) + '    </div>\n\n';
    h += inp('bi-grid-3x3-gap', 'Table', '<select id="TableId" name="TableId">\n                    ' + tabOpts + '\n                </select>', '') + '\n';
    h += '    <div class="cb-field">\n        <label class="cb-label">Notes <span class="cb-opt">(optional)</span></label>\n        <div class="cb-input-wrap">\n            <i class="bi bi-chat-left-text cb-field-icon"></i>\n            <textarea id="Notes" name="Notes" rows="3">' + esc(v.notes != null ? v.notes : b.note) + '</textarea>\n        </div>\n        ' + fieldErr(e, 'Notes') + '\n    </div>\n\n';
    return h + '    <div class="cb-btn-row">\n        <button type="button" class="cb-btn-cancel" id="btnCancelEdit">Cancel</button>\n        <button type="submit" class="cb-btn-submit">\n            <i class="bi bi-check-circle"></i>Save changes\n        </button>\n    </div>\n</form>\n';
  }
  function editPost(fd) {
    var id = parseInt(fd.get('BookingId'), 10), b = F.get(id); if (!b) return { json: { success: false, error: 'Booking not found.' } };
    var v = { name: fd.get('GuestName') || '', phone: fd.get('GuestPhone') || '', email: fd.get('GuestEmail') || '', party: parseInt(fd.get('PartySize'), 10), date: fd.get('BookingDate') || b.date, start: toMin(fd.get('BookingSlot')), tableId: parseInt(fd.get('TableId'), 10), notes: fd.get('Notes') || '', errors: {}, summary: [] };
    if (!v.name.trim()) v.errors.GuestName = 'Please enter the guest name';
    if (!v.phone.trim()) v.errors.GuestPhone = 'Please enter the phone number';
    if (isNaN(v.party)) { v.errors.PartySize = 'Invalid party size'; v.party = b.party; }
    if (isNaN(v.start)) { v.errors.BookingSlot = 'Please choose a booking time'; v.start = b.start; }
    if (Object.keys(v.errors).length) return { html: editFormHtml(b, v) };
    var r = F.edit(id, { name: v.name, phone: v.phone, email: v.email, party: v.party, date: v.date, start: v.start, tableId: v.tableId, note: v.notes });
    if (!r.ok) { v.summary = [r.error]; return { html: editFormHtml(b, v) }; }
    return { json: { success: true } };
  }

  /* ───────────── _ExtendTimeFormPartial.cshtml ───────────── */
  function extendFormHtml(b, v) {
    v = v || {};
    var end = v.end || hmAbs(F.abs(b.date, F.endOf(b)));
    return '<div class="cb-head">\n    <div class="cb-head-title">\n        <span class="cb-icon-badge"><i class="bi bi-clock-history"></i></span>\n        ' + esc(b.name) + ' \u2013 ' + F.code(b.id) + '\n    </div>\n    <button type="button" class="cb-head-close" id="btnCloseExtendModal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n' +
      '<div class="cb-body">\n    <div class="gz-info-card mb-3">\n        <div class="gz-info-row">\n            <span class="gz-info-label">Start time (unchanged)</span>\n            <span class="gz-info-value">' + F.fmt(b.start) + '</span>\n        </div>\n        <div class="gz-info-row">\n            <span class="gz-info-label">Current end time</span>\n            <span class="gz-info-value">' + hmAbs(F.abs(b.date, F.endOf(b))) + '</span>\n        </div>\n    </div>\n\n' +
      '    <form id="extendTimeForm" action="/BookingManagement/ExtendTime" method="post">\n        ' + TOKEN + '\n        <input type="hidden" id="BookingId" name="BookingId" value="' + b.id + '" />\n        ' + summary(v.summary) + '\n\n' +
      '        <div class="cb-field">\n            <label class="cb-label">New end time</label>\n            <div class="cb-input-wrap">\n                <i class="bi bi-clock cb-field-icon"></i>\n                <input type="time" id="NewEndTime" name="NewEndTime" value="' + end + '" />\n            </div>\n            ' + fieldErr(v.errors, 'NewEndTime') + '\n            <div class="text-muted small mt-1">The system will check for overlaps with other bookings on the same table.</div>\n        </div>\n\n' +
      '        <div class="cb-btn-row">\n            <button type="button" class="cb-btn-cancel" id="btnCancelExtend">Cancel</button>\n            <button type="submit" class="cb-btn-submit">\n                <i class="bi bi-check-circle"></i>Update\n            </button>\n        </div>\n    </form>\n</div>\n';
  }
  function extendPost(fd) {
    var id = parseInt(fd.get('BookingId'), 10), b = F.get(id); if (!b) return { json: { success: false, error: 'Booking not found.' } };
    var end = fd.get('NewEndTime') || '', m = toMin(end);
    if (isNaN(m)) return { html: extendFormHtml(b, { end: end, errors: { NewEndTime: 'Please choose a new end time' } }) };
    var r = F.extend(id, m);
    if (!r.ok) return { html: extendFormHtml(b, { end: end, summary: [r.error] }) };
    return { json: { success: true } };
  }

  /* ───────────── fetch routing ───────────── */
  function res(body, type, status) { return Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': type } })); }
  function out(o) { return o.json ? res(o.json, 'application/json') : res(o.html, 'text/html'); }
  function form(body) { if (body && typeof body.get === 'function') return body; return new URLSearchParams(String(body || '')); }
  var prev = g.fetch ? g.fetch.bind(g) : null;
  g.fetch = function (url, opts) {
    var raw = String(url && url.url ? url.url : url), path = raw.split('?')[0].replace(/^https?:\/\/[^/]+/, '').toLowerCase(), q = new URLSearchParams(raw.split('?')[1] || '');
    var method = String((opts && opts.method) || (url && url.method) || 'GET').toUpperCase(), m, b;
    if (/\/bookingmanagement\/data$/.test(path)) { var d = q.get('date') || S().date; return res(columnsHtml(boardVM(d, q.get('search'))), 'text/html'); }
    if (/\/bookingmanagement\/create$/.test(path)) {
      if (method === 'POST') return out(createPost(form(opts.body)));
      var dd = q.get('date') || S().date; return res(createFormHtml(createModel(dd, q.get('slot'), parseInt(q.get('partySize'), 10))), 'text/html');
    }
    if ((m = path.match(/\/bookingmanagement\/detail\/(\d+)$/))) { b = F.get(+m[1]); return b ? res(detailHtml(b), 'text/html') : res('', 'text/html', 404); }
    if ((m = path.match(/\/bookingmanagement\/edit\/(\d+)$/))) { b = F.get(+m[1]); return b && b.status === 'confirmed' ? res(editFormHtml(b), 'text/html') : res('', 'text/html', 404); }
    if (/\/bookingmanagement\/edit$/.test(path) && method === 'POST') return out(editPost(form(opts.body)));
    if ((m = path.match(/\/bookingmanagement\/extendtime\/(\d+)$/))) { b = F.get(+m[1]); return b && (b.status === 'confirmed' || b.status === 'seated') ? res(extendFormHtml(b), 'text/html') : res({ success: false, error: 'This booking cannot be changed.' }, 'application/json'); }
    if (/\/bookingmanagement\/extendtime$/.test(path) && method === 'POST') return out(extendPost(form(opts.body)));
    if ((m = path.match(/\/bookingmanagement\/(seat|checkout|cancel)\/(\d+)$/)) && method === 'POST') {
      var fb = form(opts.body), id = +m[2], r = m[1] === 'cancel' ? F.cancel(id, fb.get('reason')) : F[m[1]](id);
      return res(r.ok ? { success: true } : { success: false, error: r.error }, 'application/json');
    }
    return prev ? prev(url, opts) : Promise.reject(new Error('offline demo'));
  };

  g.FujiBookings = { boardPageHtml: boardPageHtml, columnsHtml: columnsHtml, boardVM: boardVM, cardHtml: cardHtml, detailHtml: detailHtml, dto: dto, esc: esc, hmAbs: hmAbs, tableObj: tableObj };
})(window);
