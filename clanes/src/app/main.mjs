import { findPath } from '../path/grid.mjs';
import { parseBalance } from '../content/catalog.mjs';
import { createGame, issue, enqueue, cancelQueue, placeBuilding, canPlace, step, spawnUnit, visibleTo } from '../sim/engine.mjs';
import { ThreeView } from '../render/three-view.mjs';
import { Gestures, hitTest, boxSelection, smartOrder } from './gestures.mjs';
import { OPENING, MISSIONS, isUnlocked, loadProgress, saveMission } from '../content/campaign.mjs';

const $ = q => document.querySelector(q), params = new URLSearchParams(location.search);
const catalog = parseBalance(await (await fetch('./docs/balance.csv')).text());
const storage = { getItem: (...args) => localStorage.getItem(...args), setItem: (...args) => localStorage.setItem(...args) };
const benchmark = params.get('prueba') === '50' || params.get('prueba') === '200';
const requested = params.get('mision') ?? (benchmark || params.has('escaramuza') ? null : MISSIONS[0].id);
const mission = MISSIONS.find(m => m.id === requested && isUnlocked(m, loadProgress(storage))) || null;
if (requested && !mission) { location.replace('./campana.html'); await new Promise(() => {}); }
export const game = createGame({ catalog, mission, difficulty: params.get('dificultad') ?? 'Viento', seed: mission?.seed ?? 917 });
if (benchmark) {
  game.entities = game.entities.filter(e => e.type === 'building');
  game.players[0].used = game.players[1].used = 0; game.players[0].population = 200;
  game.players[1].clan = 'Banda'; game.players[1].ai = false;
  const count = params.get('prueba') === '200' ? 190 : 40;
  for (let i = 0; i < count; i++) spawnUnit(game, 0, ['Hortelano', 'Zanquero', 'Hondero de Surcos', 'Carretero'][i % 4], 8 + i % 10 * .75, 21 + Math.floor(i / 10) * .8);
  for (let i = 0; i < 10; i++) spawnUnit(game, 1, 'Salteador desesperado', 15 + i % 2 * .75, 21 + Math.floor(i / 2) * .8);
  // Repeatable moving load; no combat casualties can silently reduce the measured population.
  // Both legs must end on land, including the return to the initial cell.
  const land = point => {
    while (game.map.terrain[Math.floor(point.z)*48+Math.floor(point.x)] === 2) point.x++;
    return point;
  };
  for (const e of game.entities.filter(e => e.type === 'unit')) {
    land(e);
    const destination = land({ x: e.x + 2, z: e.z + 2 });
    e.order = { action: 'patrol', ...destination, origin: { x: e.x, z: e.z } };
    e.path = findPath(game.map, e.x, e.z, destination.x, destination.z);
  }
  step(game, 15);
}
export const view = new ThreeView($('#world'), game), selected = new Set();
await view.ready;
if (benchmark) { view.center.set(13, 0, 24); view.zoom = .35; view.resize(); }
const chosen = () => game.entities.filter(e => selected.has(e.id) && e.owner === 0 && e.hp > 0);
let infoTimer;
let mode = null, buildName = null, placement = null, additive = false, paused = false, speed = 1;
let previous = performance.now(), bank = 0, lastHud = 0, lastEvent = 0, lastAlert = null, noticeUntil = 0, resultShown = false, boxEnd = null;
const groups = new Map([1, 2, 3, 4].map(n => [n, new Set()]));
const stats = { attempts: 0, failed: 0, percent: 0, frames: [], medianFPS: 0, p1FPS: 0 };
let subgroups = [], subgroupIndex = -1;
// Public, read-only-by-convention diagnostics for recorded usability/performance sessions.
window.clanesMetrics = stats;
function record(success) {
  stats.attempts++; if (!success) stats.failed++;
  stats.percent = Math.round(stats.failed / stats.attempts * 1000) / 10;
  console.info(`[Clanes] toques fallidos ${stats.failed}/${stats.attempts} (${stats.percent}%)`);
}
function tell(text, ms = 3200) { $('#notice').classList.toggle('ovi',text.startsWith('Ovi')); $('#notice').textContent = text; noticeUntil = performance.now() + ms; }
function select(ids, add = false, cycling = false) {
  if (!cycling) { subgroups = []; subgroupIndex = -1; }
  if (!add) selected.clear();
  for (const id of ids) { if (add && selected.has(id)) selected.delete(id); else selected.add(id); }
  hud();
}
function candidates() {
  return game.entities.filter(e => visibleTo(game, 0, e)).map(e => {
    const [x, y] = view.project(...view.position(e));
    const [edge] = view.project(view.position(e)[0] + (e.type === 'building' ? 1.3 : .45), e.z + .5);
    return { id: e.id, entity: e, kind: e.type, owner: e.owner, x, y, radius: Math.abs(edge - x), visible: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight };
  }).concat(game.map.resources.filter(r => !r.covered && r.amount && game.map.fog[0][Math.floor(r.z) * 48 + Math.floor(r.x)]).map(r => {
    const [x, y] = view.project(r.x + .5, r.z + .5);
    return { id: r.id, entity: r, kind: 'resource', x, y, radius: 24 };
  }));
}
function pickedAt(x, y) { return hitTest({ x, y }, candidates()); }
function showInfo(target) {
  const e = target.entity;
  $('#settings').hidden = true; $('#details-title').textContent = e.name ?? e.kind;
  $('#details-copy').textContent = e.stats ? `${Math.ceil(e.hp)}/${e.maxHp} vida · ${e.stats.danio} fuerza · alcance ${e.stats.alcance}. ${e.name === 'Salteador desesperado' ? 'Roba 5 Carga de quien la lleva. Huye herido; vulnerable a Zanqueros y Carreteros.' : e.name === 'Zanquero' ? 'Fuerte contra trabajadores y distancia. Débil contra tanques. Zancada: 3 celdas, recarga 12 s.' : e.name === 'Carretero' ? 'Protege de hostigadores y tiradores. Débil contra asedio y control. Cura 2 vida/s junto a Cobertizos.' : e.name === 'Hondero de Surcos' ? 'Ataca a distancia. Protege detrás de un Carretero; evita el choque cercano.' : e.stats.rol === 'trabajador' ? 'Recoge 10 Carga o 5 Cuarzo. Construye, ayuda y repara. Huye al recibir un golpe.' : 'Edificio de Valdren.'}` : `${e.amount} ${e.kind} disponibles.`;
  $('#details').showModal();
}
function dispatch(command) {
  const result = issue(game, { ids: [...selected], ...command });
  if (result.accepted) {
    mode = null;
  } else tell(result.message);
  hud(); return result.accepted;
}
function cursorAt(x, y, action) {
  const node = $('#cursor'); node.hidden = false; node.style.left = `${x}px`; node.style.top = `${y}px`;
  node.textContent = ({ gather: 'Carga', attack: '⚔', attackMove: '⚔ →', build: '⌂', repair: '+', ability: '↗' })[action] ?? '→';
  clearTimeout(cursorAt.timer); cursorAt.timer = setTimeout(() => { node.hidden = true; }, 900);
}
function mapTap(x, y, { double = false, hold = false, add = false, orderOnly = false } = {}) {
  if (game.result) return;
  clearTimeout(infoTimer);
  const target = pickedAt(x, y), [wx, wz] = view.world(x, y), point = { x: wx, z: wz };
  if (buildName) { updatePlacement(x, y); return; }
  if (hold) {
    if (target?.owner === 0 && target.kind === 'unit') select(game.entities.filter(e => e.owner === 0 && e.name === target.entity.name && e.hp > 0).map(e => e.id));
    else if (target) showInfo(target);
    record(!!target); return;
  }
  if (double && target?.owner === 0 && target.kind === 'unit') {
    select(candidates().filter(e => e.owner === 0 && e.visible && e.entity.name === target.entity.name).map(e => e.id)); record(true); return;
  }
  const repairable = target?.kind === 'building' && target.owner === 0 && (!target.entity.complete || target.entity.hp < target.entity.maxHp) && chosen().some(e => e.stats.rol === 'trabajador');
  if (!mode && !orderOnly && target?.owner === 0 && (!repairable || add || additive)) {
    if (selected.size === 1 && selected.has(target.id) && !add && !additive) infoTimer = setTimeout(() => showInfo(target), 300);
    else select([target.id], add || additive);
    record(true); return;
  }
  const order = mode ? { action: mode, ...point, targetId: target?.id } : smartOrder(chosen(), target, point);
  if (mode === 'attack' && target?.owner !== 1) order.action = 'attackMove';
  if (order) { const ok = dispatch(order); record(ok); if (ok && order.action !== 'ability') cursorAt(x, y, order.action); }
  else record(false);
}
function updatePlacement(x, y) {
  const [wx, wz] = view.world(x, y); placement = { x: Math.floor(wx) + .5, z: Math.floor(wz) + .5 }; refreshGhost();
}
function refreshGhost() {
  if (!buildName || !placement) return;
  const valid = canPlace(game, 0, buildName, placement.x, placement.z);
  view.setGhost(buildName, placement.x, placement.z, valid); $('#confirm').disabled = !valid;
  $('#placement-label').textContent = `${buildName} · ${valid ? 'Listo' : 'Lugar o recursos no válidos'}`;
}
function cancel() { mode = buildName = placement = null; additive = false; view.setGhost(null); $('#placement').hidden = true; $('#sheet').hidden = true; hud(); }
function box(event, commit = false) {
  const ids = boxSelection(event.start, event.end, candidates());
  const node = $('#selection-box'); boxEnd = event.end;
  node.hidden = commit; node.style.left = `${Math.min(event.start.x, event.end.x)}px`; node.style.top = `${Math.min(event.start.y, event.end.y)}px`;
  node.style.width = `${Math.abs(event.end.x - event.start.x)}px`; node.style.height = `${Math.abs(event.end.y - event.start.y)}px`;
  const names = new Map(); for (const e of game.entities) if (ids.includes(e.id)) names.set(e.name, (names.get(e.name) || 0) + 1);
  node.firstElementChild.textContent = `${ids.length} · ${[...names].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'tropas'}`;
  if (commit) { select(ids, additive); boxEnd = null; record(ids.length > 0); }
}
export const gestures = new Gestures(event => {
  if (event.type === 'tap' || event.type === 'double' || event.type === 'hold') mapTap(event.x, event.y, { double: event.type === 'double', hold: event.type === 'hold', add: event.additive });
  else if (event.type === 'camera') { view.pan(event.dx, event.dy); view.zoomBy(event.factor, event.x, event.y); }
  else if (event.type === 'box' || event.type === 'boxEnd') { clearTimeout(infoTimer); box(event, event.type === 'boxEnd'); }
  else if (event.type === 'boxCancel') { $('#selection-box').hidden = true; boxEnd = null; }
  else if (event.type === 'placement') updatePlacement(event.x, event.y);
  else if (event.type === 'sheet') openSheet();
});
const canvas = view.renderer.domElement;
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId); gestures.down(e.pointerId, e.clientX, e.clientY, performance.now(), { bottom: e.clientY > innerHeight - 24, placement: !!buildName });
});
canvas.addEventListener('pointermove', e => { gestures.move(e.pointerId, e.clientX, e.clientY, performance.now()); if (e.pointerType === 'mouse' && mode && !e.buttons) cursorAt(e.clientX, e.clientY, mode); });
canvas.addEventListener('pointerup', e => { const wasAdditive = additive; additive ||= e.shiftKey; gestures.up(e.pointerId, performance.now()); additive = wasAdditive; });
canvas.addEventListener('pointercancel', () => gestures.cancel());
canvas.addEventListener('lostpointercapture', e => { if (gestures.points.has(e.pointerId)) gestures.cancel(); });
canvas.addEventListener('contextmenu', e => { e.preventDefault(); mapTap(e.clientX, e.clientY, { orderOnly: true }); });
canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoomBy(Math.exp(-e.deltaY * .001), e.clientX, e.clientY); }, { passive: false });

// A held button never also fires click. Small scrolling gestures cancel the hold.
function bindButton(button, { tap, double, hold, delaySingle = false }) {
  let singleTimer, timer, held = false, start, previousTap = -Infinity, previousAction;
  button.addEventListener('pointerdown', e => { held = false; start = [e.clientX, e.clientY]; if (hold) timer = setTimeout(() => { held = true; clearTimeout(singleTimer); previousTap = -Infinity; hold(); }, 400); });
  button.addEventListener('pointermove', e => { if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) >= 8) clearTimeout(timer); });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(event, () => clearTimeout(timer));
  button.addEventListener('click', e => {
    if (held) { held = false; return; }
    const now = performance.now();
    const action = button.dataset.action;
    if (double && action === previousAction && now - previousTap < 300) { clearTimeout(singleTimer); double(); previousTap = -Infinity; }
    else { if (delaySingle) singleTimer = setTimeout(() => tap?.(e), 300); else tap?.(e); previousTap = now; previousAction = action; }
  });
}
function center(ids) {
  const units = game.entities.filter(e => ids.has(e.id) && e.hp > 0); if (!units.length) return;
  view.center.set(units.reduce((n, e) => n + e.x, 0) / units.length, 0, units.reduce((n, e) => n + e.z, 0) / units.length); view.resize();
}
const toggleGroups = $('#toggle-groups');
toggleGroups.onclick = () => toggleGroups.setAttribute('aria-expanded', String(toggleGroups.getAttribute('aria-expanded') !== 'true'));
const objectiveLine=$('#mission-line');
objectiveLine.onclick=()=>objectiveLine.setAttribute('aria-expanded',String(objectiveLine.getAttribute('aria-expanded')!=='true'));
$('#save-group').onclick=()=>{
  const empty=document.querySelector('[data-group][hidden]');
  if(empty && selected.size) groupAssign(Number(empty.dataset.group));
};
function groupSelect(n) { select([...groups.get(n)].filter(id => game.entities.some(e => e.id === id && e.hp > 0))); }
function groupAssign(n) { groups.set(n, new Set(chosen().map(e => e.id))); navigator.vibrate?.(25); tell(`Grupo ${n} guardado.`); hud(); }
for (const button of document.querySelectorAll('[data-group]')) {
  const n = Number(button.dataset.group); bindButton(button, { tap: () => groupSelect(n), double: () => center(groups.get(n)), hold: () => groupAssign(n) });
}
const free = () => game.entities.filter(e => e.owner === 0 && e.hp > 0 && e.stats.rol === 'trabajador' && (!e.order || e.order.action === 'move' && !e.path?.length));
function army() { select(game.entities.filter(e => e.owner === 0 && e.type === 'unit' && e.hp > 0 && e.stats.rol !== 'trabajador').map(e => e.id)); }
bindButton($('#army'), { tap: army, double: () => center(selected), hold: () => tell('Ejército: todas tus tropas de combate.') });
bindButton($('#idle'), { tap: () => { const list = free(), next = list[(list.findIndex(e => selected.has(e.id)) + 1) % list.length]; select(next ? [next.id] : []); }, double: () => select(free().map(e => e.id)), hold: () => tell('Libres: un toque elige uno; doble toque elige todos.') });
const mini = view.minimap.canvas;
let miniPointer = null;
function miniAction(e) {
  const r = mini.getBoundingClientRect(), x = Math.max(0, Math.min(47.9, (e.clientX - r.left) / r.width * 48)), z = Math.max(0, Math.min(47.9, (e.clientY - r.top) / r.height * 48));
  if (mode === 'attack' || mode === 'attackMove') { if (e.type === 'pointerup') record(dispatch({ action: 'attackMove', x, z })); }
  else { view.center.set(x, 0, z); view.resize(); }
}
mini.addEventListener('pointerdown', e => { miniPointer = e.pointerId; mini.setPointerCapture(e.pointerId); miniAction(e); });
mini.addEventListener('pointermove', e => { if (miniPointer === e.pointerId) miniAction(e); });
mini.addEventListener('pointerup', e => { if (miniPointer === e.pointerId) miniAction(e); miniPointer = null; });
mini.addEventListener('pointercancel', () => { miniPointer = null; });
function pause(value = !paused) { paused = value; bank = 0; previous = performance.now(); $('#pause').textContent = paused ? '▶' : 'Ⅱ'; $('#pause').setAttribute('aria-pressed', String(paused)); tell(paused ? 'Pausa táctica: puedes dar órdenes.' : 'En marcha.'); }
$('#pause').onclick = () => pause(); $('#home').onclick = () => view.home();
$('#speed').onclick = () => { speed = speed === 1 ? 2 : 1; $('#speed').textContent = `${speed}×`; tell(`Práctica a ${speed}×. El reloj sigue el tiempo del juego.`); };
function objective() {
  $('#settings').hidden = false; $('#details-title').textContent = mission?.title ?? 'Pruebas de Rutas';
  $('#details-copy').textContent = mission ? `${mission.brief} ${game.opening.deadline === 420 * 30 ? `${OPENING.goal} Carga antes de 7:00 (Brisa).` : mission.objective} ${mission.bonuses.join(' ')} El huerto lejano se cubre a 4:00; cada salteador que escapa con carga resta 10 s. Un puesto de cosecha por huerto: reparte Hortelanos. Arrastra con un dedo para seleccionar y con dos para mover el mapa o acercarte.` : 'Selecciona con caja y toca para ordenar. Ctrl+1–4 guarda grupos; F1 libres; F2 ejército.';
  $('#recruit').hidden = !mission; $('#details').showModal();
}
$('#objective').onclick = objective; $('#close-details').onclick = () => $('#details').close();
$('#left-hand').onchange = e => document.body.classList.toggle('left-hand', e.target.checked);
$('#invert').onchange = e => { gestures.cancel(); gestures.invert = e.target.checked; hud(); };
$('#recruit').onclick = () => { const ok = dispatch({ action: 'recruit' }); if (ok) { $('#details').close(); tell('Quinto Hortelano listo. Asígnale un huerto.'); } };
function jumpAlert() { if (lastAlert) { view.center.set(lastAlert.x, 0, lastAlert.z); view.resize(); } }
$('#alert').onclick = jumpAlert;
$('#confirm').onclick = () => {
  if (!placement || !buildName) return;
  const workers = chosen().filter(e => e.stats.rol === 'trabajador');
  if (!workers.length) { tell('Selecciona un Hortelano antes de construir.'); return; }
  if (workers.some(w => !findPath(game.map, w.x, w.z, placement.x, placement.z).length)) { tell('No hay paso hasta la obra.'); return; }
  const site = placeBuilding(game, 0, buildName, placement.x, placement.z);
  if (!site) { tell('No se puede construir aquí.'); refreshGhost(); return; }
  dispatch({ action: 'build', ids: workers.map(e => e.id), targetId: site.id }); cancel();
};
$('#cancel-build').onclick = cancel;
function beginBuild(name) {
  if (!chosen().some(e => e.stats.rol === 'trabajador')) { tell('Selecciona un Hortelano para construir.'); return; }
  buildName = name; mode = null; placement = { x: Math.floor(view.center.x) + .5, z: Math.floor(view.center.z) + .5 };
  $('#sheet').hidden = true; $('#placement').hidden = false; refreshGhost(); hud();
}
const descriptions = { attack: 'Atacar: toca un enemigo para concentrar golpes o suelo para atacar-mover. Doble toque: patrullar.', hold: 'Mantener: no persigue ni contraataca.', rally: 'Reunir: toca el destino del grupo o el punto de reunión del edificio.', stop: 'Parar: cancela la tarea y conserva la carga.', gather: 'Recolectar: toca Carga o Cuarzo. Un puesto de cosecha por huerto.', build: 'Construir: elige edificio, mueve la sombra y confirma.', repair: 'Reparar: toca un edificio propio dañado o en obra. 1 Carga por 10 vida.', hide: 'Esconderse: vuelve al Granero Mayor.', ability: 'Zancada: hasta 3 celdas. Recarga 12 s.', add: '+: mantén para añadir o quitar tropas al tocar.', cancel: 'X: cancela la orden armada; sin orden, limpia la selección.' };
const actionButtons = Array.from({ length: 8 }, (_, i) => {
  const button = document.createElement('button'); button.id = `action-${i}`; $('#actions').append(button);
  bindButton(button, { tap: () => runAction(button.dataset.action), double: () => { const action = button.dataset.action; if (action === 'attack') { mode = 'patrol'; hud(); } else if (action?.startsWith('train:')) train(action.slice(6), 4); }, hold: () => tell(button.title) });
  return button;
});
// + is a modifier while held; a tap also latches it for one-handed play.
let plusHeld = false, plusPrevious = false;
for (const button of actionButtons) {
  button.addEventListener('pointerdown', () => { if (button.dataset.action === 'add') { plusPrevious = additive; additive = true; plusHeld = true; } });
  button.addEventListener('pointerup', () => { if (plusHeld && button.dataset.action === 'add') { additive = plusPrevious; plusHeld = false; hud(); } });
  button.addEventListener('pointercancel', () => { additive = plusHeld = false; });
}
function train(name, count = 1) {
  const building = chosen().find(e => e.type === 'building'); let made = 0;
  for (let i = 0; i < count; i++) if (enqueue(game, 0, name, building?.id)) made++;
  tell(made ? `${made} en cola: ${name}.` : 'Faltan recursos, población o un edificio de producción.'); hud();
}
function runAction(action) {
  if (!action || game.result) return;
  if (action.startsWith('train:')) return train(action.slice(6));
  if (action === 'cancel') { if (!mode && !buildName) selected.clear(); cancel(); return; }
  if (action === 'add') additive = !additive;
  else if (action === 'sheet' || action === 'build') openSheet(action === 'build');
  else if (action === 'cancelQueue') cancelQueue(game, 0, game.players[0].queue.length - 1);
  else if (['hold', 'stop', 'hide'].includes(action)) dispatch({ action });
  else mode = action === 'rally' && !chosen().some(e => e.type === 'building') ? 'move' : action;
  hud();
}
const portraitButtons = Array.from({ length: 9 }, () => {
  const b = document.createElement('button'), label = document.createElement('span'), life = document.createElement('meter'); life.min = 0; life.max = 1;
  b.append(label, life); $('#portraits').append(b); b.hidden = true;
  bindButton(b, { delaySingle: true, tap: () => { const ids = JSON.parse(b.dataset.ids || '[]'); select(ids); }, double: () => { for (const id of JSON.parse(b.dataset.ids || '[]')) selected.delete(id); hud(); }, hold: () => { const e = game.entities.find(e => e.id === JSON.parse(b.dataset.ids || '[]')[0]); if (e) showInfo({ entity: e }); } });
  return b;
});
const queueButtons = Array.from({ length: 5 }, (_, i) => {
  const b = document.createElement('button'); b.hidden = true; b.onclick = () => { cancelQueue(game, 0, i); hud(); }; $('#queue').append(b); return b;
});
const sheetButtons = [];
for (const item of catalog.filter(s => s.clan === 'Valdren' && (s.tipo === 'edificio' || ['Hortelano', 'Zanquero', 'Hondero de Surcos', 'Carretero'].includes(s.nombre)))) {
  const b = document.createElement('button'), title = document.createElement('span'), cost = document.createElement('small');
  title.textContent = item.nombre; cost.textContent = `${item.costo_carga} Carga · ${item.costo_cuarzo} Cuarzo · ${item.tiempo_s}s${item.tipo !== 'edificio' ? ` · ${['defensa', 'distancia'].includes(item.rol) ? 2 : 1} población` : ''}`;
  b.append(title, cost); b.title = item.nombre === 'Zanquero' ? 'Vence a trabajadores y distancia; evita tanques.' : item.nombre === 'Hondero de Surcos' ? 'Distancia; vulnerable al choque.' : item.nombre === 'Carretero' ? 'Defensa; protege del hostigo.' : item.rol;
  bindButton(b, { tap: () => item.tipo === 'edificio' ? beginBuild(item.nombre) : train(item.nombre), double: item.tipo !== 'edificio' ? () => train(item.nombre, 4) : undefined, hold: () => tell(`${item.nombre}: ${cost.textContent}. ${b.title}`) });
  $('#sheet-items').append(b); sheetButtons.push([b, item]);
}
function openSheet(buildOnly = false) {
  $('#sheet').hidden = false; $('#sheet-help').textContent = buildOnly ? 'Elige edificio. Arrastra la sombra y confirma.' : 'Toca para encolar; doble toque encola cinco. Mantén para ver detalles.';
  for (const [b, item] of sheetButtons) b.hidden = buildOnly && item.tipo !== 'edificio';
}
$('#open-sheet').onclick = () => openSheet(); $('#close-sheet').onclick = () => { $('#sheet').hidden = true; };
let swipeStart = null;
$('#open-sheet').addEventListener('pointerdown', e => { swipeStart = e.clientY; });
$('#open-sheet').addEventListener('pointermove', e => { if (swipeStart != null && swipeStart - e.clientY >= 48) { openSheet(); swipeStart = null; } });
$('#open-sheet').addEventListener('pointerup', () => { swipeStart = null; });
function text(node, value) { const s = String(value); if (node.textContent !== s) node.textContent = s; }
function hud(changed=true) {
  if(changed) view.overlayDirty=true;
  for (const id of selected) if (!game.entities.some(e => e.id === id && e.hp > 0)) selected.delete(id);
  const p = game.players[0], units = chosen(), building = units.find(e => e.type === 'building'), workers = units.some(e => e.stats.rol === 'trabajador');
  view.setRange(mode === 'ability' ? units.find(e => e.name === 'Zanquero' && !e.abilityCooldown) : null, 3);
  text($('#carga'), Math.floor(p.resources.Carga)); text($('#cuarzo'), Math.floor(p.resources.Cuarzo)); text($('#population'), `${p.used}/${p.population}`);
  text($('#selection'), units.length ? `${units.length} · ${[...new Set(units.map(e => e.name))].join(', ')}` : gestures.invert ? 'Mantén y arrastra para seleccionar' : 'Un dedo selecciona y dos mueven el mapa');
  document.querySelector('.dock').classList.toggle('empty',!units.length);
  const types = [...new Set(units.map(e => e.name))];
  if(units.length || !portraitButtons[0].hidden) portraitButtons.forEach((b, i) => {
    const name = types[i]; b.hidden = !name || i === 8 && types.length <= 8;
    if (b.hidden) return;
    const members = i === 8 ? units.filter(e => types.indexOf(e.name) >= 8) : units.filter(e => e.name === name);
    b.dataset.portrait = name; b.dataset.ids = JSON.stringify(members.map(e => e.id)); b.title = name; b.setAttribute('aria-label', `${name}: ${members.length}`);
    text(b.firstElementChild, i === 8 ? `+${members.length}` : `×${members.length}`);
    b.lastElementChild.value = members.reduce((n, e) => n + e.hp / e.maxHp, 0) / members.length;
  });
  let actions = building ? [['Hortelano', 'train:Hortelano'], ['Zanquero', 'train:Zanquero'], ['Hondero', 'train:Hondero de Surcos'], ['Carretero', 'train:Carretero'], ['Reunión', 'rally'], ['Hoja', 'sheet'], ['Cancelar cola', 'cancelQueue'], ['X', 'cancel']]
    : workers ? [['Recolectar', 'gather'], ['Construir', 'build'], ['Reparar', 'repair'], ['Esconderse', 'hide'], ['Parar', 'stop'], ['Mover', 'move'], ['+', 'add'], ['X', 'cancel']]
    : [['Atacar', 'attack'], ['Mantener', 'hold'], ['Reunir', 'rally'], ['Parar', 'stop'], ['Zancada', 'ability'], ['Hoja', 'sheet'], ['+', 'add'], ['X', 'cancel']];
  if(units.length) actions.forEach(([label, action], i) => {
    const b = actionButtons[i];
    if (action === 'ability') {
      const scouts = units.filter(e => e.name === 'Zanquero');
      const remaining = Math.min(360, ...scouts.map(e => e.abilityCooldown));
      if (scouts.length && remaining) label = 'Zancada ' + Math.ceil(remaining / 30) + 's';
      b.style.setProperty('--cool', remaining + 'deg');
    }
    text(b, label); b.dataset.action = action; b.title = descriptions[action] ?? label;
    b.disabled = !!game.result || !units.length && !['sheet', 'cancel', 'add'].includes(action) || action === 'ability' && !units.some(e => e.name === 'Zanquero' && !e.abilityCooldown) || action === 'cancelQueue' && !p.queue.length || action.startsWith('train:') && !['centro', 'produccion'].includes(building?.stats.rol);
    b.classList.toggle('mode', mode === action); b.classList.toggle('cancel-armed', action === 'cancel' && !!(mode || buildName)); b.setAttribute('aria-pressed', String(action === 'add' ? additive : mode === action));
  });
  for (const [n, ids] of groups) {
    const b = $(`[data-group="${n}"]`);
    const count=[...ids].filter(id => game.entities.some(e => e.id === id && e.hp > 0)).length;
    b.hidden=!count;
    text(b.lastElementChild,count);
  }
  $('#save-group').hidden=!units.length || !document.querySelector('[data-group][hidden]');
  text($('#idle'), `Libres ${free().length}`);
  $('#queue').hidden = !p.queue.length;
  queueButtons.forEach((b, i) => { const q = p.queue[i]; b.hidden = !q; if (q) { text(b, `${q.name} ${Math.ceil(q.time / 30)}s ×`); b.title = 'Cancelar y recuperar costo'; } });
  text($('#mission-title'), mission?.title ?? 'Pruebas de Rutas'); $('#mission-meter').hidden = !mission;
  if (game.opening) {
    const s = game.opening, seconds = Math.max(0, Math.ceil((s.deadline - s.elapsed - s.penalty) / 30));
    text($('#timer'), `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`); text($('#mission-progress'), `${Math.min(OPENING.goal, s.deposited.Carga)}/${OPENING.goal} Carga`); $('#mission-meter').max = OPENING.goal; $('#mission-meter').value = s.deposited.Carga;
    text($('#stars-live'), `★★ ${s.thefts ? 'robo' : 'sin robo'} · ★★★ ${s.thefts || s.elapsed >= OPENING.speedTicks ? 'perdida' : '3:30'}`);
    $('#recruit').disabled = !!s.choice || p.resources.Carga < 20 || !!game.result;
  } else $('#stars-live').hidden = true;
  if (performance.now() > noticeUntil) text($('#notice'), mode ? `Orden: ${descriptions[mode]?.split(':')[0] ?? mode}. X cancela.` : paused ? 'Pausa táctica · puedes ordenar' : '');
  if (buildName) refreshGhost();
  if (game.result && !resultShown) showResult();
}
function persistResult() {
  const ok = saveMission(storage, mission.id, game.result.stars); text($('#save-status'), ok ? 'Mejor resultado guardado. Una estrella permite avanzar cuando esté lista la misión 2.' : 'No se pudo guardar en este dispositivo.'); $('#retry-save').hidden = ok;
}
function showResult() {
  resultShown = true; text($('#result-title'), game.result.winner === 0 ? '¡Misión cumplida!' : 'Inténtalo de nuevo'); text($('#result-rating'), game.result.stars == null ? game.result.reason : `${game.result.stars}/3 estrellas`);
  $('#result-rating').dataset.stars = game.result.stars == null ? '' : '★'.repeat(game.result.stars)+'☆'.repeat(3-game.result.stars);
  text($('#result-hint'), game.result.hint ?? game.result.reason); if (mission && game.result.winner === 0) persistResult(); $('#mission-result').showModal();
}
$('#retry-save').onclick = persistResult; $('#replay').onclick = () => location.reload();
$('#mission-result').addEventListener('cancel', e => e.preventDefault());
function events() {
  for (const event of game.events) {
    if (event.id <= lastEvent) continue; lastEvent = event.id;
    if (event.type==='raid-warning' && game.tick-event.tick>=600) continue;
    if (['raid-warning', 'theft', 'escaped', 'dust'].includes(event.type)) tell(event.message);
    if (event.type === 'attacked' && game.entities.some(e => e.id === event.unitId && e.owner === 0) || ['raid-warning', 'theft'].includes(event.type)) {
      lastAlert = { ...event, until: performance.now() + 8000 }; view.alert = lastAlert; view.mapDirty = true;
      if (event.type === 'attacked' && game.entities.some(e => e.id === event.unitId && e.type === 'building')) navigator.vibrate?.(30);
    }
  }
  $('#alert').hidden = !lastAlert || performance.now() > lastAlert.until;
  if ($('#alert').hidden && view.alert) { view.alert = null; view.mapDirty = true; }
  if (!$('#alert').hidden) {
    const [x, y] = view.project(lastAlert.x + .5, lastAlert.z + .5);
    $('#alert').style.left = `${Math.max(125, Math.min(innerWidth - 56, x - 24))}px`; $('#alert').style.top = `${Math.max(205, Math.min(innerHeight - 310, y - 24))}px`;
  }
}
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const key = e.key.toLowerCase();
  if (/^[1-4]$/.test(key)) { e.preventDefault(); e.ctrlKey || e.shiftKey ? groupAssign(Number(key)) : groupSelect(Number(key)); return; }
  if (['a', 'm', 'p'].includes(key)) { mode = { a: 'attack', m: 'move', p: 'patrol' }[key]; hud(); }
  if (key === 's' || key === 'h') dispatch({ action: key === 's' ? 'stop' : 'hold' });
  if (key === 'q' || key === 'escape') cancel();
  if (key === 'f1') { e.preventDefault(); select(free().map(e => e.id)); }
  if (key === 'f2') { e.preventDefault(); army(); }
  if (key === ' ') { e.preventDefault(); jumpAlert(); }
  if (key === 'tab') {
    e.preventDefault();
    if (!subgroups.length) { const units = chosen(); subgroups = [...new Set(units.map(e => e.name))].map(name => units.filter(e => e.name === name).map(e => e.id)); }
    if (subgroups.length) { subgroupIndex = (subgroupIndex + (e.shiftKey ? subgroups.length - 1 : 1)) % subgroups.length; select(subgroups[subgroupIndex], false, true); }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); gestures.cancel(); } });
window.addEventListener('blur', () => { gestures.cancel(); additive = plusHeld = false; });
$('#fps').hidden = !benchmark && !params.has('fps');
let fpsAt = performance.now();
function frame(now) {
  const dt = now - previous; previous = now; gestures.tick(now);
  bank += Math.min(.2, dt / 1000) * speed; let updates = 0;
  if (!paused) while (bank >= 1 / 30 && updates < 4) { step(game); bank -= 1 / 30; updates++; }
  else bank = 0;
  if (updates === 4) bank = 0;
  if (boxEnd) {
    const dx = boxEnd.x < 24 ? 2 : boxEnd.x > innerWidth - 24 ? -2 : 0, dy = boxEnd.y < 24 ? 2 : boxEnd.y > innerHeight - 24 ? -2 : 0;
    if (dx || dy) { view.pan(dx, dy); box({ start: gestures.start, end: boxEnd }); }
  }
  view.draw(selected); events();
  if (now - lastHud >= 100) { hud(false); lastHud = now; }
  if (dt > 0) {
    stats.frames.push(dt); if (stats.frames.length > 3600) stats.frames.shift();
    if (now - fpsAt >= 1000) {
      const sorted = [...stats.frames].sort((a, b) => a - b);
      stats.medianFPS = 1000 / sorted[Math.floor(sorted.length * .5)];
      stats.p1FPS = 1000 / sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * .99))];
      text($('#fps'), `${game.entities.filter(e => e.type === 'unit').length} tropas · mediana ${stats.medianFPS.toFixed(1)} · p1 ${stats.p1FPS.toFixed(1)} FPS`);
      stats.drawCalls = view.renderer.info.render.calls;
      stats.triangles = view.renderer.info.render.triangles;
      if (benchmark || params.has('fps')) console.info('[Clanes]', $('#fps').textContent, stats.drawCalls, 'draw calls');
      fpsAt = now;
    }
  }
  requestAnimationFrame(frame);
}
hud();
if (mission) tell('Ovi «Reparte la cosecha entre huertos. ¡Que los Zanqueros vayan delante!»', 4000);
requestAnimationFrame(frame);
