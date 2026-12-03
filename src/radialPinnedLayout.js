import { PETAL_NAMES } from './petalRecommendations.js';

// Category sectors never overlap. Leave room for one open pin beside quiet pins.
export function radialPinnedLayout(items, availableWidth, minimumWidth = 960) {
  const mainSize = 736, pinSize = 352, gap = 32;
  const groups = PETAL_NAMES.map(petal => items.filter(item => item.petal === petal));
  const slots = groups.flatMap((group, category) => group.map((item, index) => ({
    id: item.id, category, size: pinSize,
    angle: (category * 60 - 90 + (index - (group.length - 1) / 2) * 60 / group.length) * Math.PI / 180,
  })));
  let radius = (mainSize + pinSize) * .456 + gap;
  for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
    const delta = Math.abs(Math.atan2(Math.sin(slots[a].angle - slots[b].angle), Math.cos(slots[a].angle - slots[b].angle)));
    radius = Math.max(radius, (pinSize * .456 * 1.42 + gap) / (2 * Math.sin(delta / 2)));
  }
  const centers = slots.map(slot => ({ ...slot, x: Math.cos(slot.angle) * radius, y: Math.sin(slot.angle) * radius }));
  const leftEdge = Math.min(-mainSize / 2, ...centers.map(slot => slot.x - slot.size / 2)) - 24;
  const rightEdge = Math.max(mainSize / 2, ...centers.map(slot => slot.x + slot.size / 2)) + 24;
  const extentX = Math.max(-leftEdge, rightEdge);
  const minX = -extentX, maxX = extentX;
  const minY = Math.min(-mainSize / 2, ...centers.map(slot => slot.y - slot.size / 2)) - 24;
  const maxY = Math.max(mainSize / 2, ...centers.map(slot => slot.y + slot.size / 2)) + 24;
  const width = Math.max(minimumWidth, availableWidth);
  const scale = Math.min(1, width / (maxX - minX));
  const offsetX = (width - (maxX - minX) * scale) / 2;
  const pins = Object.fromEntries(centers.map(slot => [slot.id, {
    left: offsetX + (slot.x - slot.size / 2 - minX) * scale,
    top: (slot.y - slot.size / 2 - minY) * scale,
    size: slot.size * scale, category: slot.category,
  }]));
  return { width, height: (maxY - minY) * scale, main: { left: offsetX + (-mainSize / 2 - minX) * scale, top: (-mainSize / 2 - minY) * scale, size: mainSize * scale }, pins };

}

export function directPetalVine(main, index, target) {
  const angle = (index * 60 - 90) * Math.PI / 180;
  const cx = main.left + main.width / 2, cy = main.top + main.height / 2;
  const start = { x: cx + Math.cos(angle) * main.width * .456, y: cy + Math.sin(angle) * main.width * .456 };
  const tx = target.left + target.width / 2, ty = target.top + target.height / 2;
  const direction = Math.atan2(ty - cy, tx - cx);
  const end = target.edge ?? { x: tx - Math.cos(direction) * target.width * .43, y: ty - Math.sin(direction) * target.width * .43 };
  const distance = Math.hypot(tx - cx, ty - cy);
  const sharedRadius = distance - (target.reservedSize ?? target.width) / 2 - 8;
  const join = { x: cx + Math.cos(direction) * sharedRadius, y: cy + Math.sin(direction) * sharedRadius };
  const handle = Math.hypot(join.x - start.x, join.y - start.y) * .34;
  const first = { x: start.x + Math.cos(angle) * handle - Math.sin(angle) * handle * .12, y: start.y + Math.sin(angle) * handle + Math.cos(angle) * handle * .12 };
  const second = { x: join.x - Math.cos(direction) * handle, y: join.y - Math.sin(direction) * handle };
  const tail = Math.hypot(end.x - join.x, end.y - join.y) / 3;
  const x = (start.x + 3 * first.x + 3 * second.x + join.x) / 8;
  const y = (start.y + 3 * first.y + 3 * second.y + join.y) / 8;
  return { path: `M${start.x},${start.y} C${first.x},${first.y} ${second.x},${second.y} ${join.x},${join.y} C${join.x + Math.cos(direction) * tail},${join.y + Math.sin(direction) * tail} ${end.x - Math.cos(direction) * tail},${end.y - Math.sin(direction) * tail} ${end.x},${end.y}`, exit: {x:cx,y:cy}, x, y, angle: Math.atan2(-start.y - first.y + second.y + join.y, -start.x - first.x + second.x + join.x) * 180 / Math.PI };

}
