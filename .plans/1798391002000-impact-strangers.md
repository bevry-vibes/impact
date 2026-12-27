* Assisted-by: OpenCode · DeepSeek V4.1 Flash <opencode-opencodego-deepseekv41flash@local>
* Companion: [1798391002000-impact-strangers.companion.md](1798391002000-impact-strangers.companion.md)

# impact: stranger-facing hub, owner-gated designs, expanded sources

## problem and goals

`impact.bevry.me` was a design gallery built for the owner. It now needs to persuade strangers who do not know Benjamin Lupton or Bevry, and serve as the evidence hub for sponsorships, OSS grants, advertisers, and AI lab open-source programs.

Goals:

- Rewrite the public page as a stranger-facing impact hub: explain who Bevry and Benjamin Lupton are, show concrete packages/repositories, surface interactive evidence banners, explain the funding gap and every funding option, show reach and social channels, and give clear calls to action.
- Hide design comparison behind an owner login wall using bevry-vibes/bevry-auth: `/preview` and `/preview.html` are server-gated, magic-link sign-in, owner allowlist, encrypted cookie, idle refresh, logout, fail-closed email delivery, and tests.
- Keep Aurora as the public design; owner preview shows Aurora, Ledger, and Compact with theme switching and copyable embed snippets.
- Add data sources: crates.io Rust crates, YouTube channels (balupton, Bevry Backstage, Bevry Study Group, Bevry Readings), Twitch (balupton), Medium RSS, Bluesky public profile API (balupton.bsky.social), iNaturalist public users API (balupton), Cloudflare analytics for all active Bevry domains and the impact Worker, the complete bevry.me/fund registry, Open Collective dashboard link, and Tidelift lifter income plus Hyperwallet payout receipts (marked requires-auth). X profiles are `@balupton` and `@BevryMe`.
- Split branding by host: `impact.bevry.me` is Bevry-branded impact only; `impact.balupton.com` is all Benjamin Lupton impact; `balupton.com` and `www.balupton.com` temporarily 302 redirect to `impact.balupton.com` preserving path and query.
- Remove defunct funding services (Flattr, StackAid, RingerHQ, Bountysource, FundRequest, plus existing GitCash, Boost Lab, Give Thanks) from the public registry and move them to a Defunct Services section on the Bevry Discourse funding post.
- Add anonymised consulting/billing aggregates from the strongbox-decrypted `bevry/billing` checkout, separated by provider id (`bevry` vs `balupton`/`balupton-my`), with no client/project/contact/invoice identifiers.
- Pull owner-verified TideLift lifter income, Hyperwallet receipts, and maintainer impact from the signed-in pages via OpenCode Browse; later mark TideLift defunct (lifter program ended December 2026), remove from active funding, and move to Discourse Defunct Services while keeping historical snapshot.
- Add complete public analytics datasets and explorer UI for all packages, repositories, posts, videos, crates, observations, zones, public sponsors, funding options, billing aggregates, and historical TideLift packages; add consulting billing graphs with yearly breakdowns and yearly averages; keep privacy only for non-public billing/sponsorship details. (done)
- Add Medium creator stats (followers, subscribers, 51 stories with views/reads, monthly stats, export summary) and per-platform audience impact/reach details for YouTube, Twitch, Medium, Bluesky, iNaturalist, Discourse, and Cloudflare. (done)
- Add feature-card total rows and explore-all links, an interactive drill-down graph explorer for every ecosystem/platform and every package/post/item, and career-span billing yearly averages since the first invoice. (done)
- Group graph explorer into Software / Education / Community / Consulting / Misc categories; add three-view billing career model since 2007 (bevry, consulting, balupton) with activity categories; add gists, talks/training/workshops, Stack Exchange, GitLab, ResearchGate, website highlights/rankings, YouTube Studio analytics, and full TideLift Hyperwallet history; make every graph interactive (overview mini charts + evidence drill links). (done)
- Update the balupton profile README and GitHub Sponsors infographics with the new Aurora npm banners.
- Keep ecosyste.ms as the primary public repository source instead of scraping GitHub Insights/traffic, which requires push-authorized tokens.

## decisions

- Present public impact hub at `/`; serve the owner design gallery from `/preview` only after bevry-auth verification. Static assets run worker-first so `/preview.html` cannot bypass the gate.
- Use one encrypted `__Host-impact-session` cookie following bevry-auth: pending state stores only the magic-link token hash; signed-in state has a three-day idle expiry refreshed on each authenticated request; owner emails default to `b@lupton.cc,b@bevry.me`.
- Email delivery uses Reloop with `RELOOP_API_KEY` and `EMAIL_FROM`; missing provider config fails closed. `AUTH_DEV_LINK=true` is local-only.
- Data honesty: YouTube, Twitch, and Medium expose current snapshots only (Medium RSS gives latest 10 stories); Cloudflare covers 28 days across 7 zones and reports average daily uniques from summed zone-day uniques; crates.io history starts 2026; Tidelift/Hyperwallet require authentication; no histories or revenue are invented.
- Open Collective keeps public GraphQL metrics and records `https://opencollective.com/dashboard/bevry` as the private dashboard URL. Tidelift records `https://tidelift.com/lifter/income` and Hyperwallet receipt URL.
- GitHub repository Insights/traffic is not scraped; ecosyste.ms remains the public source for stars, contributors, commits, and issues.

## implementation status

1. Sync additions for crates.io, social, Cloudflare, and expanded funding registry. (done)
2. Public redesign, owner preview page, shared chart interactions, auth pages, styles, preview gating. (done)
3. bevry-auth adapted auth module and auth/preview/endpoint tests. (done)
4. Snapshot additive refresh for crates, social, Cloudflare, new funding entries, and sources. (done)
5. README, DESIGN.md, plan/companion, workflow, and `.dev.vars.example` updates. (done)
6. Local Worker verification of public page, login wall, magic-link flow, session, logout, and new JSON endpoints. (done)
7. Deploy and update `balupton/balupton` README / Sponsors infographics. (done: deployed to both domains; README points to impact.balupton.com)
8. Set production `SESSION_ENCRYPTION_KEY`, `RELOOP_API_KEY`, `EMAIL_FROM`, and CI `CLOUDFLARE_API_TOKEN` secret. (pending)

## open items

- Production owner magic-link delivery needs `RELOOP_API_KEY` and `EMAIL_FROM` set through `wrangler secret put`; until then owner sign-in fails closed in production.
- Billing sync uses `BILLING_REPO_PATH` to a strongbox-decrypted `bevry/billing` checkout; CI keeps the previous billing snapshot. Tidelift/Hyperwallet figures are owner-verified snapshots preserved across syncs.
- OpenCode Browse sessions that worked: TideLift, Hyperwallet, Open Collective dashboard, Discourse. billing.bevry.me portal was not signed in; data was read from the strongbox checkout.
- `CLOUDFLARE_API_TOKEN` repository secret needed for daily CI analytics; locally the sync can use the Wrangler OAuth token.
- Tidelift lifter income and Hyperwallet receipts need owner-supplied credentials or exports to replace `requires-auth`.
- Medium follower/total-story counts need a Medium API token.
