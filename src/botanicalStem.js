// Cubic Béziers are kept as four control points until the final SVG is painted.
export const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const at = (a, b, c, d, t) => mix(mix(mix(a,b,t), mix(b,c,t), t), mix(mix(b,c,t), mix(c,d,t), t), t);

export const polar = (p,r,a) => ({ x:p.x+r*Math.cos(a), y:p.y+r*Math.sin(a) });

export function curvesThrough(points, departure, arrival) {
  // Tangents bisect the directions of adjacent spans. Limiting each handle to
  // its own span keeps a short twig smooth where it leaves a much longer stem.
  const tangents = points.map((p,i) => {
    if (!i) return departure;
    if (i === points.length-1) return arrival;
    const a = points[i-1], b = points[i+1];
    const x = (p.x-a.x)/(distance(p,a)||1) + (b.x-p.x)/(distance(p,b)||1);
    const y = (p.y-a.y)/(distance(p,a)||1) + (b.y-p.y)/(distance(p,b)||1);
    return Math.atan2(y,x);
  });
  return points.slice(1).map((end,i) => {
    const start = points[i], handle = distance(start,end)*.35;
    return [start, polar(start,handle,tangents[i]), polar(end,-handle,tangents[i+1]), end];
  });
}

function direction([a,b,c,d], t) {
  const p = mix(mix(a,b,t), mix(b,c,t), t);
  const q = mix(mix(b,c,t), mix(c,d,t), t);
  const length = distance(p,q) || 1;
  return { x:(q.x-p.x)/length, y:(q.y-p.y)/length };
}

function randomSequence(key) {
  let state = 13;
  for (const char of key) state = Math.imul(state, 31) + char.charCodeAt(0) | 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const coords = p => p.x.toFixed(2) + ',' + p.y.toFixed(2);
const cubicCommand = points => ' C' + points.slice(1).map(coords).join(' ');

// A filled outline gives continuous taper even along a long, curving shoot.
// Sample by distance so leaf spacing and taper do not depend on control-point spacing.
export function paintStem({ curves, base, tip, key, radiusAt }, scale) {
  const samples = [];
  let length = 0;
  for (const curve of curves) {
    const [a,b,c,d] = curve;
    const steps = Math.max(4, Math.ceil((distance(a,b)+distance(b,c)+distance(c,d)) / (12*scale)));
    for (let i = samples.length ? 1 : 0; i <= steps; i++) {
      const t = i/steps;
      const p = at(...curve, t);
      if (samples.length) length += distance(samples.at(-1).p, p);
      samples.push({ p, tangent:direction(curve,t), length });
    }
  }
  if (!length) return { outline:'', leaves:[] };
  const edge = sign => samples.map(({p,tangent,length:along}) => {
    const requested=(base+(tip-base)*along/length)*.5;
    const r=sign*(radiusAt ? radiusAt(p,requested) : requested);
    return { x:p.x-tangent.y*r, y:p.y+tangent.x*r };
  });
  // Refit the sampled silhouettes with smooth cubics along their own tangents.
  const trace = pts => pts.slice(1).map((p,i) => {
    const prev = pts[i], before = pts[Math.max(0,i-1)], after = pts[Math.min(i+2,pts.length-1)];
    return cubicCommand([prev,
      {x:prev.x+(p.x-before.x)/6, y:prev.y+(p.y-before.y)/6},
      {x:p.x-(after.x-prev.x)/6, y:p.y-(after.y-prev.y)/6}, p]);
  }).join('');
  const left = edge(1), right = edge(-1).reverse();
  const outline = 'M'+coords(left[0])+trace(left)+' L'+coords(right[0])+trace(right)+' Z';

  const rand = randomSequence(key);
  const leaves = [];
  let sign = rand() > .5 ? 1 : -1;
  let sample = 1;
  for (let along = (30 + rand()*48)*scale; along < length-22*scale; along += (56+rand()*67)*scale) {
    while (samples[sample].length < along) sample++;
    const a = samples[sample-1], b = samples[sample];
    const t = (along-a.length)/(b.length-a.length || 1);
    const tangent = mix(a.tangent,b.tangent,t);
    const size = (16+rand()*12)*scale*(1-.2*along/length);
    leaves.push({
      ...mix(a.p,b.p,t), angle:Math.atan2(tangent.y,tangent.x)*180/Math.PI + sign*(23+rand()*37),
      size, breadth:(.32+rand()*.15)*sign, tint:Math.floor(rand()*3),
    });
    if (rand() < .84) sign *= -1;
  }
  return { outline, leaves };
}
