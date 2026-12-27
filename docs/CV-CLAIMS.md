# CV experience, claims, and evidence

This note records how the owner CV (`balupton.com/cv` source) is used on the public impact sites and what is deliberately kept off them.

## Source

- Primary source (Pages document, modified 2026-08-26): `/Users/balupton/Library/Mobile Documents/com~apple~Pages/Documents/LUPTON - Resume.pages`
- Earlier PDF copy used for comparison: `/Volumes/Faro/Documents/Work/Work - Resumes/2018/LUPTON - Resume.pdf`
- A separate Indonesia visa CV variant (`LUPTON - CV - Indonesia.pages`) adds community volunteering (Lentils as Anything 2024, Salvation Army Bentley 2025-2026) and extends some dates. That variant is not published on the websites; treat those additions as owner-CV-only unless separately evidenced.
- The source CV contains personal references/recommendations. Those are confidential: their names, contact details, quotes, and any recommendation text are intentionally excluded from the public snapshot, APIs, pages, and this repository note.

## Published on impact.balupton.com (verified experience/backstory)

The public snapshot `career` section and `/v1/career.json` contain only evidence-backed or neutral owner-CV experience records:

| Period | Entry | Public evidence / metrics |
| --- | --- | --- |
| 2021–present | Created and continues to lead Dorothy, a dotfile ecosystem for developer operations | `bevry/dorothy` repository (585 stars, 37 forks, 12 contributors); https://dorothy.bevry.me. Owner correction 2026-12-28: the older CV said 2021–2023, but Dorothy is still active. |
| 2017–2021 | Created and led Bevry's philosophy cooperative (podcast, study/reading groups, forum, standups) | https://bevry.me/podcast; https://discourse.bevry.me; Bevry Study Group channel (127 videos) in the social snapshot |
| 2017 | Worked on News Corp's Node.js template rendering service (TCOG), improving efficiency and reliability and encouraging serverless migration | Owner CV only; no retained public source (quantitative legacy claims kept out of the website) |
| 2012 | Transformed BugHerd's backend MVP into a realtime single-page application and worked on cross-browser screenshot technology | https://bugherd.com/; SmartCompany article archived in the CV links (the funding-round claim is not republished) |
| 2011–2014 | Created and led DocPad, a static site generator for Node.js | `docpad/docpad` repository (3,045 stars, 235 forks, 48 contributors); https://docpad.bevry.me |
| 2011 | Created History.js, a JavaScript library for HTML5 History/State APIs with fallbacks | `browserstate/history.js` repository (10,635 stars, 1,294 forks, 26 contributors) |
| 2010–2013 | Undertook market research and development for Startup Hostels | Archived pages linked from the CV: https://web.archive.org/web/20141222000226/https://startuphostel.org/ and https://web.archive.org/web/20140222175226/http://www.openideo.com/challenge/youth-employment/concepting/youthhostel |
| 2010 | Led Aloha Editor's global open-source development team and streamlined its architecture | `alohaeditor/Aloha-Editor` repository (2,485 stars, 521 forks, 91 contributors); https://www.alohaeditor.org/ |
| 2008 | Engineered a calendar and scheduling system for Platform Interactive's CRM | Owner CV only; no retained public source |
| 2007–2009 | Engineered ecommerce and software distribution for Education Research Solutions | Owner CV only; no retained public source |
| 2005–2006 | Engineered plugin and permission systems for b2evolution; created jQuery Lightbox | https://b2evolution.net/; `bevry-archive/jquery-lightbox` repository (88 stars) in the snapshot |

Education (owner CV): Curtin University — Bachelor of Science (Information Technology); TAFE — Diploma of Information Technology (Website Development). Grades and dates are omitted from the public site because the CV variants differ and no public credential source is retained.

## Kept in the repository only (unverified or legacy CV claims)

These are historical, subjective, superlative, or unverified claims from the CV. They must not appear on the websites or in the public snapshot/API:

- “more than 400 million installs a month” for contributions and “more than 70 million installs a month” for own projects — dynamic legacy figures not tied to a recorded date or source; the public site uses recorded npm download figures instead.
- Usage in “the world's biggest apps (Basecamp, Spotify, Visual Studio Code)” and companies “(Microsoft, Adobe, GitHub, Atlassian)” — no retained per-product evidence.
- “For several years I was the most active open-source developer in Australia and one of the most prolific globally” — legacy ranking claim with no retained ranking source.
- News Corp TCOG: “within 2 months”, “reduced server costs by tens of thousands of dollars a year”, “doubling its efficiency” — client internal metrics, unverified.
- Startup Hostels: “won the OpenIDEO prize in 2012”, “interview over 200 people”, “land in Bali to evaluate feasibility”, “precursor to the colive cowork digital nomad scene” — legacy promotional claims; archived links are retained but the claims are not republished.
- BugHerd: “within a month”, “would go on to raise a million dollars”, “innovated their novel cross-browser screenshot technology” — legacy promotional claims; the SmartCompany article is linked as context only.
- DocPad: “the first dynamic Static Site Generator”, “the first popular Node.js application of the time (hundred daily active users, hundreds of contributors)”, “innovations are now seen in products like Astro” — superlative/legacy claims; public repository metrics are used instead.
- History.js: “transitioned the industry to SEO-friendly realtime websites and deprecated Google and Twitter's hashbang technology”, “becoming a top JavaScript project” — legacy promotional claims; public repository metrics are used instead.
- Aloha Editor: “the first inline WYSIWYG editor of the time, which is now standard across all internet editing” — legacy promotional claim.
- Platform Interactive: “achieved peak performance and usability”, “Five years later these problems are used in the recruitment tests of Facebook and Tesla” — unverified legacy claims.
- Education Research Solutions: the detailed feature list (ClickOnce/ActiveX, piracy protection, geolocation targeting, etc.) is recorded in the CV but has no retained public source; the website keeps only a neutral role summary.
- b2evolution/jQuery Lightbox: “created its most popular plugins” and “the top jQuery plugin of its time” — legacy superlative claims; the public site links the repositories instead.
- Skills/disciplines/studying lists and personal traits — owner self-description, kept off the public analytics site. The `career` payload lists only a short owner-reported technical focus list.
- Extra volunteering entries in the Indonesia CV variant — not published unless independently evidenced.

## Billing copy

Detailed billing classification (project relation, Bevry Pty Ltd shutdown, sole-trader work, career-year zero-fill, currency handling) lives in `README.md` and `DESIGN.md` as repository documentation. Public website pages only show concise labels and the career-year average definition.
