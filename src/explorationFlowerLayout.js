import { PETAL_NAMES } from './petalRecommendations.js';
import { PRIMARY_PIN_SCALE } from './pinnedFlowerMetrics.js';

// Concentric, evenly spaced blooms replace the overview's side lanes while a
// writing panel is open. Reserve an expanded footprint for every pin so choosing
// a different primary does not move any flower's centre.
export function explorationFlowerLayout(items, availableWidth, panelHeight = Infinity) {
  const mainSize = 736, pinSize = 280, clearance = 32;
  const pinRadius = pinSize * PRIMARY_PIN_SCALE * .58;
  const ordered = items.map(item => ({ id: item.id, category: PETAL_NAMES.indexOf(item.petal) }))
    .sort((a, b) => a.category - b.category);
  const ringCount = Math.ceil(ordered.length / 10);
  const rings = [];
  let offset = 0, radius = mainSize / 2 + pinRadius + clearance;
  for (let ring = 0; ring < ringCount; ring++) {
    const count = Math.ceil((ordered.length - offset) / (ringCount - ring));
    const slots = ordered.slice(offset, offset + count);
    radius = Math.max(radius, count > 1 ? (pinRadius + clearance / 2) / Math.sin(Math.PI / count) : radius);
    // Keep categories in clockwise order and rotate the whole ring toward their
    // source petals, rather than shuffling blooms or crossing category branches.
    let rotation = -Math.PI / 2, best = Infinity;
    for (let sample = 0; sample < 120; sample++) {
      const candidate = sample * Math.PI / 60;
      const cost = slots.reduce((sum, slot, index) => {
        const difference = candidate + index * 2 * Math.PI / count - (slot.category * Math.PI / 3 - Math.PI / 2);
        return sum + Math.atan2(Math.sin(difference), Math.cos(difference)) ** 2;
      }, 0);
      if (cost < best) { best = cost; rotation = candidate; }
    }
    rings.push({ slots, radius, rotation });
    offset += count;
    radius += pinRadius * 2 + clearance;
  }
  const extent = rings.length ? rings.at(-1).radius + pinRadius + clearance : mainSize / 2 + clearance;
  const diameter = extent * 2;
  const width = Math.max(1, availableWidth);
  const heightLimit = Number.isFinite(panelHeight) && panelHeight > 0 ? panelHeight : width;
  const scale = Math.min(1, width / diameter, heightLimit / diameter);
  const height = diameter * scale, cx = width / 2, cy = height / 2;
  const pins = {};
  for (const { slots, radius, rotation } of rings) slots.forEach((slot, index) => {
    const angle = rotation + index * 2 * Math.PI / slots.length;
    const size = pinSize * scale;
    pins[slot.id] = { category: slot.category, size,
      left: cx + Math.cos(angle) * radius * scale - size / 2,
      top: cy + Math.sin(angle) * radius * scale - size / 2 };
  });
  return { width, height, main: { left: cx - mainSize * scale / 2, top: cy - mainSize * scale / 2, size: mainSize * scale }, pins, packed: true };
}
