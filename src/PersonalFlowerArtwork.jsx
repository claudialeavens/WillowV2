import React, { useId } from 'react';
import { PETAL_NAMES } from './petalRecommendations';

const pigments=['#efb66f','#b7ce97','#ecd17c','#d1b9d8','#efbf99','#9bcdda'];

export const flowerSprigs = {left:{x:40,y:335}, right:{x:460,y:335}};

// Both tabs use the same pastel petals, fine outline and botanical foliage.
export const PersonalFlowerArtwork = ({ petal, growingFrom = 6, center = false }) => {
  const gradient=useId().replace(/:/g,'');
  const pigment=pigments[PETAL_NAMES.indexOf(petal)] ?? '#efbf99';
  return <svg className="personal-flower-art" viewBox="0 0 500 500" aria-hidden="true">
    <defs>
      <radialGradient id={gradient} cx="50%" cy="35%" r="75%"><stop offset="0" stopColor="#fffdf6" /><stop offset="1" className="personal-flower-pigment" style={{stopColor:`var(--petal-border, ${pigment})`}} /></radialGradient>
      {center && <radialGradient id={`${gradient}-center`}><stop offset=".4" stopColor="#fffdf1" /><stop offset="1" stopColor="#f7e6aa" /></radialGradient>}
    </defs>
    <g className="personal-flower-foliage">
      <path d={`M${flowerSprigs.left.x} ${flowerSprigs.left.y}Q125 320 157 223M${flowerSprigs.right.x} ${flowerSprigs.right.y}Q375 320 343 223`} fill="none" stroke="#849362" strokeWidth="3" />
      <path d="M88 310Q33 301 32 270Q72 265 88 310ZM113 280Q87 239 107 221Q135 244 113 280ZM412 310Q467 301 468 270Q428 265 412 310ZM387 280Q413 239 393 221Q365 244 387 280Z" fill="#a8b780" stroke="#8b9f69" />
    </g>
    {[0,60,120,180,240,300].map((angle,index)=><path key={angle} className={`personal-flower-petal${index>=growingFrom?' is-growing':''}`} fill={`url(#${gradient})`} transform={`rotate(${angle} 250 250)`} d="M250 250C164 232 134 117 250 22C366 117 336 232 250 250Z" />)}
    {center && <circle cx="250" cy="250" r="100" fill={`url(#${gradient}-center)`} stroke="#e4d7a3" strokeWidth="2" />}
  </svg>;
};
