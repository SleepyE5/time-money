/* Rewrites prices on the page into worked time. */
(function () {
  'use strict';

  const CORE = self.TM_CORE;
  const MARK_ATTR = 'data-tm-mark';
  const SRC_ATTR = 'data-tm-src';
  let processed = new WeakSet();

  let settings = CORE.withDefaults(null);
  let observer = null;
  let scheduled = 0;
  let mutating = false;

  function hostPaused() {
    const host = location.hostname;
    return settings.pausedHosts.some(function (paused) {
      return host === paused || host.endsWith('.' + paused);
    });
  }

  function shouldRun() {
    return CORE && settings.enabled && !hostPaused() && Number(settings.wage) > 0;
  }

  function isSkippable(node) {
    const parent = node.parentElement;
    if (!parent) return true;
    if (parent.closest('[' + MARK_ATTR + '], script, style, noscript, textarea, select, option, code, pre')) return true;
    if (parent.isContentEditable) return true;
    const tag = parent.tagName;
    if (tag === 'INPUT' || tag === 'BUTTON') return true;
    return false;
  }

  function makeMark(time, original, replaced) {
    const span = document.createElement('span');
    span.setAttribute(MARK_ATTR, replaced ? 'r' : 'a');
    span.className = 'tm-mark';
    span.textContent = time.label;
    span.title = original + ' = ' + time.hours.toFixed(2) + 'h of your life (' + time.detail + ')';
    if (replaced) span.setAttribute(SRC_ATTR, original);
    return span;
  }

  function annotateNode(node) {
    const text = node.nodeValue;
    const hits = CORE.findPrices(text);
    if (!hits.length) return false;

    const fragment = document.createDocumentFragment();
    const created = [];
    let cursor = 0;
    let touched = false;

    // Anything we insert is recorded so the observer never re-scans our own output.
    const addText = function (value) {
      const tn = document.createTextNode(value);
      if (value) created.push(tn);
      fragment.appendChild(tn);
      return tn;
    };

    for (const hit of hits) {
      const time = CORE.toTime(hit.amount, settings);
      if (!time || CORE.belowThreshold(time, settings)) continue;

      addText(text.slice(cursor, hit.index));

      if (settings.mode === 'replace') {
        fragment.appendChild(makeMark(time, hit.text, true));
      } else {
        addText(hit.text);
        fragment.appendChild(makeMark(time, hit.text, false));
      }

      cursor = hit.index + hit.length;
      touched = true;
    }

    if (!touched) return false;
    addText(text.slice(cursor));

    for (const tn of created) processed.add(tn);
    node.replaceWith(fragment);
    return true;
  }

  function scan(root) {
    if (!shouldRun()) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !/\d/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (processed.has(node) || isSkippable(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodes = [];
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    if (!nodes.length) return;

    // Suppress the observer while we write, so our own edits cannot retrigger a sweep.
    mutating = true;
    try {
      for (const candidate of nodes) {
        processed.add(candidate);
        try {
          annotateNode(candidate);
        } catch (err) {
          /* A page rewrote the node mid-pass; skip this one rather than abort the sweep. */
        }
      }
    } finally {
      // The callback runs on a microtask, so the flag alone is not enough: drop the
      // records our own writes queued before the observer ever gets to see them.
      if (observer) observer.takeRecords();
      mutating = false;
    }
  }

  function clearMarks() {
    document.querySelectorAll('[' + MARK_ATTR + ']').forEach(function (el) {
      const original = el.getAttribute(SRC_ATTR);
      if (original !== null) {
        // Replace mode consumed the price text, so put it back before repainting.
        el.replaceWith(document.createTextNode(original));
      } else {
        el.remove();
      }
    });
    // Nodes we synthesised are already marked as processed, so drop that bookkeeping
    // to force a clean sweep over the original page text.
    processed = new WeakSet();
  }

  function apply() {
    if (!CORE) return;
    if (!shouldRun()) {
      clearMarks();
      return;
    }
    scan(document.body);
  }

  function scheduleApply() {
    clearTimeout(scheduled);
    scheduled = setTimeout(apply, 120);
  }

  /** Full repaint: used when the visible output would change, not just the numbers. */
  function repaint() {
    mutating = true;
    clearMarks();
    if (observer) observer.takeRecords();
    mutating = false;
    apply();
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(function (mutations) {
      if (mutating) {
        observer.takeRecords();
        return;
      }
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1) {
            if (node.hasAttribute && node.hasAttribute(MARK_ATTR)) continue;
            scan(node);
          } else if (node.nodeType === 3) {
            scan(node.parentElement || document.body);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  chrome.storage.sync.get(null, function (stored) {
    settings = CORE.withDefaults(stored);
    apply();
    startObserver();
  });

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'sync') return;
    const next = {};
    for (const key in changes) next[key] = changes[key].newValue;
    settings = CORE.withDefaults(Object.assign({}, settings, next));

    if ('mode' in changes) {
      clearTimeout(scheduled);
      scheduled = setTimeout(repaint, 120);
    } else {
      scheduleApply();
    }
    if (!shouldRun()) clearMarks();
  });
})();
