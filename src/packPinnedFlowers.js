import { wheelOutline, wheelClearance } from './gardenGeometry.js';

// Every centre reserves its open bloom and toolbar. Only one flower opens
// at a time, so neighbours need clearance for one open and one quiet bloom.
export function packPinnedFlowers(items, main, width, previous, visibleHeight, header) {
  const scale = main.size / 736;
  const slot = 280 * scale, gap = 22 * scale, inset = 8 * scale;
  const half=slot*1.56/2;
  const radius=half*.95;
  const quietRadius=slot*.63*1.06/2;
  const toolbarWidth=Math.min(half*2,152), toolbarHeight=Math.min(half*2,80);
  const controlsAt=(x,y)=>({left:x+half-toolbarWidth,right:x+half,
    top:y-half,bottom:y-half+toolbarHeight});
  const clearsControls=(x,y,box)=>{
    const dx=Math.max(box.left-x,0,x-box.right);
    const dy=Math.max(box.top-y,0,y-box.bottom);
    return dx*dx+dy*dy >= (quietRadius+gap)**2;
  };
  const center = { x:main.left + main.size / 2, y:main.top + main.size / 2 };
  const wheel = { ...center, radius:main.size * .456 };

  const rise = header?.rise || 0;
  const hull = wheelOutline(center,wheel.radius);
  const step = Math.max(6, 12 * scale);
  const prior = previous?.width === width && previous.main.size === main.size && previous.rise===rise ? previous.pins : {};
  if(previous?.reservesExpansion && previous.width===width &&
    previous.main.size===main.size && previous.main.left===main.left && previous.main.top===main.top &&
    previous.rise===rise && previous.visibleHeight===visibleHeight &&
    previous.headerLeft===header?.left && previous.headerRight===header?.right &&
    Object.keys(previous.pins).length===items.length &&
    items.every(item=>previous.pins[item.id]?.category===item.category)) return previous;
  const depth = new Map();
  const rounds = items.map(item=>{
    const ring = depth.get(item.category) || 0;
    depth.set(item.category,ring+1);
    return {...item,ring};
  });
  const sorted = rounds.sort((a,b) =>
    Number(!!prior[b.id]) - Number(!!prior[a.id]) || a.ring-b.ring);
  // The top and bottom petals can grow either way. Try both orientations
  // before committing a large bloom to space another category may need.
  function trial(topSide,bottomSide,order) {
    const placed = [], pins = {};

    let height = main.top + main.size + inset;
    const preferences = new Map();
    for (const item of order) {
      const angle = (item.category * 60 - 90) * Math.PI / 180;
      const parent = { x:center.x + wheel.radius * Math.cos(angle), y:center.y + wheel.radius * Math.sin(angle) };
      const side = item.category===0 ? topSide : item.category===3 ? bottomSide : Math.sign(Math.cos(angle));
      const old = prior[item.id];
      const anchor = old && { x:old.left + slot / 2, y:old.top + slot / 2 };
      function preference(x,y) {
        const proximity = Math.hypot(x-parent.x,y-parent.y);
        const stemSpace = half + 75*scale;
        const motion = anchor ? Math.hypot(x-anchor.x,y-anchor.y) : 0;
        const across = Math.max(0,(center.x-x)*side);
        const clipped = Math.max(0,y+half+inset-visibleHeight);
        return clipped*4 + 2*across + proximity + Math.max(0,stemSpace-proximity)*2.5 + motion*1.65;
      }
      preferences.set(item.id,preference);
      let best;
      function consider(x,y) {
        if (x < half+inset || x > width-half-inset || y < half+inset-rise) return;
        if (y-half<inset && x+half+gap>header?.left && x-half-gap<header?.right) return;
        const bottom = Math.max(height, y+half+inset);
        if (best && bottom > best.bottom) return;
        if (wheelClearance({x,y},hull)<radius+gap) return;
        const corner={x:x+half-toolbarWidth/2,y:y-half+toolbarHeight/2};
        if(wheelClearance(corner,hull)<Math.hypot(toolbarWidth,toolbarHeight)/2+gap) return;
        const controls=controlsAt(x,y);
        for(const other of placed) {
          if((other.x-x)**2+(other.y-y)**2 < (radius+quietRadius+gap)**2) return;
          if(!clearsControls(other.x,other.y,controls) || !clearsControls(x,y,other.controls)) return;
        }
        const score = preference(x,y);
        if (!best || bottom < best.bottom || score < best.score) best = {x,y,bottom,score};
      }
      if (anchor) consider(anchor.x,anchor.y);
      const left = half+inset, right = width-half-inset;
      // Include the exact edges and the last row that fits before extending.
      const xs = Array.from({length:Math.ceil((right-left)/step)+1},(_,i)=>Math.min(right,left+i*step));
      for (const x of xs) consider(x,height-half-inset);
      for (let y=half+inset-rise; !best || y+half+inset<=best.bottom+step; y+=step) {
        for (const x of xs) consider(x,y);
      }
      height = best.bottom;
      placed.push({...best,controls:controlsAt(best.x,best.y)});
      pins[item.id] = {left:best.x-slot/2,top:best.y-slot/2,size:slot,category:item.category};
    }
    // Equal reserved footprints let assignments improve parent proximity
    // without changing clearance or the total garden height.
    const quiet = sorted;
    const score = (item,pin) => preferences.get(item.id)(pin.left+slot/2,pin.top+slot/2);
    let improved;
    do {
      improved = false;
      for (const [i,a] of quiet.entries()) for (let j=i+1;j<quiet.length;j++) {
        const b=quiet[j], pa=pins[a.id], pb=pins[b.id];
        if (score(a,pb)+score(b,pa)+1 < score(a,pa)+score(b,pb)) {
          pins[a.id]={...pb,category:a.category};
          pins[b.id]={...pa,category:b.category};
          improved=true;
        }
      }
    } while (improved);
    let cost=sorted.reduce((sum,item)=>sum+score(item,pins[item.id]),0);
    const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const routes=sorted.map(item=>{
      const pin=pins[item.id];
      return [hull[item.category],{x:pin.left+slot/2,y:pin.top+slot/2}];
    });
    for(const [i,[a,b]] of routes.entries()) for(let j=0;j<i;j++) {
      const [c,d]=routes[j];
      if(turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0) cost+=140*scale;
    }
    return {width,height,main,pins,packed:true,cost,rise,reservesExpansion:true,visibleHeight,headerLeft:header?.left,headerRight:header?.right};
  }
  const layouts=[];
  const orders=[sorted];
  // Try a second category ordering to make use of diagonal pockets.
  const siblings = sorted.filter(item=>item.category===sorted[0]?.category).slice(0,2);
  if(siblings.length) orders.push([...siblings,...sorted.filter(item=>!siblings.includes(item))]);
  for(const order of orders) {
    for(const top of depth.has(0) ? [-1,1] : [-1]) {
      for(const bottom of depth.has(3) ? [-1,1] : [1]) layouts.push(trial(top,bottom,order));
    }
  }
  return layouts.sort((a,b)=>a.height-b.height || a.cost-b.cost)[0];
}
