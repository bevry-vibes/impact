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
      // Aubergine Dusk — matches the public site's dark theme tokens.
      bg: "#131019",
      frame: "#443A55",
      surface: "#1C1726",
      surfaceStroke: "#443A55",
      text: "#F5F0F8",
      muted: "#ACA1B8",
      faint: "#8A7F9A",
      rule: "#2F283B",
      grid: "#2F283B",
      glowA: "#62D5A2",
      glowB: "#8FB4FF",
      glowAOpacity: "0.16",
      glowBOpacity: "0.14",
      accentA: "#62D5A2",
      accentB: "#8FB4FF",
      accentC: "#D2A2FF",
      pillBg: "#163528",
      pillText: "#F5F0F8",
      avatarRing: "#443A55",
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
      // Aubergine Dusk — matches the public site's dark theme tokens.
      bg: "#131019",
      frame: "#443A55",
      surface: "#131019",
      surfaceStroke: "#443A55",
      text: "#F5F0F8",
      muted: "#ACA1B8",
      faint: "#8A7F9A",
      rule: "#2F283B",
      grid: "#2F283B",
      glowA: "#131019",
      glowB: "#131019",
      glowAOpacity: "0",
      glowBOpacity: "0",
      accentA: "#62D5A2",
      accentB: "#8FB4FF",
      accentC: "#D2A2FF",
      pillBg: "#163528",
      pillText: "#F5F0F8",
      avatarRing: "#443A55",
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
      // Aubergine Dusk — matches the public site's dark theme tokens.
      bg: "#131019",
      frame: "#443A55",
      surface: "#1C1726",
      surfaceStroke: "#443A55",
      text: "#F5F0F8",
      muted: "#ACA1B8",
      faint: "#8A7F9A",
      rule: "#2F283B",
      grid: "#2F283B",
      glowA: "#131019",
      glowB: "#131019",
      glowAOpacity: "0",
      glowBOpacity: "0",
      accentA: "#62D5A2",
      accentB: "#8FB4FF",
      accentC: "#D2A2FF",
      pillBg: "#163528",
      pillText: "#F5F0F8",
      avatarRing: "#443A55",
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
