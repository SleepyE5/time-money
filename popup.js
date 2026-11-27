'use strict';

/* Reads settings into the form, writes them back on change, and previews the math. */
(function () {
  'use strict';

  const CORE = self.TM_CORE;
  const FIELDS = ['wage', 'taxRate', 'workdayHours', 'minMinutes', 'currencySymbol', 'enabled', 'mode'];

  const form = document.getElementById('settings');
  const preview = document.getElementById('preview');
  const pauseSite = document.getElementById('pauseSite');
  const pauseRow = document.getElementById('pauseRow');

  let current = CORE.withDefaults(null);

  function render(settings) {
    current = settings;
    for (const key of FIELDS) {
      const el = form.elements[key];
      if (!el) continue;
      if (el.type === 'checkbox') el.checked = Boolean(settings[key]);
      else el.value = settings[key];
    }
    previewLine();
  }

  function read() {
    const out = {};
    for (const key of FIELDS) {
      const el = form.elements[key];
      if (!el) continue;
      out[key] = el.type === 'checkbox' ? el.checked : el.value;
    }
    return out;
  }

  function previewLine() {
    const sample = CORE.toTime(49.99, current);
    if (!sample) {
      preview.textContent = 'Set an hourly wage to see the conversion.';
      return;
    }
    const sym = CORE.currencySymbol(current);
    preview.innerHTML = 'A ' + sym + '49.99 purchase costs <strong>' + sample.label + '</strong> of your life.';
  }

  function save() {
    const next = CORE.withDefaults(Object.assign({}, current, read()));
    next.pausedHosts = current.pausedHosts;
    chrome.storage.sync.set(next, function () { render(next); });
  }

  form.addEventListener('change', save);
  form.addEventListener('input', function () {
    current = CORE.withDefaults(Object.assign({}, current, read()));
    previewLine();
  });

  function currentHost(cb) {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      let host = '';
      try {
        host = new URL(tabs[0] && tabs[0].url ? tabs[0].url : '').hostname;
      } catch (err) {
        /* No host to act on: extension pages, file:// and the new-tab page. */
      }
      cb(host);
    });
  }

  pauseSite.addEventListener('change', function () {
    currentHost(function (host) {
      if (!host) return;
      const hosts = current.pausedHosts.filter(function (h) { return h !== host; });
      if (pauseSite.checked) hosts.push(host);
      chrome.storage.sync.set({ pausedHosts: hosts }, function () {
        current.pausedHosts = hosts;
      });
    });
  });

  chrome.storage.sync.get(null, function (stored) {
    render(CORE.withDefaults(stored));
    currentHost(function (host) {
      pauseRow.hidden = !host;
      if (host) pauseSite.checked = current.pausedHosts.indexOf(host) !== -1;
    });
  });
})();
