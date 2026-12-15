// Formatting primitives shared by the SVG and JSON layers.

export function formatNumber(value) {
  const number = Math.round(Number(value) || 0);
  return String(number).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatCompact(value) {
  const number = Number(value) || 0;
  const abs = Math.abs(number);
  if (abs >= 1_000_000_000_000) return `${trimZero((number / 1_000_000_000_000).toFixed(1))}T`;
  if (abs >= 1_000_000_000) return `${trimZero((number / 1_000_000_000).toFixed(1))}B`;
  if (abs >= 1_000_000) return `${trimZero((number / 1_000_000).toFixed(1))}M`;
  if (abs >= 1_000) return `${trimZero((number / 1_000).toFixed(1))}K`;
  return String(Math.round(number));
}

export function formatCurrencyCents(cents) {
  const value = Math.round(Number(cents) || 0);
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return remainder === 0 ? `${sign}$${formatNumber(dollars)}` : `${sign}$${formatNumber(dollars)}.${String(remainder).padStart(2, "0")}`;
}

function trimZero(value) {
  return value.endsWith(".0") ? value.slice(0, -2) : value;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonth(ym) {
  if (typeof ym !== "string" || ym.length < 7) return "";
  const [year, month] = ym.split("-").map(Number);
  return `${MONTH_NAMES[month - 1] || ""} ${year}`;
}

export function formatDate(iso) {
  if (typeof iso !== "string" || iso.length < 10) return "";
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${day} ${MONTH_NAMES[month - 1] || ""} ${year}`;
}

export function yearOf(ym) {
  return typeof ym === "string" && ym.length >= 4 ? ym.slice(0, 4) : "";
}

export function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

// Pick a font size that keeps a string inside the given pixel width.
// The factors approximate the average advance width in bold sans and serif faces.
export function fitFontSize(text, maxWidth, base, options = {}) {
  const { min = 18, factor = 0.6 } = options;
  const length = String(text).length;
  if (!length) return base;
  return Math.max(min, Math.min(base, Math.floor(maxWidth / (length * factor))));
}
