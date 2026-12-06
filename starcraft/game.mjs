export const STARTER_IDS = ['marine', 'marauder', 'medic', 'raynor', 'pdd', 'zergling', 'roach', 'queen', 'kerrigan', 'omegaworm', 'roachling'];
export const PHASES = ['Movement', 'Assault', 'Combat', 'Scoring'];
export const STORAGE_KEY = 'starcraft-tmg-etapa1-v1';
const playerIndex = value => value === 0 || value === 1;
const count = value => Number.isSafeInteger(value) && value >= 0;

export function newGame({ names = ['Jugador 1', 'Jugador 2'], faction = 'terran', first = 0, rounds = 5 } = {}) {
  return {
    version: 1, round: 1, rounds, phase: 0, stage: 'start', step: 0,
    first, active: first, passed: [false, false],
    players: names.map((name, i) => ({ name: name.trim().slice(0, 40) || `Jugador ${i + 1}`,
      faction: i === 0 ? faction : faction === 'terran' ? 'zerg' : 'terran', supply: 0, points: 0 })),
  };
}

export function validState(s) {
  if (!s || s.version !== 1 || !count(s.rounds) || s.rounds < 1 || s.rounds > 5 ||
      !count(s.round) || s.round < 1 || s.round > s.rounds ||
      !count(s.phase) || s.phase > 3 || !count(s.step) || s.step > 5 ||
      !playerIndex(s.first) || !playerIndex(s.active) ||
      !Array.isArray(s.passed) || s.passed.length !== 2 || s.passed.some(p => typeof p !== 'boolean') ||
      !Array.isArray(s.players) || s.players.length !== 2) return false;
  if (!s.players.every(p => p && typeof p.name === 'string' && p.name.length > 0 && p.name.length <= 40 &&
      ['terran', 'zerg'].includes(p.faction) && count(p.supply) && count(p.points)) ||
      s.players[0].faction === s.players[1].faction) return false;
  if (s.phase === 3) return ['scoring', 'ended'].includes(s.stage) && s.passed.every(p => !p);
  if (!['start', 'choose', 'activation'].includes(s.stage) || s.step !== 0) return false;
  if (s.stage === 'start' && s.phase !== 0) return false;
  return s.stage === 'activation' ? !s.passed[s.active] : s.passed.every(p => !p);
}

// Each click confirms an action resolved on the physical table; this is not a rules arbiter.
export function advance(s, { starter, tieWinner, endGame = false } = {}) {
  const next = structuredClone(s);
  if (s.stage === 'start') next.stage = 'choose';
  else if (s.stage === 'choose' && playerIndex(starter)) {
    next.active = starter;
    next.stage = 'activation';
  } else if (s.stage === 'activation') {
    next.active = s.passed[1 - s.active] ? s.active : 1 - s.active;
  } else if (s.stage === 'scoring') {
    if (s.step === 2 && (endGame || s.round === s.rounds)) next.stage = 'ended';
    else if (s.step < 5) next.step++;
    else {
      const [a, b] = s.players.map(p => p.points);
      if (a === b && !playerIndex(tieWinner)) return next;
      next.first = a === b ? tieWinner : a < b ? 0 : 1;
      next.active = next.first;
      next.round++;
      next.phase = 0;
      next.step = 0;
      next.stage = 'start';
    }
  }
  return next;
}

export function pass(s) {
  if (s.stage !== 'activation') return structuredClone(s);
  const next = structuredClone(s);
  if (s.phase < 2 && !s.passed.some(Boolean)) next.first = s.active;
  next.passed[s.active] = true;
  if (next.passed.every(Boolean)) {
    next.phase++;
    next.stage = next.phase === 3 ? 'scoring' : 'choose';
    next.passed = [false, false];
    next.step = 0;
    next.active = next.first;
  } else next.active = 1 - s.active;
  return next;
}

export function phaseItems(unit, phase) {
  return {
    weapons: unit.weapons.filter(w => w.phase === phase),
    abilities: unit.abilities.filter(a => (a.phase === phase || a.phase === 'Any') &&
      // Part 10.2: even an Any Active ability requires the unit's activation.
      !(phase === 'Scoring' && a.kind.startsWith('Active'))),
  };
}

export function loadGame(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { state: null, warning: '' };
    const state = JSON.parse(raw);
    if (!validState(state)) throw new Error('invalid state');
    return { state, warning: '' };
  } catch {
    return { state: null, warning: 'No se pudo recuperar la partida guardada. Puedes iniciar una nueva.' };
  }
}
export function saveGame(storage, state) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return ''; }
  catch { return 'No se pudo guardar en este navegador. La partida sigue abierta; evita recargar la página.'; }
}
