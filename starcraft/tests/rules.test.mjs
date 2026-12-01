import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as trainerModule from '../trainer.mjs';
import * as game from '../game.mjs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const units = JSON.parse(read('../data/units.json')).data;
const missions = JSON.parse(read('../data/missions.json')).data;
const u = id => units.find(x => x.id === id);
const step = (s, type, values = {}) => trainerModule.transition(s, {type, ...values}, units, missions);
const start = () => step(step(trainerModule.trainer(), 'next'), 'starter', {value:0});
// Render the actual presentation functions without launching a second browser.
const source = read('../coach.mjs').replace(/^import .*;\n/gm, '').split('\ntry {\n  const read=')[0];
const view = vm.runInNewContext(source + '\n({set(s,u,m,e,me){state=s;units=u;missions=m;es=e;missionsEs=me;},body,stepContent,score})', {
  ...trainerModule, ...game, document:{querySelector:()=>({})}, unitName:u=>u.name, unitPortrait:()=>'',
});
function render(s) {
  view.set(s, units, missions, JSON.parse(read('../data/es.json')), JSON.parse(read('../data/missions-es.json')));
  return view.body();
}
function action(action, phase=0) {
  const s = start(); s.game.phase=phase;
  s.groups=[{key:0,id:'marine',owner:0,count:6,used:false,onTable:true}];
  s.selected=0;s.action=action;s.screen='steps';s.target=['Disparar','Pelear'].includes(action)?'zergling':null;
  return s;
}
test('#1: todos los impactos potenciados pueden esquivarse, también en combate con permiso',()=>{
  for (const w of u('marine').weapons) {
    const weapon={...w,surgeType:['Light'],surgeDice:'D3'};
    const n=trainerModule.attackNumbers(u('marine'),u('zergling'),weapon,6,{hits:2,bonus:3,evadeAllowed:true,evade:2});
    assert.equal(n.armourDice,0);assert.equal(n.evadeDice,2);assert.equal(n.damage,0);
  }
  const s=action('Disparar',1);s.step=5;s.answers={hits:2,bonus:2};
  assert.match(render(s),/Toma 2 dados/);assert.match(render(s),/incluidos 2 potenciados/);
});
test('#2: el titular elige cualquiera de los jugadores en cada fase y el guardado conserva la elección',()=>{
  let s=trainerModule.trainer();
  for(let phase=0;phase<3;phase++) {
    s=step(s,'next');assert.equal(s.screen,'choose');assert.equal(s.game.stage,'choose');
    assert.equal(trainerModule.validTrainer(s,units),true);assert.match(render(s),/data-starter="1"/);
    s=step(s,'starter',{value:1-s.game.first});assert.equal(s.game.active,1-s.game.first);
    s=step(step(s,'pass'),'confirmPass');s=step(step(s,'pass'),'confirmPass');
  }
  assert.equal(s.game.phase,3);
});
test('#3: entrar explica velocidad, coherencia y zona de influencia',()=>{
  const s=action('Entrar al campo');s.step=1;
  assert.match(render(s),/hasta 4 pulgadas/);assert.match(render(s),/toda su base dentro de 3 pulgadas/);
  assert.match(render(s),/no pueden entrar ahí/);assert.match(render(s),/6 pulgadas desde su orilla/);
  assert.match(render(s),/Parte 8.5.5, 8.3.3/);
});
test('#4: tope duro calculado desde la misión; bajas liberan suministro incluso en grupos ya usados',()=>{
  let s=action('Entrar al campo');s.groups[0].onTable=false;s.mission={id:'hold',size:'skirmish'};
  const pool=trainerModule.deploymentSupply(s,units,missions).pool;
  s.groups.push({key:1,id:'marine',owner:0,count:9,onTable:true,used:true});
  // Fill the real pool using separate groups, without changing mission data.
  for(let i=2;trainerModule.deploymentSupply(s,units,missions).available>0;i++) s.groups.push({key:i,id:'marine',owner:0,count:6,onTable:true,used:true});
  assert.ok(pool>0);assert.throws(()=>step(s,'next'),/No te alcanza/);
  assert.throws(()=>step(s,'supply',{value:999}),/se calcula/);
  assert.match(render(s),/class="primary" disabled/);
  s=step(s,'casualties',{key:1,value:0});
  assert.equal(s.groups[1].onTable,false);assert.equal(trainerModule.validTrainer(s,units),true);
  assert.throws(()=>step(s,'group',{key:1}),/destruido/);
  s=step(step(s,'next'),'next');assert.equal(s.groups[0].onTable,true);
  assert.equal(s.screen,'done');
  const last=action('Entrar al campo');last.groups[0].onTable=false;last.mission={id:'hold',size:'skirmish'};last.game.round=last.game.rounds;
  assert.equal(step(step(last,'next'),'next').groups[0].onTable,true);
});
test('#5–6: disparo restringe trabados y cuenta solo tiradores con vista y alcance',()=>{
  let s=action('Disparar',1);
  assert.match(render(s),/Si tu grupo no está trabado/);assert.match(render(s),/solo dispara a los enemigos con los que está trabado/);
  assert.match(render(s),/name="fighters"/);
  s=step(s,'answer',{values:{fighters:2}});s=step(s,'next');
  assert.match(render(s),/Toma 4 dados/);
  assert.throws(()=>step(s,'answer',{values:{fighters:7}}),/entre 1 y 6/);   // más tiradores que figuras del grupo se rechaza al escribir
});
test('#9 y #10: Antiesquiva y arma voluminosa se explican en la pantalla de ataque',()=>{
  let s=action('Disparar',1);s.dice='app';s.groups[0].id='raynor';s.groups[0].count=1;s.target='zergling';s.weapon=1;s.step=5;s.answers={hits:1};
  assert.match(render(s),/Cada 6\+ esquiva uno/);assert.match(render(s),/data-threshold="6"/);
  s=action('Disparar',1);s.groups[0].id='raynor';s.groups[0].count=1;s.target='zergling';s.weapon=0;s.step=0;
  assert.match(render(s),/arma es voluminosa/);
});
test('#7: el entrenador deja anotar D6 y D3+1',()=>{
  let s=action('Disparar',1);s.dice='app';s.groups[0].id='marine';s.groups[0].count=6;s.target='zergling';s.weapon=0;s.step=3;s.answers={hits:2};
  let html=render(s);assert.match(html,/name="bonus"[^>]*max="3"/);
  const raynorUnit=u('raynor'), original=raynorUnit.weapons;
  raynorUnit.weapons=[structuredClone(raynorUnit.upgrades.find(x=>x.name==='C-14 Rifle').weapon)];
  s=action('Disparar',1);s.dice='app';s.groups[0].id='raynor';s.groups[0].count=1;s.target='zergling';s.weapon=0;s.step=3;s.answers={hits:2};
  html=render(s);assert.match(html,/max="4"/);assert.match(html,/data-roll="bonus31"/);raynorUnit.weapons=original;
});
const scoring = (index=0) => { const s=start();Object.assign(s.game,{phase:3,stage:'scoring',step:index});s.screen='score';return s; };
test('#7: control persistente, coherencia, elevación, suministro cero y discrepancia documentada',()=>{
  const html=render(scoring());
  for(const text of ['sin volar ni estar enterrado','mismo piso','suministro 0','conserva su dueño anterior','inicio rápido','nadie lo controla']) assert.ok(html.includes(text),text);
});
test('#8: puntos por suministro, misión activa y reservas destruidas al inicio de la puntuación final',()=>{
  const s=scoring(1);s.mission={id:'hold',size:'skirmish'};
  assert.match(render(s),/Desde la ronda 2/);assert.match(render(s),/cada punto de suministro/);
  assert.doesNotMatch(render(s),/¡Última ronda!/);
  s.game.round=s.game.rounds;s.game.step=0;assert.match(render(s),/Al empezar esta fase/);
  s.game.step=1;assert.match(render(s),/cuentan como destruidos/);
});
test('#9: ventaja exacta gana; eliminación añade diez una sola vez; final y desempate',()=>{
  let s=scoring(2);s.mission={id:'hold',size:'skirmish'};
  const lead=missions.find(m=>m.id==='hold').skirmish.earlyWinLead;
  s.game.players[1].points=lead-1;assert.equal(trainerModule.earlyWinner(s,missions),null);
  s.game.players[1].points=lead;assert.match(render(s),/¡gana la partida!/);
  let ended=step(s,'score');assert.equal(ended.screen,'ended');assert.equal(ended.game.winner,1);
  s=scoring(2);ended=step(s,'score',{eliminated:0});assert.equal(ended.game.players[1].points,10);
  assert.equal(ended.screen,'ended');assert.equal(ended.game.winner,1);
  assert.equal(step(ended,'score',{eliminated:0}).game.players[1].points,10);
  s=scoring(2);s.game.round=s.game.rounds;ended=step(s,'score');assert.equal(ended.game.winner,null);assert.match(render(ended),/desempate/);
});
