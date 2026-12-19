// ════════════════════════════════════════════════
// FUJI RESTAURANT – Dashboard trend chart (AJAX, SVG)
// Dùng chung cho Staff Dashboard & Manager Dashboard
// ════════════════════════════════════════════════
(function () {

    function niceMax(raw) {
        if (raw <= 0) return 5;
        var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
        var norm = raw / mag;
        var niceNorm;
        if (norm <= 1) niceNorm = 1;
        else if (norm <= 2) niceNorm = 2;
        else if (norm <= 5) niceNorm = 5;
        else niceNorm = 10;
        return niceNorm * mag;
    }

    var COLOR_BOOKING = (getComputedStyle(document.documentElement).getPropertyValue('--fuji-primary') || '').trim() || '#c0392b'; // màu chủ đạo — Tổng booking (đọc từ fuji-tokens.css)
    var COLOR_SEATED = '#22C55E'; // mint pastel  — Khách seated

    function buildSvg(points) {
        var W = 700, H = 260;
        var padL = 44, padR = 20, padT = 20, padB = 40;
        var plotW = W - padL - padR;
        var plotH = H - padT - padB;

        var maxVal = 0;
        points.forEach(function (p) {
            maxVal = Math.max(maxVal, p.bookingCount, p.seatedGuests);
        });
        var axisMax = niceMax(maxVal);

        var n = points.length;
        var xs = points.map(function (_, i) {
            return n > 1 ? padL + (i * plotW / (n - 1)) : padL + plotW / 2;
        });

        function yFor(v) { return padT + plotH - (v / axisMax) * plotH; }

        function lineFor(key) {
            return points.map(function (p, i) { return xs[i] + ',' + yFor(p[key]).toFixed(1); }).join(' ');
        }

        function areaFor(key) {
            var mid = points.map(function (p, i) { return 'L' + xs[i] + ',' + yFor(p[key]).toFixed(1); }).join(' ');
            var bottom = padT + plotH;
            return 'M' + xs[0] + ',' + (padT + plotH) + ' ' + mid + ' L' + xs[n - 1] + ',' + bottom + ' Z';
        }

        var gridCount = 5;
        var gridLines = '', gridLabels = '';
        for (var g = 0; g <= gridCount; g++) {
            var val = axisMax * g / gridCount;
            var y = yFor(val);
            gridLines += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#d8dce1" stroke-width="1"/>';
            gridLabels += '<text x="' + (padL - 10) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#adb5bd">' + Math.round(val) + '</text>';
        }

        // Ẩn bớt nhãn trục X nếu quá nhiều điểm (vd 30 ngày) để đỡ chồng chữ
        var labelStep = n > 15 ? Math.ceil(n / 10) : 1;
        var xLabels = points.map(function (p, i) {
            var isLast = i === n - 1;
            if (!isLast && i % labelStep !== 0) return '';
            return '<text x="' + xs[i] + '" y="' + (H - 14) + '" text-anchor="middle" font-size="11" ' +
                'fill="' + (isLast ? '#1a1a2e' : '#9aa0a6') + '" font-weight="' + (isLast ? '700' : '400') + '">' + p.label + '</text>';
        }).join('');

        var dotR = 2.6;

        var dotsBooking = points.map(function (p, i) {
            return '<circle class="fuji-trend-pt" data-i="' + i + '" data-series="booking" ' +
                'cx="' + xs[i] + '" cy="' + yFor(p.bookingCount).toFixed(1) + '" r="' + dotR + '" fill="' + COLOR_BOOKING + '"/>';
        }).join('');

        var dotsSeated = points.map(function (p, i) {
            return '<circle class="fuji-trend-pt" data-i="' + i + '" data-series="seated" ' +
                'cx="' + xs[i] + '" cy="' + yFor(p.seatedGuests).toFixed(1) + '" r="' + dotR + '" fill="' + COLOR_SEATED + '"/>';
        }).join('');

        return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="display:block;">' +
            '<defs>' +
            '<linearGradient id="fujiTrendGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + COLOR_SEATED + '" stop-opacity="0.16"/><stop offset="100%" stop-color="' + COLOR_SEATED + '" stop-opacity="0"/></linearGradient>' +
            '<linearGradient id="fujiTrendRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + COLOR_BOOKING + '" stop-opacity="0.14"/><stop offset="100%" stop-color="' + COLOR_BOOKING + '" stop-opacity="0"/></linearGradient>' +
            '</defs>' +
            gridLines + gridLabels +
            '<path d="' + areaFor('seatedGuests') + '" fill="url(#fujiTrendGreen)"/>' +
            '<polyline points="' + lineFor('seatedGuests') + '" fill="none" stroke="' + COLOR_SEATED + '" stroke-width="2" stroke-linejoin="round"/>' +
            '<path d="' + areaFor('bookingCount') + '" fill="url(#fujiTrendRed)"/>' +
            '<polyline points="' + lineFor('bookingCount') + '" fill="none" stroke="' + COLOR_BOOKING + '" stroke-width="2" stroke-linejoin="round"/>' +
            dotsSeated + dotsBooking + xLabels +
            '</svg>';
    }

    function bindTooltip(wrap, container, points) {
        var tooltip = wrap.querySelector('.fuji-trend-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.className = 'fuji-trend-tooltip';
            wrap.appendChild(tooltip);
        }

        var svg = container.querySelector('svg');
        if (!svg) return;

        function showTooltip(i, evt) {
            var p = points[i];
            if (!p) return;
            tooltip.innerHTML =
                '<div class="fuji-trend-tooltip-label">' + p.label + '</div>' +
                '<div class="fuji-trend-tooltip-row"><span class="dot" style="background:' + COLOR_BOOKING + ';"></span>Total bookings <b>' + p.bookingCount + '</b></div>' +
                '<div class="fuji-trend-tooltip-row"><span class="dot" style="background:' + COLOR_SEATED + ';"></span>Seated guests <b>' + p.seatedGuests + '</b></div>';
            tooltip.style.display = 'block';

            var wrapRect = wrap.getBoundingClientRect();
            var x = evt.clientX - wrapRect.left;
            var y = evt.clientY - wrapRect.top;
            tooltip.style.left = Math.min(x + 14, wrapRect.width - tooltip.offsetWidth - 8) + 'px';
            tooltip.style.top = Math.max(y - tooltip.offsetHeight - 14, 4) + 'px';
        }

        function hideTooltip() {
            tooltip.style.display = 'none';
        }

        svg.querySelectorAll('.fuji-trend-pt').forEach(function (dot) {
            var i = parseInt(dot.getAttribute('data-i'), 10);
            dot.addEventListener('mousemove', function (evt) { showTooltip(i, evt); });
            dot.addEventListener('mouseleave', hideTooltip);
        });
    }

    function loadTrend(url, period, container, wrap) {
        container.innerHTML = '<div class="text-center text-muted py-5"><span class="spinner-border spinner-border-sm"></span></div>';
        fetch(url + '?period=' + period, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
            .then(function (res) { return res.json(); })
            .then(function (data) {
                container.innerHTML = buildSvg(data);
                bindTooltip(wrap, container, data);
            })
            .catch(function () {
                container.innerHTML = '<div class="text-center text-danger py-4 small">Could not load chart data.</div>';
            });
    }

    window.fujiInitTrendCharts = function () {
        document.querySelectorAll('.fuji-trend-chart').forEach(function (wrap) {
            if (wrap.dataset.trendBound === '1') return; // tránh gắn trùng listener
            wrap.dataset.trendBound = '1';

            var container = wrap.querySelector('.fuji-trend-svg');
            var url = wrap.dataset.trendUrl;
            var tabs = wrap.querySelectorAll('.fuji-period-tabs button');

            tabs.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    tabs.forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                    loadTrend(url, btn.dataset.period, container, wrap);
                });
            });

            var activeTab = wrap.querySelector('.fuji-period-tabs button.active');
            loadTrend(url, activeTab ? activeTab.dataset.period : 'week', container, wrap);
        });
    };

    window.fujiInitTrendCharts();

}());