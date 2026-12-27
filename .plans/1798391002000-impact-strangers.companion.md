# prompt: Redesign impact.bevry.me for strangers and funders

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:00:00.000Z" }
```

currently impact.bevry.me is designed for myself as the only audience/consumer

redesign it so that impact.bevry.me is for strangers who have no idea who i and bevry are; where it becomes an undeniable hub of understanding my/bevry's impact (for the purpose of obtaining funding, sponsorships, sponsors, oss grants, advertisers, etc) (such as our recent opencode session of referring to impact.bevry.me for applying for ai open source tiers)

for the option for previewing different designs can get hidden behind a login wall for when the user logged in is myself

you can use bevry-vibes/bevry-auth for the login system

and update the infographics in mg sponsors page and balupton profile readme already with their new equivalents

add data sources for my/bevry's opencollective and medium.con and cloudflare analytics and everything else at bevry.me/fund and our various bevry/balupton social media options

https://www.youtube.com/user/balupton

https://m.youtube.com/channel/UC0HLq-UQ49GA43aHbxJlXNg?ra=m

https://m.youtube.com/@bevry-study-group

https://m.youtube.com/@bevry-readings?ra=m

https://m.twitch.tv/balupton/about?desktop-redirect=true

---

# prompt: Additional data sources

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:05:00.000Z" }
```

you can also pull in our data from tidelift lifters 
https://tidelift.com/lifter/tasks

from rust crates
https://crates.io

---

# prompt: Tidelift pages, Open Collective dashboard, GitHub Insights

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:10:00.000Z" }
```

menaingful tidelift page is:
https://tidelift.com/lifter/income
https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml (note the weird date range limit)

bevry's open collective is:
https://opencollective.com/dashboard/bevry

---

also take into account github stats on repos (their insights tab)
https://github.com/bevry/dorothy/insights
https://github.com/bevry/dorothy/graphs/traffic

however this data is probably better offered by ecosyste.ms

---

# prompt: Additional social profiles

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:20:00.000Z" }
```

bevry's twitter is:
https://x.com/BevryMe

balupton's twitter is
https://x.com/balupton
https://bsky.app/profile/balupton.bsky.social

balupton's inaturalist is:
https://www.inaturalist.org/people/balupton


---

# prompt: Domain split, defunct funding, billing, redirects, OpenCode Browse

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:30:00.000Z" }
```

have impact.bevry.me only be bevry branded impact, and have impact.balupton.com be all my impact

don't list flattr, stackaid, ringerhq, bountysource, funreqeust and other defunct services (move them to the defunct options in https://discourse.bevry.me/t/bevrys-funding-services/649 - see `GitCash` for how to mark them as defunct)

i've signed into more services, let me know those you still need me to sign into

---

# prompt: balupton.com redirect, billing, OpenCode Browse

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:35:00.000Z" }
```

have balupton.com temp redirect to impact.balupton.com

you can also pull in our data from billing.bevry.me (anonymise it however) so we can know the inmpact from our consulting work for both bevry and balupton (they have different provider ids)

use OpenCode Browse - you can find details in bevry-vibes/skills which this project should have been scaffolded with

---

# prompt: Billing repo

``` json
{ "harness": "opencode", "session": "ses_d478fdaf5ffeSxx3azwjPy88pD", "time": "2026-12-28T00:37:00.000Z" }
```

the billing stuff you can find in the bevry/billing repo
