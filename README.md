# Time = Money

A Chrome extension that rewrites every price you see into the time it actually costs you to earn it.

$449 stops being a number and becomes **2.2 workdays**. The point is that the second framing changes what you buy.

## What it does

- Detects prices anywhere on a page (`$1,299.00`, `EUR 899`, `899 kr`, `£12.99`) and annotates them with the worked time they represent.
- Computes time against your **real take-home** wage: gross wage minus an optional tax rate, expressed in minutes, hours, or whole workdays.
- Two display modes: annotate next to the price, or replace the price entirely.
- Ignores the things that look like prices but are not: percentages, version strings, dates, storage sizes, phone numbers.
- Quiet by default: purchases under a configurable threshold (10 minutes) are left alone so the page stays readable.
- Per-site pause, and settings apply live without a reload.

## Install (unpacked)

1. Chrome → `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select this folder

Then set your hourly wage in the toolbar popup. To see it work immediately, open `test/fixture.html`.

## Try it without installing

`test/fixture.html` loads the real `core.js` and `content.js` against a stubbed `chrome.storage`, so you can open it directly in a browser and watch prices convert. It also renders a price after load to exercise the `MutationObserver` path.

## Tests

```
node --test test/core.test.js
```

Zero dependencies, Node's built-in test runner. The tests cover the parts where a wrong answer is invisible in the UI: thousands-separator conventions in both US and European formats, false-positive rejection, tax and workday math, and the noise threshold.

## How it is put together

| File | Role |
| --- | --- |
| `core.js` | Pure parsing and time math. No DOM, no Chrome APIs, shared by everything and testable in Node. |
| `content.js` | Text-node sweep, price annotation, live settings, dynamic content. |
| `popup.js` / `popup.html` | Settings form and live preview. |
| `content.css` | The badge, including dark mode. |

The split is deliberate: every decision that could be wrong is in `core.js`, where it can be asserted against. `content.js` only orchestrates.

### The interesting problem: not eating itself

Annotating a page *mutates the page*, which is exactly what a `MutationObserver` is watching for. The naive version re-scans its own output and loops forever. Three things stop that:

1. Text nodes the sweep creates are recorded in a `WeakSet`, so they are never candidates for a second sweep.
2. Writes happen inside a `mutating` guard, and the observer's pending records are drained with `takeRecords()` before the callback can see them. The callback runs on a microtask, so the flag alone is not sufficient.
3. Switching to replace mode stores the original price in `data-tm-src` on the badge, so a repaint can restore the page's own text instead of stacking badges on top of each other.

## Deliberate limits

- **No currency conversion.** `899 kr` is divided by a wage denominated in your own currency. Converting would need an FX feed and would make the headline number quietly dependent on a third party; honest-but-wrong beats fast-but-mystery, so this is stated rather than hidden.
- **Needs a currency signal.** A bare `29.99` with no symbol or code is skipped. Requiring the signal is what keeps the extension off version numbers and dates.
- **Does not touch form fields, code blocks, or editable regions.** It is a reading aid, not a page editor.
- **Settings sync, not account.** Stored via `chrome.storage.sync`, so your wage follows you between machines.

## Roadmap

- Optional daily-spending summary ("that cart was 1.4 workdays")
- Per-currency wage with a conversion source the user picks
- Site allowlist rather than only a pause list

MIT licensed.
