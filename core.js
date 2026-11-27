/* Shared parsing + time math. UMD so the same file runs in the page and in Node tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TM_CORE = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const SYMBOLS = '$€£¥₹₽¢';
  const CODES = [
    'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'INR', 'AUD', 'CAD', 'CHF', 'SEK',
    'NOK', 'DKK', 'PLN', 'RUB', 'TRY', 'NZD', 'SGD', 'HKD', 'MXN', 'BRL',
    'ZAR', 'KRW', 'kr', 'Kč', 'zł', 'Ft', 'Lei', 'Rs', 'Min', 'RM'
  ];

  const CUR =
    '(?:[' + SYMBOLS + ']|(?:' + CODES.join('|') + '))';
  const NUM =
    '(?:\\d{1,3}(?:[.,\\s]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';

  const PRICE_RE = new RegExp(
    '(?:' + CUR + '\\s?' + NUM + '|' + NUM + '\\s?' + CUR + ')',
    'g'
  );

  const NUM_IN_MATCH = new RegExp('(' + NUM + ')');

  /** Parses a numeric string in either thousands-separator convention. */
  function parseAmount(raw) {
    const t = String(raw).replace(/[\s\u00A0\u202F]/g, '');
    if (!t) return NaN;

    const hasComma = t.indexOf(',') !== -1;
    const hasDot = t.indexOf('.') !== -1;
    let decimal = null;

    if (hasComma && hasDot) {
      decimal = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
    } else if (hasComma) {
      decimal = /^\d{1,3}(,\d{3})+$/.test(t) ? null : ',';
    } else if (hasDot) {
      decimal = /^\d{1,3}(\.\d{3})+$/.test(t) ? null : '.';
    }

    if (decimal === null) return parseFloat(t.replace(/,/g, ''));

    const cut = t.indexOf(decimal);
    const intPart = t.slice(0, cut).replace(/[.,]/g, '');
    const fracPart = t.slice(cut + 1).replace(/[.,]/g, '');
    return parseFloat(intPart + '.' + fracPart);
  }

  function currencyOf(match) {
    const stripped = match.replace(NUM_IN_MATCH, '').trim();
    return stripped || null;
  }

  /** True when the hit is likely a price rather than a date, size or percentage. */
  function looksLikePrice(text, index, match, amount) {
    if (!(amount > 0) || amount > 1e12) return false;

    const before = index > 0 ? text[index - 1] : '';
    const afterIndex = index + match.length;
    const after = text[afterIndex] || '';

    if (/[0-9A-Za-z]/.test(before)) return false;
    if (after === '%') return false;
    if (/[kKmMbB]$/.test(match)) return false;
    if (/\d/.test(after)) return false;
    return true;
  }

  /** Every price hit in a text string, with its amount. */
  function findPrices(text) {
    const hits = [];
    if (!text || !/[0-9]/.test(text)) return hits;

    PRICE_RE.lastIndex = 0;
    let match;
    while ((match = PRICE_RE.exec(text)) !== null) {
      const numeric = NUM_IN_MATCH.exec(match[0]);
      const amount = numeric ? parseAmount(numeric[1]) : NaN;
      if (Number.isFinite(amount) && looksLikePrice(text, match.index, match[0], amount)) {
        hits.push({ index: match.index, length: match[0].length, text: match[0], amount: amount });
      }
    }
    return hits;
  }

  /**
   * Converts money to worked time.
   * @returns {{hours:number, minutes:number, days:number, label:string, detail:string}}
   */
  function toTime(amount, settings) {
    const wage = Number(settings.wage) > 0 ? Number(settings.wage) : 0;
    if (!wage) return null;

    const netWage = settings.taxRate ? wage * (1 - Number(settings.taxRate) / 100) : wage;
    if (!(netWage > 0)) return null;

    const hours = amount / netWage;
    const workday = Number(settings.workdayHours) > 0 ? Number(settings.workdayHours) : 8;
    const minutes = Math.round(hours * 60);

    let label;
    if (minutes < 60) {
      label = minutes + ' min';
    } else if (hours < workday) {
      label = Math.floor(hours) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm';
    } else {
      const days = hours / workday;
      label = (days < 10 ? days.toFixed(1) : Math.round(days)) + ' workdays';
    }

    return { hours: hours, minutes: minutes, days: hours / workday, label: label, detail: currencySymbol(settings) + wage + '/h' };
  }

  function currencySymbol(settings) {
    return settings.currencySymbol && settings.currencySymbol.length <= 3 ? settings.currencySymbol : '$';
  }

  function belowThreshold(time, settings) {
    const min = Number(settings.minMinutes);
    if (!Number.isFinite(min) || min <= 0) return false;
    return time.minutes < min;
  }

  const DEFAULTS = {
    enabled: true,
    wage: 20,
    taxRate: 0,
    workdayHours: 8,
    currencySymbol: '$',
    mode: 'annotate',
    minMinutes: 10,
    pausedHosts: []
  };

  function withDefaults(stored) {
    const out = {};
    for (const key in DEFAULTS) {
      out[key] = stored && Object.prototype.hasOwnProperty.call(stored, key) ? stored[key] : DEFAULTS[key];
    }
    if (!Array.isArray(out.pausedHosts)) out.pausedHosts = [];
    if (out.mode !== 'annotate' && out.mode !== 'replace') out.mode = 'annotate';
    return out;
  }

  return {
    parseAmount: parseAmount,
    findPrices: findPrices,
    toTime: toTime,
    belowThreshold: belowThreshold,
    currencyOf: currencyOf,
    currencySymbol: currencySymbol,
    DEFAULTS: DEFAULTS,
    withDefaults: withDefaults
  };
});
