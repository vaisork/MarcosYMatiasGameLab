import { makeMap, findPath } from '../path/grid.mjs';
import { FARO } from '../content/catalog.mjs';
import { OPENING, openingMap, openingResult } from '../content/campaign.mjs';

const TICKS = 30;
const worker = e => e.stats?.rol === 'trabajador';
const alive = e => e.hp > 0 && !e.escaped;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const popCost = s => s.tipo === 'heroe' ? 4 : ['defensa', 'distancia', 'sitio'].includes(s.rol) ? 2 : 1;
const cell = e => Math.floor(e.z) * 48 + Math.floor(e.x);
const ground = (game, x, z) => Number.isFinite(x) && Number.isFinite(z) && x >= 0 && z >= 0 && x < 48 && z < 48 && game.map.terrain[Math.floor(z) * 48 + Math.floor(x)] !== 2;
export const visibleTo = (game, owner, e) => alive(e) && (e.owner === owner || game.map.fog[owner][cell(e)] === 2);

export function createGame({ seed = 917, catalog, mission = null, difficulty = 'Viento' }) {
  const opening = mission?.id === 'la-acequia-seca';
  const game = { mission: opening ? mission : null, seed: seed >>> 0, tick: 0, map: opening ? openingMap() : makeMap(seed), catalog,
    entities: [], players: [], commands: [], result: null, nextId: 1, events: [], eventId: 0 };
  if (opening) game.opening = { deposited: { Carga: 0, Cuarzo: 0 }, elapsed: 0, phase: 'harvest', choice: null,
    milestone: 0, thefts: 0, penalty: 0, deadline: (difficulty === 'Brisa' ? 420 : 360) * TICKS,
    raidTicks: difficulty === 'Brisa' ? 60 * TICKS : OPENING.raidTicks, nextRaid: difficulty === 'Brisa' ? 60 * TICKS : OPENING.firstRaidTicks,
    reserve: 18, waves: 0, warned: false };
  for (const [id, clan, x, z] of [[0, 'Valdren', 8, 24], [1, opening ? 'Banda' : 'Brumak', 39, 24]]) {
    const p = { id, clan, resources: opening ? { Carga: id ? 18 * 70 : 0, Cuarzo: 0 } : { Carga: 650, Cuarzo: 220 }, population: opening && id ? 30 : 12, used: 0, buildings: [], queue: [], ai: !opening && id === 1 };
    game.players.push(p);
    if (opening && id === 1) continue;
    const name = id ? 'Patio de Medidas' : 'Granero Mayor';
    spawn(game, { type: 'building', owner: id, name, x, z, stats: findStats(game, name, clan) });
    const names = opening ? ['Hortelano', 'Hortelano', 'Hortelano', 'Hortelano', 'Zanquero', 'Zanquero'] : id ? ['Cantero', 'Cantero', 'Rodacanto', 'Tirador de Cuñas'] : ['Hortelano', 'Hortelano', 'Hortelano', 'Zanquero', 'Hondero de Surcos'];
    names.forEach((name, i) => spawnUnit(game, id, name, x + 2 + i % 2 * 1.4, z - 2 + Math.floor(i / 2) * 1.6));
  }
  reveal(game);
  return game;
}

function spawn(game, e) {
  const entity = { id: game.nextId++, type: e.type, owner: e.owner, name: e.name, x: e.x, z: e.z,
    hp: e.stats.vida, maxHp: e.stats.vida, stats: e.stats, complete: e.complete ?? true, progress: 0,
    order: null, path: [], cooldown: 0, cargo: 0, workTicks: 0, group: 0, stars: 0, abilityCooldown: 0 };
  game.entities.push(entity);
  game.players[e.owner].used += e.type === 'unit' ? popCost(e.stats) : 0;
  if (e.type === 'building') game.players[e.owner].buildings.push(entity.id);
  return entity;
}
export function findStats(game, name, clan = 'Valdren') { return game.catalog.find(r => r.nombre === name && r.clan === clan) ?? (name === FARO.nombre ? FARO : null); }
export function spawnUnit(game, owner, name, x, z) {
  return spawn(game, { type: 'unit', owner, name, stats: findStats(game, name, game.players[owner].clan), x, z });
}
function emit(game, type, data = {}) {
  if (game.events.length === 128) game.events.shift();
  game.events.push({ id: ++game.eventId, tick: game.tick, type, ...data });
}
function reject(game, cmd, reason, message) {
  emit(game, 'order-rejected', { action: cmd.action, ids: cmd.ids, reason, message });
  return { ...cmd, accepted: false, reason, message };
}
const homeOf = (game, owner) => game.entities.find(e => e.owner === owner && e.type === 'building' && e.stats.rol === 'centro' && alive(e));
function route(game, e, target) { e.path = findPath(game.map, e.x, e.z, target.x, target.z); }

export function issue(game, command) {
  const cmd = { ...command, ids: Array.isArray(command.ids) ? [...command.ids] : [], tick: game.tick };
  game.commands.push(cmd);
  const p = game.players[0];
  if (game.result) return reject(game, cmd, 'finished', 'La misión terminó. Puedes volver a jugar.');
  if (cmd.action === 'recruit' && game.opening) {
    if (game.opening.choice) return reject(game, cmd, 'choice-made', 'El quinto Hortelano ya llegó.');
    if (p.resources.Carga < OPENING.recruitCost) return reject(game, cmd, 'resources', 'Necesitas 20 Carga para el quinto Hortelano.');
    p.resources.Carga -= OPENING.recruitCost; game.opening.choice = 'recruit';
    const home = homeOf(game, 0), unit = spawnUnit(game, 0, 'Hortelano', home.x + 2, home.z + 1);
    emit(game, 'worker-joined', { unitId: unit.id });
    return { ...cmd, accepted: true };
  }
  const actions = ['move', 'attack', 'attackMove', 'gather', 'build', 'repair', 'escort', 'rally', 'stop', 'hold', 'hide', 'patrol', 'ability'];
  if (!actions.includes(cmd.action)) return reject(game, cmd, 'action', 'Esa orden no está disponible.');
  let units = game.entities.filter(e => cmd.ids.includes(e.id) && e.owner === 0 && alive(e));
  if (cmd.action === 'rally') units = units.filter(e => e.type === 'building' && ['centro', 'produccion'].includes(e.stats.rol));
  else units = units.filter(e => e.type === 'unit');
  if (['gather', 'build', 'repair', 'hide'].includes(cmd.action)) units = units.filter(worker);
  if (cmd.action === 'ability') units = units.filter(e => e.name === 'Zanquero' && !e.abilityCooldown);
  if (!units.length) return reject(game, cmd, 'no-unit', 'Selecciona tropas que puedan hacer esa tarea.');
  const node = cmd.action === 'gather' ? game.map.resources.find(r => r.id === cmd.targetId) : null;
  // Resource and unit IDs occupy different namespaces. Ground commands use x/z only.
  const target = ['attack','escort','build','repair'].includes(cmd.action)
    ? game.entities.find(e => e.id === cmd.targetId && alive(e)) : null;
  if (cmd.action === 'gather' && (!node || node.amount <= 0 || node.covered)) return reject(game, cmd, 'empty-node', 'Ese huerto está vacío o cubierto. Elige otro.');
  if (['attack', 'escort', 'build', 'repair'].includes(cmd.action) && (!target || !visibleTo(game, 0, target) || (cmd.action === 'attack' ? target.owner === 0 : target.owner !== 0))) return reject(game, cmd, 'target', 'Elige un blanco visible apropiado.');
  if (['build', 'repair'].includes(cmd.action) && target.type !== 'building') return reject(game, cmd, 'target', 'Elige un edificio propio.');
  const destination = cmd.action === 'hide' ? homeOf(game, 0) : node ?? target ?? cmd;
  const needsRoute = !['stop', 'hold'].includes(cmd.action);
  if (needsRoute && (!destination || !ground(game, destination.x, destination.z))) return reject(game, cmd, 'destination', 'Elige tierra firme dentro del mapa.');
  const routes = [];
  if (needsRoute) for (const unit of units) {
    if (cmd.action === 'ability' && distance(unit, destination) > 3) return reject(game, cmd, 'range', 'Zancada alcanza hasta 3 celdas.');
    const path = findPath(game.map, unit.x, unit.z, destination.x, destination.z);
    if (!path.length) return reject(game, cmd, 'unreachable', 'No hay paso hacia ahí. Prueba otro lugar.');
    routes.push(path);
  }
  for (const [i, unit] of units.entries()) {
    unit.workTicks = 0; unit.resume = null;
    if (cmd.action === 'stop' || cmd.action === 'hold') { unit.order = cmd.action === 'hold' ? { action: 'hold' } : null; unit.path = []; }
    else if (cmd.action === 'rally') unit.rally = { x: destination.x, z: destination.z };
    else if (cmd.action === 'ability') { unit.x = destination.x; unit.z = destination.z; unit.path = []; unit.order = null; unit.abilityCooldown = 12 * TICKS; }
    else {
      unit.order = { action: cmd.action === 'hide' ? 'move' : cmd.action, x: destination.x, z: destination.z, targetId: node?.id ?? target?.id ?? null,
        ...(cmd.action === 'patrol' ? { origin: { x: unit.x, z: unit.z } } : {}) };
      unit.path = node && unit.cargo ? [] : routes[i];
    }
  }
  emit(game, 'order-confirmed', { action: cmd.action, ids: units.map(e => e.id), x: destination?.x, z: destination?.z, message: 'Orden recibida.' });
  return { ...cmd, accepted: true };
}

export function canPlace(game, owner, name, x, z) {
  const p = game.players[owner], s = findStats(game, name, p?.clan);
  return !game.result && !!s && s.tipo === 'edificio' && ground(game, x, z) && game.map.fog[owner][Math.floor(z) * 48 + Math.floor(x)] === 2 && canPay(p, s)
    && !game.entities.some(e => alive(e) && e.type === 'building' && Math.abs(e.x - x) < 2 && Math.abs(e.z - z) < 2);
}
export function placeBuilding(game, owner, name, x, z) {
  if (!canPlace(game, owner, name, x, z)) return null;
  const p = game.players[owner], stats = findStats(game, name, p.clan); pay(p, stats);
  return spawn(game, { type: 'building', owner, name, stats, x: Math.floor(x) + .5, z: Math.floor(z) + .5, complete: false });
}
export function enqueue(game, owner, name, buildingId) {
  const p = game.players[owner], stats = findStats(game, name, p.clan);
  const building = game.entities.find(e => e.owner === owner && alive(e) && e.type === 'building' && e.complete && (buildingId == null || e.id === buildingId) && (e.stats.rol === 'produccion' || e.stats.rol === 'centro' && ['Hortelano', 'Zanquero', 'Hondero de Surcos', 'Carretero'].includes(name)));
  if (game.result || !stats || !['unidad', 'heroe'].includes(stats.tipo) || !building || p.queue.length >= 5 || p.used + p.queue.reduce((n, q) => n + q.pop, 0) + popCost(stats) > p.population || !canPay(p, stats)) return false;
  pay(p, stats); p.queue.push({ name, stats, building: building.id, time: stats.tiempo_s * TICKS, pop: popCost(stats) }); return true;
}
export function cancelQueue(game, owner, index) {
  if (game.result) return false;
  const p = game.players[owner], q = p.queue[index]; if (!q) return false;
  p.queue.splice(index, 1); p.resources.Carga += q.stats.costo_carga; p.resources.Cuarzo += q.stats.costo_cuarzo; return true;
}
function canPay(p, s) { return p.resources.Carga >= s.costo_carga && p.resources.Cuarzo >= s.costo_cuarzo; }
function pay(p, s) { p.resources.Carga -= s.costo_carga; p.resources.Cuarzo -= s.costo_cuarzo; }

export function step(game, ticks = 1) {
  for (let n = 0; n < ticks && !game.result; n++) {
    game.tick++;
    if (game.opening) updateMissionPressure(game);
    for (const e of game.entities) if (e.type === 'unit' && alive(e)) updateUnit(game, e);
    updateBuildings(game);
    if (game.tick % (90 * TICKS) === 0) for (const r of game.map.resources) if (r.kind === 'Cuarzo') r.amount = Math.min(r.max, r.amount + 4);
    cleanup(game);
    if (game.tick % 15 === 0) reveal(game);
    if (game.opening) updateOpening(game);
    else {
      if (game.players[1].ai && game.tick % (5 * 60 * TICKS) === 0) aiTurn(game);
      if (!homeOf(game, 1)) game.result = { winner: 0, reason: 'Centro rival destruido' };
      else if (!homeOf(game, 0)) game.result = { winner: 1, reason: 'Granero Mayor destruido' };
      if (!game.result && game.entities.some(e => e.owner === 0 && e.name === FARO.nombre && e.complete && alive(e))) game.result = { winner: 0, reason: FARO.nombre };
    }
  }
}

function updateMissionPressure(game) {
  const s = game.opening; s.elapsed = game.tick;
  for (const r of game.map.resources) if (r.coverAt && !r.covered && s.elapsed + s.penalty >= r.coverAt) {
    r.covered = true; r.amount = 0;
    emit(game, 'dust', { targetId: r.id, x: r.x, z: r.z, message: 'Un huerto se cubrió de polvo. Reasigna sus Hortelanos.' });
  }
  if (!s.warned && game.tick >= s.nextRaid - 20 * TICKS && s.reserve) {
    s.warned = true; emit(game, 'raid-warning', { x: 27, z: 24, message: 'Salteadores en el cruce: llegan en 20 s.' });
  }
  if (game.tick >= s.nextRaid && s.reserve) {
    // Finite expedition stock, paid at the same catalog price; no income, healing or hidden worker tracking.
    for (let i = 0; i < 2 && s.reserve; i++) {
      const stats = findStats(game, 'Salteador desesperado', 'Banda');
      if (!canPay(game.players[1], stats)) break;
      pay(game.players[1], stats); s.reserve--;
      const e = spawnUnit(game, 1, stats.nombre, 27, 23 + i * 2);
      e.raid = { phase: 'seek', home: { x: 27, z: 23 + i * 2 }, stolen: 0, patrol: (s.waves + i) % 3 };
    }
    s.waves++; s.nextRaid += s.raidTicks; s.warned = false;
  }
}
function updateOpening(game) {
  const s = game.opening;
  for (let percent = 25; percent <= 75; percent += 25) if (s.milestone < percent && s.deposited.Carga >= OPENING.goal * percent / 100) {
    s.milestone = percent; emit(game, 'milestone', { percent });
  }
  game.result = openingResult(s.deposited, s.elapsed, s);
  if (!game.result && !game.entities.some(e => e.owner === 0 && e.type === 'unit' && worker(e) && alive(e)) && game.players[0].resources.Carga < 20 && !game.players[0].queue.length) game.result = { winner: 1, stars: 0, bonuses: [false, false], reason: 'No quedan Hortelanos para recoger Carga.', hint: 'Usa Esconderse para retirar Hortelanos heridos y protege sus rutas.' };
  if (game.result?.winner === 1 && s.thefts) game.result.hint = 'Manda a los Zanqueros por delante de los Hortelanos. Cada ladrón que escapa con Carga te quita 10 segundos.';
  if (game.result) { s.phase = game.result.winner ? 'lost' : 'won'; emit(game, game.result.winner ? 'defeat' : 'victory', game.result); }
}

// balance.csv speeds read as ant-like on screen; WALK slows every unit evenly (Javier, 29/11).
const WALK = .5;
function move(e) {
  if (!e.path?.length) return;
  const [x, z] = e.path[0], speed = (e.stats.velocidad || 2) * WALK / TICKS, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  if (d <= speed) { e.x = x; e.z = z; e.path.shift(); } else { e.x += dx / d * speed; e.z += dz / d * speed; }
}
function hit(game, e, target) {
  if (e.cooldown) return;
  target.hp -= e.stats.danio; e.cooldown = 18;
  emit(game, 'attacked', { unitId: target.id, attackerId: e.id, x: target.x, z: target.z });
  if (target.hp <= 0) { target.stars = 20; target.order = null; target.path = []; emit(game, 'defeated', { unitId: target.id, x: target.x, z: target.z }); }
  else if (worker(target) && !target.raid) {
    const home = homeOf(game, target.owner);
    // Flee home, then go back to the same job (a flight order keeps the job in `resume`).
    const job = target.order?.resume ?? (target.order?.action === 'gather' ? target.order : null);
    if (home) { target.order = { action: 'move', x: home.x, z: home.z, resume: job }; target.workTicks = 0; route(game, target, home); }
  }
  // Allies call for help: idle or attack-moving soldiers nearby answer the attacker.
  if (target.hp > 0 && e.owner !== target.owner)
    for (const u of game.entities) if (u.owner === target.owner && u.type === 'unit' && alive(u) && !worker(u) && distance(u, target) <= 8 &&
      (!u.order || ['attackMove', 'patrol', 'escort'].includes(u.order.action))) { u.order = { action: 'attack', targetId: e.id, resume: u.order }; u.path = []; }
}
function chase(game, e, target) {
  if (distance(e, target) <= e.stats.alcance) { e.path = []; hit(game, e, target); }
  else { if (!e.path?.length || game.tick % 15 === e.id % 15) route(game, e, target); move(e); }
}
function nearestEnemy(game, e, radius) {
  let best = null, d = radius;
  for (const t of game.entities) if (t.owner !== e.owner && visibleTo(game, e.owner, t)) {
    const gap = distance(e, t); if (gap < d) { best = t; d = gap; }
  }
  return best;
}
function updateRaider(game, e) {
  const r = e.raid;
  const previousPhase = r.phase;
  if (e.hp <= e.maxHp * .65) r.phase = 'retreat';
  if (game.tick % 15 === e.id % 15 || !e.order) {
    const seen = game.entities.filter(t => t.owner === 0 && visibleTo(game, 1, t) && distance(e, t) <= 5);
    if (seen.some(t => t.type === 'building' && t.complete && t.stats.rol === 'defensa') || seen.filter(t => t.type === 'unit' && !worker(t)).length >= 4) r.phase = 'retreat';
    if (r.phase !== 'retreat') {
      const targets = seen.filter(t => worker(t)).sort((a, b) => distance(e, a) - distance(e, b) || a.id - b.id);
      e.order = targets[0] ? { action: 'attack', targetId: targets[0].id } : null;
    }
  }
  if (r.phase === 'retreat') {
    if (previousPhase !== 'retreat') e.path = [];
    if (distance(e, r.home) < 1) {
      if (r.stolen) { game.opening.penalty += 10 * TICKS; emit(game, 'escaped', { x: e.x, z: e.z, message: 'Escapó con Carga: quedan 10 s menos.' }); }
      e.escaped = true; return;
    }
    if (!e.path?.length || game.tick % 30 === e.id % 30) route(game, e, r.home);
    e.order = { action: 'move', ...r.home }; move(e); return;
  }
  const target = game.entities.find(t => t.id === e.order?.targetId && visibleTo(game, 1, t));
  if (target) {
    if (distance(e, target) <= e.stats.alcance && target.cargoKind === 'Carga' && target.cargo > 0) {
      r.stolen = Math.min(5, target.cargo); target.cargo -= r.stolen; e.cargo = r.stolen; e.cargoKind = 'Carga';
      game.opening.thefts++; r.phase = 'retreat'; e.path = [];
      emit(game, 'theft', { unitId: target.id, amount: r.stolen, x: e.x, z: e.z, message: '¡Robo de Carga! Intercepta al salteador antes del cruce.' }); return;
    }
    chase(game, e, target); return;
  }
  const nodes = game.map.resources.filter(n => n.kind === 'Carga');
  const node = nodes[r.patrol % nodes.length];
  if (distance(e, node) < 1) { r.patrol++; e.path = []; }
  if (!e.path?.length) route(game, e, nodes[r.patrol % nodes.length]);
  e.order = { action: 'move', ...nodes[r.patrol % nodes.length] }; move(e);
}
function updateUnit(game, e) {
  if (e.cooldown > 0) e.cooldown--;
  if (e.abilityCooldown > 0) e.abilityCooldown--;
  if (e.raid) return updateRaider(game, e);
  if (e.name === 'Carretero' && game.tick % TICKS === 0 && game.entities.some(b => b.owner === e.owner && b.stats.rol === 'recoleccion' && b.complete && alive(b) && distance(b, e) <= 5)) e.hp = Math.min(e.maxHp, e.hp + 2);
  let order = e.order;
  if (game.opening && !worker(e) && (!order || ['attackMove', 'patrol', 'escort'].includes(order.action))) {
    const target = nearestEnemy(game, e, 5);
    if (target) { chase(game, e, target); e.fighting = target.id; return; }
    if (e.fighting) { e.fighting = null; e.path = []; }
    if (order && !e.path?.length && ['attackMove', 'patrol'].includes(order.action) && distance(e, order) > .8) route(game, e, order);
  }
  if (!order || order.action === 'hold') return;
  if (order.action === 'gather') {
    const node = game.map.resources.find(r => r.id === order.targetId);
    if (!node) { e.order = null; return; }
    if (e.cargo) {
      const home = game.entities.filter(b => b.owner === e.owner && b.type === 'building' && b.complete && alive(b) && ['centro', 'recoleccion'].includes(b.stats.rol)).sort((a, b) => distance(e, a) - distance(e, b))[0];
      if (!home) { e.order = null; return; }
      if (distance(e, home) > 1.5) { if (!e.path?.length) route(game, e, home); return move(e); }
      const kind = e.cargoKind ?? node.kind, amount = e.cargo;
      game.players[e.owner].resources[kind] += amount;
      if (game.opening && e.owner === 0) game.opening.deposited[kind] += amount;
      emit(game, 'deposit', { unitId: e.id, homeId: home.id, kind, amount, x: home.x, z: home.z });
      e.cargo = 0; e.cargoKind = null; route(game, e, node); return;
    }
    if (node.covered) {
      e.order = null; e.path = []; e.workTicks = 0;
      emit(game, 'worker-idle', { unitId: e.id }); return;
    }
    if (node.amount <= 0) {
      // Parcel spent: keep harvesting at the nearest parcel of the same kind before going idle.
      const next = game.map.resources.filter(n => n.kind === node.kind && n.amount > 0 && !n.covered).sort((x, y) => distance(e, x) - distance(e, y))[0];
      if (next) { order.targetId = next.id; e.path = []; e.workTicks = 0; route(game, e, next); return; }
      e.order = null; e.path = []; e.workTicks = 0; emit(game, 'worker-idle', { unitId: e.id }); return;
    }
    if (distance(e, node) > 1) { if (!e.path?.length) route(game, e, node); return move(e); }
    e.path.length = 0;
    // Opening parcels have one harvest station: spreading workers beats stacking them.
    if (game.opening && game.entities.some(t => t.id < e.id && alive(t) && t.order?.action === 'gather' && t.order.targetId === node.id && !t.cargo && distance(t, node) <= 1)) {
      // Station busy: move on to the nearest free parcel instead of standing still.
      const free = game.map.resources.filter(n => n.kind === node.kind && n.id !== node.id && n.amount > 0 && !n.covered &&
        !game.entities.some(t => alive(t) && t.order?.action === 'gather' && t.order.targetId === n.id)).sort((x, y) => distance(e, x) - distance(e, y))[0];
      if (free) { order.targetId = free.id; e.path = []; route(game, e, free); }
      return;
    }
    if (++e.workTicks >= (game.opening ? OPENING.harvestTicks : 54)) {
      e.workTicks = 0; const amount = Math.min(node.kind === 'Carga' ? 10 : 5, node.amount);
      node.amount -= amount; e.cargo = amount; e.cargoKind = node.kind; e.path = [];
      emit(game, 'cargo-ready', { unitId: e.id, kind: node.kind, amount, targetId: node.id });
    }
    return;
  }
  if (order.action === 'build' || order.action === 'repair') {
    const site = game.entities.find(b => b.id === order.targetId && b.owner === e.owner && alive(b));
    if (!site || site.complete && (order.action === 'build' || site.hp >= site.maxHp)) { e.order = null; return; }
    if (distance(e, site) > 1.6) { if (!e.path?.length) route(game, e, site); return move(e); }
    e.path.length = 0;
    if (!site.complete) {
      const builders = game.entities.filter(u => alive(u) && u.order?.targetId === site.id && ['build', 'repair'].includes(u.order.action) && distance(u, site) <= 1.6);
      const rate = [1, .65, .4][builders.indexOf(e)]; if (rate) site.progress += rate / (site.stats.tiempo_s * TICKS);
      if (site.progress >= 1) { site.progress = 1; site.complete = true; if (['apoyo', 'recoleccion'].includes(site.stats.rol)) game.players[e.owner].population = Math.min(100, game.players[e.owner].population + 8); e.order = null; }
    } else if (++e.workTicks >= 20 && game.players[e.owner].resources.Carga >= 1) {
      e.workTicks = 0; game.players[e.owner].resources.Carga--; site.hp = Math.min(site.maxHp, site.hp + 10);
    }
    return;
  }
  if (order.action === 'attack') {
    const target = game.entities.find(t => t.id === order.targetId && visibleTo(game, e.owner, t));
    if (!target) { e.order = order.resume ?? null; e.path = []; return; }
    return chase(game, e, target);
  }
  if (order.action === 'escort') {
    const target = game.entities.find(t => t.id === order.targetId && alive(t));
    if (!target) { e.order = null; return; }
    if (distance(e, target) > 2) { if (!e.path?.length || game.tick % 15 === e.id % 15) route(game, e, target); move(e); }
    return;
  }
  move(e);
  if (!e.path?.length) {
    if (order.action === 'patrol') { const origin = order.origin; order.origin = { x: order.x, z: order.z }; Object.assign(order, origin); route(game, e, order); }
    else e.order = order.resume ?? null;
  }
}
function updateBuildings(game) {
  for (const b of game.entities) if (alive(b) && b.type === 'building' && b.stats.rol === 'defensa' && b.complete && game.tick % 45 === 0) {
    const t = nearestEnemy(game, b, b.stats.alcance); if (t) { b.cooldown = 0; hit(game, b, t); }
  }
  for (const p of game.players) {
    const q = p.queue[0]; if (!q) continue;
    const site = game.entities.find(e => e.id === q.building && e.complete && alive(e));
    if (!site) { p.queue.shift(); continue; }
    if (--q.time <= 0) {
      const unit = spawnUnit(game, p.id, q.name, site.x + 1, site.z + 1); p.queue.shift();
      if (site.rally) { unit.order = { action: worker(unit) ? 'move' : 'attackMove', ...site.rally }; route(game, unit, site.rally); }
    }
  }
}
function reveal(game) {
  for (let owner = 0; owner < 2; owner++) {
    const fog = game.map.fog[owner];
    for (let i = 0; i < fog.length; i++) if (fog[i] === 2) fog[i] = 1;
    for (const e of game.entities) if (e.owner === owner && alive(e) && (e.type === 'unit' || e.complete)) {
      const radius = e.stats.rol === 'vision' ? 8 : 5;
      for (let z = Math.max(0, Math.floor(e.z - radius)); z <= Math.min(47, e.z + radius); z++) for (let x = Math.max(0, Math.floor(e.x - radius)); x <= Math.min(47, e.x + radius); x++) if ((x - e.x) ** 2 + (z - e.z) ** 2 <= radius ** 2) fog[z * 48 + x] = 2;
    }
  }
}
function aiTurn(game) {
  const squad = game.entities.filter(e => e.owner === 1 && e.type === 'unit' && alive(e));
  for (const e of squad) {
    const target = worker(e) ? game.map.resources.find(r => r.kind === 'Carga' && r.amount) : homeOf(game, 0);
    if (target) { e.order = { action: worker(e) ? 'gather' : 'attack', targetId: target.id }; route(game, e, target); }
  }
}
function cleanup(game) {
  for (const p of game.players) p.used = 0;
  let kept = 0;
  for (const e of game.entities) {
    if (e.hp <= 0 && e.stars > 0) e.stars--;
    if (!e.escaped && (e.hp > 0 || e.stars > 0)) game.entities[kept++] = e;
    if (e.type === 'unit' && alive(e)) game.players[e.owner].used += popCost(e.stats);
  }
  game.entities.length = kept;
}
export function stateHash(game) {
  let hash = 2166136261;
  const data = JSON.stringify({ seed: game.seed, tick: game.tick, result: game.result, opening: game.opening, players: game.players,
    entities: game.entities, resources: game.map.resources, fog: game.map.fog.map(f => Array.from(f)), commands: game.commands });
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}
