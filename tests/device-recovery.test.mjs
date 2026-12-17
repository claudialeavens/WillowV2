import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = (await readFile(new URL('../src/accountSync.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\n/gm, '').replaceAll('export ', '')
  + '\nglobalThis.api = { prepareAccountSession, recoverThisDevice };';

function device() {
  const values = {};
  const restored = [];
  const storage = { getItem: key => values[key] ?? null, setItem: (key, value) => { values[key] = value; }, removeItem: key => { delete values[key]; } };
  const localStorage = new Proxy(storage, { ownKeys: () => Object.keys(values), getOwnPropertyDescriptor: () => ({ configurable: true, enumerable: true }) });
  const context = { localStorage, restoreDesktopTracking: async (id, records) => restored.push({ id, records }), getArchive: async () => ({ synced: true }), window: { dispatchEvent() {} }, CustomEvent: class {} };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { api: context.api, values, restored };
}

test('desktop baseline survives cloud refreshes and repeated session events', async () => {
  const { api, values, restored } = device();
  const key = 'willow-tracking-v1:desktop:petalRecommendations';
  values[key] = JSON.stringify({ value: { notes: { a: 'Desktop note' } } });
  await api.prepareAccountSession({ user: { id: 'desktop' } });
  values[key] = JSON.stringify({ value: { notes: { a: 'Older cloud note' } } });
  await api.prepareAccountSession({ user: { id: 'desktop' } });
  await api.recoverThisDevice('desktop');
  assert.equal(restored[0].records.petalRecommendations.value.notes.a, 'Desktop note');
  assert.equal(restored[0].id, 'desktop');
});

test('another account cannot restore the desktop account baseline', async () => {
  const { api, values, restored } = device();
  values['willow-tracking-v1:desktop:habit'] = JSON.stringify({ value: { title: 'Walk' } });
  await api.prepareAccountSession({ user: { id: 'desktop' } });
  await api.prepareAccountSession({ user: { id: 'other' } });
  await assert.rejects(api.recoverThisDevice('other'), /No saved device copy/);
  assert.equal(restored.length, 0);
});
