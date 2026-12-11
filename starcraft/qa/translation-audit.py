#!/usr/bin/env python3
"""Audit visible coach strings across synthetic states through the existing Chrome session."""
import json, os, subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
ENV={**os.environ,'AGENT_BROWSER_SESSION':'starcraft-entrenador'}
def run(*args):
 r=subprocess.run(['codex-browser',*args],env=ENV,capture_output=True,text=True)
 if r.returncode: raise RuntimeError(r.stdout+r.stderr)
 return r.stdout
states=json.loads(subprocess.check_output(['node','--input-type=module','-e','''
import {readFileSync} from 'node:fs';
import {trainer,transition,ACTIONS,actionSteps} from './starcraft/trainer.mjs';
const units=JSON.parse(readFileSync('starcraft/data/units.json')).data;
const next=(s,type,values={})=>transition(s,{type,...values},units);
const pass=s=>next(next(s,'pass'),'confirmPass');
const states=[null];let base=next(trainer({names:['Javier','Marcos']}),'next');
for(let phase=0;phase<3;phase++){
 states.push(base,next(base,'pass'),next(base,'next'));
 for(const action of ACTIONS[phase]){
  let s=next(base,'group',{id:'marine'});states.push(s);s=next(s,'count',{value:6});states.push(s);s=next(s,'action',{value:action});
  if(['Disparar','Pelear'].includes(action)){states.push(s);s=next(s,'target',{id:'zergling'});states.push(s);s=next(s,'weapon',{index:0});}
  s=next(s,'answer',{values:{charge:3,hits:2,bonus:1,armour:0,evadeAllowed:false,fighters:6}});
  if(action==='Entrar al campo')s=next(s,'supply',{value:3});
  for(let i=0;i<actionSteps(action).length;i++){states.push(s);s=next(s,'next');}
  states.push(s);
 }
 base=next(pass(pass(base)),'next');
}
for(let i=0;i<5;i++){states.push(base);base=next(base,'score',{points:[2,1],endGame:false});}
console.log(JSON.stringify(states));
'''],cwd=ROOT,text=True))
unknown=set()
for state in states:
 run('eval',"localStorage.setItem('starcraft-tmg-language','es');localStorage.setItem('starcraft-tmg-entrenador-v1',"+json.dumps(json.dumps({'state':state}))+')')
 run('open','http://127.0.0.1:8836/starcraft/')
 run('wait','.coach-panel')
 result=run('eval', '''(async()=>{const {english}=await import('./coach-en.mjs');const texts=[];const walker=document.createTreeWalker(document.querySelector('#app'),NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode,t=n.textContent.trim();if(!n.parentElement.closest('.reference p,[data-player-name]')&&/[a-záéíóúñ]/i.test(t)&&english(t)===t)texts.push(t)}return JSON.stringify(texts)})()''')
 # agent-browser eval renders its string result as a JSON string.
 try:
  texts=json.loads(result)
  if isinstance(texts,str):texts=json.loads(texts)
 except ValueError: raise RuntimeError(result)
 unknown.update(texts)
es=json.loads((ROOT/'starcraft/data/es.json').read_text())
allowed=set(es['terms'].values())|{'Soldados','Merodeadores','Médicas','Reinas','Cucarachas','Zerglings','Javier','Marcos'}
missing=sorted(t for t in unknown if len(t)>1 and t not in allowed)
print(json.dumps({'states':len(states),'untranslated':missing,'result':'passed' if not missing else 'failed'},ensure_ascii=False,indent=2))
assert not missing, missing
