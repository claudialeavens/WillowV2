import React, { useLayoutEffect, useRef, useState } from 'react';

export const PersonalFlowerConnections = ({ layoutKey, explorationPetal }) => {
  const artwork = useRef(null);
  const [branches, setBranches] = useState([]);
  useLayoutEffect(() => {
    const garden = artwork.current?.parentElement;
    if (!garden) return;
    let frame;
    const measure = () => {
      const bounds = garden.getBoundingClientRect();
      const labels = garden.querySelectorAll('.my-petals-flower .matters-petal-label');
      const next = [...labels].flatMap((label, index) => {
        const panel = explorationPetal === label.closest('button')?.dataset.petal
          ? garden.querySelector('.petal-exploration-panel') : null;
        const blooms = panel ? [panel] : [...garden.querySelectorAll(`.petal-recommendations-${index} .personal-petal-flower, .secondary-pinned-flower[data-petal-index="${index}"]`)];
        return blooms.flatMap(bloom => {
        const pinId = bloom.dataset.pinId;
        const small = !!pinId;
        const from = label.getBoundingClientRect();
        const to = bloom.getBoundingClientRect();
        const x1 = from.left + from.width / 2 - bounds.left;
        const y1 = from.top + from.height / 2 - bounds.top;
        const x2 = (panel ? (to.left > from.left ? to.left : to.right) : to.left + to.width / 2) - bounds.left;
        const y2 = (panel ? Math.max(to.top + 64, Math.min(from.top + from.height / 2, to.bottom - 64)) : to.top + to.height / 2) - bounds.top;
        const workPanel = garden.querySelector('.petal-exploration-panel');
        const workBounds = workPanel?.getBoundingClientRect();
        if (!panel && workBounds && to.right <= workBounds.left && from.left >= workBounds.right) {
          // Keep the pinned stem visible above the central work window.
          const left = workBounds.left - bounds.left - 16;
          const right = workBounds.right - bounds.left + 16;
          const top = workBounds.top - bounds.top - 30;
          return [{ pinId, small, path: `M${x1},${y1} C${right},${y1} ${right},${top} ${(left + right) / 2},${top} C${left},${top} ${left},${y2} ${x2},${y2}`, x: (left + right) / 2, y: top, angle: 180 }];
        }
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        return [{ pinId, small, path: `M${x1},${y1} Q${mx + (y2 - y1) * .13},${my - (x2 - x1) * .13} ${x2},${y2}`, x: mx, y: my, angle: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI }];
        });
      });
      setBranches(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(garden);
    garden.querySelectorAll('.my-petals-flower, .personal-flower-section, .petal-exploration-panel, .secondary-pin-cluster').forEach(node => observer.observe(node));
    window.addEventListener('resize', schedule);
    garden.addEventListener('willow-pin-layout', schedule);
    schedule();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); garden.removeEventListener('willow-pin-layout', schedule); };
  }, [layoutKey, explorationPetal]);
  return <svg ref={artwork} className="personal-flower-connections" aria-hidden="true">
    {branches.map((branch, index) => <g key={index} data-pin-id={branch.pinId}>
      <path d={branch.path} fill="none" stroke="#849362" strokeWidth={branch.small ? 1.5 : 2.5} strokeLinecap="round" />
      <g transform={`translate(${branch.x} ${branch.y}) rotate(${branch.angle}) scale(${branch.small ? .65 : 1})`} fill="#b5c58b" stroke="#8b9f69" strokeWidth="1">
        <path d="M0 0Q-7-22-26-17Q-24 0 0 0Z" />
        <path d="M8 0Q20 24 36 16Q32 0 8 0Z" />
      </g>
    </g>)}
  </svg>;
};
