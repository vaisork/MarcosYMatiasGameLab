import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { STARTER_IDS, PHASES, phaseItems } from '../game.mjs';
const data = JSON.parse(await readFile(new URL('../data/units.json', import.meta.url)));
const es = JSON.parse(await readFile(new URL('../data/es.json', import.meta.url)));
const units = STARTER_IDS.map(id => data.data.find(u => u.id === id));

test('starter: ocho perfiles reclutables y tres invocados, sin variantes añadidas', () => {
  assert.deepEqual(STARTER_IDS, ['marine', 'marauder', 'medic', 'raynor', 'pdd', 'zergling', 'roach', 'queen', 'kerrigan', 'omegaworm', 'roachling']);
  assert.equal(new Set(data.data.map(u => u.id)).size, data.data.length);
  assert.equal(data.meta.count, data.data.length);
  assert.deepEqual(units.filter(u => u.summoned).map(u => u.id), ['pdd', 'omegaworm', 'roachling']);
  assert.deepEqual(units.filter(u => u.race === 'terran').map(u => u.id), ['marine', 'marauder', 'medic', 'raynor', 'pdd']);
  assert.equal(data.meta.dataVersion, '67b4011ab183');
  assert.match(data.meta.legal, /non-commercial reference/);
});

test('perfiles completos: conservar valores nulos y armas vacías de las estructuras', () => {
  for (const u of units) {
    assert.ok(u.name && u.base && u.factionTags.length && u.combatTags.length, u.id);
    assert.deepEqual(Object.keys(u.stats).sort(), ['armour', 'evade', 'hitPoints', 'shield', 'size', 'speed']);
    assert.ok(u.supplyByModels.length, u.id);
    assert.ok(u.summoned || u.compositions.length, u.id);
    for (const a of u.abilities) assert.ok(a.name && a.text && a.kind && ['Any', ...PHASES].includes(a.phase), u.id);
    for (const w of [...u.weapons, ...u.upgrades.filter(up => up.weapon).map(up => up.weapon)]) {
      for (const key of ['name', 'phase', 'range', 'target', 'rateOfAttack', 'hit', 'surgeType', 'surgeDice', 'damage', 'keywords']) assert.ok(key in w, `${u.id}.${key}`);
      assert.ok(['Assault', 'Combat'].includes(w.phase));
    }
  }
  assert.equal(units.find(u => u.id === 'queen').stats.evade, null);
  assert.equal(units.find(u => u.id === 'pdd').stats.speed, null);
  assert.deepEqual(units.find(u => u.id === 'omegaworm').weapons, []);
});

test('español cubre todos los IDs, habilidades, mejoras, armas, etiquetas y términos de los perfiles', () => {
  assert.equal(es.meta.dataVersion, data.meta.dataVersion);
  assert.deepEqual(Object.keys(es.units), STARTER_IDS);
  const translated = value => {
    assert.ok(typeof es.terms[value] === 'string' && es.terms[value].trim(), value);
    assert.ok(es.terms[value] === value || es.terms[value].includes(`(${value})`), `Original ausente: ${value}`);
  };
  for (const u of units) {
    translated(u.name);
    assert.equal(es.units[u.id].name, es.terms[u.name]);
    [...u.factionTags, ...u.combatTags, u.combatRole, u.armySlot].filter(Boolean).forEach(translated);
    for (const [group, entries] of [['abilities', u.abilities], ['upgrades', u.upgrades]]) {
      assert.deepEqual(Object.keys(es.units[u.id][group]), entries.map(a => a.name));
      for (const a of entries) {
        const text = es.units[u.id][group][a.name];
        if (a.text === null) assert.equal(text, null);
        else assert.ok(typeof text === 'string' && text.trim() && text !== a.text, `${u.id}: ${a.name}`);
      }
    }
    for (const a of [...u.abilities, ...u.weapons, ...u.upgrades, ...u.upgrades.filter(up => up.weapon).map(up => up.weapon)]) {
      for (const key of ['name', 'phase', 'target', 'replaces']) if (a[key]) translated(a[key]);
      if (typeof a.range === 'string') translated(a.range);
      for (const word of a.keywords ?? []) translated(word);
      for (const word of a.surgeType ?? []) translated(word);
      for (const part of a.kind?.split(' · ') ?? []) if (!/^[\dX]+ (CP|BM)$/.test(part)) translated(part);
    }
  }
});

test('Phase Boxes: armas exclusivas de su fase; Any respeta el requisito de activación', () => {
  const marine = units.find(u => u.id === 'marine');
  assert.deepEqual(phaseItems(marine, 'Movement').abilities.map(a => a.name), ['Stimpack']);
  assert.equal(phaseItems(marine, 'Movement').weapons.length, 0);
  assert.deepEqual(phaseItems(marine, 'Assault').weapons.map(w => w.name), ['C-14 Rifle']);
  assert.deepEqual(phaseItems(marine, 'Combat').weapons.map(w => w.name), ['Strike']);
  const queen = units.find(u => u.id === 'queen');
  assert.ok(phaseItems(queen, 'Combat').abilities.some(a => a.name === 'Spawn Creep Tumor'));
  const scoring = phaseItems(queen, 'Scoring');
  assert.equal(scoring.weapons.length, 0);
  assert.ok(!scoring.abilities.some(a => a.kind.startsWith('Active')));
  assert.ok(scoring.abilities.some(a => a.name === 'Transfusion'));
  assert.ok(scoring.abilities.some(a => a.name === 'Psionic Link'));
  assert.deepEqual(phaseItems(units.find(u => u.id === 'pdd'), 'Movement').abilities.map(a => a.name), ['Point Defense Laser', 'Gliding', 'Structure']);
});
