import React, { useLayoutEffect, useRef, useState } from 'react';
import { fitPetalLabel } from './fitPetalLabel';

export const FittedPetalLabel = ({ text, index, badge, icon }) => {
  const label = useRef(null);
  const title = useRef(null);
  const [fontSize, setFontSize] = useState(null);
  // These upright rectangles sit inside the pointed petal and clear its centre.
  const vertical = index % 3 === 0;
  const style = { top: vertical ? '18%' : '15%', left: vertical ? '37.5%' : '40%', width: vertical ? '25%' : '20%', height: vertical ? '15%' : '14%' };
  useLayoutEffect(() => {
    const element = label.current;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    let frame;
    let active = true;
    const measure = () => {
      if (!active || !element.clientWidth || !element.clientHeight || !context) return;
      const labelStyle = getComputedStyle(element);
      context.font = `${labelStyle.fontWeight} ${labelStyle.fontSize} ${labelStyle.fontFamily}`;
      const extras = [...element.children].filter(child => child !== title.current);
      const extraHeight = extras.reduce((height, child) => height + child.getBoundingClientRect().height, 0);
      const gap = parseFloat(labelStyle.rowGap) || 0;
      const baseSize=parseFloat(labelStyle.fontSize);
      const availableHeight=element.clientHeight-extraHeight-gap*extras.length;
      let size=baseSize;
      while(size>8 && fitPetalLabel(text,{
        width:element.clientWidth-1,
        height:availableHeight,
        lineHeight:parseFloat(labelStyle.lineHeight)*size/baseSize,
        measure:value=>context.measureText(value).width*size/baseSize,
      })!==text) size-=.5;
      setFontSize(Math.max(8,size));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    document.fonts.ready.then(() => { if (active) schedule(); });
    measure();
    return () => { active = false; observer.disconnect(); cancelAnimationFrame(frame); };
  }, [text, index, badge, !!icon]);
  return <span ref={label} className="personal-action-label fitted-petal-label" style={style}>{icon}<span ref={title} className="fitted-petal-title" style={fontSize ? {fontSize: `${fontSize}px`,lineHeight:1.05} : undefined}>{text}</span>{badge && <small>{badge}</small>}</span>;
};
