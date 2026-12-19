/* FujiReserve static demo – Manager: Table management (Quản lý bàn) + Account management (Quản lý tài khoản).
   Renders the same HTML as Views/Manager/TableManagement/* and Views/Manager/UserManagement/* (English text),
   answers the URLs the original JS calls (GET/POST /tablemanagement/*, /usermanagement/*), and replaces the
   "POST then redirect + TempData toast" round-trip of the plain forms with FujiAdmin.submitForm() + a flash toast. */
(function (g) {
  'use strict';
  var F = g.Fuji; if (!F) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  var TOKEN = '<input name="__RequestVerificationToken" type="hidden" value="demo-token" />';
  function err(e, k) { return '<span class="text-danger small field-validation-' + (e && e[k] ? 'error' : 'valid') + '">' + (e && e[k] ? esc(e[k]) : '') + '</span>'; }
  function summary(list) { return list && list.length ? '<div class="text-danger mb-3 validation-summary-errors"><ul>' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '<div class="text-danger mb-3 validation-summary-valid"><ul></ul></div>'; }

  /* ───────────── flash toast (TempData["Success"] / TempData["Error"]) ───────────── */
  function flash(type, msg) { try { sessionStorage.setItem('fuji_flash', JSON.stringify({ t: type, m: msg })); } catch (e) {} }
  function renderFlash() {
    var raw = null; try { raw = sessionStorage.getItem('fuji_flash'); sessionStorage.removeItem('fuji_flash'); } catch (e) {}
    if (!raw) return '';
    var f = JSON.parse(raw), ok = f.t === 'success';
    return '<div class="toast align-items-center text-bg-' + (ok ? 'success' : 'danger') + ' border-0 show"\n                     role="alert">\n                    <div class="d-flex">\n                        <div class="toast-body">\n                            <i class="bi bi-' + (ok ? 'check-circle' : 'exclamation-circle') + ' me-2"></i>' + esc(f.m) + '\n                        </div>\n                        <button type="button"\n                                class="btn-close btn-close-white me-2 m-auto"\n                                data-bs-dismiss="toast"></button>\n                    </div>\n                </div>\n';
  }

  /* ═══════════════════════ TABLE MANAGEMENT ═══════════════════════ */
  function statusOf(t) { if (t.maint) return 'Maintenance'; var s = F.tableState(t.id); return s === 'reserved' ? 'Reserved' : s === 'seated' ? 'Seated' : 'Available'; }
  var STATUS_LABEL = { Available: 'Available', Reserved: 'Reserved', Seated: 'In use', Maintenance: 'Maintenance' };
  var TONE = { Available: 'tone-available', Reserved: 'tone-reserved', Seated: 'tone-seated', Maintenance: 'tone-maintenance' };

  // "Until 18:45 · Vu Nam E" (seated) / "Expected 18:15 · Mai Anh" (late arrival) / "Next 19:00 · Nguyen Van A"
  function bookingLine(t) {
    var n = F.nowAbs(), cur = null, next = null;
    F.state().bookings.forEach(function (b) {
      if (b.tables.indexOf(t.id) < 0 || (b.status !== 'confirmed' && b.status !== 'seated')) return;
      var st = F.abs(b.date, b.start), en = F.abs(b.date, F.endOf(b));
      if (st <= n && en > n) cur = { b: b, en: en };
      else if (st > n && (!next || st < next.st)) next = { b: b, st: st };
    });
    function hm(a) { return F.fmt(((a % 1440) + 1440) % 1440); }
    if (cur) return (cur.b.status === 'seated' ? 'Until <b>' + hm(cur.en) : 'Expected <b>' + F.fmt(cur.b.start)) + '</b> \u00B7 ' + esc(cur.b.name);
    if (next) { var d = F.addDays(F.DATE0, Math.floor(next.st / 1440)), today = F.state().date; return 'Next <b>' + (d === today ? '' : d.split('-')[2] + '/' + d.split('-')[1] + ' ') + hm(next.st) + '</b> \u00B7 ' + esc(next.b.name); }
    return '';
  }
  function floorSection(list, title) {
    var h = '\n<div class="tm-section-title">\n    <span class="tm-section-badge"><i class="bi bi-building"></i></span>\n    ' + title + '\n    <span class="tm-section-count">' + plural(list.length, 'table') + '</span>\n</div>\n\n';
    if (!list.length) return h + '    <div class="tm-empty">\n        <i class="bi bi-inbox"></i>\n        <span>No tables on ' + title + '</span>\n    </div>\n';
    h += '    <div class="tm-grid" data-floor="' + list[0].floor + '">\n';
    list.forEach(function (t) {
      var st = !t.active ? 'Maintenance' : statusOf(t), label = !t.active ? 'Hidden' : STATUS_LABEL[st], hasB = !!F.activeBookingOn(t.id), canM = !(hasB && st !== 'Maintenance'), canA = !(hasB && t.active), line = bookingLine(t), dots = '';
      for (var i = 0; i < t.cap; i++) dots += '<u></u>';
      function dd(disabled, tip) { return disabled ? ' disabled title="' + tip + '"' : ''; }
      h += '            <div class="tm-card ' + TONE[st] + ' ' + (!t.active ? 'inactive' : '') + '" draggable="true" data-id="' + t.id + '">\n                <div class="tm-card-top">\n                    <div class="tm-name">' + esc(t.name) + '</div>\n                    <div class="dropdown">\n                        <button type="button" class="tm-kebab" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" aria-label="Actions for ' + esc(t.name) + '">\n                            <i class="bi bi-three-dots"></i>\n                        </button>\n                        <ul class="dropdown-menu dropdown-menu-end tm-menu">\n' +
        '                            <li><button type="button" class="dropdown-item js-open-edit-table" data-id="' + t.id + '">Edit</button></li>\n' +
        '                            <li>\n                                <form action="/TableManagement/ToggleMaintenance/' + t.id + '" method="post">\n                                    ' + TOKEN + '\n                                    <button type="submit" class="dropdown-item"' + dd(!canM, 'This table has an active booking') + '>' + (st === 'Maintenance' && t.active ? 'Remove maintenance' : 'Set maintenance') + '</button>\n                                </form>\n                            </li>\n' +
        '                            <li>\n                                <form action="/TableManagement/ToggleActive/' + t.id + '" method="post">\n                                    ' + TOKEN + '\n                                    <button type="submit" class="dropdown-item"' + dd(!canA, 'This table has an active booking') + '>' + (t.active ? 'Hide table' : 'Show table') + '</button>\n                                </form>\n                            </li>\n' +
        '                            <li><hr class="dropdown-divider"></li>\n                            <li>\n                                <form action="/TableManagement/Delete/' + t.id + '" method="post"\n                                      class="js-confirm-form"\n                                      data-confirm-msg="Delete ' + esc(t.name) + '? This action cannot be undone.">\n                                    ' + TOKEN + '\n                                    <button type="submit" class="dropdown-item is-danger">Delete table</button>\n                                </form>\n                            </li>\n                        </ul>\n                    </div>\n                </div>\n\n' +
        '                <div class="tm-status"><i></i>' + label + '</div>\n                <div class="tm-seats">' + dots + '<span>' + t.cap + ' seats</span></div>\n' + (line ? '                <div class="tm-booking">' + line + '</div>\n' : '') + '            </div>\n';
    });
    return h + '    </div>\n';
  }
  function tablesPageHtml() {
    var all = F.TABLES, act = 0, mnt = 0, off = 0;
    all.forEach(function (t) { if (t.active && !t.maint) act++; if (t.maint) mnt++; if (!t.active) off++; });
    var h = '<div class="tm-toolbar">\n    <div class="tm-toolbar-left">\n        <span class="tm-stat-chip tone-mint"><i class="bi bi-check-circle"></i>' + act + ' active</span>\n        <span class="tm-stat-chip tone-gold"><i class="bi bi-tools"></i>' + mnt + ' maintenance</span>\n        <span class="tm-stat-chip tone-slate"><i class="bi bi-eye-slash"></i>' + off + ' hidden</span>\n    </div>\n    <button type="button" class="tm-btn-create" id="btnOpenCreateTable" data-url="/tablemanagement/create">\n        <i class="bi bi-plus-lg"></i>Add new table\n    </button>\n</div>\n';
    h += floorSection(all.filter(function (t) { return t.floor === 1; }), 'Floor 1') + floorSection(all.filter(function (t) { return t.floor === 2; }), 'Floor 2');
    h += '\n<div class="modal fade gz-modal" id="tableFormModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:460px;">\n        <div class="modal-content" id="tableFormModalBody">\n        </div>\n    </div>\n</div>\n\n';
    h += '<div class="modal fade gz-modal" id="tmConfirmModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:400px;">\n        <div class="modal-content">\n            <div class="tm-confirm-body">\n                <span class="tm-confirm-icon"><i class="bi bi-question-circle"></i></span>\n                <div class="tm-confirm-msg" id="tmConfirmMsg"></div>\n                <div class="tm-confirm-btn-row">\n                    <button type="button" class="tm-btn-cancel" data-bs-dismiss="modal">Cancel</button>\n                    <button type="button" class="tm-btn-confirm" id="tmConfirmYes">Confirm</button>\n                </div>\n            </div>\n        </div>\n    </div>\n</div>\n';
    return h;
  }
  /* _FormPartial.cshtml (table) */
  function tableFormHtml(m) {
    m = m || { id: 0, name: '', cap: 0, floor: 0 }; var e = m.errors || {}, isNew = !m.id;
    return '<div class="tm-head">\n    <div class="tm-head-title">\n        <span class="tm-icon-badge"><i class="bi bi-' + (isNew ? 'plus-circle' : 'pencil') + '"></i></span>\n        ' + (isNew ? 'Add new table' : 'Edit table ' + esc(m.name)) + '\n    </div>\n    <button type="button" class="tm-head-close" id="btnCloseTableModal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n' +
      '<form id="tableForm"\n      action="/TableManagement/' + (isNew ? 'Create' : 'Edit') + '"\n      method="post"\n      class="tm-form-body">\n    ' + TOKEN + '\n    <input type="hidden" id="TableId" name="TableId" value="' + m.id + '" />\n    ' + summary([]) + '\n\n' +
      '    <div class="tm-field">\n        <label class="tm-field-label">Table name</label>\n        <div class="tm-input-wrap">\n            <i class="bi bi-tag tm-field-icon"></i>\n            <input id="TableName" name="TableName" placeholder="e.g. T1-D01, T2-F1..." value="' + esc(m.name) + '" />\n        </div>\n        ' + err(e, 'TableName') + '\n        <div class="tm-hint-text">\n            Convention: T[floor]-[type][number]. D = double, F = 4 guests, S = 6 guests, E = 8 guests.\n        </div>\n    </div>\n\n' +
      '    <div class="tm-field">\n        <label class="tm-field-label">Capacity (guests)</label>\n        <div class="tm-input-wrap">\n            <i class="bi bi-people tm-field-icon"></i>\n            <input id="Capacity" name="Capacity" type="number" min="1" max="20" placeholder="2" value="' + (m.cap === '' ? '' : m.cap) + '" />\n            <span class="tm-unit-suffix">guests</span>\n        </div>\n        ' + err(e, 'Capacity') + '\n    </div>\n\n' +
      '    <div class="tm-field">\n        <label class="tm-field-label">Floor</label>\n        <div class="tm-floor-row">\n            <div class="form-check fuji-radio-card">\n                <input class="form-check-input" type="radio" id="tmFloor1" name="Floor" value="1"' + (m.floor === 1 ? ' checked="checked"' : '') + ' />\n                <label class="form-check-label w-100" for="tmFloor1">\n                    <i class="bi bi-building me-2"></i>Floor 1\n                </label>\n            </div>\n            <div class="form-check fuji-radio-card">\n                <input class="form-check-input" type="radio" id="tmFloor2" name="Floor" value="2"' + (m.floor === 2 ? ' checked="checked"' : '') + ' />\n                <label class="form-check-label w-100" for="tmFloor2">\n                    <i class="bi bi-building-up me-2"></i>Floor 2\n                </label>\n            </div>\n        </div>\n        ' + err(e, 'Floor') + '\n    </div>\n\n' +
      '    <div class="tm-btn-row">\n        <button type="button" class="tm-btn-cancel" id="btnCancelTableForm">Cancel</button>\n        <button type="submit" class="tm-btn-submit">\n            <i class="bi bi-check-circle"></i>' + (isNew ? 'Add table' : 'Save changes') + '\n        </button>\n    </div>\n</form>';
  }
  function tablePost(fd) {
    var m = { id: parseInt(fd.get('TableId'), 10) || 0, name: (fd.get('TableName') || '').trim(), cap: fd.get('Capacity') === '' ? NaN : parseInt(fd.get('Capacity'), 10), floor: parseInt(fd.get('Floor'), 10) || 0, errors: {} };
    if (!m.name) m.errors.TableName = 'Please enter the table name';
    else if (m.name.length > 20) m.errors.TableName = 'Table name must be at most 20 characters';
    if (isNaN(m.cap)) { m.errors.Capacity = 'Please enter the capacity'; m.cap = ''; }
    else if (m.cap < 1 || m.cap > 20) m.errors.Capacity = 'Capacity must be between 1 and 20';
    if (!m.floor) m.errors.Floor = 'Please choose a floor';
    if (Object.keys(m.errors).length) return { html: tableFormHtml(m) };
    var r = m.id ? F.updateTable({ id: m.id, name: m.name, cap: m.cap, floor: m.floor }) : F.createTable({ name: m.name, cap: m.cap, floor: m.floor });
    return { json: r.ok ? { success: true } : { success: false, error: r.error } };
  }

  /* ═══════════════════════ USER MANAGEMENT ═══════════════════════ */
  function dmy(d) { var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function sortedUsers() { return F.state().users.slice().sort(function (a, b) { var ra = a.role === 'Manager' ? 1 : 0, rb = b.role === 'Manager' ? 1 : 0; return ra - rb || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }); }
  function usersPageHtml() {
    var us = sortedUsers(), mgr = us.filter(function (u) { return u.role === 'Manager'; }).length, stf = us.length - mgr, off = us.filter(function (u) { return !u.active; }).length;
    var h = '<div class="um-toolbar">\n    <div class="um-toolbar-left">\n        <button type="button" class="um-filter-chip tone-violet" data-filter-role="Manager">\n            <i class="bi bi-shield"></i>' + mgr + ' Manager\n        </button>\n        <button type="button" class="um-filter-chip tone-sky" data-filter-role="Staff">\n            <i class="bi bi-person-badge"></i>' + stf + ' Staff\n        </button>\n' +
      (off > 0 ? '            <button type="button" class="um-filter-chip tone-rose" data-filter-status="inactive">\n                <i class="bi bi-person-slash"></i>' + off + ' deactivated\n            </button>\n' : '') + '    </div>\n    <div class="um-toolbar-right">\n        <div class="um-search-wrap">\n            <i class="bi bi-search"></i>\n            <input type="text" id="umSearchInput" placeholder="Search by name or username..." />\n        </div>\n        <button type="button" class="um-btn-create" id="btnOpenCreateUser" data-url="/usermanagement/create">\n            <i class="bi bi-person-plus"></i>Create new account\n        </button>\n    </div>\n</div>\n\n<div class="um-card">\n';
    if (!us.length) h += '        <div class="um-empty">\n            <i class="bi bi-people"></i>\n            <span>No accounts yet</span>\n        </div>\n';
    else {
      h += '        <div class="um-sort-row">\n            <span style="width:2.6rem;flex-shrink:0;"></span>\n            <span style="flex:1;">\n                <button type="button" class="um-sort-btn" data-sort="name">\n                    Account <i class="bi bi-arrow-down-up"></i>\n                </button>\n            </span>\n            <span style="width:10rem;flex-shrink:0;">Username</span><span style="width:9rem;flex-shrink:0;">Phone</span><span style="width:6.5rem;flex-shrink:0;">Role</span>\n            <span style="width:7.5rem;flex-shrink:0;">Status</span>\n            <span style="width:6.5rem;flex-shrink:0;text-align:center;">\n                <button type="button" class="um-sort-btn" data-sort="created">\n                    Created <i class="bi bi-arrow-down-up"></i>\n                </button>\n            </span>\n            <span style="width:5rem;flex-shrink:0;"></span>\n        </div>\n\n        <div id="umRowList">\n';
      us.forEach(function (u) {
        var self = u.id === F.CURRENT_USER_ID, tone = u.role === 'Manager' ? 'role-manager' : 'role-staff';
        h += '                <div class="um-row ' + (!u.active ? 'inactive' : '') + '"\n                     data-name="' + esc(u.name.toLowerCase() + ' ' + u.username.toLowerCase()) + '"\n                     data-role="' + u.role + '"\n                     data-active="' + u.active + '"\n                     data-created="' + F.dayNum(u.created) + '">\n                    <div class="um-avatar ' + tone + '">' + esc(u.name.charAt(0)) + '</div>\n                    <div class="um-info">\n                        <div class="um-name">\n                            ' + esc(u.name) + '\n' + (self ? '                                <span class="um-you-badge">You</span>\n' : '') + '                        </div>\n                        </div>\n                    <span class="um-username-col">@' + esc(u.username) + '</span>\n                    <span class="um-phone-col">' + esc(u.phone || '\u2014') + '</span>\n                    <span class="um-role ' + tone + '">' + u.role + '</span>\n' +
          (u.active ? '                        <span class="um-status status-active"><i class="bi bi-check-circle"></i>Active</span>\n' : '                        <span class="um-status status-inactive"><i class="bi bi-x-circle"></i>Deactivated</span>\n') +
          '                    <span class="um-date">' + dmy(u.created) + '</span>\n                    <div class="um-actions">\n                        <button type="button" class="um-action-btn js-open-edit-user"\n                                data-id="' + u.id + '" title="Edit">\n                            <i class="bi bi-pencil"></i>\n                        </button>\n                        <button type="button" class="um-action-btn js-open-reset-user"\n                                data-id="' + u.id + '" title="Reset password">\n                            <i class="bi bi-key"></i>\n                        </button>\n' +
          (!self ? '                            <form action="/UserManagement/ToggleActive/' + u.id + '" method="post" class="d-inline js-confirm-form"\n                                  data-confirm-msg="' + (u.active ? 'Deactivate account ' + esc(u.username) + '?' : 'Reactivate account ' + esc(u.username) + '?') + '">\n                                ' + TOKEN + '\n                                <button type="submit" class="um-action-btn danger"\n                                        title="' + (u.active ? 'Deactivate' : 'Reactivate') + '">\n                                    <i class="bi bi-' + (u.active ? 'person-slash' : 'person-check') + '"></i>\n                                </button>\n                            </form>\n' : '                            <span class="um-action-btn placeholder"></span>\n') + '                    </div>\n                </div>\n';
      });
      h += '        </div>\n\n        <div class="um-empty" id="umNoResults" style="display:none;">\n            <i class="bi bi-search"></i>\n            <span>No matching accounts found</span>\n        </div>\n';
    }
    h += '</div>\n\n<div class="modal fade gz-modal" id="editUserModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:460px;">\n        <div class="modal-content" id="editUserModalBody">\n        </div>\n    </div>\n</div>\n\n<div class="modal fade gz-modal" id="createUserModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:600px;">\n        <div class="modal-content" id="createUserModalBody">\n        </div>\n    </div>\n</div>\n\n';
    h += '<div class="modal fade gz-modal" id="umConfirmModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:400px;">\n        <div class="modal-content">\n            <div class="um-confirm-body">\n                <span class="um-confirm-icon"><i class="bi bi-question-circle"></i></span>\n                <div class="um-confirm-msg" id="umConfirmMsg"></div>\n                <div class="um-confirm-btn-row">\n                    <button type="button" class="um-btn-cancel" data-bs-dismiss="modal">Cancel</button>\n                    <button type="button" class="um-btn-confirm" id="umConfirmYes">Confirm</button>\n                </div>\n            </div>\n        </div>\n    </div>\n</div>\n';
    h += '\n<div class="modal fade gz-modal" id="resetUserModal" tabindex="-1">\n    <div class="modal-dialog modal-dialog-centered" style="max-width:460px;">\n        <div class="modal-content" id="resetUserModalBody">\n        </div>\n    </div>\n</div>\n';
    return h;
  }
  /* Reset password as a popup (same um-* modal look as Edit / Create account) */
  function resetPopupHtml(u, e) {
    e = e || {};
    return '<div class="um-head">\n    <div class="um-head-title">\n        <span class="um-icon-badge"><i class="bi bi-key"></i></span>\n        Reset password\n    </div>\n    <button type="button" class="um-head-close" data-bs-dismiss="modal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n<form id="resetUserForm" class="um-body" data-user-id="' + u.id + '">\n' +
      '    <div class="um-hint-text" style="margin:0 0 .75rem;">Account: <strong>' + esc(u.username) + '</strong> &nbsp;\u00B7&nbsp; ' + esc(u.name) + '</div>\n' +
      '    <div class="alert alert-warning border-0 small mb-3">\n        <i class="bi bi-exclamation-triangle me-2"></i>\n        The new password takes effect immediately. Please let the employee know after resetting.\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">New password</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-lock um-field-icon"></i>\n            <input id="resetNewPwd" name="NewPassword" type="password" placeholder="At least 8 characters" autocomplete="new-password" />\n            <button type="button" class="um-input-toggle" id="toggleResetPwd">\n                <i class="bi bi-eye" id="resetEyeIcon"></i>\n            </button>\n        </div>\n        ' + err(e, 'NewPassword') + '\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Confirm new password</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-lock-fill um-field-icon"></i>\n            <input id="resetConfirmPwd" name="ConfirmPassword" type="password" placeholder="Re-enter the new password" autocomplete="new-password" />\n        </div>\n        ' + err(e, 'ConfirmPassword') + '\n    </div>\n\n' +
      '    <div class="um-btn-row">\n        <button type="button" class="um-btn-cancel" data-bs-dismiss="modal">Cancel</button>\n        <button type="submit" class="um-btn-submit">\n            <i class="bi bi-key"></i>Confirm reset\n        </button>\n    </div>\n</form>\n';
  }
  function bindResetPopup(body) {
    var form = body.querySelector('#resetUserForm'), t = body.querySelector('#toggleResetPwd');
    if (t) t.addEventListener('click', function () { var i = body.querySelector('#resetNewPwd'), ic = body.querySelector('#resetEyeIcon'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; ic.className = show ? 'bi bi-eye-slash' : 'bi bi-eye'; });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var u = F.userById(+form.dataset.userId), pw = form.NewPassword.value, cf = form.ConfirmPassword.value, e = {};
      if (!pw) e.NewPassword = 'Please enter the new password'; else if (pw.length < 8) e.NewPassword = 'Password must be at least 8 characters';
      if (!cf) e.ConfirmPassword = 'Please confirm the password'; else if (cf !== pw) e.ConfirmPassword = 'Passwords do not match';
      if (Object.keys(e).length) { body.innerHTML = resetPopupHtml(u, e); bindResetPopup(body); return; }
      flash('success', "Password for '" + u.username + "' has been reset successfully.");
      location.reload();
    });
  }
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('.js-open-reset-user'); if (!btn) return;
    var u = F.userById(+btn.dataset.id), el = document.getElementById('resetUserModal'), body = document.getElementById('resetUserModalBody');
    if (!u || !el) return;
    body.innerHTML = resetPopupHtml(u); bindResetPopup(body);
    bootstrap.Modal.getOrCreateInstance(el).show();
  });
  /* _CreateFormPartial.cshtml */
  function userCreateHtml(m) {
    m = m || { name: '', username: '', phone: '', role: 'Staff' }; var e = m.errors || {};
    return '<div class="um-head">\n    <div class="um-head-title">\n        <span class="um-icon-badge"><i class="bi bi-person-plus"></i></span>\n        Create new account\n    </div>\n    <button type="button" class="um-head-close" id="btnCloseCreateUserModal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n<form action="/UserManagement/Create" method="post" id="createUserForm" class="um-body">\n    ' + TOKEN + '\n    ' + summary(m.summary) + '\n\n' +
      '    <div class="um-row-2">\n        <div class="um-field">\n            <label class="um-label">Full name</label>\n            <div class="um-input-wrap">\n                <i class="bi bi-person um-field-icon"></i>\n                <input id="FullName" name="FullName" placeholder="Nguyen Van A" autofocus value="' + esc(m.name) + '" />\n            </div>\n            ' + err(e, 'FullName') + '\n        </div>\n\n        <div class="um-field">\n            <label class="um-label">Username</label>\n            <div class="um-input-wrap">\n                <i class="bi bi-at um-field-icon"></i>\n                <input id="Username" name="Username" placeholder="staff01" autocomplete="off" value="' + esc(m.username) + '" />\n            </div>\n            ' + err(e, 'Username') + '\n        </div>\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Phone number</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-telephone um-field-icon"></i>\n            <input id="PhoneNumber" name="PhoneNumber" placeholder="09xxxxxxxx" value="' + esc(m.phone) + '" />\n        </div>\n        ' + err(e, 'PhoneNumber') + '\n    </div>\n\n' +
      '    <div class="um-row-2">\n        <div class="um-field">\n            <label class="um-label">Password</label>\n            <div class="um-input-wrap">\n                <i class="bi bi-lock um-field-icon"></i>\n                <input id="createPasswordInput" name="Password" type="password" placeholder="At least 8 characters"\n                       autocomplete="new-password" />\n                <button type="button" class="um-input-toggle" id="toggleCreatePwd">\n                    <i class="bi bi-eye" id="createEyeIcon"></i>\n                </button>\n            </div>\n            ' + err(e, 'Password') + '\n        </div>\n        <div class="um-field">\n            <label class="um-label">Confirm password</label>\n            <div class="um-input-wrap">\n                <i class="bi bi-lock-fill um-field-icon"></i>\n                <input id="ConfirmPassword" name="ConfirmPassword" type="password" placeholder="Re-enter the password" autocomplete="new-password" />\n            </div>\n            ' + err(e, 'ConfirmPassword') + '\n        </div>\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Role</label>\n        <div class="um-role-row">\n            <div class="um-role-card">\n                <input type="radio" name="Role" value="Staff" id="roleStaff"' + (m.role === 'Staff' ? ' checked="checked"' : '') + ' />\n                <label for="roleStaff" class="um-role-label">\n                    <i class="bi bi-person-badge"></i>\n                    <span class="um-role-name">Staff</span>\n                    <span class="um-role-desc">Manage bookings &amp; tables</span>\n                </label>\n            </div>\n            <div class="um-role-card">\n                <input type="radio" name="Role" value="Manager" id="roleManager"' + (m.role === 'Manager' ? ' checked="checked"' : '') + ' />\n                <label for="roleManager" class="um-role-label">\n                    <i class="bi bi-shield-check"></i>\n                    <span class="um-role-name">Manager</span>\n                    <span class="um-role-desc">Full system access</span>\n                </label>\n            </div>\n        </div>\n        ' + err(e, 'Role') + '\n    </div>\n\n' +
      '    <div class="um-btn-row">\n        <button type="button" class="um-btn-cancel js-create-user-cancel">Cancel</button>\n        <button type="submit" class="um-btn-submit">\n            <i class="bi bi-check-lg"></i>Create account\n        </button>\n    </div>\n</form>\n';
  }
  var RX_PHONE = /^0\d{9}$/, RX_USER = /^[a-zA-Z0-9_.]+$/;
  function phoneErr(v) { return v && !RX_PHONE.test(v) ? 'Invalid phone number (10 digits, starting with 0)' : null; }
  function userCreatePost(fd) {
    var m = { name: (fd.get('FullName') || '').trim(), username: (fd.get('Username') || '').trim(), phone: (fd.get('PhoneNumber') || '').trim(), role: fd.get('Role') || 'Staff', errors: {}, summary: [] }, pw = fd.get('Password') || '', cf = fd.get('ConfirmPassword') || '';
    if (!m.name) m.errors.FullName = 'Please enter the full name'; else if (m.name.length > 100) m.errors.FullName = 'Full name must be at most 100 characters';
    if (!m.username) m.errors.Username = 'Please enter the username'; else if (m.username.length > 50) m.errors.Username = 'Username must be at most 50 characters'; else if (!RX_USER.test(m.username)) m.errors.Username = 'Only letters, digits, _ and . are allowed';
    var pe = phoneErr(m.phone); if (pe) m.errors.PhoneNumber = pe;
    if (!pw) m.errors.Password = 'Please enter a password'; else if (pw.length < 8) m.errors.Password = 'Password must be at least 8 characters';
    if (!cf) m.errors.ConfirmPassword = 'Please confirm the password'; else if (cf !== pw) m.errors.ConfirmPassword = 'Passwords do not match';
    if (Object.keys(m.errors).length) return { html: userCreateHtml(m) };
    var r = F.createUser({ name: m.name, username: m.username, phone: m.phone, role: m.role });
    if (!r.ok) { m.summary = [r.error]; return { html: userCreateHtml(m) }; }
    return { json: { success: true } };
  }
  /* _EditFormPartial.cshtml */
  function userEditHtml(m) {
    var e = m.errors || {};
    return '<div class="um-head">\n    <div class="um-head-title">\n        <span class="um-icon-badge"><i class="bi bi-pencil"></i></span>\n        Edit account\n    </div>\n    <button type="button" class="um-head-close" id="btnCloseEditUserModal">\n        <i class="bi bi-x-lg"></i>\n    </button>\n</div>\n\n<form id="editUserForm" action="/UserManagement/Edit" method="post" class="um-body">\n    ' + TOKEN + '\n    <input type="hidden" id="UserId" name="UserId" value="' + m.id + '" />\n    ' + summary([]) + '\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Username</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-at um-field-icon"></i>\n            <input value="' + esc(m.username) + '" disabled />\n        </div>\n        <div class="um-hint-text">The username cannot be changed</div>\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Full name</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-person um-field-icon"></i>\n            <input id="FullName" name="FullName" value="' + esc(m.name) + '" />\n        </div>\n        ' + err(e, 'FullName') + '\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Phone number</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-telephone um-field-icon"></i>\n            <input id="PhoneNumber" name="PhoneNumber" placeholder="09xxxxxxxx" value="' + esc(m.phone) + '" />\n        </div>\n        ' + err(e, 'PhoneNumber') + '\n    </div>\n\n' +
      '    <div class="um-field">\n        <label class="um-label">Role</label>\n        <div class="um-input-wrap">\n            <i class="bi bi-shield um-field-icon"></i>\n            <select id="Role" name="Role">\n                <option value="0"' + (m.role === 'Staff' ? ' selected="selected"' : '') + '>Staff</option>\n                <option value="1"' + (m.role === 'Manager' ? ' selected="selected"' : '') + '>Manager</option>\n            </select>\n        </div>\n        ' + err(e, 'Role') + '\n    </div>\n\n' +
      '    <div class="um-btn-row">\n        <button type="button" class="um-btn-cancel" id="btnCancelEditUser">Cancel</button>\n        <button type="submit" class="um-btn-submit">\n            <i class="bi bi-check-circle"></i>Save changes\n        </button>\n    </div>\n</form>\n';
  }
  function userEditPost(fd) {
    var id = parseInt(fd.get('UserId'), 10), u = F.userById(id); if (!u) return { json: { success: false, error: 'Account not found.' } };
    var m = { id: id, username: u.username, name: (fd.get('FullName') || '').trim(), phone: (fd.get('PhoneNumber') || '').trim(), role: fd.get('Role') === '1' ? 'Manager' : 'Staff', errors: {} };
    if (!m.name) m.errors.FullName = 'Please enter the full name'; else if (m.name.length > 100) m.errors.FullName = 'Full name must be at most 100 characters';
    var pe = phoneErr(m.phone); if (pe) m.errors.PhoneNumber = pe;
    if (Object.keys(m.errors).length) return { html: userEditHtml(m) };
    var r = F.updateUser({ id: id, name: m.name, phone: m.phone, role: m.role });
    return { json: r.ok ? { success: true } : { success: false, error: r.error } };
  }

  /* ───────────── ResetPassword.cshtml (full page) ───────────── */
  function resetPageHtml(id) {
    var u = F.userById(id); if (!u) return '<div class="fuji-empty py-5"><i class="bi bi-person-x"></i><p>Account not found</p></div>';
    return '<div class="fuji-page-header-staff">\n    <div class="d-flex align-items-center gap-3">\n        <a href="users.html" class="btn btn-staff-outline btn-sm">\n            <i class="bi bi-arrow-left me-1"></i>Back\n        </a>\n        <div>\n            <h1>Reset password</h1>\n            <p>\n                Account: <strong>' + esc(u.username) + '</strong>\n                &nbsp;·&nbsp; ' + esc(u.name) + '\n            </p>\n        </div>\n    </div>\n</div>\n\n' +
      '<div class="row justify-content-center">\n    <div class="col-lg-5">\n        <div class="fuji-card">\n            <div class="fuji-card-header">\n                <h5 class="fuji-card-title">\n                    <i class="bi bi-key"></i>\n                    Set a new password\n                </h5>\n            </div>\n            <div class="fuji-card-body">\n                <div class="alert alert-warning border-0 small mb-4">\n                    <i class="bi bi-exclamation-triangle me-2"></i>\n                    The new password takes effect immediately.\n                    Please let the employee know after resetting.\n                </div>\n\n' +
      '                <form id="resetPwdForm" method="post" data-user-id="' + u.id + '">\n                    ' + TOKEN + '\n\n                    <div class="mb-3">\n                        <label class="form-label fw-500">New password</label>\n                        <div class="input-group">\n                            <span class="input-group-text">\n                                <i class="bi bi-lock"></i>\n                            </span>\n                            <input id="newPwdInput" name="NewPassword" class="form-control" type="password"\n                                   placeholder="At least 8 characters" autocomplete="new-password" autofocus />\n                            <button type="button"\n                                    class="btn btn-outline-secondary"\n                                    id="toggleNewPwd"\n                                    title="Show/hide password">\n                                <i class="bi bi-eye" id="eyeIconNew"></i>\n                            </button>\n                        </div>\n                        <span class="text-danger small" id="errNewPwd"></span>\n                    </div>\n\n' +
      '                    <div class="mb-4">\n                        <label class="form-label fw-500">Confirm new password</label>\n                        <div class="input-group">\n                            <span class="input-group-text">\n                                <i class="bi bi-lock-fill"></i>\n                            </span>\n                            <input id="confirmPwdInput" name="ConfirmPassword" class="form-control" type="password"\n                                   placeholder="Re-enter the new password" autocomplete="new-password" />\n                        </div>\n                        <span class="text-danger small" id="errConfirmPwd"></span>\n                    </div>\n\n                    <div class="d-flex gap-2">\n                        <button type="submit"\n                                class="btn btn-warning flex-fill py-2 fw-500">\n                            <i class="bi bi-key me-2"></i>Confirm reset\n                        </button>\n                        <a href="users.html"\n                           class="btn btn-staff-outline flex-fill py-2">\n                            Cancel\n                        </a>\n                    </div>\n                </form>\n            </div>\n        </div>\n    </div>\n</div>\n';
  }
  function bindReset() {
    var form = document.getElementById('resetPwdForm'); if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = form.NewPassword.value, cf = form.ConfirmPassword.value, a = document.getElementById('errNewPwd'), b = document.getElementById('errConfirmPwd');
      a.textContent = !pw ? 'Please enter the new password' : pw.length < 8 ? 'Password must be at least 8 characters' : '';
      b.textContent = !cf ? 'Please confirm the password' : cf !== pw ? 'Passwords do not match' : '';
      if (a.textContent || b.textContent) return;
      var u = F.userById(+form.dataset.userId);
      flash('success', "Password for '" + u.username + "' has been reset successfully.");
      location.href = 'users.html';
    });
  }

  /* ───────────── plain POST forms (toggle / delete) ───────────── */
  function submitForm(form) {
    var path = (form.getAttribute('action') || '').toLowerCase(), m, r;
    if ((m = path.match(/\/tablemanagement\/(togglemaintenance|toggleactive|delete)\/(\d+)$/))) {
      var id = +m[2];
      r = m[1] === 'togglemaintenance' ? F.toggleMaint(id) : m[1] === 'toggleactive' ? F.toggleActive(id) : F.deleteTable(id);
      flash(r.ok ? 'success' : 'error', r.ok ? (m[1] === 'togglemaintenance' ? 'Maintenance status updated.' : m[1] === 'toggleactive' ? 'Visibility updated.' : 'Table deleted.') : r.error);
    } else if ((m = path.match(/\/usermanagement\/toggleactive\/(\d+)$/))) {
      r = F.toggleUser(+m[1]); flash(r.ok ? 'success' : 'error', r.ok ? 'Account status updated.' : r.error);
    } else return false;
    location.reload(); return true;
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || f.tagName !== 'FORM' || f.classList.contains('js-confirm-form')) return;
    if (/\/(tablemanagement|usermanagement)\//i.test(f.getAttribute('action') || '') && String(f.method).toLowerCase() === 'post' && !f.id) { if (submitForm(f)) e.preventDefault(); }
  });

  /* ───────────── fetch routing ───────────── */
  function res(body, type, status) { return Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': type } })); }
  function out(o) { return o.json ? res(o.json, 'application/json') : res(o.html, 'text/html'); }
  var prev = g.fetch ? g.fetch.bind(g) : null;
  g.fetch = function (url, opts) {
    var raw = String(url && url.url ? url.url : url), path = raw.split('?')[0].replace(/^https?:\/\/[^/]+/, '').toLowerCase();
    var method = String((opts && opts.method) || 'GET').toUpperCase(), m, t, u;
    if (/\/tablemanagement\/create$/.test(path)) return method === 'POST' ? out(tablePost(opts.body)) : res(tableFormHtml(), 'text/html');
    if ((m = path.match(/\/tablemanagement\/edit\/(\d+)$/))) { t = F.tableById(+m[1]); return t ? res(tableFormHtml({ id: t.id, name: t.name, cap: t.cap, floor: t.floor }), 'text/html') : res('', 'text/html', 404); }
    if (/\/tablemanagement\/edit$/.test(path) && method === 'POST') return out(tablePost(opts.body));
    if (/\/tablemanagement\/reorder$/.test(path) && method === 'POST') { var fd = opts.body; return res(F.reorderTables(parseInt(fd.get('floor'), 10), fd.getAll('tableIds').map(Number)), 'application/json'); }
    if (/\/usermanagement\/create$/.test(path)) return method === 'POST' ? out(userCreatePost(opts.body)) : res(userCreateHtml(), 'text/html');
    if ((m = path.match(/\/usermanagement\/edit\/(\d+)$/))) { u = F.userById(+m[1]); return u ? res(userEditHtml({ id: u.id, username: u.username, name: u.name, phone: u.phone, role: u.role }), 'text/html') : res('', 'text/html', 404); }
    if (/\/usermanagement\/edit$/.test(path) && method === 'POST') return out(userEditPost(opts.body));
    return prev ? prev(url, opts) : Promise.reject(new Error('offline demo'));
  };

  g.FujiAdmin = { tablesPageHtml: tablesPageHtml, usersPageHtml: usersPageHtml, resetPageHtml: resetPageHtml, bindReset: bindReset, renderFlash: renderFlash, submitForm: submitForm, flash: flash };
})(window);
