import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, X } from 'lucide-react';
import { compactPetalActionTitle } from './compactPetalActionTitle';
import { usePetalPin } from './PetalPin';
import { cancelScheduledPetalPin, setScheduledPetalPin, validPinDate } from './petalInspiration';
import { petalCompletionDate } from './customPetalActions';

const formatDate=date=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});

const ScheduleWindow=({item,onClose})=>{
  const {rotation,pinnedIds,saveRotation,rotationLoading,today}=usePetalPin();
  const existing=rotation.scheduledPins?.[item.id];
  const [date,setDate]=useState(validPinDate(existing)?existing:'');
  const [error,setError]=useState('');
  const dialog=useRef(null);
  const tomorrow=new Date(today+'T12:00:00');
  tomorrow.setDate(tomorrow.getDate()+1);
  useEffect(()=>{dialog.current?.showModal();},[]);
  return createPortal(<dialog ref={dialog} className="whole-self-dialog schedule-pin-dialog" aria-labelledby="schedule-pin-heading" onClose={onClose} onClick={event=>{if(event.target===event.currentTarget)dialog.current.close();}}>
    <div className="whole-self-dialog-content">
      <button type="button" className="whole-self-close" aria-label="Close scheduled pin" onClick={()=>dialog.current.close()}><X aria-hidden="true" /></button>
      <h2 id="schedule-pin-heading">Set pin for future date</h2>
      <p className="schedule-pin-action">{item.title || compactPetalActionTitle(item.text)}</p>
      <p>This action will appear in your pinned flowers from the chosen date.</p>
      {pinnedIds.includes(item.id) && <p>Saving a future date moves this current pin to that date.</p>}
      <form onSubmit={event=>{
        event.preventDefault();
        if(!validPinDate(date) || date<=petalCompletionDate()) {setError('Choose a future date.');return;}
        saveRotation(current=>setScheduledPetalPin(current,item.id,date));
        dialog.current.close();
      }}>
        <label>Pin date<input type="date" value={date} min={petalCompletionDate(tomorrow)} required onChange={event=>{setDate(event.target.value);setError('');}} autoFocus /></label>
        {error && <p role="alert">{error}</p>}
        <div className="schedule-pin-actions">
          <button type="submit" disabled={rotationLoading || !validPinDate(date) || date<=today}>Save date</button>
          <button type="button" onClick={()=>dialog.current.close()}>Cancel</button>
          {validPinDate(existing) && <button type="button" disabled={rotationLoading} onClick={()=>{
            saveRotation(current=>cancelScheduledPetalPin(current,item.id));dialog.current.close();
          }}>Remove scheduled date</button>}
        </div>
      </form>
    </div>
  </dialog>,document.body);
};

export const SchedulePetalPin=({item})=>{
  const {rotation,rotationLoading}=usePetalPin();
  const [open,setOpen]=useState(false);
  const date=rotation.scheduledPins?.[item.id];
  const scheduled=validPinDate(date);
  return <>
    <button type="button" className={`petal-hide petal-schedule-pin${scheduled?' is-scheduled':''}`} aria-label={`${scheduled?'Change scheduled pin':'Set pin for future date'}: ${item.text}`} title={scheduled?`Pin scheduled for ${formatDate(date)}`:'Set pin for future date'} disabled={rotationLoading} onClick={()=>setOpen(true)}>
      <CalendarClock aria-hidden="true" />{scheduled && <span>{new Date(date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span>}
    </button>
    {open && <ScheduleWindow item={item} onClose={()=>setOpen(false)} />}
  </>;
};
