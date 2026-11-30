#!/usr/bin/env python3
"""UI checks on visible codex-browser/CDP; no private game fixtures or new browser."""
import json, os, subprocess, shlex
from pathlib import Path
OUT=Path('/home/jdiaz/proyectos/entregas/equipo/starcraft/entrenador')
OUT.mkdir(parents=True,exist_ok=True)
ENV={**os.environ,'AGENT_BROWSER_SESSION':'starcraft-entrenador'}
def run(*args):
    result=subprocess.run(['codex-browser',*args],env=ENV,text=True,capture_output=True)
    if result.returncode: raise RuntimeError(result.stdout+'\n'+result.stderr)
    if '✗' in result.stdout: raise RuntimeError(result.stdout)
    return result.stdout

def js(code):
    out=run('eval',code)
    if 'Error:' in out: raise RuntimeError(out)
    return out

def shot(name):
    run('batch','--bail','set viewport 390 844',f'screenshot {OUT / name}')

helper='''const $=s=>document.querySelector(s);
const click=s=>{const el=$(s);if(!el||el.disabled)throw Error('Cannot click '+s);el.click();if($('#error')?.textContent)throw Error($('#error').textContent);};
const submit=s=>{const f=$(s);if(!f?.reportValidity())throw Error('Invalid form '+s);f.requestSubmit();if($('#error')?.textContent)throw Error($('#error').textContent);};
const input=(name,v)=>{const el=$(`[name="${name}"]`) || $('#'+name);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));};
const assert=(ok,m)=>{if(!ok)throw Error(m);};
'''
def action(code): return js('(()=>{'+helper+code+';return "OK"})()')
run('open','http://127.0.0.1:8836/starcraft/')
js("localStorage.removeItem('starcraft-tmg-entrenador-v1');localStorage.setItem('starcraft-tmg-language','es');location.reload()")
run('wait','#setup-form')
shot('00-inicio.png')
action("input('first','0');submit('#setup-form');click('[data-next]');click('[data-next]');click('[data-new-group=marine]');input('count',6);submit('#count-form');click('[data-action=Mover]')")
shot('01-mover.png')
action("click('[data-back]');assert($('#app').textContent.includes('¿Qué hacen'),'Back returns to actions');click('[data-action=Mover]');for(let i=0;i<4;i++)submit('#step-form');click('[data-next]');assert($('.player-name').textContent==='Marcos','Turn changes');click('[data-pass]');click('[data-cancel-pass]');assert($('.player-name').textContent==='Marcos','Cancel pass');click('[data-pass]');submit('#pass-form');click('[data-pass]');submit('#pass-form');click('[data-next]');assert($('.player-name').textContent==='Marcos','First passer starts');click('[data-pass]');submit('#pass-form');click('[data-next]');click('[data-group]');input('count',6);submit('#count-form');click('[data-action=Disparar]');click('[data-target=zergling]');click('[data-weapon]');$('[name=ready]').checked=true;submit('#step-form');assert($('h2').textContent==='Toma 12 dados.','12 dice')")
shot('02-asalto.png')
action("submit('#step-form');assert($('h2').textContent.includes('3 o más'),'Hit 3+');input('hits',8);click('#language');click('#language');assert($('[name=hits]').value==='8','Language keeps unsubmitted dice');submit('#step-form');input('bonus',2);submit('#step-form');assert($('#app').textContent.includes('6 o más'),'Armour 6+');assert($('.counter').textContent.includes('6'),'6 armour dice');input('armour',1);submit('#step-form');input('evadeAllowed','no');submit('#step-form');assert($('h2').textContent==='7 de daño.','7 damage without evade')")
shot('02-asalto-resultado.png')
action("click('#language');assert(document.documentElement.lang==='en','English language');assert($('h2').textContent==='7 damage.','English damage');click('[data-card]');assert($('#single-card').textContent.includes('C-14 Rifle'),'Original weapon name');$('#card-content').scrollTop=1000")
run('batch','--bail','set viewport 390 844',"eval " + shlex.quote("(()=>{const close=document.querySelector('#close-card').getBoundingClientRect(), content=document.querySelector('#card-content').getBoundingClientRect();if(close.bottom>content.top)throw Error('Close overlaps content');if(document.documentElement.scrollWidth>innerWidth)throw Error('Horizontal overflow');return 'Layout OK'})()"))
shot('carta-ingles-detalle.png')
action("click('#close-card');click('#language');click('[data-card]');input('card-unit','marine');$('#card-content').scrollTop=0")
shot('carta-soldado-es.png')
action("$('#single-card .unit-body > details').open=true;const ability=$('#single-card .ability');$('#card-content').scrollTop+=ability.getBoundingClientRect().top-$('#card-content').getBoundingClientRect().top")
shot('carta-soldado-explicacion.png')
action("input('card-unit','queen');$('#card-content').scrollTop=0")
shot('carta-reina-es.png')
action("click('#close-card');submit('#step-form');click('[data-next]');click('[data-pass]');submit('#pass-form');click('[data-next]');click('[data-next]');click('[data-new-group=zergling]');input('count',6);submit('#count-form');click('[data-action=Pelear]');click('[data-target=marine]');click('[data-weapon]')")
shot('03-combate.png')
action("click('[data-pass]');$('[name=ready]').checked=true;submit('#pass-form');click('[data-pass]');$('[name=ready]').checked=true;submit('#pass-form');click('[data-next]')")
shot('04-puntos.png')
action("submit('#score-form');input('points0',3);input('points1',2);submit('#score-form');input('end','no');submit('#score-form');submit('#score-form');submit('#score-form');assert($('.round').textContent.includes('Ronda 2'),'Next round');click('#language')")
js('location.reload()');run('wait','.moments')
action("assert(document.documentElement.lang==='en','Language persisted');assert($('.round').textContent.includes('Round 2'),'Game persisted');assert($('h2').textContent==='Movement.','English phase')")
shot('05-ingles.png')
run('batch','--bail','set viewport 1366 900',f'screenshot {OUT / "06-escritorio.png"}')
# Missing-portrait fallback without deleting real assets.
action("click('[data-card]');input('card-unit','pdd')")
run('wait','.portrait:not(:has(img))')
action("assert($('.portrait').textContent.trim()==='P','Initial fallback');click('#close-card');click('#language')")
# The retained stage-1 table shares the card and language resources.
run('open','http://127.0.0.1:8836/starcraft/mesa.html')
js("localStorage.removeItem('starcraft-tmg-etapa1-v1');localStorage.setItem('starcraft-tmg-language','es');location.reload()")
run('wait','#setup')
action("input('first',0);submit('#setup');click('#language');assert(document.documentElement.lang==='en','Table English');assert($('#guide-heading').textContent==='Prepare Movement','Table translated heading');click('#next');input('starter',0);click('#next');for(let phase=0;phase<3;phase++){if(phase===2){$('#can-pass').checked=true;$('#can-pass').dispatchEvent(new Event('change'));}click('#pass');if(phase===2){$('#can-pass').checked=true;$('#can-pass').dispatchEvent(new Event('change'));}click('#pass');if(phase<2){input('starter',0);click('#next');}}assert($('#guide-heading').textContent==='Control markers','Table scoring');click('#language');assert($('#guide-heading').textContent==='Controlar marcadores','Table Spanish');assert(!$('#cards').textContent.includes('(Speed)'),'Table Spanish cards')")
run('open','http://127.0.0.1:8836/starcraft/')
(OUT/'resultado.json').write_text(json.dumps({'result':'passed','viewport':[390,844],'browser':'codex-browser / visible CDP','checks':['four phases','back','pass and cancel','turn alternation','12 dice / 3+ / 6+ / no evade / 7 damage','Spanish and English','language and game reload','card scroll without overlap','missing portrait fallback','desktop','legacy table bilingual phases']},ensure_ascii=False,indent=2)+'\n')
print('OK: flow, dice, language, card scroll, portraits and screenshots')
