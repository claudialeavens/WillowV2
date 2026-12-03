import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutSecondaryPins } from '../src/secondaryPinLayout.js';
test('secondary pins occupy clear space around their categories without overlapping the primary flower', () => {
  const main = { left: 500, top: 20, width: 736, height: 736 };
  const obstacle = { left: 60, top: 30, width: 416, height: 416 };
  const clusters = [0,1,2,3,4,5].map(index => ({ index, width: 144, height: 144 }));
  const positions = layoutSecondaryPins(main, { width: 1740, height: 904 }, clusters, [obstacle]);
  for (const index of [0,1,2,3,4,5]) {
    const pin = positions[index];
    assert.ok(pin.left >= 0 && pin.left + 144 <= 1740);
    assert.ok(pin.top >= 0 && pin.top + 144 <= 904);
    assert.ok(pin.left >= obstacle.left + obstacle.width || pin.top >= obstacle.top + obstacle.height || pin.left + 144 <= obstacle.left || pin.top + 144 <= obstacle.top);
  }
  assert.ok(positions[1].left > main.left + main.width / 2);
  assert.ok(positions[4].left < main.left + main.width / 2);
});
