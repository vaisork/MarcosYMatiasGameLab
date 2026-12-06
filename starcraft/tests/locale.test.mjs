import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { card } from '../card.mjs';
import { english } from '../coach-en.mjs';
import { readLanguage, saveLanguage, unitName, portrait, LANGUAGE_KEY } from '../locale.mjs';
import { STARTER_IDS } from '../game.mjs';
import { trainer, transition, validTrainer, integer } from '../trainer.mjs';
const json=async name=>JSON.parse(await readFile(new URL(`../data/${name}.json`,import.meta.url),'utf8'));
const [data,es,glossary,glossaryEs,tips]=await Promise.all(['units','es','glossary','glossary-es','ability-tips'].map(json));
const units=STARTER_IDS.map(id=>data.data.find(u=>u.id===id));
const options={glossary:glossary.data,glossaryEs,tips};

test('idioma: español por defecto, EN persistente y almacenamiento bloqueado sin impedir el selector',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 assert.equal(readLanguage(storage),'es');saveLanguage(storage,'en');assert.equal(memory.get(LANGUAGE_KEY),'en');assert.equal(readLanguage(storage),'en');
 saveLanguage(storage,'es');assert.equal(readLanguage(storage),'es');
 const blocked={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
 assert.equal(readLanguage(blocked),'es');assert.doesNotThrow(()=>saveLanguage(blocked,'en'));
 for(const u of units){assert.equal(unitName(u,es,'en'),u.name);assert.equal(unitName(u,es,'es'),es.units[u.id].name);}
});

test('cartas bilingües: texto original inglés íntegro, español limpio, explicación, coste real y retrato',()=>{
 for(const u of units){
  for(const language of ['es','en']){
   const html=card(u,es,0,{...options,language});
   assert.ok(html.includes(`img/unidades/${u.id}.webp`));
   assert.match(html,/stat-tokens/);assert.match(html,/plain-language/);
   for(const a of u.abilities){
    assert.ok(tips[a.name]?.[language],`${u.id}: ${a.name} needs explanation`);
    const exact=language==='en'?a.text:es.units[u.id].abilities[a.name];
    // Decode entities emitted by the card to compare original text, not its HTML serialization.
    const plain=html.replaceAll('&#39;',"'").replaceAll('&quot;','"').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');
    assert.ok(plain.includes(exact),`${u.id}: ${a.name} exact text`);
    const cost=a.kind.match(/(?:\d+|X) (CP|BM)/)?.[0];if(cost)assert.ok(html.includes(cost));
   }
   if(language==='es')assert.doesNotMatch(html,/\((?:Speed|Armour|Evade|Hit|NON-LETHAL DAMAGE|BUFF|DEBUFF|PRECISION)\)/);
  }
 }
 assert.match(portrait(units[0],es,'es',true),/<span>S<\/span>/);
});

test('glosario: todas las explicaciones tienen entrada real; no se inventan términos ausentes',()=>{
 for(const id of Object.keys(glossaryEs))assert.ok(glossary.data.some(g=>g.id===id),id);
 const marine=units[0];const html=card(marine,es,0,options);
 for(const id of ['non-lethal','buff','precision'])assert.ok(html.includes(`glossary.json → ${id}`));
 assert.match(html,/Cuando llegue daño normal/);assert.match(html,/hasta X dados fallidos/);
 const unknown=structuredClone(marine);unknown.abilities[0].text='This Unit gains UNDOCUMENTED RULE.';
 assert.match(card(unknown,es,0,options),/Duda: revisar reglamento Part 11/);
 assert.doesNotMatch(card(unknown,es,0,options),/glossary.json → undocumented/);
});

test('traducciones de ventanas conservan nombres, conteo, umbrales y acciones internas',()=>{
 assert.equal(english('Toma 12 dados.'),'Take 12 dice.');
 assert.equal(english('Cada dado de 3 o más pega.'),'Each die showing 3 or more hits.');
 assert.equal(english('Javier tira armadura.'),'Javier rolls Armour.');
 assert.equal(english('Disparar · PASO 4 DE 7'),'Ranged Attack · STEP 4 OF 7');
 assert.equal(english('Ronda 2 de 5'),'Round 2 of 5');
 assert.equal(english('Javier <&>'),'Javier <&>');
});

test('guardados corruptos: objetos nulos, fase incoherente, figuras de apoyo y dado de carga inválidos',()=>{
 const event=(s,type,values={})=>transition(s,{type,...values},units);
 const start=event(event(trainer(),'next'),'starter',{value:0});
 for(const corrupt of [null,{}, {...start,groups:[null]}, {...start,answers:[]}, {...start,screen:'pass',returnScreen:'unknown'}, {...start,screen:'score'}, {...start,screen:'ended'}])assert.equal(validTrainer(corrupt,units),false);
 let s=event(start,'group',{id:'marine'});s=event(s,'count',{value:6});s=event(s,'action',{value:'Mover'});
 assert.equal(validTrainer({...s,answers:{fighters:7}},units),false);
 assert.equal(validTrainer({...s,answers:{charge:0}},units),false);
 assert.equal(validTrainer({...s,answers:{evadeAllowed:'no'}},units),false);
 for(const invalid of [null,[],true,{},'  '])assert.throws(()=>integer(invalid,0,9));
});
