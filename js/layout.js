/**
 * layout.js: page chrome behaviour shared by every page.
 * Each initialiser is idempotent and does nothing when its markup is absent.
 */

/** Light/dark toggle. theme.js applies the saved choice before first paint. */
export function initTheme() {
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle');
  function currentTheme() {
    return root.getAttribute('data-theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  function syncThemeButton() {
    if (themeBtn) { themeBtn.setAttribute('aria-pressed', String(currentTheme() === 'dark')); }
  }
  if (themeBtn) {
    syncThemeButton();
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
      syncThemeButton();
    });
  }
}

/** Collapsible sidebar on small screens. */
export function initMenu() {
  var toggle = document.getElementById('menu-toggle');
  var sidebar = document.getElementById('sidebar');
  if (toggle && sidebar) {
    sidebar.setAttribute('data-collapsible', 'true');
    toggle.addEventListener('click', function () {
      var open = sidebar.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }
}

/** Native <dialog> wiring: focus trap, Esc and focus return come from the platform. */
export function initDialogs() {
  document.querySelectorAll('[data-open-dialog]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dlg = document.getElementById(btn.getAttribute('data-open-dialog'));
      if (!dlg) { return; }
      var name = btn.getAttribute('data-name');
      var target = dlg.querySelector('[data-dialog-target]');
      if (name && target) { target.textContent = name; }
      dlg.showModal();
    });
  });
  document.querySelectorAll('[data-close-dialog]').forEach(function (btn) {
    btn.addEventListener('click', function () { btn.closest('dialog').close(); });
  });
  document.querySelectorAll('dialog').forEach(function (dlg) {
    dlg.addEventListener('click', function (e) { if (e.target === dlg) { dlg.close(); } });
  });
}

/** Accessible validation: custom messages, error summary, aria-invalid. */
export function initForms() {
  function messageFor(el) {
    var v = el.validity;
    if (v.valueMissing) { return 'Enter a value for this required field.'; }
    if (v.typeMismatch) { return 'Enter a valid ' + (el.type === 'email' ? 'email address.' : 'value.'); }
    if (v.patternMismatch) { return el.getAttribute('data-pattern-message') || 'Match the requested format.'; }
    if (v.tooShort) { return 'Use at least ' + el.minLength + ' characters.'; }
    if (v.rangeUnderflow || v.rangeOverflow) { return 'Enter a value between ' + el.min + ' and ' + el.max + '.'; }
    return el.validationMessage;
  }
  function validateForm(form) {
    var errors = [];
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      var err = document.getElementById(el.id + '-error');
      if (!err) { return; }
      if (el.willValidate && !el.checkValidity()) {
        var msg = messageFor(el);
        err.textContent = msg;
        err.hidden = false;
        el.setAttribute('aria-invalid', 'true');
        errors.push({ id: el.id, label: (form.querySelector('label[for="' + el.id + '"]') || {}).textContent || el.name, msg: msg });
      } else {
        err.textContent = '';
        err.hidden = true;
        el.removeAttribute('aria-invalid');
      }
    });
    return errors;
  }
  document.querySelectorAll('form[data-validate]').forEach(function (form) {
    var summary = form.querySelector('[data-error-summary]');
    var success = form.querySelector('[data-success]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (success) { success.hidden = true; }
      var errors = validateForm(form);
      if (errors.length && summary) {
        var list = summary.querySelector('ul');
        list.textContent = '';
        errors.forEach(function (er) {
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = '#' + er.id;
          a.textContent = er.label.replace('*', '').trim() + ': ' + er.msg;
          li.appendChild(a);
          list.appendChild(li);
        });
        summary.hidden = false;
        summary.focus();
      } else {
        if (summary) { summary.hidden = true; }
        if (success) { success.hidden = false; }
        var dlg = form.closest('dialog');
        if (dlg) { dlg.close(); }
        form.reset();
      }
    });
    form.addEventListener('reset', function () {
      form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
      form.querySelectorAll('.error').forEach(function (p) { p.hidden = true; p.textContent = ''; });
      if (summary) { summary.hidden = true; }
    });
  });
}

/** Sortable tables with aria-sort and a live-region announcement. */
export function initSortableTables() {
  document.querySelectorAll('table[data-sortable]').forEach(function (table) {
    var live = document.getElementById(table.getAttribute('data-live'));
    table.querySelectorAll('th button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var th = btn.closest('th');
        var index = Array.prototype.indexOf.call(th.parentNode.children, th);
        var dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
        table.querySelectorAll('th').forEach(function (h) { h.removeAttribute('aria-sort'); });
        th.setAttribute('aria-sort', dir);
        var body = table.tBodies[0];
        var rows = Array.prototype.slice.call(body.rows);
        rows.sort(function (a, b) {
          var x = a.cells[index].textContent.trim();
          var y = b.cells[index].textContent.trim();
          return (dir === 'ascending' ? 1 : -1) * x.localeCompare(y, undefined, { numeric: true });
        });
        rows.forEach(function (r) { body.appendChild(r); });
        if (live) { live.textContent = 'Table sorted by ' + btn.textContent.trim() + ', ' + dir + '.'; }
      });
    });
  });
}
