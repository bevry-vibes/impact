// Series helpers shared by the sync script and the SVG renderer.

export function numericValues(series, key) {
  if (!Array.isArray(series)) return [];
  return series.map((point) => Number(point?.[key]) || 0);
}

// Build the SVG geometry for an area chart within the given box.
// The baseline sits at the bottom of the box and the maximum value gets headroom.
export function chartGeometry(values, box, options = {}) {
  const { headroom = 0, min = 0 } = options;
  const { x, y, width, height } = box;
  if (!Array.isArray(values) || values.length === 0 || width <= 0 || height <= 0) return null;
  const rawMax = Math.max(...values);
  const rawMin = Math.min(...values);
  const top = Math.max(min, rawMin);
  const span = Math.max(rawMax - top, 1);
  const max = rawMax + span * headroom;
  const range = Math.max(max - top, 1);
  const n = values.length;
  const xAt = (index) => x + (n === 1 ? width : (index / (n - 1)) * width);
  const yAt = (value) => y + height - ((value - top) / range) * height;
  const points = values.map((value, index) => [xAt(index), yAt(value)]);
  const line = points
    .map(([px, py], index) => `${index === 0 ? "M" : "L"}${px.toFixed(2)} ${py.toFixed(2)}`)
    .join(" ");
  const baseline = y + height;
  const area = `${line} L${(x + width).toFixed(2)} ${baseline.toFixed(2)} L${x.toFixed(2)} ${baseline.toFixed(2)} Z`;
  return {
    line,
    area,
    baseline,
    points,
    last: points[points.length - 1],
    max,
    top,
  };
}

// Return about `count` evenly spaced year labels across the series.
export function yearTicks(series, count = 2) {
  if (!Array.isArray(series) || series.length === 0) return [];
  const first = String(series[0]?.month || "").slice(0, 4);
  const last = String(series[series.length - 1]?.month || "").slice(0, 4);
  if (first === last) return [first];
  if (count <= 2) return [first, last];
  const startYear = Number(first);
  const endYear = Number(last);
  const ticks = [];
  for (let index = 0; index < count; index += 1) {
    const year = Math.round(startYear + ((endYear - startYear) * index) / (count - 1));
    if (ticks[ticks.length - 1] !== String(year)) ticks.push(String(year));
  }
  return ticks;
}

// A stacked horizontal bar geometry for a list of { value } entries inside a box.
export function stackedBarGeometry(items, box, gap = 2) {
  const total = items.reduce((sum, item) => sum + Math.max(0, Number(item.value) || 0), 0);
  if (total <= 0) return [];
  const { x, y, width, height } = box;
  const usable = width - gap * Math.max(0, items.length - 1);
  const segments = [];
  let cursor = x;
  for (const item of items) {
    const segmentWidth = (Math.max(0, Number(item.value) || 0) / total) * usable;
    if (segmentWidth > 0) {
      segments.push({ ...item, x: cursor, y, width: segmentWidth, height });
      cursor += segmentWidth + gap;
    }
  }
  return segments;
}
