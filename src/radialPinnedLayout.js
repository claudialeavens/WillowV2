import { PETAL_NAMES } from './petalRecommendations.js';

// The central column is protected: pins use ordered side lanes, never the
// space above Feeling connected or below Peace of mind.
export function radialPinnedLayout(items, availableWidth, minimumWidth = 960, availableHeight = Infinity, mainDiameter, primaryId) {
  const mainSize = 736, pinSize = 280, gap = 100, padding = 9.6;
  const order = [[0, 5, 4], [1, 2, 3]];
  const lanes = order.map(categories => categories.flatMap(category => items.filter(item => item.petal === PETAL_NAMES[category]).map(item => ({ id:item.id, category }))));
  const step = pinSize * .456 * 2.19 + 28;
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
  if (mainDiameter != null && availableWidth >= 1000 && primaryId) {
    // Use the rendered bloom sizes to reclaim empty space between quiet pins.
    // Keep category order and the side lanes, with space around every bloom.
    const topInset = 12 * scale;
    let bottom = mainSize * scale + padding * 2 * scale;
    for (const lane of lanes) {
      const heights = lane.map(slot => pinSize * scale * (slot.id === primaryId ? 1.56 : .63));
      const gap = 24 * scale;
      const needed = heights.reduce((sum,height)=>sum+height,0) + Math.max(0,lane.length-1)*gap;
      const room = Math.max(needed, Math.min(mainSize*scale, availableHeight-topInset-12));
      const free = Math.max(0,room-needed);
      let cursor = topInset;
      lane.forEach((slot,index)=>{
        const pin = pins[slot.id];
        const center = cursor + heights[index]/2;
        pin.top = center-pin.size/2;
        cursor += heights[index]+gap+(lane.length>1 ? free/(lane.length-1) : 0);
        bottom = Math.max(bottom,center+heights[index]/2+12);
      });
    }
    return {width,height:bottom,main:{left:cx-mainSize*scale/2,top:padding*scale,size:mainSize*scale},pins};
  }
  return { width, height:naturalHeight * scale, main:{ left:cx-mainSize*scale/2,top:padding*scale,size:mainSize*scale },pins };
}

export function directPetalVine(main, index, target) {
  const angle = (index * 60 - 90) * Math.PI / 180;
  const cx = main.left + main.width / 2, cy = main.top + main.height / 2;
  const start = { x:cx+Math.cos(angle)*main.width*.456, y:cy+Math.sin(angle)*main.width*.456 };
  const tx = target.left+target.width/2, ty=target.top+target.height/2;
  const side = tx < cx ? -1 : 1;
  // Separate attachment points even when several pins belong to one petal.
  // Broad, smoothly joined cubics avoid narrow horizontal/vertical corners.
  const count = target.vineCount ?? 1;
  const order = target.vineOrder ?? 0;
  const spacing = Math.min(12, 42 / Math.max(1, count - 1)) * main.width / 736;
  start.y += (index === 0 ? order : index === 3 ? order - count + 1 : order - (count - 1) / 2) * spacing;
  const end = target.edge ?? { x:tx-side*target.width*.4,y:ty };
  const portal = { x:side < 0 ? main.left+main.width*.075 : main.left+main.width*.925, y:start.y };
  const rootHandle = Math.abs(portal.x-start.x)/3;
  const rootBend = (index === 0 ? -20 : index === 3 ? 20 : side * 6) * main.width / 736;
  const handle = Math.abs(end.x-portal.x)*.42;
  const first = { x:portal.x+side*handle, y:portal.y };
  const second = { x:end.x-side*handle, y:end.y };
  const x=(portal.x+3*first.x+3*second.x+end.x)/8;
  const y=(portal.y+3*first.y+3*second.y+end.y)/8;
  return {
    path:`M${start.x},${start.y} C${start.x+side*rootHandle},${start.y+rootBend} ${portal.x-side*rootHandle},${portal.y} ${portal.x},${portal.y} C${first.x},${first.y} ${second.x},${second.y} ${end.x},${end.y}`,
    exit:{x:portal.x,y:ty}, x,y,
    angle:Math.atan2(-portal.y-first.y+second.y+end.y,-portal.x-first.x+second.x+end.x)*180/Math.PI,
  };
}
