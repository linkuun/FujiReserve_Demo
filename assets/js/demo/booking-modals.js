/* Port of Views/Staff/BookingManagement/_DetailEditExtendModals.cshtml (markup + script, English text).
   Shared by every staff page that opens the booking popup (Booking list, Table map). Needs Bootstrap loaded first.
   Any element with class "js-open-detail" + data-id="<bookingId>" opens the detail popup. */
(function () {
  'use strict';
  document.body.insertAdjacentHTML('beforeend',
    '\n<div class="modal fade gz-modal" id="bookingDetailModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:620px;">\n        <div class="modal-content" id="bookingDetailModalBody">\n        </div>\n    </div>\n</div>\n\n' +
    '<div class="modal fade gz-modal" id="editBookingModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:620px;">\n        <div class="modal-content" id="editBookingModalBody"></div>\n    </div>\n</div>\n\n' +
    '<div class="modal fade gz-modal" id="extendTimeModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:480px;">\n        <div class="modal-content" id="extendTimeModalBody"></div>\n    </div>\n</div>\n');

  function refreshList() {
    if (window.gzRefreshBoard) window.gzRefreshBoard();
    else window.location.reload();
  }

  // ══════════════════════════════════════════
  // BOOKING DETAIL MODAL
  // ══════════════════════════════════════════
  var detailModalEl = document.getElementById('bookingDetailModal');
  var detailBody = document.getElementById('bookingDetailModalBody');
  var bsDetailModal = detailModalEl ? new bootstrap.Modal(detailModalEl) : null;

  function loadDetail(id) {
    detailBody.innerHTML = '<div class="text-center py-5"><span class="spinner-border"></span></div>';
    bsDetailModal.show();
    fetch('/bookingmanagement/detail/' + id, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (res) { return res.text(); })
      .then(function (html) {
        detailBody.innerHTML = html;
        bindDetailActions();
      })
      .catch(function () {
        detailBody.innerHTML = '<div class="text-danger p-3">Could not load the booking details.</div>';
      });
  }
  window.gzOpenBookingDetail = loadDetail;

  function bindDetailActions() {
    var token = detailBody.querySelector('input[name="__RequestVerificationToken"]');
    var tokenValue = token ? token.value : '';
    var bookingId = detailBody.querySelector('#gzBookingId');
    var id = bookingId ? bookingId.value : null;

    // Cancel booking -> show the reason panel (no child modal)
    var btnCancelToggle = detailBody.querySelector('.js-gz-cancel-toggle');
    var cancelPanel = detailBody.querySelector('#gzCancelPanel');
    var actionPanel = detailBody.querySelector('#gzActionPanel');
    if (btnCancelToggle && cancelPanel) {
      btnCancelToggle.addEventListener('click', function () {
        actionPanel.style.display = 'none';
        cancelPanel.classList.add('show');
      });
    }
    var btnCancelBack = detailBody.querySelector('#gzCancelBack');
    if (btnCancelBack) {
      btnCancelBack.addEventListener('click', function () {
        cancelPanel.classList.remove('show');
        actionPanel.style.display = '';
      });
    }

    // Seat / Checkout / Cancel – AJAX, then reload the popup content + refresh the board
    var actionButtons = detailBody.querySelectorAll('.js-gz-action');
    actionButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = btn.dataset.action;
        var url = '/bookingmanagement/' + action + '/' + id;
        var body = new URLSearchParams();
        body.set('__RequestVerificationToken', tokenValue);

        if (action === 'cancel') {
          var reasonEl = detailBody.querySelector('#gzCancelReason');
          var reason = reasonEl ? reasonEl.value.trim() : '';
          if (!reason) {
            reasonEl.style.borderColor = '#ef4444';
            reasonEl.focus();
            return;
          }
          body.set('reason', reason);
        }

        btn.disabled = true;
        fetch(url, {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString()
        }).then(function (res) { return res.json(); })
          .then(function (data) {
            if (data.success) {
              refreshList();
              loadDetail(id); // reload the popup so it shows the new status
            } else {
              alert(data.error || 'Something went wrong.');
              btn.disabled = false;
            }
          })
          .catch(function () {
            alert('Something went wrong, please try again.');
            btn.disabled = false;
          });
      });
    });
  }

  // Event delegation: any element with class js-open-detail (board card, timeline block, ...)
  document.addEventListener('click', function (e) {
    var card = e.target.closest('.js-open-detail');
    if (!card || !bsDetailModal) return;
    e.preventDefault();
    loadDetail(card.dataset.id);
  });

  // ══════════════════════════════════════════
  // EDIT BOOKING MODAL (opened from the detail popup)
  // ══════════════════════════════════════════
  var editModalEl = document.getElementById('editBookingModal');
  var editBody = document.getElementById('editBookingModalBody');
  var bsEditModal = editModalEl ? new bootstrap.Modal(editModalEl) : null;

  function loadEdit(id) {
    editBody.innerHTML = '<div class="text-center py-5"><span class="spinner-border"></span></div>';
    bsEditModal.show();
    fetch('/bookingmanagement/edit/' + id, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { return r.text(); })
      .then(function (html) { editBody.innerHTML = html; bindEditForm(id); });
  }

  function bindEditForm(id) {
    var form = editBody.querySelector('#editBookingForm');
    var btnCancel = editBody.querySelector('#btnCancelEdit');
    var btnClose = editBody.querySelector('#btnCloseEditModal');
    if (btnCancel) btnCancel.addEventListener('click', function () { bsEditModal.hide(); });
    if (btnClose) btnClose.addEventListener('click', function () { bsEditModal.hide(); });
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      fetch(form.action, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, body: fd }).then(function (res) {
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('application/json') !== -1) {
          return res.json().then(function (data) {
            if (data.success) {
              bsEditModal.hide();
              refreshList();
              editModalEl.addEventListener('hidden.bs.modal', function reopen() {
                editModalEl.removeEventListener('hidden.bs.modal', reopen);
                loadDetail(id);
              });
            }
          });
        }
        return res.text().then(function (html) {
          editBody.innerHTML = html;
          bindEditForm(id);
        });
      });
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.js-gz-open-edit');
    if (!btn || !bsEditModal) return;
    var id = btn.dataset.id;
    bsDetailModal.hide();
    detailModalEl.addEventListener('hidden.bs.modal', function openIt() {
      detailModalEl.removeEventListener('hidden.bs.modal', openIt);
      loadEdit(id);
    });
  });

  // ══════════════════════════════════════════
  // EDIT END TIME MODAL (opened from the detail popup)
  // ══════════════════════════════════════════
  var extendModalEl = document.getElementById('extendTimeModal');
  var extendBody = document.getElementById('extendTimeModalBody');
  var bsExtendModal = extendModalEl ? new bootstrap.Modal(extendModalEl) : null;

  function loadExtend(id) {
    extendBody.innerHTML = '<div class="text-center py-5"><span class="spinner-border"></span></div>';
    bsExtendModal.show();
    fetch('/bookingmanagement/extendtime/' + id, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { return r.text(); })
      .then(function (html) { extendBody.innerHTML = html; bindExtendForm(id); });
  }

  function bindExtendForm(id) {
    var form = extendBody.querySelector('#extendTimeForm');
    var btnCancel = extendBody.querySelector('#btnCancelExtend');
    var btnClose = extendBody.querySelector('#btnCloseExtendModal');
    if (btnCancel) btnCancel.addEventListener('click', function () { bsExtendModal.hide(); });
    if (btnClose) btnClose.addEventListener('click', function () { bsExtendModal.hide(); });
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      fetch(form.action, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, body: fd }).then(function (res) {
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('application/json') !== -1) {
          return res.json().then(function (data) {
            if (data.success) {
              bsExtendModal.hide();
              refreshList();
              extendModalEl.addEventListener('hidden.bs.modal', function reopen() {
                extendModalEl.removeEventListener('hidden.bs.modal', reopen);
                loadDetail(id);
              });
            }
          });
        }
        return res.text().then(function (html) {
          extendBody.innerHTML = html;
          bindExtendForm(id);
        });
      });
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.js-gz-open-extend');
    if (!btn || !bsExtendModal) return;
    var id = btn.dataset.id;
    bsDetailModal.hide();
    detailModalEl.addEventListener('hidden.bs.modal', function openIt() {
      detailModalEl.removeEventListener('hidden.bs.modal', openIt);
      loadExtend(id);
    });
  });
})();
