# TinyCorner

A little corner of the web to see things about handhelds.

[Open Tinythumbs](https://tinythumbs.blog/) on GitHub Pages. The site publishes from the root of `main`.

## Publishing from the website

Visitors can browse, filter, compare and bookmark. Only the repository owner's GitHub account can enter the site editor. GitHub enforces repository write permissions on each API request. People separately granted GitHub write access can still modify the repository outside this site.

1. Open [Tinythumbs admin](https://admin.tinythumbs.blog/) and choose **Sign in with GitHub**. Only SirTinythumbs can open the editor. The public site has no login.
2. Use **Add handheld**, open a device to edit or remove it, or open **Sources** to manage publishers. The pencil above the catalog opens the restore and export controls.
3. Open **Info**, select **About**, **Asset Sources** or **AI Disclaimer**, then choose **Edit** for that section and **Publish changes**. About remains downloadable plain text. The other two sections support `## Heading` on a separate line and `[label](https://example.com)` links. Asset Sources automatically includes repository and product image lists. Keep required license credits when editing.
4. Use **Sign out** when finished. A tab can resume its editor session for up to four hours.

The Supabase Edge Function in [supabase/functions/tinycorner](supabase/functions/tinycorner/index.js) handles the GitHub OAuth code exchange and checks the numeric owner and repository IDs. The browser verifies OAuth state and uses PKCE. Only a temporary editor session ID is saved in session storage. GitHub credentials remain on the server in Supabase Vault via [the service-only RPC](supabase/oauth.sql).

[TinyCornerAdmin](https://github.com/SirTinythumbs/TinyCornerAdmin) hosts the static sign-in page. It loads this repository's shared app, assets and public data. The only GitHub OAuth callback is `https://admin.tinythumbs.blog/`. Keep the GitHub App installed only on **SirTinythumbs/TinyCorner**. The Edge Function checks the admin origin, OAuth identity and editor session in place of Supabase JWT verification. Local previews are read-only.

Each successful save commits [data/overrides.json](data/overrides.json) to main and triggers Pages and the refresh job. The site checks the GitHub account ID, repository ID and access before opening the editor. Saves include the current file SHA to prevent stale edits. Reload and sign in again if GitHub reports a conflict. Allow time for the public deployment and cache refresh. Previous browser-only edits are never automatically uploaded.

## Shopping

Open a handheld to compare store offers. **Sources → Shopping** controls the stores included in catalog prices, availability filters and comparisons. Switches are saved in this browser. The first offer prioritizes in-stock models, then lower prices within each availability group. Prices are starting prices before shipping and taxes. Configurations can vary.

In the owner editor, **Sources → Shopping → Add store** accepts an HTTPS storefront homepage. Use the trash button to remove a store for everyone. The shared list supports up to 32 stores, including the defaults. Removing a manufacturer from shopping leaves its device announcements enabled.

The three-hour inventory job also runs after an admin save on main. New retailers need a public Shopify-style USD catalog (`/cart.js` for currency and `/products.json` for variants). Checks scan up to four pages of 250 products per store. Partial checks are labeled. Exact product links take precedence for identification. Cross-store matches require a recognizable brand and model, so some listings may be missed. On failure the last known prices stay dated and are excluded from current catalog prices.

For rollout, deploy the updated TinyCorner Edge Function with the existing owner authentication settings and refresh the shared script and stylesheet versions in TinyCornerAdmin. No new tables or secrets are needed.

### Accessories

Open **Accessories** from the desktop, Start menu or mobile tabs at `#accessories`. The catalog supports grid and list views, bookmarks, comparison, and filters for type, compatibility and connection. A product opens the shared Shopping panel with reviews below its details. Variants, related accessories and eBay appear when available. Price history starts with the first successful store check.

The catalog lives in `data/accessories.json`. Give each product a stable `accessory-` ID and its exact manufacturer listing. Use `related` for verified add-ons sold by the same manufacturer. An accessory never changes the price of a handheld it fits. Dated store observations expire from catalog prices after seven days and are excluded from automatic price history. Listed colors link to the store until an inventory import supplies SKU prices and photos.

Product photos come directly from the manufacturer's storefront. The included 640-pixel copies in `assets/devices` retain the full source image. To add products, supply their product URLs and run `node scripts/accessory-photos.js` to import missing photos without the handheld thumbnail editor. The original store pages appear in **Info > Asset Sources**. The inventory refresh imports the full gallery and variant selections from supported stores. Deploy the updated market function with the existing eBay settings to enable accessory lookups on the public site.

### Community Reader and TinyMediaPlayer

Community articles open in Reader. External links in Reader open in a browser tab. TinyMediaPlayer uses the standard YouTube embed so YouTube can recognize a signed-in browser when third-party cookie settings permit. Choosing another video replaces the one playing. Refreshing restores Reader’s tabs and the current video at its last playback position, with autoplay off. TinyMediaPlayer saves each video’s position in browser local storage using its YouTube ID. Switching videos, closing the window, or reopening the site keeps that position. Finished videos start over. If the YouTube IFrame API is blocked, the video can still play but the position cannot be updated.

The local server handles `/api/reader`. For GitHub Pages, deploy [reader](supabase/functions/reader/index.js) with its relative import of `lib.js` as a public read-only Supabase Edge Function with gateway JWT verification off. It verifies the app’s publishable key against SUPABASE_PUBLISHABLE_KEYS and checks each article against the configured publishers and published feed URLs. Blocked pages fall back to the feed summary when available and an original link. The admin host also needs the updated scripts, styles, and the YouTube frame and script permissions from `index.html` for playback and resume.

### TinyCade

**TinyCade** opens from the desktop, Start menu or mobile tabs at `#fun`. It has no catalog filters. The widget grid supports separate column and row spans and combines the existing TinyVerse Fortune Gacha with 17 game tiles, including 10 SNES cartridges. The capsule machine illustration is by [Takashi Mifune / Irasutoya](https://www.irasutoya.com/2013/12/blog-post_7030.html) ([usage terms](https://www.irasutoya.com/p/terms.html)). The animation uses [Irasutoya's 500-yen coin](https://www.irasutoya.com/2013/04/blog-post_19.html) and five capsules sampled directly from the machine illustration. Each game tile and launch panel uses local artwork. The original URLs for the logos, thumbnails and SNES box art are recorded in `assets/game-icon-sources.json`.

Bust-A-Move Web Edition opens a leaderboard window at `#bamweb`. Launch game opens the [Web_Decomps player](https://sirtinythumbs.github.io/Web_Decomps/games/bust-a-move/) in SuperTinyBoy. The embedded game asks TinyCade to read or submit scores over a private message channel. Only the active game frame on the designated origin can make a request. Both windows use the same browser ID and existing score service. Personal ranks are separate across browsers, sites, and the standalone player. The SNES cartridge remains independent.

The latest fortune and personal draw count stay in this browser. The Everyone counter uses `supabase/tinycade-gacha.sql` on the site's Supabase project. Each draw submits a fresh random ID. The database adds one atomically and remembers only the last 128 IDs for retry detection. The browser reads the shared total while the machine is visible every six seconds. This anonymous counter is independent of TinyVerse and is intended for fun. It cannot distinguish a person from an automated client. Local previews and the public site share the same counter.

Games open in **TinyGamePlayer**, with the same move, resize, minimize and maximize controls as TinyMediaPlayer. Ecco uses the official web player inside SuperTinyBoy. Its toolbar supports Restart, Scanlines and Fullscreen. It shares the SNES scanline preference. The official player handles audio and inputs, so Ecco has no local volume slider, controller settings or save states. **Open original** remains available if a browser or publisher blocks the frame. Refresh restores the selected game's launch panel without starting playback. Closing the window or switching games removes the previous frame.

**4 × 3** by Hank Green and **SMUSH** by John Green run inside TinyGamePlayer from their official pages on `www.hankgreen.com`. Each game manages its own puzzle state and statistics. **Open original** remains available for sharing, account features or browsers that restrict embedded storage.

**Cut the Rope: Time Travel** by ZeptoLab uses [Gameflare](https://www.gameflare.com/online-game/cut-the-rope-time-travel/). **Open original** links to the Addicting Games puzzle page.

**Cut the Rope** by ZeptoLab uses the [Gameflare embed](https://www.gameflare.com/online-game/cut-the-rope/) because the Addicting Games embed blocks playback here. **Open original** links to the Addicting Games puzzle page.

**Bloons Tower Defense 4** by Ninja Kiwi uses the player supplied by Addicting Games at `https://www.addictinggames.com/embed/html5-games/20543`. The full strategy page is the **Open original** destination and blocks framing.

**SNES games** run in a sandboxed SuperTinyBoy frame using EmulatorJS 4.2.3 and Snes9x. The SuperTinyBoy footer stays fixed while the taskbar shows the game title. The Scanlines button sits beside the volume slider. The player uses the desktop theme and PIXX icons alongside the supplied Pixelarticons pack (see [license](assets/pixelarticons-license.txt)). The browser fetches the emulator from the EmulatorJS CDN only when starting a cartridge. The main page keeps its own script policy. The emulator frame has no access to site storage.

The parent page saves volume, mute, scanlines, keyboard and gamepad mappings, player assignments by browser gamepad index, and virtual gamepad preferences in `tt.superTinyBoy.v1` in local storage. If storage is blocked, changes last until the page reloads. Control Settings → Reset restores the default bindings.

Quick Save (floppy disk) and Quick Load (folder) use the same slots as the emulator context menu and controller shortcuts. Each button has an independent single-digit picker for slots 1 through 4. The radio menus show the local save date and time, Date unknown for older saves, or Empty. The [ key saves and the ] key loads. Settings > Save States > Save State Slot controls the save destination only. The Info button opens the EmulatorJS version and license viewer. The browser remembers both selections. Each cartridge has its own quick saves in IndexedDB, separate from the checkpoint used when reopening the game.

Closing a running SuperTinyBoy game, reloading it from the title bar or switching games pauses play and offers Save, Don't save or Cancel. Save commits a single checkpoint in this browser's IndexedDB for the cartridge and emulator version. Reopening restores that checkpoint automatically. Don't save leaves any earlier checkpoint intact. Cancel returns to the game. Close the in-site player before closing or refreshing the browser tab to see the prompt.

TinyCade and the preview server share the cartridge list in `assets/snes-games.js`. The supplied US cartridges include the Competition Cartridge edition of Donkey Kong Country and both TMNT games from The Cowabunga Collection. Publishing the site makes these `.sfc` files publicly downloadable. Confirm redistribution rights before deploying. If the hosted cartridge is unavailable, visitors can choose a local .sfc or .smc file. Local files stay in the browser. The launcher strips an optional 512-byte copier header and never restores ROM data from a saved desktop session. Click inside the game and press Enter for Start. Use Control Settings to view or change the button assignments.

Game metadata and widget spans live in `assets/fun-zone.js`. Add a verified publisher-supported HTTPS player to a game's `embed` field and allow its exact frame origin in both `index.html` and `server.js` when integrating future games. Keep the shared script and stylesheet versions and frame permissions in sync on the separate admin host.

### Marketplace tabs

**Stores** shows only enabled retailers with a product listing for the selected handheld. Empty groups and generic retailer searches are hidden. Sold-out listings remain visible. The eBay tab appears only when the lookup returns matching listings.

**Price history** tracks each retailer's starting USD price and stock status. The low and high include only in-stock offers in the selected period. The chart omits disabled stores and shows gaps longer than six hours. Search links, sold listings and eBay results never enter the history. No external valuation API or credentials are needed.

Each inventory run restores the previous `history/` directory from the updates branch and appends time, cents and stock for each fresh offer. Failed checks and repeated timestamps add no data. Each device has a separate JSON archive loaded when the tab opens. [The initial history](data/price-seed.json) contains 2,112 timestamped primary-store observations for 88 catalog devices from the first 24 TinyCorner inventory snapshots. The local preview records additional checks in the browser only.

**eBay** shows up to five matching USD console listings in US Best Match order. No marketplace credentials or provider responses belong in the public updates branch.

For live eBay results, apply [market-cache.sql](supabase/market-cache.sql) and deploy [market](supabase/functions/market/index.js) as a public read-only Edge Function with gateway JWT verification off. Include its relative dependencies. It accepts only catalog lookups, restricts browser origins, and uses service-only cache access. The first lookup after three hours refreshes that model. The local server also supports these environment variables for testing.

* After [eBay production approval](https://developer.ebay.com/api-docs/buy/buy-requirements.html), set server secrets `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET`.
* For local eBay sandbox testing, run the server with `EBAY_ENV=sandbox`, `EBAY_SANDBOX_CLIENT_ID` (App ID) and `EBAY_SANDBOX_CLIENT_SECRET` (Cert ID) in its environment. The hosted function only uses production credentials. Sandbox results are test data and may be empty. The Sold listings button opens a separate eBay search for completed sales.

## Dual-screen apps and games

The existing GitHub Actions job runs the Node.js importer every three hours and publishes `gaft.json` and `app-media.json` on the updates branch. It needs no AI service or extra API key. The directory combines [featured projects](data/apps.json) with four sources.

- [Games & Apps for Thor](https://andreyvelsk.github.io/GAFT/) supplies dated projects, tags and previews. [Local notes](data/app-notes.json) provide descriptions by slug.
- [Dual-Screen Games](https://github.com/codm2000/Dual-Screen-Games) supplies companion apps and game projects. A collection gets one card with a searchable list of supported games.
- [AYN Thor Config](https://github.com/dreulavelle/ayn-thor-config) supplies emulator, launcher and utility recommendations. Some are general Android tools that work on the Thor.
- [Thor Recomps](https://github.com/aynthor-recomps/aynthor-dualscreen-recomps) supplies games, platforms, second-screen features and the maintainers’ readiness assessments.

Run `node scripts/dual-screen.js` to update [the local index](data/gaft.json). The importer reads public metadata and project links. It never installs the listed apps or executes code from the directories. Each source retains its previous snapshot if a request fails, a section disappears or the parsed count falls by more than 20%. The importer rechecks GitHub destinations daily and uses a directory guide or alternate project page for missing repositories.

The directory normalizes GitHub repository paths, including release links, redirects, fragments and case differences. It also matches external links and known alternate names. A project can appear under several filters but has a single card in the combined results. Featured copy takes precedence. Separate forks retain their own entries. GAFT dates refer to directory listings. Other sources have no publication dates, so the importer records new discoveries from the second successful pull onward.

To rebuild artwork, install the optional thumbnail dependency with `npm install --no-save --no-package-lock --ignore-scripts sharp@0.35.6`, then run `node scripts/app-media.js`. It makes WebP thumbnails from GAFT previews and public project artwork, records source URLs, and keeps cached images on failure. Featured projects also refresh their short GitHub release tags. Missing artwork uses pixel illustrations or initialed icons. Running the site and tests needs only Node.js.

## Chipset comparisons

The graph links to individual Geekbench 6 CPU and Vulkan compute runs. Each chipset uses a fixed reference run for each test, which can come from a different device. GPU results measure compute workloads. They do not predict a game's frame rate.

The CPU score is the geometric mean of single-core and multi-core points. Overall weights CPU and GPU equally relative to the Retroid Pocket 5 with Snapdragon 865 ([CPU](https://browser.geekbench.com/v6/cpu/19546029), [GPU](https://browser.geekbench.com/v6/compute/5528147)). The formula is `round(1000 × sqrt((CPU / sqrt(1210 × 3525)) × (GPU / 3455)))`. Only the final result is rounded. Missing Vulkan tests leave Overall unscored while the CPU tabs remain available. Reference data lives in [benchmarks.js](benchmarks.js).

### Automatic benchmark imports

GitHub Actions checks the active catalog after device saves and during the scheduled three-hour refresh. The importer recognizes chip names in store listings and announcement headlines, respects explicit owner edits and reuses results across devices with the same chipset. For new listings, entering the chipset in the editor gives the most reliable match. If a listing has multiple configurations, enter them separated by a slash.

The key-free importer matches the [InnoReviews mobile chipset directory](https://innoreviews.com/data) by full chip name. It reads Geekbench 6 single-core and multi-core results and 3DMark Wild Life Extreme graphics scores from the matching chipset page. InnoReviews data is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Links in the chart give the source and retrieval date. Successful pages are cached for seven days. Missing data is retried on future refreshes. A failed import preserves prior scores. The 3DMark tab uses a separate scale and never substitutes for Vulkan in Overall.

For direct searches of the [Geekbench Browser API](https://www.geekbench.com/api/api.html), add a repository Actions secret named `GEEKBENCH_API_KEY` and run **Refresh handhelds and community news**. No key belongs in the client, the repository files or the updates snapshot. Without this optional key the refresh still uses bundled Geekbench references and the public data importer. With a key, missing Geekbench results are checked in batches, rotating device names and chipset queries. Only public, valid version 6 runs with an exact device or processor match qualify. GPU runs must explicitly identify Vulkan. The importer chooses the middle observed result by score and links to its original test. Curated runs take priority.

## Running locally

A local retro handheld catalog and community reader. Run `node server.js` with Node.js 22 or later and open [Tinythumbs](http://127.0.0.1:4317/). There are no dependencies to install. The server listens on the loopback interface only. Use `node server.js --port 4320` to change ports. Stop it with Ctrl+C.

On Windows, double-click `Start Tinythumbs.cmd` to start the local server. Keep the window open while using the site. The browser stores your settings separately for each browser profile and address, including port.

### Reviewing handheld thumbnails

Choose **Review thumbnails** above the local catalog or open [Updated thumbnails](http://127.0.0.1:4317/thumbnails#updated). Select a photo to enlarge it, use the left and right arrows to move between devices, and press Escape to return to the grid. **Source image** opens the original file.

Choose **Needs redo** to flag a photo and **Marked · Undo** to remove the flag. The [Needs redo list](http://127.0.0.1:4317/thumbnails#redo) survives reloads and server restarts. The server writes device IDs to `thumbnail-redo.json` in this checkout. Git ignores the file. No flags are sent to the public site. The review includes the local catalog, overrides and any photos from the checked-out inventory snapshot.

## Using the site

- **Handhelds** includes 177 listings from 37 brands. Type a name or chip, use the filters, switch between grid and list, or compare two or three devices. Press `/` to search. Bookmark devices to keep a shortlist.
- **Dual Screen** opens the searchable apps and games directory. Combine category and directory filters, sort by listing date or name, or switch to Handhelds for hardware comparisons. Games includes game-specific companions.
- **Community** supports keyword, publisher and topic filters. Choose Dual Screen for relevant stories and dated listings. Select a directory to see its whole catalog, including undated entries.
- **Sources** controls both the feed and the review links used for scoring. Add a public HTTPS website, RSS or Atom feed, or YouTube channel. A publisher without a detectable feed can still be used for reviews. Open a device and choose **Add review** to enter a direct URL and optional published score.
- **Disable** a source to hide its stories and links without losing attached reviews. **Remove** also deletes manually attached reviews from that source. **Restore defaults** brings back the original sources and their bundled links while keeping custom sources.
- **Export** downloads the source list and enabled settings as JSON. Importing replaces the public source list. Bookmarks, custom reviews and cached responses are stored separately and are excluded from that file.

## Coverage and updates

The bundled catalog includes retro handhelds from abxylute, Analogue, Anbernic, Arduboy, ASUS, AYN, AYANEO, Evercade, FunKey, FunnyPlaying, Game Console, GameForce, GKD, GPD, HyperMegaTech, KONKR, KT Pocket, Lenovo, Logitech, MagicX, MANGMI, Miyoo, ModRetro, MSI, Nintendo, OneXFly, OneXPlayer, Panic, Powkiddy, Razer, Retroid, Second Bedroom, Sony, TinyCircuits, TrimUI, Valve and ZPG. The eight cartridge handhelds added December 29, 2026 use reference USD prices and link to the manufacturer or seller for availability. The three indie handhelds use reference prices. The Arduboy FX price is from [Retro Handhelds](https://retrohandhelds.gg/arduboy-fx-a-pint-sized-portable/), and its link opens the manufacturer’s setup guide. A listing can cover several configurations. Chipsets, displays and availability can vary across variants. The RG ARC-D and ARC-S share a listing under Linux. The ARC-D and RG353M also support Android. The Retroid Pocket Mini V2 links to Retro Catalog for specifications and a reference price. Some prices come from third-party retailers. The Pocket 2S and Pocket 3+ use Retro Catalog reference prices. The Razer Edge listing covers Wi-Fi. The PlayStation Portal is for streaming only. The first nine handheld PCs use reference prices from the linked Tom’s Guide reviews. The Legion Go S listing covers SteamOS with the Z1 Extreme and the Legion Go Gen 2 covers Windows with the Z2 Extreme. The Steam Deck OLED photo shows the translucent limited edition. The eight compact and clamshell PCs from GPD, AYANEO and OneXPlayer use Retro Catalog reference prices and front views. The FLIP KB review covers the 7840U variant. The RG280V, RG351P, RG351M, RG351MP, RG503, RG353P, RG406H, RK2023 and RGB10 Max 3 use Retro Catalog reference prices. The RG353P is listed under Linux and also supports Android. The Switch family uses Nintendo’s US reference prices, including the [Switch 2 price revision](https://www.nintendo.com/us/whatsnew/price-revision-for-nintendo-switch-2-system/). The original Pocket Flip, Pocket 2, Odin, Odin Lite, GKD Pixel, Mini Plus, V90, RGB10S and GameForce ACE use Retro Catalog reference prices. The RGB10S is listed under Linux and also supports Android. The ROG Xbox Ally, Claw A1M, Claw 7 AI+, Claw A8, WIN 5, AYANEO 3, KUN, OneXFly F1 Pro and APEX use Retro Catalog reference prices and front views.

After a successful editor commit, the Supabase function copies the public catalog into [catalog_live](supabase/catalog-live.sql) and fetches up to 30 initial articles per new publisher in the background. Row-level security limits public reads to 30 minutes after each save. Only the server can write. The latest row replaces the previous one. The browser uses the project's publishable key, with no session token, for this read.

Visible tabs check for changes every ten seconds, on returning to the tab and when refreshing the feed. Handheld additions, edits and removals update the visitor catalog, saved list, device details and comparisons. A removed device disappears from comparisons and saved counts. Its bookmark returns if the model is restored. Open editor forms and confirmation prompts defer updates until closed.

The browser also checks the full scheduled snapshot every 15 minutes. The newest matching feed wins. If the live cache is unavailable, Pages and the scheduled GitHub refresh continue to work. Slow or blocked publishers may need that second attempt. The browser retains up to 90 recent entries per source.

Community uses publisher thumbnail URLs from RSS and Atom, including image enclosures and smaller versions of embedded photos. YouTube previews come from the video ID. The three-hour GitHub refresh also looks for Open Graph, Twitter card or article images on the publisher’s own pages when the feed has none. It checks up to 80 links per run, prioritizes new posts and waits at least a day before retrying a failed lookup. The snapshot keeps successful URLs. The initial index in `data/community-thumbnails.json` covers older posts already saved by readers. Images load as you scroll and fall back to an icon if unavailable.

The local server checks store catalogs in sequence, with 12 seconds between requests. It matches existing product handles to public Shopify listings and checks successful responses again after an hour. It uses the lowest listed available variant price, or the lowest listed price if sold out. Preorders, backorders and regional inventory may differ from the shop’s API. No cart, shipping or checkout checks are made. A device page shows the date of its last store check. Retailers may rate-limit or block updates.

The original catalog is in `data/devices.json`. The **Refresh handhelds, home consoles and community news** GitHub Action checks enabled sources and supported stores every three hours, on relevant pushes and on manual runs. It publishes a snapshot as `latest.json` on the `updates` branch, keeping the last successful responses for unavailable sources. Run `node scripts/refresh.js` locally to inspect a snapshot.

Home Consoles uses the same filter sidebar, grid and list modes, bookmarks, comparisons and shopping views as Handhelds. Price filters apply to current offers. Launch prices and years stay separate. Variants, accessories and eBay results appear only when listings exist. Owner edits use the shared overrides file with `home: true`. The owner can restore removed devices from Catalog changes. The WIN600 remains editable in Handhelds.

Home Consoles shares the same inventory checks and per-device history files. The WIN600 uses its handheld record. AYANEO mini PCs match the exact product handles in `assets/home-consoles.js` and use the lowest available configuration. The Steam Machine uses US package 1629447 (512 GB, without a controller). Both the USD price and the hardware stock response must match before the importer records a check. Failed checks retain the last known values for reference and do not add history points.

Sort by **New arrivals** or filter for **Announced**. Recognized product names in launch headlines appear with a link and unknown specifications. Matching store listings can add an image, price and availability. The detector uses the product families in `lib.js`. It can miss new names and make mistakes. The catalog is not a complete record of every regional seller, variant, clone, or discontinued model.

GitHub Pages reads the shared snapshot. New sources are checked by the refresh job. Direct article checks in the browser depend on the publisher allowing cross-origin requests. The local server supports additional sites. Store and feed rate limits may leave older data visible.

## Scores and sources

Each visible review URL with a numeric rating contributes once. Published values are scaled to ten, averaged with equal weight and rounded to one decimal place. Unscored videos, guides and articles remain useful links and do not enter the denominator. One published rating yields a single-source score. No numeric rating means no star score. A review may cover one configuration in a family.

The catalog bundles 924 direct links plus two links for automatically discovered models. Of the 54 default sources, 53 supply Community feeds. Junub Games contributes review links only because its feed endpoints redirect to HTML. Broad publications are filtered by headline, so a successful refresh may return no matching stories. See the [feed and score checks](review-sources.md#compatibility-results) for the 30 additions. Catalog links are in `data/devices.json`. Links for automatically discovered devices and feed URLs are in `lib.js`. Review-like headlines are matched against device names. New ratings are read from article markup where supported. The parser recognizes Retro Dodo, Time Extension, Steam Deck HQ and Jetpack review fields and structured review ratings with an explicit scale. **Refresh scores** checks supported web articles for a device. The server caches score requests for an hour. This tool does not transcribe videos, infer scores from sentiment, or use store customer ratings. Some older or ambiguously named articles need a direct link.

Feed snapshots are in `data/news.json`. Bundled product images come from shops, manufacturers and Retro Catalog. Something New Reviews photographed the [Miyoo Flip V2](https://somethingnewreviews.wordpress.com/2025/07/17/miyoo-flip-v2-review/) and [Powkiddy V90S](https://somethingnewreviews.wordpress.com/2025/07/07/powkiddy-v90s-review/). The [Retroid Pocket Flip 2 photo](https://tonchikiroku.com/retroid-pocket-flip2-review/) comes from Tonchikiroku. The [Second Bedroom Game Bub photo](https://www.reddit.com/r/SBCGaming/comments/1w2j8o7/holy_bezels_the_game_bub_is_finally_here/) is by u/ninjapirate9901. The [Playdate front view](https://commons.wikimedia.org/wiki/File:Playdate_front-view.png) by Louiemantia was resized and converted to WebP. The original and this version are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each source URL is listed in `data/credits.json`. Image rights remain with the respective owners. The landscape is an original generated illustration. DM Sans and Lucide licenses are included in `assets`.

Run `node --test` for the offline catalog, source validation, scoring, feed parsing, matching and availability tests.
