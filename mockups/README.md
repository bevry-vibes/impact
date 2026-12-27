# Impact redesign mockups

Standalone HTML mockups for a from-scratch reimagination of impact.balupton.com / impact.bevry.me. They use current snapshot data (including employee income and Coda Packs) but do not alter production pages or APIs.

- [Concept A+ — Guided narrative with separate detail, data, income, and sponsor panes](./concept-5-a-expanded.html): current snapshot detail panels; three-column pane (Software, Education with Conferences/Meetups/Trainings plus Slides.com decks, Community & reach); separate Income pane with four aligned columns: Projects (Coda Packs active, project invoices inactive, TideLift defunct), Consulting (per-service billing categories, all inactive), Employee (separate inactive employer cards for News Corp/CXC and Platform Interactive), Sponsor (active accounts including $0 Open Collective/Liberapay); then Sponsor pane. Education now records 28 delivered items (12 conferences, 9 meetups, 7 trainings) plus 10 Slides.com decks: 5 delivered talk/workshop slides, 4 proposals never given, and 1 demo/resource (proposals are not counted as delivered). Inactive is very subtle; defunct is grey disabled with strikethrough. **Recommended current direction.**
- [Concept A — Guided narrative (original)](./concept-1-narrative.html): editorial chapters, big headline numbers, section anchors, click-any-card drawer. Best for first-time visitors, sponsors, grant reviewers.
- [Concept B — Data workbench](./concept-2-workbench.html): searchable three-pane explorer with chart/table, inspector, Income and Sources views. Best for analysis and verification.
- [Concept C — Impact atlas](./concept-3-atlas.html): five category lanes as a map, year lens, node inspector, income river. Best for breadth and exploration.
- [Concept D — Public ledger](./concept-4-ledger.html): accountability ledger with tabs, verification badges, expandable income rows, explicit exclusions. Best for trust and financial clarity.

Shared files: `mockup-data.js` (snapshot-derived sample data) and `mockup-common.js` (tiny SVG chart helpers).

## Reasoning summary

| Concept | Primary audience | Strength | Tradeoff |
| --- | --- | --- | --- |
| A · Guided narrative | strangers, sponsors, press, grant reviewers | clearest story and comprehension | less dense for analytical comparison |
| B · Data workbench | analysts, owners, verifiers | fastest exploration and drill-down | more technical first impression |
| C · Impact atlas | broad audience exploring breadth | makes scope and categories spatial and memorable | map lanes need careful mobile stacking |
| D · Public ledger | funders, auditors, transparency seekers | explicit provenance and income separation | more austere, less exploratory |

## Detail drill-down mockups

- [Detail A — Record page](./detail-a-record-page.html): dedicated dossier template expanded across card types: packages, repositories, ecosystems & platforms, Coda Packs, education groups/events, Slides.com decks, YouTube channels, and income/funding records. Slides.com decks record distinguishes delivered talk slides from proposals never given, with views by deck creation year and linked education records. Independent sidebar scroll, All packages/repositories/ecosystems/Coda Packs/education/channels/income views, KPI strip, time series across data points, tables, timeline, source links, and related records. Best for shareable record pages and evidence.
- [Detail B — Context inspector](./detail-b-inspector.html): searchable left list + main chart/data pane + right inspector; selection stays in context. Best for scanning many records quickly.
- [Detail C — Expandable grid + compare](./detail-c-compare-grid.html): cards expand inline into full data points and charts; compare mode overlays up to three package yearly download series. Best for mobile/scanning and package comparison.

All three use the same `detailData` in `mockup-data.js` (actual yearly npm downloads 2015–2026 for example packages; repository stars/forks/contributors/commits/created dates; related package series where applicable). A+’s income pane is split into four columns: Projects (incl. Coda Packs and TideLift), Consulting, Employee, Sponsor.

Open `index.html` for the gallery with previews and the selection guide.
