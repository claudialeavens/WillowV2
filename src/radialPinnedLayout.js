import { PETAL_NAMES } from './petalRecommendations.js';

// The central column is protected: pins use ordered side lanes, never the
// space above Feeling connected or below Peace of mind.
export function radialPinnedLayout(items, availableWidth, minimumWidth = 960, availableHeight = Infinity, mainDiameter) {
  const mainSize = 736, pinSize = 280, gap = 60, padding = 9.6;
  const order = [[0, 5, 4], [1, 2, 3]];
  const lanes = order.map(categories => categories.flatMap(category => items.filter(item => item.petal === PETAL_NAMES[category]).map(item => ({ id:item.id, category }))));
  const step = pinSize * .456 * 1.42 + 28;
  const rows = Math.max(...lanes.map(lane => lane.length), 1);
  const laneHeight = (rows - 1) * step + pinSize;
  const naturalHeight = Math.max(mainSize, laneHeight) + padding * 2;
  const naturalWidth = mainSize + (items.length ? (pinSize + gap) * 2 : 0) + padding * 2;
  let width = Math.max(minimumWidth, availableWidth);
  const fittedScale = Math.max(.1, Math.min(1, width / naturalWidth, Math.max(160, availableHeight) / naturalHeight, Math.max(200, availableWidth - 24) / mainSize));
  // Overview tabs share the same main-flower diameter. Pins may extend
  // sideways instead of shrinking the main flower as more pins are added.
  const scale = mainDiameter == null ? fittedScale : mainDiameter / mainSize;
  if (mainDiameter != null) width = Math.max(width, naturalWidth * scale);
  const cx = width / 2;
  const pins = {};
  lanes.forEach((lane, side) => lane.forEach((slot, index) => {
    // Spread sparse lanes through the main flower's height, and add room only
    // when more pins require it. The layout never depends on the primary pin.
    const span = Math.max(mainSize - pinSize, (lane.length - 1) * step);
    const y = padding + pinSize / 2 + (lane.length > 1 ? index * span / (lane.length - 1) : slot.category === 0 || slot.category === 1 ? 0 : slot.category === 3 || slot.category === 4 ? span : span / 2);
    pins[slot.id] = { left: cx + (side ? mainSize / 2 + gap : -mainSize / 2 - gap - pinSize) * scale, top:(y - pinSize / 2) * scale, size:pinSize * scale, category:slot.category };
  }));
  return { width, height:naturalHeight * scale, main:{ left:cx-mainSize*scale/2,top:padding*scale,size:mainSize*scale },pins };
}

export function directPetalVine(main, index, target) {
  const angle = (index * 60 - 90) * Math.PI / 180;
  const cx = main.left + main.width / 2, cy = main.top + main.height / 2;
  const start = { x:cx+Math.cos(angle)*main.width*.456, y:cy+Math.sin(angle)*main.width*.456 };
  const tx = target.left+target.width/2, ty=target.top+target.height/2;
  const side = tx < cx ? -1 : 1;
  const portal = { x:side < 0 ? main.left-main.width*24/736 : main.left+main.width+main.width*24/736, y:start.y };
  const reserved = target.reservedSize ?? target.width;
  const join = { x:tx-side*(reserved/2+8*main.width/736), y:ty };
  const end = target.edge ?? { x:tx-side*target.width*.4,y:ty };
  const rootHandle = Math.abs(portal.x-start.x)/3;
  const rootBend = main.width*(index===0?-18:index===3?18:side*4)/736;
  const channelHandle = Math.abs(join.x-portal.x)*.4;
  const tailHandle = Math.abs(end.x-join.x)/3;
  const first = {x:portal.x+side*channelHandle,y:portal.y};
  const second = {x:join.x-side*channelHandle,y:join.y};
  const x=(portal.x+3*first.x+3*second.x+join.x)/8;
  const y=(portal.y+3*first.y+3*second.y+join.y)/8;
  return {
    path:`M${start.x},${start.y} C${start.x+side*rootHandle},${start.y+rootBend} ${portal.x-side*rootHandle},${portal.y} ${portal.x},${portal.y} C${first.x},${first.y} ${second.x},${second.y} ${join.x},${join.y} C${join.x+side*tailHandle},${join.y} ${end.x-side*tailHandle},${end.y} ${end.x},${end.y}`,
    exit:{x:portal.x,y:ty}, x,y,angle:Math.atan2(-portal.y-first.y+second.y+join.y,-portal.x-first.x+second.x+join.x)*180/Math.PI,
  };
}
