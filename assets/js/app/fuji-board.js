/* ════════════════════════════════════════════════
   FujiReserve – Booking Board JS
   Auto-refresh 30s + "+" popup for a whole column +
   "All bookings" list for the day
════════════════════════════════════════════════ */
(function () {
    'use strict';

    var cfg = window.__boardConfig || {};
    var wrap = document.getElementById('boardColumnsWrap');
    if (!wrap) return;

    // ── Auto-refresh every 30 seconds ──────────────────────
    function refreshBoard() {
        var params = new URLSearchParams();
        if (cfg.date) params.set('date', cfg.date);
        if (cfg.search) params.set('search', cfg.search);

        fetch('/bookingmanagement/data?' + params.toString())
            .then(function (r) { return r.text(); })
            .then(function (html) {
                wrap.innerHTML = html;
                bindPlusButtons();
            })
            .catch(function () { /* silent fail, keep the old board */ });
    }

    setInterval(refreshBoard, 30000);
    window.gzRefreshBoard = refreshBoard;

    // ── Modal popup ────────────────────────────────────
    var modalEl = document.getElementById('bcColumnModal');
    var modalTitle = document.getElementById('bcColumnModalTitle');
    var modalBody = document.getElementById('bcColumnModalBody');
    var bsModal = modalEl ? new bootstrap.Modal(modalEl) : null;

    function escapeHtml(str) {
        if (!str) return '';
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function renderCardHtml(b) {
        var time = new Date(b.bookingTime);
        var hh = String(time.getHours()).padStart(2, '0');
        var mm = String(time.getMinutes()).padStart(2, '0');

        var noteHtml = b.notes
            ? '<div class="bc-card-note">' + escapeHtml(b.notes) + '</div>'
            : '';

        return '' +
            '<a href="bookings.html?detail=' + b.bookingId + '" class="bc-card js-open-detail" data-id="' + b.bookingId + '">' +
            '<div class="bc-card-top"><span class="bc-card-time' + (b.isOverdue ? ' is-late' : '') + '">' + hh + ':' + mm + '</span>' +
            '<span class="bc-card-duration ' + b.durationBadgeClass + '">' + escapeHtml(b.minutesUntilDisplay) + '</span></div>' +
            '<div class="bc-card-name">' + escapeHtml(b.guestName) + '</div>' +
            '<div class="bc-card-meta"><span class="bc-card-table">' + escapeHtml(b.tableName) + '</span>' +
            '<span>' + b.partySize + (b.partySize === 1 ? ' guest' : ' guests') + '</span></div>' +
            '<div class="bc-card-phone">' + escapeHtml(b.guestPhone) + '</div>' +
            noteHtml +
            '</a>';
    }

    function openColumnModal(columnKey, title) {
        var dataEl = document.getElementById('bcFullData');
        if (!dataEl || !modalBody || !bsModal) return;

        var raw = dataEl.dataset[columnKey];
        if (!raw) return;

        var items;
        try {
            items = JSON.parse(raw);
        } catch (e) {
            items = [];
        }

        modalTitle.textContent = title + ' (' + items.length + ')';
        modalBody.innerHTML = items.length
            ? items.map(renderCardHtml).join('')
            : '<div class="bc-empty py-4"><i class="bi bi-inbox"></i><span>No bookings</span></div>';
        bsModal.show();
    }

    // ── Round "+" button on each column ──────────────────────
    function bindPlusButtons() {
        document.querySelectorAll('.bc-plus-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var column = this.dataset.column; // vd: "upcoming"
                var title = this.dataset.title;
                openColumnModal(column, title);
            });
        });
    }

    bindPlusButtons();

}());