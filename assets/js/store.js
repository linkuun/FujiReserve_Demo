/* FujiReserve static demo – data + business rules (no server, state kept in localStorage).
   Rules mirror the real ASP.NET app: 15-min slots, 1 h lead time, 30-day window, 2 h default stay,
   table suggestion (smallest single table, else merge two tables on the same floor),
   no-show after 30 min, reminder 3 h before, auto check-out 15 min after the end time. */
(function (g) {
  'use strict';
  var KEY = 'fuji_demo_v3';
  var C = { OPEN: 480, CLOSE: 1380, DUR: 120, SLOT: 15, LEAD: 60, GRACE: 30, REMIND: 180, AUTO_OUT: 15, MAX_DAYS: 30, MAX_PARTY: 12 };
  var DATE0 = '2026-10-25';

  // TABLES = the live list of ALL tables (kept in sync with S.tables, ordered by floor / display order / name).
  // Logic that needs a bookable table uses only active, not-in-maintenance tables (see usable()).
  var TABLES = [];
  // Same layout as the real seed (FujiReserveDbContext): 32 tables, 2 floors; per floor 10 x D (2 seats), 4 x F (4), 1 x S (6), 1 x E (8)
  var TABLE_SEED = (function () {
    var out = [], id = 1;
    [1, 2].forEach(function (fl) {
      var i;
      for (i = 1; i <= 10; i++) out.push({ id: id++, name: 'T' + fl + '-D' + (i < 10 ? '0' : '') + i, cap: 2, floor: fl });
      for (i = 1; i <= 4; i++) out.push({ id: id++, name: 'T' + fl + '-F' + i, cap: 4, floor: fl });
      out.push({ id: id++, name: 'T' + fl + '-S1', cap: 6, floor: fl });
      out.push({ id: id++, name: 'T' + fl + '-E1', cap: 8, floor: fl });
    });
    return out;
  })();
  function seedTables() { return TABLE_SEED.map(function (t, i) { return { id: t.id, name: t.name, cap: t.cap, floor: t.floor, order: i + 1, active: true, maint: false }; }); }
  function seedUsers() {
    return [
      { id: 1, name: 'Minh Quan', username: 'minhquan', phone: '0988111222', role: 'Manager', active: true, created: '2026-01-12' },
      { id: 2, name: 'Lan Anh', username: 'lananh', phone: '0912345678', role: 'Staff', active: true, created: '2026-02-03' },
      { id: 3, name: 'Duc Hieu', username: 'duchieu', phone: '0933456789', role: 'Staff', active: true, created: '2026-03-18' },
      { id: 4, name: 'Thu Ha', username: 'thuha', phone: '', role: 'Staff', active: false, created: '2026-04-27' },
      { id: 5, name: 'Quoc Bao', username: 'quocbao', phone: '0977123456', role: 'Manager', active: true, created: '2026-06-09' },
      { id: 6, name: 'Hong Nhung', username: 'hongnhung', phone: '0966234567', role: 'Staff', active: true, created: '2026-07-21' },
      { id: 7, name: 'Tuan Kiet', username: 'tuankiet', phone: '0905678123', role: 'Staff', active: true, created: '2026-08-05' },
      { id: 8, name: 'Bich Ngoc', username: 'bichngoc', phone: '0944876543', role: 'Staff', active: true, created: '2026-09-14' }
    ];
  }
  function syncTables() {
    TABLES.length = 0;
    S.tables.slice().sort(function (a, b) { return a.floor - b.floor || a.order - b.order || (a.name < b.name ? -1 : 1); }).forEach(function (t) { TABLES.push(t); });
  }
  function usable() { return TABLES.filter(function (t) { return t.active && !t.maint; }); }

  var MENU_SEED = {
    cats: ['Starters', 'Sushi', 'Sashimi', 'Maki & Roll', 'Hot dishes', 'Desserts', 'Drinks'],
    items: [
      { cat: 'Starters', name: 'Miso Soup', price: 25000, img: 'miso', desc: 'Traditional fermented soybean soup with silken tofu and wakame.' },
      { cat: 'Starters', name: 'Chawanmushi', price: 50000, img: 'chawanmushi', desc: 'Silky steamed egg custard with mushroom, shrimp and chicken.' },
      { cat: 'Starters', name: 'Edamame', price: 40000, img: 'edamame', desc: 'Boiled young soybeans finished with sea salt – a light opener.' },
      { cat: 'Starters', name: 'Chuka Wakame', price: 70000, img: 'wakame', desc: 'Seaweed salad dressed in sesame oil and toasted sesame seeds.' },
      { cat: 'Starters', name: 'Chuka Kurage', price: 80000, img: 'kurage', desc: 'Crunchy marinated jellyfish in a sweet-and-sour sauce.' },
      { cat: 'Starters', name: 'Hanasaki Ika', price: 90000, img: 'squid', desc: 'Shredded squid with fish roe, a balanced salty-sweet bite.' },
      { cat: 'Starters', name: 'Agedashi Tofu', price: 60000, img: 'agedashi', desc: 'Lightly fried tofu in warm dashi broth with grated radish.' },
      { cat: 'Starters', name: 'Gyoza', price: 65000, img: 'gyoza', desc: 'Pan-fried pork dumplings with crisp, golden bottoms.' },
      { cat: 'Starters', name: 'Hiyayakko', price: 55000, img: 'hiyayakko', desc: 'Chilled silken tofu topped with preserved egg and salmon roe.' },
      { cat: 'Starters', name: 'Soft-shell Crab Salad', price: 120000, img: 'crab-salad', desc: 'Crispy soft-shell crab over fresh greens with sesame dressing.' },
      { cat: 'Sushi', name: 'Salmon Nigiri', price: 85000, img: 'nigiri', desc: 'Hand-pressed rice topped with fresh Norwegian salmon.' },
      { cat: 'Sushi', name: 'Tuna Nigiri', price: 95000, img: '', desc: 'Lean akami tuna over seasoned sushi rice, brushed with soy.' },
      { cat: 'Sushi', name: 'Ebi Nigiri', price: 75000, img: '', desc: 'Butterflied boiled prawn on hand-pressed rice.' },
      { cat: 'Sushi', name: 'Unagi Nigiri', price: 110000, img: '', desc: 'Grilled freshwater eel glazed with sweet kabayaki sauce.' },
      { cat: 'Sushi', name: 'Tamago Nigiri', price: 45000, img: '', desc: 'Sweet layered Japanese omelette held with a thin strip of nori.' },
      { cat: 'Sushi', name: 'Hotate Nigiri', price: 120000, img: '', desc: 'Hokkaido scallop, lightly seared, with a touch of yuzu.', hidden: true },
      { cat: 'Sushi', name: 'Ikura Gunkan', price: 130000, img: '', desc: 'Glistening salmon roe piled on a nori-wrapped rice boat.' },
      { cat: 'Sashimi', name: 'Salmon Sashimi', price: 150000, img: '', desc: 'Five thick slices of Norwegian salmon with fresh wasabi.' },
      { cat: 'Sashimi', name: 'Tuna Sashimi', price: 170000, img: '', desc: 'Five slices of deep-red bluefin tuna, served chilled.' },
      { cat: 'Sashimi', name: 'Hamachi Sashimi', price: 190000, img: '', desc: 'Buttery yellowtail with ponzu and a hint of ginger.' },
      { cat: 'Sashimi', name: 'Tako Sashimi', price: 140000, img: '', desc: 'Tender boiled octopus sliced thin, with sea salt and lemon.' },
      { cat: 'Sashimi', name: 'Sashimi Moriawase', price: 320000, img: '', desc: 'Chef\u2019s assortment of five seasonal fish, 15 pieces.' },
      { cat: 'Maki & Roll', name: 'California Roll', price: 110000, img: '', desc: 'Crab, avocado and cucumber rolled inside-out in sesame rice.' },
      { cat: 'Maki & Roll', name: 'Spicy Tuna Roll', price: 125000, img: '', desc: 'Minced tuna with chilli mayo and crunchy tempura flakes.' },
      { cat: 'Maki & Roll', name: 'Dragon Roll', price: 165000, img: '', desc: 'Shrimp tempura topped with sliced avocado and eel sauce.' },
      { cat: 'Maki & Roll', name: 'Rainbow Roll', price: 175000, img: '', desc: 'California roll draped in salmon, tuna, and white fish.' },
      { cat: 'Maki & Roll', name: 'Tempura Shrimp Roll', price: 140000, img: '', desc: 'Crisp shrimp tempura, cucumber and spicy mayo.' },
      { cat: 'Maki & Roll', name: 'Kappa Maki', price: 60000, img: '', desc: 'Simple cucumber rolls \u2013 refreshing and light.' },
      { cat: 'Hot dishes', name: 'Ebi Tempura', price: 150000, img: '', desc: 'Five prawns in a feather-light batter with tentsuyu dipping sauce.' },
      { cat: 'Hot dishes', name: 'Chicken Karaage', price: 95000, img: '', desc: 'Japanese-style fried chicken marinated in ginger and soy.' },
      { cat: 'Hot dishes', name: 'Beef Teriyaki', price: 185000, img: '', desc: 'Grilled sirloin glazed with house teriyaki, served with rice.' },
      { cat: 'Hot dishes', name: 'Unagi Don', price: 210000, img: '', desc: 'Charcoal-grilled eel over steamed rice with pickles.' },
      { cat: 'Hot dishes', name: 'Tonkotsu Ramen', price: 140000, img: '', desc: 'Slow-simmered pork bone broth, chashu, egg and spring onion.' },
      { cat: 'Hot dishes', name: 'Yaki Udon', price: 120000, img: '', desc: 'Stir-fried thick udon noodles with vegetables and bonito flakes.' },
      { cat: 'Desserts', name: 'Matcha Ice Cream', price: 55000, img: '', desc: 'Creamy ice cream made with ceremonial-grade matcha.' },
      { cat: 'Desserts', name: 'Mochi Assortment', price: 70000, img: '', desc: 'Three soft rice cakes: strawberry, mango and red bean.' },
      { cat: 'Desserts', name: 'Dorayaki', price: 60000, img: '', desc: 'Fluffy honey pancakes filled with sweet azuki paste.' },
      { cat: 'Desserts', name: 'Black Sesame Pudding', price: 65000, img: '', desc: 'Silky pudding with roasted black sesame and brown sugar syrup.' },
      { cat: 'Drinks', name: 'Hot Green Tea', price: 25000, img: '', desc: 'Freshly brewed sencha, served in a traditional pot.' },
      { cat: 'Drinks', name: 'Ramune', price: 45000, img: '', desc: 'Classic Japanese marble soda, original flavour.' },
      { cat: 'Drinks', name: 'Sake (glass)', price: 120000, img: '', desc: 'Junmai sake, served chilled or warm.' },
      { cat: 'Drinks', name: 'Iced Matcha Latte', price: 65000, img: '', desc: 'Whisked matcha over ice with fresh milk.' },
      { cat: 'Drinks', name: 'Calpis Soda', price: 45000, img: '', desc: 'Sweet and tangy sparkling yoghurt drink.' },
      { cat: 'Drinks', name: 'Umeshu', price: 110000, img: '', desc: 'Japanese plum wine on the rocks.' }
    ]
  };
  // MENU = what the public Menu page shows (visible categories / dishes only), rebuilt from S.menu by syncMenu()
  var MENU = { cats: [], items: [] };
  function seedMenu() {
    var cats = MENU_SEED.cats.map(function (n, i) { return { id: i + 1, name: n, order: i + 1, visible: true }; }), items = [], per = {}, id = 0;
    MENU_SEED.items.forEach(function (it) {
      var c = cats.filter(function (x) { return x.name === it.cat; })[0]; per[c.id] = (per[c.id] || 0) + 1;
      items.push({ id: ++id, catId: c.id, name: it.name, price: it.price, img: it.img || '', imageUrl: null, desc: it.desc, order: per[c.id], visible: !it.hidden });
    });
    return { cats: cats, items: items, nextCat: cats.length + 1, nextItem: id + 1 };
  }
  function seedInfo() {
    return { name: 'Fuji Restaurant', address: '120 Ke Ve, Dong Ngac, Hanoi', phone: '0325699063', desc: 'Japanese sushi & sashimi restaurant. Traditional flavours \u2013 a refined space.', open: 480, close: 1380, logo: null, banner: null };
  }
  function syncMenu() {
    var cats = S.menu.cats.slice().sort(function (a, b) { return a.order - b.order; });
    MENU.cats = cats.filter(function (c) { return c.visible; }).map(function (c) { return c.name; });
    var out = [];
    cats.filter(function (c) { return c.visible; }).forEach(function (c) {
      S.menu.items.filter(function (i) { return i.catId === c.id && i.visible; }).sort(function (a, b) { return a.order - b.order; }).forEach(function (i) { out.push({ cat: c.name, name: i.name, price: i.price, img: i.img, imageUrl: i.imageUrl, desc: i.desc }); });
    });
    MENU.items = out;
  }
  function applyInfo() { C.OPEN = S.info.open; C.CLOSE = S.info.close; }

  // ---------- helpers ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(m) { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function money(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' \u20AB'; }
  function dayNum(d) { var p = d.split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function addDays(d, n) { var t = new Date((dayNum(d) + n) * 86400000); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function dateLabel(d, withDow) { var p = d.split('-'); var w = DOW[new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()]; return (withDow ? w + ', ' : '') + (+p[2]) + ' ' + MON[+p[1] - 1] + ' ' + p[0]; }
  function abs(d, m) { return (dayNum(d) - dayNum(DATE0)) * 1440 + m; }
  function code(id) { return '#' + ('0000' + id).slice(-4); }
  function tName(id) { for (var i = 0; i < TABLES.length; i++) if (TABLES[i].id === id) return TABLES[i].name; return '?'; }

  // ---------- state ----------
  function bk(id, name, phone, email, start, party, tables, status, src, note, extra) {
    var b = { id: id, name: name, phone: phone, email: email || '', date: DATE0, start: start, dur: C.DUR, party: party, tables: tables, status: status, source: src, note: note || '', created: '', reminded: false, seatedAt: null, outAt: null, reason: '', by: (src === 'staff' || src === 'walkin') ? 'Lan Anh' : null };
    if (extra) for (var k in extra) b[k] = extra[k];
    if (b.cAbs == null) b.cAbs = src === 'walkin' ? abs(b.date, b.start) : abs(b.date, Math.max(0, b.start - 240));
    b.created = dateLabel(b.date) + ', ' + fmt(((b.cAbs % 1440) + 1440) % 1440);
    return b;
  }
  function seed() {
    var Y = addDays(DATE0, -1), T = addDays(DATE0, 1), H = 60;
    function ab(d, m) { return abs(d, m); }
    function ph(n) { var x = ('0000000' + (n * 7919 % 10000000)).slice(-7); return '09' + (n % 8 + 1) + x.slice(0, 1) + ' ' + x.slice(1, 4) + ' ' + x.slice(4, 7); }
    var B = [];
    function add(name, start, party, tables, status, src, note, extra) { B.push(bk(B.length + 1, name, ph(B.length + 11), '', start, party, tables, status, src, note, extra)); }
    function done(name, start, party, tables, src, note, outMin) { add(name, start, party, tables, 'completed', src, note, { seatedAt: ab(DATE0, start + 2), outAt: ab(DATE0, start + outMin) }); }
    function sit(name, start, party, tables, src, note) { add(name, start, party, tables, 'seated', src, note, { seatedAt: ab(DATE0, start + 2) }); }
    function conf(name, start, party, tables, src, note) { add(name, start, party, tables, 'confirmed', src, note); }
    // table ids: floor 1 = D01..D10 (1-10), F1..F4 (11-14), S1 (15), E1 (16); floor 2 = D01..D10 (17-26), F1..F4 (27-30), S1 (31), E1 (32)
    // ---- today: lunch (checked out) ----
    done('Hoang Tuan G', 12 * H, 2, [1], 'walkin', '', 85); done('Pham Quynh', 12 * H + 15, 4, [11], 'online', '', 108); done('Nguyen Thanh', 12 * H + 30, 2, [2], 'online', '', 100);
    done('Le Hoai', 13 * H, 6, [15], 'online', 'Business lunch', 118); done('Tran Dat', 13 * H + 15, 3, [12], 'walkin', '', 85); done('Vu Mai', 14 * H + 30, 2, [5], 'online', '', 93);
    done('Dang Khoa', 15 * H, 8, [16], 'online', 'Family reunion', 127); done('Bui Lan', 16 * H, 4, [13], 'walkin', '', 95); done('Ta Phuong', 12 * H + 45, 2, [17], 'online', '', 90); done('Ho Giang', 13 * H + 30, 4, [27], 'online', '', 105);
    // ---- today: seated now ----
    sit('Vu Nam E', 16 * H + 45, 2, [3], 'online', ''); sit('Pham Hoa D', 18 * H + 30, 3, [14], 'online', ''); sit('Cao Minh', 17 * H + 30, 2, [4], 'online', '');
    sit('Ngo Thu', 17 * H + 45, 4, [11], 'online', 'Allergic to shellfish'); sit('Ly Hung', 18 * H, 6, [15], 'online', ''); sit('Do Ha', 18 * H, 2, [6], 'walkin', '');
    sit('Trinh Phuong', 17 * H + 15, 8, [16], 'online', 'Company dinner'); sit('Phan An', 18 * H + 10, 4, [27], 'online', ''); sit('Truong Vy', 18 * H + 20, 2, [17], 'online', '');
    sit('Duong Binh', 17 * H + 50, 5, [31], 'online', ''); sit('Luu Yen', 18 * H + 25, 2, [18], 'walkin', ''); sit('Ha Thang', 18 * H + 15, 4, [28], 'online', ''); sit('Mac Hien', 17 * H + 40, 2, [19], 'online', '');
    // ---- today: due now / running late ----
    conf('Mai Anh', 18 * H + 15, 2, [2], 'online', ''); conf('Kieu Oanh', 18 * H + 30, 4, [29], 'online', '');
    // ---- today: upcoming (next 2 hours) ----
    conf('Nguyen Van A', 19 * H, 4, [12], 'online', 'Birthday \u2013 needs a cake'); conf('Tran Thi B', 19 * H + 30, 2, [7], 'online', ''); conf('Le Minh C', 20 * H, 4, [8, 9], 'staff', 'Regular customer');
    conf('Hoang Gia', 19 * H + 15, 7, [32], 'online', 'Anniversary'); conf('Pham Ngoc', 19 * H + 45, 2, [20], 'online', ''); conf('Vo Thien', 20 * H + 15, 4, [30], 'staff', '');
    conf('Nguyen Huy', 20 * H + 30, 2, [21], 'online', ''); conf('Do Quyen', 19 * H, 4, [13], 'online', ''); conf('Lam Chi', 19 * H + 30, 3, [25, 26], 'online', 'High chair for a toddler');
    // ---- today: pre-booked (later tonight) ----
    conf('Bui Thao H', 21 * H, 4, [11], 'online', 'Window seat if possible'); conf('Tong Linh', 20 * H + 45, 2, [22], 'online', ''); conf('Dinh Hoa', 21 * H, 6, [31], 'online', '');
    conf('Kim Dung', 21 * H, 2, [23], 'staff', ''); conf('Su Minh', 20 * H + 45, 8, [16], 'online', 'Team celebration'); conf('Mac Tam', 21 * H, 4, [14], 'online', '');
    // ---- today: no-show (auto, 30 min after start) & cancelled ----
    conf('Do Lan F', 17 * H + 30, 2, [24], 'online', ''); conf('Quach Duy', 17 * H + 45, 2, [10], 'online', '');
    add('Dang Quoc K', 19 * H + 15, 2, [25], 'cancelled', 'online', '', { reason: 'Guest called to cancel \u2013 change of plans.' }); add('Vo Xuan', 20 * H, 4, [13 - 0], 'cancelled', 'online', '', { reason: 'Duplicate booking.' });
    // ---- yesterday ----
    var NM = ['Ha My', 'Nguyen Duc', 'Tran Linh', 'Pham Khanh', 'Le Bao', 'Vo Ngoc', 'Dao Nam', 'Ngo Han', 'Ly Tin', 'Bui Cuong', 'Do Thao', 'Phung An', 'Chu Hai', 'Mai Loan', 'Doan Viet', 'Truong Ky', 'Ta Bich', 'Luong Son', 'Kieu Nga', 'Huynh Dat', 'Dam Quang', 'Vuong Lam', 'Lai Thu', 'Ung Hoa', 'Quang Minh', 'Cung Tri'];
    var capOf = function (id) { return TABLE_SEED[id - 1].cap; }, k;
    for (k = 0; k < 26; k++) {
      var tid = (k * 5 + 3) % 32 + 1, st0 = 11 * H + 30 + k * 22, party = Math.max(1, capOf(tid) - (k % 3 === 0 ? 1 : 0)); st0 = Math.round(st0 / 15) * 15;
      var kind = k % 11 === 4 ? 'noshow' : (k % 13 === 7 ? 'cancelled' : 'completed'), src = k % 5 === 2 ? 'walkin' : 'online', ex = { date: Y };
      if (kind === 'completed') { ex.seatedAt = ab(Y, st0 + 2); ex.outAt = ab(Y, st0 + 90 + (k % 4) * 10); }
      else if (kind === 'noshow') { ex.reason = 'Auto-cancelled \u2013 guest did not arrive within 30 minutes.'; src = 'online'; }
      else { ex.reason = k % 2 ? 'Duplicate booking.' : 'Guest called to cancel \u2013 change of plans.'; src = 'online'; }
      add(NM[k], st0, party, [tid], kind, src, k % 6 === 1 ? 'Birthday' : '', ex);
    }
    var yCount = 26;
    // ---- tomorrow ----
    var NT = ['Do Hung', 'Kim Ngan', 'Tran Quoc', 'Le Thuy', 'Vu Hanh', 'Nguyen Tai', 'Pham Van', 'Bui Diep', 'Dang Phuc', 'Ho Nhi', 'Cao Duong', 'Trinh Kha', 'Vo Lan', 'An Binh'];
    for (k = 0; k < 14; k++) {
      var tt = (k * 7 + 2) % 32 + 1, p2 = Math.max(1, capOf(tt) - (k % 4 === 1 ? 1 : 0)), s2 = Math.round((11 * H + 30 + k * 40) / 15) * 15;
      add(NT[k], s2, p2, [tt], 'confirmed', k % 3 === 2 ? 'staff' : 'online', k === 3 ? 'Quiet corner, please' : '', { date: T });
    }
    return { date: DATE0, now: 18 * 60 + 35, yesterday: yCount, nextId: B.length + 1, log: [], bookings: B };
  }
  var S;
  function load() { try { var j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 3 && j.s) return j.s; } catch (e) {} return seed(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 3, s: S })); } catch (e) {} }
  S = load();
  if (!S.tables) S.tables = seedTables();
  if (!S.users) S.users = seedUsers();
  if (!S.menu) S.menu = seedMenu();
  if (!S.info) S.info = seedInfo();
  syncTables(); syncMenu(); applyInfo();

  function nowAbs() { return abs(S.date, S.now); }
  function endOf(b) { return b.start + b.dur; }
  function log(type, b, text) { S.log.unshift({ at: fmt(S.now), type: type, to: b ? b.name : '', phone: b ? b.phone : '', text: text, id: b ? b.id : 0 }); if (S.log.length > 40) S.log.length = 40; }

  // ---------- background jobs (no-show, reminder, auto check-out) ----------
  function runJobs() {
    var out = [], n = nowAbs();
    S.bookings.forEach(function (b) {
      var st = abs(b.date, b.start), en = abs(b.date, endOf(b));
      if (b.status === 'confirmed' && st + C.GRACE <= n) { b.status = 'noshow'; b.reason = 'Auto-cancelled \u2013 guest did not arrive within ' + C.GRACE + ' minutes.'; log('No-show auto-cancel', b, 'Booking ' + code(b.id) + ' cancelled \u2013 guest did not arrive within ' + C.GRACE + ' minutes.'); out.push(b.name + ' marked as no-show'); }
      else if (b.status === 'seated' && en + C.AUTO_OUT <= n) { b.status = 'completed'; b.outAt = en; log('Auto check-out', b, 'Booking ' + code(b.id) + ' checked out automatically.'); out.push(b.name + ' checked out automatically'); }
      else if (b.status === 'confirmed' && !b.reminded && st > n && st - n <= C.REMIND) { b.reminded = true; log('Reminder (SMS)', b, 'Reminder sent to ' + b.name + ' for ' + fmt(b.start) + '.'); out.push('Reminder sent to ' + b.name); }
    });
    save(); return out;
  }

  // ---------- table suggestion ----------
  function overlap(a1, a2, b1, b2) { return a1 < b2 && b1 < a2; }
  function freeTables(date, start, dur, exclude) {
    var busy = {};
    S.bookings.forEach(function (b) {
      if (b.id === exclude || b.date !== date) return;
      if (b.status !== 'confirmed' && b.status !== 'seated') return;
      if (overlap(b.start, endOf(b), start, start + dur)) b.tables.forEach(function (t) { busy[t] = 1; });
    });
    return usable().filter(function (t) { return !busy[t.id]; });
  }
  function suggest(party, date, start, dur, exclude) {
    var free = freeTables(date, start, dur || C.DUR, exclude);
    var single = free.filter(function (t) { return t.cap >= party; }).sort(function (a, b) { return a.cap - b.cap || a.id - b.id; })[0];
    if (single) return [single.id];
    var best = null;
    for (var i = 0; i < free.length; i++) for (var j = i + 1; j < free.length; j++) {
      var a = free[i], b = free[j]; if (a.floor !== b.floor || a.cap + b.cap < party) continue;
      var sum = a.cap + b.cap; if (!best || sum < best.sum) best = { sum: sum, ids: [a.id, b.id] };
    }
    return best ? best.ids : null;
  }
  function slots(date, party) {
    var out = [];
    if (date < S.date || date > addDays(S.date, C.MAX_DAYS)) return out;
    for (var t = C.OPEN; t <= C.CLOSE - C.DUR; t += C.SLOT) {
      if (date === S.date && t < S.now + C.LEAD) continue;
      if (suggest(party, date, t, C.DUR)) out.push(t);
    }
    return out;
  }

  // ---------- commands ----------
  function validate(o) {
    if (!o.name || o.name.trim().length < 2) return 'Please enter the guest name.';
    if (!/^[0-9 +().-]{9,16}$/.test((o.phone || '').trim())) return 'Please enter a valid phone number.';
    if (o.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) return 'The e-mail address looks invalid.';
    if (!(o.party >= 1 && o.party <= C.MAX_PARTY)) return 'Party size must be between 1 and ' + C.MAX_PARTY + '.';
    return null;
  }
  function create(o) {
    var e = validate(o); if (e) return { ok: false, error: e };
    if (abs(o.date, o.start) < nowAbs() + C.LEAD && o.source !== 'walkin') return { ok: false, error: 'Bookings must be made at least 1 hour in advance.' };
    if (dayNum(o.date) - dayNum(S.date) > C.MAX_DAYS) return { ok: false, error: 'Bookings can only be made up to ' + C.MAX_DAYS + ' days ahead.' };
    var t = suggest(o.party, o.date, o.start, C.DUR); if (!t) return { ok: false, error: 'No table is available at that time. Please pick another slot.' };
    var b = { id: S.nextId++, name: o.name.trim(), phone: o.phone.trim(), email: (o.email || '').trim(), date: o.date, start: o.start, dur: C.DUR, party: o.party, tables: t, status: 'confirmed', source: o.source || 'online', note: (o.note || '').trim(), created: dateLabel(S.date) + ', ' + fmt(S.now), reminded: false, seatedAt: null, outAt: null, reason: '', cAbs: nowAbs(), by: o.source === 'staff' ? 'Lan Anh' : null };
    S.bookings.push(b); log('Confirmation (SMS)', b, 'Booking ' + code(b.id) + ' confirmed for ' + dateLabel(b.date) + ' at ' + fmt(b.start) + ', ' + tNames(b.tables) + '.'); save(); return { ok: true, booking: b };
  }
  function tNames(ids) { return ids.map(tName).join(' + '); }
  function get(id) { for (var i = 0; i < S.bookings.length; i++) if (S.bookings[i].id === id) return S.bookings[i]; return null; }
  function seat(id) { var b = get(id); if (!b || b.status !== 'confirmed') return { ok: false, error: 'Only confirmed bookings can be seated.' }; if (nowAbs() < abs(b.date, b.start)) return { ok: false, error: 'This booking is not due yet.' }; b.status = 'seated'; b.seatedAt = nowAbs(); save(); return { ok: true }; }
  function checkout(id) { var b = get(id); if (!b || b.status !== 'seated') return { ok: false, error: 'Only seated bookings can be checked out.' }; b.status = 'completed'; b.outAt = nowAbs(); save(); return { ok: true }; }
  function cancel(id, reason) { var b = get(id); if (!b || b.status !== 'confirmed') return { ok: false, error: 'Only confirmed bookings can be cancelled.' }; if (!reason || !String(reason).trim()) return { ok: false, error: 'Please enter a cancellation reason.' }; b.status = 'cancelled'; b.reason = String(reason).trim(); save(); return { ok: true }; }
  function extend(id, endMin) { // endMin = clock time of the new end (minutes after midnight), same rule as BookingService.ExtendTimeAsync
    var b = get(id); if (!b || (b.status !== 'confirmed' && b.status !== 'seated')) return { ok: false, error: 'The end time can only be changed while the booking is Confirmed or Seated.' };
    var newEnd = endMin; if (newEnd <= b.start) newEnd += 1440;
    if (newEnd - b.start > 720) return { ok: false, error: 'The end time cannot be more than 12 hours after the start time.' };
    var clash = null;
    S.bookings.forEach(function (o) { if (clash || o.id === id || o.date !== b.date || (o.status !== 'confirmed' && o.status !== 'seated')) return; if (overlap(o.start, endOf(o), b.start, newEnd) && o.tables.some(function (t) { return b.tables.indexOf(t) > -1; })) clash = o; });
    if (clash) return { ok: false, error: 'The new time overlaps with booking ' + code(clash.id) + ' (' + fmt(clash.start) + '\u2013' + fmt(endOf(clash)) + ') on the same table.' };
    b.dur = newEnd - b.start; save(); return { ok: true };
  }
  function edit(id, o) { // o.tableId = the table chosen in the edit form (BookingService.UpdateBookingAsync)
    var b = get(id); if (!b || b.status !== 'confirmed') return { ok: false, error: 'Only confirmed bookings can be edited.' };
    var e = validate(o); if (e) return { ok: false, error: e };
    var t;
    if (o.tableId) {
      var tb = null; TABLES.forEach(function (x) { if (x.id === o.tableId) tb = x; });
      if (!tb) return { ok: false, error: 'Table not found.' };
      if (o.party > tb.cap) return { ok: false, error: 'Party size (' + o.party + ') exceeds the table capacity (' + tb.cap + ').' };
      var clash = null;
      S.bookings.forEach(function (x) { if (clash || x.id === id || x.date !== o.date || (x.status !== 'confirmed' && x.status !== 'seated')) return; if (overlap(x.start, endOf(x), o.start, o.start + b.dur) && x.tables.indexOf(o.tableId) > -1) clash = x; });
      if (clash) return { ok: false, error: 'The new time overlaps with booking ' + code(clash.id) + ' (' + fmt(clash.start) + '\u2013' + fmt(endOf(clash)) + ') on ' + tb.name + '.' };
      t = [o.tableId];
    } else {
      t = suggest(o.party, o.date, o.start, b.dur, id); if (!t) return { ok: false, error: 'No table is available for that change.' };
    }
    b.name = o.name.trim(); b.phone = o.phone.trim(); b.email = (o.email || '').trim(); b.date = o.date; b.start = o.start; b.party = o.party; b.note = (o.note || '').trim(); b.tables = t; b.reminded = false; save(); return { ok: true };
  }
  function walkin(tableId, party, name, phone) {
    var t = null; TABLES.forEach(function (x) { if (x.id === tableId) t = x; }); if (!t) return { ok: false, error: 'Unknown table.' };
    if (!(party >= 1 && party <= t.cap)) return { ok: false, error: 'This table seats up to ' + t.cap + ' guests.' };
    var free = freeTables(S.date, S.now, C.DUR, 0).some(function (x) { return x.id === tableId; });
    if (!free) return { ok: false, error: 'The table is not free for the next ' + (C.DUR / 60) + ' hours.' };
    var b = { id: S.nextId++, name: (name || '').trim() || 'Walk-in guest', phone: (phone || '').trim(), email: '', date: S.date, start: S.now, dur: C.DUR, party: party, tables: [tableId], status: 'seated', source: 'walkin', note: '', created: dateLabel(S.date) + ', ' + fmt(S.now), reminded: false, seatedAt: nowAbs(), outAt: null, reason: '', cAbs: nowAbs(), by: 'Lan Anh' };
    S.bookings.push(b); save(); return { ok: true, booking: b };
  }
  function advance(min) { S.now += min; if (S.now >= 1440) { S.now = 1439; } save(); return runJobs(); }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) {} S = seed(); S.tables = seedTables(); S.users = seedUsers(); S.menu = seedMenu(); S.info = seedInfo(); syncTables(); syncMenu(); applyInfo(); runJobs(); }

  // ---------- views ----------
  function forDate(d) { return S.bookings.filter(function (b) { return b.date === d; }); }
  function tableState(tid) { // same rule as BookingService.RefreshTableStatusAsync: Seated > Reserved (Confirmed within 2 h and not ended) > Available
    var st = 'free', n = nowAbs();
    S.bookings.forEach(function (b) {
      if (b.tables.indexOf(tid) < 0) return;
      if (b.status === 'seated') st = 'seated';
      else if (b.status === 'confirmed' && st === 'free' && abs(b.date, b.start) <= n + 120 && abs(b.date, endOf(b)) > n) st = 'reserved';
    });
    return st;
  }

  // ---------- per-day statistics (Report + trend chart) ----------
  // Days that have bookings in the demo store (yesterday / today / tomorrow) are counted from those bookings;
  // earlier days come from a fixed, repeatable history so the Report and the trend chart always agree.
  function dayStats(date) {
    var list = S.bookings.filter(function (b) { return b.date === date; });
    var st = { date: date, total: 0, online: 0, walkin: 0, seated: 0, checkedOut: 0, cancelled: 0, noShow: 0, guests: 0, seatedGuests: 0 };
    if (list.length || dayNum(date) >= dayNum(addDays(DATE0, -1))) {
      list.forEach(function (b) {
        st.total++; st.guests += b.party;
        if (b.source === 'walkin') st.walkin++; else st.online++;
        if (b.status === 'seated' || b.status === 'completed') { st.seated++; st.seatedGuests += b.party; }
        if (b.status === 'completed') st.checkedOut++;
        if (b.status === 'cancelled') st.cancelled++;
        if (b.status === 'noshow') st.noShow++;
      });
      return st;
    }
    var n = dayNum(date), dow = new Date(n * 86400000).getUTCDay(), seed = ((n * 37 + 11) % 97 + 97) % 97;
    var total = 22 + (seed % 13) + (dow === 5 || dow === 6 ? 6 : 0) + (dow === 0 ? 3 : 0);
    var noShow = seed % 7 === 0 ? 2 : (seed % 3 === 0 ? 1 : 0), cancelled = seed % 4 === 0 ? 2 : (seed % 2 ? 1 : 0);
    var walkin = Math.round(total * 0.22), seated = total - cancelled - noShow;
    var guests = Math.round(total * 2.6 + (seed % 5));
    st.total = total; st.walkin = walkin; st.online = total - walkin; st.seated = seated; st.checkedOut = seated;
    st.cancelled = cancelled; st.noShow = noShow; st.guests = guests; st.seatedGuests = Math.round(guests * seated / total);
    return st;
  }

  // ---------- table management (TableManagementService) ----------
  function activeBookingOn(id) { return S.bookings.filter(function (b) { return (b.status === 'confirmed' || b.status === 'seated') && b.tables.indexOf(id) > -1; })[0] || null; }
  function hasHistory(id) { return S.bookings.some(function (b) { return b.tables.indexOf(id) > -1; }); }
  function tableById(id) { for (var i = 0; i < S.tables.length; i++) if (S.tables[i].id === id) return S.tables[i]; return null; }
  function createTable(o) {
    var name = String(o.name || '').trim();
    if (S.tables.some(function (t) { return t.name === name; })) return { ok: false, error: "Table name '" + o.name + "' already exists." };
    var max = 0; S.tables.forEach(function (t) { if (t.floor === o.floor && t.order > max) max = t.order; });
    var id = 0; S.tables.forEach(function (t) { if (t.id > id) id = t.id; });
    S.tables.push({ id: id + 1, name: name, cap: o.cap, floor: o.floor, order: max + 1, active: true, maint: false });
    syncTables(); save(); return { ok: true };
  }
  function updateTable(o) {
    var t = tableById(o.id); if (!t) return { ok: false, error: 'Table not found.' };
    var name = String(o.name || '').trim();
    if (S.tables.some(function (x) { return x.name === name && x.id !== o.id; })) return { ok: false, error: "Table name '" + o.name + "' is already used by another table." };
    if (o.cap < t.cap) {
      var c = S.bookings.filter(function (b) { return (b.status === 'confirmed' || b.status === 'seated') && b.tables.indexOf(o.id) > -1 && b.party > o.cap; })[0];
      if (c) return { ok: false, error: 'Cannot reduce the capacity to ' + o.cap + ': booking #' + ('000000' + c.id).slice(-6) + ' (' + c.name + ', ' + c.party + ' guests) is holding this table.' };
    }
    t.name = name; t.cap = o.cap; t.floor = o.floor; syncTables(); save(); return { ok: true };
  }
  function toggleMaint(id) {
    var t = tableById(id); if (!t) return { ok: false, error: 'Table not found.' };
    if (activeBookingOn(id)) return { ok: false, error: 'Cannot set maintenance while the table has an active booking.' };
    t.maint = !t.maint; save(); return { ok: true };
  }
  function toggleActive(id) {
    var t = tableById(id); if (!t) return { ok: false, error: 'Table not found.' };
    if (t.active && activeBookingOn(id)) return { ok: false, error: 'Cannot hide a table that has an active booking.' };
    t.active = !t.active; save(); return { ok: true };
  }
  function deleteTable(id) {
    var t = tableById(id); if (!t) return { ok: false, error: 'Table not found.' };
    if (hasHistory(id)) return { ok: false, error: t.name + ' already has booking history and cannot be deleted. Use the hide button if you want to stop using it.' };
    S.tables = S.tables.filter(function (x) { return x.id !== id; }); syncTables(); save(); return { ok: true };
  }
  function reorderTables(floor, ids) {
    ids.forEach(function (id, i) { var t = tableById(id); if (t && t.floor === floor) t.order = i; });
    syncTables(); save(); return { ok: true };
  }

  // ---------- user management (UserManagementService) ----------
  var CURRENT_USER_ID = 1; // the demo manager (Minh Quan)
  function userById(id) { for (var i = 0; i < S.users.length; i++) if (S.users[i].id === id) return S.users[i]; return null; }
  function createUser(o) {
    var un = String(o.username).trim().toLowerCase();
    if (S.users.some(function (u) { return u.username === un; })) return { ok: false, error: "Username '" + o.username + "' already exists." };
    var id = 0; S.users.forEach(function (u) { if (u.id > id) id = u.id; });
    S.users.push({ id: id + 1, name: String(o.name).trim(), username: un, phone: String(o.phone || '').trim(), role: o.role, active: true, created: S.date }); save(); return { ok: true };
  }
  function updateUser(o) {
    if (o.id === CURRENT_USER_ID && o.role !== 'Manager') return { ok: false, error: 'You cannot demote your own role to Staff.' };
    var u = userById(o.id); if (!u) return { ok: false, error: 'Account not found.' };
    u.name = String(o.name).trim(); u.phone = String(o.phone || '').trim(); u.role = o.role; save(); return { ok: true };
  }
  function toggleUser(id) {
    if (id === CURRENT_USER_ID) return { ok: false, error: 'You cannot deactivate your own account.' };
    var u = userById(id); if (!u) return { ok: false, error: 'Account not found.' };
    u.active = !u.active; save(); return { ok: true };
  }

  // ---------- menu management (MenuManagementService) ----------
  function catById(id) { for (var i = 0; i < S.menu.cats.length; i++) if (S.menu.cats[i].id === id) return S.menu.cats[i]; return null; }
  function itemById(id) { for (var i = 0; i < S.menu.items.length; i++) if (S.menu.items[i].id === id) return S.menu.items[i]; return null; }
  function menuCats() {
    return S.menu.cats.slice().sort(function (a, b) { return a.order - b.order; }).map(function (c) { return { id: c.id, name: c.name, order: c.order, visible: c.visible, count: S.menu.items.filter(function (i) { return i.catId === c.id; }).length }; });
  }
  function menuItems(catId) { return S.menu.items.filter(function (i) { return i.catId === catId; }).sort(function (a, b) { return a.order - b.order; }); }
  function menuTotals() { return { items: S.menu.items.length, visible: S.menu.items.filter(function (i) { return i.visible; }).length, cats: S.menu.cats.length }; }
  function menuSave() { syncMenu(); save(); return { ok: true }; }
  function createCat(o) {
    var n = String(o.name).trim();
    if (S.menu.cats.some(function (c) { return c.name === n; })) return { ok: false, error: "Category '" + o.name + "' already exists." };
    var max = 0; S.menu.cats.forEach(function (c) { if (c.order > max) max = c.order; });
    S.menu.cats.push({ id: S.menu.nextCat++, name: n, order: max + 1, visible: o.visible !== false }); return menuSave();
  }
  function updateCat(o) {
    var c = catById(o.id); if (!c) return { ok: false, error: 'Category not found.' };
    var n = String(o.name).trim();
    if (S.menu.cats.some(function (x) { return x.name === n && x.id !== o.id; })) return { ok: false, error: "Category name '" + o.name + "' is already in use." };
    c.name = n; c.visible = o.visible !== false; return menuSave();
  }
  function deleteCat(id) {
    if (S.menu.items.some(function (i) { return i.catId === id; })) return { ok: false, error: 'Cannot delete a category that still has dishes. Move or delete the dishes first.' };
    if (!catById(id)) return { ok: false, error: 'Category not found.' };
    S.menu.cats = S.menu.cats.filter(function (c) { return c.id !== id; }); return menuSave();
  }
  function createItem(o) {
    var max = 0; S.menu.items.forEach(function (i) { if (i.catId === o.catId && i.order > max) max = i.order; });
    S.menu.items.push({ id: S.menu.nextItem++, catId: o.catId, name: String(o.name).trim(), price: o.price, img: '', imageUrl: o.imageUrl || null, desc: String(o.desc || '').trim(), order: max + 1, visible: o.visible !== false }); return menuSave();
  }
  function updateItem(o) {
    var it = itemById(o.id); if (!it) return { ok: false, error: 'Dish not found.' };
    if (o.imageUrl) { it.imageUrl = o.imageUrl; it.img = ''; }
    if (o.catId !== it.catId) { var max = 0; S.menu.items.forEach(function (i) { if (i.catId === o.catId && i.order > max) max = i.order; }); it.order = max + 1; }
    it.catId = o.catId; it.name = String(o.name).trim(); it.desc = String(o.desc || '').trim(); it.price = o.price; it.visible = o.visible !== false; return menuSave();
  }
  function toggleItem(id) { var it = itemById(id); if (!it) return { ok: false, error: 'Dish not found.' }; it.visible = !it.visible; return menuSave(); }
  function deleteItem(id) { if (!itemById(id)) return { ok: false, error: 'Dish not found.' }; S.menu.items = S.menu.items.filter(function (i) { return i.id !== id; }); return menuSave(); }
  function reorderCats(ids) { ids.forEach(function (id, i) { var c = catById(id); if (c) c.order = i; }); return menuSave(); }
  function reorderItems(catId, ids) { ids.forEach(function (id, i) { var it = itemById(id); if (it && it.catId === catId) it.order = i; }); return menuSave(); }

  // ---------- restaurant settings (RestaurantService) ----------
  function saveInfo(o) {
    if (o.close <= o.open) return { ok: false, error: 'Closing time must be after opening time.' };
    var i = S.info; i.name = o.name.trim(); i.address = o.address.trim(); i.phone = o.phone.trim(); i.desc = String(o.desc || '').trim(); i.open = o.open; i.close = o.close;
    if (o.logo) i.logo = o.logo; if (o.banner) i.banner = o.banner;
    applyInfo(); save(); return { ok: true };
  }

  g.Fuji = {
    C: C, DATE0: DATE0, TABLES: TABLES, MENU: MENU, fmt: fmt, money: money, addDays: addDays, dateLabel: dateLabel, code: code, tName: tName, tNames: tNames,
    state: function () { return S; }, save: save, runJobs: runJobs, suggest: suggest, slots: slots, create: create, get: get, seat: seat, checkout: checkout, cancel: cancel,
    extend: extend, edit: edit, walkin: walkin, advance: advance, reset: reset, forDate: forDate, tableState: tableState, dayStats: dayStats, dayNum: dayNum, endOf: endOf, abs: abs, nowAbs: nowAbs, freeTables: freeTables,
    usable: usable, tableById: tableById, activeBookingOn: activeBookingOn, createTable: createTable, updateTable: updateTable, toggleMaint: toggleMaint, toggleActive: toggleActive, deleteTable: deleteTable, reorderTables: reorderTables,
    menuCats: menuCats, menuItems: menuItems, menuTotals: menuTotals, catById: catById, itemById: itemById, createCat: createCat, updateCat: updateCat, deleteCat: deleteCat, createItem: createItem, updateItem: updateItem, toggleItem: toggleItem, deleteItem: deleteItem, reorderCats: reorderCats, reorderItems: reorderItems, saveInfo: saveInfo, info: function () { return S.info; },
    CURRENT_USER_ID: CURRENT_USER_ID, userById: userById, createUser: createUser, updateUser: updateUser, toggleUser: toggleUser
  };
  runJobs();
})(window);
