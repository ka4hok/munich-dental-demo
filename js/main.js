(function () {
  'use strict';

  var CONSENT_KEY = 'zai_cookie_consent';
  var CALC_KEY = 'zai_calc_state';
  var euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });

  var SERVICE_LABELS = {
    prophylaxe: 'Prophylaxe & professionelle Zahnreinigung',
    aesthetik: 'Ästhetische Zahnheilkunde',
    implantologie: 'Implantologie',
    zahnersatz: 'Zahnersatz',
    kontrolle: 'Kontrolluntersuchung',
    notfall: 'Akute Zahnschmerzen / Notfall',
    beratung: 'Erstberatung & Zweitmeinung'
  };

  function $(selector, ctx) { return (ctx || document).querySelector(selector); }
  function $all(selector, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(selector)); }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { return; }
  }
  function storageRemove(key) {
    try { window.localStorage.removeItem(key); } catch (e) { return; }
  }

  function readConsent() {
    var raw = storageGet(CONSENT_KEY);
    if (!raw) { return null; }
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  function comfortAllowed() {
    var c = readConsent();
    return !!(c && c.comfort);
  }

  function initMenu() {
    var toggle = $('.nav-toggle');
    var nav = $('#main-nav');
    if (!toggle || !nav) { return; }
    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    }
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    $all('a', nav).forEach(function (link) {
      link.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) { setOpen(false); }
    });
  }

  function initAccordion() {
    var items = $all('.faq-q');
    items.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        items.forEach(function (other) {
          other.setAttribute('aria-expanded', 'false');
          var p = document.getElementById(other.getAttribute('aria-controls'));
          if (p) { p.hidden = true; }
        });
        if (!open) {
          btn.setAttribute('aria-expanded', 'true');
          var panel = document.getElementById(btn.getAttribute('aria-controls'));
          if (panel) { panel.hidden = false; }
        }
      });
    });
  }

  function initCalculator() {
    var root = $('#calculator');
    if (!root) { return; }
    var select = $('#calc-treatment', root);
    var qty = $('#calc-qty', root);
    var unitEl = $('#calc-unit', root);
    var addons = $all('input[data-addon]', root);
    var totalEl = $('#calc-total', root);
    var listEl = $('#calc-list', root);
    var noteEl = $('#calc-from', root);
    var cta = $('#calc-cta', root);
    var qtyError = $('#calc-qty-error', root);

    function selected() { return select.options[select.selectedIndex]; }

    function save() {
      if (!comfortAllowed()) { return; }
      storageSet(CALC_KEY, JSON.stringify({
        t: select.value,
        q: qty.value,
        a: addons.filter(function (a) { return a.checked; }).map(function (a) { return a.value; })
      }));
    }

    function render() {
      var opt = selected();
      var price = Number(opt.getAttribute('data-price'));
      var max = Number(opt.getAttribute('data-max')) || 1;
      var unit = opt.getAttribute('data-unit');
      var from = opt.getAttribute('data-from') === '1';
      var group = opt.getAttribute('data-group');

      qty.max = String(max);
      var n = parseInt(qty.value, 10);
      var valid = !isNaN(n) && n >= 1 && n <= max;
      qtyError.textContent = valid ? '' : 'Bitte geben Sie eine Anzahl zwischen 1 und ' + max + ' ein.';
      qty.setAttribute('aria-invalid', valid ? 'false' : 'true');
      if (!valid) { n = Math.min(Math.max(isNaN(n) ? 1 : n, 1), max); }
      unitEl.textContent = unit;

      var sum = price * n;
      var rows = [n + ' × ' + opt.getAttribute('data-name') + '|' + (from ? 'ab ' : '') + euro.format(sum)];
      addons.forEach(function (a) {
        if (a.checked) {
          var p = Number(a.getAttribute('data-price'));
          sum += p;
          rows.push(a.getAttribute('data-name') + '|' + euro.format(p));
        }
      });

      listEl.innerHTML = '';
      rows.forEach(function (row) {
        var parts = row.split('|');
        var li = document.createElement('li');
        var a = document.createElement('span');
        var b = document.createElement('strong');
        a.textContent = parts[0];
        b.textContent = parts[1];
        li.appendChild(a);
        li.appendChild(b);
        listEl.appendChild(li);
      });

      totalEl.textContent = (from ? 'ab ' : '') + euro.format(sum);
      noteEl.hidden = !from;
      cta.href = 'termin.html?leistung=' + encodeURIComponent(group) + '&kosten=' + sum + (from ? '&ab=1' : '');
      save();
    }

    if (comfortAllowed()) {
      var raw = storageGet(CALC_KEY);
      if (raw) {
        try {
          var state = JSON.parse(raw);
          if (state.t && $('option[value="' + state.t + '"]', select)) { select.value = state.t; }
          if (state.q) { qty.value = state.q; }
          addons.forEach(function (a) { a.checked = (state.a || []).indexOf(a.value) !== -1; });
        } catch (e) { storageRemove(CALC_KEY); }
      }
    }

    select.addEventListener('change', function () { qty.value = 1; render(); });
    qty.addEventListener('input', render);
    addons.forEach(function (a) { a.addEventListener('change', render); });
    render();
  }

  function initHours() {
    var rows = $all('.hours tr[data-day]');
    if (!rows.length) { return; }
    var today = new Date().getDay();
    rows.forEach(function (row) {
      var days = row.getAttribute('data-day').split(',');
      if (days.indexOf(String(today)) !== -1) { row.classList.add('is-today'); }
    });
  }

  function initBookingForm() {
    var form = $('#booking-form');
    if (!form) { return; }

    var params = new URLSearchParams(window.location.search);
    var service = params.get('leistung');
    var select = $('#leistung', form);
    var note = $('#prefill-note');

    if (service && SERVICE_LABELS[service] && select) {
      select.value = service;
      if (note) {
        var text = 'Gewählte Leistung: ' + SERVICE_LABELS[service] + '.';
        var cost = parseInt(params.get('kosten'), 10);
        if (!isNaN(cost) && cost > 0 && cost < 100000) {
          text += ' Ihre Kostenschätzung aus dem Rechner: ' + (params.get('ab') === '1' ? 'ab ' : '') + euro.format(cost) + ' (unverbindlich).';
        }
        note.textContent = text;
        note.classList.add('is-visible');
      }
    }

    var dateInput = $('#datum', form);
    if (dateInput) {
      var t = new Date();
      t.setDate(t.getDate() + 1);
      dateInput.min = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    }

    var rules = {
      vorname: function (v) { return v.trim().length >= 2 ? '' : 'Bitte geben Sie Ihren Vornamen ein.'; },
      nachname: function (v) { return v.trim().length >= 2 ? '' : 'Bitte geben Sie Ihren Nachnamen ein.'; },
      email: function (v) {
        if (!v.trim()) { return 'Bitte geben Sie Ihre E-Mail-Adresse ein.'; }
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
      },
      telefon: function (v) {
        if (!v.trim()) { return 'Bitte geben Sie Ihre Telefonnummer ein.'; }
        var digits = v.replace(/\D/g, '');
        return /^\+?[0-9\s\/().-]+$/.test(v.trim()) && digits.length >= 6 && digits.length <= 15 ? '' : 'Bitte geben Sie eine gültige Telefonnummer ein.';
      },
      leistung: function (v) { return v ? '' : 'Bitte wählen Sie eine Leistung aus.'; },
      datum: function (v) {
        if (!v) { return 'Bitte wählen Sie einen Wunschtermin.'; }
        var d = new Date(v + 'T12:00:00');
        if (isNaN(d.getTime())) { return 'Bitte geben Sie ein gültiges Datum ein.'; }
        var min = new Date();
        min.setHours(0, 0, 0, 0);
        min.setDate(min.getDate() + 1);
        if (d < min) { return 'Der Wunschtermin muss in der Zukunft liegen.'; }
        if (d.getDay() === 0 || d.getDay() === 6) { return 'Am Wochenende ist die Praxis geschlossen. Bitte wählen Sie einen Werktag.'; }
        return '';
      },
      zeit: function (v) { return v ? '' : 'Bitte wählen Sie ein Zeitfenster.'; },
      datenschutz: function (v, el) { return el.checked ? '' : 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'; }
    };

    function showError(el, message) {
      var field = el.closest('.field');
      if (!field) { return; }
      var err = $('.field-error', field);
      field.classList.toggle('has-error', !!message);
      el.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (err) { err.textContent = message; }
    }

    function check(el) {
      var rule = rules[el.name];
      if (!rule) { return ''; }
      var msg = rule(el.value, el);
      showError(el, msg);
      return msg;
    }

    var fields = $all('input[name], select[name], textarea[name]', form).filter(function (el) { return rules[el.name]; });
    fields.forEach(function (el) {
      el.addEventListener('blur', function () { check(el); });
      el.addEventListener('input', function () { if (el.closest('.field').classList.contains('has-error')) { check(el); } });
      el.addEventListener('change', function () { check(el); });
    });

    var status = $('#form-status');
    var modal = $('#confirm-modal');

    function closeModal() {
      if (modal.open && modal.close) { modal.close(); } else { modal.removeAttribute('open'); }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstInvalid = null;
      fields.forEach(function (el) {
        if (check(el) && !firstInvalid) { firstInvalid = el; }
      });
      if (firstInvalid) {
        status.textContent = 'Bitte prüfen Sie die markierten Felder.';
        status.classList.add('is-visible');
        firstInvalid.focus();
        return;
      }
      status.classList.remove('is-visible');

      var d = new Date($('#datum').value + 'T12:00:00');
      var zeit = $('#zeit');
      $('#m-name').textContent = $('#vorname').value.trim() + ' ' + $('#nachname').value.trim();
      $('#m-leistung').textContent = select.options[select.selectedIndex].text;
      $('#m-datum').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
      $('#m-zeit').textContent = zeit.options[zeit.selectedIndex].text;
      $('#m-kontakt').textContent = $('#email').value.trim();
      $('#m-vorname').textContent = $('#vorname').value.trim();

      if (typeof modal.showModal === 'function') { modal.showModal(); } else { modal.setAttribute('open', ''); }
    });

    $all('[data-close-modal]', modal).forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal();
        form.reset();
        fields.forEach(function (el) { showError(el, ''); });
        if (note) { note.classList.remove('is-visible'); }
      });
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) { closeModal(); }
    });
  }

  function initCookieBanner() {
    var banner = null;

    function save(comfort) {
      storageSet(CONSENT_KEY, JSON.stringify({ necessary: true, comfort: comfort, date: new Date().toISOString() }));
      if (!comfort) { storageRemove(CALC_KEY); }
      close();
    }

    function close() {
      if (banner && banner.parentNode) { banner.parentNode.removeChild(banner); }
      banner = null;
    }

    function build() {
      if (banner) { return; }
      var current = readConsent();
      banner = document.createElement('div');
      banner.className = 'cookie-banner';
      banner.setAttribute('role', 'dialog');
      banner.setAttribute('aria-labelledby', 'cookie-title');
      banner.setAttribute('aria-describedby', 'cookie-text');
      banner.innerHTML =
        '<h2 id="cookie-title">Ihre Privatsphäre ist uns wichtig</h2>' +
        '<p id="cookie-text">Wir verwenden ausschließlich technisch notwendige Speicherfunktionen. Optional können Sie Komfortfunktionen erlauben, die Ihre Eingaben im Kostenrechner auf diesem Gerät merken. Es findet kein Tracking und keine Weitergabe an Dritte statt. Details finden Sie in unserer <a href="datenschutz.html#datenschutzerklaerung">Datenschutzerklärung</a>.</p>' +
        '<div class="cookie-options" id="cookie-options">' +
        '<div class="check"><input type="checkbox" id="cc-necessary" checked disabled><label for="cc-necessary">Notwendig<small>Speichert Ihre Cookie-Entscheidung. Immer aktiv (Art. 6 Abs. 1 lit. f DSGVO, § 25 Abs. 2 TDDDG).</small></label></div>' +
        '<div class="check"><input type="checkbox" id="cc-comfort"' + (current && current.comfort ? ' checked' : '') + '><label for="cc-comfort">Komfort<small>Merkt die Auswahl im Kostenrechner auf diesem Gerät (Art. 6 Abs. 1 lit. a DSGVO).</small></label></div>' +
        '</div>' +
        '<div class="cookie-actions">' +
        '<button type="button" class="btn btn-sm" data-cc="all">Alle akzeptieren</button>' +
        '<button type="button" class="btn btn-sm btn-outline" data-cc="necessary">Nur notwendige</button>' +
        '<button type="button" class="btn btn-sm btn-outline" data-cc="save" hidden>Auswahl speichern</button>' +
        '<button type="button" class="btn-text" data-cc="toggle" aria-expanded="false" aria-controls="cookie-options">Einstellungen</button>' +
        '</div>';
      document.body.appendChild(banner);

      var options = $('#cookie-options', banner);
      var toggleBtn = $('[data-cc="toggle"]', banner);
      var primary = $('[data-cc="all"]', banner);
      var saveBtn = $('[data-cc="save"]', banner);

      primary.addEventListener('click', function () { save(true); });
      $('[data-cc="necessary"]', banner).addEventListener('click', function () { save(false); });
      toggleBtn.addEventListener('click', function () {
        var open = options.classList.toggle('is-open');
        toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        saveBtn.hidden = !open;
      });
      saveBtn.addEventListener('click', function () { save($('#cc-comfort', banner).checked); });
      banner.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && readConsent()) { close(); }
      });
      primary.focus({ preventScroll: true });
    }

    $all('[data-cookie-settings]').forEach(function (btn) {
      btn.addEventListener('click', function () { build(); });
    });

    if (!readConsent()) { build(); }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMenu();
    initAccordion();
    initCalculator();
    initHours();
    initBookingForm();
    initCookieBanner();
  });
})();
