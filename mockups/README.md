# Impact redesign mockups

Standalone HTML mockups for a from-scratch reimagination of impact.balupton.com / impact.bevry.me. They use current snapshot data (including employee income and Coda Packs) but do not alter production pages or APIs.

- [Concept A+ — Guided narrative × four territory columns](./concept-5-a-expanded.html): expands A with current snapshot detail panels (top packages, repositories, channels/forum, web reach and API links), then four columns from C (Software, Education with Conferences/Meetups/Trainings, Community & reach, Income last); cards ranked most impressive first; income active first then historical/inactive with 2007–present timelines where available; Cloudflare in Community; sponsors/TideLift/Coda sales in Income; sponsorship calls after income; no Misc column or website archive references. **Recommended current direction.**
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

Open `index.html` for the gallery with previews and the selection guide.
