import React, { useEffect, useId, useRef, useState } from 'react';

export const SortablePetalList = ({ items, disabled, onReorder, getClassName = () => '', className, itemKind = 'action item', getSortGroup, children }) => {
  const list = useRef(null);
  const drag = useRef(null);
  const autoScrollFrame = useRef(null);
  const [preview, setPreview] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const instructions = useId();
  const suppressClick = useRef(false);
  const ranked = new Map((preview ?? items.map(item => item.id)).map((id, index) => [id, index]));
  const ordered = [...items].sort((a, b) => (ranked.get(a.id) ?? items.length) - (ranked.get(b.id) ?? items.length));
  useEffect(() => () => { if (autoScrollFrame.current !== null) cancelAnimationFrame(autoScrollFrame.current); }, []);
  const finish = save => {
    if (autoScrollFrame.current !== null) cancelAnimationFrame(autoScrollFrame.current);
    autoScrollFrame.current = null;
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (save && current.active && current.ids.some((id, index) => id !== current.original[index])) {
      onReorder(current.ids);
      setAnnouncement(`Moved action to position ${current.ids.indexOf(current.id) + 1} of ${current.ids.length}.`);
    }
    if (current.active) { suppressClick.current=true; setTimeout(()=>{suppressClick.current=false;},0); }
    setPreview(null);
    setDragging(null);
  };
  const updatePreview = () => {
    const current = drag.current;
    if (!current?.active || !list.current) return;
    const scrollNode=current.scrollNode;
    const rect = scrollNode.getBoundingClientRect();
    if (current.clientY < rect.top + 25) scrollNode.scrollTop -= 10;
    if (current.clientY > rect.bottom - 25) scrollNode.scrollTop += 10;
    if (current.clientY < 60) window.scrollBy(0,-10);
    if (current.clientY > window.innerHeight-60) window.scrollBy(0,10);
    const y = current.clientY + scrollNode.scrollTop - current.scrollTop + window.scrollY - current.windowScroll;
    let target = 0;
    current.centers.forEach((center, index) => { if (Math.abs(y - center) < Math.abs(y - current.centers[target])) target = index; });
    const ids = current.original.filter(id => id !== current.id);
    target=Math.max(current.minimum,Math.min(current.maximum,target));
    ids.splice(target, 0, current.id);
    if (ids.join('\0') !== current.ids.join('\0')) { current.ids = ids; setPreview(ids); }
  };
  const autoScroll = () => {
    autoScrollFrame.current = null;
    if (!drag.current?.active) return;
    updatePreview();
    autoScrollFrame.current = requestAnimationFrame(autoScroll);
  };
  const movePointer = event => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.active && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
    if (!current.active) list.current.setPointerCapture(event.pointerId);
    event.preventDefault();
    current.active = true;
    current.clientY = event.clientY;
    setDragging(current.id);
    updatePreview();
    if (autoScrollFrame.current === null) autoScrollFrame.current = requestAnimationFrame(autoScroll);
  };
  const startPointer = (event,item,handle=false) => {
    if(event.button!==0 || disabled || items.length<2 || (!handle && event.pointerType==='touch'))return;
    if(!handle && event.target.closest('input,textarea,select,a,button:not(.petal-recommendation),[contenteditable="true"]'))return;
    if(handle){event.preventDefault();event.stopPropagation();event.currentTarget.focus({preventScroll:true});}
    let scrollNode=list.current;
    while(scrollNode.parentElement && !(scrollNode.scrollHeight>scrollNode.clientHeight && /auto|scroll/.test(getComputedStyle(scrollNode).overflowY)))scrollNode=scrollNode.parentElement;
    if(scrollNode===document.documentElement || scrollNode===document.body)scrollNode=list.current;
    const original=ordered.map(value=>value.id);
    const group=ordered.map((value,index)=>(!getSortGroup || getSortGroup(value)===getSortGroup(item))?index:-1).filter(index=>index>=0);
    drag.current={minimum:Math.min(...group),maximum:Math.max(...group),id:item.id,pointerId:event.pointerId,original,ids:original,active:false,x:event.clientX,y:event.clientY,scrollNode,scrollTop:scrollNode.scrollTop,windowScroll:window.scrollY,centers:[...list.current.children].map(row=>{const rect=row.getBoundingClientRect();return rect.top+rect.height/2;})};
  };
  return <>
    <span className="sr-only" id={instructions}>Drag a row to reorder, or use the drag handle and up and down arrow keys. Your saved order takes priority.{getSortGroup && ' Pinned items stay at the top; reorder within each group.'}</span>
    <span className="sr-only" role="status">{announcement}</span>
    <ul ref={list} onPointerMove={movePointer} onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)} onLostPointerCapture={() => finish(false)} onClickCapture={event=>{if(suppressClick.current){event.preventDefault();event.stopPropagation();}}} className={[className,'sortable-rows',dragging ? 'petal-sort-active' : ''].filter(Boolean).join(' ')}>
      {ordered.map(item => <li key={item.id} onPointerDown={event=>startPointer(event,item)} data-sortable-action={item.id} className={[getClassName(item), dragging === item.id ? 'is-dragging' : ''].filter(Boolean).join(' ') || undefined}>
        {children(item, {
          type: 'button',
          className: 'petal-drag-handle',
          'aria-label': `Move ${itemKind}: ${item.text ?? item.title}`,
          'aria-describedby': instructions,
          'aria-keyshortcuts': 'ArrowUp ArrowDown',
          title: 'Drag to reorder; arrow keys also move this item',
          disabled: disabled || items.length < 2,
          onPointerDown: event => startPointer(event,item,true),
          onKeyDown: event => {
            if (event.key === 'Escape' && drag.current) { event.preventDefault(); finish(false); return; }
            if (!['ArrowUp', 'ArrowDown'].includes(event.key) || disabled) return;
            event.preventDefault();
            const ids = ordered.map(value => value.id);
            const from = ids.indexOf(item.id);
            const to = Math.max(0, Math.min(ids.length - 1, from + (event.key === 'ArrowUp' ? -1 : 1)));
            if (from === to || (getSortGroup && getSortGroup(ordered[from])!==getSortGroup(ordered[to]))) return;
            ids.splice(from, 1); ids.splice(to, 0, item.id);
            const handle = event.currentTarget;
            onReorder(ids);
            requestAnimationFrame(() => handle.focus({ preventScroll: true }));
            setAnnouncement(`Moved action to position ${to + 1} of ${ids.length}.`);
          },
        })}
      </li>)}
    </ul>
  </>;
};
