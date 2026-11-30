import { PHASES, phaseItems } from './game.mjs';
import { GUIDE } from './guide.mjs';
export function card(u, es, phase) {
const state = { phase };
const t = value => es.terms[value] ?? value;
const escape = value => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const citation = text => `<small class="source">${escape(text)}</small>`;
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
return unitCard(u);
}
