import test from 'node:test';
import assert from 'node:assert/strict';
import { PHASES, newGame, advance, pass, validState, loadGame, saveGame, STORAGE_KEY } from '../game.mjs';
import { GUIDE } from '../guide.mjs';
const start = () => advance(advance(newGame()), { starter: 0 });
const finishPhase = s => pass(pass(s));
function scoring(s = start()) {
  while (s.phase < 3) {
    if (s.stage === 'choose') s = advance(s, { starter: s.first });
    s = finishPhase(s);
  }
  return s;
}

test('secuencia oficial y citas en cada paso de la guía', () => {
  assert.deepEqual(PHASES, ['Movement', 'Assault', 'Combat', 'Scoring']);
  assert.deepEqual(GUIDE.map(p => p.title), ['Movimiento', 'Asalto', 'Combate', 'Puntuación y limpieza']);
  for (const phase of GUIDE) for (const [title, text, ref] of phase.steps) {
    assert.ok(title && text);
    assert.match(ref, /Part \d+\.\d+/);
  }
});

test('elección del primer activador, alternancia y pasar no son avanzar fase', () => {
  let s = advance(newGame({ first: 1, faction: 'zerg' }));
  assert.equal(s.stage, 'choose');
  assert.deepEqual(advance(s), s, 'sin decisión de iniciativa no se empieza');
  s = advance(s, { starter: 0 });
  s = advance(s);
  assert.equal(s.active, 1);
  assert.equal(s.phase, 0);
  s = pass(s);
  assert.equal(s.first, 1, 'el primer pase toma el marcador');
  assert.equal(s.active, 0);
  s = advance(s);
  assert.equal(s.active, 0, 'quien pasó no vuelve a activar');
  s = pass(s);
  assert.equal(s.phase, 1);
  assert.equal(s.stage, 'choose');
  assert.equal(s.first, 1);
  assert.ok(validState(s));
});

test('pasar en Combate conserva la ficha de primer jugador',()=>{
  const s=advance(start(),{starter:1});
  s.phase=2;s.first=0;s.active=1;s.passed=[false,false];
  const next=pass(s);
  assert.equal(next.first,0);
  assert.equal(next.active,0);
});

test('ronda completa: movimiento, asalto, combate, seis pasos de puntuación e iniciativa', () => {
  let s = start();
  for (let phase = 0; phase < 3; phase++) {
    assert.equal(s.phase, phase);
    assert.equal(s.round, 1);
    s = finishPhase(s);
    if (s.phase < 3) s = advance(s, { starter: 1 });
  }
  assert.equal(s.stage, 'scoring');
  for (let step = 0; step < 5; step++) {
    assert.equal(s.step, step);
    s = advance(s);
    assert.equal(s.round, 1);
  }
  assert.deepEqual(advance(s), s, 'el empate necesita registrar ganador del Roll-Off');
  s = advance(s, { tieWinner: 1 });
  assert.equal(s.round, 2);
  assert.equal(s.phase, 0);
  assert.equal(s.stage, 'start');
  assert.equal(s.first, 1);
  assert.ok(validState(s));
});

test('iniciativa de siguiente ronda corresponde a menos VP; contadores y bandos se conservan', () => {
  let s = scoring();
  s.players[0].points = 8;
  s.players[1].points = 3;
  s.players[0].supply = 2;
  for (let i = 0; i < 6; i++) s = advance(s);
  assert.equal(s.first, 1);
  assert.equal(s.round, 2);
  assert.equal(s.players[0].supply, 2);
  assert.equal(s.players[0].points, 8);
  assert.equal(s.players[0].faction, 'terran');
});

test('final por condición especial o límite de misión, sin inventar una ronda adicional', () => {
  let s = scoring();
  s = advance(advance(s));
  s = advance(s, { endGame: true });
  assert.equal(s.stage, 'ended');
  assert.deepEqual(advance(s), s);
  assert.ok(validState(s));
  let full = newGame();
  for (let round = 1; round <= 5; round++) {
    full = scoring(advance(advance(full), { starter: 0 }));
    full = advance(advance(full));
    full = advance(full);
    if (round < 5) {
      for (let i = 0; i < 3; i++) full = advance(full, { tieWinner: 0 });
      assert.equal(full.round, round + 1);
    }
  }
  assert.equal(full.stage, 'ended');
  assert.equal(full.round, 5);
  const short = scoring(advance(advance(newGame({ rounds: 1 })), { starter: 1 }));
  assert.equal(advance(advance(advance(short))).stage, 'ended');
});

test('persistencia: recarga fiel, JSON dañado, almacenamiento bloqueado y estados inválidos', () => {
  let value = null;
  const storage = { getItem: key => { assert.equal(key, STORAGE_KEY); return value; }, setItem: (key, text) => { assert.equal(key, STORAGE_KEY); value = text; } };
  assert.equal(loadGame(storage).state, null);
  const s = pass(start());
  assert.equal(saveGame(storage, s), '');
  assert.deepEqual(loadGame(storage).state, s);
  value = '{bad';
  assert.ok(loadGame(storage).warning);
  const blocked = { getItem() { throw Error('denied'); }, setItem() { throw Error('quota'); } };
  assert.ok(loadGame(blocked).warning);
  assert.ok(saveGame(blocked, s));
  assert.ok(saveGame(undefined, s));
  for (const bad of [{}, { ...s, round: 99 }, { ...s, active: 8 }, { ...s, phase: 3 }, { ...s, passed: [true, true] }, { ...s, players: [null, null] }, { ...s, players: [s.players[0], s.players[0]] }]) {
    assert.equal(validState(bad), false);
    value = JSON.stringify(bad);
    assert.equal(loadGame(storage).state, null);
  }
});
