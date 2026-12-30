export const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Frame one landscape continuously between a panorama and a narrow crop.
// Keep the stupa anchored in page coordinates as its canvas changes width.
export function camera(aspect: number) {
  const t = Math.max(0, Math.min(1, (1.6 - aspect) / (1.6 - 0.46)));
  const portrait = t * t * (3 - 2 * t);
  const blend = (a: number, b: number) => a + (b - a) * portrait;
  const lens = blend(0.76, 0.471);
  const foreground = blend(0.6, 1);
  return {
    portrait,
    foreground,
    // Keep approximately the same number of dots across each landmark.
    rows: 110 / lens,
    lens,
    horizon: blend(0.585, 0.56),
    shore: blend(0.553, 0.54),
    boston: { height: 47, center: blend(0.204, 0.31), depth: 0 },
    nepal: { height: blend(47, 72), center: 1 - blend(0.222, 0.16) / foreground, depth: -112 },
    mountains: { center: blend(0.63, 0.73), scale: blend(0.76, 0.68) },
    arc: (x: number) =>
      blend(0.905 - 0.11 * (2 * x - 1) ** 2, 0.885 - 0.085 * Math.min(1.5, (4 * x - 2) ** 2)),
  };
}
