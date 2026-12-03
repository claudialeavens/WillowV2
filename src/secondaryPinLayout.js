const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const overlaps = (a, b) => a.left < b.left + b.width + 12 && a.left + a.width + 12 > b.left && a.top < b.top + b.height + 12 && a.top + a.height + 12 > b.top;

export function layoutSecondaryPins(main, bounds, clusters, obstacles) {
  const center = { x: main.left + main.width / 2, y: main.top + main.height / 2 };
  const occupied = [...obstacles];
  const positions = {};
  for (const cluster of clusters) {
    const angle = (cluster.index * 60 - 90) * Math.PI / 180;
    const radius = main.width * .46 + Math.max(cluster.width, cluster.height) / 2 + 24;
    const minimumRadius = main.width * .43 + Math.max(cluster.width, cluster.height) / 2 + 8;
    let best;
    const consider = (left, top, score) => {
      const rect = { left: clamp(left, 4, bounds.width - cluster.width - 4), top: clamp(top, 4, bounds.height - cluster.height - 4), width: cluster.width, height: cluster.height };
      const distance = Math.hypot(rect.left + rect.width / 2 - center.x, rect.top + rect.height / 2 - center.y);
      if (distance < minimumRadius || occupied.some(other => overlaps(rect, other))) return;
      if (!best || score < best.score) best = { rect, score };
    };
    for (const extra of [0, 32, 64, 96, 128, 192]) for (const offset of [0, -12, 12, -24, 24, -36, 36, -48, 48, -60, 60, -75, 75, -90, 90, 180]) {
      const direction = angle + offset * Math.PI / 180;
      consider(center.x + Math.cos(direction) * (radius + extra) - cluster.width / 2, center.y + Math.sin(direction) * (radius + extra) - cluster.height / 2, Math.abs(offset) * 2 + extra * .4);
    }
    // Use remaining clear space when another large flower occupies the ideal side.
    if (!best) for (let top = 4; top <= bounds.height - cluster.height; top += 24) for (let left = 4; left <= bounds.width - cluster.width; left += 24) {
      consider(left, top, Math.hypot(left + cluster.width / 2 - center.x - Math.cos(angle) * radius, top + cluster.height / 2 - center.y - Math.sin(angle) * radius));
    }
    const rect = best?.rect ?? { left: clamp(center.x + Math.cos(angle) * radius - cluster.width / 2, 4, bounds.width - cluster.width - 4), top: clamp(center.y + Math.sin(angle) * radius - cluster.height / 2, 4, bounds.height - cluster.height - 4), width: cluster.width, height: cluster.height };
    positions[cluster.index] = { left: rect.left, top: rect.top };
    occupied.push(rect);
  }
  return positions;
}
