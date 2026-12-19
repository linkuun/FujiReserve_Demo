/* ════════════════════════════════════════════════
   FujiReserve – Restaurant Settings JS
   Image preview · Hours live preview · Submit state
════════════════════════════════════════════════ */
(function () {
    'use strict';
    function init() {

    // ── Image preview helper ──────────────────────
    function bindImagePreview(inputId, previewId, placeholderId) {
        var input       = document.getElementById(inputId);
        var preview     = document.getElementById(previewId);
        var placeholder = document.getElementById(placeholderId);
        if (!input || !preview) return;

        input.addEventListener('change', function () {
            var file = this.files[0];
            if (!file) return;

            var allowed = ['image/jpeg', 'image/png', 'image/webp'];
            if (!allowed.includes(file.type)) {
                alert('Only JPG, PNG or WebP images are accepted.');
                this.value = '';
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                alert('Maximum image size is 5MB.');
                this.value = '';
                return;
            }

            var reader = new FileReader();
            reader.onload = function (e) {
                preview.src          = e.target.result;
                preview.style.display = 'block';
                if (placeholder) placeholder.style.display = 'none';
            };
            reader.readAsDataURL(file);
        });
    }

    bindImagePreview('logoFileInput',   'logoPreview',   'logoPlaceholder');
    bindImagePreview('bannerFileInput', 'bannerPreview', 'bannerPlaceholder');

    // ── Hours live preview ────────────────────────
    var openInput    = document.getElementById('openTimeInput');
    var closeInput   = document.getElementById('closeTimeInput');
    var hoursDisplay = document.getElementById('hoursDisplay');

    function updateHoursPreview() {
        if (!openInput || !closeInput || !hoursDisplay) return;
        var o = openInput.value  || '--:--';
        var c = closeInput.value || '--:--';
        hoursDisplay.textContent = o + ' – ' + c;
    }

    if (openInput)  openInput.addEventListener('change', updateHoursPreview);
    if (closeInput) closeInput.addEventListener('change', updateHoursPreview);

    // ── Description character counter ─────────────
    var descArea  = document.getElementById('descArea');
    var descCount = document.getElementById('descCount');
    if (descArea && descCount) {
        descArea.addEventListener('input', function () {
            descCount.textContent = this.value.length;
        });
    }

    // ── Submit loading state ──────────────────────
    var saveBtn = document.getElementById('saveBtn');
    if (saveBtn) {
        document.getElementById('settingsForm')
            .addEventListener('submit', function () {
                saveBtn.disabled    = true;
                saveBtn.innerHTML   =
                    '<span class="spinner-border spinner-border-sm me-2"></span>' +
                    'Saving...';
            });
    }

}
    window.FujiSettingsInit = init;
    init();
}());
