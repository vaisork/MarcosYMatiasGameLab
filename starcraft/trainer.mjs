import { newGame, advance, pass, PHASES, validState } from './game.mjs';

export const PORTRAIT_IDS = ['marine', 'marauder', 'medic', 'raynor', 'zergling', 'roach', 'queen', 'kerrigan'];
export const MOMENTS = ['Mover', 'Atacar de lejos o cargar', 'Pelear cuerpo a cuerpo', 'Contar puntos'];
export const ACTIONS = [['Mover', 'Entrar al campo', 'Salir del combate', 'Quedarse'], ['Disparar', 'Cargar', 'Correr', 'Quedarse'], ['Pelear']];
export const speed = (unit, count) => Number(String(unit.stats.speed).split('/')[count === 1 ? 1 : 0] ?? unit.stats.speed);
export const supply = (unit, count) => count === 0 ? 0 : unit.supplyByModels.find(s => count >= s.min && count <= s.max)?.supply;
export function deploymentSupply(s, units, missions = []) {
  const m = s.mission && missions.find(x => x.id === s.mission.id)?.[s.mission.size];
  if (s.mission && !m) throw Error('No se encontró la carta de misión.');
  const onTable = s.groups.filter(x => x.owner === s.game.active && x.onTable)
    .reduce((total, x) => total + supply(units.find(u => u.id === x.id), x.count), 0);
  const pool = m ? m.supply + (s.game.round - 1) * m.supplyPerRound : null;
  const unlimited = s.game.round === s.game.rounds;
  return { pool, onTable, unlimited, available: unlimited ? Infinity : m ? Math.max(0, pool - onTable) : s.game.players[s.game.active].supply };
}
export function earlyWinner(s, missions = []) {
  const lead = s.mission && missions.find(x => x.id === s.mission.id)?.[s.mission.size]?.earlyWinLead;
  const [a,b] = s.game.players.map(p => p.points);
  return lead > 0 && Math.abs(a - b) >= lead ? (a > b ? 0 : 1) : null;
}
export function batchWeapons(s, units) {
  const group = s.groups.find(g => g.key === s.selected), u = units.find(u => u.id === group?.id);
  const weapons = u?.weapons.filter(w => w.phase === 'Assault') ?? [], batches = s.batches ?? [];
  const spent = batches.filter(b => !weapons[b.weapon].keywords.includes('SIDEARM')).reduce((n,b) => n + b.count, 0);
  return weapons.map((w,index) => ({index, max: w.keywords.includes('SIDEARM') ? group.count : group.count - spent}))
    .filter(w => w.max > 0 && !batches.some(b => b.weapon === w.index));
}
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
  const bonus = weapon.surgeType.some(tag => target.combatTags.includes(tag)) && ['D3', 'D3+1', 'D6'].includes(weapon.surgeDice);
  const bonusMax = weapon.surgeDice === 'D6' ? 6 : weapon.surgeDice === 'D3+1' ? 4 : 3;
  const surge = bonus ? Math.min(hits, integer(answers.bonus ?? 0, 0, bonusMax)) : 0;
  const critical = Math.min(hits - surge, Number(weapon.keywords.find(k => /^CRITICAL HIT \((\d+)\)$/i.test(k))?.match(/\d+/)?.[0] ?? 0));
  const unsaved = surge + critical;
  const armourDice = hits - unsaved;
  const armour = integer(answers.armour ?? 0, 0, armourDice);
  const evadeDice = armourDice - armour + unsaved;
  const canEvade = Boolean(answers.evadeAllowed) && target.stats.evade !== null;
  const evade = canEvade ? integer(answers.evade ?? 0, 0, evadeDice) : 0;
  const remaining = evadeDice - evade;
  const antiEvade = Number(weapon.keywords.find(k => /^ANTI-EVADE \((\d+)\)$/i.test(k))?.match(/\d+/)?.[0] ?? 0);
  const evadeTarget = target.stats.evade === null ? null : Math.min(6, Number.parseInt(target.stats.evade, 10) + antiEvade);
  const pierce = weapon.keywords.map(k => k.match(/^PIERCE (\w+) \((\d+)\)$/i)).find(m => m && target.combatTags.includes(m[1]));
  const damagePerHit = pierce ? Number(pierce[2]) : weapon.damage;
  return { dice, hits, bonus, unsaved, critical, armourDice, evadeDice, canEvade, evadeTarget, remaining, damagePerHit, damage: remaining * damagePerHit, hp: target.stats.hitPoints };
}
export function roll(count, threshold, random = Math.random) {
  const faces = Array.from({ length: integer(count, 0, 999) }, () => 1 + Math.floor(random() * 6));
  return { faces, good: faces.filter(face => face >= threshold).length };
}
export function surgeValue(face, dice) {
  integer(face, 1, 6);
  return dice === 'D6' ? face : Math.ceil(face / 2) + (dice === 'D3+1' ? 1 : 0);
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
export function transition(state, event, units, missions = []) {
  const s = structuredClone(state), g = s.game;
  const unit = () => units.find(u => u.id === s.groups.find(x => x.key === s.selected)?.id);
  switch (event.type) {
    case 'next':
      if (s.screen === 'overview') {
        if (g.stage === 'start') s.game = advance(g);
        s.screen = g.phase === 3 ? 'score' : 'choose';
      } else if (s.screen === 'turn') s.screen = 'groups';
      else if (s.screen === 'done') { s.game = advance(g); s.screen = 'turn'; }
      else if (s.screen === 'steps') {
        if (s.action === 'Entrar al campo' && supply(unit(), s.groups.find(x => x.key === s.selected).count) > deploymentSupply(s, units, missions).available) throw Error('No te alcanza el suministro. Elige otro grupo o actualiza las bajas.');
        if (s.step + 1 < actionSteps(s.action).length) s.step++;
        else {
          const group = s.groups.find(x => x.key === s.selected);
          if (s.action === 'Entrar al campo') { const available = deploymentSupply(s, units, missions).available; g.players[g.active].supply = Number.isFinite(available) ? available - supply(unit(), group.count) : 0; group.onTable = true; }
          if (s.action === 'Salir del combate') group.left = g.round;
          if (s.action === 'Disparar') {
            s.batches ??= []; s.batches.push({weapon:s.weapon, count:s.answers.fighters ?? group.count});
            if (batchWeapons(s,units).length) { s.screen = 'batch'; break; }
          }
          group.used = true; s.screen = 'done';
        }
      }
      break;
    case 'starter':
      if (s.screen !== 'choose' || g.stage !== 'choose') throw Error('Todavía no toca elegir quién activa.');
      s.game = advance(g, { starter: integer(event.value, 0, 1) }); s.screen = 'turn'; break;
    case 'group': {
      let group = s.groups.find(x => x.key === event.key);
      if (!group) {
        const u = units.find(x => x.id === event.id && x.race === g.players[g.active].faction);
        if (!u) throw Error('Escoge uno de tus grupos.');
        if (u.unique && s.groups.some(x => x.owner === g.active && x.id === u.id)) throw Error('Esta unidad única ya está en tu ejército.');
        group = { key: s.groups.length, id: u.id, owner: g.active, count: u.compositions[0]?.models ?? 1, used: false, onTable: !!u.summoned }; // Invocadas: registra una unidad ya presente por su carta.
        s.groups.push(group);
      }
      if (group.count === 0) throw Error('Ese grupo fue destruido.');
      if (group.used || group.owner !== g.active) throw Error('Ese grupo ya tiene fichita.');
      s.selected = group.key; s.batches = []; s.answers = {}; s.target = null; s.weapon = 0; s.screen = 'count';
      break;
    }
    case 'casualties': {
      const group = s.groups.find(x => x.key === event.key && x.onTable);
      if (!group) throw Error('Escoge un grupo que esté en la mesa.');
      group.count = integer(event.value, 0, group.count);
      if (!group.count) { group.onTable = false; group.used = true; }
      break;
    }
    case 'count': {
      const group = s.groups.find(x => x.key === s.selected);
      const count = integer(event.value, group.onTable ? 0 : 1, Math.max(...unit().supplyByModels.map(x => x.max)));
      if (!group.onTable && unit().compositions?.length && !unit().compositions.some(x => x.models === count)) throw Error('Elige una composición válida de la carta.');
      group.count = count;
      if (!group.count) { group.onTable = false; group.used = true; s.selected = null; s.screen = 'groups'; }
      else s.screen = 'action';
      break;
    }
    case 'groups': s.screen = 'groups'; s.selected = null; s.answers = {}; s.target = null; break;
    case 'action':
      if (!ACTIONS[g.phase]?.includes(event.value)) throw Error('Elige una acción de este momento.');
      s.action = event.value; s.step = 0; s.answers = {}; s.batches = [];
      s.screen = ['Disparar', 'Pelear'].includes(s.action) ? 'target' : 'steps'; break;
    case 'batch':
      if (s.screen !== 'batch') throw Error('Termina la tanda primero.');
      if (event.more) { s.target = null; s.answers = {}; s.step = 0; s.weapon = batchWeapons(s,units)[0].index; s.screen = 'target'; }
      else { s.groups.find(x => x.key === s.selected).used = true; s.screen = 'done'; }
      break;
    case 'target':
      if (!units.some(x => x.id === event.id && x.race !== unit().race)) throw Error('Escoge un grupo del otro jugador.');
      s.target = event.id; s.screen = 'weapon'; break;
    case 'weapon': {
      const w = unit().weapons.filter(w => w.phase === PHASES[g.phase])[event.index];
      const defender = units.find(u => u.id === s.target);
      if (!w || (w.target !== 'All' && !defender.combatTags.includes(w.target))) throw Error('Esa arma no alcanza ese tipo de figura.');
      if (s.action === 'Disparar' && !batchWeapons(s,units).some(x => x.index === event.index)) throw Error('Esas figuras ya dispararon esa arma.');
      s.weapon = event.index; s.screen = 'steps'; break;
    }
    case 'supply':
      if (s.mission) throw Error('El suministro se calcula con la misión y las figuras vivas.');
      g.players[g.active].supply = integer(event.value, supply(unit(), s.groups.find(x => x.key === s.selected).count), 999);
      break;
    case 'answer':
      if (event.values.fighters !== undefined) {
        const max = s.action === 'Disparar' ? batchWeapons(s,units).find(x => x.index === s.weapon)?.max : s.groups.find(x => x.key === s.selected)?.count;
        integer(event.values.fighters, 1, max ?? 0);
      }
      s.answers = { ...s.answers, ...event.values }; break;
    case 'pass': s.returnScreen = s.screen; s.screen = 'pass'; break;
    case 'cancelPass': s.screen = s.returnScreen; delete s.returnScreen; break;
    case 'confirmPass': {
      if (g.phase >= 3 || g.stage !== 'activation') break;
      const next = pass(g);
      s.game = next; s.selected = null;
      if (next.phase !== g.phase) { s.groups.forEach(x => { if (x.count > 0) x.used = false; }); s.screen = 'overview'; }
      else s.screen = 'turn';
      break;
    }
    case 'score': {
      if (g.stage !== 'scoring' || s.screen !== 'score') break;
      // The five windows of the script map onto the existing six engine steps.
      if (g.step === 1) g.players.forEach((p, i) => { p.points = integer(event.points[i], 0, 9999); });
      let endGame = event.endGame;
      if (g.step === 2) {
        const special = earlyWinner(s, missions);
        if (special !== null) { g.winner = special; g.endReason = 'lead'; endGame = true; }
        else if (event.eliminated !== undefined) {
          const eliminated = integer(event.eliminated, 0, 1);
          g.players[1 - eliminated].points += 10; endGame = true; g.endReason = 'elimination';
        }
        if ((endGame || g.round === g.rounds) && special === null) {
          const [a,b] = g.players.map(p => p.points);
          g.winner = a === b ? null : a > b ? 0 : 1;
        }
      }
      s.game = advance(g, { endGame, tieWinner: event.tieWinner });
      if (s.game.step === 3) s.game = advance(s.game); // Cleanup includes end-of-round card effects.
      if (s.game.stage === 'ended') s.screen = 'ended';
      else if (s.game.round !== g.round) { s.groups.forEach(x => { if (x.count > 0) x.used = false; }); s.screen = 'overview'; }
      break;
    }
  }
  return s;
}

export function validTrainer(s, units) {
  if (!s || !validState(s.game) || !Array.isArray(s.groups) ||
      !['overview','choose','turn','groups','count','action','target','weapon','steps','batch','done','pass','score','ended'].includes(s.screen) ||
      !Number.isInteger(s.step) || s.step < 0 || !s.answers || typeof s.answers !== 'object' || Array.isArray(s.answers)) return false;
  if (!s.groups.every(g => g && [0, 1].includes(g.owner) && units.some(u => u.id === g.id && u.race === s.game.players[g.owner]?.faction &&
      Number.isInteger(g.count) && g.count >= 0 && (g.count > 0 || (!g.onTable && g.used)) && g.count <= Math.max(...u.supplyByModels.map(x => x.max))) &&
      Number.isInteger(g.key) && g.key >= 0 && typeof g.used === 'boolean')) return false;
  if (new Set(s.groups.map(g => g.key)).size !== s.groups.length) return false;
  const selected = s.groups.find(g => g.key === s.selected);
  const screen = s.screen === 'pass' ? s.returnScreen : s.screen;
  if (s.screen === 'pass' && s.game.stage !== 'activation') return false;
  if (!['overview','choose','turn','groups','count','action','target','weapon','steps','batch','done','score','ended'].includes(screen)) return false;
  if (screen === 'score' && (s.game.stage !== 'scoring' || ![0,1,2,4,5].includes(s.game.step))) return false;
  if (screen === 'ended' && s.game.stage !== 'ended') return false;
  if (screen === 'choose' && s.game.stage !== 'choose') return false;
  if (!['overview','choose','score','ended'].includes(screen) && s.game.stage !== 'activation') return false;
  if (['count','action','target','weapon','steps','batch','done'].includes(screen) && !selected) return false;
  if (['count','action','target','weapon','steps','batch','done'].includes(screen) && selected.owner !== s.game.active) return false;
  if (['target','weapon','steps','batch','done'].includes(screen) && !ACTIONS[s.game.phase]?.includes(s.action)) return false;
  if (['target','weapon'].includes(screen) && !['Disparar','Pelear'].includes(s.action)) return false;
  if (['count','action','target','weapon','steps','batch'].includes(screen) && selected.used) return false;
  if (screen === 'done' && !selected.used) return false;
  if (s.answers.fighters !== undefined && (!Number.isInteger(s.answers.fighters) || s.answers.fighters < 1 || s.answers.fighters > selected?.count)) return false;
  if (s.answers.evadeAllowed !== undefined && typeof s.answers.evadeAllowed !== 'boolean') return false;
  if (s.answers.charge !== undefined && (!Number.isInteger(s.answers.charge) || s.answers.charge < 1 || s.answers.charge > 6)) return false;
  if (screen === 'steps' && s.action === 'Cargar' && s.step === 2 && s.answers.charge === undefined) return false;
  if (screen === 'steps' && (!ACTIONS[s.game.phase]?.includes(s.action) || s.step >= actionSteps(s.action).length)) return false;
  if (['weapon','steps','batch','done'].includes(screen) && ['Disparar','Pelear'].includes(s.action)) {
    const attacker = units.find(u => u.id === selected?.id), defender = units.find(u => u.id === s.target);
    const weapon = attacker?.weapons.filter(w => w.phase === PHASES[s.game.phase])[s.weapon];
    if (!defender || !weapon || defender.race === attacker.race ||
        (weapon.target !== 'All' && !defender.combatTags.includes(weapon.target))) return false;
    try { attackNumbers(attacker, defender, weapon, s.answers.fighters ?? selected.count, s.answers); }
    catch { return false; }
  }
  return true;
}
