import React, { useLayoutEffect, useRef, useState } from 'react';
import { fitPetalLabel } from './fitPetalLabel';

export const FittedPetalLabel = ({ text, index, badge, icon }) => {
  const label = useRef(null);
  const title = useRef(null);
  const [fitted, setFitted] = useState(text);
  // These upright rectangles sit inside the pointed petal and clear its centre.
  const vertical = index % 3 === 0;
  const style = { top: vertical ? '21%' : '16.5%', left: vertical ? '37.5%' : '40%', width: vertical ? '25%' : '20%', height: vertical ? '12%' : '11%' };
  useLayoutEffect(() => {
    const element = label.current;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    let frame;
    let active = true;
    const measure = () => {
      if (!active || !element.clientWidth || !element.clientHeight || !context) return;
      const titleStyle = getComputedStyle(title.current);
      const labelStyle = getComputedStyle(element);
      context.font = titleStyle.font;
      const extras = [...element.children].filter(child => child !== title.current);
      const extraHeight = extras.reduce((height, child) => height + child.getBoundingClientRect().height, 0);
      const gap = parseFloat(labelStyle.rowGap) || 0;
      setFitted(fitPetalLabel(text, {
        width: element.clientWidth - 1,
        height: element.clientHeight - extraHeight - gap * extras.length,
        lineHeight: parseFloat(titleStyle.lineHeight),
        measure: value => context.measureText(value).width,
      }));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    document.fonts.ready.then(() => { if (active) schedule(); });
    measure();
    return () => { active = false; observer.disconnect(); cancelAnimationFrame(frame); };
  }, [text, index, badge, !!icon]);
  return <span ref={label} className="personal-action-label fitted-petal-label" style={style}>{icon}<span ref={title} className="fitted-petal-title">{fitted}</span>{badge && <small>{badge}</small>}</span>;
};
