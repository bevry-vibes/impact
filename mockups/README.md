# Impact redesign mockups

Standalone HTML mockups for the from-scratch reimagination of impact.balupton.com / impact.bevry.me. Only the active mockups we are running with are kept here. They use snapshot data (including Slides.com decks, employee income, and Coda Packs) and do not alter production pages or APIs.

## Active mockups

- [Concept A+ — Guided narrative with separate detail, data, income, and sponsor panes](./concept-5-a-expanded.html): current snapshot detail panels; three-column pane (Software, Education with Conferences/Meetups/Trainings plus Slides.com decks, Community & reach); separate Income pane with four aligned columns: Projects (Coda Packs active, project invoices inactive, TideLift defunct), Consulting (per-service billing categories, all inactive), Employee (separate inactive employer cards for News Corp/CXC and Platform Interactive), Sponsor (active accounts including $0 Open Collective/Liberapay); then Sponsor pane.
  - **Income timeframe hard rule:** three joined cards above the columns switch all cards together between **Active · now**, **Yearly · 20-year career average (2007–2026, zero-filled)**, and **Lifespan · 2007–2026**. Every income card has all three timeframe values; missing data is labelled `Not recorded` rather than mixing another timespan. A visible audit reports a violation if any card in the pane does not match the selected timeframe.
  - Education records 28 delivered items (12 conferences, 9 meetups, 7 trainings) plus 10 Slides.com decks: 5 delivered talk/workshop slides, 4 proposals never given, and 1 demo/resource (proposals are not counted as delivered).
  - Inactive is very subtle; defunct TideLift is grey disabled with dashed border and strikethrough. **Recommended current direction.**
- [Detail A — Record page](./detail-a-record-page.html): dedicated dossier template across packages, repositories, ecosystems & platforms, Coda Packs, education groups/events, Slides.com decks, YouTube channels, and income/funding records. Independent sidebar scroll, All packages/repositories/ecosystems/Coda Packs/education/channels/income views, KPI strip, time series across data points, tables, timeline, source links, and related records. Every All view includes a view switcher that mirrors the individual record views: By package / Over time (with yearly/cumulative/monthly metrics), By repository / Over time (repos created/cumulative/current stars), By ecosystem / Over time small multiples, By pack / Releases over time, By group & event / Over time / Slides.com decks, By channel / Channel snapshot, and By income record / Timeframe view (shared Active/Yearly/Lifespan rule) / Over time. Income records include the shared Active / Yearly / Lifespan timeframe values.

Shared files: `mockup-data.js` (snapshot-derived sample data and income timeframe values) and `mockup-common.js` (tiny SVG chart helpers).

## Income timeframe definitions

| Mode | Shared timespan | Rule |
| --- | --- | --- |
| Active · now | Current rate/status · 2026 snapshot | Active sources show their published current rate (monthly, weekly, or current 30-day window). Inactive/defunct sources show `$0` active. No all-time or career totals appear. |
| Yearly · 2007–2026 avg | 20-year career average | Recorded total across 2007–2026 divided by 20 career years (zero-filled). Cards without a full yearly ledger show `Not recorded`. |
| Lifespan · 2007–2026 | Full record · 2007–2026 | Full recorded total across the 20-year career span (zero-filled). Cards without a payout/earnings ledger show `Not recorded`. |

Currencies always stay in their recorded currencies and are never converted or summed. Multi-currency cards show the primary recorded currency in the headline and the other currencies per selected timeframe in the detail line.
