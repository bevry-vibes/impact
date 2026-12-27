# Impact redesign mockups

Standalone HTML mockups for the from-scratch reimagination of impact.balupton.com / impact.bevry.me. Only the active mockups we are running with are kept here. They use snapshot data (including Slides.com decks, employee income, and Coda Packs) and do not alter production pages or APIs.

## Active mockups

- [Concept A+ — Guided narrative with separate detail, data, income, and sponsor panes](./concept-5-a-expanded.html): current snapshot detail panels; three-column pane (Software, Education with Conferences/Meetups/Trainings plus Slides.com decks, Community & reach); separate Income pane with four aligned columns: Projects (Coda Packs active, project invoices inactive, TideLift defunct), Consulting (per-service billing categories, all inactive), Employee (separate inactive employer cards for News Corp/CXC and Platform Interactive), Sponsor (active accounts including $0 Open Collective/Liberapay); then Sponsor pane.
  - **No duplicate income cards:** the `All project invoices` roll-up was removed from Projects because it duplicated the consulting cards; Projects now has Coda Packs, Bevry project invoices (20 invoices), and TideLift. Consulting's five service cards are mutually exclusive (82 + 3 + 3 + 1 + 1 = 90 non-Bevry invoices) and sum exactly to the consulting ledger; Bevry project invoices and consulting cards are disjoint. All-impact totals cover every income record once, and Bevry-only totals show only the cards present on the Bevry site. Coda Packs includes owner-exported Stripe Express history and ThanksDev includes owner-dashboard history for `gh/bevry` only (non-owned accounts excluded).
  - **Income timeframe hard rule:** **Average per career year** is its own special reference card above the switcher, showing every record's 20-year career average (2007–2026, zero-filled) grouped by Projects / Consulting / Employee / Sponsor. Each column shows its combined average-per-year total, and a prominent big block shows the per-currency all-time total across everything (currencies never converted or summed; recorded ledgers only). The average card explains and shows the average data but does not filter. Below it, the joined **Active · now** / **Rolling 12 months** / **Lifespan · 2007–2026** segmented switch filters every income card together between those three timespans. Missing data is labelled `Not recorded` rather than mixing another timespan; a mismatch is checked internally and logged to the console only (no visible status message).
  - **Owner-exported history added:** Coda Packs now uses Stripe Express balance history/payouts (2022-12-07 to 2026-12-26; 1,520 payments, 86 refunds, 46 payouts; net AUD 9,439.13, paid out AUD 8,627.18, balance AUD 811.95; trailing 12 months AUD 1,409.59), and ThanksDev now uses owner-dashboard history for `gh/bevry` only (344 income transactions from 32 donors, USD 727.92; 5 payouts USD 414; balance USD 315; non-owned accounts excluded). Average-card column and all-time totals include these ledgers.
  - Education records 28 delivered items (12 conferences, 9 meetups, 7 trainings) plus 10 Slides.com decks: 5 delivered talk/workshop slides, 4 proposals never given, and 1 demo/resource (proposals are not counted as delivered).
  - Inactive is very subtle; defunct TideLift is grey disabled with dashed border and strikethrough. **Recommended current direction.**
- [Detail A — Record page](./detail-a-record-page.html): dedicated dossier template across packages, repositories, ecosystems & platforms, Coda Packs, education groups/events, Slides.com decks, YouTube channels, and income/funding records. Independent sidebar scroll, All packages/repositories/ecosystems/Coda Packs/education/channels/income views, KPI strip, time series across data points, tables, timeline, source links, and related records. Every All view keeps the shared hero and initial KPI cards once, then shows both groupings stacked one below the other (no view tabs): All packages shows By package then Over time with yearly/cumulative/monthly metrics; All repositories shows By repository then Over time; All ecosystems shows By ecosystem then Over time small multiples; All Coda Packs shows By pack then Releases over time; All education shows By group & event, Over time, and Slides.com decks; All channels shows By channel then Channel snapshot; All income shows By income record, Timeframe view (shared Active / Rolling 12 months / Lifespan / Average per career year values), and Over time. Income records include the shared timeframe values.

- [Territory card designs](./territory-card-designs.html): four card-design explorations for the “What has been built, taught, and reached.” section — Inline baseline (now applied to A+), Figure panel, Number-first split, and Evidence card. Every design puts the descriptor for the big number in small text next to it; sample cards use real data and open a detail drawer.
- The A+ section cards now show the big number and its descriptor inline on the same baseline (e.g. `176.1M` + `downloads in last 30 days`, `23,121` + `GitHub stars`), with clearer metric labels for ambiguous counts such as `3 Rust crates` and `30 / 887 Bluesky followers / iNaturalist observations`.

Shared files: `mockup-data.js` (snapshot-derived sample data and income timeframe values) and `mockup-common.js` (tiny SVG chart helpers).

## Income timeframe definitions

| Mode | Shared timespan | Rule |
| --- | --- | --- |
| Active · now | Current rate/status · 2026 snapshot | Active sources show their published current rate (monthly, weekly, or current 30-day window). Inactive/defunct sources show `$0` active. No all-time or career totals appear. |
| Rolling 12 months | Trailing 12 months · 2026 snapshot | Recorded 2026 yearly-ledger values, or ThanksDev's published last-365-day window. No current monthly rates, lifetime totals, or career averages appear; per-service consulting splits not exposed publicly are `Not recorded`. |
| Lifespan · 2007–2026 | Full record · 2007–2026 | Full recorded total across the 20-year career span (zero-filled). Cards without a payout/earnings ledger show `Not recorded`. |
| Average per career year · 2007–2026 | 20-year career average (special reference card on home, also in Detail A) | Recorded total across 2007–2026 divided by 20 career years (zero-filled). On the A+ home this is a standalone reference card above the Active / Rolling 12 months / Lifespan switch and does not filter the cards. Records without a full yearly ledger show `Not recorded`. |

Currencies always stay in their recorded currencies and are never converted or summed. Multi-currency cards show the primary recorded currency in the headline and the other currencies per selected timeframe in the detail line.

## Colour system

Category accents are semantic and shared across both mockups, using an accessible qualitative palette rather than decorative colours:

| Category | Accent | Rationale |
| --- | --- | --- |
| Software | blue `#1d5fd0` | Computing, technology, and trust convention; primary software charts, packages, repositories, and Coda Packs. |
| Education | purple `#6929c4` | Scholarship, learning, and academic convention; replaces orange/amber, which is not a canonical education colour. |
| Community & reach | teal `#006d6f` | Community, connection, and communication; distinct from Software blue and Income green. |
| Income | green `#157347` | Money, finance, and growth convention; distinct from brand/action green and status pills. |

Orange/amber was removed from Education after reviewing international colour guidance: ISO 3864-2 reserves orange for warning/hazard labels, and the American Council on Education costume code lists Education as light blue (not orange/light-blue conflict avoided by using purple). The four category accents follow the qualitative, colour-blind-aware practice of Okabe & Ito Color Universal Design and IBM Carbon's data-visualization palettes, and each accent has at least 4.5:1 contrast on both the paper (`#fffdf8`) and canvas (`#f4eee2`), exceeding WCAG 2.2 SC 1.4.11 non-text contrast (3:1) and normal-text contrast (4.5:1).

References: [ISO 3864-2:2016](https://www.iso.org/standard/66836.html), [Okabe & Ito Color Universal Design](https://jfly.uni-koeln.de/color/), [IBM Carbon data-visualization color palettes](https://www.carbondesignsystem.com/building-blocks/data-visualization/color-palettes), [W3C WCAG 2.2 SC 1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast), and [ACE academic costume code](https://www.valdosta.edu/administration/president/commencement/history/).
