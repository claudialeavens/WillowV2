// Expand around the saved centre, shifting only enough to keep nearby pins usable.
export function pinnedFlowerPosition(center, size, bounds, obstacles = [], main = null) {
  const clamp = (value, maximum) => Math.max(0, Math.min(maximum, value));
  let best;
  const separation = main ? (main.width + size) * .456 + 24 : 0;
  const mainCenter = main && { x: main.left + main.width / 2, y: main.top + main.height / 2 };
  const desired = { left: center.x - size / 2, top: center.y - size / 2, width: size };
  const clear = obstacles.every(rect => desired.left + size + 8 <= rect.left || desired.left - 8 >= rect.left + rect.width || desired.top + size + 8 <= rect.top || desired.top - 8 >= rect.top + rect.height);
  const clearMain = !mainCenter || Math.hypot(center.x - mainCenter.x, center.y - mainCenter.y) >= separation;
  if (clear && clearMain && desired.left >= 0 && desired.left + size <= bounds.width && desired.top >= -32 && desired.top + size <= bounds.height + 32) return desired;
  for (const distance of [0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 288, 336, 384, 432, 480, 576, 672, 768]) {
    for (let step = 0; step < (distance ? 16 : 1); step++) {
      const angle = step * Math.PI / 8;
      const left = clamp(center.x - size / 2 + Math.cos(angle) * distance, bounds.width - size);
      const top = clamp(center.y - size / 2 + Math.sin(angle) * distance, bounds.height - size);
      if (mainCenter && Math.hypot(left + size / 2 - mainCenter.x, top + size / 2 - mainCenter.y) < separation) continue;
      const overlap = obstacles.reduce((total, rect) => total + Math.max(0, Math.min(left + size + 8, rect.left + rect.width) - Math.max(left - 8, rect.left)) * Math.max(0, Math.min(top + size + 8, rect.top + rect.height) - Math.max(top - 8, rect.top)), 0);
      const score = overlap * 100 + Math.hypot(left + size / 2 - center.x, top + size / 2 - center.y);
      if (!best || score < best.score) best = { left, top, width: size, score };
    }
  }
  if (!best) {
    // A narrow stage may need another row; never trade the gap for overlap.
    best = { left: clamp(center.x - size / 2, bounds.width - size), top: Math.max(main ? main.top + main.height : 0, ...obstacles.map(rect => rect.top + rect.height)) + 24, width: size };
  }
  return { left: best.left, top: best.top, width: best.width };
}
