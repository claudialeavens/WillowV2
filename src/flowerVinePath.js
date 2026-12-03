const point = (center, radius, angle) => ({ x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) });
const coords = p => `${p.x},${p.y}`;

// Leave the selected petal at its tip, then curve around the flower's outline.
// This keeps the connection away from the other petals and their labels.
export function flowerVinePath(main, index, target, workPanel) {
  const center = { x: main.left + main.width / 2, y: main.top + main.height / 2 };
  const angle = (index * 60 - 90) * Math.PI / 180;
  const radius = main.width * .48 + 12;
  const start = point(center, main.width * .456, angle);
  const outer = point(center, radius, angle);
  const targetCenter = { x: target.left + target.width / 2, y: target.top + target.height / 2 };
  const direction = Math.atan2(targetCenter.y - center.y, targetCenter.x - center.x);
  const arch = workPanel && target.left + target.width <= workPanel.left && main.left >= workPanel.left + workPanel.width;
  const exitAngle = arch ? -Math.PI / 2 : direction;
  let turn = Math.atan2(Math.sin(exitAngle - angle), Math.cos(exitAngle - angle));
  if (!target.isPanel && !arch) {
    const fullTurn = turn;
    for (let step = 1; step <= 48; step++) {
      const sample = point(center, radius, angle + fullTurn * step / 48);
      if (Math.hypot(sample.x - targetCenter.x, sample.y - targetCenter.y) < target.width * .5 + 12) {
        turn = fullTurn * (step - 1) / 48; break;
      }
    }
  }
  const exit = point(center, radius, angle + turn);
  const end = target.isPanel
    ? { x: target.left > center.x ? target.left : target.left + target.width, y: Math.max(target.top + 40, Math.min(start.y, target.top + target.height - 40)) }
    : target.edge ?? point(targetCenter, target.width * .35, direction + Math.PI);
  const segments = [];
  let cursor = start;
  const curve = (first, second, endPoint) => {
    segments.push({ start: cursor, first, second, end: endPoint });
    cursor = endPoint;
  };
  const sign = Math.sign(turn) || 1;
  const tangent = a => ({ x: -Math.sin(a) * sign, y: Math.cos(a) * sign });
  const offset = (p, vector, distance) => ({ x: p.x + vector.x * distance, y: p.y + vector.y * distance });
  let exitTangent;
  if (Math.abs(turn) > .001) {
    // A soft outward bend joins the circular route with a matching tangent.
    const lead = sign * Math.min(Math.abs(turn) / 2, .24);
    const entry = point(center, radius, angle + lead);
    const handle = Math.max(4, Math.hypot(entry.x - start.x, entry.y - start.y) * .45);
    curve(point(start, handle, angle), offset(entry, tangent(angle + lead), -handle), entry);
    const remaining = turn - lead;
    const count = Math.max(1, Math.ceil(Math.abs(remaining) / (Math.PI / 4)));
    const step = remaining / count;
    for (let index = 0; index < count; index++) {
      const fromAngle = angle + lead + step * index;
      const toAngle = fromAngle + step;
      const length = 4 / 3 * Math.tan(Math.abs(step) / 4) * radius;
      const next = point(center, radius, toAngle);
      curve(offset(cursor, tangent(fromAngle), length), offset(next, tangent(toAngle), -length), next);
    }
    exitTangent = tangent(angle + turn);
  } else {
    // Direct connections use the same gentle cubic shape without a detour.
    const handle = Math.max(4, (radius - main.width * .456) / 3);
    curve(point(start, handle, angle), point(outer, -handle, angle), outer);
    exitTangent = { x: Math.cos(angle), y: Math.sin(angle) };
  }
  if (arch) {
    const top = Math.min(workPanel.top - 40, exit.y - 40);
    const left = workPanel.left - 24;
    const right = workPanel.left + workPanel.width + 24;
    const middleTop = { x: (left + right) / 2, y: top };
    curve(offset(cursor, exitTangent, 60), { x: middleTop.x + 100, y: top }, middleTop);
    const corner = { x: left, y: top + 40 };
    curve({ x: middleTop.x - 100, y: top }, { x: left, y: top }, corner);
    const lower = { x: left, y: Math.max(corner.y + 12, end.y - 48) };
    const length = (lower.y - corner.y) / 3;
    curve({ x: left, y: corner.y + length }, { x: left, y: lower.y - length }, lower);
    curve({ x: left, y: lower.y + 32 }, { x: end.x + Math.min(64, Math.abs(left - end.x) / 2), y: end.y }, end);
  } else {
    const distance = Math.hypot(end.x - cursor.x, end.y - cursor.y);
    const handle = Math.max(4, Math.min(distance * .4, 90));
    const heading = Math.atan2(end.y - cursor.y, end.x - cursor.x);
    curve(offset(cursor, exitTangent, handle), point(end, -handle, heading), end);
  }
  // Place leaves on the actual curve, aligned with its direction.
  const leaf = segments[Math.floor(segments.length / 2)];
  const x = (leaf.start.x + 3 * leaf.first.x + 3 * leaf.second.x + leaf.end.x) / 8;
  const y = (leaf.start.y + 3 * leaf.first.y + 3 * leaf.second.y + leaf.end.y) / 8;
  const dx = -leaf.start.x - leaf.first.x + leaf.second.x + leaf.end.x;
  const dy = -leaf.start.y - leaf.first.y + leaf.second.y + leaf.end.y;
  return {
    path: `M${coords(start)}${segments.map(segment => ` C${coords(segment.first)} ${coords(segment.second)} ${coords(segment.end)}`).join('')}`,
    exit, x, y, angle: Math.atan2(dy, dx) * 180 / Math.PI,
  };
}
