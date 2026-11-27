'use strict';

/* Drives the demo controls and the cart readout on top of the real content script. */
(function () {
  'use strict';

  const CORE = self.TM_CORE;
  const FIELDS = ['wage', 'currencySymbol', 'taxRate', 'workdayHours', 'mode', 'minMinutes'];

  const readout = document.getElementById('readout');
  let settings = CORE.withDefaults(null);

  function controls() {
    return FIELDS.reduce(function (acc, id) {
      acc[id] = document.getElementById(id);
      return acc;
    }, {});
  }

  function paintControls() {
    const els = controls();
    for (const id of FIELDS) {
      if (els[id]) els[id].value = settings[id];
    }
  }

  // Sums the page's prices. Badges come off first, otherwise the "2.8 workdays"
  // we just wrote gets read back as a price and counted twice.
  function cartTotal() {
    let amount = 0;
    document.querySelectorAll('.price').forEach(function (el) {
      const clean = el.cloneNode(true);
      clean.querySelectorAll('[data-tm-mark]').forEach(function (badge) { badge.remove(); });
      CORE.findPrices(clean.textContent).forEach(function (hit) { amount += hit.amount; });
    });
    return amount;
  }

  function paintReadout() {
    const total = cartTotal();
    const time = CORE.toTime(total, settings);

    if (!time) {
      readout.textContent = 'Set an hourly wage above to convert the shop.';
      return;
    }

    const net = settings.taxRate
      ? settings.wage * (1 - Number(settings.taxRate) / 100)
      : settings.wage;

    readout.innerHTML =
      'Everything on this page costs <strong>' + time.label + '</strong> ' +
      '(' + CORE.currencySymbol(settings) + total.toFixed(2) + ' at ' +
      CORE.currencySymbol(settings) + net.toFixed(2) + '/hr take-home).';
  }

  function bind() {
    const els = controls();
    for (const id of FIELDS) {
      if (!els[id]) continue;
      els[id].addEventListener('change', function () {
        const patch = {};
        patch[id] = els[id].value;
        settings = CORE.withDefaults(Object.assign({}, settings, patch));
        paintReadout();
        self.TM_DEMO.set(patch);
      });
    }

    document.getElementById('reset').addEventListener('click', function () {
      localStorage.removeItem('tm-demo-settings');
      location.reload();
    });
  }

  chrome.storage.sync.get(null, function (stored) {
    settings = CORE.withDefaults(stored);
    paintControls();
    paintReadout();
  });

  bind();
})();
