import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Users, Sprout, Sun, Leaf, Heart, ListChecks, ChevronRight, X, SquarePen, Check, Plus, GripVertical, EyeOff, Trash2 } from 'lucide-react';
import { getArchive, getLocalArchive, createConversationId } from './conversationStore';
import { archiveRecommendations, PETAL_NAMES } from './petalRecommendations';
import { useTrackingRecord } from './useTrackingRecord';
import { reviewArchivePetals } from './archivePetalReview';
import { addCustomPetalAction, customPetalActions, editPetalAction, applyPetalEdits, actionCompletionCount, changeActionCompletion, orderedPetalActions, setPetalActionOrder, synchronizePetalActionOrders, hidePetalAction, restoreHiddenPetalActions, hidePreviouslyHiddenPetalActions, isPetalCompletedOn, setPetalCompletedOn, deletePetalAction } from './customPetalActions';

import { pinnedPetalIds, togglePetalPin } from './petalInspiration';
import { PetalPinButton, usePetalPin } from './PetalPin';
import { PetalActionNote } from './PetalActionNote';
import { ActionCompletion } from './ActionCompletion';
import { SortablePetalList } from './SortablePetalList';
import { PetalBranchArtwork } from './PetalBranchArtwork';
import { PersonalPetalFlower } from './PersonalPetalFlower';
import { shortPetalActionTitle } from './shortPetalActionTitle';
import { PersonalFlowerConnections } from './PersonalFlowerConnections';
import { validFlowerTitle } from './compactPetalActionTitle';
import { useFlowerTitles } from './useFlowerTitles';
import { PinnedPetalGarden } from './PinnedPetalGarden';

const ICONS = [Users, Sprout, Sun, Leaf, Heart, ListChecks];
export const MyPetals = ({ userId, flower, exploration, exploringPetal, exploringActionId, onContinue, onPinnedPetalChange, pinnedOnly = false }) => {
  const [archive, setArchive] = useState(() => ({ records: getLocalArchive(userId), loading: true, synced: false }));
  const [review, setReview] = useState({ items: null, state: 'loading', progress: '' });
  const [itemDraft, setItemDraft] = useState(null);
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailDraft, setDetailDraft] = useState(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [expandedPetals, setExpandedPetals] = useState({});
  const returnBlurb=useRef(null);
  useLayoutEffect(()=>{
    const blurb=returnBlurb.current,page=blurb?.closest('.matters-page');
    const heading=page?.querySelector('#matters-heading');
    if(!heading)return;
    let active=true;
    const measure=()=>{
      if(!active)return;
      const bounds=page.getBoundingClientRect();
      const titleRight=heading.getBoundingClientRect().right-bounds.left;
      const previousLeft=bounds.width*.71;
      blurb.style.setProperty('--return-blurb-left',`${titleRight+Math.max(0,previousLeft-titleRight)/4}px`);
    };
    const observer=new ResizeObserver(measure);
    observer.observe(heading);observer.observe(page);
    document.fonts.ready.then(measure);measure();
    return()=>{active=false;observer.disconnect();};
  },[pinnedOnly]);
  const garden = useRef(null);
  const resizedPetal = useRef(null);
  const resizeFlower = (petal, expanded) => {
    resizedPetal.current = petal;
    setExpandedPetals(current => expanded ? { [petal]: true } : { ...current, [petal]: false });
  };
  useLayoutEffect(() => {
    const petal = resizedPetal.current;
    if (!petal) return;
    resizedPetal.current = null;
    const section = garden.current?.querySelector(`.petal-recommendations-${PETAL_NAMES.indexOf(petal)}${expandedPetals[petal] ? '.is-expanded' : ':not(.is-expanded)'}`);
    section?.querySelector('.petal-window-size')?.focus({ preventScroll: true });
    if (pinnedOnly || window.innerWidth < 1200) section?.scrollIntoView({ block: expandedPetals[petal] ? 'start' : 'nearest', behavior: 'smooth' });
  }, [expandedPetals]);
  const dialog = useRef(null);
  const { rotation, pinnedIds, setPrimaryPin, saveRotation, rotationLoading } = usePetalPin();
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
  const recommendations = useMemo(()=>applyPetalEdits([...(review.items ?? archiveItems), ...customPetalActions(preferences)], preferences),[review.items,archiveItems,preferences]);
  const dismissed = preferences?.dismissed ?? [];
  const visible = useMemo(()=>recommendations.filter(item => !dismissed.includes(item.id)),[recommendations,dismissed]);
  useEffect(()=>{
    if(editsLoading || rotationLoading)return;
    const updated=synchronizePetalActionOrders(preferences,visible,pinnedIds);
    if(updated!==preferences)savePreferences(current=>synchronizePetalActionOrders(current,recommendations.filter(item=>!(current?.dismissed ?? []).includes(item.id)),pinnedIds));
  },[editsLoading,rotationLoading,preferences,visible,recommendations,pinnedIds,savePreferences]);
  const flowerCandidates=PETAL_NAMES.flatMap(petal=>orderedPetalActions(visible,preferences,petal,pinnedIds).slice(0,6));
  useFlowerTitles(flowerCandidates, preferences, savePreferences, editsLoading || archive.loading || review.state==='loading' || pinnedOnly, userId);
  const flowerItems=new Map(visible.map(item=>{
    const saved=preferences?.flowerTitles?.[item.id];
    return [item.id,{...item,flowerTitle:item.title || (saved?.text===item.text && validFlowerTitle(saved.title) ? saved.title : undefined)}];
  }));
  const pinnedItems = pinnedIds.map(id => visible.find(item => item.id === id)).filter(Boolean);
  const primaryPin = pinnedItems.find(item => item.id === rotation.itemId) ?? pinnedItems[0];
  const primaryPinId = primaryPin?.id ?? null;
  const pinnedPetal = primaryPin?.petal ?? null;
  const choosePrimaryPin = item => {
    setPrimaryPin(item.id);
    setExpandedPetals({});
    if (exploringActionId) onContinue(item, { explorePinned: true });
  };
  useEffect(() => { onPinnedPetalChange?.(pinnedPetal); }, [pinnedPetal, onPinnedPetalChange]);
  const permanentlyDelete = item => {
    if(!window.confirm('Permanently delete this action? It cannot be restored from hidden items. Your notes and source conversations will be kept.'))return;
    savePreferences(current=>deletePetalAction(current,item.petal,item.id));
    saveRotation(current=>pinnedPetalIds(current).includes(item.id)?togglePetalPin(current,item.id):current);
  };
  const hideSurroundingFlowers = !!exploration && !(pinnedOnly && pinnedIds.includes(exploringActionId));
  return <>
    <div className="petal-stage-spacer" />
    {!pinnedOnly && <aside ref={returnBlurb} className="petal-return-blurb" aria-label="Your petals">
      <svg viewBox="0 0 320 160" preserveAspectRatio="none" aria-hidden="true">
        <ellipse cx="160" cy="80" rx="157" ry="76" fill="none" stroke="#849362" strokeWidth="1.5" />
        <path d="M20 118Q45 153 93 150M228 150Q274 146 302 109" fill="none" stroke="#849362" strokeWidth="2" />
        <path d="M44 139Q24 139 25 124Q40 123 44 139ZM60 146Q53 127 67 123Q77 138 60 146ZM268 137Q267 117 281 118Q286 132 268 137Z" fill="#b5c58b" stroke="#849362" />
        {[ [35,132], [79,150], [290,123] ].map(([cx,cy]) => <g key={cx} transform={`translate(${cx} ${cy})`} fill="#fff6cb" stroke="#fffdf4" strokeWidth="1"><ellipse rx="4" ry="8" cy="-5" /><ellipse rx="8" ry="4" cx="5" /><ellipse rx="4" ry="8" cy="5" /><ellipse rx="8" ry="4" cx="-5" /><circle r="3" fill="#e8bf65" /></g>)}
      </svg>
      <p className="tagline"><span>Return to what resonated with you in past conversations.</span></p>
    </aside>}

    {pinnedOnly && <PinnedPetalGarden petalCounts={Object.fromEntries(PETAL_NAMES.map(petal=>[petal,visible.filter(item=>item.petal===petal).length]))} isCompletedOn={(item,date)=>isPetalCompletedOn(preferences,item.id,date)} onCompleteToday={(item,checked,date)=>savePreferences(current=>setPetalCompletedOn(current,item.id,checked,date))} completionDisabled={editsLoading} items={hideSurroundingFlowers ? [] : pinnedItems} primaryId={primaryPinId} flower={flower} exploration={exploration} exploringPetal={exploringPetal} onSelect={choosePrimaryPin} onOpen={setSelected} onNotes={item => { setNotesOpen(true); setSelected(item); }} onExplore={item => onContinue(item, { explorePinned: true })} onExpand={petal => resizeFlower(petal, true)} disabled={rotationLoading} />}

    <div ref={garden} style={pinnedOnly ? { display: Object.values(expandedPetals).some(Boolean) ? 'block' : 'none' } : undefined} className={`${exploration ? 'is-exploring ' : ''}${pinnedOnly ? `my-petals-garden stable-petal-garden explore-pinned-garden${!!primaryPin ? ' has-pinned-extension' : ''}` : 'my-petals-garden stable-petal-garden personal-flower-garden'}`}>
      {!pinnedOnly && <PersonalFlowerConnections explorationPetal={exploringPetal} layoutKey={`${exploringPetal ?? ''}:${hideSurroundingFlowers}:${pinnedOnly}:${primaryPinId}:${pinnedIds.join(',')}:${JSON.stringify(expandedPetals)}:${visible.map(item => item.petal).sort().join('|')}`} />}
      {!pinnedOnly && <div className="my-petals-flower">{flower}</div>}
      {!pinnedOnly && exploration}

      {PETAL_NAMES.map((petal, index) => {
        if (hideSurroundingFlowers || (pinnedOnly && !expandedPetals[petal])) return null;
        const Icon = ICONS[index];
        const items = orderedPetalActions(visible, preferences, petal, pinnedIds).filter(item => !pinnedOnly || (primaryPinId === item.id));
        const hiddenIds = recommendations.filter(item => item.petal === petal && dismissed.includes(item.id)).map(item => item.id);
        const restoredIds = preferences?.restoredHiddenItems?.[petal] ?? [];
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
        const personalFlower = <PersonalPetalFlower isCompletedOn={(item,date)=>isPetalCompletedOn(preferences,item.id,date)} onCompleteToday={(item,checked,date)=>savePreferences(current=>setPetalCompletedOn(current,item.id,checked,date))} completionDisabled={editsLoading} pinnedOnly={pinnedOnly} onExplore={item => onContinue(item, { explorePinned: true })} petal={petal} items={items.map(item=>flowerItems.get(item.id) ?? item)} Icon={Icon} pinnedId={primaryPinId} pinnedIds={pinnedIds} multiplePins={pinnedItems.length > 1} onOpen={pinnedOnly ? setSelected : () => resizeFlower(petal, true)} onNotes={item => { setNotesOpen(true); setSelected(item); }} onExpand={() => resizeFlower(petal, true)} />;
        return <React.Fragment key={petal}>
          {!pinnedOnly && expandedPetals[petal] && <section className={`petal-recommendations petal-recommendations-${index} personal-flower-section retained-petal-flower`} aria-label={`${petal} flower`}>
            {personalFlower}
            <div className="petal-box-controls"><button type="button" className="petal-window-size" aria-label={`Show ${petal} actions`} title="Show actions" onClick={()=>resizeFlower(petal,true)}><ChevronRight aria-hidden="true" /></button></div>
          </section>}
          <section className={`petal-recommendations petal-recommendations-${index} personal-flower-section${pinnedOnly ? ' pinned-flower-section' : ''}${items.some(item => pinnedIds.includes(item.id)) ? ' has-pinned-action' : ''}${expandedPetals[petal] ? ' is-expanded' : ''}`} aria-labelledby={`petal-recommendations-${index}`}>
          {!expandedPetals[petal] && personalFlower}
          <div className="petal-branch-flower"><PetalBranchArtwork /><div className="petal-branch-center"><Icon aria-hidden="true" /><span>{petal}</span>{pinnedOnly && <small>Pinned action</small>}</div></div>
          <div className="petal-box-controls"><h2 id={`petal-recommendations-${index}`}>{petal}</h2><span className="petal-edit-controls" hidden={pinnedOnly}>{(items.length > 0 || adding) && <button type="button" className="petal-edit-button" aria-label={`${adding ? 'Save new action item for' : 'Add action item to'} ${petal}`} title={adding ? 'Save action item' : 'Add action item'} disabled={editsLoading || (adding && !draft.text.trim())} onClick={() => { if (adding) saveAction(); else { setItemDraft(null); setDraft({ petal, text: '' }); } }}>{adding ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}</button>}{adding && <button type="button" className="petal-edit-button" aria-label={`Cancel new action item for ${petal}`} title="Cancel action item" onClick={cancelAdd}><X aria-hidden="true" /></button>}</span>{pinnedOnly && items[0] && <PetalPinButton item={items[0]} className="pinned-flower-toggle" />}<button type="button" className="petal-window-size" aria-label={`${expandedPetals[petal] ? 'Collapse' : 'Expand'} ${petal} window`} title={expandedPetals[petal] ? 'Collapse window' : 'Expand window'} aria-expanded={!!expandedPetals[petal]} onClick={() => resizeFlower(petal, !expandedPetals[petal])}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 4H4v16h16v-7" />{expandedPetals[petal] ? <path d="m21 3-10 10m0-7v7h7" /> : <path d="M14 3h7v7m0-7L11 13" />}</svg></button></div>
          <SortablePetalList items={items} getSortGroup={item => pinnedIds.includes(item.id)} disabled={pinnedOnly || editsLoading || !!itemDraft || adding} onReorder={ids => savePreferences(current => setPetalActionOrder(current, petal, ids, pinnedIds))} getClassName={item => [actionCompletionCount(preferences, item.id) > 0 ? 'is-completed' : '', pinnedIds.includes(item.id) ? 'is-pinned' : ''].filter(Boolean).join(' ')}>
          {(item, handleProps) => <>
            {itemDraft?.id === item.id ? <form className="petal-add-form petal-item-edit-form" onSubmit={event => {
              event.preventDefault();
              if (!itemDraft.text.trim() || editsLoading) return;
              savePreferences(current => editPetalAction(current, item.id, itemDraft.text));
              setItemDraft(null);
            }}>
              <label><span className="sr-only">Edit action item</span><textarea aria-label={`Edit action item: ${item.text}`} value={itemDraft.text} onChange={event => setItemDraft({ id: item.id, text: event.target.value })} maxLength={500} required autoFocus /></label>
              <div><button type="submit" aria-label="Save action item changes" title="Save changes" disabled={!itemDraft.text.trim() || editsLoading}><Check aria-hidden="true" /></button><button type="button" aria-label="Cancel action item changes" title="Cancel changes" onClick={() => setItemDraft(null)}><X aria-hidden="true" /></button><button type="button" disabled={editsLoading} onClick={() => { savePreferences(current => hidePetalAction(current, petal, item.id)); setItemDraft(null); }}>Remove</button></div>
            </form> : <>
              {pinnedOnly ? <Icon className="petal-item-icon" aria-hidden="true" /> : <button {...handleProps}><GripVertical className="petal-item-icon" aria-hidden="true" /></button>}
              <button type="button" className="petal-recommendation" onClick={() => setSelected(item)}><span>{item.text}</span></button>{pinnedOnly && <button type="button" className="pinned-action-explore" aria-label={`Explore pinned action: ${item.text}`} onClick={() => onContinue(item, { explorePinned: true })}>Explore</button>}
              <PetalPinButton item={item} className="petal-item-pin" />
              <button type="button" className="petal-hide petal-remove-action" aria-label={`Hide action item: ${item.text}`} title="Hide from view" disabled={editsLoading} onClick={() => savePreferences(current => hidePetalAction(current, petal, item.id))}><EyeOff aria-hidden="true" /></button>
              <button type="button" className="petal-hide petal-delete-action" aria-label={`Permanently delete action item: ${item.text}`} title="Permanently delete" disabled={editsLoading || rotationLoading} onClick={()=>permanentlyDelete(item)}><Trash2 aria-hidden="true" /></button>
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
          {!pinnedOnly && ((expandedPetals[petal] && (hiddenIds.length > 0 || restoredIds.length > 0)) || adding || items.some(item => item.id === itemDraft?.id)) && <div className="petal-box-edit-status">{expandedPetals[petal] && (hiddenIds.length > 0 || restoredIds.length > 0) && <button type="button" disabled={editsLoading} onClick={() => savePreferences(current => restoredIds.length > 0 ? hidePreviouslyHiddenPetalActions(current, petal) : restoreHiddenPetalActions(current, petal, hiddenIds))}>{restoredIds.length > 0 ? 'Hide previously hidden items' : 'Restore hidden items'}</button>}<p role="status">{editStatus}</p></div>}
        </section></React.Fragment>;
      })}
    </div>
    {!pinnedOnly && (archive.loading || review.state !== 'complete' || (userId && !archive.synced)) && <p className="my-petals-status" role="status">{archive.loading ? 'Loading your archive…' : review.state === 'loading' ? `Reviewing your archive for action items… ${review.progress}` : ''}{review.state === 'partial' && ' Full review is temporarily unavailable; showing extracted items. Reopen My petals to retry.'}{!archive.loading && userId && !archive.synced && ' Account history is unavailable; showing what is saved on this device.'}</p>}
    <dialog ref={dialog} className="whole-self-dialog petal-source-dialog" aria-labelledby="petal-source-heading" onClose={() => { setSelected(null); setNotesOpen(false); setDetailDraft(null); }} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      {selected && <div className="whole-self-dialog-content">
        <button type="button" className="whole-self-close" aria-label="Close recommendation" onClick={() => dialog.current?.close()} autoFocus><X aria-hidden="true" /></button>
        <button type="button" className="whole-self-close petal-detail-edit" aria-label="Edit action title and content" title="Edit title and content" disabled={editsLoading} onClick={() => setDetailDraft({ title: selected.title || shortPetalActionTitle(selected.text, { maxWords: 10, maxChars: 90 }), text: selected.text })}><SquarePen aria-hidden="true" /></button>
        <p className="discovery-eyebrow"><Leaf aria-hidden="true" /> Nourish &amp; Flourish · {selected.petal}</p>
        {detailDraft ? <form className="petal-detail-form" onSubmit={event => {
          event.preventDefault();
          if (!detailDraft.title.trim() || !detailDraft.text.trim() || editsLoading) return;
          savePreferences(current => editPetalAction(current, selected.id, detailDraft.text, detailDraft.title));
          setSelected(current => ({ ...current, title: detailDraft.title.trim(), text: detailDraft.text.trim() }));
          setDetailDraft(null);
        }}>
          <h2 id="petal-source-heading">Edit action</h2>
          <label>Title<input aria-label="Title" value={detailDraft.title} onChange={event => setDetailDraft(current => ({ ...current, title: event.target.value }))} maxLength={160} required autoFocus /></label>
          <label>Content<textarea aria-label="Content" value={detailDraft.text} onChange={event => setDetailDraft(current => ({ ...current, text: event.target.value }))} maxLength={10000} required /></label>
          <div><button type="submit" disabled={editsLoading || !detailDraft.title.trim() || !detailDraft.text.trim()}>Save changes</button><button type="button" onClick={() => setDetailDraft(null)}>Cancel</button></div>
        </form> : <><h2 id="petal-source-heading">{selected.title || shortPetalActionTitle(selected.text, { maxWords: 10, maxChars: 90 })}</h2><svg className="petal-title-flourish" viewBox="0 0 110 18" aria-hidden="true"><path d="M3 11Q28 0 55 9T107 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><p className="petal-action-description">{selected.text}</p></>}
        <PetalActionNote key={selected.id} initialOpen={notesOpen} onWorkspaceClose={() => { if (notesOpen) dialog.current?.close(); }} item={selected} preferences={preferences} onSave={savePreferences} disabled={editsLoading} status={editStatus} />
        {selected.record && <details className="petal-source-conversation">
          <summary>Review source conversation</summary>
          {selected.record.summary?.takeaway && <p>{selected.record.summary.takeaway}</p>}
          {selected.record.messages?.filter(message => ['user', 'assistant'].includes(message.role)).map((message, index) => <div key={index}><strong>{message.role === 'user' ? 'You' : 'Willow'}</strong><p>{message.content}</p></div>)}
        </details>}
        <button type="button" className="tracking-continue" onClick={() => { dialog.current?.close(); onContinue(selected); }}><Leaf aria-hidden="true" />Explore further <ChevronRight aria-hidden="true" /></button>
      </div>}
    </dialog>

  </>;
};
