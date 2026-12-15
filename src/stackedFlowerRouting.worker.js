import { packedFlowerStems } from './packedFlowerStems.js';
import { paintStem } from './botanicalStem.js';

// Keep the garden and its controls responsive while searching tight passages.
self.onmessage = ({ data: { main, geometry, bounds, scale } }) => {
  const stems = packedFlowerStems(main, geometry, bounds, scale);
  self.postMessage(stems.map(stem => ({
    key: stem.key,
    budId: stem.budId,
    curves: stem.curves,
    painted: paintStem(stem, scale),
  })));
};
