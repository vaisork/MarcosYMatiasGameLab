import { PHASES, phaseItems } from './game.mjs';
import { escape as e, unitName, portrait } from './locale.mjs';

// Card text stays in Data Disc; explanations are a separate, cited reading aid.
export function card(u, es, phase, { language = 'es', glossary = [], glossaryEs = {}, tips = {} } = {}) {
  const l = (spanish, english) => language === 'en' ? english : spanish;
  const t = value => language === 'en' ? value : es.terms[value] ?? value;
  const local = es.units[u.id];
  const phaseIcon = p => ({Movement:'➜', Assault:'◎', Combat:'⚔', Scoring:'◆', Any:'✦'})[p];
  const source = text => `<details class="reference"><summary>${l('¿De dónde sale esto?', 'Source')}</summary><p>${e(text)}</p></details>`;
  const kind = value => value.split(' · ').map(t).join(' · ');
  function keywords(text) {
    const entries = glossary.filter(g => ['keyword','status'].includes(g.category) && g.matches.some(m =>
      new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}S?\\b`, 'i').test(text)));
    const unknown = [...new Set(text.match(/\b[A-Z][A-Z-]+(?: [A-Z][A-Z-]+)*\b/g) ?? [])]
      .filter(word => !['CP','BM','X','Y'].includes(word) && !entries.some(g => g.matches.some(m => word.includes(m.toUpperCase()))));
    return entries.map(g => `<div class="keyword"><b>${e(language === 'en' ? g.term : glossaryEs[g.id]?.[0] ?? l('Término de carta','Card term'))}</b><p>${e(language === 'en' ? g.definition : glossaryEs[g.id]?.[1] ?? `Duda: revisar reglamento ${g.rulesRef}.`)}</p>${source(`Data Disc · glossary.json → ${g.id}; ${g.rulesRef}`)}</div>`).join('') +
      unknown.map(() => `<p class="hint">${l('Duda: revisar reglamento Part 11 y el texto de carta.', 'Unclear: check Core Rules Part 11 and the card text.')}</p>`).join('');
  }
  function weapon(w) {
    const range = typeof w.range === 'number' ? `${w.range}″` : t(w.range);
    return `<section class="weapon entry"><h3><span aria-hidden="true">${phaseIcon(w.phase)}</span> ${e(t(w.name))}</h3><p class="kind">${e(t(w.phase))} · ${e(t(w.target))}</p>
      <div class="weapon-values">${[[l('Alcance','Range'),range],[l('Dados por figura','RoA'),w.rateOfAttack],[l('Pega con','Hit'),w.hit],[l('Daño','Damage'),w.damage]].map(([label,value])=>`<span>${label}<b>${e(value)}</b></span>`).join('')}</div>
      <p>${l('Potenciación contra','Surge Type')}: ${e(w.surgeType.map(t).join(', ') || '—')} · ${l('Dado','S Dice')}: ${e(w.surgeDice)}</p>
      ${w.keywords.map(k => `<p class="kind">${e(t(k))}</p>${keywords(k)}`).join('')}</section>`;
  }
  function ability(a, translated, upgrade = false) {
    const cost = a.kind?.match(/(?:\d+|X) (?:CP|BM)/)?.[0];
    const costText = cost ? `${cost}${cost.endsWith('CP') ? l(' · puntos de mando',' · Command Points') : l(' · biomasa',' · Biomass')}` : l('Sin coste de recurso indicado en la carta.', 'No resource cost listed on the card.');
    const tip = tips[a.name]?.[language] ?? l('Sigue las condiciones y distancias del texto de carta. Duda: revisar reglamento Part 10 antes de aplicar una interacción no explicada.', 'Follow the card conditions and distances. Unclear: check Core Rules Part 10 before applying an unexplained interaction.');
    return `<section class="ability entry"><h3>${e(t(a.name))}</h3><p class="kind">${phaseIcon(a.phase)} ${e(t(a.phase))}${a.kind ? ` · ${e(kind(a.kind))}` : ''}</p>
      <p class="card-text">${e(language === 'en' ? a.text : translated)}</p>
      <div class="plain-language"><h4>${l('En la mesa · cuándo te sirve','On the table · when to use it')}</h4><p>${e(tip)}</p><p><b>${l('Coste','Cost')}:</b> ${e(costText)}</p>${upgrade ? `<p>${l('Mejora opcional: no aplicada al entrenador.', 'Optional upgrade: not applied to the coach.')}</p>` : ''}</div>
      ${keywords(`${a.text} ${a.kind ?? ''}`)}${source(`Data Disc · units.json → ${u.id} → ${a.name}; Part 10`)}</section>`;
  }
  const relevant = phaseItems(u, PHASES[phase]);
  const stats = [[l('Velocidad','Speed'),u.stats.speed ?? '—'],[l('Armadura','Armour'),u.stats.armour ?? '—'],[l('Vida','HP'),u.stats.hitPoints ?? '—'],[l('Suministro','Supply'),u.compositions?.[0]?.supply ?? u.supplyByModels?.at(-1)?.supply ?? '—']];
  return `<details class="unit digital-card ${u.race}" data-unit="${u.id}"><summary>${e(unitName(u,es,language))}<small>${l('Carta de tu figura','Your model’s card')}</small></summary>
    <div class="card-hero">${portrait(u,es,language,true)}<div><p class="eyebrow">${u.race === 'terran' ? 'TERRAN' : 'ZERG'}</p><h2>${e(unitName(u,es,language))}</h2><p>${e([...u.factionTags,...u.combatTags].map(t).join(' · '))}</p></div></div>
    <div class="unit-body"><dl class="stat-tokens">${stats.map(([label,value])=>`<div><dt>${label}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>
      <p class="tags">${l('Esquiva','Evade')}: ${e(u.stats.evade ?? '—')} · ${l('Tamaño','Size')}: ${e(u.stats.size ?? '—')} · ${l('Base','Base')}: ${e(u.base)} · ${l('Escudo','Shield')}: ${e(u.stats.shield ?? '—')} · ${e(t(u.combatRole))}${u.unique ? l(' · Única',' · Unique') : ''}${u.summoned ? l(' · Invocada',' · Summoned') : ''}</p>
      <p>${l('Suministro por figuras','Supply by model count')}: ${u.supplyByModels.map(s=>`${s.min===s.max?s.min:`${s.min}–${s.max}`} → ${s.supply}`).join(' · ')}</p>
      <h3>${l('En este momento','This Phase')} · ${e(t(PHASES[phase]))}</h3>
      ${relevant.weapons.map(weapon).join('')}${relevant.abilities.map(a=>ability(a,local.abilities[a.name])).join('')}
      ${!relevant.weapons.length && !relevant.abilities.length ? `<p>${l('Sin armas ni habilidades de carta para este momento. Sigue las acciones del entrenador.', 'No card weapons or abilities for this Phase. Follow the coach actions.')}</p>` : ''}
      <details><summary>${l('Ficha completa y mejoras','Full card and upgrades')}</summary>
      <p>${l('Opciones al crear el ejército','Army building options')}: ${u.compositions.map(c=>`${c.models} ${l('figuras','models')} / ${c.minerals} ${l('minerales','minerals')} / ${c.supply} ${l('suministro','Supply')}`).join('; ') || l('Invocada; no se recluta.','Summoned; not recruited.')}</p>
      <h3>${l('Todas las armas','All weapons')}</h3>${u.weapons.map(weapon).join('') || `<p>${l('Sin armas.','No weapons.')}</p>`}
      <h3>${l('Todas las habilidades','All abilities')}</h3>${u.abilities.map(a=>ability(a,local.abilities[a.name])).join('')}
      ${u.upgrades.length ? `<details><summary>${l('Mejoras opcionales · No aplicadas','Optional upgrades · Not applied')}</summary><p>${l('Se compran al crear el ejército. Los costes siguen el orden de las composiciones de arriba. Una mejora de especialista se asigna a una sola figura.', 'Buy these when building your army. Costs follow the composition order above. A Specialist upgrade goes to one designated model.')}</p>${source('Part 5.2, 9.1.7')}${u.upgrades.map(up=>`<section class="upgrade"><h3>${e(t(up.name))}</h3><p>${up.cost.join(' / ')} ${l('minerales','minerals')}${up.specialist ? l(' · Especialista',' · Specialist') : ''}</p>${up.replaces ? `<p>${l('Sustituye','Replaces')}: ${e(t(up.replaces))}</p>` : ''}${up.text ? ability(up,local.upgrades[up.name],true) : ''}${up.weapon ? weapon(up.weapon) : ''}</section>`).join('')}</details>` : ''}
      </details>${source(`Data Disc · units.json → ${u.id} · ${es.meta.dataVersion}; Phase Boxes: Part 5.1.9; Part 10.2`)}</div></details>`;
}
