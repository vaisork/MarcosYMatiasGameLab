import { readLanguage, saveLanguage, unitName, portrait as unitPortrait, handlePortraits } from './locale.mjs';
import { localizeCoach, english } from './coach-en.mjs';
import { STARTER_IDS, PHASES } from './game.mjs';
import { card } from './card.mjs';
import { trainer, transition, MOMENTS, ACTIONS, actionSteps, attackNumbers, speed, supply, roll, validTrainer } from './trainer.mjs';
const app = document.querySelector('#app');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ref = text => `<details class="reference"><summary>¿De dónde sale esto?</summary><p>${esc(text)}</p></details>`;
const diagramImages = {};
const diagram = (name, alt) => `<img class="diagram" src="${language === 'en' ? diagramImages[name] : `img/diagramas/${name}.svg`}" alt="${esc(alt)}">`;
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
function commit(fn) {
  const previous = structuredClone(state);
  try { fn(); history.push(previous); if (history.length > 100) history.shift(); persist(); render(); }
  catch (error) { state = previous; const el = document.querySelector('#error'); el.textContent = language === 'en' ? english(error.message) : error.message; el.focus(); }
}
function dispatch(event) { state = transition(state, event, units); }
function persist() {
  try { if (!storage) throw Error('Storage unavailable'); storage.setItem(KEY, JSON.stringify({ state })); }
  catch { warning = 'No se pudo guardar. Mantén esta ventana abierta para conservar los pasos.'; }
}
function top() {
  if (!state) return '<p class="eyebrow">UNA MESA · DOS JUGADORES</p>';
  return `<div class="round"><strong>Ronda ${state.game.round} de ${state.game.rounds}${state.mission ? ` · ${esc(missionsEs.misiones[state.mission.id]?.nombre ?? state.mission.id)}` : ''}</strong><span data-player-name>${esc(state.game.players[state.game.active].name)}</span></div>
    <ol class="moments" aria-label="Los cuatro momentos">${MOMENTS.map((m, i) => `<li ${i === state.game.phase ? 'aria-current="step"' : ''}><b>${i + 1}</b><span>${moment(i)}</span></li>`).join('')}</ol>`;
}
function setup() {
  return `<h2>Vamos a jugar.</h2><p>Yo te digo qué sigue. Tú mueves las figuras y tiras los dados.</p>
  <form id="setup-form"><label>¿Quién lleva Terran, los azules?<input name="terran" value="Javier" maxlength="40" required></label>
  <label>¿Quién lleva Zerg, los morados?<input name="zerg" value="Marcos" maxlength="40" required></label>
  <label>¿Quién empieza?<select name="first" required><option value="">Elijan en la mesa</option><option value="0">Quien lleva Terran</option><option value="1">Quien lleva Zerg</option></select></label>
  <fieldset class="size"><legend>¿Qué tamaño de partida?</legend>
    <label><input type="radio" name="size" value="skirmish" checked> Escaramuza · mesa chica, más corta</label>
    <label><input type="radio" name="size" value="standard"> Estándar · mesa grande</label></fieldset>
  <fieldset class="missions"><legend>Escoge la tarjeta de misión</legend>${missions.map((m, i) => missionCard(m, i === 0)).join('')}</fieldset>
  <button class="primary">Empezar</button></form>${ref('Data Disc missions.json 67b4011ab183; Part 8.9 (puntos según la carta de misión)')}`;
}
function missionCard(m, checked) {
  const t = missionsEs.misiones[m.id] ?? {}, k = m.skirmish, d = m.standard;
  const n = (a, b) => a === b ? a : `${a} / ${b}`;
  return `<label class="mission-card"><input type="radio" name="mission" value="${esc(m.id)}" ${checked ? 'checked' : ''} required>
    <span class="mission-name" data-en="${esc(m.name)}">${esc(t.nombre ?? m.name)}</span>
    <span class="mission-idea">${esc(t.idea ?? '')}</span>
    <span class="mission-stats"><b>${n(k.gameLength, d.gameLength)}</b> rondas · Supply inicial <b>${n(k.supply, d.supply)}</b> · +<b>${n(k.supplyPerRound, d.supplyPerRound)}</b> por ronda${k.earlyWinLead ? ` · ganas antes con <b>${n(k.earlyWinLead, d.earlyWinLead)}</b> puntos de ventaja` : ''}</span>
    <details><summary>Cómo se juega esta misión</summary><p><strong>En la mesa:</strong> ${esc(t.mesa ?? m.standard.parameters)}</p><p><strong>Puntos:</strong> ${esc(missionsEs.comun ?? '')} ${esc(t.puntos ?? m.standard.scoring)}</p><p class="small">Números: escaramuza / estándar.</p></details></label>`;
}
function groups() {
  const owner = state.game.active, own = units.filter(u => u.race === state.game.players[owner].faction && !u.summoned);
  return `<h2>¿Qué grupo vas a usar?</h2><p>Escoge uno que tengas en la mesa${state.game.phase === 0 ? ' o en reserva' : ''}, sin fichita de este momento.</p>
    <div class="choices">${state.groups.filter(g => g.owner === owner).map(g => `<button data-group="${g.key}" ${g.used || (state.game.phase > 0 && !g.onTable) ? 'disabled' : ''} class="unit-choice ${unit(g.id).race}">${portrait(unit(g.id))}<span>${esc(name(unit(g.id)))} · grupo ${g.key + 1}<small>${g.count} figuras · ${g.onTable ? 'en la mesa' : 'en reserva'}${g.used ? ' · Ya tiene fichita' : ''}</small></span></button>`).join('')}</div>
    <p class="eyebrow">ELEGIR OTRO GRUPO</p><div class="choices">${own.map(u => `<button data-new-group="${u.id}" class="unit-choice ${u.race}">${portrait(u)}<span>${esc(name(u))}<small>${state.groups.some(g => g.id === u.id) ? 'Otro grupo de este tipo' : 'Elegir este grupo'}</small></span></button>`).join('')}</div>${ref('Guion §7; Part 8.2, 8.4, 8.6, 8.8. Elige únicamente grupos reales de tu ejército.')}`;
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
  return `<h2>¿Qué hacen tus ${esc(name(u))}?</h2>${combat ? '<p>Solo pelean los grupos trabados: a 1 pulgada o menos de un enemigo. Pelear es obligatorio.</p>' : ''}
    ${group().left === state.game.round && state.game.phase === 1 ? '<p class="hint">Este grupo salió del combate. No puede disparar ni cargar, salvo que su suministro sea mayor que el de los enemigos de los que se separó.</p>' : ''}
    ${reserveHint()}
    <div class="choices">${available().map(a => `<button data-action="${a}" ${a === 'Disparar' && !u.weapons.some(w => w.phase === 'Assault') ? 'disabled' : ''} class="action-choice">${diagram(pictures[a], '')}<span>${a}</span></button>`).join('')}</div>${ref(`Guion §§2–4; Part ${['8.4–8.5','8.6–8.7','8.8'][state.game.phase]}`)}`;
}
function target() {
  const enemy = state.game.players[1 - state.game.active];
  return `<h2>¿Contra qué grupo de ${esc(enemy.name)}?</h2><div class="choices">${units.filter(u => u.race === enemy.faction && !u.summoned).map(u => `<button data-target="${u.id}" class="unit-choice ${u.race}">${portrait(u)}<span>${esc(name(u))}</span></button>`).join('')}</div>${ref('Guion §§3–4; Part 8.7–8.8; Data Disc: tipos de figura')}`;
}
function weapon() {
  return `<h2>¿Con qué van a atacar?</h2><div class="choices">${mine().weapons.filter(w => w.phase === PHASES[state.game.phase]).map((w, i) => `<button data-weapon="${i}" ${w.target !== 'All' && !unit(state.target).combatTags.includes(w.target) ? 'disabled' : ''}>${esc(language === 'en' ? w.name : es.terms[w.name] ?? w.name)}<small>${w.rateOfAttack} ataques por figura · pega con ${w.hit.replace('+',' o más')}${w.target === 'Flying' ? ' · Solo contra figuras que vuelan' : ''}</small></button>`).join('')}</div><p>Revisa la carta si tienes una mejora o una habilidad activa.</p>${ref(`Data Disc: ${mine().id}; Guion §§3–4`)}`;
}
function stepContent() {
  const u = mine(), g = group(), a = state.answers, key = actionSteps(state.action)[state.step];
  const w = u.weapons.filter(w => w.phase === PHASES[state.game.phase])[state.weapon];
  const target = state.target ? unit(state.target) : null;
  const n = target ? attackNumbers(u, target, w, a.fighters ?? g.count, a) : null;
  let title, text = '', pic = '', fields = '', citation = 'Part 8.5', extra = '';
  const dieField = (label, max, field, threshold) => `${input(field, label, a[field], 0, max)}${button('Tirar por mí', `data-roll="${field}" data-dice="${max}" data-threshold="${threshold}"`)}<output id="roll-result" aria-live="polite"></output>`;
  switch (key) {
    case 'leader': title = 'Escoge una figura que guíe.'; text = 'Escoge una figura del grupo: es la que guía.'; pic = 'coherencia'; break;
    case 'move': title = `Muévela hasta ${speed(u, g.count)} pulgadas.`; text = 'Mide por donde caminaría de verdad.'; pic = 'coherencia'; citation += '; Part 5, Split Values; Data Disc: ' + u.id; break;
    case 'path': title = 'Deja espacio al enemigo.'; text = 'No puede atravesar enemigos, ni figuras de otros grupos tuyos, ni obstáculos grandes. No puede terminar a 1 pulgada o menos de un enemigo que camina por el suelo.'; pic = 'trabados'; break;
    case 'chain': title = 'Acomoda al resto pegadito.'; text = 'Todos a 3 pulgadas o menos de la que guía, formando una cadenita sin huecos.'; pic = 'coherencia'; break;
    case 'supply': {
      // Supply Pool de la misión (Part 6.2, 8.3.2): empieza en «supply», sube «supplyPerRound» cada ronda; en la última ronda no hay límite.
      const cost = supply(u, g.count), m = state.mission && missions.find(x => x.id === state.mission.id)?.[state.mission.size];
      const mine = state.groups.filter(x => x.owner === state.game.active && x.onTable && x.key !== g.key);
      const onTable = mine.reduce((t, x) => t + (supply(units.find(y => y.id === x.id), x.count) ?? 0), 0);
      const last = state.game.round >= state.game.rounds;
      const pool = m ? m.supply + (state.game.round - 1) * m.supplyPerRound : null;
      const available = pool === null ? state.game.players[state.game.active].supply : last ? 999 : Math.max(0, pool - onTable);
      title = '¿Te alcanza para entrar?';
      text = m ? (last ? `Es la última ronda: la misión deja entrar a todos sin límite. Tus ${g.count} ${name(u)} cuestan ${cost}.`
        : `En esta ronda la misión te deja tener hasta ${pool} de suministro en la mesa (empieza en ${m.supply} y sube ${m.supplyPerRound} cada ronda). Ya tienes ${onTable} en la mesa. Tus ${g.count} ${name(u)} cuestan ${cost}.`)
        : `Tus ${g.count} ${name(u)} necesitan ${cost} de suministro. Revisa cuánto te permite la misión esta ronda.`;
      fields = input('supply', 'suministro disponible antes de entrar (cámbialo si en la mesa hay otra cosa)', available, cost, 999);
      extra = available < cost ? `<p class="counter warn">No te alcanza: te faltan <strong>${cost - available}</strong>. Espera a otra ronda o a que se libere suministro.</p>`
        : `<p class="counter">Te quedarán <strong id="supply-left">${last ? 'sin límite' : available - cost}</strong></p>`;
      citation = 'Part 6.2 y 8.3.2 (Supply Pool y suministro disponible); carta de misión vía Data Disc; Part 8.5.5; Data Disc: ' + u.id; break;
    }
    case 'edge': title = 'Entra por tu orilla.'; text = 'Ponlos entrando por tu orilla de la mesa: la línea de tu color en la misión.'; extra = `<p class="counter">Te quedan <strong>${state.game.players[state.game.active].supply - supply(u, g.count)}</strong> de suministro después de entrar.</p>`; pic = 'coherencia'; citation = 'Part 8.5.5; carta de misión'; break;
    case 'leave': title = 'Separa a todo el grupo.'; text = 'Muévelo como siempre, pero todas las figuras deben quedar a más de 1 pulgada de los enemigos. La que no pueda, se pierde.'; pic = 'trabados'; fields = check('ready', 'Este grupo está trabado: a 1 pulgada o menos del enemigo.'); citation = 'Part 8.5.4'; break;
    case 'leave-warning': title = 'Ojo con lo que sigue.'; text = 'Después ya no podrá disparar ni cargar esta ronda, salvo que su suministro sea mayor que el de los enemigos de los que se separó.'; citation = 'Part 8.5.4'; break;
    case 'hold': title = 'Se quedan aquí.'; text = 'No hace nada. Ponle su fichita.'; break;
    case 'declare': title = 'Di a quién vas a cargar.'; text = 'Di a qué grupo(s) enemigo(s) vas a cargar. No necesitas verlos. Solo pueden cargar los grupos que caminan por el suelo.'; pic = 'carga'; citation = 'Part 8.7.7'; break;
    case 'charge-die': title = `Tira 1 dado y súmale ${speed(u, g.count)}.`; text = 'Esa es la distancia de la carga.'; fields = input('charge', '¿Qué salió en el dado?', a.charge, 1, 6) + button('Tirar por mí', 'data-roll="charge" data-dice="1" data-threshold="1"') + '<output id="roll-result" aria-live="polite"></output>'; pic = 'carga'; citation = 'Part 8.7.7; Part 5, Split Values'; break;
    case 'charge-result': title = `Puedes cargar hasta ${speed(u, g.count) + a.charge} pulgadas.`; text = 'Si la figura que guía llega a 1 pulgada o menos de todos los que dijiste, sin quedar pegada a otro enemigo que no dijiste, la carga funciona: muévela y acomoda al grupo lo más pegado posible al enemigo. Si no llega, no se mueve y su turno termina.'; pic = 'carga'; citation = 'Part 8.7.7'; fields = '<label>¿La figura que guía puede llegar?<select name="chargeResult" required><option value="">Compruébalo en la mesa</option><option value="yes">Sí, ya moví el grupo</option><option value="no">No llega; no lo muevo</option></select></label>'; break;
    case 'close': title = 'Acercarse es opcional.'; text = 'La figura que guía puede moverse hasta 3 pulgadas hacia el enemigo; acomoda al resto lo más pegado posible. Las que ya tocan base con base no se mueven.'; pic = 'trabados'; fields = check('ready', 'Este grupo está trabado: a 1 pulgada o menos del enemigo.'); citation = 'Part 8.8'; break;
    case 'fighters': title = '¿Cuántas figuras pueden pelear?'; text = 'Las figuras a 1 pulgada o menos del enemigo, más las que tocan base con base a una de esas: la fila de apoyo.'; fields = input('fighters', 'Cuenta solo las que pueden pelear', a.fighters ?? g.count, 1, g.count); pic = 'filas'; citation = 'Part 8.8'; break;
    case 'sight': title = `¿Tus ${name(u)} ven a los ${name(target)}?`; text = `Deben estar a ${w.range} pulgadas o menos. Traza una línea recta de base a base, sin un obstáculo grande en medio.`; fields = check('ready', 'Ya revisé la distancia y quién puede disparar.'); pic = 'vista'; citation = 'Part 8.7; Data Disc: ' + u.id; break;
    case 'dice': title = `Toma ${n.dice} dados.`; text = `${a.fighters ?? g.count} ${name(u)} × ${w.rateOfAttack} ataques = ${n.dice} dados.`; pic = 'dados'; citation = `Guion §§3–4; Part 8.7.5; Data Disc: ${u.id}`;
      extra = `<p class="counter"><strong>${n.dice}</strong> dados en tu mano</p>`;
      if (w.keywords.length) extra += `<p class="hint">Duda: decidan entre ustedes. Revisa la carta de ${esc(name(u))}: ${esc(w.keywords.map(k => language === 'en' ? k : es.terms[k] ?? k).join(', '))}. Estas reglas pueden cambiar los dados o el daño; el contador usa los números de la carta sin modificadores.</p>`;
      break;
    case 'hits': title = `Cada dado de ${w.hit.replace('+',' o más')} pega.`; text = 'Tíralos. Aparta esos; los demás se van.'; fields = dieField('¿Cuántos salieron buenos?', n.dice, 'hits', parseInt(w.hit)); pic = 'dados'; extra = `<p class="counter">Tiras <strong>${n.dice}</strong> dados</p>`; citation = `Part 8.7.5; Data Disc: ${u.id}`; break;
    case 'bonus': title = n.bonus ? 'Potenciación contra este grupo.' : 'Aquí no hay potenciación.'; citation = `Guion §3, paso 3; Part 8.7.5; Data Disc: ${u.id}, ${target.id}`; pic = 'dados';
      text = n.bonus ? `Tu arma tiene potenciación contra este tipo de figura. Tira 1 dado de 1 a 3: con un dado normal, 1–2 = 1, 3–4 = 2, 5–6 = 3. Ese número de balazos no se puede salvar.` : 'El arma no tiene potenciación contra este tipo de figura. Sigue con los balazos que pegaron.';
      extra = `<p class="counter">Quedan <strong>${n.hits}</strong> balazos que pegaron</p>`;
      if (n.bonus && n.hits) fields = input('bonus', '¿Qué salió al convertir el dado? (1 a 3)', a.bonus, 1, 3) + button('Tirar por mí', 'data-roll="bonus" data-dice="1" data-threshold="1"') + '<output id="roll-result" aria-live="polite"></output>';
      else if (!n.hits) text = 'Ningún dado pegó. No quedan balazos para salvar.';
      break;
    case 'armour': title = `${state.game.players[1 - state.game.active].name} tira armadura.`; text = target.stats.armour ? `Cada dado de ${target.stats.armour.replace('+',' o más')} detiene uno.` : 'Esta carta no tiene armadura: no detiene balazos aquí.'; citation = `Guion §3; Part 8.7.5; Data Disc: ${target.id}`;
      extra = `<p class="counter">Toma <strong>${n.armourDice}</strong> dados · ${n.unsaved} balazos no se pueden salvar</p>`;
      if (n.armourDice && target.stats.armour) fields = dieField('¿Cuántos detuvo la armadura?', n.armourDice, 'armour', parseInt(target.stats.armour));
      pic = 'dados'; break;
    case 'evade': title = '¿Se pueden esquivar?'; text = state.game.phase === 2 ? 'Revisa si una carta permite esquivar en cuerpo a cuerpo.' : 'Solo se esquiva si una carta lo permite, si el que recibe ya está peleando cuerpo a cuerpo, o si está en terreno alto y tú más abajo.'; citation = `Guion §§3–4; Part 8.7.5, 8.8; Data Disc: ${target.id}`;
      extra = `<p class="counter">Quedan <strong>${n.evadeDice + n.unsaved}</strong> balazos · ${n.unsaved} no se pueden salvar</p>`;
      if (target.stats.evade && n.evadeDice) fields = `<label>¿Se cumple alguna de esas condiciones?<select name="evadeAllowed" id="evade-allowed" required><option value="">Revisen en la mesa</option><option value="no">No: aquí no aplica esquivar</option><option value="yes">Sí: una regla lo permite</option></select></label><div id="evade-fields" hidden><p>Toma ${n.evadeDice} dados. Cada ${target.stats.evade.replace('+',' o más')} esquiva uno.</p>${dieField('¿Cuántos esquivó?', n.evadeDice, 'evade', parseInt(target.stats.evade))}</div>`;
      else text = target.stats.evade ? 'No quedan balazos que se puedan esquivar.' : 'Esta carta no tiene esquiva. Aquí no aplica.';
      pic = 'dados'; break;
    case 'damage': title = `${n.damage} de daño.`; text = `Cada balazo que quedó hace ${w.damage} de daño. Un ${unitName(target,es,language)} aguanta ${n.hp}.`;
      extra = `<p class="counter"><strong>${n.remaining}</strong> balazos × ${w.damage} = ${n.damage} de daño</p>`;
      text += state.game.phase === 2 ? ' Quita las figuras muertas empezando por las que no están peleando, luego las de apoyo y al final las del frente.' : (n.hp === 1 && w.damage === 1 ? ' Quita una figura por cada balazo.' : ' Aplica el daño y revisa las heridas que ya tenían en la mesa.') + ' Solo se quitan figuras que tus atacantes alcanzan a ver.';
      pic = state.game.phase === 2 ? 'bajas' : 'vista'; citation = `Guion §§3–4; Part 8.7.5, 8.8; Data Disc: ${target.id}`; break;
    case 'engaged': title = '¿Siguen pegados al enemigo?'; text = 'Si ya nadie queda a 1 pulgada del enemigo, el grupo deja de estar trabado.'; pic = 'trabados'; citation = 'Part 8.8'; break;
  }
  return `<div class="step-group">${portrait(u)}<div><strong>Tus ${g.count} ${esc(name(u))}</strong>${target ? `<small>Contra ${esc(name(target))}</small>` : ''}</div></div><p class="eyebrow">${esc(state.action)} · PASO ${state.step + 1} DE ${actionSteps(state.action).length}</p><h2>${esc(title)}</h2>${pic ? diagram(pic, ({coherencia:'Figura que guía y cadena de bases a 3 pulgadas',trabados:'Grupos a 1 pulgada o menos',vista:'Líneas de vista entre bases',carga:'Distancia de carga y llegada',filas:'Fila de pelea y de apoyo',bajas:'Orden de retirar las figuras',dados:'Dados buenos apartados y conversión de 1 a 3'})[pic]) : ''}<p>${esc(text)}</p>${extra}<form id="step-form" data-step="${key}">${fields}<button class="primary">${state.step === actionSteps(state.action).length - 1 ? 'Listo' : 'Ya está · Siguiente'}</button></form>${ref(citation)}`;
}
function score() {
  const g = state.game, i = g.step;
  const content = {
    0: ['¿Quién controla cada marcador?', 'Para cada marcador de la misión, suma el suministro de tus grupos que estén a 3 pulgadas o menos y lo vean. Gana quien sume más.', 'Part 8.9.1; inicio rápido, p. 8'],
    1: ['¿Cuántos puntos llevan?', 'Cada quien suma lo que diga la carta de misión. Anota el total de puntos de cada uno.', 'Part 8.9.2; carta de misión'],
    2: ['¿Se acaba la partida?', 'Se acaba si alguien ya no tiene nada en la mesa ni en reserva, o si fue la última ronda, según la misión.', 'Part 8.9.3; inicio rápido, p. 8'],
    4: ['Dejen lista la mesa.', 'Quita fichitas y marcadores, menos los de daño y los de misión. Voltea las cartas usadas.', 'Part 8.9.4–8.9.5'],
    5: ['¿Quién empieza la siguiente ronda?', 'El que va perdiendo en puntos. Si empatan, tiran un dado.', 'Guion §5; Part 8.9.6; inicio rápido, p. 8'],
  }[i];
  let fields = '', extra = '';
  if (i === 0) extra = diagram('marcador','Marcador con radio de 3 pulgadas y suma de suministro') + '<p class="hint">Duda: decidan entre ustedes. En empate, el reglamento (8.9.1) dice que nadie lo controla; el inicio rápido p. 8 dice otra cosa.</p>';
  if (i === 1) fields = g.players.map((p, j) => input(`points${j}`, `<span data-player-name>${esc(p.name)}</span>`, p.points, 0, 9999)).join('');
  if (i === 2) fields = g.round === g.rounds ? '<p>Esta es la última ronda indicada en la misión.</p>' : '<label>¿Alguien se quedó sin nada en mesa ni reserva?<select name="end" required><option value="">Revisen los dos</option><option value="no">No, seguimos jugando</option><option value="yes">Sí, se acaba</option></select></label>';
  if (i === 5) {
    if (g.players[0].points === g.players[1].points) fields = `<label>¿Quién ganó la tirada?<select name="tie" required><option value="">Tiren y elijan</option>${g.players.map((p,j)=>`<option data-player-name value="${j}">${esc(p.name)}</option>`).join('')}</select></label>`;
    else extra = `<p class="counter">Empieza <strong>${esc(g.players[g.players[0].points < g.players[1].points ? 0 : 1].name)}</strong></p>`;
  }
  return `<p class="eyebrow">PRIMERO ${esc(g.players[g.first].name)}</p><h2>${content[0]}</h2><p>${content[1]}</p>${extra}<form id="score-form">${fields}<button class="primary">${i === 5 ? 'Siguiente ronda' : 'Ya está · Siguiente'}</button></form>${ref(content[2])}`;
}
function body() {
  if (!state) return setup();
  const g = state.game;
  switch (state.screen) {
    case 'overview': return `<h2>${moment(g.phase)}.</h2><p>Cada ronda tiene 4 momentos: mover, atacar de lejos o cargar, pelear cuerpo a cuerpo y contar puntos.</p><p>${g.phase === 3 ? 'Lo hace primero quien tiene la ficha de primer jugador.' : 'Se van turnando: tú usas un grupo, luego el otro jugador usa un grupo. Cada grupo hace una sola cosa por momento.'}</p>${diagram(g.phase === 3 ? 'marcador' : ['coherencia','carga','filas'][g.phase], 'Vista desde arriba de las figuras en la mesa')}${button('Vamos paso a paso', 'data-next', true)}${ref('Guion §1; Part 8.2')}`;
    case 'turn': return `<p class="eyebrow">¿A QUIÉN LE TOCA?</p><h2 class="player-name" data-player-name>${esc(g.players[g.active].name)}</h2><p>${g.players[g.active].faction === 'terran' ? 'Terran · Los azules' : 'Zerg · Los morados'}</p>${diagram(g.phase === 2 ? 'filas' : 'trabados','Los grupos de ambos jugadores vistos desde arriba')}<p>${g.passed[1-g.active] ? 'El otro jugador ya pasó. Puedes terminar tus grupos.' : 'Elige un grupo y te digo qué sigue.'}</p>${button('Elegir mi grupo', 'data-next', true)}`;
    case 'groups': return groups();
    case 'count': return `${portrait(mine())}<h2>¿Cuántas figuras tiene este grupo?</h2><p>Cuenta tus ${esc(name(mine()))} que siguen en la mesa, o las que van a entrar.</p><form id="count-form">${input('count','Figuras de este grupo',group().count,1,Math.max(...mine().supplyByModels.map(x=>x.max)))}<button class="primary">Así está mi grupo</button></form>${ref('Data Disc: ' + mine().id)}`;
    case 'action': return actions();
    case 'target': return target();
    case 'weapon': return weapon();
    case 'steps': return stepContent();
    case 'done': return `<p class="eyebrow">GRUPO LISTO</p><h2>¡Listo!</h2><p>Tus ${esc(name(mine()))} ya hicieron lo suyo. Ponles una fichita al lado para acordarte.</p>${button('¿A quién le toca ahora?', 'data-next', true)}${ref('Guion §1; Part 8.2')}`;
    case 'pass': return `<h2>¿Ya no haces nada más aquí?</h2><p>El otro jugador termina sus grupos y siguen. El primero que pasa empieza el siguiente momento.</p><form id="pass-form">${g.phase === 2 ? check('ready', 'Ya no tengo grupos trabados que falten por pelear. Pelear es obligatorio.') : ''}<button class="primary">Sí, paso</button>${button('Seguir con mis grupos','data-cancel-pass')}</form>${ref('Guion §§1, 4; Part 8.2, 8.8')}`;
    case 'score': return score();
    case 'ended': return `<h2>Terminaron la partida.</h2>${g.players.map(p=>`<p class="counter">${esc(p.name)}: <strong>${p.points}</strong> puntos</p>`).join('')}<p>Revisen el resultado según la carta de misión.</p>${button('Empezar otra partida', 'data-reset')}${ref('Part 8.9; carta de misión')}`;
  }
}
function render() {
  const faction = state?.game.players[state.game.active].faction ?? 'terran';
  app.className = faction;
  app.innerHTML = `${top()}<section class="coach-panel">${body()}<p id="error" role="alert" tabindex="-1"></p></section><nav class="controls" aria-label="Controles del entrenador">${button('Atrás','data-back' + (history.length ? '' : ' disabled'))}${button('Ver carta','data-card')}${button('Paso','data-pass' + (!state || state.game.phase === 3 || state.game.stage !== 'activation' || state.screen === 'pass' ? ' disabled' : ''))}</nav>`;
  document.querySelector('#storage-notice').textContent = warning;
  document.querySelector('#storage-notice').hidden = !warning;
  handlePortraits(app);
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
  submit('#setup-form',d=>{ const m=missions.find(x=>x.id===d.get('mission'))??missions[0], size=d.get('size')==='standard'?'standard':'skirmish'; state=trainer({names:[d.get('terran'),d.get('zerg')],first:Number(d.get('first')),rounds:m[size].gameLength}); state.mission={id:m.id,size}; });
  submit('#count-form',d=>dispatch({type:'count',value:d.get('count')}));
  submit('#pass-form',()=>dispatch({type:'confirmPass'}));
  submit('#score-form',d=>dispatch({type:'score',points:[d.get('points0'),d.get('points1')],endGame:d.get('end')==='yes',tieWinner:d.get('tie')===null?undefined:Number(d.get('tie'))}));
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
  if(supplyInput) supplyInput.oninput=()=>{app.querySelector('#supply-left').textContent=Number(supplyInput.value)-supply(mine(),group().count);};
  app.querySelectorAll('[data-roll]').forEach(b=>b.onclick=()=>{
    const result=roll(Number(b.dataset.dice),Number(b.dataset.threshold));
    const value=b.dataset.roll==='bonus'?Math.ceil(result.faces[0]/2):b.dataset.roll==='charge'?result.faces[0]:result.good;
    app.querySelector(`input[name="${b.dataset.roll}"]`).value=value;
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
  await Promise.all(['coherencia','trabados','vista','carga','filas','bajas','marcador','dados'].map(async id=>{
    const response=await fetch(`img/diagramas/${id}.svg`);
    if(!response.ok) throw Error(id);
    const svg=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
    localizeCoach(svg.documentElement,'en');
    diagramImages[id]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
  }));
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
