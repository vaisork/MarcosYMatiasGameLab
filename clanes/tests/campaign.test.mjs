import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, isUnlocked, loadProgress, saveMission } from '../src/content/campaign.mjs';
const mission = MISSIONS[0];

test('campaign keeps the best recorded result and does not link unfinished levels', () => {
  let data = '{corrupt';
  const storage = { getItem: () => data, setItem: (_, value) => { data = value; } };
  assert.deepEqual(loadProgress(storage), {});
  assert.equal(isUnlocked(mission, {}), true);
  assert.equal(saveMission(storage, mission.id, 3), true);
  assert.equal(saveMission(storage, mission.id, 1), true);
  const saved = loadProgress(storage);
  assert.equal(saved[mission.id], 3);
  assert.equal(isUnlocked(MISSIONS[1], saved), false);
  assert.equal(isUnlocked({ ...MISSIONS[1], ready: true }, saved), true);
  assert.equal(saveMission(storage, mission.id, 10), false);
  assert.equal(saveMission({ getItem: () => null, setItem: () => { throw Error('disabled'); } }, mission.id, 3), false);
});
