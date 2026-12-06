// The six outer tips enclose the wheel's Bézier petals. Using their hull
// leaves the diagonal pockets beside the top and bottom petals available.
export function wheelOutline(center,radius) {
  return Array.from({length:6},(_,i)=>{
    const a=(i*60-90)*Math.PI/180;
    return {x:center.x+radius*Math.cos(a),y:center.y+radius*Math.sin(a)};
  });
}

export function wheelClearance(p,hull) {
  let inside=true, nearest=Infinity;
  for(let i=0;i<hull.length;i++) {
    const a=hull[i], b=hull[(i+1)%hull.length];
    const dx=b.x-a.x, dy=b.y-a.y, x=p.x-a.x, y=p.y-a.y;
    if(dx*y-dy*x<0) inside=false;
    const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy)));
    nearest=Math.min(nearest,(x-t*dx)**2+(y-t*dy)**2);
  }
  return inside ? 0 : Math.sqrt(nearest);
}
