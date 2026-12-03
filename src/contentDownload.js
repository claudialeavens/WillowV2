import { habitGoals } from './habitGoals.js';
import { PETAL_NAMES, archiveRecommendations } from './petalRecommendations.js';
import { reviewedPetalActionId } from './archivePetalReview.js';
import { applyPetalEdits, customPetalActions, orderedPetalActions, actionCompletionCount } from './customPetalActions.js';
import { pinnedPetalIds, primaryPetalPin } from './petalInspiration.js';

export function buildContentSummary({ habit, reminders = [], preferences = {}, rotation, records = [], reviewCache = {}, userId, now = new Date() }) {
  const owned = records.filter(record => record.user_id === (userId ?? null));
  const actions = owned.flatMap(record => {
    const cached = reviewCache?.[record.id]?.items;
    return Array.isArray(cached) ? cached.filter(item => typeof item?.text === 'string' && PETAL_NAMES.includes(item.petal)).map(item => ({ ...item, id: reviewedPetalActionId(record.id, item.text) })) : archiveRecommendations([record], userId);
  });
  const unique = [...new Map([...actions, ...customPetalActions(preferences)].map(item => [item.id, item])).values()];
  const visible = applyPetalEdits(unique, preferences).filter(item => !(preferences.dismissed ?? []).includes(item.id));
  const pinned = pinnedPetalIds(rotation);
  const primary = primaryPetalPin(rotation);
  const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  return {
    date: now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }),
    filenameDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    focus: habit?.title ?? '', intention: habit?.intention ?? '', reflection: habit?.note ?? '',
    goals: habit ? habitGoals(habit).map(goal => ({ title: goal.title, completed: goal.days.includes(day) })) : [],
    reminders: reminders.map(({ title, message }) => ({ title, message })),
    petals: PETAL_NAMES.map(petal => ({ petal, items: orderedPetalActions(visible, preferences, petal).map(item => ({ text: item.text, pinned: pinned.includes(item.id), primary: primary === item.id, completions: actionCompletionCount(preferences, item.id), note: preferences.notes?.[item.id] ?? '' })) })).filter(group => group.items.length),
  };
}

export function summaryText(summary) {
  const lines = ['WILLOW — MY CONTENT', summary.date, '', 'TODAY’S CHECK-IN', ...[summary.focus, summary.intention].filter(Boolean), ...summary.goals.map(goal => `[${goal.completed ? 'x' : ' '}] ${goal.title}`)];
  if (!summary.goals.length) lines.push('No check-in goals saved yet.');
  if (summary.reflection) lines.push('', 'My reflection:', summary.reflection);
  lines.push('', 'MY REMINDERS');
  if (!summary.reminders.length) lines.push('No reminders saved yet.');
  for (const reminder of summary.reminders) lines.push('', reminder.title, reminder.message);
  lines.push('', 'MY PETALS');
  if (!summary.petals.length) lines.push('No petal actions saved yet.');
  for (const group of summary.petals) {
    lines.push('', group.petal);
    for (const item of group.items) {
      lines.push(`- ${item.text}${item.primary ? ' [PRIMARY PIN]' : item.pinned ? ' [PINNED]' : ''}`);
      if (item.completions) lines.push(`  Completed ${item.completions} time${item.completions === 1 ? '' : 's'}`);
      if (item.note) lines.push('  My notes:', item.note);
    }
  }
  return lines.join('\n') + '\n';
}

export function downloadText(summary) {
  const url = URL.createObjectURL(new Blob([summaryText(summary)], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `willow-content-${summary.filenameDate}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function summaryPdfDefinition(summary) {
  const section = text => ({ text, style: 'section', headlineLevel: 1, margin: [0, 22, 0, 10] });
  const paragraph = text => ({ text, margin: [0, 0, 0, 7] });
  const content = [
    { text: 'W I L L O W', color: '#79865e', fontSize: 12 },
    { text: 'What matters to you', style: 'title', margin: [0, 14, 0, 8] },
    { text: summary.date, color: '#727964', margin: [0, 0, 0, 10] },
    section('Today’s check-in'),
    ...[summary.focus, summary.intention].filter(Boolean).map(paragraph),
    ...summary.goals.map(goal => ({ text: `${goal.completed ? 'Completed today' : 'Not checked in today'}  ·  ${goal.title}`, margin: [0, 0, 0, 6] })),
    ...(!summary.goals.length ? [paragraph('No check-in goals saved yet.')] : []),
    ...(summary.reflection ? [{ text: 'My reflection', bold: true, margin: [0, 9, 0, 5] }, paragraph(summary.reflection)] : []),
    section('My reminders'),
    ...(!summary.reminders.length ? [paragraph('No reminders saved yet.')] : []),
    ...summary.reminders.flatMap(item => [{ text: item.title, bold: true, margin: [0, 6, 0, 5] }, paragraph(item.message)]),
    section('My petals'),
    ...(!summary.petals.length ? [paragraph('No petal actions saved yet.')] : []),
    ...summary.petals.flatMap(group => [
      { text: group.petal, style: 'category', headlineLevel: 2, margin: [0, 12, 0, 8] },
      ...group.items.flatMap(item => [
        { unbreakable: true, stack: [
        ...(item.pinned ? [{ text: item.primary ? 'PRIMARY PIN' : 'PINNED', color: '#8b672d', fontSize: 9, bold: true, margin: [0, 8, 0, 4] }] : []),
        { text: item.text, bold: true, margin: [0, item.pinned ? 0 : 6, 0, 5] },
        ] },
        ...(item.completions ? [{ text: `Completed ${item.completions} time${item.completions === 1 ? '' : 's'}`, color: '#727964', margin: [0, 0, 0, 5] }] : []),
        ...(item.note ? [{ text: 'My notes', italics: true, margin: [0, 3, 0, 4] }, paragraph(item.note)] : []),
      ]),
    ]),
  ];
  return {
    info: { title: 'Willow — My content', author: 'Willow', subject: 'Your check-in, reminders, and petal actions' },
    pageSize: 'A4', pageMargins: [48, 46, 48, 50],
    defaultStyle: { font: 'Roboto', fontSize: 11, lineHeight: 1.3, color: '#35513a' },
    styles: { title: { fontSize: 28, bold: true }, section: { fontSize: 19, bold: true, color: '#48613f' }, category: { fontSize: 14, bold: true, color: '#72804f' } },
    background: () => ({ canvas: [{ type: 'rect', x: 0, y: 0, w: 595.28, h: 841.89, color: '#fffdf6' }] }),
    footer: (page, pages) => ({ columns: [{ text: 'Willow · Your personal summary', alignment: 'left' }, { text: `${page} / ${pages}`, alignment: 'right' }], margin: [48, 18, 48, 0], fontSize: 9, color: '#727964' }),
    pageBreakBefore: (node, followingNodes) => !!node.headlineLevel && followingNodes.length === 0,
    content,
  };
}

export async function downloadPdf(summary) {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  pdfMake.addVirtualFileSystem(fonts.pdfMake?.vfs ?? fonts);
  await new Promise(resolve => pdfMake.createPdf(summaryPdfDefinition(summary)).download(`willow-summary-${summary.filenameDate}.pdf`, resolve));
}
