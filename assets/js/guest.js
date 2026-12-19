(function () {
  'use strict';
  var F = window.Fuji, body = document.body, page = body.dataset.page, S = F.state();
  var P = {
    clock: ['M12 6v6l4 2', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'], phone: ['M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'],
    cal: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'], users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M22 21v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8'],
    user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'], mail: ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'm22 7-10 7L2 7'],
    msg: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'], pin: ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z', 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'], check: ['M20 6 9 17l-5-5'],
    bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9z', 'M13.7 21a2 2 0 0 1-3.4 0'], warn: ['M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', 'M12 9v4', 'M12 17h.01'],
    drop: ['M12 3s6.5 6 6.5 10.5a6.5 6.5 0 0 1-13 0C5.5 9 12 3 12 3z'], chef: ['M17 21a1 1 0 0 0 1-1v-5.35c0-.46.32-.84.73-1.04a4 4 0 0 0-2.13-7.59 5 5 0 0 0-9.19 0 4 4 0 0 0-2.13 7.59c.41.2.73.58.73 1.04V20a1 1 0 0 0 1 1z', 'M6 17h12'], home: ['M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z', 'M9 21v-7h6v7']
  };
  function ic(n, s, w) { return '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + P[n].map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg>'; }
  window.FujiIcon = ic;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---- shared chrome ----
  var INFO = F.info(), NAME = String(INFO.name || 'Fuji Restaurant');
  function phoneFmt(p) { var d = String(p || '').replace(/\s/g, ''); return /^\d{10}$/.test(d) ? d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7) : d; }
  function logoSrc() { return INFO.logo || 'assets/img/logo.png'; }
  function hoursTxt() { return F.fmt(F.C.OPEN) + ' \u2013 ' + F.fmt(F.C.CLOSE); }
  var nav = '<header class="nav"><a class="brand" href="index.html"><img src="' + logoSrc() + '" alt=""><span>' + esc(NAME.toUpperCase()) + '</span></a><ul id="navlinks">' +
    [['index.html', 'Home', 'home'], ['menu.html', 'Menu', 'menu'], ['about.html', 'About', 'about']].map(function (l) { return '<li><a href="' + l[0] + '"' + (page === l[2] ? ' class="on"' : '') + '>' + l[1] + '</a></li>'; }).join('') +
    '</ul><a class="btn btn-primary btn-sm" href="booking.html">Book a table</a><button class="nav-toggle" aria-label="Menu" onclick="document.getElementById(\'navlinks\').classList.toggle(\'open\')">\u2630</button></header>';
  var foot = '<footer class="ft"><div class="ft-grid"><div><div class="logo"><img src="' + logoSrc() + '" alt=""><span>' + esc(NAME.toUpperCase()) + '</span></div><p>' + esc(INFO.desc || '') + '<br>' + esc(INFO.address) + ' \u00B7 ' + esc(phoneFmt(INFO.phone)) + '</p></div><div><b>Opening hours</b><p>' + hoursTxt() + '<br>Every day</p></div><div><b>Book now</b><p>Reserve ahead for the best seat in the house.</p><a class="btn btn-primary btn-sm" href="booking.html">Book a table</a></div></div><div class="copy">\u00A9 2026 ' + esc(NAME) + '. Portfolio demo \u2013 not a real business.</div></footer>';
  Array.prototype.forEach.call(document.querySelectorAll('[data-info]'), function (el) { var k = el.dataset.info; el.textContent = k === 'address' ? INFO.address : k === 'phone' ? phoneFmt(INFO.phone) : k === 'hours' ? hoursTxt() : k === 'name' ? NAME : ''; });
  var n = $('#nav'); if (n) n.outerHTML = nav; var f = $('#footer'); if (f) f.outerHTML = foot;
  var bar = document.createElement('a'); bar.className = 'demo-fab'; bar.href = 'staff/index.html';
  bar.innerHTML = '<span><b>Staff / Manager area</b><small>Demo \u00B7 desktop recommended</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  document.body.appendChild(bar);
  var icons = document.querySelectorAll('[data-ic]'); Array.prototype.forEach.call(icons, function (el) { el.innerHTML = ic(el.dataset.ic, +el.dataset.s || 22); });

  // ---- menu ----
  if (page === 'menu') {
    var cur = 'Starters', cats = $('#cats'), grid = $('#grid');
    function renderMenu() {
      cats.innerHTML = F.MENU.cats.map(function (c) { var k = F.MENU.items.filter(function (i) { return i.cat === c; }).length; return '<li data-c="' + esc(c) + '" class="' + (c === cur ? 'on' : '') + '">' + esc(c) + ' <small>' + k + '</small></li>'; }).join('');
      var items = F.MENU.items.filter(function (i) { return i.cat === cur; });
      grid.innerHTML = items.length ? items.map(function (i) { return '<article class="dish">' + (i.imageUrl || i.img ? '<img src="' + (i.imageUrl || 'assets/img/menu/' + i.img + '.jpg') + '" alt="' + esc(i.name) + '" loading="lazy">' : '<div class="noimg" aria-hidden="true"><span>\u5bcc\u58eb</span></div>') + '<div><div class="top"><h4>' + esc(i.name) + '</h4><span class="pr">' + F.money(i.price) + '</span></div><p>' + esc(i.desc) + '</p></div></article>'; }).join('') : '<div class="empty">No dishes in this category yet.</div>';
      Array.prototype.forEach.call(cats.children, function (li) { li.onclick = function () { cur = li.dataset.c; renderMenu(); }; });
    }
    renderMenu();
  }

  // ---- booking ----
  if (page === 'booking') {
    var d = $('#f-date'), pa = $('#f-party'), tm = $('#f-time'), nm = $('#f-name'), ph = $('#f-phone'), em = $('#f-email');
    d.min = S.date; d.max = F.addDays(S.date, F.C.MAX_DAYS); d.value = S.date; pa.value = '2';
    function setErr(el, text) {
      var f = el.closest('.field'), e = f.querySelector('.ferr');
      if (text) { f.classList.add('bad'); e.innerHTML = ic('warn', 13) + '<span>' + esc(text) + '</span>'; } else { f.classList.remove('bad'); e.innerHTML = ''; }
    }
    function partyOk() { var n = parseInt(pa.value, 10); return n >= 1 && n <= F.C.MAX_PARTY ? n : 0; }
    function refresh() {
      setErr(tm, ''); setErr(pa, ''); var n = partyOk();
      if (!n) { tm.innerHTML = '<option value="">\u2013</option>'; setErr(pa, 'Enter between 1 and ' + F.C.MAX_PARTY + ' guests.'); return; }
      if (!d.value || d.value < S.date || d.value > d.max) { tm.innerHTML = '<option value="">\u2013</option>'; setErr(d, 'Pick a date within the next ' + F.C.MAX_DAYS + ' days.'); return; }
      setErr(d, '');
      var s = F.slots(d.value, n);
      tm.innerHTML = s.length ? s.map(function (t) { return '<option value="' + t + '">' + F.fmt(t) + '</option>'; }).join('') : '<option value="">No slots</option>';
      if (!s.length) setErr(tm, 'No table is free for ' + n + (n === 1 ? ' guest' : ' guests') + ' on this date. Try another date or party size.');
    }
    d.onchange = refresh; pa.oninput = refresh; refresh();
    [nm, ph, em, tm].forEach(function (el) { el.addEventListener('input', function () { setErr(el, ''); }); });
    $('#bform').onsubmit = function (e) {
      e.preventDefault(); var bad = [];
      function chk(el, text) { if (text) { setErr(el, text); bad.push(el); } }
      chk(nm, nm.value.trim().length < 2 ? 'Please enter your full name.' : '');
      chk(ph, /^[0-9 +().-]{9,16}$/.test(ph.value.trim()) ? '' : 'Please enter a valid phone number.');
      chk(em, em.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value) ? 'This e-mail address looks invalid.' : '');
      if (!partyOk()) chk(pa, 'Enter between 1 and ' + F.C.MAX_PARTY + ' guests.');
      if (!tm.value) chk(tm, 'Please choose an available start time.');
      if (bad.length) { bad[0].focus(); return; }
      var r = F.create({ name: nm.value, phone: ph.value, email: em.value, note: $('#f-note').value, party: partyOk(), date: d.value, start: +tm.value, source: 'online' });
      if (!r.ok) { setErr(/table|slot|advance/i.test(r.error) ? tm : nm, r.error); refresh(); return; }
      location.href = 'confirmation.html?id=' + r.booking.id;
    };
  }

  // ---- confirmation ----
  if (page === 'confirmation') {
    var id = +(new URLSearchParams(location.search).get('id')), b = F.get(id), box = $('#cbox');
    if (!b) { box.innerHTML = '<h1>Booking not found</h1><p class="sub">Open the booking form to make a new reservation.</p><div class="row"><a class="btn btn-primary" href="booking.html">Book a table</a></div>'; }
    else {
      var merged = b.tables.length > 1;
      box.querySelector('#c-phone').textContent = b.phone;
      box.querySelector('#c-rows').innerHTML = [['Booking code', F.code(b.id)], ['Guest name', esc(b.name)], ['Date & time', F.fmt(b.start) + ' \u2013 ' + F.dateLabel(b.date, true)], ['Party size', b.party + (b.party === 1 ? ' guest' : ' guests')], ['Assigned table', esc(F.tNames(b.tables)) + (merged ? ' &nbsp;\u00B7&nbsp; <em>Merged tables</em>' : '')]].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('');
    }
  }
})();