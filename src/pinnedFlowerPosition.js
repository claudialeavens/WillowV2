// Expand around the saved centre, shifting only enough to keep nearby pins usable.
export function pinnedFlowerPosition(center, size, bounds, obstacles = []) {
  const clamp = (value, maximum) => Math.max(0, Math.min(maximum, value));
  let best;
  for (const distance of [0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240]) {
    for (let step = 0; step < (distance ? 16 : 1); step++) {
      const angle = step * Math.PI / 8;
      const left = clamp(center.x - size / 2 + Math.cos(angle) * distance, bounds.width - size);
      const top = clamp(center.y - size / 2 + Math.sin(angle) * distance, bounds.height - size);
      const overlap = obstacles.reduce((total, rect) => total + Math.max(0, Math.min(left + size + 8, rect.left + rect.width) - Math.max(left - 8, rect.left)) * Math.max(0, Math.min(top + size + 8, rect.top + rect.height) - Math.max(top - 8, rect.top)), 0);
      const score = overlap * 100 + Math.hypot(left + size / 2 - center.x, top + size / 2 - center.y);
      if (!best || score < best.score) best = { left, top, width: size, score };
    }
  }
  return { left: best.left, top: best.top, width: best.width };
}
