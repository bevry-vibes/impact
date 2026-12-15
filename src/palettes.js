// Colour tokens per design and theme. Every token becomes a CSS custom property in the SVG.

export const PALETTES = {
  aurora: {
    light: {
      bg: "#F4F9F6",
      frame: "#D6E5DD",
      surface: "#FFFFFF",
      surfaceStroke: "#DCE9E3",
      text: "#10201B",
      muted: "#52675F",
      faint: "#81958D",
      rule: "#DCE7E2",
      grid: "#DCE7E2",
      glowA: "#A7F3D0",
      glowB: "#BFDBFE",
      glowAOpacity: "0.55",
      glowBOpacity: "0.5",
      accentA: "#059669",
      accentB: "#0284C7",
      accentC: "#7C3AED",
      pillBg: "#E3F3EC",
      pillText: "#065F46",
      avatarRing: "#FFFFFF",
    },
    dark: {
      bg: "#0A1418",
      frame: "#1D343B",
      surface: "#0F1E23",
      surfaceStroke: "#1E373E",
      text: "#F1FBF7",
      muted: "#94B0A8",
      faint: "#66837C",
      rule: "#1C3137",
      grid: "#1C3137",
      glowA: "#10B981",
      glowB: "#6366F1",
      glowAOpacity: "0.22",
      glowBOpacity: "0.2",
      accentA: "#34D399",
      accentB: "#38BDF8",
      accentC: "#A78BFA",
      pillBg: "#13312B",
      pillText: "#A7F3D0",
      avatarRing: "#1E373E",
    },
  },
  ledger: {
    light: {
      bg: "#FAF5EA",
      frame: "#D7CAB4",
      surface: "#FAF5EA",
      surfaceStroke: "#D7CAB4",
      text: "#1B1813",
      muted: "#655947",
      faint: "#928570",
      rule: "#D7CAB4",
      grid: "#E5DBC9",
      glowA: "#FAF5EA",
      glowB: "#FAF5EA",
      glowAOpacity: "0",
      glowBOpacity: "0",
      accentA: "#B45309",
      accentB: "#166534",
      accentC: "#1E3A8A",
      pillBg: "#EFE5D2",
      pillText: "#1B1813",
      avatarRing: "#D7CAB4",
    },
    dark: {
      bg: "#14120E",
      frame: "#2E281F",
      surface: "#14120E",
      surfaceStroke: "#2E281F",
      text: "#F4EBDC",
      muted: "#B4A690",
      faint: "#7C705F",
      rule: "#2E281F",
      grid: "#282219",
      glowA: "#14120E",
      glowB: "#14120E",
      glowAOpacity: "0",
      glowBOpacity: "0",
      accentA: "#F59E0B",
      accentB: "#4ADE80",
      accentC: "#93C5FD",
      pillBg: "#29241B",
      pillText: "#F4EBDC",
      avatarRing: "#2E281F",
    },
  },
  compact: {
    light: {
      bg: "#FFFFFF",
      frame: "#D0D7DE",
      surface: "#F6F8FA",
      surfaceStroke: "#D0D7DE",
      text: "#1F2328",
      muted: "#59636E",
      faint: "#818B98",
      rule: "#D8DEE4",
      grid: "#EAEFF2",
      glowA: "#FFFFFF",
      glowB: "#FFFFFF",
      glowAOpacity: "0",
      glowBOpacity: "0",
      accentA: "#059669",
      accentB: "#0969DA",
      accentC: "#8250DF",
      pillBg: "#EFF2F5",
      pillText: "#1F2328",
      avatarRing: "#D0D7DE",
    },
    dark: {
      bg: "#0D1117",
      frame: "#30363D",
      surface: "#161B22",
      surfaceStroke: "#30363D",
      text: "#E6EDF3",
      muted: "#8D96A0",
      faint: "#6E7681",
      rule: "#21262D",
      grid: "#21262D",
      glowA: "#0D1117",
      glowB: "#0D1117",
      glowAOpacity: "0",
      glowBOpacity: "0",
      accentA: "#3FB950",
      accentB: "#58A6FF",
      accentC: "#BC8CFF",
      pillBg: "#161B22",
      pillText: "#E6EDF3",
      avatarRing: "#30363D",
    },
  },
};

function kebab(name) {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function paletteVariables(palette) {
  return Object.entries(palette)
    .map(([name, value]) => `--${kebab(name)}:${value}`)
    .join(";");
}

export function themeCss(design, theme) {
  const palettes = PALETTES[design];
  if (!palettes) throw new Error(`Unknown design: ${design}`);
  if (theme === "dark") return `svg{${paletteVariables(palettes.dark)}}`;
  if (theme === "light") return `svg{${paletteVariables(palettes.light)}}`;
  return `svg{${paletteVariables(palettes.light)}}@media (prefers-color-scheme: dark){svg{${paletteVariables(palettes.dark)}}}`;
}
