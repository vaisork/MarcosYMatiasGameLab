import { STARTER_IDS, PHASES, newGame, advance, pass, phaseItems, loadGame, saveGame } from './game.mjs';
import { GUIDE } from './guide.mjs';
const app = document.querySelector('#app');
const notice = document.querySelector('#storage-notice');
const escape = value => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let units, es, state, storage, faction = 'all';
const t = value => es.terms[value] ?? value;
const citation = text => `<small class="source">${escape(text)}</small>`;
const playerName = i => `${state.players[i].name} · ${state.players[i].faction === 'terran' ? 'Terran' : 'Zerg'}`;
function warn(text) { notice.textContent = text; notice.hidden = !text; }
function persist() { warn(saveGame(storage, state)); }
function options(prompt) {
  return `<option value="">${escape(prompt)}</option>` + state.players.map((p, i) => `<option value="${i}">${escape(playerName(i))}</option>`).join('');
}
function setup() {
  app.innerHTML = `<section class="panel setup"><p class="eyebrow">UNA MESA · DOS JUGADORES</p><h2>Preparen su primera ronda.</h2>
    <p class="muted">Elige los lados y sigue la partida aquí. Las fichas y el progreso quedan en este navegador.</p>
    <form id="setup"><div class="form-grid">
      <label>Nombre del jugador 1<input name="one" maxlength="40" value="Jugador 1" required autocomplete="off"></label>
      <label>Nombre del jugador 2<input name="two" maxlength="40" value="Jugador 2" required autocomplete="off"></label>
      <label>Lado del jugador 1<select name="faction"><option value="terran">Terran · Azul</option><option value="zerg">Zerg · Morado</option></select></label>
      <label>Rondas según la misión<input name="rounds" type="number" min="1" max="5" step="1" value="5" required></label>
      <label>Marcador de primer jugador<select name="first" required><option value="">Asignar tras la tirada</option><option value="0">Jugador 1</option><option value="1">Jugador 2</option></select></label>
    </div><p class="hint">El jugador 2 lleva el otro lado. Hagan una tirada enfrentada (Roll-Off): 2D6 por jugador; repitan empates. El ganador asigna el marcador de primer jugador a cualquiera de los dos.</p>
    ${citation('Inicio rápido, p. 3, 6; Part 3.2, 8.1, 8.2.2')}
    <button class="primary" type="submit">Comenzar partida</button></form></section>`;
  document.querySelector('#setup').addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.target);
    state = newGame({ names: [data.get('one'), data.get('two')], faction: data.get('faction'), first: Number(data.get('first')), rounds: Number(data.get('rounds')) });
    persist(); render();
  });
}
function weapon(w) {
  const range = typeof w.range === 'number' ? `${w.range}″` : t(w.range);
  return `<div class="entry"><h3>${escape(t(w.name))}</h3><p class="kind">${escape(t(w.phase))}</p>
    <p class="weapon-stats">Alcance (RNG) <b>${escape(range)}</b> · Objetivo (Target) <b>${escape(t(w.target))}</b><br>
    Ataques (RoA) <b>${escape(w.rateOfAttack)}</b> · Impactar (Hit) <b>${escape(w.hit)}</b> · Daño (DMG) <b>${escape(w.damage)}</b><br>
    Potenciación (Surge Type): ${escape(w.surgeType.map(t).join(', ') || '—')} · Dados (S Dice): ${escape(w.surgeDice)}</p>
    ${w.keywords.length ? `<p>${escape(w.keywords.map(t).join(' · '))}</p>` : ''}</div>`;
}
function kind(value) {
  return value.split(' · ').map(part => t(part)).join(' · ');
}
function ability(a, text) {
  return `<div class="entry"><h3>${escape(t(a.name))}</h3><p class="kind">${escape(kind(a.kind))} · ${escape(t(a.phase))}</p><p>${escape(text)}</p></div>`;
}
function unitCard(u) {
  const local = es.units[u.id];
  const relevant = phaseItems(u, PHASES[state.phase]);
  const stats = [['Velocidad (Speed)', u.stats.speed], ['Armadura (Armour)', u.stats.armour], ['Evasión (Evade)', u.stats.evade], ['Vida (HP)', u.stats.hitPoints], ['Escudo (Shield)', u.stats.shield], ['Tamaño (Size)', u.stats.size]];
  const source = `Data Disc · units.json → ${u.id} · ${es.meta.dataVersion}`;
  return `<details class="unit ${u.race}" data-unit="${u.id}"><summary>${escape(local.name)}<small>${u.summoned ? 'Invocada · ' : ''}${u.unique ? 'Única · ' : ''}${relevant.weapons.length} armas · ${relevant.abilities.length} habilidades en esta fase</small></summary>
  <div class="unit-body"><p class="tags">${escape([...u.factionTags, ...u.combatTags].map(t).join(' · '))}<br>Peana (Base): ${escape(u.base)}${u.armySlot ? ` · ${escape(t(u.armySlot))}` : ''} · ${escape(t(u.combatRole))}</p>
  <dl class="stats">${stats.map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
  <p class="hint">Supply por miniaturas: ${u.supplyByModels.map(s => `${s.min === s.max ? s.min : `${s.min}–${s.max}`} → ${s.supply}`).join(' · ')}.</p>
  <h3>En ${escape(GUIDE[state.phase].title.toLowerCase())}</h3>
  ${relevant.weapons.map(weapon).join('')}${relevant.abilities.map(a => ability(a, local.abilities[a.name])).join('')}
  ${!relevant.weapons.length && !relevant.abilities.length ? '<p class="hint">Sin armas ni habilidades de carta para esta fase. Consulta las acciones de la guía.</p>' : ''}
  ${citation(`${source}; Phase Boxes: inicio rápido, p. 4 / Part 5.1.9. Activas: Part 10.2.`)}
  <details><summary>Ficha completa y mejoras</summary>
    ${u.compositions.length ? `<p class="hint">Opciones de composición (no cantidades de la caja): ${u.compositions.map(c => `${c.models} miniaturas / ${c.minerals} minerales / ${c.supply} Supply`).join('; ')}.</p>` : '<p class="hint">Unidad invocada; sin opción de reclutamiento en estos datos.</p>'}
    <h3>Todas las armas</h3>${u.weapons.map(weapon).join('') || '<p class="hint">Sin armas en la ficha.</p>'}
    <h3>Todas las habilidades</h3>${u.abilities.map(a => ability(a, local.abilities[a.name])).join('')}
    ${u.upgrades.length ? `<details><summary>Mejoras opcionales · No aplicadas</summary><p class="hint">Se compran al crear el ejército. Los costes siguen el orden de las composiciones de arriba. Una mejora de Especialista (SPECIALIST) se asigna solo a una miniatura designada.</p>${citation('Inicio rápido, p. 4; Part 5.2, 9.1.7')}${u.upgrades.map(up => `<div class="entry"><h3>${escape(t(up.name))}</h3><p class="kind">${escape(t(up.phase))} · ${up.kind ? escape(kind(up.kind)) + ' · ' : ''}${up.cost.join(' / ')} minerales${up.specialist ? ' · Especialista (SPECIALIST)' : ''}</p>${up.replaces ? `<p>Sustituye: ${escape(t(up.replaces))}.</p>` : ''}${up.text ? `<p>${escape(local.upgrades[up.name])}</p>` : ''}${up.weapon ? weapon(up.weapon) : ''}</div>`).join('')}</details>` : ''}
    ${citation(source)}
  </details></div></details>`;
}
function guidePanel() {
  const g = GUIDE[state.phase];
  let title = g.title, body = '', turn = '', controls = '';
  if (state.stage === 'ended') {
    title = 'Partida finalizada';
    body = `<p>Revisen el resultado según la misión. Si terminó por límite de rondas, gana quien tenga más VP; a igualdad, aplica el desempate de la misión. Sin desempate definido, es un empate.</p>${citation('Inicio rápido, p. 8; Part 8.9.3, 8.10')}`;
    turn = 'Resultado conservado en este navegador';
  } else if (state.stage === 'start') {
    title = 'Preparar movimiento';
    turn = `Efectos de inicio: primero ${playerName(state.first)}`;
    body = `<p>Resuelvan los efectos de inicio de ronda. Después comprueben el Supply disponible de ambos jugadores y actualicen los contadores.</p>
      <p class="hint">Ronda 1: usa el suministro inicial de la misión. En rondas posteriores, aumenta la reserva por la escalada de la misión. En la última ronda la reserva es ilimitada. Disponible = reserva − Supply de unidades en mesa.</p>${citation('Inicio rápido, p. 5–6; Part 8.3.1–8.3.2, 8.4')}`;
  } else if (state.stage === 'choose') {
    title = `Preparar ${g.title.toLowerCase()}`;
    turn = `Decide quién empieza: ${playerName(state.first)}`;
    body = `<p>Quien tiene el marcador de primer jugador elige quién activa primero en esta fase.</p>${citation('Inicio rápido, p. 6; Part 8.2')}`;
    controls = `<label>Primer jugador en actuar<select id="starter">${options('Seleccionar jugador')}</select></label>`;
  } else if (state.stage === 'activation') {
    turn = `Activa una unidad: ${playerName(state.active)}`;
    body = `<p>${escape(g.summary)}</p>${citation(g.ref)}`;
    if (state.passed.some(Boolean)) body += `<p class="hint">${escape(playerName(state.passed[0] ? 0 : 1))} ya pasó. Continúa hasta terminar tus activaciones.</p>`;
    if (state.phase === 2) controls = '<label><span><input id="can-pass" type="checkbox" style="width:auto;min-height:auto"> Ya no tengo unidades trabadas elegibles sin activar.</span></label>';
  } else {
    const step = g.steps[state.step];
    title = step[0];
    turn = state.step === 1 ? 'Puntúan ambos jugadores simultáneamente' : state.step === 5 ? 'Determinen la iniciativa de la próxima ronda' : `Ambos jugadores · primero ${playerName(state.first)}`;
    body = `<p class="step-label">Paso ${state.step + 1} de 6</p><p>${escape(step[1])}</p>${citation(step[2])}`;
    if (state.step === 2 && state.round < state.rounds) controls = '<label>Comprobación en mesa<select id="end-game"><option value="">Seleccionar resultado</option><option value="continue">La partida continúa</option><option value="end">Se cumple una condición de final</option></select></label>';
    if (state.step === 2 && state.round === state.rounds) body += '<p class="hint">Última ronda: el siguiente paso finaliza la partida.</p>';
    if (state.step === 5) {
      const [a,b] = state.players.map(p => p.points);
      if (a === b) controls = `<label>Ganador de la tirada de desempate<select id="tie-winner">${options('Registrar ganador')}</select></label>`;
      else body += `<p class="hint">Recibe el marcador: ${escape(playerName(a < b ? 0 : 1))}.</p>`;
    }
  }
  return `<section class="panel ${state.stage === 'ended' ? 'finished' : ''}" aria-labelledby="guide-heading"><p class="eyebrow">GUÍA DE PARTIDA / ${String(state.phase + 1).padStart(2, '0')}</p><h2 id="guide-heading" tabindex="-1">${escape(title)}</h2><p class="turn" role="status">${escape(turn)}</p>${body}${controls}
    ${state.stage !== 'ended' ? `<div class="actions"><button id="next" class="primary" ${state.stage === 'choose' || documentRequiresChoice() ? 'disabled' : ''}>Siguiente paso</button>${state.stage === 'activation' ? `<button id="pass" ${state.phase === 2 ? 'disabled' : ''}>Pasar</button>` : ''}</div>` : ''}
    ${state.phase < 3 && state.stage !== 'ended' ? `<div class="rules"><details><summary>Turnos y pasar</summary><p>«Siguiente paso» cede el turno tras una activación. «Pasar» renuncia a las activaciones restantes de esta fase. El primero en pasar recibe la iniciativa para la siguiente fase. En Combate solo puedes pasar cuando no queden unidades trabadas elegibles sin activar.</p>${citation('Inicio rápido, p. 6, 8; Part 8.2.1, 8.8')}</details><h3>Cómo resolver esta fase</h3>${g.steps.map(([heading, text, ref]) => `<details><summary>${escape(heading)}</summary><p>${escape(text)}</p>${citation(ref)}</details>`).join('')}</div>` : ''}
  </section>`;
}
function documentRequiresChoice() {
  return state.stage === 'scoring' && ((state.step === 2 && state.round < state.rounds) || (state.step === 5 && state.players[0].points === state.players[1].points));
}
function render() {
  const open = [...document.querySelectorAll('[data-unit][open]')].map(el => el.dataset.unit);
  app.innerHTML = `<div class="roundbar"><p><strong>Ronda ${state.round}</strong> <span class="muted">/ ${state.rounds}</span></p><button id="reset">Nueva partida</button></div>
    <section class="scoreboard" aria-label="Jugadores y contadores">${state.players.map((p, i) => `<article class="player ${p.faction}"><span class="faction">${p.faction === 'terran' ? 'TERRAN' : 'ZERG'}${state.first === i ? ' · INICIATIVA' : ''}</span><h2>${escape(p.name)}</h2><div class="counters"><label>Supply disponible${state.round === state.rounds ? '<input value="∞" disabled aria-label="Supply ilimitado en la última ronda">' : `<input type="number" min="0" step="1" data-player="${i}" data-counter="supply" value="${p.supply}">`}</label><label>Puntos (VP)<input type="number" min="0" step="1" data-player="${i}" data-counter="points" value="${p.points}"></label></div></article>`).join('')}</section>
    <p class="hint">Contadores manuales según la misión y la mesa. Supply: Part 8.3.2 · VP: Part 8.9.2.</p>
    <ol class="phase-nav" aria-label="Secuencia de fases">${GUIDE.map((g,i) => `<li ${i === state.phase ? 'class="current" aria-current="step"' : ''}><b>0${i + 1}</b>${escape(g.title)}<span class="sr-only"> (${g.original})</span></li>`).join('')}</ol>
    <div class="layout">${guidePanel()}<section aria-label="Fichas del starter"><div class="catalogue-head"><h2>Tu referencia</h2><div class="filters" role="group" aria-label="Filtrar fichas">${[['all','Todas'],['terran','Terran'],['zerg','Zerg']].map(([id,name]) => `<button data-filter="${id}" aria-pressed="${faction === id}">${name}</button>`).join('')}</div></div>
    <p class="hint">Armas y habilidades por fase. Abre una ficha para consultar sus condiciones; las mejoras opcionales no se aplican automáticamente.</p>
    <details><summary>Cuándo usar las habilidades</summary><p class="hint">Activas (Active): solo durante la activación de la unidad, antes o después de su acción, una vez por ronda salvo Repetible (Repeatable). Pasivas (Passive): mientras esté en mesa y se cumplan sus condiciones. Reacciones (Reaction): en su desencadenante exacto, una por jugador y activación; cada reacción con nombre, una vez por unidad y ronda salvo excepción. Fuera de una activación, solo se permite una reacción por fase, si esa unidad aún no la usó en la ronda; ante el mismo desencadenante, resuelve primero quien tiene el marcador de primer jugador. Estar en Reservas impide usar habilidades salvo permiso expreso.</p><p class="hint">CP: puntos de mando (Command Points) · BM: biomasa (Biomass). Las cartas tácticas y de facción pueden agotarse para generar el recurso de su facción o usar su habilidad.</p>${citation('Inicio rápido, p. 5; Part 10.2–10.5.1; FAQ, p. 5 (reacciones fuera de activación)')}<p class="hint">Un guion (—) conserva el valor nulo de la carta. La velocidad dividida usa el segundo valor solo con una miniatura.</p>${citation('Inicio rápido, p. 3–4; Part 3.4, 5.1.2')}</details>
    <div id="cards">${units.filter(u => faction === 'all' || u.race === faction).map(unitCard).join('')}</div></section></div>`;
  for (const id of open) document.querySelector(`[data-unit="${id}"]`)?.setAttribute('open', '');
  document.querySelector('#reset').onclick = () => {
    if (confirm('¿Iniciar otra partida? Se sustituirá el progreso guardado de esta partida.')) { state = null; setup(); }
  };
  document.querySelectorAll('[data-counter]').forEach(input => input.onchange = () => {
    const value = Number(input.value);
    if (input.value === '' || !Number.isSafeInteger(value) || value < 0) { input.value = state.players[input.dataset.player][input.dataset.counter]; return; }
    state.players[input.dataset.player][input.dataset.counter] = value;
    persist();
    if (state.stage === 'scoring' && state.step === 5) render();
  });
  document.querySelectorAll('[data-filter]').forEach(button => button.onclick = () => {
    faction = button.dataset.filter; render(); document.querySelector(`[data-filter="${faction}"]`).focus();
  });
  for (const id of ['starter', 'tie-winner', 'end-game']) {
    const field = document.getElementById(id);
    if (field) field.onchange = () => { document.querySelector('#next').disabled = field.value === ''; };
  }
  const canPass = document.querySelector('#can-pass');
  if (canPass) canPass.onchange = () => { document.querySelector('#pass').disabled = !canPass.checked; };
  const next = document.querySelector('#next');
  if (next) next.onclick = () => {
    const selected = id => { const el = document.getElementById(id); return el && el.value !== '' ? Number(el.value) : undefined; };
    state = advance(state, { starter: selected('starter'), tieWinner: selected('tie-winner'), endGame: document.querySelector('#end-game')?.value === 'end' });
    persist(); render(); document.querySelector('#guide-heading').focus({ preventScroll: true });
  };
  const passButton = document.querySelector('#pass');
  if (passButton) passButton.onclick = () => { state = pass(state); persist(); render(); document.querySelector('#guide-heading').focus({ preventScroll: true }); };
}
try {
  const fetchJSON = async path => { const response = await fetch(path); if (!response.ok) throw new Error(path); return response.json(); };
  const [data, translations] = await Promise.all([fetchJSON('data/units.json'), fetchJSON('data/es.json')]);
  es = translations;
  units = STARTER_IDS.map(id => data.data.find(u => u.id === id));
  if (units.some(u => !u || !es.units[u.id]) || data.meta.dataVersion !== es.meta.dataVersion) throw new Error('Datos incompatibles');
  document.querySelector('#legal').textContent = data.meta.legal;
  try { storage = window.localStorage; } catch { /* loadGame/saveGame also catch inaccessible storage. */ }
  const saved = loadGame(storage);
  state = saved.state;
  warn(saved.warning);
  if (state) render(); else setup();
} catch {
  app.innerHTML = '<section class="panel"><h2>No se pudo cargar la guía</h2><p>Comprueba que los archivos de datos estén disponibles y vuelve a cargar la página. Abre la app desde un servidor web local, no como archivo suelto.</p><button onclick="location.reload()">Reintentar</button></section>';
}
