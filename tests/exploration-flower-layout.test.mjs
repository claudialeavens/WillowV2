import test from 'node:test';
import assert from 'node:assert/strict';
import { explorationFlowerLayout } from '../src/explorationFlowerLayout.js';
import { PRIMARY_PIN_SCALE } from '../src/pinnedFlowerMetrics.js';
const categories = ['Feeling connected', 'Energy & vitality', 'Joy & enjoyment', 'Peace of mind', 'Meaning & purpose', 'Managing everyday life'];
const items = count => Array.from({ length: count }, (_, index) => ({ id: `pin${index}`, petal: categories[index % 6] }));
test('exploration pins occupy all four sides and the main flower is vertically centred', () => {
  const layout = explorationFlowerLayout(items(8), 1100, 850);
  const cx = layout.main.left + layout.main.size / 2, cy = layout.main.top + layout.main.size / 2;
  assert.equal(cx, layout.width / 2);
  assert.equal(cy, layout.height / 2);
  const centres = Object.values(layout.pins).map(pin => ({ x: pin.left + pin.size / 2, y: pin.top + pin.size / 2 }));
  for (const direction of [point => point.x < cx - layout.main.size / 2, point => point.x > cx + layout.main.size / 2, point => point.y < cy - layout.main.size / 2, point => point.y > cy + layout.main.size / 2]) assert.ok(centres.some(direction));
  const radii = centres.map(point => Math.hypot(point.x - cx, point.y - cy));
  assert.ok(Math.max(...radii) - Math.min(...radii) < .001);
});
test('enlarged layout retains width and collision clearance for every expanded pin', () => {
  for (const count of [0, 1, 2, 8, 12, 24]) for (const width of [150, 700, 1200]) {
    const layout = explorationFlowerLayout(items(count), width, 740);
    assert.equal(layout.width, width);
    const pins = Object.values(layout.pins);
    for (const pin of pins) {
      const x = pin.left + pin.size / 2, y = pin.top + pin.size / 2, radius = pin.size * PRIMARY_PIN_SCALE * .52;
      assert.ok(x - radius >= -.001 && x + radius <= width + .001);
      assert.ok(y - radius >= -.001 && y + radius <= layout.height + .001);
      assert.ok(Math.hypot(x - width / 2, y - layout.height / 2) >= layout.main.size * .465 + radius);
      for (const other of pins) if (pin !== other) assert.ok(Math.hypot(x - other.left - other.size / 2, y - other.top - other.size / 2) >= radius + other.size * PRIMARY_PIN_SCALE * .52 - .001);
    }
  }
});


test('the garden applies the additional 120% to the enlarged exploration flowers when width permits', () => {
  const layout = explorationFlowerLayout(items(8), 1600, 800);
  const formerMainSize = 341.2602146230002;
  assert.ok(Math.abs(layout.main.size / formerMainSize - 1.8) < .000001);
  assert.ok(layout.height > 800, 'Garden uses sky outside the panel height');
  for (const pin of Object.values(layout.pins)) assert.ok(Math.abs(pin.size / layout.main.size - 280 / 736) < .000001);
});
