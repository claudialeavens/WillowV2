// Detect crossings, shared stems and near touches in the rendered cubic paths.
export function vinesTouch(a, b, clearance = 4) {
  const sample = path => {
    const parts = path.split(' C');
    let start = parts.shift().slice(1).split(',').map(Number);
    return parts.flatMap(part => {
      const p = part.trim().split(/[ ,]+/).map(Number);
      const points = Array.from({length:33}, (_,i) => {
        const t=i/32,u=1-t;
        return [u*u*u*start[0]+3*u*u*t*p[0]+3*u*t*t*p[2]+t*t*t*p[4],u*u*u*start[1]+3*u*u*t*p[1]+3*u*t*t*p[3]+t*t*t*p[5]];
      });
      start=p.slice(4); return points;
    });
  };
  const first=sample(a),second=sample(b);
  const distance=(p,a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
  };
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for(let i=1;i<first.length;i++)for(let j=1;j<second.length;j++){
    const a=first[i-1],b=first[i],c=second[j-1],d=second[j];
    if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return true;
    if(Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))<clearance)return true;
  }
  return false;
}
