# Time = Money

A Chrome extension that converts prices into the time it takes you to earn them.

$449 becomes 2.2 workdays. That framing changes what you buy more than the number does.

## Install

Chrome doesn't let you install an unpacked extension from a link, so:

1. Download or clone this repo
2. Go to `chrome://extensions`
3. Turn on Developer mode (top right)
4. Click Load unpacked and pick the folder
5. Set your hourly wage in the toolbar popup

There's also a [live demo](https://sleepye5.github.io/time-money/) that runs the actual
content script in the page, no install. It's slower than the extension because it can't
use the real extension APIs, but the parsing and conversion are the same code.

## How it works

`core.js` does the parsing and the arithmetic. It finds prices in text, works out what
they cost in hours after tax, and formats the answer. It has no DOM and no Chrome calls
in it at all, which is why `test/core.test.js` can cover it.

`content.js` walks the text nodes of a page, hands each one to `core.js`, and puts a
badge next to whatever came back. It watches for new nodes so it keeps working on pages
that render after load.

`popup.js` is the settings form. Everything is stored in `chrome.storage.sync`, so it
follows you between machines, and open tabs pick up changes without a reload.

## The annoying part

Annotating a page changes the page, which is exactly what a MutationObserver is watching
for. My first version scanned its own output and spun forever, and the tab went dead
before I could see what had happened. Three things fixed it:

- Text nodes the sweep creates go into a WeakSet, so they're never candidates again.
- The observer's records are drained with `takeRecords()` after each write. The callback
  runs on a microtask, so a boolean flag alone doesn't hold.
- In replace mode the original price is kept on the badge in `data-tm-src`, so switching
  modes restores the page's text instead of stacking badges on top of each other.

## Tests

```
node --test test/core.test.js test/extension.test.js test/demo-sync.test.js
```

Zero dependencies, Node's own test runner. `test/fixture.html` is the same code against a
fake `chrome.storage` if you want to watch it work in a browser.

Note that `node --test test/` doesn't work on Windows, the directory argument gets treated
as a module. Name the files.

## What it doesn't do

No currency conversion. `899 kr` gets divided by a wage in dollars and you get an answer
that's wrong by whatever the exchange rate is. I left it out rather than pull in an FX
feed, because a headline number that quietly depends on a third party is worse than one
that admits what it is. The tooltip shows the original price so you can see what went in.

It needs a currency symbol or code. A bare `29.99` is skipped, which is what keeps it off
version numbers, dates and percentages. That means some shop layouts where the symbol sits
in a separate element get missed.

It won't touch inputs, `code` blocks, or anything contenteditable.

## Demo page

The demo lives in `docs/` and GitHub Pages serves that folder as the site root, so it
can't reach `../core.js`. `node scripts/make-demo.js` copies the shared files in, and
`test/demo-sync.test.js` fails if the copies drift. Run the copy script after editing
`core.js` or `content.js`.

## Icons

`node scripts/make-icons.js` renders them. It writes PNG bytes by hand with zlib instead
of pulling in an image library. The 16px version is drawn differently from the 128px one,
not scaled down, because the tick marks and the angled hands turn to mud at that size.

## Ideas

- A day's spending summary
- Per-currency wages with a conversion source you choose
- An allowlist mode instead of only pausing sites

MIT, see LICENSE.
