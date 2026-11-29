import test from 'node:test';
import assert from 'node:assert/strict';
import { colors, dawn, groundTone, sample } from '../src/render/nimbora.mjs';
import { walk, squash, hop, orderKey, milestone, turn } from '../src/render/motion.mjs';
import { makeMap } from '../src/path/grid.mjs';

test('terrain tints are deterministic, bounded and use the map palette', () => {
  for (const seed of [917, 1, 4294967295]) {
    const map = makeMap(seed);
    for (const [i, terrain] of map.terrain.entries()) {
      const x = i % map.size, z = Math.floor(i / map.size);
      const tone = groundTone(x, z, terrain, seed);
      const [a, b, mix] = tone;
      assert.deepEqual(tone, groundTone(x, z, terrain, seed));
      assert.ok(colors[a] && colors[b] && mix >= 0 && mix <= 1);
      const n = sample(x, z, seed);
      assert.ok(n >= 0 && n <= 1);
      if (terrain === 2) assert.equal(a, 'water');
    }
  }
});

test('forest palette frames the bases without marking another playable tile type', () => {
  for (const x of [8, 39]) {
    const [ground, clearing, amount] = groundTone(x, 24, 0, 917);
    assert.equal(ground, 'meadow');
    assert.equal(clearing, 'clearing');
    assert.ok(amount > .9);
  }
  assert.equal(groundTone(24, 24, 0, 917)[1], 'canopy');
});

test('dawn palette keeps every tone name so groundTone works for both times of day', () => {
  assert.deepEqual(Object.keys(dawn).sort(), Object.keys(colors).sort());
  for (const value of Object.values(dawn)) assert.match(value, /^#[0-9a-f]{6}$/);
  assert.notEqual(dawn.hidden, colors.hidden);
});

test('walk cycle swings legs against arms only while moving', () => {
  assert.deepEqual(walk(1.3, false), { leg: 0, arm: 0, bob: 0 });
  const pose = walk(Math.PI / 2, true);
  assert.ok(pose.leg > .7 && pose.arm < -.5 && pose.bob >= 0 && pose.bob <= .06);
});

test('squash and hop start and end at rest and peak in between', () => {
  for (const u of [0, 1, -.2, 1.5]) assert.deepEqual(squash(u), { sx: 1, sy: 1 });
  const mid = squash(.25);
  assert.ok(mid.sx > 1 && mid.sy < 1, 'early phase squashes wide and low');
  assert.ok(Math.abs(mid.sx - 1) < .33 && Math.abs(mid.sy - 1) < .33);
  assert.equal(hop(0), 0); assert.equal(hop(1), 0);
  assert.ok(Math.abs(hop(.5) - .3) < 1e-9);
});

test('order keys change only when the order changes', () => {
  assert.equal(orderKey(null), '');
  const a = orderKey({ action: 'gather', targetId: 3, x: 13, z: 24 });
  assert.equal(a, orderKey({ action: 'gather', targetId: 3, x: 13.4, z: 24.2 }));
  assert.notEqual(a, orderKey({ action: 'move', targetId: null, x: 13, z: 24 }));
});

test('milestones fire once per quarter of the 80 Carga goal', () => {
  assert.equal(milestone(10, 20, 80), .25);
  assert.equal(milestone(20, 30, 80), null);
  assert.equal(milestone(30, 40, 80), .5);
  assert.equal(milestone(50, 60, 80), .75);
  assert.equal(milestone(70, 80, 80), null);
});

test('turn takes the shortest way around and never overshoots', () => {
  assert.ok(Math.abs(turn(0, .1, .25) - .1) < 1e-9);
  assert.ok(Math.abs(turn(0, 1, .25) - .25) < 1e-9);
  assert.ok(turn(.1, Math.PI * 2 - .1, .25) < .1, 'crossing zero goes the short way');
});
