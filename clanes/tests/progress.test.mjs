import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, loadProgress, saveMission, isUnlocked } from '../src/content/campaign.mjs';
const key = 'guerra-de-clanes.campana.v2', id = MISSIONS[0].id;
function storage(values = {}) {
  const data = new Map(Object.entries(values));
  return { data, getItem: name => data.get(name) ?? null, setItem: (name, value) => data.set(name, value) };
}
const record = stars => JSON.stringify({ version: 2, missions: { [id]: stars } });

test('legacy results migrate to version 2 and poorer retries never overwrite the best stars', () => {
  const s = storage({ 'guerra-de-clanes.campana.v1': JSON.stringify({ [id]: 3 }) });
  assert.equal(saveMission(s, id, 1), true);
  assert.deepEqual(JSON.parse(s.data.get(key)), { version: 2, missions: { [id]: 3 } });
  assert.equal(loadProgress(s)[id], 3);
});

test('corrupt primary recovers from backup; malformed records and unknown mission ids are discarded', () => {
  const s = storage({ [key]: '{broken', [`${key}.backup`]: record(3) });
  assert.equal(loadProgress(s)[id], 3);
  assert.equal(saveMission(s, id, 2), true);
  assert.equal(loadProgress(s)[id], 3);
  for (const value of [null, [], { version: 2, missions: [] }, { version: 2, missions: { [id]: '3', stranger: 3 } }]) {
    assert.deepEqual(loadProgress(storage({ [key]: JSON.stringify(value) })), {});
  }
  assert.equal(saveMission(storage(), MISSIONS[1].id, 3), false);
  for (const m of MISSIONS.slice(1)) assert.equal(isUnlocked(m, { [id]: 3 }), false);
});

test('interrupted primary write still leaves a recoverable best result in backup', () => {
  const s = storage({ [key]: record(1) }), write = s.setItem;
  s.setItem = (name, value) => { if (name === key) throw Error('interrupted'); write(name, value); };
  assert.equal(saveMission(s, id, 3), false);
  assert.equal(loadProgress(s)[id], 3);
});

test('unreadable storage and newer versions are not overwritten; a retry can recover', () => {
  let writes = 0;
  const denied = { getItem() { throw Error('denied'); }, setItem() { writes++; } };
  assert.deepEqual(loadProgress(denied), {}); assert.equal(saveMission(denied, id, 3), false); assert.equal(writes, 0);
  const future = JSON.stringify({ version: 99, missions: { [id]: 3 } }), s = storage({ [key]: future });
  assert.equal(saveMission(s, id, 1), false); assert.equal(s.data.get(key), future);
  s.data.delete(key); assert.equal(saveMission(s, id, 2), true); assert.equal(loadProgress(s)[id], 2);
});
