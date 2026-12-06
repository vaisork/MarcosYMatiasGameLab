import { readLanguage, saveLanguage, unitName, portrait as unitPortrait, handlePortraits } from './locale.mjs';
import { localizeCoach, english } from './coach-en.mjs';
import { STARTER_IDS, PHASES } from './game.mjs';
import { card } from './card.mjs';
import { DEPLOYMENTS, mapSvg, pendingMarkers } from './deployments.mjs';
import { trainer, transition, MOMENTS, ACTIONS, actionSteps, attackNumbers, speed, supply, deploymentSupply, earlyWinner, batchWeapons, roll, surgeValue, validTrainer } from './trainer.mjs';
const app = document.querySelector('#app');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ref = text => `<details class="reference"><summary>¿De dónde sale esto?</summary><p>${esc(text)}</p></details>`;
const diagramCaptions = {
  coherencia: ['Guía y cadena dentro de 3 pulgadas', 'Leader and chain within 3 inches'],
  trabados: ['Grupos trabados: a 1 pulgada o menos', 'Engaged groups: within 1 inch'],
  vista: ['La roca bloquea la vista; el obstáculo bajo no', 'The rock blocks line of sight; the low obstacle does not'],
  carga: ['Distancia de carga y llegada junto al enemigo', 'Charge distance and engagement range'],
  filas: ['Fila que pelea y fila de apoyo', 'Fighting row and support row'],
  bajas: ['Retira primero las que no están peleando', 'Remove models that are not fighting first'],
  marcador: ['Radio del marcador: 3 pulgadas', 'Objective range: 3 inches'],
  dados: ['Aparta los dados que pegan', 'Set aside successful dice'],
};
const diagram = (name, alt) => `<figure class="diagram-figure"><img class="diagram" src="img/diagramas/${name}.webp" onerror="this.onerror=null;this.src='img/diagramas/${name}.svg'" alt="${esc(alt || diagramCaptions[name][language === 'en' ? 1 : 0])}"><figcaption>${diagramCaptions[name][language === 'en' ? 1 : 0]}</figcaption></figure>`;
const button = (text, data, primary = false) => `<button type="button" ${data} class="${primary ? 'primary' : ''}">${text}</button>`;
const input = (name, label, value, min, max) => `<label>${label}<input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${value ?? ''}" required></label>`;
const check = (name, label) => `<label class="check"><input type="checkbox" name="${name}" required> <span>${label}</span></label>`;
const source = 'Inicio rápido, pp. 4–8; Data Disc 67b4011ab183';
const KEY = 'starcraft-tmg-entrenador-v1';
let units, es, glossary, glossaryEs, tips, missions = [], missionsEs = { misiones: {} }, language = 'es', storage, state = null, history = [], warning = '';
const moment = i => language === 'en' ? ['Movement','Assault','Combat','Scoring & Cleanup'][i] : MOMENTS[i];
const cardOptions = () => ({language, glossary, glossaryEs, tips});
const unit = id => units.find(u => u.id === id);
const group = () => state.groups.find(g => g.key === state.selected);
const mine = () => unit(group()?.id);
const name = u => (language === 'en' ? {marine:'Marines',marauder:'Marauders',medic:'Medics',zergling:'Zerglings',roach:'Roaches',queen:'Queens'} : {marine:'Soldados',marauder:'Merodeadores',medic:'Médicas',zergling:'Zerglings',roach:'Cucarachas',queen:'Reinas'})[u.id] ?? unitName(u, es, language);
const portrait = u => unitPortrait(u, es, language);
const choiceStats = (u, count) => {
  const labels = language === 'en' ? ['SPD', 'ARM', 'HP', 'SUP'] : ['VEL', 'ARM', 'VIDA', 'SUM'];
  const values = [u.stats.speed ? speed(u, count) : '—', u.stats.armour ?? '—', u.stats.hitPoints ?? '—', supply(u, count) ?? '—'];
  return `<span class="field-tokens">${values.map((value, i) => `<span class="field-token" aria-label="${labels[i]} ${esc(value)}"><b>${esc(value)}</b><small>${labels[i]}</small></span>`).join('')}</span>`;
};
function commit(fn) {
  const previous = structuredClone(state);
  try { fn(); history.push(previous); if (history.length > 100) history.shift(); persist(); render(); }
  catch (error) { state = previous; const el = document.querySelector('#error'); el.textContent = language === 'en' ? english(error.message) : error.message; el.focus(); }
}
function dispatch(event) { state = transition(state, event, units, missions); }
function persist() {
  try { if (!storage) throw Error('Storage unavailable'); storage.setItem(KEY, JSON.stringify({ state })); }
  catch { warning = 'No se pudo guardar. Mantén esta ventana abierta para conservar los pasos.'; }
}
function top() {
  if (!state) return '';
  return `<div class="round"><strong>Ronda ${state.game.round} de ${state.game.rounds}${state.mission ? ` · ${esc(missionsEs.misiones[state.mission.id]?.nombre ?? state.mission.id)}` : ''}</strong><span data-player-name>${esc(state.game.players[state.game.active].name)}</span></div>
    <ol class="moments" aria-label="Los cuatro momentos">${MOMENTS.map((m, i) => `<li ${i === state.game.phase ? 'aria-current="step"' : ''}><b>${i + 1}</b><span>${moment(i)}</span></li>`).join('')}</ol>`;
}
function setup() {
  return `<h2>Vamos a jugar.</h2><p>Yo te digo qué sigue. Tú mueves las figuras.</p>
  <form id="setup-form"><fieldset class="missions"><legend>Escoge la tarjeta de misión</legend>${missions.map((m, i) => missionCard(m, i === 0)).join('')}</fieldset>
  <label>¿Quién lleva Terran, los azules?<input name="terran" value="Javier" maxlength="40" required></label>
  <label>¿Quién lleva Zerg, los morados?<input name="zerg" value="Marcos" maxlength="40" required></label>
  <p>Cada quien tira 2 dados y los suma. Si empatan, repiten. Quien saque más decide quién recibe la ficha de primer jugador.</p><label>¿Quién recibe la ficha para la ronda 1?<select name="first" required><option value="">Elijan en la mesa</option><option value="0">Quien lleva Terran</option><option value="1">Quien lleva Zerg</option></select></label>
  <fieldset class="size"><legend>¿Qué tamaño de partida?</legend>
    <label><input type="radio" name="size" value="skirmish" checked> Escaramuza · mesa chica, más corta</label>
    <label><input type="radio" name="size" value="standard"> Estándar · mesa grande</label></fieldset>
  <label>¿Qué carta de despliegue sacaron?<select name="deployment" id="deployment" required>${Object.entries(DEPLOYMENTS).map(([id, d]) => `<option value="${id}" data-scale="${d.scale}" data-en="${esc(d.name)}">${esc(d.nombre)} · ${esc(d.name)}</option>`).join('')}</select></label>
  <div id="deployment-preview"></div>
  <fieldset class="size"><legend>¿Quién tira los dados?</legend>
    <label><input type="radio" name="dice" value="mesa" checked> Nosotros, con dados de verdad · tú escribes lo que salió</label>
    <label><input type="radio" name="dice" value="app"> La app · aparece el botón «Tirar por mí»</label></fieldset>
  <button class="primary">Empezar</button></form>${ref('Data Disc missions.json 67b4011ab183; Parte 8.2.2 y 3.2 (tirada inicial); Parte 8.9 (puntos según la carta de misión)')}`;
}
function mesa() {
  const d = DEPLOYMENTS[state.deployment], pend = pendingMarkers(state.deployment), m = state.mission;
  const mt = missionsEs.misiones[m.id] ?? {};
  return `<h2>Arma la mesa.</h2><p class="hint">${esc(d.nombre)} · mesa de ${d.w}″×${d.h}″</p>${mapSvg(state.deployment)}
  <p class="map-legend"><span class="sw rojo"></span>Jugador rojo <span class="sw azul"></span>Jugador azul <span class="sw neutro"></span>Marcador 5 neutral</p>
  <p>${esc(d.texto)}</p>
  <ol class="table-steps">
    <li>Tiren dados (2 cada quien). Quien gane escoge ser <b>rojo</b> o <b>azul</b>: esa es su orilla de entrada y sus marcadores (1 y 3 rojos, 2 y 4 azules, 5 neutral).</li>
    <li>Pongan la mesa de ${d.w}″×${d.h}″. Cada cuadro del dibujo mide 6″.</li>
    <li>Las zonas de color son la orilla por donde entra cada quien. Nadie puede entrar a 6″ o menos de la orilla del rival.</li>
    <li>Pongan el terreno: uno de los mapas del final del reglamento (tira ${d.scale === 'standard' ? '1 dado' : 'D3'}) o alternen pieza por pieza empezando el rojo.</li>
    <li>Al final pongan los marcadores${pend.length ? `. <b>${pend.join(', ')}</b>: mídelos con las medidas impresas en tu carta de despliegue` : ' donde marca el dibujo'}. Si cae sobre terreno que no se puede pisar, mueve el terreno, no el marcador.</li>
    <li>Misión «${esc(mt.nombre ?? m.id)}»: ${esc(mt.mesa ?? '')}</li>
  </ol>
  ${d.aprox || [...d.rojo, ...d.azul].some(r => r[4] === 'aprox') ? '<p class="small">Las líneas punteadas son aproximadas: confirma esa medida en tu carta.</p>' : ''}
  ${button('Ya está la mesa · Empezar ronda 1', 'data-table-ready', true)}${ref('Parte 5.6, 7.3.2, 9.2 (pasos 1 y 4) y 9.3; Data Disc deployments.json 67b4011ab183')}`;
}
function missionCard(m, checked) {
  const t = missionsEs.misiones[m.id] ?? {}, k = m.skirmish, d = m.standard;
  const n = (a, b) => a === b ? a : `${a} / ${b}`;
  return `<label class="mission-card"><input type="radio" name="mission" value="${esc(m.id)}" ${checked ? 'checked' : ''} required>
    <span class="mission-name" data-en="${esc(m.name)}">${esc(t.nombre ?? m.name)}</span>
    <span class="mission-idea">${esc(t.idea ?? '')}</span>
    <span class="mission-stats"><b>${n(k.gameLength, d.gameLength)}</b> rondas · suministro inicial <b>${n(k.supply, d.supply)}</b> · +<b>${n(k.supplyPerRound, d.supplyPerRound)}</b> por ronda${k.earlyWinLead ? ` · ganas antes con <b>${n(k.earlyWinLead, d.earlyWinLead)}</b> puntos de ventaja` : ''}</span>
    <details><summary>Cómo se juega esta misión</summary><p><strong>En la mesa:</strong> ${esc(t.mesa ?? m.standard.parameters)}</p><p><strong>Puntos:</strong> ${esc(missionsEs.comun ?? '')} ${esc(t.puntos ?? m.standard.scoring)}</p><p class="small">Números: escaramuza / estándar.</p></details></label>`;
}
function groups() {
  const owner = state.game.active, own = units.filter(u => u.race === state.game.players[owner].faction && (!u.summoned || u.id === 'roachling') && (!u.unique || !state.groups.some(g => g.owner === owner && g.id === u.id)));
  return `<h2>¿Qué grupo vas a usar?</h2><p>Escoge uno que tengas en la mesa${state.game.phase === 0 ? ' o en reserva' : ''}, sin fichita de este momento.</p>
    <div class="choices">${state.groups.filter(g => g.owner === owner).map(g => `<button data-group="${g.key}" ${g.count === 0 || g.used || (state.game.phase > 0 && !g.onTable) ? 'disabled' : ''} class="unit-choice ${unit(g.id).race}">${portrait(unit(g.id))}<span class="unit-choice-copy"><b>${esc(name(unit(g.id)))} · grupo ${g.key + 1}</b><small>${g.count} figuras · ${g.count === 0 ? 'destruido' : g.onTable ? 'en la mesa' : 'en reserva'}${g.used ? ' · Ya tiene fichita' : ''}</small>${choiceStats(unit(g.id), g.count)}</span></button>`).join('')}</div>
    <h3 class="choice-divider">Elegir otro grupo</h3><div class="choices">${own.map(u => { const count = u.compositions[0]?.models ?? 1; return `<button data-new-group="${u.id}" class="unit-choice ${u.race}">${portrait(u)}<span class="unit-choice-copy"><b>${esc(name(u))}</b><small>${u.summoned ? 'Ya fue invocado: registrar en mesa' : state.groups.some(g => g.id === u.id) ? 'Otro grupo de este tipo' : 'Elegir este grupo'}</small>${choiceStats(u, count)}</span></button>`; }).join('')}</div>${casualtyForms()}${ref('Guion §7; Part 8.2, 8.4, 8.6, 8.8. Elige únicamente grupos reales de tu ejército.')}`;
}
function casualtyForms(targetId) {
  const groups = state.groups.filter(g => g.onTable && (!targetId || (g.id === targetId && g.owner !== state.game.active)));
  if (!groups.length) return '';
  return `<details><summary>Actualizar bajas de los grupos en mesa</summary><p>Anota las figuras vivas. Con 0, el grupo queda destruido y libera su suministro. Los puntos se anotan al contar puntos.</p>${groups.map(g => `<form data-casualties="${g.key}">${input('survivors', `${esc(state.game.players[g.owner].name)} · ${esc(name(unit(g.id)))} · grupo ${g.key + 1}`, g.count, 0, g.count)}<button>Guardar figuras vivas</button></form>`).join('')}${ref('Parte 8.3.1–8.3.2; inicio rápido §5 (6.2)')}</details>`;
}
// Part 8.3: ninguna unidad empieza en la mesa; todas en reserva y entran en la fase de mover si alcanza el suministro.
function available() {
  const onTable = !!group().onTable, phase = state.game.phase;
  if (!onTable) return phase === 0 ? ['Entrar al campo'] : [];
  return ACTIONS[phase].filter(a => a !== 'Entrar al campo');
}
function reserveHint() {
  if (group().onTable) return '';
  return state.game.phase === 0
    ? '<p class="hint">Este grupo está en reserva: todos empiezan fuera de la mesa. Puedes meterlo ahora si te alcanza el suministro, o no meterlo todavía: toca Atrás y escoge otro grupo, o Paso.</p>'
    : '<p class="hint">Este grupo sigue en reserva: no puede actuar en este momento. Toca Atrás y escoge un grupo que esté en la mesa.</p>';
}
function actions() {
  const u = mine(), combat = state.game.phase === 2;
  const pictures = { Mover:'coherencia', 'Entrar al campo':'coherencia', 'Salir del combate':'trabados', Quedarse:'trabados', Disparar:'vista', Cargar:'carga', Correr:'coherencia', Pelear:'filas' };
  const phaseName = ['Movement', 'Assault', 'Combat'][state.game.phase];
  const actives = (u.abilities || []).filter(a => [phaseName, 'Any'].includes(a.phase) && a.kind?.startsWith('Active'));
  const hints = [];
  if (actives.length && group().onTable) hints.push('Antes o justo después de su acción, este grupo puede usar sus habilidades activas de este momento (mira «Ver carta»). Puede usar cada una una vez por ronda. Si cuestan CP o BM, voltea una carta táctica o de facción para pagarlas; lo que sobre se pierde.');
  const mid = state.mission?.id;
  if (state.game.phase === 1 && mid === 'gather') hints.push('Misión Recolectar: si este grupo no está trabado y está a 3 pulgadas o menos de un marcador que controlas (neutral o del rival), puede «recolectar» en vez de su acción: +1 punto.');
  if (state.game.phase === 1 && mid === 'fireinsky') hints.push('Misión Fuego en el cielo: si no está trabado y está a 3 pulgadas o menos de un marcador que controlas, puede sabotear en vez de su acción: sube o baja su nivel 1 (de 1 a 3).');
  if (state.game.phase === 1 && group().left === state.game.round) hints.push('Solo elige Disparar o Cargar si, al separarse, el suministro de este grupo superaba la suma del de los enemigos con los que estaba trabado (Parte 8.5.4).');
  return `<h2>¿Qué hacen tus ${esc(name(u))}?</h2>${hints.map(h => `<p class="hint">${esc(h)}</p>`).join('')}${combat ? '<p>Solo pelean los grupos trabados: a 1 pulgada o menos de un enemigo terrestre, sin muro de tamaño 2 o más en medio y con una elevación que permita trabarse. Terreno alto y suelo no se traban; en un piso intermedio, ambas figuras deben tocar el mismo punto de acceso. Pelear es obligatorio.</p>' : ''}
    ${reserveHint()}
    ${group().onTable ? '<p>Mover, correr o cargar: solo si no estás trabado. Salir del combate: solo si estás trabado a 1 pulgada o menos, sin muro de tamaño 2 o más y con elevación que lo permita.</p>' : ''}
    <div class="choices">${available().map(a => `<button data-action="${a}" ${a === 'Disparar' && !u.weapons.some(w => w.phase === 'Assault') ? 'disabled' : ''} class="action-choice">${diagram(pictures[a], '')}<span>${a}</span></button>`).join('')}</div>${ref(`Guion §§2–4; Part ${['8.4–8.5','8.6–8.7','8.8'][state.game.phase]}`)}`;
}
function target() {
  const enemy = state.game.players[1 - state.game.active];
  return `<h2>¿Contra qué grupo de ${esc(enemy.name)}?</h2><div class="choices">${units.filter(u => u.race === enemy.faction && u.stats.hitPoints > 0 && (state.game.phase !== 2 || !u.combatTags.includes('Flying'))).map(u => `<button data-target="${u.id}" class="unit-choice ${u.race}">${portrait(u)}<span>${esc(name(u))}</span></button>`).join('')}</div>${ref('Guion §§3–4; Part 8.7–8.8; Data Disc: tipos de figura')}`;
}
function weapon() {
  return `<h2>¿Con qué van a atacar?</h2><div class="choices">${mine().weapons.filter(w => w.phase === PHASES[state.game.phase]).map((w, i) => `<button data-weapon="${i}" ${(w.target !== 'All' && !unit(state.target).combatTags.includes(w.target)) || (state.action === 'Disparar' && !batchWeapons(state,units).some(x=>x.index===i)) ? 'disabled' : ''}>${esc(language === 'en' ? w.name : es.terms[w.name] ?? w.name)}<small>${w.rateOfAttack} ataques por figura · pega con ${w.hit.replace('+',' o más')}${w.target === 'Flying' ? ' · Solo contra figuras que vuelan' : ''}</small></button>`).join('')}</div><p>Revisa la carta si tienes una mejora o una habilidad activa.</p>${ref(`Data Disc: ${mine().id}; Guion §§3–4`)}`;
}
function stepContent() {
  const u = mine(), g = group(), a = state.answers, key = actionSteps(state.action)[state.step];
  const w = u.weapons.filter(w => w.phase === PHASES[state.game.phase])[state.weapon];
  const target = state.target ? unit(state.target) : null;
  const maxFighters = state.action === 'Disparar' ? batchWeapons(state,units).find(x=>x.index===state.weapon)?.max ?? g.count : g.count;
  const n = target ? attackNumbers(u, target, w, a.fighters ?? maxFighters, a) : null;
  let title, text = '', pic = '', fields = '', citation = 'Parte 8.5', extra = '', blocked = false;
  const rollBtn = (field, dice, threshold) => state.dice === 'app' ? `${button('Tirar por mí', `data-roll="${field}" data-dice="${dice}" data-threshold="${threshold}"`)}<output id="roll-result" aria-live="polite"></output>` : '';
  const dieField = (label, max, field, threshold) => input(field, label, a[field], 0, max) + rollBtn(field, max, threshold);
  switch (key) {
    case 'leader': title = 'Escoge una figura que guíe.'; text = 'Escoge una figura del grupo: es la que guía.'; pic = 'coherencia'; break;
    case 'move': title = `Muévela hasta ${speed(u, g.count)} pulgadas.`; text = 'Mide por donde caminaría de verdad. Tiene que cambiar de lugar: si no la mueves nada, cuenta como «Quedarse».'; pic = 'coherencia'; citation += '; Part 5, Split Values; FAQ p. 3 (mover 0″); Data Disc: ' + u.id; break;
    case 'path': title = 'Deja espacio al enemigo.'; text = `La guía no puede atravesar enemigos terrestres, figuras terrestres de otros grupos tuyos ni terreno de tamaño 2 o más, salvo hierba. Puede pasar por terreno de tamaño 0 o 1, pero no terminar encima. Para cruzar huecos necesita al menos 1 pulgada si mide tamaño 1 o 2, o 3 pulgadas si mide tamaño 3 o más, como la Reina. No puede acabar a 1 pulgada o menos de un enemigo terrestre, encimada ni fuera de la mesa. Para subir o bajar usa una rampa o escalera. Si su recorrido cruza hierba o alguna figura termina encima, quita esa hierba del juego. Puedes atravesar figuras enterradas, pero no terminar a distancia de trabazón de ellas.`; text += ' Puedes atravesar bases de voladoras y terminar tocándolas: nunca traban.'; if(u.combatTags.includes('Flying')) text = 'Como vuelan, mueve la guía de punto a punto ignorando terreno y figuras. Debe acabar al menos a 1 pulgada de voladoras enemigas. Volar sobre hierba no la quita; terminar encima sí. Pueden tocar bases terrestres sin trabarse.'; citation = 'Parte 8.5.3, 4.4, 4.6 y 11'; pic = 'trabados'; break;
    case 'chain': { const range = u.abilities?.some(a => a.name === 'Squadron') ? 4 : 3; title = 'Acomoda al resto pegadito.'; text = `Levanta al resto: no miden recorrido. Colócalas con toda su base dentro de ${range} pulgadas de la guía y en cadenita. ${u.combatTags.includes('Flying') ? 'Las cadenas voladoras ignoran terreno y figuras de otros grupos.' : 'La cadena no puede cruzar figuras de otros grupos ni terreno o huecos que la guía no pueda atravesar.'} Ninguna puede quedar encimada ni fuera de la mesa. Las figuras que no quepan dentro de ${range} pulgadas pero mantengan la cadena van lo más cerca posible y dejan al grupo fuera de coherencia; si una no tiene ningún lugar legal con cadena, se pierde. ${u.combatTags.includes('Flying') ? 'Puede terminar tocando enemigos terrestres, pero debe acabar a 1 pulgada o más de enemigos voladores.' : 'Ninguna puede quedar a 1 pulgada o menos de un enemigo terrestre.'} Al entrar desde reserva deben caber todas: si no, no se despliega ahí.`; citation = 'Parte 8.5.3, 8.3.3 y 4.4; inicio rápido §8'; pic = 'coherencia'; break; }
    case 'supply': {
      // Supply Pool de la misión (Part 6.2, 8.3.2): empieza en «supply», sube «supplyPerRound» cada ronda; en la última ronda no hay límite.
      const cost = supply(u, g.count), m = state.mission && missions.find(x => x.id === state.mission.id)?.[state.mission.size];
      const {pool, onTable, unlimited:last, available} = deploymentSupply(state, units, missions);
      title = '¿Te alcanza para entrar?';
      text = m ? (last ? `Es la última ronda: la misión deja entrar a todos sin límite. Tus ${g.count} ${name(u)} cuestan ${cost}.`
        : `En esta ronda la misión te deja tener hasta ${pool} de suministro en la mesa (empieza en ${m.supply} y sube ${m.supplyPerRound} cada ronda). Ya tienes ${onTable} en la mesa. Tus ${g.count} ${name(u)} cuestan ${cost}.`)
        : `Tus ${g.count} ${name(u)} necesitan ${cost} de suministro. Revisa cuánto te permite la misión esta ronda.`;
      fields = m || last ? '' : input('supply', 'Suministro disponible según la carta de misión', available, cost, 999);
      blocked = available < cost;
      extra = available < cost ? `<p class="counter warn">No te alcanza: te faltan <strong>${cost - available}</strong>. Espera a otra ronda o actualiza las bajas.</p>${button('No me alcanza · Elegir otro grupo', 'data-groups')}`
        : `<p class="counter">Te quedarán <strong id="supply-left">${last ? 'sin límite' : available - cost}</strong></p>`;
      citation = 'Part 6.2 y 8.3.2 (Supply Pool y suministro disponible); carta de misión vía Data Disc; Part 8.5.5; Data Disc: ' + u.id; break;
    }
    case 'edge': { const range = u.abilities?.some(a => a.name === 'Squadron') ? 4 : 3; title = 'Entra por tu orilla.'; text = `Mide desde tu orilla y mueve la figura que guía hasta ${speed(u, g.count)} pulgadas hacia adentro. Coloca al resto con toda su base dentro de ${range} pulgadas de la guía, en cadenita. Si no caben todos legalmente, no pueden entrar ahí. Ninguna figura puede terminar a 1 pulgada o menos de un enemigo terrestre ni dentro de la zona de influencia rival: 6 pulgadas desde su orilla según el inicio rápido; revisa la carta de despliegue.`; extra = ''; pic = 'coherencia'; citation = 'Parte 8.5.5, 8.3.3 y 4.4; inicio rápido §8; carta de despliegue'; break; }
    case 'leave': title = 'Separa a todo el grupo.'; text = `Mueve primero la guía hasta ${speed(u,g.count)} pulgadas. Si no logra quedar a más de 1 pulgada de todos los enemigos, la retirada falla: no muevas el grupo, quita solo la guía y termina su turno. Si sale, coloca al resto en cadenita fuera de 1 pulgada de todos los enemigos. Las demás figuras que no quepan fuera se pierden.`; pic = 'trabados'; fields = check('ready', 'Este grupo está trabado: a 1 pulgada o menos del enemigo.'); citation = 'Part 8.5.4'; break;
    case 'leave-warning': title = 'Ojo con lo que sigue.'; text = 'Después ya no podrá disparar ni cargar esta ronda, salvo que su suministro sea mayor que el de los enemigos de los que se separó.'; citation = 'Part 8.5.4'; break;
    case 'hold': title = 'Se quedan aquí.'; text = state.game.phase === 0 ? 'No hace nada. Ponle su fichita con el lado de mover hacia arriba.' : 'No hace nada. Voltea su fichita al lado de asalto.'; break;
    case 'declare': title = 'Di a quién vas a cargar.'; text = 'Di a qué grupos enemigos terrestres vas a cargar. No necesitas verlos. Ni las figuras que vuelan pueden cargar, ni puedes cargar contra ellas.'; pic = 'carga'; citation = 'Part 8.7.7'; break;
    case 'charge-die': title = `Tira 1 dado y súmale ${speed(u, g.count)}.`; text = 'Esa es la distancia de la carga.'; fields = input('charge', '¿Qué salió en el dado?', a.charge, 1, 6) + rollBtn('charge', 1, 1); pic = 'carga'; citation = 'Part 8.7.7; Part 5, Split Values'; break;
    case 'charge-result': title = `Puedes cargar hasta ${speed(u, g.count) + a.charge} pulgadas.`; text = 'Mide por el camino real, rodeando obstáculos. Toda la base de la guía debe quedar dentro de la distancia de carga y a 1 pulgada o menos de todos los grupos declarados, sin acercarse a 1 pulgada de otro enemigo. Si puede, ponla tocando base enemiga; si no, lo más cerca posible. Coloca al resto en coherencia: primero todas las que quepan tocando base enemiga, después a 1 pulgada o menos del enemigo y luego lo más cerca posible de la guía. La cadenita puede cruzar los enemigos con los que te trabaste. Ninguna figura termina a 1 pulgada de enemigos no declarados. Si la guía no llega legalmente, nadie se mueve y termina su turno.'; if (u.abilities?.some(a => a.name === 'Devastating Charge')) text += ' Si la carga tuvo éxito, resuelve ahora Impacto de carga según «Ver carta»: cada figura de las filas de pelea y apoyo tira los dados indicados; cada resultado indicado va a la armadura enemiga.'; pic = 'carga'; citation = 'Parte 8.7.7 y 11'; fields = '<label>¿La figura que guía puede llegar?<select name="chargeResult" required><option value="">Compruébalo en la mesa</option><option value="yes">Sí, ya moví el grupo</option><option value="no">No llega; no lo muevo</option></select></label>'; break;
    case 'close': title = 'Acercarse es opcional.'; text = 'Si todas ya tocan base enemiga, no pueden acercarse más. Las que ya la tocan se quedan quietas. Elige otra como guía y muévela hasta 3 pulgadas, acabando más cerca de los enemigos con los que ya estaba trabada. No puede trabarse con nuevos grupos ni soltarse de otros. Acomoda al resto en coherencia: primero tocando base enemiga; si no caben, tocando base de una compañera que esté a 1 pulgada o menos del enemigo para hacer fila de apoyo. Si tu grupo está enterrado, primero debe acercarse para salir a la superficie; si no puede acercarse, no ataca.'; pic = 'trabados'; fields = check('ready', 'Este grupo está trabado: a 1 pulgada o menos del enemigo, sin muro de tamaño 2 o más en medio y con elevación que permita trabarse.'); citation = 'Parte 7.2.1, 8.8.1 y 11'; break;
    case 'fighters': title = '¿Cuántas figuras pueden pelear?'; text = 'Las figuras a 1 pulgada o menos del enemigo, más las que tocan base con base a una de esas: la fila de apoyo. Si estás trabado con dos grupos enemigos, cada figura solo le pega al que tiene a 1 pulgada (o al que tiene pegado el compañero que apoya), y antes de tirar dices a cuál le va el dado de potenciación (Parte 8.8.1).'; fields = input('fighters', 'Cuenta solo las que pueden pelear', a.fighters ?? g.count, 1, g.count); pic = 'filas'; citation = 'Part 8.8'; break;
    case 'sight': title = `¿Tus ${name(u)} ven a los ${name(target)}?`; text = `Deben estar a ${w.range} pulgadas o menos. Traza una línea recta de base a base. La hierba cuenta como terreno de tamaño 2. El terreno bloquea la vista si su tamaño efectivo (tamaño de figura más tamaño de terreno) alcanza al de ambas figuras, o si una figura está a 1 pulgada o menos de ese terreno y el terreno alcanza su tamaño. Si una figura está en terreno alto y la otra en el suelo a 1 pulgada o menos de la base de ese terreno, tampoco se ven. Si ambas están a 1 pulgada del mismo terreno y a 3 pulgadas entre sí, esas excepciones no bloquean la vista.`; text += ' Si el blanco está oculto o enterrado, solo puedes dispararle desde 4 pulgadas o menos. Si tu grupo no está trabado, no puede disparar a enemigos trabados, salvo permiso de PINPOINT o daño de plantilla a otro grupo. Si está trabado, solo dispara a los enemigos con los que está trabado. Cuenta solo tus figuras que ven al menos a un enemigo de ese grupo dentro del alcance.'; if (w.keywords.includes('BULKY')) text += ' Esta arma es voluminosa: no se puede usar mientras tu grupo esté trabado.'; fields = input('fighters', '¿Cuántas figuras ven al enemigo y llegan al alcance?', a.fighters ?? maxFighters, 1, maxFighters) + check('ready', 'Ya revisé distancia, vista y quién puede disparar.'); text += ' Una atacante voladora ignora la cobertura total. Una figura voladora no obtiene cobertura directa por estar junto al terreno; las otras reglas de vista siguen aplicando.'; pic = 'vista'; citation = 'Parte 7.1.1, 7.1.2, 7.1.4, 8.7.3 y 11; FAQ p. 7'; break;
    case 'dice': title = `Toma ${n.dice} dados.`; text = `${a.fighters ?? maxFighters} ${name(u)} × ${w.rateOfAttack} ataques = ${n.dice} dados.`; pic = 'dados'; citation = `Guion §§3–4; Parte 8.7.4; Data Disc: ${u.id}`;
      extra = `<p class="counter"><strong>${n.dice}</strong> dados en tu mano</p>`;
      if (w.keywords.length) extra += `<p class="hint">Revisa en «Ver carta» las reglas de esta arma: ${esc(w.keywords.map(k => language === 'en' ? k : es.terms[k] ?? k).join(', '))}. Estas reglas pueden cambiar los dados o el daño; el contador usa los números de la carta sin modificadores.</p>`;
      break;
    case 'hits': title = `Cada dado de ${w.hit.replace('+',' o más')} pega.`; text = 'Tíralos. Aparta esos; los demás se van. Recuerda: un 6 siempre pega y un 1 siempre falla; ningún ajuste deja la tirada en menos de 2 o más de 6 (inicio rápido 3.4 y 3.6).'; fields = dieField('¿Cuántos salieron buenos?', n.dice, 'hits', parseInt(w.hit)); pic = 'dados'; extra = `<p class="counter">Tiras <strong>${n.dice}</strong> dados</p>`; citation = `Parte 8.7.4; Data Disc: ${u.id}`; break;
    case 'bonus': title = n.bonus ? 'Potenciación contra este grupo.' : 'Aquí no hay potenciación.'; citation = `Guion §3, paso 3; Parte 8.7.4; Data Disc: ${u.id}, ${target.id}`; pic = 'dados';
      text = n.bonus ? `Tu arma tiene potenciación contra este tipo de figura. ${w.surgeDice === 'D6' ? 'Tira 1 dado normal, de 1 a 6.' : w.surgeDice === 'D3+1' ? 'Tira 1 dado normal, conviértelo a 1–3 (1–2 = 1, 3–4 = 2, 5–6 = 3) y súmale 1.' : 'Tira 1 dado normal y conviértelo a 1–3 (1–2 = 1, 3–4 = 2, 5–6 = 3).'} Ese número de balazos se salta la armadura, pero sí puede esquivarse si una regla lo permite.` : 'El arma no tiene potenciación contra este tipo de figura. Sigue con los balazos que pegaron.';
      extra = `<p class="counter">Quedan <strong>${n.hits}</strong> balazos que pegaron</p>`;
      if (n.bonus && n.hits) { const max = w.surgeDice === 'D6' ? 6 : w.surgeDice === 'D3+1' ? 4 : 3, field = w.surgeDice === 'D6' ? 'bonus6' : w.surgeDice === 'D3+1' ? 'bonus31' : 'bonus'; fields = input('bonus', 'Resultado de potenciación', a.bonus, 1, max) + rollBtn(field, 1, 1); }
      else if (!n.hits) text = 'Ningún dado pegó. No quedan balazos para salvar.';
      break;
    case 'armour': title = `${state.game.players[1 - state.game.active].name} tira armadura.`; text = target.stats.armour ? `Cada dado de ${target.stats.armour.replace('+',' o más')} detiene uno.` : 'Esta carta no tiene armadura: no detiene balazos aquí.'; text += ' Ningún ajuste deja la tirada por debajo de 2+ ni por encima de 6+; un 6 natural siempre sirve y un 1 natural siempre falla.'; citation = `Guion §3; Parte 8.7.4; Parte 3.4 y 3.6; Data Disc: ${target.id}`;
      extra = `<p class="counter">Toma <strong>${n.armourDice}</strong> dados · ${n.unsaved} balazos se saltan la armadura${n.critical ? ` (${n.critical} por impacto crítico)` : ''}</p>`;
      if (n.armourDice && target.stats.armour) fields = dieField('¿Cuántos detuvo la armadura?', n.armourDice, 'armour', parseInt(target.stats.armour));
      pic = 'dados'; break;
    case 'evade': title = '¿Se pueden esquivar?'; text = state.game.phase === 2 ? 'Revisa si una carta permite esquivar en cuerpo a cuerpo.' : 'Solo se esquiva si una carta lo permite, si el que recibe ya está peleando cuerpo a cuerpo, si está oculto o enterrado, o si TODAS las figuras del grupo que recibe tocan terreno alto (tamaño 3 o más) y al menos una de las tuyas dispara desde más abajo.'; text += ' Si dispara una voladora o el blanco vuela, no hay esquiva por terreno alto. Un grupo oculto o enterrado puede esquivar cualquier ataque.'; text += ' La potenciación se salta la armadura, pero sí se puede esquivar. Toma todos los balazos que pasaron, incluidos los potenciados. Ningún ajuste deja la tirada por debajo de 2+ ni por encima de 6+; un 6 natural siempre sirve y un 1 natural siempre falla.'; citation = `Guion §§3–4; Parte 7.1.3, 8.7.4, 8.8 y 11; Parte 3.4 y 3.6; FAQ p. 4`;
      extra = `<p class="counter">Quedan <strong>${n.evadeDice}</strong> balazos, incluidos ${n.unsaved} potenciados</p>`;
      if (target.stats.evade && n.evadeDice) fields = `<label>¿Se cumple alguna de esas condiciones?<select name="evadeAllowed" id="evade-allowed" required><option value="">Revisen en la mesa</option><option value="no">No: aquí no aplica esquivar</option><option value="yes">Sí: una regla lo permite</option></select></label><div id="evade-fields" hidden><p>Toma ${n.evadeDice} dados. Cada ${n.evadeTarget}+ esquiva uno${n.evadeTarget > Number.parseInt(target.stats.evade,10) ? `; la antiesquiva empeora el número objetivo en ${n.evadeTarget - Number.parseInt(target.stats.evade,10)}` : ''}.</p>${dieField('¿Cuántos esquivó?', n.evadeDice, 'evade', n.evadeTarget)}</div>`;
      else text = target.stats.evade ? 'No quedan balazos que se puedan esquivar.' : 'Esta carta no tiene esquiva. Aquí no aplica.';
      pic = 'dados'; break;
    case 'damage': title = `${n.damage} de daño.`; text = `Cada balazo que quedó hace ${n.damagePerHit} de daño${n.damagePerHit !== w.damage ? ' por perforación contra este tipo de figura' : ''}. Un ${unitName(target,es,language)} aguanta ${n.hp}.`;
      extra = `<p class="counter"><strong>${n.remaining}</strong> balazos × ${n.damagePerHit} = ${n.damage} de daño</p>`;
      text += ` Si hay daño nuevo, súmalo a las heridas que ya tenía el grupo y aplica sus habilidades que reduzcan daño. Por cada ${n.hp} de daño, su dueño quita una figura. Si sobra sin alcanzar para otra, anótalo con un dado junto al grupo. Si el blanco NO está trabado, solo retira figuras visibles; cuando mueran todas las visibles, el daño sobrante se pierde. Si el blanco SÍ está trabado, incluso por disparos, ignora la visibilidad: primero retira figuras fuera de 1 pulgada de cualquier enemigo; luego las que están a 1 pulgada o menos sin tocar bases enemigas; al final las que tocan base enemiga. No retires la última figura que mantiene trabado a un enemigo mientras quede otra baja válida.`;
      extra += casualtyForms(target.id); pic = state.game.phase === 2 ? 'bajas' : 'vista'; citation = `Guion §§3–4; Parte 8.7.4, 8.7.5 y 8.8; Data Disc: ${target.id}`; break;
    case 'engaged': title = '¿Siguen pegados al enemigo?'; text = 'Revisa los dos grupos. Si uno ya no tiene figuras a 1 pulgada o menos de ningún enemigo, deja de estar trabado. Si todavía no había peleado, ya no puede activarse en este momento: quita su fichita. Actúa normalmente desde la siguiente ronda, salvo una reacción o regla que permita actuar ahora. Si sigue pegado a otro enemigo, sigue trabado.'; pic = 'trabados'; citation = 'Parte 8.8.1 (estado después del combate); inicio rápido §10'; break;
  }
  return `<div class="step-group">${portrait(u)}<div><strong>Tus ${g.count} ${esc(name(u))}</strong>${target ? `<small>Contra ${esc(name(target))}</small>` : ''}</div></div><div class="step-track"><span>${esc(state.action)}</span><ol aria-label="Paso ${state.step + 1} de ${actionSteps(state.action).length}">${actionSteps(state.action).map((_, i) => `<li class="${i < state.step ? 'done' : i === state.step ? 'now' : ''}"></li>`).join('')}</ol></div><h2>${esc(title)}</h2>${pic ? diagram(pic, ({coherencia:'Figura que guía y cadena de bases a 3 pulgadas',trabados:'Grupos a 1 pulgada o menos',vista:'Líneas de vista entre bases',carga:'Distancia de carga y llegada',filas:'Fila de pelea y de apoyo',bajas:'Orden de retirar las figuras',dados:'Dados buenos apartados y conversión de 1 a 3'})[pic]) : ''}<p>${esc(text)}</p>${extra}<form id="step-form" data-step="${key}">${fields}<button class="primary" ${blocked ? 'disabled' : ''}>${state.step === actionSteps(state.action).length - 1 ? 'Listo' : 'Ya está · Siguiente'}</button></form>${ref(citation)}`;
}
function score() {
  const g = state.game, i = g.step;
  // Hallazgo 25: Caza del artefacto se reclama en la fase de puntos desde la ronda 2 (carta de misión vía Data Disc; FAQ p. 4).
  const artefact = state.mission?.id === 'artefact' && g.round >= 2 && i === 0 ? '<p class="hint">Caza del artefacto: un grupo a 3 pulgadas o menos de un marcador que controlas puede reclamarlo: ponlo sobre su carta. Si lleva el marcador, debe soltarlo antes de usar una habilidad de teletransporte. Cada grupo carga uno; lo suelta si pierde suministro, si lo traban enemigos con más suministro, si muere o sale de la mesa. Voladoras y enterrados también pueden reclamar (FAQ p. 4 y 6).</p>' : '';
  const content = {
    0: ['¿Quién controla cada marcador?', 'Para disputar un marcador, el grupo debe estar en la mesa, en cadenita (coherencia), sin volar ni estar enterrado. Al menos una figura debe estar a 3 pulgadas o menos, en el mismo piso que el marcador y poder verlo. Los marcadores apagados también se pueden controlar; para trazar la vista cuentan como tamaño 0. Suma el suministro de los grupos que cumplen todo eso. Gana quien suma más; un grupo con suministro 0 también puede tomarlo si no hay enemigos disputándolo. Pon la ficha de facción: sigue siendo tuyo aunque te vayas, hasta que el rival te gane la suma al contar puntos. En empate conserva su dueño anterior, o sigue sin dueño si nadie lo había tomado.', 'Parte 8.9.1; inicio rápido §11, p. 8; FAQ p. 4'],
    1: ['¿Cuántos puntos llevan?', 'Suma 1 punto por cada punto de suministro que le bajaste al rival en esta ronda, incluidas bajas y grupos destruidos. Añade los puntos de la misión. Anota el total acumulado, sin volver a sumar los puntos que ya registraste.', 'Parte 8.9.2 y 8.10; inicio rápido §5 (6.2); FAQ p. 7; carta de misión (Data Disc)'],
    2: ['¿Se acaba la partida?', 'Revisa primero la condición especial de victoria de la misión. Si no se cumple y alguien ya no tiene figuras en mesa ni grupos en reserva, el otro suma 10 puntos y la partida termina. También termina al completar la última ronda.', 'Part 8.9.3; inicio rápido, p. 8'],
    4: ['Dejen lista la mesa.', 'Primero resuelvan los efectos «Al final de la ronda»; empieza quien tiene la ficha de primer jugador. Después quiten fichitas de activación, bonos, penalizaciones y otros marcadores temporales. Dejen el daño, los marcadores de misión, las fichas de facción que señalan su dueño y lo que diga STAY IN PLAY (se queda en juego). Por último, volteen boca arriba las cartas tácticas y de facción usadas.', 'Part 8.9.4–8.9.5'],
    5: ['¿Quién empieza la siguiente ronda?', 'Quien tenga menos puntos toma la ficha de primer jugador. Si van empatados, cada uno tira 2 dados y los suma (si empatan, repiten); el más alto la toma.', 'Guion §5; Part 8.9.6; inicio rápido, p. 8'],
  }[i];
  let fields = '', extra = '';
  if (i === 0) extra = diagram('marcador','Marcador con radio de 3 pulgadas y suma de suministro') + '<p class="hint">Duda: decidan entre ustedes. El reglamento (Parte 8.9.1) conserva el dueño anterior en empate. El inicio rápido (§11, p. 8) dice que nadie lo controla. Acuerden cuál usan; aquí se explica el reglamento completo.</p>';
  if (g.round === g.rounds && i <= 1) extra += '<p class="hint">¡Última ronda! Al empezar esta fase, todos los grupos que quedaron en reserva cuentan como destruidos y dan sus puntos de suministro al rival. Revisen también los grupos que no registraron en la app.</p>';
  if (i === 1 && state.mission) {
    const m=missions.find(x=>x.id===state.mission.id), rules=m?.[state.mission.size], t=missionsEs.misiones[state.mission.id];
    extra += `<p><strong>${esc(t?.nombre ?? m?.name)} · Ronda ${g.round}</strong></p><p>${esc(language === 'en' ? rules?.scoring : t?.puntos ?? rules?.scoring)}</p>`;
  }
  if (i === 1) fields = g.players.map((p, j) => input(`points${j}`, `<span data-player-name>${esc(p.name)}</span>`, p.points, 0, 9999)).join('');
  if (i === 2) {
    const winner=earlyWinner(state,missions), lead=state.mission && missions.find(x=>x.id===state.mission.id)?.[state.mission.size]?.earlyWinLead;
    if (winner !== null) extra = `<p class="counter"><span data-player-name>${esc(g.players[winner].name)}</span> lleva ${Math.abs(g.players[0].points-g.players[1].points)} puntos de ventaja. La misión pide ${lead}: ¡gana la partida!</p>`;
    else fields = `${g.round === g.rounds ? '<p>Esta es la última ronda indicada en la misión.</p>' : ''}<label>¿Quién se quedó sin nada en mesa ni reserva?<select name="eliminated" required><option value="">Revisen los dos</option><option value="none">Ninguno</option>${g.players.map((p,j)=>`<option data-player-name value="${j}">${esc(p.name)}</option>`).join('')}<option value="both">Ambos: termina sin bono de superviviente</option></select></label>`;
  }
  if (i === 5) {
    if (g.players[0].points === g.players[1].points) fields = `<label>¿Quién ganó la tirada?<select name="tie" required><option value="">Tiren y elijan</option>${g.players.map((p,j)=>`<option data-player-name value="${j}">${esc(p.name)}</option>`).join('')}</select></label>`;
    else extra = `<p class="counter">Toma la ficha de primer jugador: <strong>${esc(g.players[g.players[0].points < g.players[1].points ? 0 : 1].name)}</strong>. Esa persona elige quién mueve primero en la siguiente ronda.</p>`;
  }
  return `<h2>${content[0]}</h2><p class="first-up">Empieza ${esc(g.players[g.first].name)}</p><p>${content[1]}</p>${artefact}${extra}<form id="score-form">${fields}<button class="primary">${i === 5 ? 'Siguiente ronda' : 'Ya está · Siguiente'}</button></form>${ref(content[2])}`;
}
function body() {
  if (!state) return setup();
  if (state.deployment && !state.tableReady) return mesa();
  const g = state.game;
  switch (state.screen) {
    case 'overview': return `<h2>${moment(g.phase)}.</h2><p>Cada ronda tiene 4 momentos: mover, atacar de lejos o cargar, pelear cuerpo a cuerpo y contar puntos.</p><p>${g.phase === 3 ? 'Lo hace primero quien tiene la ficha de primer jugador.' : 'Se van turnando: tú usas un grupo, luego el otro jugador usa un grupo. Cada grupo hace una sola cosa por momento.'}</p>${g.phase === 0 ? '<p>Antes de mover: resuelvan lo que diga «Al inicio de la ronda» en la misión y las cartas. Empieza quien tiene la ficha de primer jugador. Después revisen el suministro disponible de ambos para esta ronda.</p>' : ''}${diagram(g.phase === 3 ? 'marcador' : ['coherencia','carga','filas'][g.phase], 'Vista desde arriba de las figuras en la mesa')}${button('Vamos paso a paso', 'data-next', true)}${ref('Parte 8.2 y 8.4; inicio rápido §8')}`;
    case 'choose': return `<h2>¿Quién actúa primero en este momento?</h2><p><span data-player-name>${esc(g.players[g.first].name)}</span> tiene la ficha de primer jugador y elige.</p><div class="starters">${g.players.map((p,i)=>button(esc(p.name), `data-starter="${i}" data-player-name`, true)).join('')}</div>${ref('Parte 8.2 y 8.8')}`;
    case 'turn': return `<h2 class="player-name" data-player-name>${esc(g.players[g.active].name)}</h2><p>${g.players[g.active].faction === 'terran' ? 'Terran · Los azules' : 'Zerg · Los morados'}</p>${diagram(g.phase === 2 ? 'filas' : 'trabados','Los grupos de ambos jugadores vistos desde arriba')}<p>${g.passed[1-g.active] ? 'El otro jugador ya pasó. Puedes terminar tus grupos.' : 'Elige un grupo y te digo qué sigue.'}</p>${button('Elegir mi grupo', 'data-next', true)}`;
    case 'groups': return groups();
    case 'count': return `${portrait(mine())}<h2>¿Cuántas figuras tiene este grupo?</h2><p>Cuenta tus ${esc(name(mine()))} que siguen en la mesa, o las que van a entrar.</p>${!group().onTable && mine().compositions?.length ? `<p class="hint">Al entrar, elige una composición de la carta:</p>` : ''}${mine().summoned ? '<p class="hint">Esta unidad invocada no se activa en la fase en que entró. En las fases siguientes va justo después de su unidad madre, si sigue en la mesa.</p>' : ''}<form id="count-form">${mine().summoned ? check('summoned', 'Este grupo ya está en mesa por una habilidad de su carta. He revisado sus fichitas de activación.') : ''}${!group().onTable && mine().compositions?.length ? `<label>Composición<select name="count" required>${mine().compositions.map(c => `<option value="${c.models}" ${c.models === group().count ? 'selected' : ''}>${c.models} figuras · ${c.supply} de suministro</option>`).join('')}</select></label>` : input('count','Figuras de este grupo',group().count,0,Math.max(...mine().supplyByModels.map(x=>x.max)))}<button class="primary">Así está mi grupo</button></form>${ref('Data Disc: ' + mine().id)}`;
    case 'action': return actions();
    case 'target': return target();
    case 'weapon': return weapon();
    case 'steps': return stepContent();
    case 'batch': return `<h2>¿Queda otra tanda de este grupo?</h2><p>Resuelve cada arma contra un solo grupo. Cada figura dispara un arma normal; SIDEARM permite su disparo adicional. Solo quedan los perfiles sin usar y las figuras disponibles. Revisa en la carta las armas de especialista o mejoras: sus cambios se resuelven en mesa.</p>${button('Sí · Elegir blanco para otra arma','data-batch="more"',true)}${button('No · Terminar este grupo','data-batch="done"')}${ref('Parte 8.7.3; inicio rápido §9; FAQ p. 5')}`;
    case 'done': return `<h2>¡Listo!</h2><p>Tus ${esc(name(mine()))} ya hicieron lo suyo. ${['Ponles una fichita de activación con el lado de mover hacia arriba.', 'Voltea su fichita de activación al lado de asalto.', 'Quítales su fichita de activación: ya pelearon.'][g.phase]}</p>${button('¿A quién le toca ahora?', 'data-next', true)}${ref('Parte 7.3.2, 8.6.1 y 8.8')}`;
    case 'pass': return `<h2>¿Ya no haces nada más aquí?</h2><p>El otro jugador termina sus grupos y siguen. ${g.phase < 2 ? 'El primero que pasa toma la ficha de primer jugador y decide quién empieza el siguiente momento.' : 'En combate, pasar no cambia la ficha: quien ya la tiene empezará a contar puntos.'}</p><p>${g.phase === 0 ? 'Pon fichita de movimiento a tus grupos en mesa que no usaste.' : g.phase === 1 ? 'Voltea al lado de asalto las fichitas de tus grupos en mesa que no usaste.' : 'Conserva la ficha de primer jugador para contar puntos.'}</p><form id="pass-form">${g.phase === 2 ? check('ready', 'Ya no tengo grupos trabados que falten por pelear. Pelear es obligatorio.') : ''}<button class="primary">Sí, paso</button>${button('Seguir con mis grupos','data-cancel-pass')}</form>${ref('Guion §§1, 4; Parte 8.2.1, 8.4.2, 8.6.2 y 8.8')}`;
    case 'score': return score();
    case 'ended': return `<h2>Terminaron la partida.</h2>${g.players.map(p=>`<p class="counter">${esc(p.name)}: <strong>${p.points}</strong> puntos</p>`).join('')}<p>${g.winner === 0 || g.winner === 1 ? `Gana ${esc(g.players[g.winner].name)}${g.endReason === 'lead' ? ' por la ventaja que pide la misión' : ' por puntos'}.` : 'Si empataron en puntos, revisen el desempate de la carta de misión. Si no tiene o siguen igual, la partida queda en empate.'}</p>${button('Empezar otra partida', 'data-reset')}${ref('Part 8.9; carta de misión')}`;
  }
}
function render() {
  const faction = state?.game.players[state.game.active].faction ?? 'terran';
  app.className = faction;
  app.innerHTML = `${top()}<section class="coach-panel">${body()}<p id="error" role="alert" tabindex="-1"></p></section><nav class="controls" aria-label="Controles del entrenador">${button('Atrás','data-back' + (history.length ? '' : ' disabled'))}${button('Ver carta','data-card')}${button('Paso','data-pass' + (!state || state.game.phase === 3 || state.game.stage !== 'activation' || state.screen === 'pass' ? ' disabled' : ''))}</nav>`;
  document.querySelector('#storage-notice').textContent = warning;
  document.querySelector('#storage-notice').hidden = !warning;
  handlePortraits(app);
  app.querySelectorAll('[data-batch]').forEach(b=>b.onclick=()=>commit(()=>dispatch({type:'batch',more:b.dataset.batch==='more'})));
  app.querySelector('[data-groups]')?.addEventListener('click',()=>commit(()=>dispatch({type:'groups'})));
  app.querySelectorAll('[data-casualties]').forEach(form=>form.onsubmit=e=>{e.preventDefault();commit(()=>dispatch({type:'casualties',key:Number(form.dataset.casualties),value:new FormData(form).get('survivors')}));});
  app.querySelectorAll('[data-starter]').forEach(b => b.onclick = () => commit(()=>dispatch({type:'starter',value:Number(b.dataset.starter)})));
  app.querySelectorAll('[data-next]').forEach(b => b.onclick = () => commit(()=>dispatch({type:'next'})));
  app.querySelector('[data-back]').onclick = () => { state = history.pop(); persist(); render(); };
  app.querySelector('[data-pass]').onclick = () => commit(()=>dispatch({type:'pass'}));
  app.querySelector('[data-cancel-pass]')?.addEventListener('click',()=>commit(()=>dispatch({type:'cancelPass'})));
  app.querySelector('[data-reset]')?.addEventListener('click',()=>commit(()=>{state=null;}));
  const home=document.querySelector('#home'); if(home) home.onclick=()=>{ if(state) commit(()=>{state=null;}); };   // «Atrás» deshace si fue sin querer
  app.querySelectorAll('[data-new-group]').forEach(b=>b.onclick=()=>commit(()=>dispatch({type:'group',id:b.dataset.newGroup})));
  app.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>commit(()=>dispatch({type:'group',key:Number(b.dataset.group)})));
  app.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>commit(()=>dispatch({type:'action',value:b.dataset.action})));
  app.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>commit(()=>dispatch({type:'target',id:b.dataset.target})));
  app.querySelectorAll('[data-weapon]').forEach(b=>b.onclick=()=>commit(()=>dispatch({type:'weapon',index:Number(b.dataset.weapon)})));
  app.querySelector('[data-card]').onclick = () => {
    const chosen = (state && state.selected !== null ? mine() : null) ?? units[0];
    const content = document.querySelector('#card-content');
    content.innerHTML = `<label>Ver otra carta<select id="card-unit">${units.map(u=>`<option value="${u.id}" ${u.id===chosen?.id ? 'selected' : ''}>${esc(unitName(u,es,language))}</option>`).join('')}</select></label><div id="single-card"></div>`;
    const show = id => { document.querySelector('#single-card').innerHTML = card(unit(id),es,state?.game.phase ?? 0,cardOptions()); handlePortraits(content); document.querySelector('#single-card > details').open = true; };
    show(chosen?.id ?? units[0].id); document.querySelector('#card-unit').onchange=e=>show(e.target.value);
    localizeCoach(content,language); document.querySelector('#card-dialog').showModal();
  };
  const submit = (id, fn) => { const form = app.querySelector(id); if(form) form.onsubmit=e=>{e.preventDefault();commit(()=>fn(new FormData(form)));}; };
  submit('#setup-form',d=>{ const m=missions.find(x=>x.id===d.get('mission'))??missions[0], size=d.get('size')==='standard'?'standard':'skirmish'; state=trainer({names:[d.get('terran'),d.get('zerg')],first:Number(d.get('first')),rounds:m[size].gameLength}); state.mission={id:m.id,size}; state.dice=d.get('dice')==='app'?'app':'mesa'; if(DEPLOYMENTS[d.get('deployment')]?.scale===size){ state.deployment=d.get('deployment'); state.tableReady=false; } });
  app.querySelector('[data-table-ready]')?.addEventListener('click',()=>commit(()=>{state.tableReady=true;}));
  const dep=app.querySelector('#deployment');
  if(dep){ const form=app.querySelector('#setup-form'), show=()=>{ app.querySelector('#deployment-preview').innerHTML=mapSvg(dep.value); }, filter=()=>{ const size=form.querySelector('[name=size]:checked').value; [...dep.options].forEach(o=>o.hidden=o.disabled=o.dataset.scale!==size); if(dep.selectedOptions[0]?.disabled) dep.value=[...dep.options].find(o=>!o.disabled).value; show(); };
    dep.onchange=show; form.querySelectorAll('[name=size]').forEach(r=>r.onchange=filter); filter(); }
  submit('#count-form',d=>dispatch({type:'count',value:d.get('count')}));
  submit('#pass-form',()=>dispatch({type:'confirmPass'}));
  submit('#score-form',d=>dispatch({type:'score',points:[d.get('points0'),d.get('points1')],endGame:d.get('eliminated')==='both',eliminated:['0','1'].includes(d.get('eliminated'))?Number(d.get('eliminated')):undefined,tieWinner:d.get('tie')===null?undefined:Number(d.get('tie'))}));
  submit('#step-form',d=>{
    const values={};
    for(const key of ['hits','bonus','armour','evade','charge','fighters']) if(d.has(key) && d.get(key)!=='') values[key]=Number(d.get(key));
    if(d.has('evadeAllowed')) { values.evadeAllowed=d.get('evadeAllowed')==='yes'; if(!values.evadeAllowed) values.evade=0; }
    if(d.has('supply')) dispatch({type:'supply',value:d.get('supply')});
    dispatch({type:'answer',values});
    if(state.target) attackNumbers(mine(),unit(state.target),mine().weapons.filter(w=>w.phase===PHASES[state.game.phase])[state.weapon],state.answers.fighters??group().count,state.answers);
    dispatch({type:'next'});
  });
  const evade=app.querySelector('#evade-allowed');
  if(evade) { const update=()=>{ const fields=app.querySelector('#evade-fields'); fields.hidden=evade.value!=='yes'; fields.querySelector('input').disabled=evade.value!=='yes'; }; evade.onchange=update; update(); }
  const supplyInput=app.querySelector('input[name="supply"]');
  if(supplyInput) supplyInput.oninput=()=>{if(app.querySelector('#supply-left')) app.querySelector('#supply-left').textContent=Number(supplyInput.value)-supply(mine(),group().count);};
  app.querySelectorAll('[data-roll]').forEach(b=>b.onclick=()=>{
    const result=roll(Number(b.dataset.dice),Number(b.dataset.threshold));
    const value=['bonus','bonus6','bonus31'].includes(b.dataset.roll)?surgeValue(result.faces[0],b.dataset.roll==='bonus6'?'D6':b.dataset.roll==='bonus31'?'D3+1':'D3'):b.dataset.roll==='charge'?result.faces[0]:result.good;
    app.querySelector(`input[name="${['bonus6','bonus31'].includes(b.dataset.roll)?'bonus':b.dataset.roll}"]`).value=value;
    app.querySelector('#roll-result').textContent=language === 'en' ? `Rolled: ${result.faces.join(', ')}. Result: ${value}.` : `Salió: ${result.faces.join(', ')}. Resultado: ${value}.`;
  });
  localizeCoach(app,language);
  localizeCoach(document.querySelector('#storage-notice'),language);
  app.focus({preventScroll:true}); window.scrollTo(0,0);
}
try {
  const read=async path=>{const r=await fetch(path);if(!r.ok)throw Error(path);return r.json();};
  const [data,translations,terms,termsEs,explanations]=await Promise.all([read('data/units.json'),read('data/es.json'),read('data/glossary.json'),read('data/glossary-es.json'),read('data/ability-tips.json')]);
  [missions,missionsEs]=await Promise.all([read('data/missions.json').then(x=>x.data),read('data/missions-es.json')]);
  glossary=terms.data; glossaryEs=termsEs; tips=explanations;
  es=translations; units=STARTER_IDS.map(id=>data.data.find(u=>u.id===id));
  if(units.some(u=>!u||!es.units[u.id])||data.meta.dataVersion!==es.meta.dataVersion)throw Error('Datos incompatibles');
  try { storage=window.localStorage; } catch { /* Storage may be blocked. */ }
  language=readLanguage(storage);
  const header=document.querySelector('.masthead'), footer=document.querySelector('footer');
  const originalHeader=header.innerHTML, originalFooter=footer.innerHTML;
  function setLanguage() {
    document.documentElement.lang=language;
    document.title=language === 'en' ? 'StarCraft TMG · Coach' : 'StarCraft TMG · Entrenador';
    header.innerHTML=originalHeader; footer.innerHTML=originalFooter;
    document.querySelector('#legal').textContent=language === 'en' ? data.meta.legal : 'Herramienta gratuita de aficionados, no oficial. Sin afiliación, respaldo ni patrocinio de Blizzard Entertainment o Archon Studio. StarCraft® es una marca de Blizzard Entertainment, Inc. Textos de cartas y datos © Blizzard Entertainment, Inc. y © Archon Sp. z o.o.; usados como referencia no comercial.';
    localizeCoach(header,language); localizeCoach(footer,language);
    document.querySelector('#close-card').textContent=language === 'en' ? 'Back to the step' : 'Volver al paso';
    document.querySelector('#card-dialog').setAttribute('aria-label',language === 'en' ? 'View card' : 'Ver carta');
    const toggle=document.querySelector('#language');
    toggle.textContent=language === 'en' ? 'EN / ES' : 'ES / EN';
    toggle.setAttribute('aria-label',language === 'en' ? 'Cambiar a español' : 'Switch to English');
    toggle.onclick=()=>{
      const drafts=[...app.querySelectorAll('input,select')].map(el=>({key:el.name||el.id,value:el.value,checked:el.checked}));
      language=language === 'en' ? 'es' : 'en'; saveLanguage(storage,language); setLanguage(); render();
      for(const saved of drafts) {
        const el=[...app.querySelectorAll('input,select')].find(el=>(el.name||el.id)===saved.key);
        if(el) { el.value=saved.value; if('checked' in el) el.checked=saved.checked; }
      }
      app.querySelector('#evade-allowed')?.dispatchEvent(new Event('change'));
    };
  }
  setLanguage();
  document.querySelector('#close-card').onclick=()=>document.querySelector('#card-dialog').close();
  try {
    const saved=JSON.parse(storage?.getItem(KEY) ?? 'null');
    if(saved) {
      const s=saved.state;
      if(s && !validTrainer(s,units))throw Error('Partida inválida');
      state=s; history=[]; // Undo belongs to this visit; resume keeps the current window.
    }
  } catch {warning='No se pudo recuperar la partida. Puedes empezar otra.';state=null;}
  render();
} catch {
  app.innerHTML='<section class="coach-panel"><h2>No se pudo abrir el entrenador.</h2><p>Comprueba los archivos de datos y abre la app desde un servidor web local.</p><button onclick="location.reload()">Reintentar</button></section>';
}
