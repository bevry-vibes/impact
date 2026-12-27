// Shared site configuration for the Worker, renderer, and tests.

export const SITE_URL = "https://impact.bevry.me";
export const REPOSITORY_URL = "https://github.com/bevry-vibes/impact";
export const SNAPSHOT_PATH = "/v1/snapshot.json";

export const DESIGNS = [
  {
    id: "aurora",
    name: "Aurora",
    height: 320,
    tagline: "Gradient glass cards with an accent colour, left 100%/50% legend, and interactive hover totals on the gallery.",
  },
  {
    id: "ledger",
    name: "Ledger",
    height: 320,
    tagline: "Editorial annual-report layout with serif figures and hairline rules.",
  },
  {
    id: "compact",
    name: "Compact",
    height: 188,
    tagline: "One short strip of three metrics with compact charts for tighter embeds.",
  },
];

export const DESIGN_IDS = DESIGNS.map((design) => design.id);
export const DEFAULT_DESIGN = "aurora";
export const THEMES = ["auto", "light", "dark"];
export const DEFAULT_THEME = "auto";
export const BANNER_WIDTH = 1200;

export const NPM_SCOPES = ["bevryme", "balupton"];
export const REPO_SCOPES = ["owned", "bevry-creations", "balupton-contributions"];
export const SPONSOR_SCOPES = ["github", "opencollective"];
export const DISCOURSE_SCOPES = ["community"];
export const BILLING_SCOPES = ["bevry", "consulting", "balupton"];

export function findDesign(id) {
  return DESIGNS.find((design) => design.id === id) || null;
}
