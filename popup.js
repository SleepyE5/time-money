/* Reads settings into the form, writes them back on change, and previews the math. */
(function () {
  'use strict';

  const CORE = self.TM_CORE;
  const FIELDS = ['wage', 'taxRate', 'workdayHours', 'minMinutes', 'currencySymbol', 'enabled', 'mode'];

  const form = document.getElementById('settings');
  const preview = document.getElementById('preview');
  const pauseSite = document.getElementById('pauseSite');

  let current = CORE.withDefaults(null);

  function render(settings) {
    current = settings;
    for (const key of FIELDS) {
      const el = form.elements[key];
      if (!el) continue;
      if (el.type === 'checkbox') el.checked = Boolean(settings[key]);
      else if (el.type === 'radio') continue;
      else el.value = settings[key];
    }
    const radio = form.elements.mode[settings.mode];
    if (radio) radio.checked = true;
    previewLine();
  }

  function read() {
    const out = {};
    for (const key of FIELDS) {
      const el = form.elements[key];
      if (!el) continue;
      if (el.type === 'checkbox') out[key] = el.checked;
      else if (el.type === 'radio') out[key] = el.value;
      else out[key] = el.value;
    }
    return out;
  }

  function previewLine() {
    const sample = CORE.toTime(49.99, current);
    if (!sample) {
      preview.textContent = 'Set an hourly wage to see the conversion.';
      return;
    }
    preview.innerHTML = 'A $49.99 purchase costs <strong>' + sample.label + '</strong> of your life.';
  }

  function save() {
    const next = CORE.withDefaults(Object.assign({}, current, read()));
    next.pausedHosts = current.pausedHosts;
    chrome.storage.sync.set(next, function () { render(next); });
  }

  form.addEventListener('change', save);
  form.addEventListener('input', function (event) {
    if (event.target.id === 'preview') return;
    current = CORE.withDefaults(Object.assign({}, current, read()));
    previewLine();
  });

  function toggleSite(pause) {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      const url = tabs[0] && tabs[0].url ? tabs[0].url : '';
      let host = '';
      try { host = new URL(url).hostname; } catch (err) { return; }
      if (!host) return;

      const hosts = current.pausedHosts.filter(function (h) { return h !== host; });
      if (pause) hosts.push(host);

      chrome.storage.sync.set({ pausedHosts: hosts }, function () {
        current.pausedHosts = hosts;
      });
    });
  }

  pauseSite.addEventListener('change', function () { toggleSite(pauseSite.checked); });

  chrome.storage.sync.get(null, function (stored) {
    render(CORE.withDefaults(stored));
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      const url = tabs[0] && tabs[0].url ? tabs[0].url : '';
      let host = '';
      try { host = new URL(url).hostname; } catch (err) { return; }
      pauseSite.checked = current.pausedHosts.indexOf(host) !== -1;
      pauseSite.parentElement.hidden = !host;
    });
  });
})();
