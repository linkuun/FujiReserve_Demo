/* ════════════════════════════════════════════════
   FujiReserve – User Management JS
   Toggle show/hide password
════════════════════════════════════════════════ */
(function () {
    'use strict';

    function bindToggle(btnId, inputId, iconId) {
        var btn = document.getElementById(btnId);
        var input = document.getElementById(inputId);
        var icon = document.getElementById(iconId);
        if (!btn || !input || !icon) return;

        btn.addEventListener('click', function () {
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.replace('bi-eye', 'bi-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.replace('bi-eye-slash', 'bi-eye');
            }
        });
    }

    // Reset password page
    bindToggle('toggleNewPwd', 'newPwdInput', 'eyeIconNew');

}());