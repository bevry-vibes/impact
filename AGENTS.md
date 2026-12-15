# AGENTS.md

This project conforms to Bevry's skills.
Reference their remote URLs only — do not pull their contents into this file.
When a referenced skill applies with this project's tweaks, the local `<name>.md` file at this repo root references the remote URL and lists the tweaks underneath;
this process is documented in the upstream repo's [local tweaks pattern](https://github.com/bevry-vibes/skills#local-tweaks-pattern).

- https://github.com/bevry-vibes/skills/blob/main/policy.md — **applies.** Identify the agent with [agent-detect](https://github.com/bevry-vibes/agent-detect) and confirm reciprocity before working on this project.
- https://github.com/bevry-vibes/skills/blob/main/secrets.md — **applies.** The sync reads `GITHUB_TOKEN` from the environment for GitHub API fallback calls and GitHub Sponsors data. Locally use `gh auth token` with the `read:user` scope. In CI, the optional repository secret `SPONSORS_GITHUB_TOKEN` supplies a `balupton` token with `read:user`; it falls back to the workflow `GITHUB_TOKEN`. Deployment uses Wrangler OAuth.
- https://github.com/bevry-vibes/skills/blob/main/author.md — **applies.** Authorship, trailers, and signing.
- https://github.com/bevry-vibes/skills/blob/main/commits.md — **applies.** Conventional Commits with generated trailers.
- https://github.com/bevry-vibes/skills/blob/main/conventions.md — **applies.** The bevry/base config files stay verbatim above their CUSTOM segments.
- https://github.com/bevry-vibes/skills/blob/main/design.md — **applies.** Evergreen design record in [DESIGN.md](./DESIGN.md).
- https://github.com/bevry-vibes/skills/blob/main/plans.md — **applies.** Plans and their prompt companions live in `.plans/`.
- https://github.com/bevry-vibes/skills/blob/main/cloudflare.md — **applies.** Cloudflare Worker deployment, custom domain, and runtime limits.
- https://github.com/bevry-vibes/skills/blob/main/build.md — **does not apply.** This project ships a web service and has no macOS app packaging or login items.
- https://github.com/bevry-vibes/skills/blob/main/automate.md — **does not apply.** This project has no macOS UI automation.
- https://github.com/bevry-vibes/skills/blob/main/emdash.md — **does not apply.** This project does not use EmDash.
- https://github.com/bevry-vibes/skills/blob/main/python.md — **does not apply.** All project code is JavaScript on Node and Workers.
- https://github.com/bevry-vibes/skills/blob/main/powershell.md — **does not apply.** This project has no PowerShell scripts.
- https://github.com/bevry-vibes/skills/blob/main/zig.md — **does not apply.** This project has no Zig code.
