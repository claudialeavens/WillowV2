// Deterministic 2D packing. Height is the first soft objective after collision
// clearance, followed by parent proximity and retention of an existing place.
export function packPinnedFlowers(items, main, width, availableHeight, primaryId, previous) {
  const scale=main.size/736, slotSize=280*scale, clearance=22*scale;
  const center={x:main.left+main.size/2,y:main.top+main.size/2};
  const placed=[], pins={};
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
  const footprint=Math.max(main.top+main.size+12,Math.min(availableHeight,main.size*1.5));
  const ordered=[...items].sort((a,b)=>Number(b.id===primaryId)-Number(a.id===primaryId));
  let height=footprint;
  for(const item of ordered){
    const category=item.category;
    const angle=(category*60-90)*Math.PI/180;
    const parent={x:center.x+Math.cos(angle)*main.size*.456,y:center.y+Math.sin(angle)*main.size*.456};
    const diameter=slotSize*(item.id===primaryId?1.56:.63);
    // Include lateral foliage and the primary flower's top-right controls.
    const radius=diameter*.51;
    const old=previous?.pins?.[item.id];
    const oldCenter=old?{x:old.left+old.size/2,y:old.top+old.size/2}:null;
    let best;
    const evaluate=(x,y)=>{
      if(x-radius<8||x+radius>width-8||y-radius<12)return;
      // The main flower is a rounded six-petal silhouette. Conservative
      // circular clearance protects every petal and its interactive labels.
      if(Math.hypot(x-center.x,y-center.y)<main.size*.465+radius+clearance)return;
      if(placed.some(p=>Math.hypot(x-p.x,y-p.y)<radius+p.radius+clearance))return;
      const bottom=y+radius+12;
      const extension=Math.max(0,bottom-height);
      const proximity=Math.hypot(x-parent.x,y-parent.y);
      const motion=oldCenter?Math.hypot(x-oldCenter.x,y-oldCenter.y):0;
      const wrongSide=(x-center.x)*Math.cos(angle)<-main.size*.12 ? main.size : 0;
      const crossings=placed.filter(p=>intersects(parent,{x,y},p.parent,p)).length;
      const score=extension*10000+proximity+wrongSide+crossings*80*scale+motion*.45+y*.06;
      if(!best||score<best.score)best={x,y,radius,bottom,score};
    };
    if(oldCenter)evaluate(oldCenter.x,oldCenter.y);
    // Search all visible pockets before admitting another row of candidates.
    const step=Math.max(14,24*scale);
    for(let limit=height;!best;limit+=Math.max(diameter*.5,step)){
      for(let y=radius+12;y<=limit+diameter;y+=step)
        for(let x=radius+8;x<=width-radius-8;x+=step)evaluate(x,y);
    }
    placed.push({...best,parent});height=Math.max(height,best.bottom);
    pins[item.id]={left:best.x-slotSize/2,top:best.y-slotSize/2,size:slotSize,category};
  }
  return {width,height,main,pins};
}
