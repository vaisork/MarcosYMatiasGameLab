import test from 'node:test';
import assert from 'node:assert/strict';
import { openingOrders, workersForOrder, workersOf } from '../src/app/opening-controls.mjs';
const base = { owner: 0, hp: 10, stats: { rol: 'trabajador' } };
const workers = [
  { ...base, id: 1, order: { action: 'gather', targetId: 1 } },
  { ...base, id: 2, order: { action: 'move' }, path: [] },
  { ...base, id: 3 }
];
const ids = rows => rows.map(e => e.id);
test('one-tap gathering uses one free worker and does not interrupt the previous one', () => {
  assert.deepEqual(ids(workersForOrder(workers, new Set())), [2]);
  assert.deepEqual(ids(workersForOrder(workers, new Set(), true)), [2, 3]);
  assert.deepEqual(ids(workersForOrder(workers.slice(0, 1), new Set())), []);
});
test('tapping a worker explicitly can reassign it; inactive and rival workers do not count', () => {
  assert.deepEqual(ids(workersForOrder(workers, new Set([1]))), [1]);
  const entities = workers.concat({ ...base, id: 4, owner: 1 }, { ...base, id: 5, hp: 0 });
  assert.deepEqual(ids(workersOf(entities)), [1, 2, 3]);
  assert.deepEqual(openingOrders({ entities }, new Set([1])), { workers, n: 1, picked: 1 });
});

test('worker cards explain moving, harvesting, returning and stopped cargo', async () => {
  const { workerStatus } = await import('../src/app/opening-controls.mjs');
  assert.equal(workerStatus({ order: null }), 'Libre');
  assert.equal(workerStatus({ order: { action: 'move' }, path: [[1, 2]] }), 'Caminando');
  assert.equal(workerStatus({ order: { action: 'gather' }, workTicks: 20 }), 'Cosechando');
  assert.equal(workerStatus({ order: { action: 'gather' }, cargo: 5, cargoKind: 'Brote' }), 'Trae 5 Brote');
  assert.equal(workerStatus({ order: null, cargo: 5, cargoKind: 'Brote' }), 'Carga 5 Brote');
});

test('guidance covers the first tap, optional choice and final delivery', async () => {
  const { openingGuide } = await import('../src/app/opening-controls.mjs');
  const game = { entities: [], opening: { phase: 'intro', deposited: { Brote: 0 } } };
  assert.match(openingGuide(game), /Empezar: Brote/);
  game.opening.phase = 'choice'; game.opening.deposited.Brote = 20;
  assert.match(openingGuide(game), /20 Brotes/); assert.match(openingGuide(game), /5 Prismas/);
  game.opening.phase = 'finale'; game.opening.deposited.Brote = 65;
  assert.match(openingGuide(game), /Faltan 15 Brotes/);
});
