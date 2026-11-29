import { parseBalance, FARO } from '../content/catalog.mjs';
import { createGame, enqueue, issue, placeBuilding, step } from '../sim/engine.mjs';
import { ThreeView } from '../render/three-view.mjs';
import { openingAudio, openingGuide, openingOrders, workerStatus, workersForOrder, workersOf } from './opening-controls.mjs';
import { OPENING, MISSIONS, isUnlocked, loadProgress, saveMission } from '../content/campaign.mjs';

const $ = q => document.querySelector(q), catalog = parseBalance(await (await fetch('./docs/balance.csv')).text());
const params = new URLSearchParams(location.search);
const storage = { getItem: (...args) => localStorage.getItem(...args), setItem: (...args) => localStorage.setItem(...args) };
const requested = params.get('mision');
const mission = MISSIONS.find(item => item.id === requested && isUnlocked(item, loadProgress(storage))) || null;
if (requested && !mission) {
  location.replace('./campana.html');
  await new Promise(() => {});
}
const game = createGame({ seed: mission?.seed ?? Number(params.get('seed') || 917), catalog, mission });
const benchmark = !mission && params.get('prueba') === '200';
if (benchmark) { const stats = catalog.find(x => x.nombre === 'Semillero'), extra = Math.max(0, 200 - game.entities.filter(e => e.type === 'unit').length); for (let i = 0; i < extra; i++) game.entities.push({ id: game.nextId++, type: 'unit', owner: 0, name: 'Semillero', x: 2 + (i % 20) * 2.1, z: 2 + Math.floor(i / 20) * 4.2, hp: stats.vida, maxHp: stats.vida, stats, complete: true, progress: 0, order: null, path: [], cooldown: 0, cargo: 0, workTicks: 0, group: 0, stars: 0 }); game.players[0].population = 200; game.players[0].used = game.entities.filter(e => e.owner === 0 && e.type === 'unit').length; }
const view = new ThreeView($('#world'), game), selected = new Set(), own = () => game.entities.filter(e => selected.has(e.id));
$('#fps').hidden = !benchmark;
$('#seed').textContent = game.seed;
if (mission) {
  document.body.classList.add('campaign-mission');
  $('#match').hidden = $('#battle-meta').hidden = true;
  $('#campaign-link').textContent = 'Volver a la campaña';
  $('#mission-panel').hidden = false;
  $('#mission-title').textContent = mission.title;
  $('#mission-brief').textContent = $('#mission-brief-small').textContent = mission.brief;
  $('#mission-optional').replaceChildren(...mission.bonuses.map(label => {
    const item = document.createElement('li'); item.textContent = label; return item;
  }));
  $('#mission-replay').onclick = () => location.reload();
}
let mode = null, buildName = null, buildMenu = false, pointers = new Map(), drag = null, pinch = null, previous = performance.now(), bank = 0, paused = false, controlsKey = '';

const audio = openingAudio(), labels = new Map(), deposits = [];
const workerButtons = new Map();
let lastEventId = 0;
let feedback = '', feedbackUntil = 0;
function tell(message) { feedback = message; feedbackUntil = performance.now() + 1750; }
if (mission) {
  $('#opening-dock').hidden = $('#opening-fx').hidden = $('#opening-sound').hidden = false;
  for (const r of game.map.resources) {
    const node = document.createElement('span');
    node.className = 'opening-label'; node.dataset.kind = r.kind;
    node.textContent = r.kind; labels.set(r.id, node); $('#opening-fx').append(node);
  }
  const roster = document.createElement('div');
  roster.id = 'opening-workers'; roster.className = 'opening-actions';
  roster.setAttribute('aria-label', 'Elige un Semillero para cambiar su tarea');
  $('#opening-status').after(roster);
  const choices = document.createElement('div');
  choices.id = 'opening-choices'; choices.className = 'opening-actions'; choices.hidden = true;
  for (const [action, label, className] of [
    ['recruit', '+1 Semillero · 20 Brotes', 'gather-brote'],
    ['upgrade', 'Cestas grandes · 5 Prismas', 'gather-prisma']
  ]) {
    const button = document.createElement('button');
    button.id = `opening-${action}`; button.type = 'button'; button.className = className; button.textContent = label;
    button.onclick = () => { if (!paused && !game.result) { issue(game, { action }); hud(); } };
    choices.append(button);
  }
  $('#opening-dock').append(choices);
  $('#send-brote').onclick = () => sendResource('Brote');
  $('#send-prisma').onclick = () => sendResource('Prisma');
  $('#opening-move').onclick = () => {
    if (paused || game.result) return;
    mode = mode === 'move' ? null : 'move';
    tell(mode ? 'Toca en el terreno para mover a tus Semilleros.' : 'Movimiento cancelado.');
    hud();
  };
  $('#opening-stop').onclick = () => {
    if (paused || game.result) return;
    const workers = workersOf(game.entities);
    const picked = workers.filter(e => selected.has(e.id));
    const targets = picked.length ? picked : workers;
    issue(game, { action: 'stop', ids: targets.map(e => e.id) });
    mode = null; hud();
  };
  $('#opening-home').onclick = () => { mode = null; view.home(); hud(); };
  $('#opening-pause').onclick = () => {
    paused = !paused; bank = 0; previous = performance.now();
    $('#opening-pause').textContent = paused ? 'Reanudar' : 'Pausa';
    $('#opening-pause').setAttribute('aria-pressed', String(paused));
    hud();
  };
  $('#opening-sound').onclick = async () => {
    const enabled = await audio.toggle();
    $('#opening-sound').setAttribute('aria-pressed', String(enabled));
    $('#opening-sound').textContent = enabled ? 'Silenciar' : 'Activar sonido';
    if (enabled) audio.play('order');
  };
}
function sendResource(kind, node) {
  if (paused || game.result) return;
  const workers = workersForOrder(workersOf(game.entities), selected);
  const source = node ?? game.map.resources.find(r => r.kind === kind && r.amount > 0);
  issue(game, { action: 'gather', ids: workers.map(e => e.id), targetId: source?.id });
  mode = null;
  hud();
}
function openingTap(x, z) {
  if (paused || game.result) return;
  const workers = workersOf(game.entities);
  if (mode === 'move') {
    const targets = workersForOrder(workers, selected, true);
    issue(game, { action: 'move', ids: targets.map(e => e.id), x, z });
    mode = null;
    return hud();
  }
  const target = workers.map(e => [e, Math.hypot(e.x + .5 - x, e.z + .5 - z)]).sort((a, b) => a[1] - b[1])[0];
  const node = game.map.resources.find(r => r.amount > 0 && Math.hypot(r.x + .5 - x, r.z + .5 - z) < .95);
  if (target?.[1] < .76 && (!node || target[1] < .43)) {
    const id = target[0].id;
    if (selected.has(id)) selected.delete(id);
    else { selected.clear(); selected.add(id); }
    feedback = '';
    return hud();
  }
  if (node) return sendResource(node.kind, node);
  selected.clear(); feedback = ''; hud();
}
function openingFeedback() {
  consumeOpeningEvents();
  const { workers, n, picked } = openingOrders(game, selected);
  const status = paused ? 'Partida en pausa' : feedback && performance.now() < feedbackUntil ? feedback :
    picked ? 'Semillero seleccionado. Dale una orden.' : n ? `${n} de ${workers.length} Semilleros trabajando.` : 'Toca Brote para enviar un Semillero.';
  const indicator = $('#opening-status');
  if (indicator.textContent !== status) indicator.textContent = status;
  const moving = String(mode === 'move');
  if ($('#opening-move').getAttribute('aria-pressed') !== moving) $('#opening-move').setAttribute('aria-pressed', moving);
  const locked = paused || Boolean(game.result);
  $('#opening-stop').disabled = locked || !n;
  $('#send-brote').textContent = game.opening.phase === 'intro' ? 'Empezar: Brote' : 'Recolectar Brote';
  $('#send-brote').dataset.suggested = String(game.opening.phase === 'intro');
  $('#opening-dock').dataset.phase = game.opening.phase;
  for (const [index, unit] of workers.entries()) {
    let button = workerButtons.get(unit.id);
    if (!button) {
      button = document.createElement('button'); button.type = 'button';
      button.id = `opening-worker-${unit.id}`; button.dataset.unitId = unit.id;
      button.onclick = () => {
        if (paused || game.result) return;
        const wasSelected = selected.has(unit.id); selected.clear();
        if (!wasSelected) selected.add(unit.id);
        feedback = ''; hud();
      };
      workerButtons.set(unit.id, button); $('#opening-workers').append(button);
    }
    const label = `${index + 1} · ${workerStatus(unit)}`;
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute('aria-label', `Semillero ${index + 1}: ${workerStatus(unit)}`);
    button.setAttribute('aria-pressed', String(selected.has(unit.id)));
    button.classList.toggle('active', selected.has(unit.id)); button.disabled = locked;
  }
  $('#opening-choices').hidden = game.opening.deposited.Brote < OPENING.choiceAt || Boolean(game.opening.choice) || Boolean(game.result);
  for (const action of ['recruit', 'upgrade']) $(`#opening-${action}`).disabled = locked;
  for (const id of ['#send-brote', '#send-prisma', '#opening-move']) $(id).disabled = locked;
  for (const r of game.map.resources) {
    const label = labels.get(r.id);
    const [x, y] = view.project(r.x + .5, r.z + .5);
    label.hidden = !r.amount || x < 22 || x > innerWidth - 22 || y < 15 || y > innerHeight - 24;
    label.style.left = `${x}px`; label.style.top = `${y - 13}px`;
    label.dataset.active = String(workers.some(e => e.order?.targetId === r.id));
  }
  const home = game.entities.find(e => e.type === 'building' && e.owner === 0);
  for (let i = deposits.length - 1; i >= 0; i--) {
    const deposit = deposits[i];
    if (performance.now() >= deposit.expires || !home) { deposit.popup.remove(); deposits.splice(i, 1); continue; }
    const [x, y] = view.project(home.x + .5, home.z + .5);
    deposit.popup.style.left = `${x}px`; deposit.popup.style.top = `${y - (deposit.kind === 'Brote' ? 37 : 63)}px`;
  }
}
function consumeOpeningEvents() {
  for (const event of game.events) {
    if (event.id <= lastEventId) continue;
    lastEventId = event.id;
    if (event.type === 'order-confirmed' || event.type === 'order-rejected') {
      tell(event.message);
      if (event.type === 'order-confirmed') audio.play('order');
    } else if (event.type === 'deposit') {
      const old = deposits.findIndex(d => d.kind === event.kind);
      const amount = event.amount + (old >= 0 ? deposits[old].amount : 0);
      if (old >= 0) { deposits[old].popup.remove(); deposits.splice(old, 1); }
      const popup = document.createElement('span');
      popup.className = `opening-popup ${event.kind.toLowerCase()}`;
      popup.textContent = `+${amount} ${event.kind}`; $('#opening-fx').append(popup);
      deposits.push({ popup, expires: performance.now() + 850, kind: event.kind, amount });
      audio.play(event.kind.toLowerCase());
    } else if (event.type === 'milestone') {
      tell(event.percent === 75 ? `¡Última cosecha! Faltan ${event.remaining} Brotes.` : `¡${event.percent}% del Nido lleno!`);
    } else if (event.type === 'challenge-earned') tell('¡Estrella de Prisma conseguida! Completa los Brotes.');
    else if (event.type === 'challenge-expired') tell('La estrella rápida queda para otro intento. ¡Sigue con la cosecha!');
    else if (event.type === 'worker-idle') tell('Un huerto quedó vacío. Toca al Semillero y elige otro recurso.');
  }
}

const icons = {
  'Nido de Raices': 'dosel', 'Huerto de Bruma': 'brote', 'Arco de Savia': 'atacar',
  'Taller de Brotes': 'construir', 'Mirador Florido': 'brujula', 'Refugio de Polen': 'inicio',
  'Corazon de Copa': 'dosel', 'Puente Trenzado': 'ala', 'Faro de Concordia': 'torre',
  Semillero: 'brote', Zarzapaso: 'mover', Lanzafruto: 'atacar', Musgaguarda: 'guardian',
  'Planeador de Copa': 'ala', Nudoguardia: 'guardian', Polinizadora: 'brote', Trepacopas: 'dosel',
  Brizna: 'estrella', Olmo: 'dosel', Mover: 'mover', Atacar: 'atacar',
  Recolectar: 'brote', Construir: 'construir', Parar: 'parar'
};
const svgIcon = id => `<svg aria-hidden="true"><use href="./assets/emblems.svg#${id}"/></svg>`;
const icon = name => svgIcon(icons[name] || 'estrella');
let resultShown = false;
function showMission(p) {
  if (!mission) return;
  for (const [id, value] of [['#brote', p.resources.Brote], ['#prisma', p.resources.Prisma], ['#population', `${p.used} / ${p.population}`]]) {
    const field = $(id);
    if (field.textContent !== String(value)) field.textContent = value;
  }
  const state = game.opening, seconds = Math.max(0, Math.ceil((OPENING.speedTicks - state.elapsed) / 30));
  const progress = `Brotes: ${Math.min(OPENING.goal, state.deposited.Brote)} / ${OPENING.goal} · Prismas: ${Math.min(OPENING.prismGoal, state.deposited.Prisma)} / ${OPENING.prismGoal}`;
  if ($('#mission-progress').textContent !== progress) $('#mission-progress').textContent = progress;
  $('#mission-meter').value = Math.min(OPENING.goal, state.deposited.Brote);
  const guide = openingGuide(game);
  if ($('#mission-guide').textContent !== guide) $('#mission-guide').textContent = guide;
  const challenges = [
    `${state.prismEarned ? 'Logrado' : `${state.deposited.Prisma}/10`}: deposita 10 Prismas. Gastarlos no resta.`,
    state.speedExpired ? 'La estrella rápida queda para otro intento; puedes seguir jugando.' : `Estrella rápida: ${seconds} s${state.startedTick === null ? ' desde la primera orden' : ' restantes'}.`
  ];
  challenges.forEach((label, i) => {
    const item = $('#mission-optional').children[i];
    if (item.textContent !== label) item.textContent = label;
  });
  openingFeedback();
  if (!game.result || resultShown) return;
  resultShown = true; audio.play('win');
  const { stars, bonuses } = game.result;
  const saved = saveMission(storage, mission.id, stars);
  $('#mission-rating').textContent = `${stars} de 3 estrellas`;
  $('#mission-bonuses').replaceChildren(...mission.bonuses.map((label, i) => {
    const item = document.createElement('li'); item.textContent = `${bonuses[i] ? 'Logrado' : 'Pendiente'}: ${label}`; return item;
  }));
  $('#mission-save-status').textContent = saved ? 'Mejor resultado guardado en este dispositivo.' : 'No se pudo guardar aquí. Tu resultado sigue visible; puedes volver a intentar guardarlo.';
  if (!saved) {
    const retry = document.createElement('button'); retry.type = 'button'; retry.textContent = 'Reintentar guardado';
    retry.onclick = () => { if (saveMission(storage, mission.id, stars)) { $('#mission-save-status').textContent = 'Mejor resultado guardado en este dispositivo.'; retry.remove(); } };
    $('#mission-save-status').after(retry);
  }
  $('#mission-result').addEventListener('cancel', event => event.preventDefault());
  $('#mission-result').showModal();
}
function hud() {
  if (mission) return showMission(game.players[0]);
  const p = game.players[0], chosen = own(), worker = chosen.some(e => e.type === 'unit' && e.stats?.rol === 'trabajador'), building = chosen.find(e => e.type === 'building'); $('#brote').textContent = Math.floor(p.resources.Brote); $('#prisma').textContent = Math.floor(p.resources.Prisma);
  $('#population').textContent = `${p.used} / ${p.population}`; $('#selection').textContent = chosen.map(e => e.name).filter((x, i, a) => a.indexOf(x) === i).join(', ') || 'Sin selección';
  $('#queue').textContent = p.queue.map((q, i) => `${q.name} ${Math.ceil(q.time / 30)}s`).join('  ›  ') || 'Cola vacía';
  $('#notice').textContent = game.result ? (game.result.winner === 0 ? '¡Victoria!' : 'Derrota') + ` · ${game.result.reason}` : buildName ? `Coloca ${buildName}` : mode ? `Orden: ${mode}` : paused ? 'Partida en pausa' : '';
  const key = `${[...selected].sort((a, b) => a - b)}|${mode}|${buildName}|${buildMenu}|${p.queue.length}`; if (key === controlsKey) return; controlsKey = key;
  $('#actions').replaceChildren(); const add = (label, action, fn, active = false) => { const b = document.createElement('button'); b.innerHTML = `${icon(label)}<span>${label}</span>`; b.title = label; b.classList.toggle('active', active); b.onclick = fn; $('#actions').append(b); };
  $('.panel').hidden = Boolean(mission) && !chosen.length;
  if (!mission && !chosen.length) add('Construir', 'build', () => { buildMenu = !buildMenu; hud(); }, buildMenu);
  else if (chosen.length && !building) for (const [label, action] of [['Mover', 'move'], ...(!mission ? [['Atacar', 'attack']] : []), ...(worker ? [['Recolectar', 'gather']] : []), ['Parar', 'stop']]) add(label, action, () => { mode = action === 'stop' ? (issue(game, { action, ids: [...selected] }), null) : action; buildName = null; hud(); }, mode === action);
  $('#buildings').replaceChildren(); $('#units').replaceChildren(); $('#heroes').replaceChildren();
  const button = (parent, item, handler, disabled = false) => { const b = document.createElement('button'); b.innerHTML = `${icon(item.nombre)}<span>${item.nombre}<small>${item.costo_brote} Brote · ${item.costo_prisma} Prisma</small></span>`; b.title = `${item.nombre} · ${item.costo_brote} Brote · ${item.costo_prisma} Prisma`; b.setAttribute('aria-label', b.title); b.disabled = disabled; b.onclick = handler; parent.append(b); };
  const buildings = $('#buildings'), units = $('#units'), heroes = $('#heroes'), buildList = catalog.filter(x => x.clan === 'Dosel' && x.tipo === 'edificio').concat(FARO);
  buildings.hidden = Boolean(mission) || !(worker || !chosen.length && buildMenu); units.hidden = heroes.hidden = !building || building.name !== 'Taller de Brotes';
  $('#build-heading').hidden = buildings.hidden; $('#production-heading').hidden = units.hidden; $('#queue-line').hidden = units.hidden;
  if (!buildings.hidden) for (const item of buildList) button(buildings, item, () => { buildName = item.nombre; mode = 'build'; buildMenu = false; hud(); });
  if (!units.hidden) { const queueFull = p.queue.length >= 5; for (const item of catalog.filter(x => x.clan === 'Dosel' && ['unidad', 'heroe'].includes(x.tipo))) button(item.tipo === 'heroe' ? heroes : units, item, () => { if (!enqueue(game, 0, item.nombre)) flash('Faltan recursos, población o Taller de Brotes.'); hud(); }, queueFull); }
}
function flash(text) { $('#notice').textContent = text; setTimeout(hud, 1800); }
function canPlace(name, x, z) { const s = catalog.find(i => i.nombre === name) || FARO, p = game.players[0]; return p.resources.Brote >= s.costo_brote && p.resources.Prisma >= s.costo_prisma && !game.entities.some(e => e.type === 'building' && Math.abs(e.x - x) < 2 && Math.abs(e.z - z) < 2) && game.map.terrain[Math.floor(z) * 48 + Math.floor(x)] !== 2; }
function selectAt(x, z, additive = false) {
  if (mission) return openingTap(x, z);
  const target = game.entities.filter(e => (e.owner === 0 || game.map.fog[0][Math.floor(e.z) * 48 + Math.floor(e.x)] === 2) && Math.hypot(e.x + .5 - x, e.z + .5 - z) < (e.type === 'building' ? 1.1 : .8)).sort((a, b) => Math.hypot(a.x + .5 - x, a.z + .5 - z) - Math.hypot(b.x + .5 - x, b.z + .5 - z))[0];
  const node = game.map.resources.find(r => Math.hypot(r.x + .5 - x, r.z + .5 - z) < .8);
  if (buildName && own().some(e => e.stats?.rol === 'trabajador')) { const site = placeBuilding(game, 0, buildName, x, z); if (!site) { flash('No se puede construir ahí.'); return; } issue(game, { action: 'build', ids: [...selected], x: site.x, z: site.z, targetId: site.id }); buildName = mode = null; hud(); return; }
  if (mode && own().length) { if (mode === 'gather' && !node) { flash('Elige un nodo Brote o Prisma.'); return; } if (mode === 'attack' && (!target || target.owner === 0)) { issue(game, { action: 'move', ids: [...selected], x, z }); mode = null; hud(); return; } issue(game, { action: mode, ids: [...selected], x, z, targetId: mode === 'gather' ? node?.id : mode === 'attack' ? target?.id : null }); mode = null; hud(); return; }
  if (target) { if (target.owner === 0 || target.owner === 1 && own().length === 0) { if (!additive) selected.clear(); selected.add(target.id); hud(); return; } if (own().some(e => e.type === 'unit')) { issue(game, { action: 'attack', ids: [...selected], x, z, targetId: target.id }); return; } }
  if (node && own().some(e => e.stats?.rol === 'trabajador')) { issue(game, { action: 'gather', ids: [...selected], x: node.x, z: node.z, targetId: node.id }); hud(); return; }
  selected.clear(); hud();
}
const canvas = view.renderer.domElement;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false }; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: view.zoom }; drag = null; } });
canvas.addEventListener('pointermove', e => { if (!pointers.has(e.pointerId)) return; const old = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); if (pointers.size > 1) { const [a, b] = [...pointers.values()]; if (pinch) { view.zoom = Math.max(.13, Math.min(1.8, pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, pinch.d))); view.resize(); } return; } if (!drag) return; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true; if (buildName) { const [x, z] = view.world(e.clientX, e.clientY); view.setGhost(buildName, x, z, canPlace(buildName, x, z)); } else if (drag.moved) view.pan(e.clientX - old[0], e.clientY - old[1]); drag.lastX = e.clientX; drag.lastY = e.clientY; });
function end(e) { if (e.type === 'pointerup' && drag && pointers.size === 1 && !drag.moved) { const [x, z] = view.world(e.clientX, e.clientY); selectAt(x, z, e.shiftKey); } pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; if (!pointers.size) drag = null; }
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('wheel', e => { view.zoomBy(Math.exp(-e.deltaY * .001)); }, { passive: true }); canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (mission) return; if (!selected.size) return; const [x, z] = view.world(e.clientX, e.clientY), target = game.entities.find(t => t.owner === 1 && t.hp > 0 && game.map.fog[0][Math.floor(t.z) * 48 + Math.floor(t.x)] === 2 && Math.hypot(t.x - x, t.z - z) < 1); issue(game, { action: target ? 'attack' : 'move', ids: [...selected], x, z, targetId: target?.id }); });
addEventListener('pointermove', e => { if (buildName && pointers.size === 0) { const [x, z] = view.world(e.clientX, e.clientY); view.setGhost(buildName, x, z, canPlace(buildName, x, z)); } });
addEventListener('keydown', e => { if (mission) { if (e.key === 'Escape') { mode = null; selected.clear(); hud(); } return; } const actions = { m: 'move', a: 'attack', s: 'stop', q: 'cancel' }; if (e.key >= '1' && e.key <= '4') { const n = Number(e.key); if (e.shiftKey) for (const id of selected) { const unit = game.entities.find(x => x.id === id); if (unit) unit.group = n; } else { selected.clear(); game.entities.filter(x => x.owner === 0 && x.group === n).forEach(x => selected.add(x.id)); } } else if (actions[e.key.toLowerCase()] === 'cancel') { mode = buildName = null; buildMenu = false; view.setGhost(null); } else if (actions[e.key.toLowerCase()]) mode = actions[e.key.toLowerCase()]; hud(); });
$('#pause').onclick = () => { paused = !paused; const button = $('#pause'), label = paused ? 'Reanudar' : 'Pausa'; button.innerHTML = svgIcon(paused ? 'reanudar' : 'pausa') + `<span>${label}</span>`; button.setAttribute('aria-label', label); button.title = paused ? 'Reanudar partida' : 'Pausar partida'; previous = performance.now(); };
$('#home').onclick = () => view.home();
document.querySelectorAll('[data-group]').forEach(b => { b.onclick = () => { const n = Number(b.dataset.group), group = game.entities.filter(e => e.owner === 0 && e.type === 'unit' && e.group === n); if (group.length) { selected.clear(); group.forEach(e => selected.add(e.id)); hud(); } }; b.oncontextmenu = e => { e.preventDefault(); const n = Number(b.dataset.group); for (const id of selected) { const unit = game.entities.find(x => x.id === id); if (unit?.type === 'unit') unit.group = n; } hud(); }; });
document.addEventListener('visibilitychange', () => {
  if (!mission || !document.hidden || game.result) return;
  paused = true; bank = 0; previous = performance.now(); pointers.clear(); drag = pinch = null;
  $('#opening-pause').textContent = 'Reanudar'; $('#opening-pause').setAttribute('aria-pressed', 'true'); hud();
});
let fpsFrames = 0, fpsStart = performance.now(); function frame(now) { bank += Math.min(.2, (now - previous) / 1000); previous = now; let updates = 0; if (!paused) while (bank >= 1 / 30 && updates++ < 4) { step(game); bank -= 1 / 30; } else bank = 0; if (updates >= 4) bank = 0; view.draw(selected); hud(); fpsFrames++; if (benchmark && now - fpsStart >= 500) { $('#fps').textContent = `${Math.round(fpsFrames * 1000 / (now - fpsStart))} FPS · ${game.entities.filter(e => e.type === 'unit').length} unidades`; fpsFrames = 0; fpsStart = now; } requestAnimationFrame(frame); }
hud(); requestAnimationFrame(frame);
