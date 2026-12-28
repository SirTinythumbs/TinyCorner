# TinyCorner

A little corner of the web to see things about handhelds.

[Open TinyThumbs](https://sirtinythumbs.github.io/TinyCorner/) on GitHub Pages. The site publishes from the root of `main`.

## Editing handhelds

Use **Add handheld** above the catalog. Select any handheld to edit or remove it. The pencil next to Add opens **Catalog changes**, where you can restore hidden devices or export changes. Your edits take priority over automatic updates, including price and availability.

Edits and source preferences are personal to a browser on one site. To publish handheld changes for all visitors, export changes and replace [data/overrides.json](data/overrides.json) with the exported JSON in GitHub. Check the diff for any unrelated edits before committing to main. The export includes the shared edits present when the page loaded. Review links added personally and source settings are separate.

## Running locally

A local retro handheld catalog and community reader. Run `node server.js` with Node.js 22 or later and open [TinyThumbs](http://127.0.0.1:4317/). There are no dependencies to install. The server listens on the loopback interface only. Use `node server.js --port 4320` to change ports. Stop it with Ctrl+C.

On Windows, double-click `Start TinyThumbs.cmd` to start the local server. Keep the window open while using the site. The browser stores your settings separately for each browser profile and address, including port.

## Using the site

- **Handhelds** includes 100 listings from 10 brands. Type a name or chip, use the filters, switch between grid and list, or compare two or three devices. Press `/` to search. Bookmark devices to keep a shortlist.
- **Dual Screen** lists the seven dual-screen devices in the catalog and links to nine GitHub projects. Consult each project’s documentation for model and firmware compatibility.
- **Community** highlights announcements and features and lists the latest dated feed items. Select an outlet or topic to narrow the feed.
- **Sources** controls both the feed and the review links used for scoring. Add a public HTTPS website, RSS or Atom feed, or YouTube channel. A publisher without a detectable feed can still be used for reviews. Open a device and choose **Add review** to enter a direct URL and optional published score.
- **Disable** a source to hide its stories and links without losing attached reviews. **Remove** also deletes locally attached reviews from that source. **Restore defaults** brings back the original sources and their bundled links while keeping custom sources.
- **Export** downloads the source list and enabled settings as JSON. Importing replaces the list in that browser. Bookmarks, custom reviews and cached responses are stored separately and are excluded from that file.

## Coverage and updates

The bundled data was assembled on December 28, 2026. It covers selected retro handheld product families from Anbernic, AYN, AYANEO, KONKR, MagicX, MANGMI, Miyoo, Powkiddy, Retroid and TrimUI. A listing can cover several configurations. Chipsets, displays and availability can vary across variants. The device page links directly to the seller. Some prices come from third-party retailers.

While the site is open, the browser checks enabled feeds every 15 minutes. The server caches feeds for ten minutes. It reads public RSS and Atom entries and follows feed links in HTML. Video channels use YouTube’s published feeds. The browser keeps up to 90 recent entries per source. Jobs run when the page is open. A blocked or unavailable source falls back to the latest saved data.

The site checks store catalogs in sequence, with 12 seconds between requests. It matches existing product handles to public Shopify listings and checks successful responses again after an hour. It uses the lowest listed available variant price, or the lowest listed price if sold out. Preorders, backorders and regional inventory may differ from the shop’s API. No cart, shipping or checkout checks are made. A device page shows the date of its last store check. Retailers may rate-limit or block updates.

The original catalog is in `data/devices.json`. The **Refresh handhelds and community news** GitHub Action checks the bundled sources and supported stores every three hours, on relevant pushes and on manual runs. It publishes a snapshot as `latest.json` on the `updates` branch, keeping the last successful responses for unavailable sources. Run `node scripts/refresh.js` locally to inspect a snapshot.

Sort by **New arrivals** or filter for **Announced**. Recognized product names in launch headlines appear with a link and unknown specifications. Matching store listings can add an image, price and availability. The detector uses the product families in `lib.js`. It can miss new names and make mistakes. The catalog is not a complete record of every regional seller, variant, clone, or discontinued model.

GitHub Pages reads the shared snapshot. Custom feeds and direct article checks there depend on the publisher allowing cross-origin requests. The local server supports additional sites. Store and feed rate limits may leave older data visible.

## Scores and sources

Each visible review URL with a numeric rating contributes once. Published values are scaled to ten, averaged with equal weight and rounded to one decimal place. Unscored videos, guides and articles remain useful links and do not enter the denominator. One published rating yields a single-source score. No numeric rating means no star score. A review may cover one configuration in a family.

The initial 214 links cover eight sources. Direct URLs are in `data/devices.json` and feed URLs in `lib.js`. Review-like headlines are matched against device names. New ratings are read from article markup where supported. The parser recognizes Retro Dodo and Time Extension review fields and structured review ratings with an explicit scale. **Refresh scores** checks supported web articles for a device. The server caches score requests for an hour. This tool does not transcribe videos, infer scores from sentiment, or use store customer ratings. Some older or ambiguously named articles need a direct link.

Feed snapshots are in `data/news.json`. Product images are locally cached from the shops and manufacturers listed in `data/credits.json`. Image rights remain with the respective owners. The landscape is an original generated illustration. DM Sans and Lucide licenses are included in `assets`.

Run `node --test` for the offline catalog, source validation, scoring, feed parsing, matching and availability tests.
