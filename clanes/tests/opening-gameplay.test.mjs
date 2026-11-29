import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OPENING, MISSIONS, openingResult } from '../src/content/campaign.mjs';
import { parseBalance } from '../src/content/catalog.mjs';
import { createGame, issue, step, stateHash, enqueue, placeBuilding } from '../src/sim/engine.mjs';
import { findPath, idx } from '../src/path/grid.mjs';

const catalog = parseBalance(readFileSync(new URL('../docs/balance.csv', import.meta.url), 'utf8'));
const fresh = () => createGame({ catalog, mission: MISSIONS[0], seed: MISSIONS[0].seed });
const workers = game => game.entities.filter(e => e.type === 'unit');
const gather = (game, unit, targetId = 1) => issue(game, { action: 'gather', ids: [unit.id], targetId });
function until(game, condition, limit = 3000) {
  for (let n = 0; n < limit && !condition(); n++) step(game);
  assert.ok(condition(), 'condition must be reachable');
}
function mixed(game) {
  workers(game).forEach((unit, i) => gather(game, unit, i === 0 ? 2 : 1));
}

test('first order is immediate, repeated deliveries continue without more commands', () => {
  const game = fresh(), unit = workers(game)[0];
  assert.equal(gather(game, unit).accepted, true);
  until(game, () => game.opening.deposited.Brote >= 15);
  const deposits = game.events.filter(e => e.type === 'deposit');
  assert.ok(deposits[0].tick <= 4 * 30, 'first delivery within four seconds');
  for (let i = 1; i < deposits.length; i++) assert.ok(deposits[i].tick - deposits[i - 1].tick <= 5 * 30);
  assert.equal(game.commands.length, 1);
});

test('idle introduction and rejected orders do not start the optional timer', () => {
  const game = fresh();
  step(game, 2000);
  issue(game, { action: 'gather', ids: [] });
  assert.equal(game.opening.startedTick, null);
  assert.equal(game.opening.elapsed, 0);
  assert.equal(game.opening.speedExpired, false);
  gather(game, workers(game)[0]); step(game, 10);
  assert.equal(game.opening.elapsed, 10);
});

test('impossible orders explain the reason and preserve the active task and cargo', () => {
  const game = fresh(), unit = workers(game)[0];
  gather(game, unit); until(game, () => unit.cargo > 0);
  const task = unit.order, cargo = unit.cargo, path = unit.path;
  for (const [command, reason] of [
    [{ action: 'move', x: NaN, z: 2 }, 'destination'],
    [{ action: 'move', x: -1, z: 24 }, 'destination'],
    [{ action: 'gather', targetId: 999 }, 'empty-node'],
    [{ action: 'attack', targetId: 1 }, 'action'],
  ]) {
    const result = issue(game, { ...command, ids: [unit.id] });
    assert.equal(result.accepted, false); assert.equal(result.reason, reason);
    assert.equal(game.events.at(-1).type, 'order-rejected');
    assert.ok(game.events.at(-1).message.length > 10);
    assert.equal(unit.order, task); assert.equal(unit.cargo, cargo); assert.equal(unit.path, path);
  }
  assert.equal(issue(game, { action: 'stop', ids: [999] }).reason, 'no-worker');
});

test('unreachable and water targets reject atomically for the whole selection', () => {
  const game = fresh(), units = workers(game);
  for (const [x, z] of [[19, 20], [21, 20], [20, 19], [20, 21]]) game.map.terrain[idx(x, z)] = 2;
  gather(game, units[0]); const old = units[0].order;
  assert.equal(issue(game, { action: 'move', ids: units.map(e => e.id), x: 20, z: 20 }).reason, 'unreachable');
  assert.equal(units[0].order, old); assert.equal(units[1].order, null);
  assert.equal(issue(game, { action: 'move', ids: [units[0].id], x: 19, z: 20 }).reason, 'destination');
});

test('reassigning a carrier delivers its original resource once before harvesting the new one', () => {
  const game = fresh(), unit = workers(game)[0];
  gather(game, unit); until(game, () => unit.cargo > 0);
  const cargo = unit.cargo;
  gather(game, unit, 2);
  until(game, () => game.opening.deposited.Prisma > 0);
  assert.equal(game.opening.deposited.Brote, cargo);
  assert.equal(game.events.filter(e => e.type === 'deposit' && e.kind === 'Brote').length, 1);
});

test('stop and move preserve cargo; gathering resumes delivery without duplication', () => {
  const game = fresh(), unit = workers(game)[0];
  gather(game, unit); until(game, () => unit.cargo > 0);
  const cargo = unit.cargo;
  issue(game, { action: 'stop', ids: [unit.id] }); step(game, 90);
  assert.equal(unit.cargo, cargo); assert.equal(game.opening.deposited.Brote, 0);
  issue(game, { action: 'move', ids: [unit.id], x: 10, z: 26 }); step(game, 90);
  assert.equal(unit.cargo, cargo);
  gather(game, unit, 2); until(game, () => game.opening.deposited.Brote > 0);
  assert.equal(game.opening.deposited.Brote, cargo);
});

test('exhausted nodes deliver the last partial load and signal idle once', () => {
  const game = fresh(), unit = workers(game)[0]; game.map.resources[0].amount = 2;
  gather(game, unit); step(game, 600);
  assert.equal(game.opening.deposited.Brote, 2);
  assert.equal(game.events.filter(e => e.type === 'worker-idle').length, 1);
  assert.equal(unit.order, null);
});

test('recruit requires the milestone, costs once and joins the harvest automatically', () => {
  const game = fresh();
  assert.equal(issue(game, { action: 'recruit' }).reason, 'locked');
  mixed(game); until(game, () => game.opening.deposited.Brote >= OPENING.choiceAt);
  const before = game.players[0].resources.Brote;
  assert.equal(issue(game, { action: 'recruit' }).accepted, true);
  assert.equal(game.players[0].resources.Brote, before - OPENING.recruitCost);
  assert.equal(game.opening.deposited.Brote, before);
  assert.equal(workers(game).length, 4);
  assert.equal(workers(game).at(-1).order.action, 'gather');
  assert.equal(issue(game, { action: 'recruit' }).reason, 'choice-made');
  assert.equal(issue(game, { action: 'upgrade' }).reason, 'choice-made');
  until(game, () => game.result);
  assert.equal(game.result.stars, 3);
  assert.ok(game.players[0].resources.Brote < 80, 'spending never subtracts from the mission objective');
});

test('upgrade requires Prisma, doubles Brote capacity and preserves deposited challenge credit', () => {
  const game = fresh();
  gather(game, workers(game)[1]); gather(game, workers(game)[2]);
  until(game, () => game.opening.deposited.Brote >= OPENING.choiceAt);
  assert.equal(issue(game, { action: 'upgrade' }).reason, 'resources');
  assert.equal(game.opening.choice, null);
  gather(game, workers(game)[0], 2);
  until(game, () => game.players[0].resources.Prisma >= OPENING.upgradeCost);
  assert.equal(issue(game, { action: 'upgrade' }).accepted, true);
  const after = game.eventId;
  until(game, () => game.result);
  assert.ok(game.events.some(e => e.id > after && e.type === 'cargo-ready' && e.kind === 'Brote' && e.amount === 10));
  assert.equal(game.result.stars, 3);
  assert.ok(game.opening.deposited.Prisma >= 10);
  assert.equal(game.players[0].resources.Prisma, game.opening.deposited.Prisma - OPENING.upgradeCost);
});

test('milestones, challenge, victory and stars fire once in order and stop the simulation', () => {
  const game = fresh(); mixed(game); until(game, () => game.result);
  assert.deepEqual(game.events.filter(e => e.type === 'milestone').map(e => e.percent), [25, 50, 75]);
  for (const type of ['mission-started', 'challenge-earned', 'victory', 'stars-awarded']) assert.equal(game.events.filter(e => e.type === type).length, 1);
  assert.equal(game.events.at(-2).type, 'victory'); assert.equal(game.events.at(-1).type, 'stars-awarded');
  assert.equal(game.opening.phase, 'won');
  const hash = stateHash(game); step(game, 2000); assert.equal(stateHash(game), hash);
  assert.equal(gather(game, workers(game)[0]).reason, 'finished');
});

test('speed star has an exact boundary, never causes a loss, and needs teamwork', () => {
  assert.equal(openingResult({ Brote: 80, Prisma: 10 }, OPENING.speedTicks - 1).stars, 3);
  assert.equal(openingResult({ Brote: 80, Prisma: 10 }, OPENING.speedTicks).stars, 2);
  const game = fresh(); gather(game, workers(game)[0]); until(game, () => game.result);
  assert.equal(game.result.stars, 1, 'a solo harvest finishes safely without optional stars');
  assert.equal(game.events.filter(e => e.type === 'challenge-expired').length, 1);
});

test('two Brote workers and one Prisma worker allow reading and a three-star finish', () => {
  const game = fresh();
  gather(game, workers(game)[1]); step(game, 4 * 30);
  gather(game, workers(game)[0], 2); step(game, 4 * 30);
  gather(game, workers(game)[2]);
  until(game, () => game.result);
  assert.equal(game.result.stars, 3);
  assert.ok(game.opening.elapsed < OPENING.speedTicks - 5 * 30, 'at least five seconds spare');
});

test('replay of commands is deterministic with grouped ticks, including event ids and decisions', () => {
  const a = fresh(); mixed(a); step(a, 300); issue(a, { action: 'recruit' }); until(a, () => a.result);
  const b = fresh();
  for (const command of a.commands) { step(b, command.tick - b.tick); issue(b, command); }
  step(b, a.tick - b.tick);
  assert.equal(stateHash(a), stateHash(b)); assert.deepEqual(a.events, b.events);
});

test('simulation retains entity storage and bounds feedback history during repeated input', () => {
  const game = fresh(), entities = game.entities, unit = workers(game)[0];
  step(game, 50); assert.equal(game.entities, entities);
  const ids = [unit.id]; issue(game, { action: 'stop', ids, tick: 999 }); ids.length = 0;
  assert.deepEqual(game.commands[0].ids, [unit.id]); assert.equal(game.commands[0].tick, 50);
  for (let i = 0; i < 200; i++) issue(game, { action: 'stop', ids: [unit.id] });
  assert.equal(game.events.length, 128);
  assert.equal(new Set(game.events.map(e => e.id)).size, 128);
});

test('mission does not expose skirmish production or construction', () => {
  const game = fresh(); game.players[0].resources.Brote = 1000;
  assert.equal(placeBuilding(game, 0, 'Taller de Brotes', 15, 25), null);
  assert.equal(enqueue(game, 0, 'Zarzapaso'), false);
  assert.equal(game.entities.some(e => e.owner === 1), false);
});

test('reused path scratch keeps routes independent and handles same-cell gathering', () => {
  const game = fresh(), unit = workers(game)[0];
  const first = findPath(game.map, 8, 24, 13, 24), copy = structuredClone(first);
  findPath(game.map, 10, 28, 12, 28); assert.deepEqual(first, copy);
  unit.x = 13.99; unit.z = 24.99; gather(game, unit);
  until(game, () => game.opening.deposited.Brote > 0);
  assert.equal(findPath(game.map, 0, 0, 1, 0).some(([x, z]) => x < 0 || z < 0), false);
});

test('both mid-mission choices improve completion time without sacrificing the Prisma star', () => {
  const baseline = fresh(); mixed(baseline); until(baseline, () => baseline.result);
  for (const action of ['recruit', 'upgrade']) {
    const game = fresh(); mixed(game);
    until(game, () => game.opening.deposited.Brote >= OPENING.choiceAt && game.players[0].resources.Prisma >= OPENING.upgradeCost);
    assert.equal(issue(game, { action }).accepted, true);
    until(game, () => game.result);
    assert.equal(game.result.stars, 3);
    assert.ok(game.tick <= baseline.tick - 3 * 30, `${action} saves at least three seconds`);
  }
});
