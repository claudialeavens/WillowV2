import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Users, Sprout, Sun, Leaf, Heart, ListChecks, ChevronRight, X, SquarePen, Check, Plus } from 'lucide-react';
import { getArchive, getLocalArchive, createConversationId } from './conversationStore';
import { archiveRecommendations, PETAL_NAMES } from './petalRecommendations';
import { useTrackingRecord } from './useTrackingRecord';
import { reviewArchivePetals } from './archivePetalReview';
import { addCustomPetalAction, customPetalActions, editPetalAction, applyPetalEdits, actionCompletionCount, changeActionCompletion, orderedPetalActions, setPetalActionOrder } from './customPetalActions';

import { PetalPinButton, usePetalPin } from './PetalPin';
import { PetalActionNote } from './PetalActionNote';
import { ActionCompletion } from './ActionCompletion';
import { SortablePetalList } from './SortablePetalList';
import { PetalBranchArtwork } from './PetalBranchArtwork';
import { PersonalPetalFlower } from './PersonalPetalFlower';
import { PersonalFlowerConnections } from './PersonalFlowerConnections';
import { SecondaryPinnedFlowers } from './SecondaryPinnedFlowers';
import { pinnedFlowerPosition } from './pinnedFlowerPosition';

const ICONS = [Users, Sprout, Sun, Leaf, Heart, ListChecks];
export const MyPetals = ({ userId, flower, exploration, exploringPetal, exploringActionId, onContinue, onPinnedPetalChange, pinnedOnly = false }) => {
  const [archive, setArchive] = useState(() => ({ records: getLocalArchive(userId), loading: true, synced: false }));
  const [review, setReview] = useState({ items: null, state: 'loading', progress: '' });
  const [itemDraft, setItemDraft] = useState(null);
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [expandedPetals, setExpandedPetals] = useState({});
  const garden = useRef(null);
  const [pinAnchors, setPinAnchors] = useState(null);
  useLayoutEffect(() => {
    setPinAnchors(null);
    let width = window.innerWidth;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (window.innerWidth !== width) { width = window.innerWidth; setPinAnchors(null); }
      }, 120);
    };
    window.addEventListener('resize', reset);
    return () => { clearTimeout(timer); window.removeEventListener('resize', reset); };
  }, [pinnedOnly, !!exploration]);
  const resizedPetal = useRef(null);
  const resizeFlower = (petal, expanded) => {
    resizedPetal.current = petal;
    setExpandedPetals(current => ({ ...current, [petal]: expanded }));
  };
  useLayoutEffect(() => {
    const petal = resizedPetal.current;
    if (!petal) return;
    resizedPetal.current = null;
    const section = garden.current?.querySelector(`.petal-recommendations-${PETAL_NAMES.indexOf(petal)}`);
    section?.querySelector('.petal-window-size')?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: expandedPetals[petal] ? 'start' : 'nearest', behavior: 'smooth' });
  }, [expandedPetals]);
  const dialog = useRef(null);
  const { rotation, pinnedIds, setPrimaryPin, rotationLoading } = usePetalPin();
  useLayoutEffect(() => { setPinAnchors(null); }, [pinnedIds.join('|')]);
  const { value: preferences, update: savePreferences, status: editStatus, loading: editsLoading } = useTrackingRecord('petalRecommendations', userId, { dismissed: [] }, `willow-petal-recommendations:${userId ?? 'guest'}`);
  useEffect(() => {
    let active = true;
    void getArchive(userId).then(result => { if (active) setArchive({ ...result, loading: false }); }).catch(() => { if (active) setArchive(current => ({ ...current, loading: false })); });
    return () => { active = false; };
  }, [userId]);
  useEffect(() => {
    if (archive.loading) return undefined;
    const controller = new AbortController();
    setReview({ items: null, state: 'loading', progress: '' });
    void reviewArchivePetals(archive.records, userId, {
      signal: controller.signal,
      onProgress: (done, total) => { if (!controller.signal.aborted) setReview(current => ({ ...current, progress: `${done} of ${total} conversations reviewed` })); },
    }).then(result => { if (!controller.signal.aborted) setReview({ items: result.items, state: result.complete ? 'complete' : 'partial', progress: '' }); })
      .catch(() => { if (!controller.signal.aborted) setReview({ items: null, state: 'partial', progress: '' }); });
    return () => controller.abort();
  }, [archive.records, archive.loading, userId]);
  useEffect(() => { if (selected) dialog.current?.showModal(); }, [selected]);
  const archiveItems = useMemo(() => archiveRecommendations(archive.records, userId), [archive.records, userId]);
  const recommendations = applyPetalEdits([...(review.items ?? archiveItems), ...customPetalActions(preferences)], preferences);
  const dismissed = preferences?.dismissed ?? [];
  const visible = recommendations.filter(item => !dismissed.includes(item.id));
  const pinnedItems = pinnedIds.map(id => visible.find(item => item.id === id)).filter(Boolean);
  const primaryPin = pinnedItems.find(item => item.id === rotation.itemId) ?? pinnedItems[0];
  const primaryPinId = primaryPin?.id ?? null;
  const pinnedPetal = primaryPin?.petal ?? null;
  const choosePrimaryPin = item => {
    // Remember every bloom's centre before changing which one is enlarged.
    // Reuse these anchors until the viewport or exploration layout changes.
    if (!pinAnchors && garden.current) {
      const bounds = garden.current.getBoundingClientRect();
      const primary = garden.current.querySelector('.pinned-flower-section .personal-petal-flower');
      const centers = {};
      const remember = (id, node) => {
        const rect = node.getBoundingClientRect();
        centers[id] = { x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top };
      };
      if (primary) remember(primaryPinId, primary);
      garden.current.querySelectorAll('.secondary-pinned-flower').forEach(node => remember(node.dataset.pinId, node));
      const panel = garden.current.querySelector('.petal-exploration-panel')?.getBoundingClientRect();
      const panelObstacle = panel ? { left: panel.left - bounds.left, top: panel.top - bounds.top, width: panel.width, height: panel.height } : null;
      const main = garden.current.querySelector('.matters-wheel').getBoundingClientRect();
      const mainObstacle = { left: main.left - bounds.left, top: main.top - bounds.top, width: main.width, height: main.height };
      setPinAnchors({ centers, panelObstacle, mainObstacle, smallSize: garden.current.querySelector('.secondary-pinned-flower')?.getBoundingClientRect().width ?? 144, height: bounds.height, rows: getComputedStyle(garden.current).gridTemplateRows, size: primary?.getBoundingClientRect().width ?? 416, width: bounds.width });
    }
    setPrimaryPin(item.id);
    setExpandedPetals({});
    if (exploringActionId) onContinue(item, { explorePinned: true });
    else requestAnimationFrame(() => garden.current?.querySelector('.pinned-action-center')?.focus({ preventScroll: true }));
  };
  useEffect(() => { onPinnedPetalChange?.(pinnedPetal); }, [pinnedPetal, onPinnedPetalChange]);
  const primaryAnchor = pinAnchors?.centers[primaryPinId];
  const primaryPosition = primaryAnchor ? pinnedFlowerPosition(primaryAnchor, pinAnchors.size, pinAnchors,
    [...(pinAnchors.panelObstacle ? [pinAnchors.panelObstacle] : []), ...Object.entries(pinAnchors.centers).filter(([id]) => id !== primaryPinId && pinnedIds.includes(id)).map(([, center]) => ({ left: center.x - pinAnchors.smallSize / 2, top: center.y - pinAnchors.smallSize / 2, width: pinAnchors.smallSize, height: pinAnchors.smallSize }))], pinAnchors.mainObstacle) : undefined;
  useLayoutEffect(() => {
    if (!pinnedOnly || primaryPosition) return;
    const stage = garden.current;
    if (!stage) return;
    let frame;
    const measure = () => {
      const main = stage.querySelector('.my-petals-flower .matters-wheel')?.getBoundingClientRect();
      const section = stage.querySelector('.pinned-flower-section:not(.is-expanded)');
      const bloom = section?.querySelector('.personal-petal-flower')?.getBoundingClientRect();
      if (!main || !bloom) return;
      const bounds = stage.getBoundingClientRect();
      const oldX = parseFloat(section.style.getPropertyValue('--pin-gap-x')) || 0;
      const oldY = parseFloat(section.style.getPropertyValue('--pin-gap-y')) || 0;
      const center = { x: bloom.left + bloom.width / 2 - bounds.left - oldX, y: bloom.top + bloom.height / 2 - bounds.top - oldY };
      const mainRect = { left: main.left - bounds.left, top: main.top - bounds.top, width: main.width, height: main.height };
      const distance = Math.hypot(center.x - mainRect.left - mainRect.width / 2, center.y - mainRect.top - mainRect.height / 2);
      const position = distance < (main.width + bloom.width) * .456 + 24
        ? pinnedFlowerPosition(center, bloom.width, bounds, [], mainRect) : { left: center.x - bloom.width / 2, top: center.y - bloom.height / 2 };
      const dx = position.left + bloom.width / 2 - center.x;
      const dy = position.top + bloom.height / 2 - center.y;
      section.style.setProperty('--pin-gap-x', `${dx}px`);
      section.style.setProperty('--pin-gap-y', `${dy}px`);
      stage.dispatchEvent(new Event('willow-pin-layout'));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    [stage, ...stage.querySelectorAll('.my-petals-flower, .pinned-flower-section')].forEach(node => observer.observe(node));
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [pinnedOnly, primaryPinId, !!primaryPosition, !!exploration, JSON.stringify(expandedPetals)]);
  const hideSurroundingFlowers = !!exploration && !(pinnedOnly && pinnedIds.includes(exploringActionId));
  return <>
    <div className="petal-stage-spacer"><p className="tagline petal-return-message" hidden={pinnedOnly}><span>Return to what resonated with you from past conversations.</span></p></div>

    <div ref={garden} style={pinAnchors ? { minHeight: `max(${Math.max(pinAnchors.height, (primaryPosition?.top ?? 0) + (primaryPosition?.width ?? 0) + 24)}px, var(--secondary-pin-height, 0px))`, gridTemplateRows: pinAnchors.rows } : undefined} className={`${exploration ? 'is-exploring ' : ''}${pinnedOnly ? `my-petals-garden stable-petal-garden explore-pinned-garden${!!primaryPin ? ' has-pinned-extension' : ''}` : 'my-petals-garden stable-petal-garden personal-flower-garden'}`}>
      <PersonalFlowerConnections explorationPetal={exploringPetal} layoutKey={`${exploringPetal ?? ''}:${hideSurroundingFlowers}:${pinnedOnly}:${primaryPinId}:${pinnedIds.join(',')}:${JSON.stringify(expandedPetals)}:${visible.map(item => item.petal).sort().join('|')}`} />
      <div className="my-petals-flower">{flower}</div>
      {exploration}
      {pinnedOnly && !hideSurroundingFlowers && <SecondaryPinnedFlowers items={pinnedItems.filter(item => item.id !== primaryPinId)} onSelect={choosePrimaryPin} disabled={rotationLoading} anchors={pinAnchors?.centers} layoutKey={`${primaryPinId}:${!!exploration}`} />}
      {PETAL_NAMES.map((petal, index) => {
        if (hideSurroundingFlowers) return null;
        const Icon = ICONS[index];
        const items = orderedPetalActions(visible, preferences, petal).filter(item => !pinnedOnly || (primaryPinId === item.id));
        const hiddenIds = recommendations.filter(item => item.petal === petal && dismissed.includes(item.id)).map(item => item.id);
        if (!items.length && (pinnedOnly || !expandedPetals[petal] || !hiddenIds.length)) return null;
        const adding = draft?.petal === petal;
        const cancelAdd = () => {
          setDraft(null);
          setItemDraft(null);
        };
        const saveAction = () => {
          if (!adding || !draft.text.trim() || editsLoading) return;
          const id = `custom:${createConversationId()}`;
          savePreferences(current => addCustomPetalAction(current, petal, draft.text, id));
          setDraft(null);
        };
        return <section key={petal} className={`petal-recommendations petal-recommendations-${index} personal-flower-section${pinnedOnly ? ' pinned-flower-section' : ''}${items.some(item => pinnedIds.includes(item.id)) ? ' has-pinned-action' : ''}${expandedPetals[petal] ? ' is-expanded' : ''}${pinnedOnly && primaryPosition && !expandedPetals[petal] ? ' has-pin-anchor' : ''}`} style={pinnedOnly && !expandedPetals[petal] ? primaryPosition : undefined} aria-labelledby={`petal-recommendations-${index}`}>
          {!expandedPetals[petal] && <PersonalPetalFlower pinnedOnly={pinnedOnly} onExplore={item => onContinue(item, { explorePinned: true })} petal={petal} items={items} Icon={Icon} pinnedId={primaryPinId} pinnedIds={pinnedIds} multiplePins={pinnedItems.length > 1} onOpen={setSelected} onNotes={item => { setNotesOpen(true); setSelected(item); }} onExpand={() => resizeFlower(petal, true)} />}
          <div className="petal-branch-flower"><PetalBranchArtwork /><div className="petal-branch-center"><Icon aria-hidden="true" /><span>{petal}</span>{pinnedOnly && <small>Pinned action</small>}</div></div>
          <div className="petal-box-controls"><h2 id={`petal-recommendations-${index}`}>{petal}</h2><span className="petal-edit-controls" hidden={pinnedOnly}>{(items.length > 0 || adding) && <button type="button" className="petal-edit-button" aria-label={`${adding ? 'Save new action item for' : 'Add action item to'} ${petal}`} title={adding ? 'Save action item' : 'Add action item'} disabled={editsLoading || (adding && !draft.text.trim())} onClick={() => { if (adding) saveAction(); else { setItemDraft(null); setDraft({ petal, text: '' }); } }}>{adding ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}</button>}{adding && <button type="button" className="petal-edit-button" aria-label={`Cancel new action item for ${petal}`} title="Cancel action item" onClick={cancelAdd}><X aria-hidden="true" /></button>}</span>{pinnedOnly && items[0] && <PetalPinButton item={items[0]} className="pinned-flower-toggle" />}<button type="button" className="petal-window-size" aria-label={`${expandedPetals[petal] ? 'Collapse' : 'Expand'} ${petal} window`} title={expandedPetals[petal] ? 'Collapse window' : 'Expand window'} aria-expanded={!!expandedPetals[petal]} onClick={() => resizeFlower(petal, !expandedPetals[petal])}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 4H4v16h16v-7" />{expandedPetals[petal] ? <path d="m21 3-10 10m0-7v7h7" /> : <path d="M14 3h7v7m0-7L11 13" />}</svg></button></div>
          <SortablePetalList items={items} disabled={pinnedOnly || editsLoading || !!itemDraft || adding} onReorder={ids => savePreferences(current => setPetalActionOrder(current, petal, ids))} getClassName={item => [actionCompletionCount(preferences, item.id) > 0 ? 'is-completed' : '', pinnedIds.includes(item.id) ? 'is-pinned' : ''].filter(Boolean).join(' ')}>
          {(item, handleProps) => <>
            {itemDraft?.id === item.id ? <form className="petal-add-form petal-item-edit-form" onSubmit={event => {
              event.preventDefault();
              if (!itemDraft.text.trim() || editsLoading) return;
              savePreferences(current => editPetalAction(current, item.id, itemDraft.text));
              setItemDraft(null);
            }}>
              <label><span className="sr-only">Edit action item</span><textarea aria-label={`Edit action item: ${item.text}`} value={itemDraft.text} onChange={event => setItemDraft({ id: item.id, text: event.target.value })} maxLength={500} required autoFocus /></label>
              <div><button type="submit" aria-label="Save action item changes" title="Save changes" disabled={!itemDraft.text.trim() || editsLoading}><Check aria-hidden="true" /></button><button type="button" aria-label="Cancel action item changes" title="Cancel changes" onClick={() => setItemDraft(null)}><X aria-hidden="true" /></button><button type="button" disabled={editsLoading} onClick={() => { savePreferences(current => ({ ...current, dismissed: [...(current?.dismissed ?? []), item.id] })); setItemDraft(null); }}>Remove</button></div>
            </form> : <>
              {pinnedOnly ? <Icon className="petal-item-icon" aria-hidden="true" /> : <button {...handleProps}><Icon className="petal-item-icon" aria-hidden="true" /></button>}
              <button type="button" className="petal-recommendation" onClick={() => setSelected(item)}><span>{item.text}</span></button>{pinnedOnly && <button type="button" className="pinned-action-explore" aria-label={`Explore pinned action: ${item.text}`} onClick={() => onContinue(item, { explorePinned: true })}>Explore</button>}
              <PetalPinButton item={item} className="petal-item-pin" />
              {!pinnedOnly && <button type="button" className="petal-hide" aria-label={`Edit action item: ${item.text}`} title="Edit action item" disabled={editsLoading} onClick={() => { setDraft(null); setItemDraft({ id: item.id, text: item.text }); }}><SquarePen aria-hidden="true" /></button>}
              {!pinnedOnly && <ActionCompletion item={item} count={actionCompletionCount(preferences, item.id)} disabled={editsLoading} onChange={delta => savePreferences(current => changeActionCompletion(current, item.id, delta))} />}
              <PetalActionNote item={item} preferences={preferences} onSave={savePreferences} disabled={editsLoading} status={editStatus} />
              <button type="button" className="petal-expand-action" aria-label={`Open action item: ${item.text}`} title="Open action item" onClick={() => setSelected(item)}><ChevronRight aria-hidden="true" /></button>
            </>}
          </>}
          </SortablePetalList>
          {adding ? <form className="petal-add-form" onSubmit={event => {
            event.preventDefault();
            saveAction();
          }}>
            <label>New action item<textarea aria-label={`New action item for ${petal}`} value={draft.text} onChange={event => setDraft({ petal, text: event.target.value })} maxLength={500} required autoFocus /></label>
            <div><button type="submit" disabled={!draft.text.trim() || editsLoading}>Add</button><button type="button" onClick={cancelAdd}>Cancel</button></div>
          </form> : items.length === 0 && (pinnedOnly || expandedPetals[petal]) && <button type="button" className="petal-add-empty" disabled={editsLoading} onClick={() => { setItemDraft(null); setDraft({ petal, text: '' }); }}><Plus aria-hidden="true" />Add action item</button>}
          {!pinnedOnly && ((expandedPetals[petal] && hiddenIds.length > 0) || adding || items.some(item => item.id === itemDraft?.id)) && <div className="petal-box-edit-status">{expandedPetals[petal] && hiddenIds.length > 0 && <button type="button" disabled={editsLoading} onClick={() => savePreferences(current => ({ ...current, dismissed: (current?.dismissed ?? []).filter(id => !hiddenIds.includes(id)) }))}>Restore hidden items</button>}<p role="status">{editStatus}</p></div>}
        </section>;
      })}
    </div>
    {!pinnedOnly && (archive.loading || review.state !== 'complete' || (userId && !archive.synced)) && <p className="my-petals-status" role="status">{archive.loading ? 'Loading your archive…' : review.state === 'loading' ? `Reviewing your archive for action items… ${review.progress}` : ''}{review.state === 'partial' && ' Full review is temporarily unavailable; showing extracted items. Reopen My petals to retry.'}{!archive.loading && userId && !archive.synced && ' Account history is unavailable; showing what is saved on this device.'}</p>}
    <dialog ref={dialog} className="whole-self-dialog petal-source-dialog" aria-labelledby="petal-source-heading" onClose={() => { setSelected(null); setNotesOpen(false); }} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      {selected && <div className="whole-self-dialog-content"><button type="button" className="whole-self-close" aria-label="Close recommendation" onClick={() => dialog.current?.close()} autoFocus><X aria-hidden="true" /></button><h2 id="petal-source-heading">{selected.petal}</h2><p>{selected.text}</p><div className="petal-popup-pin"><PetalPinButton item={selected} showLabel /></div><PetalActionNote key={selected.id} initialOpen={notesOpen} onWorkspaceClose={() => { if (notesOpen) dialog.current?.close(); }} item={selected} preferences={preferences} onSave={savePreferences} disabled={editsLoading} status={editStatus} /><p className="petal-source-label">{selected.role === 'assistant' ? 'Suggested by Willow' : selected.role === 'user' ? 'From your words' : selected.role === 'takeaway' ? 'From a conversation takeaway' : 'Saved by you'} · {selected.sourceTitle}</p>{selected.record && <details className="petal-source-conversation"><summary>Review source conversation</summary>{selected.record.summary?.takeaway && <p>{selected.record.summary.takeaway}</p>}{selected.record.messages?.filter(message => ['user', 'assistant'].includes(message.role)).map((message, index) => <div key={index}><strong>{message.role === 'user' ? 'You' : 'Willow'}</strong><p>{message.content}</p></div>)}</details>}<button type="button" className="tracking-continue" onClick={() => { dialog.current?.close(); onContinue(selected); }}>Work on this with Willow <ChevronRight aria-hidden="true" /></button></div>}
    </dialog>

  </>;
};
