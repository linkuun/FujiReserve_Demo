/* ════════════════════════════════════════════
   FujiReserve – Staff Portal JS
   Sidebar toggle · Thanh cuộn nổi · Toast auto-dismiss (đồng hồ & số liệu thanh trên cùng: fuji-topbar.js)
════════════════════════════════════════════ */
(function () {
    'use strict';

    // ── Sidebar toggle (mobile) ───────────────
    var sidebar = document.getElementById('sidebar');
    var backdrop = document.getElementById('sidebarBackdrop');
    var openBtn = document.getElementById('sidebarOpen');
    var closeBtn = document.getElementById('sidebarClose');

    function openSidebar() {
        sidebar.classList.add('open');
        backdrop.classList.add('show');
        document.body.style.overflow = 'hidden';
    }
    function closeSidebar() {
        sidebar.classList.remove('open');
        backdrop.classList.remove('show');
        document.body.style.overflow = '';
    }

    if (openBtn) openBtn.addEventListener('click', openSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (backdrop) backdrop.addEventListener('click', closeSidebar);

    // ── Thanh cuộn nổi: không chiếm chỗ, hiện khi cuộn / rê chuột sát mép phải ──
    (function () {
        var root = document.documentElement;
        root.classList.add('fuji-overlay-scroll');
        var bar = document.createElement('div');
        bar.className = 'fuji-sb';
        document.body.appendChild(bar);

        var hideTimer = null, dragging = false, startY = 0, startScroll = 0, thumbH = 40;

        function update() {
            var sh = root.scrollHeight, ch = root.clientHeight;
            if (sh <= ch + 1) { bar.style.display = 'none'; return; }
            bar.style.display = 'block';
            thumbH = Math.max(40, ch * ch / sh);
            var top = (root.scrollTop / (sh - ch)) * (ch - thumbH);
            bar.style.height = thumbH + 'px';
            bar.style.transform = 'translateY(' + top + 'px)';
        }
        function show() {
            update();
            bar.classList.add('is-active');
            clearTimeout(hideTimer);
            if (!dragging) hideTimer = setTimeout(function () { bar.classList.remove('is-active'); }, 900);
        }

        window.addEventListener('scroll', show, { passive: true });
        window.addEventListener('resize', update);
        document.addEventListener('mousemove', function (e) {
            if (window.innerWidth - e.clientX <= 24) show();
        });
        if (window.ResizeObserver) new ResizeObserver(update).observe(document.body);

        bar.addEventListener('pointerdown', function (e) {
            dragging = true; startY = e.clientY; startScroll = root.scrollTop;
            bar.setPointerCapture(e.pointerId);
            e.preventDefault();
        });
        bar.addEventListener('pointermove', function (e) {
            if (!dragging) return;
            var sh = root.scrollHeight, ch = root.clientHeight;
            root.scrollTop = startScroll + (e.clientY - startY) * (sh - ch) / Math.max(1, ch - thumbH);
        });
        function endDrag() { dragging = false; show(); }
        bar.addEventListener('pointerup', endDrag);
        bar.addEventListener('pointercancel', endDrag);

        update();
    })();

    // ── Auto-dismiss toasts ───────────────────
    setTimeout(function () {
        document.querySelectorAll('.toast.show').forEach(function (t) {
            var bsToast = bootstrap.Toast.getOrCreateInstance(t);
            bsToast.hide();
        });
    }, 4000);

}());