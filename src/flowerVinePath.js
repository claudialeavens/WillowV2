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
  const middle = point(center, radius, angle + turn / 2);
  const end = target.isPanel
    ? { x: target.left > center.x ? target.left : target.left + target.width, y: Math.max(target.top + 40, Math.min(start.y, target.top + target.height - 40)) }
    : target.edge ?? point(targetCenter, target.width * .35, direction + Math.PI);
  const arc = Math.abs(turn) > .001 ? ` A${radius},${radius} 0 0 ${turn > 0 ? 1 : 0} ${coords(exit)}` : '';
  let tail;
  if (arch) {
    const top = Math.min(workPanel.top - 30, exit.y);
    const left = workPanel.left - 16;
    const right = workPanel.left + workPanel.width + 16;
    tail = ` C${right},${top} ${right},${top} ${(left + right) / 2},${top} C${left},${top} ${left},${top} ${left},${top + 32} L${left},${Math.max(top + 32, end.y - 32)} Q${left},${end.y} ${coords(end)}`;
  } else {
    const distance = Math.hypot(end.x - exit.x, end.y - exit.y);
    const heading = Math.atan2(end.y - exit.y, end.x - exit.x);
    const control = point(exit, distance * .5, heading);
    tail = ` Q${coords(control)} ${coords(end)}`;
  }
  return {
    path: `M${coords(start)} L${coords(outer)}${arc}${tail}`,
    exit,
    x: middle.x, y: middle.y,
    angle: (angle + turn / 2) * 180 / Math.PI + (turn < 0 ? -90 : 90),
  };
}
