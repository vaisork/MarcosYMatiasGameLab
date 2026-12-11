import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { trainer, transition, actionSteps, attackNumbers, speed, supply, roll, surgeValue, integer, validTrainer, PORTRAIT_IDS } from '../trainer.mjs';
import { card } from '../card.mjs';
const data = JSON.parse(await readFile(new URL('../data/units.json', import.meta.url)));
const es = JSON.parse(await readFile(new URL('../data/es.json', import.meta.url)));
const units = data.data;
const u = id => units.find(x => x.id === id);
const step = (s, type, values={}) => transition(s,{type,...values},units);
const choose = s => s.screen === 'choose' ? step(s,'starter',{value:s.game.first}) : s;
const start = () => choose(step(trainer({names:['Javier','Marcos']}),'next'));
const pass = s => step(step(s,'pass'),'confirmPass');
const nextPhase = s => choose(step(pass(pass(s)),'next'));
function select(s,id,action) {
  s=step(s,'next'); assert.equal(s.screen,'groups');
  s=step(s,'group',{id}); assert.equal(s.screen,'count');
  s=step(s,'count',{value:u(id).compositions[0].models}); assert.equal(s.screen,'action');
  return step(s,'action',{value:action});
}

test('guion: ventanas por fase, un grupo por turno y fichitas reiniciadas entre momentos',()=>{
  let s=start(); assert.equal(s.screen,'turn'); assert.equal(s.game.active,0);
  s=select(s,'marine','Mover');
  for (const key of ['leader','move','path','chain']) {assert.equal(actionSteps(s.action)[s.step],key);s=step(s,'next');}
  assert.equal(s.screen,'done'); assert.equal(s.groups[0].used,true); assert.equal(s.game.active,0);
  s=step(s,'next');assert.equal(s.game.active,1);assert.equal(s.screen,'turn');
  s=pass(s);assert.equal(s.game.active,0);assert.equal(s.game.first,1);
  assert.throws(()=>step(s,'group',{key:0}),/fichita/);
  s=pass(s);assert.equal(s.screen,'overview');assert.equal(s.game.phase,1);assert.equal(s.groups[0].used,false);
  s=choose(step(s,'next'));assert.equal(s.game.active,1);
  s=nextPhase(s);assert.equal(s.game.phase,2);assert.equal(s.screen,'turn');
  s=nextPhase(s);assert.equal(s.game.phase,3);assert.equal(s.screen,'score');
});

test('Paso: cancelar conserva turno, quien pasó no vuelve, ambos avanzan y el primero empieza',()=>{
  let s=start();const original=structuredClone(s);
  s=step(s,'pass');assert.equal(s.screen,'pass');
  s=step(s,'cancelPass');assert.deepEqual(s,original);
  s=pass(s);assert.equal(s.game.active,1);
  s=select(s,'zergling','Quedarse');s=step(s,'next');s=step(s,'next');
  assert.equal(s.game.active,1);assert.equal(s.game.phase,0);
  s=pass(s);s=choose(step(s,'next'));assert.equal(s.game.phase,1);assert.equal(s.game.active,0);
});

test('ejemplo del guion: 6 Marines, 12 dados, 3+, armadura 6+, sin esquiva',()=>{
  const marine=u('marine'), target=u('zergling'), weapon=marine.weapons[0];
  assert.equal(weapon.hit,'3+');assert.equal(target.stats.armour,'6+');
  let n=attackNumbers(marine,target,weapon,6);
  assert.equal(n.dice,12);
  n=attackNumbers(marine,target,weapon,6,{hits:8,bonus:2,armour:1,evade:4});
  assert.equal(n.unsaved,2);assert.equal(n.armourDice,6);assert.equal(n.evadeDice,7);
  assert.equal(n.canEvade,false);assert.equal(n.remaining,7);assert.equal(n.damage,7);assert.equal(n.hp,1);
  assert.equal(attackNumbers(marine,target,weapon,6,{hits:1,bonus:3}).unsaved,1);
  assert.equal(attackNumbers(marine,target,weapon,6,{hits:0,bonus:3}).damage,0);
  assert.throws(()=>attackNumbers(marine,target,weapon,6,{hits:13}),/entero/);
  assert.throws(()=>attackNumbers(marine,target,weapon,6,{hits:4,bonus:2,armour:3}),/entero/);
});

test('PIERCE, CRITICAL HIT y ANTI-EVADE aplican sus valores por blanco',()=>{
  const marauder=u('marauder'), roach=u('roach');
  const pierce=attackNumbers(marauder,roach,marauder.weapons[0],1,{hits:3,bonus:1,armour:2});
  assert.equal(pierce.damagePerHit,2);assert.equal(pierce.damage,2);
  const kerrigan=u('kerrigan'), zergling=u('zergling');
  const critical=attackNumbers(kerrigan,zergling,kerrigan.weapons[1],1,{hits:3,armour:1});
  assert.equal(critical.critical,2);assert.equal(critical.armourDice,1);assert.equal(critical.evadeDice,2);assert.equal(critical.damage,4);
  const raynor=u('raynor'), revolver=raynor.weapons[1];
  assert.equal(attackNumbers(raynor,zergling,revolver,1,{hits:1}).evadeTarget,6);
});

test('potenciación D3+1 admite resultado 4',()=>{
  const raynor=u('raynor'), weapon=raynor.upgrades.find(x=>x.name==='C-14 Rifle').weapon;
  const result=attackNumbers(raynor,u('zergling'),weapon,1,{hits:1,bonus:4});
  assert.equal(result.unsaved,1);
  assert.throws(()=>attackNumbers(raynor,u('zergling'),weapon,1,{hits:1,bonus:5}),/entero/);
  assert.deepEqual([1,2,3,4,5,6].map(face=>surgeValue(face,'D6')),[1,2,3,4,5,6]);
  assert.deepEqual([1,2,3,4,5,6].map(face=>surgeValue(face,'D3+1')),[2,2,3,3,4,4]);
});

test('unidades únicas y composiciones inválidas no se agregan',()=>{
  let s=start();
  s=step(s,'group',{id:'raynor'});
  assert.throws(()=>step(s,'group',{id:'raynor'}),/única/);
  s=start();s=step(s,'group',{id:'marine'});
  assert.throws(()=>step(s,'count',{value:7}),/composición válida/);
});

test('las bajas destruidas conservan la ficha al cerrar momento y ronda',()=>{
  let s=start();s.groups=[{key:0,id:'marine',owner:0,count:0,used:true,onTable:false}];
  s=pass(s);s=pass(s);
  assert.equal(s.game.phase,1);assert.equal(s.groups[0].used,true);assert.equal(validTrainer(s,units),true);
});

test('asalto y combate: selección de enemigo, arma y pasos separados; cuenta solo fila y apoyo',()=>{
  let s=nextPhase(start());
  s=select(s,'marine','Disparar');assert.equal(s.screen,'target');
  s=step(s,'target',{id:'zergling'});assert.equal(s.screen,'weapon');
  s=step(s,'weapon',{index:0});assert.equal(s.screen,'steps');
  assert.deepEqual(actionSteps(s.action),['sight','dice','hits','bonus','armour','evade','damage']);
  s=nextPhase(start());s=nextPhase(s);s=select(s,'marine','Pelear');
  s=step(s,'target',{id:'zergling'});s=step(s,'weapon',{index:0});
  assert.equal(actionSteps(s.action)[0],'close');assert.equal(actionSteps(s.action)[1],'fighters');
  const w=u('marine').weapons[1];assert.equal(w.hit,'5+');
  assert.equal(attackNumbers(u('marine'),u('zergling'),w,4).dice,4);
  assert.equal(actionSteps('Cargar')[2],'charge-result');
});

test('perfiles reales: evasión con permiso, sin valor nulo, daño, HP, velocidad dividida y Supply',()=>{
  const w=u('marine').weapons[0];
  assert.equal(attackNumbers(u('marine'),u('zergling'),w,6,{hits:5,bonus:2,armour:1,evadeAllowed:true,evade:1}).remaining,3);
  assert.equal(attackNumbers(u('marine'),u('queen'),w,6,{hits:5,evadeAllowed:true,evade:5}).canEvade,false);
  const queen=u('queen');const n=attackNumbers(queen,u('marine'),queen.weapons[0],1,{hits:3,bonus:1});
  assert.equal(n.dice,4);assert.equal(n.damage,6);assert.equal(n.hp,2);
  assert.equal(speed(u('marine'),6),4);assert.equal(speed(u('marine'),1),7);
  assert.equal(speed(u('queen'),1),4);assert.equal(speed(u('zergling'),1),8);
  assert.equal(supply(u('marine'),6),1);assert.equal(supply(u('zergling'),12),1);
});

test('no se elige arma contra tipo incompatible, ni cantidad inválida; grupos repetidos tienen fichitas propias',()=>{
  let s=start();s=step(s,'group',{id:'marine'});
  for (const value of [0,-1,10,'',2.5]) assert.throws(()=>step(s,'count',{value}),/entero/);
  s=step(s,'group',{id:'marine'});assert.equal(s.groups.length,2);assert.notEqual(s.groups[0].key,s.groups[1].key);
  s=nextPhase(start());s=pass(s);s=select(s,'queen','Disparar');s=step(s,'target',{id:'marine'});
  assert.throws(()=>step(s,'weapon',{index:1}),/tipo/);
});

test('cinco ventanas de puntuación, empate explícito, nueva ronda y final según misión',()=>{
  let s=start();for(let i=0;i<3;i++)s=nextPhase(s);
  assert.equal(s.game.step,0);
  s=step(s,'score');assert.equal(s.game.step,1);
  s=step(s,'score',{points:[3,3]});assert.equal(s.game.step,2);
  s=step(s,'score',{endGame:false});assert.equal(s.game.step,4);
  s=step(s,'score');assert.equal(s.game.step,5);
  assert.deepEqual(step(s,'score'),s);
  s=step(s,'score',{tieWinner:1});assert.equal(s.game.round,2);assert.equal(s.game.first,1);assert.equal(s.screen,'overview');
  let end=choose(step(trainer({rounds:1}),'next'));for(let i=0;i<3;i++)end=nextPhase(end);
  end=step(end,'score');end=step(end,'score',{points:[0,1]});end=step(end,'score');assert.equal(end.screen,'ended');
});

test('tirar por mí usa un dado normal y cuenta éxitos; validación entera',()=>{
  const values=[0,1/6,2/6,3/6,4/6,5/6];let i=0;
  assert.deepEqual(roll(6,3,()=>values[i++]),{faces:[1,2,3,4,5,6],good:4});
  assert.deepEqual([1,2,3,4,5,6].map(x=>Math.ceil(x/2)),[1,1,2,2,3,3]);
  assert.equal(integer('0',0,4),0);assert.throws(()=>integer('',0,4));
});

test('ocho SVG propios y fichas completas reutilizables con traducciones, nulos y escape',async()=>{
  for(const id of ['coherencia','trabados','vista','carga','filas','bajas','marcador','dados']){
    const svg=await readFile(new URL(`../img/diagramas/${id}.svg`,import.meta.url),'utf8');
    assert.match(svg,/<svg/);assert.match(svg,/pulgadas/);assert.doesNotMatch(svg,/<script|https?:\/\/(?!www.w3.org)/);
  }
  assert.equal(PORTRAIT_IDS.length,8);
  const html=card(u('marine'),es,1);assert.match(html,/C-14/);assert.match(html,/Ficha completa y mejoras/);
  assert.match(card(u('queen'),es,2),/—/);
  const renamed=structuredClone(es);renamed.units.marine.name='<img onerror=alert(1)>';
  assert.doesNotMatch(card(u('marine'),renamed,1),/<img onerror/);
});

test('entrar descuenta Supply una vez; salir conserva advertencia de la ronda',()=>{
  let s=select(start(),'marine','Entrar al campo');
  assert.throws(()=>step(s,'supply',{value:0}),/entero/);
  s=step(s,'supply',{value:3});s=step(s,'next');s=step(s,'next');
  assert.equal(s.game.players[0].supply,2);assert.equal(s.screen,'done');
  s=step(s,'next');assert.equal(s.game.players[0].supply,2);
  let retreat=select(start(),'marine','Salir del combate');
  retreat=step(step(retreat,'next'),'next');assert.equal(retreat.groups[0].left,1);
});

test('recuperar ventanas guardadas rechaza grupos y ataques dañados',async()=>{
  const {validTrainer}=await import('../trainer.mjs');
  assert.equal(validTrainer(start(),units),true);
  assert.equal(validTrainer({...start(),screen:'steps'},units),false);
  let s=select(nextPhase(start()),'marine','Disparar');
  s=step(s,'target',{id:'zergling'});s=step(s,'weapon',{index:0});
  assert.equal(validTrainer(s,units),true);
  assert.equal(validTrainer({...s,answers:{hits:500}},units),false);
  assert.equal(validTrainer({...s,target:'unknown'},units),false);
  assert.equal(validTrainer({...s,groups:[null]},units),false);
});
