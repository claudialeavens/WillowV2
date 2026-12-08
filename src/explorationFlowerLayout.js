import { PETAL_NAMES } from './petalRecommendations.js';
import { PRIMARY_PIN_SCALE } from './pinnedFlowerMetrics.js';

// Concentric, evenly spaced blooms replace the overview's side lanes while a
// writing panel is open. Reserve an expanded footprint for every pin so choosing
// a different primary does not move any flower's centre.
export function explorationFlowerLayout(items, availableWidth, panelHeight = Infinity) {
  const mainSize = 736, pinSize = 280, clearance = 16;
  const pinRadius = pinSize * PRIMARY_PIN_SCALE * .52;
  const mainRadius = mainSize * .465;
  // Preserve the former fitted size as the reference for cumulative exploration sizing.
  const formerPinRadius = pinSize * PRIMARY_PIN_SCALE * .58;
  let formerRadius = mainSize / 2 + formerPinRadius + 32, formerExtent = mainSize / 2 + 32;
  const ordered = items.map(item => ({ id: item.id, category: PETAL_NAMES.indexOf(item.petal) }))
    .sort((a, b) => a.category - b.category);
  const ringCount = Math.ceil(ordered.length / 10);
  const rings = [];
  let offset = 0, radius = mainRadius + pinRadius + clearance;
  for (let ring = 0; ring < ringCount; ring++) {
    const count = Math.ceil((ordered.length - offset) / (ringCount - ring));
    const slots = ordered.slice(offset, offset + count);
    formerRadius = Math.max(formerRadius, count > 1 ? (formerPinRadius + 16) / Math.sin(Math.PI / count) : formerRadius);
    formerExtent = formerRadius + formerPinRadius + 32;
    formerRadius += formerPinRadius * 2 + 32;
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
  let extentX = mainSize / 2, extentY = mainSize / 2;
  for (const { slots, radius, rotation } of rings) slots.forEach((slot, index) => {
    const angle = rotation + index * 2 * Math.PI / slots.length;
    extentX = Math.max(extentX, Math.abs(Math.cos(angle) * radius) + pinRadius);
    extentY = Math.max(extentY, Math.abs(Math.sin(angle) * radius) + pinRadius);
  });
  const width = Math.max(1, availableWidth);
  const heightLimit = Number.isFinite(panelHeight) && panelHeight > 0 ? panelHeight : width;
  const formerDiameter = formerExtent * 2;
  const desiredScale = Math.min(1, width / formerDiameter, heightLimit / formerDiameter) * (items.length ? 1.8 : 1.2);
  // Use the sky above and below the panel instead of shrinking the whole garden
  // to the panel's height. Narrow windows still retain all blooms within width.
  const scale = Math.min(desiredScale, width / ((extentX + 12) * 2));
  const height = (extentY + 12) * 2 * scale, cx = width / 2, cy = height / 2;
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
