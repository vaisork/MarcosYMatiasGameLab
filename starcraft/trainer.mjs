import { newGame, advance, pass, PHASES, validState } from './game.mjs';

export const PORTRAIT_IDS = ['marine', 'marauder', 'medic', 'raynor', 'zergling', 'roach', 'queen', 'kerrigan'];
export const MOMENTS = ['Mover', 'Atacar de lejos o cargar', 'Pelear cuerpo a cuerpo', 'Contar puntos'];
export const ACTIONS = [['Mover', 'Entrar al campo', 'Salir del combate', 'Quedarse'], ['Disparar', 'Cargar', 'Correr', 'Quedarse'], ['Pelear']];
export const speed = (unit, count) => Number(String(unit.stats.speed).split('/')[count === 1 ? 1 : 0] ?? unit.stats.speed);
export const supply = (unit, count) => unit.supplyByModels.find(s => count >= s.min && count <= s.max)?.supply;
export function integer(value, min, max) {
  const n = Number(value);
  if (!['number','string'].includes(typeof value) || String(value).trim() === '' || !Number.isSafeInteger(n) || n < min || n > max) throw Error(`Escribe un número entero entre ${min} y ${max}.`);
  return n;
}
export function trainer(options = {}) {
  return { game: newGame(options), screen: 'overview', groups: [], selected: null, action: '', step: 0, answers: {}, target: null, weapon: 0 };
}
export function attackNumbers(unit, target, weapon, count, answers = {}) {
  const dice = integer(count, 1, 99) * weapon.rateOfAttack;
  const hits = integer(answers.hits ?? 0, 0, dice);
  const bonus = weapon.surgeType.some(tag => target.combatTags.includes(tag)) && weapon.surgeDice === 'D3';
  const unsaved = bonus ? Math.min(hits, integer(answers.bonus ?? 0, 0, 3)) : 0;
  const armourDice = hits - unsaved;
  const armour = integer(answers.armour ?? 0, 0, armourDice);
  const evadeDice = armourDice - armour;
  const canEvade = Boolean(answers.evadeAllowed) && target.stats.evade !== null;
  const evade = canEvade ? integer(answers.evade ?? 0, 0, evadeDice) : 0;
  const remaining = unsaved + evadeDice - evade;
  return { dice, hits, bonus, unsaved, armourDice, evadeDice, canEvade, remaining, damage: remaining * weapon.damage, hp: target.stats.hitPoints };
}
export function roll(count, threshold, random = Math.random) {
  const faces = Array.from({ length: integer(count, 0, 999) }, () => 1 + Math.floor(random() * 6));
  return { faces, good: faces.filter(face => face >= threshold).length };
}
export function actionSteps(action) {
  if (action === 'Mover' || action === 'Correr') return ['leader', 'move', 'path', 'chain'];
  if (action === 'Entrar al campo') return ['supply', 'edge'];
  if (action === 'Salir del combate') return ['leave', 'leave-warning'];
  if (action === 'Quedarse') return ['hold'];
  if (action === 'Cargar') return ['declare', 'charge-die', 'charge-result'];
  if (action === 'Disparar') return ['sight', 'dice', 'hits', 'bonus', 'armour', 'evade', 'damage'];
  return ['close', 'fighters', 'dice', 'hits', 'bonus', 'armour', 'evade', 'damage', 'engaged'];
}
export function transition(state, event, units) {
  const s = structuredClone(state), g = s.game;
  const unit = () => units.find(u => u.id === s.groups.find(x => x.key === s.selected)?.id);
  switch (event.type) {
    case 'next':
      if (s.screen === 'overview') {
        if (g.stage === 'start') s.game = advance(g);
        if (s.game.stage === 'choose') s.game = advance(s.game, { starter: s.game.first });
        s.screen = g.phase === 3 ? 'score' : 'turn';
      } else if (s.screen === 'turn') s.screen = 'groups';
      else if (s.screen === 'done') { s.game = advance(g); s.screen = 'turn'; }
      else if (s.screen === 'steps') {
        if (s.step + 1 < actionSteps(s.action).length) s.step++;
        else {
          const group = s.groups.find(x => x.key === s.selected);
          if (s.action === 'Entrar al campo') { g.players[g.active].supply -= supply(unit(), group.count); group.onTable = true; }
          if (s.action === 'Salir del combate') group.left = g.round;
          group.used = true; s.screen = 'done';
        }
      }
      break;
    case 'group': {
      let group = s.groups.find(x => x.key === event.key);
      if (!group) {
        const u = units.find(x => x.id === event.id && x.race === g.players[g.active].faction);
        if (!u) throw Error('Escoge uno de tus grupos.');
        group = { key: s.groups.length, id: u.id, owner: g.active, count: u.compositions[0]?.models ?? 1, used: false };
        s.groups.push(group);
      }
      if (group.used || group.owner !== g.active) throw Error('Ese grupo ya tiene fichita.');
      s.selected = group.key; s.answers = {}; s.target = null; s.weapon = 0; s.screen = 'count';
      break;
    }
    case 'count':
      s.groups.find(x => x.key === s.selected).count = integer(event.value, 1, Math.max(...unit().supplyByModels.map(x => x.max)));
      s.screen = 'action'; break;
    case 'action':
      if (!ACTIONS[g.phase]?.includes(event.value)) throw Error('Elige una acción de este momento.');
      s.action = event.value; s.step = 0; s.answers = {};
      s.screen = ['Disparar', 'Pelear'].includes(s.action) ? 'target' : 'steps'; break;
    case 'target':
      if (!units.some(x => x.id === event.id && x.race !== unit().race)) throw Error('Escoge un grupo del otro jugador.');
      s.target = event.id; s.screen = 'weapon'; break;
    case 'weapon': {
      const w = unit().weapons.filter(w => w.phase === PHASES[g.phase])[event.index];
      const defender = units.find(u => u.id === s.target);
      if (!w || (w.target !== 'All' && !defender.combatTags.includes(w.target))) throw Error('Esa arma no alcanza ese tipo de figura.');
      s.weapon = event.index; s.screen = 'steps'; break;
    }
    case 'supply':
      g.players[g.active].supply = integer(event.value, supply(unit(), s.groups.find(x => x.key === s.selected).count), 999);
      break;
    case 'answer': s.answers = { ...s.answers, ...event.values }; break;
    case 'pass': s.returnScreen = s.screen; s.screen = 'pass'; break;
    case 'cancelPass': s.screen = s.returnScreen; delete s.returnScreen; break;
    case 'confirmPass': {
      if (g.phase >= 3 || g.stage !== 'activation') break;
      const next = pass(g);
      s.game = next; s.selected = null;
      if (next.phase !== g.phase) { s.groups.forEach(x => { x.used = false; }); s.screen = 'overview'; }
      else s.screen = 'turn';
      break;
    }
    case 'score': {
      // The five windows of the script map onto the existing six engine steps.
      if (g.step === 1) g.players.forEach((p, i) => { p.points = integer(event.points[i], 0, 9999); });
      s.game = advance(g, { endGame: event.endGame, tieWinner: event.tieWinner });
      if (s.game.step === 3) s.game = advance(s.game); // Cleanup includes end-of-round card effects.
      if (s.game.stage === 'ended') s.screen = 'ended';
      else if (s.game.round !== g.round) { s.groups.forEach(x => { x.used = false; }); s.screen = 'overview'; }
      break;
    }
  }
  return s;
}

export function validTrainer(s, units) {
  if (!s || !validState(s.game) || !Array.isArray(s.groups) ||
      !['overview','turn','groups','count','action','target','weapon','steps','done','pass','score','ended'].includes(s.screen) ||
      !Number.isInteger(s.step) || s.step < 0 || !s.answers || typeof s.answers !== 'object' || Array.isArray(s.answers)) return false;
  if (!s.groups.every(g => g && [0, 1].includes(g.owner) && units.some(u => u.id === g.id && u.race === s.game.players[g.owner]?.faction &&
      Number.isInteger(g.count) && g.count > 0 && g.count <= Math.max(...u.supplyByModels.map(x => x.max))) &&
      Number.isInteger(g.key) && g.key >= 0 && typeof g.used === 'boolean')) return false;
  if (new Set(s.groups.map(g => g.key)).size !== s.groups.length) return false;
  const selected = s.groups.find(g => g.key === s.selected);
  const screen = s.screen === 'pass' ? s.returnScreen : s.screen;
  if (s.screen === 'pass' && s.game.stage !== 'activation') return false;
  if (!['overview','turn','groups','count','action','target','weapon','steps','done','score','ended'].includes(screen)) return false;
  if (screen === 'score' && (s.game.stage !== 'scoring' || ![0,1,2,4,5].includes(s.game.step))) return false;
  if (screen === 'ended' && s.game.stage !== 'ended') return false;
  if (!['overview','score','ended'].includes(screen) && s.game.stage !== 'activation') return false;
  if (['count','action','target','weapon','steps','done'].includes(screen) && !selected) return false;
  if (['count','action','target','weapon','steps','done'].includes(screen) && selected.owner !== s.game.active) return false;
  if (['target','weapon','steps','done'].includes(screen) && !ACTIONS[s.game.phase]?.includes(s.action)) return false;
  if (['target','weapon'].includes(screen) && !['Disparar','Pelear'].includes(s.action)) return false;
  if (['count','action','target','weapon','steps'].includes(screen) && selected.used) return false;
  if (screen === 'done' && !selected.used) return false;
  if (s.answers.fighters !== undefined && (!Number.isInteger(s.answers.fighters) || s.answers.fighters < 1 || s.answers.fighters > selected?.count)) return false;
  if (s.answers.evadeAllowed !== undefined && typeof s.answers.evadeAllowed !== 'boolean') return false;
  if (s.answers.charge !== undefined && (!Number.isInteger(s.answers.charge) || s.answers.charge < 1 || s.answers.charge > 6)) return false;
  if (screen === 'steps' && s.action === 'Cargar' && s.step === 2 && s.answers.charge === undefined) return false;
  if (screen === 'steps' && (!ACTIONS[s.game.phase]?.includes(s.action) || s.step >= actionSteps(s.action).length)) return false;
  if (['weapon','steps','done'].includes(screen) && ['Disparar','Pelear'].includes(s.action)) {
    const attacker = units.find(u => u.id === selected?.id), defender = units.find(u => u.id === s.target);
    const weapon = attacker?.weapons.filter(w => w.phase === PHASES[s.game.phase])[s.weapon];
    if (!defender || !weapon || defender.race === attacker.race ||
        (weapon.target !== 'All' && !defender.combatTags.includes(weapon.target))) return false;
    try { attackNumbers(attacker, defender, weapon, s.answers.fighters ?? selected.count, s.answers); }
    catch { return false; }
  }
  return true;
}
