# Mazad Radar — project history, decisions and state

> Written so any future session (or a compacted conversation) can continue without the chat.
> Last updated: 2026-11-10 (Riyadh). **No secrets in this file** — passwords/links live only in GitHub Secrets, Netlify env vars and Neon.

---

## 1. The owner and how to work with them

- Owner: GitHub `aiclaude9999`. Lives in **Riyadh, KSA**. Writes in English and Arabic, reads Arabic UI.
- **Not a developer.** Needs click-by-click steps, sends **phone photos of the screen**. Avoid jargon; one step at a time; say where buttons are.
- **No money** — everything must stay **free** (asked explicitly). Avoid paid plans/services.
- Asked to be careful with credits/usage.
- Has a **Windows laptop** (Lenovo) in KSA, Chrome + Edge, Claude desktop app. PowerShell 5.1. Pasting into hidden prompts fails there; right-click = paste.
- Main interest: **land and real-estate auctions in Riyadh** (city first, then Riyadh region).
- Wants the app named **Mazad Radar / رادار المزادات**, password-protected.

## 2. Where everything lives

| Thing | Location |
|---|---|
| Code | GitHub `aiclaude9999/Riyadh-Land-Auctions-` (now **public**), branch **`ccr-684fffdf-bi3tdz`** (also the repo's default branch). No PR / `main` merge done. |
| Live full app | **https://mazad-radar.netlify.app** (Netlify project `mazad-radar`, site id `4a0d17cb-fb8b-4134-b62b-206d92d48dec`, functions region us-east-2). Password = Netlify env `APP_PASSWORD`. |
| Database | **Neon** Postgres, project `mazad-radar`, region **AWS eu-central-1 (Frankfurt)**, "Just Postgres". Connection string = pooled (`-pooler` host). Stored as GitHub secret `DATABASE_URL` and Netlify env `DATABASE_URL`. |
| Collector | GitHub Actions **`collect.yml`** ("Collect auctions") every 30 min (`7,37 * * * *` UTC) + manual "Run workflow". Runs `scripts/collect.ts` (migrations first, using the non-pooled host). |
| Old free static page | GitHub Pages **https://aiclaude9999.github.io/Riyadh-Land-Auctions-/** built hourly by **`pages.yml`** — single page, **no password**, no saved/notifications. Still running (owner never answered whether to turn it off). |
| Snapshot artifact | claude.ai artifact https://claude.ai/artifact/KgDLTSgu6zopGN4NnbZ8Ed (static snapshot from 10 Nov; private). |
| Unused hosting configs | `render.yaml` + `Dockerfile.render` (Render, paid ~$13/mo — owner declined), `docker-compose.yml` (local/VPS). |

### Cloud environment (Claude Code on the web)
Environment "Personal Website" network allowlist was extended for the auction hosts:
mobasher.sa, www.mobasher.sa, discovery-api.prod.mobasher.sa, reference-data-api.prod.mobasher.sa, auctions.com.sa, www.auctions.com.sa,
api.mazadat.sa, mazadat.sa, www.mazadat.sa, tarsyah.com/.sa (+www), admin.tarsyah.sa, qemah.sa, www.qemah.sa, cdn.qemah.sa,
soum.tech, www.soum.tech, api.soum.tech, infath.gov.sa (+www), auction.wasalt.sa, wasalt.sa (+www), api.wasalt.sa, athmann.com.sa (+www).
In this sandbox Node `fetch` needs `NODE_USE_ENV_PROXY=1`. netlify.app / github.io are NOT reachable from the sandbox (use Netlify MCP tools / GitHub API instead). The GitHub API via curl works with the session's token (used to dispatch workflows and read run logs).

## 3. Data sources (status as of 2026-11-10)

| Source | Status | How | Notes |
|---|---|---|---|
| Mobasher `mobasher.sa` | ✅ | `discovery-api.prod.mobasher.sa/api/v1/discovery/auctions` (cursor) + `/auction-products?auctionContainerIds=...` (batched) | Full plot data (propertyType Land, usage, spaceSqm, openingPrice, insuranceAmount=deposit, geo). Times UTC. URL `/auctions/t-container-details/{id}` or `/hybrid-auction/{id}`. |
| Saudi Auctions `auctions.com.sa` | ✅ | Odoo JSON `/en_US/api/get_auction_filter`, `/api/auction/products/{id}`, `/api/auction/products/map/{id}` | Naive UTC times. `advance` = deposit. |
| Soum `soum.tech` | ✅ (added 10 Nov) | SvelteKit `__data.json` (devalue) `/auctions/__data.json?category=1&page=N`, `/auctions/{id}/assets/__data.json` | Naive UTC. `bidWithMeterPrice` → total = price × area. Runs some Infath auctions (`isInfath`). Contact fields not stored. |
| Tarsyah `tarsyah.sa` | ✅ | `admin.tarsyah.sa/api/v1/auctions?limit=30&page=N`, `/api/v1/auction/{id}` (items) | No city field; location from text only. |
| Mazadat `mazadat.sa` | ✅ | `POST api.mazadat.sa/api/v2/search` body `{"$and":[{"status":{"$in":[...]}}]}` | Each hit is one lot (vehicles). Epoch ms. No organiser name. |
| Qemah `qemah.sa` | ✅ | `/auctions/{live\|upcoming\|finished}?page=N` (XHR JSON) | Car plates/cars. Only start date/time (Riyadh local). Lot records contain personal documents → only auction-level fields read. |
| Infath `infath.gov.sa` | ✅ via owner's KSA laptop | `src/connectors/infath.ts` (`saudiOnly`), HTML list + detail pages, plain honest requests | Resets connections from outside KSA, so it runs on the owner's Windows laptop (`scripts/infath-laptop`, task `MazadRadar-Infath` every 2 h). First test run got HTTP 500, but the scheduled run 5 min later **succeeded with the same plain request** → the 500 was a temporary server error, not a block. Disguising as a browser was proposed earlier and **blocked by the safety classifier** — never do that. Re-enabled on 10 Nov after the owner saw Infath cards on the site. Updates only while the laptop is on. |
| Wasalt `auction.wasalt.sa` | ❌ | — | Cloudflare "Just a moment…" on every host. Owner asked to force past it twice ("not against their terms") → **declined** (deliberate bot barrier). Offered: bookmarklet "Import from Wasalt" (human-in-the-loop) and/or email asking for API key — owner said **no** to both. Search engines index Wasalt pages (public snippets). |
| Athmann `athmann.com.sa` | ❌ | — | Cloudflare "Attention Required". Not bypassed. |

**Policy decided in this project: never bypass bot protection / geo-blocks / challenges** (Cloudflare, Infath's refusal). Only public, unprotected endpoints the site itself serves, or official access granted by the site.

## 4. Architecture (code map)

- Next.js 15 App Router + TypeScript + Tailwind (RTL Arabic UI), Prisma 6 + PostgreSQL, BullMQ + Redis (worker mode only), Cheerio, Playwright (only for the unused browser connectors), pino logs, vitest.
- `src/connectors/*` — one file per source, registry `src/connectors/index.ts` (add a source = new file + one line). `types.ts`: `Connector`, `RawAuction`, `RawAsset`, `BlockedError`, `saudiOnly` flag; `connectorsForThisNetwork()` (SAUDI_NETWORK=1 runs only Saudi-only sources).
- `src/lib/normalize.ts` Arabic normalisation, categories, status, money, **property type / usage** (`mapPropertyType`, `mapUsage`).
- `src/lib/geo.ts` Riyadh city / Riyadh region / other (city names, region towns, Riyadh districts, lat/lng box). Classification uses the **asset's** location.
- `src/lib/dedup.ts` cross-platform dedup (cross-refs, title similarity, organiser, ±3h dates, city, asset count; never merges same source).
- `src/lib/ingest.ts` listings → canonical auctions, land summary (`hasLand`, `landCount`, `landAreaSqm`, `propertyTypes`, `usages`), change log, events; parallel ingest (`INGEST_CONCURRENCY`), skips auctions ended >120 days.
- `src/lib/notify.ts` rules (new_riyadh [landOnly default], new_category, ending_saved, date_changed, price_changed) + channels (in-app, Telegram via `TELEGRAM_BOT_TOKEN`).
- `src/lib/scrape.ts` run one connector, ScrapeRun records, Redis lock when available.
- `src/lib/scheduler-mode.ts` worker (REDIS_URL set) vs github mode; "تحديث الآن" triggers `collect.yml` via `GITHUB_TOKEN`+`GITHUB_REPO` (not configured on Netlify yet → button shows a message).
- `src/lib/auth.ts` + `src/middleware.ts` + `/login` — site password (`APP_PASSWORD`, HMAC cookie, 90 days).
- `src/worker/index.ts` BullMQ worker + scheduler (Docker/paid mode only).
- `scripts/collect.ts` GitHub collector (no Redis). `scripts/build-static.ts` + `static/template.html` → GitHub Pages page. `scripts/scrape-once.ts` local test. `scripts/infath-laptop/*.ps1` Windows Infath collector (currently unused).
- Pages: `/` dashboard (default **land** focus, Riyadh city), `/properties` (every asset), `/map` (Leaflet; base maps: OpenStreetMap streets, Esri satellite, satellite + roads/names, choice remembered; pins = assets with lat/lng, coloured by property type, popup with area/price/deposit/auction; API `/api/map`), `/auctions/[id]` (plots table, change history), `/saved`, `/sources`, `/notifications`, `/settings`, `/login`.
- DB migrations: `prisma/migrations/20261110000000_init`, `20261110010000_land_fields`.
- Tests: 78 passing (`npm test`), fixtures are trimmed real responses (personal/contact fields removed).

## 5. Timeline (10 Nov 2026)

1. Probed 8 sites; built the full app (connectors, scheduler, dedup, Arabic dashboard, notifications, Docker). 5 sources worked.
2. Owner couldn't run code → screenshots in README, Claude artifact snapshot + HTML file.
3. Land focus: per-plot data from Mobasher/Saudi Auctions/Tarsyah; land filters, plots table.
4. "العقارات" properties page (every asset).
5. Hosting: Render (paid) prepared → owner has no money → free GitHub Pages static page (made repo public) → owner wanted full version → **Netlify + Neon + GitHub Actions** with password, renamed **Mazad Radar**.
6. First collector run timed out (US runners ↔ Frankfurt DB latency) → parallel ingest → ~2.5 min runs.
7. Infath: confirmed geo-block; built HTML connector + Windows laptop collector; first run got 500, bypass declined, laptop cleaned up — but a scheduled run had already succeeded (Infath cards appeared), so the 500 was temporary. Laptop collector re-enabled with the same honest connector.
8. Added **Soum**. Wasalt bypass requested and declined.
9. Infath laptop collector re-enabled (works with plain requests). Added `CLAUDE.md` + this file.
10. Added the **map page** (`/map`). Coordinates come mainly from Mobasher, Saudi Auctions, Mazadat; Soum sometimes; Infath/Qemah none.
11. (11 Nov) **Deals layer on the map** ("أسعار الصفقات"): Ministry of Justice quarterly sales (open.data.gov.sa, geo-blocked outside KSA — owner downloads the CSVs on the laptop and uploads them). Riyadh-city only, summarised per district (count, value, median SAR/m², estimated land = residential single property > 200 m²), placed at district centroids from Saudi Post boundaries (homaily/Saudi-Arabia-Regions-Cities-and-Districts). Static file `src/data/riyadh-deals.json`, no DB. Quarters 2025-Q4 → 2026-Q3. **Finding:** Riyadh-city deals in the MoJ files fell every quarter (4,828 → 2,889 → 1,676 → **1** in 2026-Q3), so these files no longer cover Riyadh city (likely registered elsewhere, e.g. the Real Estate Registry). REGA's Nafath-protected deals were not scraped (declined).
12. Owner asked for coloured districts instead of circles: the layer now fills each district boundary (`src/data/riyadh-district-shapes.json`, simplified ≈20 m) by the chosen metric — land (estimate) / all / residential / commercial SAR/m² or deal count; opens on land, all quarters together; districts with < 3 deals are grey dashed. Auction assets became drop-pin icons.
13. **Infath assets fixed**: the detail-page parser had been written blind (no real page) and found 0 assets. Rewritten from a real page the owner saved (AuctionId=595, fixture `tests/fixtures/infath-detail.html`): per-asset type, area, entry deposit (مبلغ الدخول), district (from description or the page's district filter) and coordinates by reading the redirect of the asset's Google Maps short link (best effort; untested from the cloud because Google short links are blocked there). Infath shows no per-asset opening price. The laptop must re-run the setup one-liner to get new code.
14. (12 Nov) **Infath pagination fixed**: pages are `?tab=…&pageNo=N`, 9 cards per page (we used `page=` → only page 1, 18 auctions). Real check: ongoing 2 pages, upcoming 4 pages. Connector reads the last page number (max 15). **auctions.infath.gov.sa** (Infath's own platform, Angular, robots.txt allows public pages): data from `https://api.infath.gov.sa/auctions-platform/v1/auctions/api/v1/...` (e.g. `lookups/categories` → Real Estate 3,194 items, Vehicles 73, Movables 131). Endpoint list pending (laptop check v2 downloads the app's chunks + sitemap). Bidding needs Nafath — we only read public listings.
15. (12 Nov) **Infath platform API found** (public, no login; headers `Accept-Language: ar`, `x-platform-id: web`): base `https://api.infath.gov.sa/auctions-platform/v1/auctions/api/v1` → `GET /auction-items?pageIndex&pageSize&categoryId&statusIds=2,3` (2=upcoming, 3=ongoing; real estate categoryId `11111111-1111-1111-1111-111111111111`; also minPrice/maxPrice/startTime/endTime/sortBy/searchTerm/subCategoryIds), `/auction-items/{id}`, `/{id}/media`, `/{id}/documents`, `/{id}/project`, `/{id}/project/assets`, `/auction-items/nearby?latitude&longitude&distanceKm`, `/auction-items/status-summary`, `/lookups/{categories,regions,cities}`. **Geo-blocked from the cloud (connection reset) → laptop only.** Samples via `scripts/infath-laptop/sample-infath-platform.ps1`.
16. (12 Nov) **New source `infath-auctions` (إنفاذ للمزادات)**: `src/connectors/infath-auctions.ts`, `saudiOnly` (laptop). Lists all real-estate items (status 2,3; 20/page, ~780 items ≈ 39 pages, 300 ms apart), groups them by `referenceId` into auctions, and fetches the item detail (deeds: type, usage, area, block, region/city) only for Riyadh items. Price null when `isStartingPriceDetermined=false`; times are UTC; district from the detail or the item name; multi-deed items = one asset with summed area. Tests on real trimmed fixtures (`tests/fixtures/infath-platform-*.json`). Map source label added (website part waits for the batched deploy).
17. (12 Nov) First laptop run with both: `infath found=49` (was 18 → pagination fix works), `infath-auctions found=64 new=64` (64 auctions grouped from the platform's real-estate items), sourcesOk=2/2. Fixed a crash on malformed Google Maps links ("URI malformed") that dropped one auction's assets; added time budgets (6 min details) after a slow run.

## 6. Open items / to-do

### ⏳ Next Netlify deploy — batch (owner wants ONE deploy for all of these, to save credits)
Code may be written and pushed with `[skip ci]` meanwhile; do the real deploy only when the owner says so.
- [x] (built, not deployed) Infath assets: show the **description (وصف العقار)** and **notes (الملاحظات)** on the Properties page (and map popup). Needs new Asset fields (e.g. `description`, `notes`) + migration, connector to fill them (`parseInfathDetail` already reads both sections), UI.
- [x] (code pushed, not deployed) **Riyadh Metro on the map**: 6 lines + stations from OpenStreetMap (`src/data/riyadh-metro.json`, built by `scripts/metro/build-metro.ts` via the OSM API; ODbL attribution shown). Toggle "🚇 مترو الرياض" (on by default, remembered), drawn above coloured districts, below auction pins.
- [x] (built, not deployed) Map auto-refresh (5 min).

- 🔐 **Change `APP_PASSWORD`** on Netlify — it is still the weak example password from testing. Then redeploy.
- 🔐 **Rotate the Neon DB password** — the connection string was exposed (owner's screenshot + PowerShell history; also seen via Netlify tool). After reset, update GitHub secret, Netlify env (+ redeploy). Owner was told to delete PowerShell history: `Remove-Item (Get-PSReadLineOption).HistorySavePath`.
- ❓ GitHub Pages static page has **no password** — ask owner whether to disable `pages.yml`/Pages.
- Optional: "تحديث الآن" on Netlify needs `GITHUB_TOKEN` (fine-grained, Actions read/write on this repo) + `GITHUB_REPO=aiclaude9999/Riyadh-Land-Auctions-`.
- Optional: raise UI refresh to 300 s in Settings to save Netlify credits (300 credits/month free; each deploy = 15 credits; an open tab ≈ 0.7 credits/hour).
- Watch Neon free usage (collector every 30 min ≈ 6 h active/day).
- Deals layer: add a new quarter = owner sends the MoJ CSV → `npx tsx scripts/deals/build-deals.ts 2025-Q4=… 2026-Q1=… …` (pass ALL quarters; raw CSVs are not committed — 2025-Q4/2026-Q1 came from github.com/civillizard/Saudi-Real-Estate-Data `moj/sales`). Riyadh city is nearly absent from 2026-Q3, so look for another official, open source for Riyadh deals.
- Ideas not started: Telegram alerts, emailing Infath/Wasalt for official data access (owner declined for Wasalt).

### 🚀 Rounds 1–3 + metro — DEPLOYED 12 Nov 2026 (one deploy, owner approved). Netlify build now runs `prisma migrate deploy` first.
- Round 1: asset description/notes · price check vs district (land; commercial land vs commercial deals) · suggested max bid (district × area ÷ 1.07875) · /good-deals · /calculator · nearest metro · white-land warning. Logic: `src/lib/insights.ts`, UI `src/components/AssetInsights.tsx`.
- Round 2: plot features from deed boundaries (`src/lib/plot.ts`: street sides, widest street, corner; Mobasher + Infath platform) · distance to big projects · Google Maps "nearby" links (OSM lists too few schools) · district price trend by quarter · my plan per saved auction (note, max bid, checklist; `src/components/MyPlan.tsx`) · /compare (up to 4) · /calendar · financing in calculator · map pins refresh every 5 min.
- Round 3: /market — results of ended auctions (sold price when published, else last shown price), re-listed properties (same deed in ≥2 auctions; deed numbers stored from now on), platform statistics. Infath platform `ended` mode asks statusIds 4,5,6 and labels by statusName (ids undocumented).
- #26 rental return: SKIPPED — no official open rent dataset for Riyadh districts found (only land grants etc.).
- New migrations (applied automatically by the GitHub collector, `prisma migrate deploy`): 20261112000000_asset_description_notes, 20261112010000_plot_features, 20261112020000_saved_notes, 20261112030000_sold_price_deed. The laptop must not run the new code before these are applied.

### ✅ Owner decisions (12 Nov 2026) — numbered list agreed in chat
- **First:** #6 Infath page 2+ and #7 auctions.infath.gov.sa check (laptop, free). Read-only check script: `scripts/infath-laptop/check-infath.ps1` (writes Desktop\infath-check\report.txt + saved pages).
- **Approved for the batched deploy:** #1 metro (done), #2 Infath description/notes, #3 map auto-refresh, #8 price check, #9 suggested max bid, #10 good-deals page, #11 metro distance, #12 big-project distance, #13 nearby services, #14 plot features, #15 district price trend, #16 white-land fee warning, #17 bid calculator, #18 financing calculator, #19 watchlist with notes, #20 compare plots, #21 auction calendar, #22 before-you-bid checklist, #23 final winning prices, #24 unsold/re-listed, #25 platform statistics, #26 rental return (only if official open rent data exists).
- **Not decided yet:** #4–#5 security (password changes), #31–#35 ease of use / cost.
- **16 Nov 2026:** notifications channel chosen = **Telegram** (WhatsApp declined: official API not free, CallMeBot third-party, unofficial tools risk a ban). Several people = one Telegram **group** with the bot in it (one chat ID, no code change). Code already sends via `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` GitHub secrets from `collect.yml`; laptop Infath runs have no token yet. #27–#30 alert rules still need building after approval.
- Still ONE Netlify deploy for all approved website items unless the owner says otherwise.
- **2 Dec 2026 — Najd style + features 1,2,5,7,9 (deployed):** style = option A "Najd" (limestone `--bg #f1ece2`, palm green `#126b4a`, gold hero figures, Readex Pro headings) + from option B: big Tajawal figures (`.fig`), white cards with thin outlines, white top bar. Home: green hero with "N مزاد نشط، منها X أقل من سعر الحي" + tiles (جارية، تنتهي اليوم، جديدة منذ زيارتك [lastVisit in localStorage, per device], محفوظاتك تغلق خلال 3 أيام) — `/api/stats` gained `since`, `newSinceVisit`, `savedSoon`. Quick chips (`QuickChips.tsx`; assets API gained `endDays`, `corner`, `below`, `bbox`). Properties split view (`ListMap.tsx`, price labels, hover highlight, "ابحث عند تحريك الخريطة"; phone list/map switch); map tab kept. Auction page photo gallery (`Gallery.tsx`) and phone action bar (حفظ / الحاسبة / المنصة). `fmtMoneyShort` for narrow figure boxes. Style preview artifact: https://claude.ai/artifact/44TUSLc6HxT9rsoAW3rmZ6
- **2 Dec 2026 — city menus (deployed):** `PlacePicker` on المزادات / العقارات / الخريطة: مدينة الرياض | منطقة الرياض ▾ (towns) | كل المملكة ▾ (grouped by region, search, counts = auctions on المزادات, plots elsewhere; only places with active auctions). `src/lib/places.ts` (canonical city + region + aliases), `src/lib/place-filter.ts` (`?place=city:<name>|region:<name>` → Prisma filters, raw spellings cached 5 min), `/api/places`. Saudi Auctions untitled auctions named from their plot (`untitledName`). Repo visibility: owner considering private later (needs laptop key + schedule ≤2,000 min/month + Pages off first).
- **22 Nov 2026:** old Infath site list `infath.gov.sa/ar/auctions/?tab=…` now returns **404**; the platform website pages (auctions.infath.gov.sa) return **403** to scripts (not bypassed). The platform API source `infath-auctions` still works from the laptop (found=79). Advised owner to switch off the old `infath` source on the Sources page (collector skips disabled sources). Re-enable only if Infath publishes the list again at a public address.
- **22 Nov 2026 — design refresh, DEPLOYED in one batch with the owner's approval (items 1,2,3,5,7,10,11):** auction page (hero photo + key facts panel, plot cards, details folded), map (side panel / phone bottom sheet, pin opens a card with photo, figures, insights and actions; layer switch top-left), price-check mark on card photos (`PriceMark`), line icons instead of emoji (`Icon.tsx`), loading placeholders (`Skeleton.tsx`), gentle motion (`rise`, `lift`, `press`, `drop`, `sheet-in`; off with reduced motion), calculator as a receipt. Earlier in the same batch: tokens in `globals.css` (limestone ground, one accent `--accent`, `.seg` segmented control, flat cards), `Nav.tsx` (line icons + short names المزادات/العقارات/الخريطة/الفرص, green underline on the current page, thin green top line, brand block with subtitle, bell button, أدوات/حسابي menus, phone bottom tab bar with icons above the map z-[1100], radar `Mark`), dashboard KPI strip, `Cover.tsx` (no/broken photo → plot area figure), property cards area-first, phone filters folded, quiet status badges.
- **17 Nov 2026 fix (collector only, no Netlify deploy):** Infath data puts City="الرياض" on plots in وادي الدواسر/ليلى (e.g. auction "نخبة الوادي", district العقيق) → they showed as Riyadh city with wrong district price checks. `classifyGeo` now trusts the pin (inside Saudi but outside the Riyadh-city box ⇒ not Riyadh city) and, without a pin, a title naming a province town; auctions are located by their assets' scopes. Laptop must re-run `setup.ps1` to get it; GitHub sources fix themselves on the next run. First count (17 Nov): 92 assets / 13 auctions (80 infath-auctions, 11 infath, 1 mazadat). Follow-up: pins outside a hand-drawn Riyadh-Province outline (`inRiyadhProvince`) become "other" (Infath also tags جدة/جيزان/نجران/مكة/الجوف items "الرياض"); stored rows of ended auctions are corrected once with `scripts/infath-laptop/geo-impact.ps1 -Fix` (`scripts/geo-impact.ts --fix`, geo fields only).

### 💡 Ideas backlog (owner likes all of them — details; approval status is in "Owner decisions" above)
Saved 12 Nov 2026. Keep everything free. Website changes go into the single batched deploy above.

**Bidding with deal prices (top idea)**
- Price check per land plot: plot SAR/m² (opening price ÷ area) vs the district's median land price (MoJ deals layer) → 🟢 below / 🟡 near / 🔴 above market, with % difference.
- Suggested maximum bid = district SAR/m² × area − costs (commission often 2.5% + VAT, 5% RETT, issues in the notes). Infath has no per-asset price → show only the suggested max bid there.
- "Good deals" page: plots sorted by biggest discount vs district price.
- Caveats to show: district medians, MoJ files cover fewer Riyadh deals each quarter (2026-Q3 empty) → a guide, not a valuation.

**Security (owner can do anytime, free)**
- Change `APP_PASSWORD` (still weak test password); rotate the Neon DB password (exposed earlier).

**Complete the data**
- Infath list page 2+ (we read only page 1 → 9 ongoing + 9 upcoming); needs a saved page from the laptop showing pagination.
- auctions.infath.gov.sa (Infath's own bidding platform, real estate + vehicles + movables) — investigate from the laptop first (read-only check).
- Show Infath description + notes (already in the deploy batch).

**Judging a plot**
- Distance to nearest Riyadh Metro station per plot (data in `src/data/riyadh-metro.json`); later: does metro proximity raise prices?
- Distance to major projects (King Salman Park, Diriyah, KAFD, Expo 2030 site, New Murabba).
- Nearby services from OpenStreetMap (schools, mosques, hospitals, malls, main roads).
- Plot features where platforms give them (street width, number of facades/واجهات, corner) → adjust the price check.
- District price trend chart over quarters.
- White-land fee warning (رسوم الأراضي البيضاء). Rules after the 2025 amendment (Royal Decree م/244, regulation Aug 2025; official site idlelands.momah.gov.sa, call centre 920022440): annual fee up to 10% of land value, tiers 10% → 2.5% by development priority; applies to buildable vacant land inside the urban area, only in zones announced by the Ministry of Municipalities and Housing, when the plot OR the owner's total land in that city is ≥ 5,000 m²; Riyadh first (bills issued Jan 2026). Auction data never says whether a plot is subject → show an ESTIMATE only:
  - ⚠️ "possible white-land fee" for empty land ≥ 5,000 m² in Riyadh city;
  - note on every land plot: owner's total Riyadh land ≥ 5,000 m² may bring even a small plot under the fee;
  - zone/rate only if the ministry publishes an open zone map/list we may use (check first, never guess);
  - optional yearly-cost example in the bid calculator (e.g. 6,000 m² worth 12M in a 10% zone ≈ 1.2M/year);
  - "how to verify" box: official site, 920022440, the auction terms booklet, ask the auction company about fees due; use the deed number.

**Bidding tools**
- Bid calculator (commission, VAT, RETT, deposit, total cash needed); financing calculator.
- Watchlist with personal notes and own max bid; compare plots side by side.
- Auction calendar (month view of open/close dates); before-you-bid checklist per plot (deed, site visit, plan no., notes).

**Market knowledge**
- Record final winning prices of ended auctions where platforms publish them → own Riyadh price history.
- Track unsold / re-listed auctions.
- Platform statistics (who lists most Riyadh land, at what prices).
- Rental return for villas/buildings, if official open rent data (e.g. Ejar) exists.

**Notifications**
- Telegram (free): new Riyadh land below market, saved auction closing soon, weekly summary.
- Saved searches ("plot in النرجس under 1.5M").
- Source health alert (platform broken / laptop collector idle > 1 day).

**Ease of use / cost**
- Installable phone app (PWA), share-to-WhatsApp button, Arabic/English switch.
- Lighter pages + caching to save Netlify credits; "Infath data is older than 6 h" note on the Sources page.

## 7. How to operate

- Run collector now: GitHub → Actions → "Collect auctions" → Run workflow (or API `POST /repos/aiclaude9999/Riyadh-Land-Auctions-/actions/workflows/collect.yml/dispatches` with `{"ref":"ccr-684fffdf-bi3tdz"}`).
- Every push to the branch redeploys Netlify (15 credits) and rebuilds GitHub Pages.
- Local dev: Postgres + Redis, `cp .env.example .env`, `npx prisma migrate deploy`, `npm run scrape`, `npm run dev` / `npm run worker`. Tests `npm test`, types `npm run typecheck`.
- Add a source: `src/connectors/<name>.ts` exporting a `Connector`, add to `connectors` in `index.ts`, add tests with a trimmed real fixture.
