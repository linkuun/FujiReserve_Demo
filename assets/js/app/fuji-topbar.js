/* ════════════════════════════════════════════
   FujiReserve – Thanh trên cùng (đồng hồ, giờ mở cửa, số liệu nhanh)
   Script này nằm NGAY SAU <header> trong _LayoutStaff.cshtml để chạy trước lần vẽ đầu tiên:
   cùng với view-transition (fuji-staff.css) giúp sidebar / thanh trên cùng / đồng hồ không
   "nháy" khi chuyển trang — chỉ chữ tiêu đề và nội dung đổi.
════════════════════════════════════════════ */
(function () {
    'use strict';

    // DEMO: the clock comes from the demo state (see assets/js/demo/fuji-demo.js) instead of the real system time
    function fujiNow() { return window.FujiDemo ? window.FujiDemo.nowDate() : new Date(); }

    // Điền ngay số liệu lần trước (cache) để chuyển trang không bị "–" nhấp nháy
    try {
        var cached = JSON.parse(sessionStorage.getItem('fujiTopbarStats') || 'null');
        if (cached) {
            var ct = document.getElementById('statTables');
            var cu = document.getElementById('statUpcoming');
            if (ct) ct.textContent = cached.t;
            if (cu) cu.textContent = cached.u;
        }
    } catch (e) { }

    // Giữ vị trí cuộn của sidebar khi chuyển trang
    var nav = document.querySelector('.fuji-sidebar-nav');
    if (nav) {
        try {
            var saved = sessionStorage.getItem('fujiSidebarScroll');
            if (saved !== null) nav.scrollTop = +saved;
        } catch (e) { }
        nav.addEventListener('scroll', function () {
            try { sessionStorage.setItem('fujiSidebarScroll', nav.scrollTop); } catch (e) { }
        }, { passive: true });
    }

    // ── Live clock ────────────────────────────
    var timeEl = document.getElementById('clockTime');
    var dateEl = document.getElementById('clockDate');
    var weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    function updateClock() {
        if (!timeEl || !dateEl) return;
        var now = fujiNow();
        var h = String(now.getHours()).padStart(2, '0');
        var mi = String(now.getMinutes()).padStart(2, '0');
        var s = String(now.getSeconds()).padStart(2, '0');
        var d = String(now.getDate()).padStart(2, '0');
        var mo = String(now.getMonth() + 1).padStart(2, '0');
        var y = now.getFullYear();
        timeEl.innerHTML = h + ':' + mi + '<small>:' + s + '</small>';
        dateEl.textContent = weekdays[now.getDay()] + ', ' + d + '/' + mo + '/' + y;
    }
    updateClock();
    setInterval(updateClock, 1000);

    // ── Thanh trên cùng: số liệu nhanh + giờ mở cửa ──────────
    // Dữ liệu lấy từ GET /topbar/stats (TopbarController), làm mới mỗi 30 giây.
    var hoursEl = document.getElementById('topbarHours');
    var statsEl = document.getElementById('topbarStats');
    var openMin = null, closeMin = null;

    function pad2(n) { return String(n).padStart(2, '0'); }
    function toMin(hm) { var p = String(hm).split(':'); return (+p[0]) * 60 + (+p[1]); }
    function fmtLeft(min) {
        var t = Math.max(0, Math.floor(min));
        var h = Math.floor(t / 60), m = t % 60;
        return h > 0 ? h + 'h' + pad2(m) : m + ' min';
    }

    function renderHours() {
        if (!hoursEl || openMin === null || closeMin === null || closeMin <= openMin) return;
        var now = fujiNow();
        var m = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
        var state, left = '', pct;
        if (m < openMin) {
            state = 'Not open yet'; pct = 0; left = '· opens in ' + fmtLeft(openMin - m);
        } else if (m >= closeMin) {
            state = 'Closed'; pct = 100;
        } else {
            state = 'Open now'; pct = (m - openMin) / (closeMin - openMin) * 100;
            left = '· ' + fmtLeft(closeMin - m) + ' left';
        }
        var fmtHM = function (x) { return pad2(Math.floor(x / 60)) + ':' + pad2(x % 60); };
        document.getElementById('hoursState').textContent = state;
        document.getElementById('hoursRange').textContent = '· ' + fmtHM(openMin) + ' – ' + fmtHM(closeMin);
        document.getElementById('hoursLeft').textContent = left;
        document.getElementById('hoursFill').style.width = pct + '%';
        document.getElementById('hoursMark').style.left = pct + '%';
        document.getElementById('hoursDot').className =
            'fuji-topbar-dot' + (state === 'Open now' ? ' is-ok' : '');
        hoursEl.classList.add('is-ready');
    }

    function loadTopbarStats() {
        if (!hoursEl && !statsEl) return;
        fetch('/topbar/stats', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
                if (!d) return;
                var t = document.getElementById('statTables');
                var u = document.getElementById('statUpcoming');
                if (t) t.textContent = d.tablesAvailable;
                if (u) u.textContent = d.upcomingCount;
                try { sessionStorage.setItem('fujiTopbarStats', JSON.stringify({ t: d.tablesAvailable, u: d.upcomingCount })); } catch (e) { }
                if (statsEl) statsEl.classList.add('is-ready');
                openMin = toMin(d.openTime);
                closeMin = toMin(d.closeTime);
                renderHours();
            })
            .catch(function () { /* mạng lỗi / hết phiên: giữ nguyên số cũ */ });
    }
    // Giờ mở/đóng cửa đã render sẵn từ server (data-open / data-close) → vẽ thanh giờ ngay, không chờ fetch
    if (hoursEl && hoursEl.dataset.open && hoursEl.dataset.close) {
        openMin = toMin(hoursEl.dataset.open);
        closeMin = toMin(hoursEl.dataset.close);
        renderHours();
    }
    loadTopbarStats();
    setInterval(loadTopbarStats, 30000);
    setInterval(renderHours, 30000);
})();
