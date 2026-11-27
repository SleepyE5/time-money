'use strict';

/*
 * Stands in for the Chrome extension APIs so the real content.js can run as an
 * ordinary page script on GitHub Pages. Values persist to localStorage, and
 * every write notifies listeners the way chrome.storage.onChanged would.
 */

(function () {
  'use strict';

  const KEY = 'tm-demo-settings';
  const listeners = [];

  function read() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (err) {
      return {};
    }
  }

  self.chrome = {
    storage: {
      sync: {
        get(_keys, cb) { cb(read()); },
        set(patch, cb) {
          const next = Object.assign(read(), patch);
          localStorage.setItem(KEY, JSON.stringify(next));
          const changes = {};
          for (const k in patch) changes[k] = { newValue: patch[k] };
          listeners.slice().forEach(function (fn) { fn(changes, 'sync'); });
          if (cb) cb();
        }
      },
      onChanged: {
        addListener(fn) { listeners.push(fn); },
        removeListener(fn) {
          const i = listeners.indexOf(fn);
          if (i !== -1) listeners.splice(i, 1);
        }
      }
    }
  };

  // Same surface the popup uses, so the demo UI and the extension stay honest.
  self.TM_DEMO = {
    set(patch) { return new Promise(function (resolve) { chrome.storage.sync.set(patch, resolve); }); }
  };
})();
