import test from 'node:test';
import assert from 'node:assert/strict';
import { Gestures, hitTest, boxSelection, smartOrder } from '../src/app/gestures.mjs';
const rig = options => { const events = []; return { events, g: new Gestures(e => events.push(e), options) }; };

test('tap <200 ms; drag >=8 px draws a box from ground or unit', () => {
  const { g, events } = rig();
  g.down(1, 100, 100, 0); g.move(1, 107, 100, 50); g.up(1, 100); assert.equal(events.at(-1).type, 'tap');
  g.down(1, 100, 100, 500); g.move(1, 108, 100, 550); g.up(1, 600);
  assert.deepEqual(events.slice(-2).map(e => e.type), ['box', 'boxEnd']);
  assert.equal(events.some(e => e.type === 'camera'), false);
});
test('double tap, hold once at 400 ms, and medium press never dispatch an order', () => {
  const { g, events } = rig();
  for (const time of [0, 150]) { g.down(1, 100, 100, time); g.up(1, time + 40); }
  assert.deepEqual(events.map(e => e.type), ['tap', 'double']);
  g.down(1, 100, 100, 500); g.tick(899); assert.equal(events.length, 2); g.tick(900); g.tick(1000); g.up(1, 1100);
  assert.deepEqual(events.map(e => e.type), ['tap', 'double', 'hold']);
  g.down(1, 100, 100, 1500); g.up(1, 1750); assert.equal(events.length, 3);
});
test('second finger cancels box, pans/pinches and never leaks an order on release', () => {
  const { g, events } = rig();
  g.down(1, 100, 100, 0); g.move(1, 120, 100, 20); g.down(2, 200, 100, 30);
  g.move(2, 240, 120, 50); g.up(2, 80); g.move(1, 180, 100, 90); g.up(1, 100);
  assert.deepEqual(events.map(e => e.type), ['box', 'boxCancel', 'camera']);
  assert.ok(events[2].factor > 1); assert.equal(g.state, 'idle');
});
test('stationary second finger adds selection once; cancel/lost capture cannot become a tap', () => {
  const { g, events } = rig();
  g.down(1, 20, 20, 0); g.down(2, 150, 100, 50); g.up(2, 100); g.up(1, 120);
  assert.equal(events.filter(e => e.type === 'tap').length, 1); assert.equal(events.at(-1).additive, true);
  g.down(1, 10, 10, 500); g.cancel(); g.up(1, 600); assert.equal(events.at(-1).type, 'boxCancel');
});
test('inverted controls retain hold-drag box and bottom swipe opens sheet', () => {
  const { g, events } = rig({ invert: true });
  g.down(1, 100, 100, 0); g.move(1, 120, 100, 20); g.up(1, 30); assert.equal(events.at(-1).type, 'camera');
  g.down(1, 100, 100, 500); g.tick(900); g.move(1, 120, 100, 920); g.up(1, 950); assert.equal(events.at(-1).type, 'boxEnd');
  g.down(1, 100, 800, 1200, { bottom: true }); g.move(1, 100, 720, 1300); g.up(1, 1400); assert.equal(events.at(-1).type, 'sheet');
});
test('placement updates shadow on release but never emits a build confirmation', () => {
  const { g, events } = rig(); g.down(1, 100, 100, 0, { placement: true }); g.move(1, 150, 150, 50); g.up(1, 100);
  assert.ok(events.every(e => e.type === 'placement'));
});
test('unit impact is at least 44 CSS pixels at every visual radius and nearest wins', () => {
  for (const radius of [.1, 2, 10, 22, 40]) {
    const e = { id: 1, kind: 'unit', x: 100, y: 100, radius };
    for (const [x, y] of [[122,100],[78,100],[100,122],[100,78]]) assert.equal(hitTest({ x, y }, [e]), e);
    assert.equal(hitTest({ x: 100 + Math.max(22, radius) + .01, y: 100 }, [e]), null);
  }
  const near = { id: 2, kind: 'unit', x: 110, y: 100 }, far = { id: 1, kind: 'unit', x: 100, y: 100 };
  assert.equal(hitTest({ x: 111, y: 100 }, [far, near]), near);
  assert.equal(hitTest({ x: 111, y: 100 }, [{ ...near, visible: false }]), null);
});
test('reverse box includes own visible troops and excludes buildings, foes and offscreen', () => {
  const e = { kind: 'unit', owner: 0, x: 50, y: 50, visible: true };
  assert.deepEqual(boxSelection({ x: 80, y: 80 }, { x: 20, y: 20 }, [{ ...e, id: 1 }, { ...e, id: 2, owner: 1 }, { ...e, id: 3, kind: 'building' }, { ...e, id: 4, visible: false }]), [1]);
});
test('smart orders cover worker/combat/production, resources, attack, repair and escort', () => {
  const w = { id: 1, type: 'unit', stats: { rol: 'trabajador' } }, soldier = { id: 2, type: 'unit', stats: { rol: 'explorador' } }, p = { x: 10, z: 10 };
  assert.equal(smartOrder([w], null, p).action, 'move'); assert.equal(smartOrder([soldier], null, p).action, 'attackMove');
  assert.deepEqual(smartOrder([w,soldier], { kind: 'resource', id: 4 }, p), { action: 'gather', ids: [1], targetId: 4 });
  assert.equal(smartOrder([soldier], { owner: 1, id: 5 }, p).action, 'attack');
  assert.equal(smartOrder([w], { owner: 0, kind: 'building', id: 6, entity: { complete: false } }, p).action, 'build');
  assert.equal(smartOrder([w], { owner: 0, kind: 'building', id: 6, entity: { complete: true, hp: 5, maxHp: 10 } }, p).action, 'repair');
  assert.equal(smartOrder([soldier], { owner: 0, id: 7 }, p).action, 'escort');
  assert.equal(smartOrder([{ type: 'building' }], null, p).action, 'rally'); assert.equal(smartOrder([], null, p), null);
});

test('three fingers block all remaining pointers until release, then a fresh tap works', () => {
  const { g, events } = rig();
  g.down(1, 10, 10, 0); g.down(2, 20, 20, 10); g.down(3, 30, 30, 20);
  g.move(2, 50, 50, 30); g.up(3, 40); g.up(2, 50); g.move(1, 100, 100, 60); g.up(1, 70);
  assert.ok(events.every(e => e.type === 'boxCancel')); assert.equal(g.state, 'idle');
  g.down(4, 10, 10, 100); g.up(4, 140); assert.equal(events.at(-1).type, 'tap');
});
