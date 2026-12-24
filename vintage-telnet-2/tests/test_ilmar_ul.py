"""Zona 4 del Mar de Ilmar: Ciudad Ahogada de Ul. Apertura, Eco, misterio, secretos y Guardián."""
import json
from pathlib import Path
import re
import unicodedata
import unittest

from server import mechanics as m
from server.achievements import ACHIEVEMENTS, metrics
from server.content import Content
from server.engine import Engine, RuleError

ROOT=Path(__file__).resolve().parents[1]
P='ilmar_ul_'
BORDE='ilmar_arr_borde_ul'
BOSS='guardian_escalera_honda'
WON='ilmar_guardian_derrotado'
REFUGE=P+'farolar_cocina'
SECRETS=[('felaryn','sala_quieta','ilmar_ul_ver_oscuro','oeste','calle_tinajas'),
         ('marevyn','canal_corriente','ilmar_ul_corriente_sube','oeste','farolar_vigia'),
         ('dravak','sotano_frio','ilmar_ul_aguantar_frio','este','gradas'),
         ('vesperi','puente_susurros','ilmar_ul_oir_gotas','sur','fuente_gotas'),
         ('humano','muro_marinos','ilmar_ul_leer_marcas','norte','sala_quieta')]
TEXT_FIELDS=('description','dawn','day','dusk','night','rain','clear','return','brief')
FAUNA=('cangrejo_castanuela','anguila_jardinera','pez_linterna_timido','camaron_tronador','estrella_canasta','pulpo_imitador','calamar_capa','medusa_farola','pez_roncador')
OPPOSITE={'norte':'sur','sur':'norte','este':'oeste','oeste':'este'}

class Dice:
 """0 = todo acierta; .99 = nadie acierta."""
 def __init__(self):self.value=.99
 def random(self):return self.value

class UlTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.content=Content(ROOT/'content')
 def setUp(self):
  self.now=12*3600;self.dice=Dice();self.engine=Engine(self.content,lambda:self.now,self.dice)
  self.world={'flags':[],'deaths':{},'version':0}
  self.char=self.person(921,'humano');self.state=self.char['state']
 def person(self,cid,species,room=BORDE,cls='juramentado'):
  state=m.new_state(species,cls,'home:test',self.now)
  char={'id':cid,'name':f'Buzo{cid}','species':species,'class_id':cls,'status':'active','state':state}
  self.engine.visit(state,room);return char
 def go(self,room,char=None):self.engine.visit((char or self.char)['state'],room if room.startswith('ilmar_') else P+room)
 def act(self,action,target=None,char=None):self.engine.apply(char or self.char,self.world,{'id':action,**({'target':target} if target is not None else {})})
 def choices(self,char=None):return self.engine.actions(char or self.char,self.world)
 def choice(self,action,target=None,char=None):return next((a for a in self.choices(char) if a['id']==action and a.get('target')==target),None)
 def round(self,action=None,target=None,char=None):
  if action:self.act(action,target,char)
  self.now+=4;self.engine.tick(char or self.char,self.world)
 def texts(self,char=None):return [e['text'] for e in (char or self.char)['state']['events']]
 def fight(self,room,creature,char=None,big=False):
  char=char or self.char;self.go(room,char)
  self.world.setdefault('wildlife',{})[P+room]={'signal':{'creature':creature,'level':m.PROFILES[creature]['level'],'text':'x'},'until':self.now+900}
  self.act('combatir',creature,char);combat=char['state']['combat']
  if big:combat['profile']=dict(combat['profile'],hp=10**6);combat['hp']=10**6
  return combat
 def lights(self,state=None):return sum(i['quantity'] for i in (state or self.state)['inventory'] if i['id']=='luz_medusa')
 def open_zone(self,state=None):
  for flag in ('ilmar_ul_farol','ilmar_ul_sabe_escuchar','ilmar_zona4_abierta'):(state or self.state)['flags'].append(flag)
 def rooms(self):return {rid:room for rid,room in self.content.rooms.items() if rid.startswith(P)}
 def prepare(self,combat,prep_id):
  combat['prepared_action']=next(p for p in combat['profile']['preparations'] if p['id']==prep_id);combat['prepared']=True

 # ── mapa, salas y paridad
 def test_forty_rooms_grid_scenes_and_walk_without_secrets_or_spare_lights(self):
  rooms=self.rooms();self.assertEqual(len(rooms),40)
  positions=self.content.spatial['positions']
  self.assertEqual(len({tuple(positions[rid]) for rid in rooms}),40)
  self.assertTrue(all(34<=positions[rid][0]<=41 and 45<=positions[rid][1]<=49 for rid in rooms))
  self.assertEqual(self.content.rooms[BORDE]['exits']['sur'],P+'puerta_honda')
  self.assertEqual(self.content.rooms['ilmar_arr_primer_pilar']['exits']['sur'],P+'estela_pilares')
  for rid,room in rooms.items():
   self.assertIn(room['kind'],('wilderness','interior','settlement','landmark','road'),rid)
   self.assertEqual(self.content.recovery_zone(rid),'ilmar_ul')
   self.assertEqual(len(room['examine']),3,rid);self.assertTrue(room['listen']['text'].strip(),rid)
   for direction,destination in room['exits'].items():
    self.assertIn(destination,self.content.rooms,(rid,direction))                 # ninguna salida a sala que no existe
    self.assertEqual(self.content.rooms[destination]['exits'][OPPOSITE[direction]],rid)
    dx,dy=(positions[destination][i]-positions[rid][i] for i in (0,1))
    self.assertTrue({'norte':dx==0 and dy<0,'sur':dx==0 and dy>0,'este':dy==0 and dx>0,'oeste':dy==0 and dx<0}[direction],(rid,direction))
   for scene_id in (rid,):
    scene=json.loads((ROOT/'client-rpg/scenes'/f'{scene_id}.json').read_text())
    self.assertTrue((ROOT/'client-rpg/tiled'/f'{scene_id}.tmj').is_file())
    self.assertEqual({e['direction'] for e in scene['exits']},set(room['exits']))
    self.assertEqual({n['id'] for n in scene['npcs']},set(room['npcs']))
    self.assertEqual({c['id'] for c in scene['creatures']},{s['creature'] for s in room.get('signals',[])+room.get('wildlife_pool',[])})
  for rid in (BORDE,'ilmar_arr_primer_pilar'):
   scene=json.loads((ROOT/'client-rpg/scenes'/f'{rid}.json').read_text())
   self.assertEqual({e['direction'] for e in scene['exits']},set(self.content.rooms[rid]['exits']))
   self.assertEqual({n['id'] for n in scene['npcs']},set(self.content.rooms[rid]['npcs']))
  # Todo se alcanza sin secretos de especie y sin gastar una luz: solo la losa y la escalera piden historia.
  for flags,expected in ((set(),36),({'ilmar_ul_misterio_cerrado'},38),({'ilmar_ul_misterio_cerrado',WON},40)):
   seen={P+'puerta_honda'};queue=[P+'puerta_honda']
   while queue:
    rid=queue.pop(0)
    for direction,destination in rooms[rid]['exits'].items():
     gate=rooms[rid].get('exit_requirements',{}).get(direction,{})
     self.assertFalse(gate.get('requires_items') or gate.get('requires_species'),(rid,direction))   # nadie se queda fuera por un objeto
     if destination in rooms and destination not in seen and set(gate.get('requires_flags',[]))<=flags:seen.add(destination);queue.append(destination)
   self.assertEqual(len(seen),expected)
  dark=[rid for rid,room in rooms.items() if room.get('combat_context',{}).get('dark')]
  self.assertEqual(len(dark),24)
  self.assertFalse([rid for rid in dark if rooms[rid].get('combat_context',{}).get('immersion')])
  wild=[room for room in rooms.values() if not room['safe']]
  self.assertGreaterEqual(sum(bool(room.get('wildlife_pool') or room.get('signals')) for room in wild)/len(wild),.6)
  # Ni salas ni pasos de historia dependen de la hora.
  for rid,room in rooms.items():
   for entry in [*room['actions'],*room['exit_requirements'].values(),room['listen'],*room.get('signals',[])]:self.assertNotIn('requires_time',entry,rid)

 def test_room_texts_have_no_template_and_share_no_sentence(self):
  owner={}
  for rid,room in self.rooms().items():
   self.assertGreaterEqual(len(room['description']),160,rid)
   texts=[room[field] for field in TEXT_FIELDS]+list(room['look'].values())+[room['listen']['text']]
   for target,value in room['examine'].items():
    text=value if isinstance(value,str) else value['text']
    self.assertNotRegex(text,r'(?i)^observas\b',(rid,target));texts.append(text)
   self.assertEqual(set(room['look']),set(room['exits']),rid)
   for text in texts:
    self.assertTrue(text.strip(),rid)
    self.assertNotRegex(text,r'(?i)^(el sol aclara los colores de|regresas a .* y reconoces)',rid)
    for sentence in re.split(r'(?<=[.!?»])\s+',text):
     key=sentence.strip().casefold()
     if len(key)<8:continue
     self.assertIn(owner.setdefault(key,rid),(rid,),f'{rid} y {owner[key]} comparten: {sentence}')

 def test_descriptions_do_not_repeat_the_room_own_texts(self):
  stop=set('el la de que y en un una se con por los las del al su sus lo como mas a o e ni no es son esta estan hay para muy tan sin sobre entre desde hasta donde cuando si ya le les aqui'.split())
  def grams(text):
   plain=''.join(c for c in unicodedata.normalize('NFD',text.casefold()) if unicodedata.category(c)!='Mn')
   w=[x for x in re.findall(r'[a-zñ]+',plain) if x not in stop];return {tuple(w[i:i+3]) for i in range(len(w)-2)}
  def texts(value):
   if isinstance(value,str):yield value
   elif isinstance(value,dict) and 'text' in value:yield value['text']
   else:
    for item in (value.values() if isinstance(value,dict) else value):yield from texts(item)
  for rid,room in {**self.rooms(),BORDE:self.content.rooms[BORDE]}.items():
   variants=[room,*[state['overrides'] for state in room.get('states',[])]]
   for variant in variants:
    description=variant.get('description',room['description']);own=grams(description)
    self.assertNotRegex(description,r'(?i)\b(de día|de noche|el sol|la luna)\b',rid)
    for field in ('examine','brief','dawn','day','dusk','night','rain','clear','return'):
     for text in texts(variant.get(field,room.get(field))):self.assertFalse(own&grams(text),(rid,field,sorted(own&grams(text))))
   for state in room.get('states',[]):
    self.assertTrue(set(state['overrides'])<={'description','brief','dawn','day','dusk','night','rain','clear','weather','return','examine','focus','art_variant','listen'},rid)

 def test_clue_chronicles_and_requests_paid(self):
  self.open_zone();self.state['flags']+=['ilmar_ul_misterio_cerrado'];self.go('escalera_honda');self.act('examinar','escalera')
  self.assertIn('Una escalera que baja al fondo y sigue bajando, más allá de donde llega la luz.',self.texts()[0])
  self.assertIn('ilmar_pista_escalera',self.state['flags'])
  self.go('taller_faroles');self.act('ilmar_ul_cronica_cartas')
  self.go('farolar_cocina');self.act('ilmar_ul_cronica_casa')
  cartas,casa=self.state['journal'][-2:]
  self.assertTrue(cartas.startswith('Carta primera.') and cartas.endswith('Pabilo.'))
  self.assertTrue(casa.startswith('Acuéstate.') and casa.endswith('Y de noche, ronco.'))
  self.assertTrue(all(800<=len(text.split())<=1300 for text in (cartas,casa)))
  self.assertIsNone(self.choice('ilmar_ul_cronica_casa'))
  # Tiro pidió saber qué late; Oleana, la cuarta línea de su mapa. Las dos peticiones se pagan.
  self.go('ilmar_astillero');self.assertIsNone(self.choice('ilmar_contar_latido'))
  self.state['flags'].append(WON);self.go('rellano');self.act('escuchar');self.assertIn('ilmar_ul_latido_oido',self.state['flags'])
  self.act('ilmar_ul_intentar_bajar');self.assertEqual(self.state['location'],P+'rellano')
  self.go('ilmar_astillero');self.act('ilmar_contar_latido')
  self.assertIn('¿Late? ¿Entonces está vivo',self.texts()[0])
  # Ya sabe qué late: deja el Astillero y espera con su barca en la Boya del Ojo (un solo Tiro a la vez).
  self.assertFalse(any(p['id']=='ilmar_tiro' for p in self.engine.people(self.content.rooms['ilmar_astillero'],self.state,self.world,{'time_of_day':'Día'})))
  self.go('ilmar_nudo_mastil');self.assertIsNone(self.choice('ilmar_contar_ul'))
  self.state['flags'].append('ilmar_oleana_punto_pilares');self.act('ilmar_contar_ul')
  oleana=next(p for p in self.engine.people(self.content.rooms['ilmar_nudo_mastil'],self.state,self.world,{'time_of_day':'Día'}) if p['id']=='ilmar_oleana')
  self.assertIn('Cuatro zonas con línea firme',oleana['topics']['mapa']['text'])
  self.go('boya_ojo');self.act('ilmar_ul_intentar_ojo');self.assertEqual(self.state['location'],P+'boya_ojo')
  self.go(BORDE);pabilo=lambda:{a['topic'] for a in self.choices() if a['id']=='hablar' and a['target']=='pabilo'}
  self.assertIn('escalera',pabilo());self.assertIn('No le veo el final',self.content.npcs['pabilo']['topics']['escalera']['text'])
  self.state['flags'].remove('ilmar_pista_escalera');self.assertNotIn('escalera',pabilo())

 # ── apertura
 def test_zone_opens_with_own_or_given_light_and_without_a_bell(self):
  south=self.choice('mover','sur');self.assertTrue(south['disabled']);self.assertIn('balsa de la vela recogida',south['reason'])
  with self.assertRaises(RuleError):self.act('mover','sur')
  self.assertIsNone(self.choice('ilmar_ul_ensenar_luz'));self.assertIsNone(self.choice('ilmar_ul_bajar_primera'))
  self.assertFalse(any(i['id']=='campana_aliento' for i in self.state['inventory']));self.assertNotIn('ilmar_campana_afinada',self.state['flags'])
  self.act('escuchar');self.assertIn('Hace falta que alguien te enseñe',self.texts()[0])
  self.act('ilmar_ul_pedir_luz');self.assertEqual(self.lights(),3)
  self.assertTrue(any(i['id']=='farol_ul' for i in self.state['inventory']))
  self.assertNotIn('sell_price',self.content.items['farol_ul'])
  for repeat in ('ilmar_ul_pedir_luz','ilmar_ul_ensenar_luz'):self.assertIsNone(self.choice(repeat))      # el farol no se regala dos veces
  self.assertIsNone(self.choice('ilmar_ul_bajar_primera'))
  hp=self.state['hp'];self.act('ilmar_ul_leccion_oido');self.act('ilmar_ul_oido_derecha');self.act('ilmar_ul_oido_gotas')
  self.assertEqual(self.state['hp'],hp);self.assertNotIn('ilmar_ul_sabe_escuchar',self.state['flags'])
  self.act('ilmar_ul_oido_izquierda');self.assertIsNone(self.choice('ilmar_ul_oido_derecha'))
  self.act('escuchar');self.assertIn('dos que discuten bajito',self.texts()[0])
  self.act('ilmar_ul_bajar_primera')
  self.assertIn('ilmar_zona4_abierta',self.state['flags']);self.assertEqual(self.state['location'],P+'puerta_honda')
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_luz_no_se_apaga'],1)
  self.act('mover','norte');self.assertEqual(self.state['location'],BORDE);self.assertFalse(self.choice('mover','sur')['disabled'])
  # Con luz propia: Pabilo la reconoce y no se la gasta.
  owner=self.person(922,'dravak');self.engine.add_item(owner['state'],'luz_medusa')
  self.act('ilmar_ul_ensenar_luz',char=owner);self.assertEqual(self.lights(owner['state']),4)
  self.assertIsNone(self.choice('ilmar_ul_pedir_luz',char=owner))
  # La vuelta nunca pide nada: quien está abajo sin flags sube igual.
  lost=self.person(923,'vesperi',P+'puerta_honda');self.act('mover','norte',char=lost);self.assertEqual(lost['state']['location'],BORDE)
  self.go('ilmar_arr_primer_pilar',lost);gate=self.choice('mover','sur',char=lost)
  self.assertTrue(gate['disabled']);self.assertIn('Primero se baja con Pabilo',gate['reason'])

 def test_closed_exits_show_their_text_and_shortcuts_are_strict(self):
  self.open_zone()
  for room,direction,text in (('umbral_losa','oeste','cerrada con cuidado'),('escalera_honda','oeste','nomás no se quita'),('escalera_honda','norte','nomás no se quita')):
   self.go(room);exit=self.choice('mover',direction);self.assertTrue(exit['disabled']);self.assertIn(text,exit['reason'])
  for _,room,_,direction,destination in SECRETS:
   self.go(destination);self.go(room)                                   # conocer los dos extremos no abre el atajo
   self.assertTrue(self.choice('mover',direction)['disabled'],room)
   for rid,way in ((room,direction),(destination,OPPOSITE[direction])):self.assertTrue(self.content.rooms[P+rid]['exit_requirements'][way]['strict'],rid)

 # ── el Eco
 def test_server_hides_the_tell_until_the_creature_is_located(self):
  self.open_zone();combat=self.fight('calle_tinajas','camaron_tronador',big=True)
  self.assertTrue(combat['dark']);self.assertIsNone(combat.get('prepared_action'))
  self.assertEqual(self.engine.snapshot(self.char,self.world)['character']['combat']['eco'],'Oscuridad: no sabes dónde está')
  tell=m.PROFILES['camaron_tronador']['preparations'][0]['tell']
  self.round('atacar');self.round('atacar')                              # la fauna prepara una ronda de cada tres
  snap=self.engine.snapshot(self.char,self.world)['character']['combat']
  self.assertTrue(combat['prepared']);self.assertIsNone(snap['prepared_action'])
  self.assertNotIn(tell,json.dumps(snap,ensure_ascii=False));self.assertNotIn(tell,' '.join(self.texts()))
  self.assertTrue(any('algo prepara' in t for t in self.texts()))
  self.state['combat']=None;self.now+=600;combat=self.fight('calle_tinajas','camaron_tronador',big=True)
  self.round('escuchar');self.round('atacar')
  snap=self.engine.snapshot(self.char,self.world)['character']['combat']
  self.assertEqual(snap['prepared_action']['id'],'tronido');self.assertIn(tell,self.texts());self.assertTrue(snap['eco'].startswith('La oyes: '))
  # Tampoco los botones de clase delatan lo oculto: ni el juramentado con guardia ni el arcano con foco.
  for cid,cls,move,leak in ((927,'juramentado','chorro_reversa','no es frontal'),(928,'arcano','vuelta_caracol','no puede interrumpirse')):
   char=self.person(cid,'humano',cls=cls)
   self.now+=600;self.world.pop('encounters',None);self.world.pop('creature_states',None)
   combat=self.boss_fight(char);self.prepare(combat,move);combat['aviso_oculto']=True
   hidden=json.dumps(self.engine.snapshot(char,self.world),ensure_ascii=False)
   prep=combat['prepared_action']
   self.assertNotIn(prep['tell'],hidden,cls);self.assertNotIn(prep['name'],hidden,cls)
   self.assertNotIn('no es frontal',hidden,cls);self.assertNotIn('no puede interrumpirse',hidden,cls)
   combat['aviso_oculto']=False;shown=json.dumps(self.engine.snapshot(char,self.world),ensure_ascii=False)
   self.assertIn(prep['name'],shown,cls);self.assertIn(leak,shown,(cls,move))        # ubicada sí se dice, con su motivo
   char['state']['combat']=None

 def test_blind_hit_interrupts_and_tricks_never_cost_life(self):
  self.open_zone();life=self.state['hp'];combat=self.fight('calle_tinajas','camaron_tronador',big=True)
  self.prepare(combat,'tronido');self.dice.value=0;hp=combat['hp'];self.round('atacar')
  self.assertLess(combat['hp'],hp);self.assertTrue(any('Le diste a algo' in t for t in self.texts()));self.assertEqual(self.state['hp'],life)
  # Sin interrumpir, el tronido solo quita el oído.
  self.dice.value=.99;self.round('escuchar');self.assertTrue(m.located(combat))
  self.prepare(combat,'tronido');self.dice.value=0;self.round('defender','resistir')
  self.assertFalse(m.located(combat));self.assertEqual(self.state['hp'],life)
  self.assertTrue(any('ya no sabes de dónde venía' in t for t in self.texts()))

 def test_listening_helps_once_and_lasts_longer_with_the_castanet_crab(self):
  self.open_zone();life=self.state['hp'];combat=self.fight('patio_columnas','anguila_jardinera',big=True)
  combat['profile']=dict(combat['profile'],accuracy=35)
  self.assertFalse(self.choice('escuchar')['disabled'] if 'disabled' in self.choice('escuchar') else False)
  self.dice.value=.2;self.round('escuchar');self.assertEqual(self.state['hp'],life)          # 35−20=15 → piso 20: falla con .2
  self.assertEqual(combat['ubicado'],m.UBICADO_ROUNDS);self.assertIn(combat['donde'],m.ECO_PLACES);self.assertTrue(combat['escucho'])
  self.round('escuchar');self.assertLess(self.state['hp'],life)                             # la segunda seguida ya no estorba
  self.assertEqual(combat['ubicado'],m.UBICADO_ROUNDS)
  self.dice.value=.99;self.round('atacar');self.round('atacar');self.assertFalse(m.located(combat))
  self.assertTrue(any('La pierdes' in t for t in self.texts()))
  self.state['combat']=None;self.now+=600;crab=self.fight('patio_columnas','cangrejo_castanuela',big=True)
  self.round('escuchar');self.assertEqual(crab['ubicado'],m.UBICADO_ROUNDS+1)
  # Con el oído afinado por Gotera, escuchar enseña también lo que prepara.
  self.state['combat']=None;self.now+=600;self.state['flags'].append('ilmar_ul_oido_afinado');crab=self.fight('patio_columnas','cangrejo_castanuela',big=True)
  self.round('atacar');self.round('atacar');self.assertIsNone(self.engine.snapshot(self.char,self.world)['character']['combat']['prepared_action'])
  self.round('escuchar');self.assertIn(m.PROFILES['cangrejo_castanuela']['preparations'][0]['tell'],self.texts())

 def test_light_is_spent_once_and_each_creature_reacts_its_way(self):
  self.open_zone();[self.engine.add_item(self.state,'luz_medusa') for _ in range(3)];life=self.state['hp']
  combat=self.fight('patio_columnas','anguila_jardinera',big=True);items=len(self.state['inventory'])
  self.round('alumbrar');self.assertEqual(self.lights(),2);self.assertTrue(combat['luz'] and combat['luz_usada'])
  self.assertEqual(self.engine.snapshot(self.char,self.world)['character']['combat']['eco'],'Hay luz')
  second=self.choice('alumbrar');self.assertTrue(second['disabled']);self.assertEqual(second['reason'],'Ya hay luz. Guarda esa para después.')
  self.state['combat']['intervention']={'id':'alumbrar'};self.now+=4;self.engine.tick(self.char,self.world)   # ni forzada gasta otra
  self.assertEqual(self.lights(),2)
  if self.state['combat']:self.round('atacar')
  self.assertIsNone(self.state['combat']);self.assertTrue(any('le da pena' in t for t in self.texts()))        # la tímida se va: sin botín ni caída
  self.assertEqual((len(self.state['inventory']),self.state['hp']),(items,life));self.assertNotIn('last_recovery',self.state)
  self.now+=600;combat=self.fight('torre_hueca','pez_linterna_timido',big=True);self.round('alumbrar');self.assertTrue(combat.get('acercado'))
  self.state['combat']=None;self.now+=600;combat=self.fight('puente_susurros','calamar_capa',big=True)
  combat['profile']=dict(combat['profile'],accuracy=35);self.dice.value=.2;hp=self.state['hp'];self.round('alumbrar');self.assertEqual(self.state['hp'],hp)
  self.round('atacar');self.assertTrue(m.located(combat));self.round('atacar');self.round('atacar');self.assertTrue(m.located(combat))   # la luz dura todo el combate
  self.assertEqual(self.lights(),0)
  out=self.choice('alumbrar');self.assertTrue(out['disabled'])
  self.dice.value=0;self.round('huir');self.assertIsNone(self.state['combat']);self.now+=600;self.fight('puente_susurros','calamar_capa',big=True)   # huir apaga la luz de la sala
  out=self.choice('alumbrar');self.assertTrue(out['disabled']);self.assertEqual(out['reason'],'Buscas en la bolsa. No queda ni una luz. Toca escuchar.')
  self.assertEqual({self.content.creatures[c].get('light') for c in FAUNA}-{None},{'timida','curiosa','encandilada'})

 def test_bell_dodges_the_frontal_move_erases_the_ear_and_never_rings_twice(self):
  self.open_zone();combat=self.fight('patio_columnas','cangrejo_castanuela',big=True)
  bell=self.choice('tocar_campana');self.assertTrue(bell['disabled']);self.assertEqual(bell['reason'],'Hace falta una campana afinada en los Pilares.')
  self.state['flags'].append('ilmar_campana_afinada');self.assertFalse(self.choice('tocar_campana').get('disabled'))
  self.round('escuchar');self.assertTrue(m.located(combat))
  self.prepare(combat,'pellizco');self.dice.value=0;life=self.state['hp'];self.round('tocar_campana')
  self.assertEqual(self.state['hp'],life);self.assertFalse(m.located(combat))
  self.assertTrue(any('No te encuentra' in t for t in self.texts()))
  again=self.choice('tocar_campana');self.assertTrue(again['disabled']);self.assertEqual(again['reason'],'La campana sigue temblando; espera a que se calle.')
  self.dice.value=.99;self.round('atacar');self.assertFalse(self.choice('tocar_campana').get('disabled'))
  self.assertEqual(m.resolve_round.__globals__['ECO_BELL'],40)

 def test_winning_by_ear_is_recorded_but_not_with_light_nor_against_rivals(self):
  self.open_zone();combat=self.fight('patio_columnas','anguila_jardinera');self.round('escuchar')
  combat['hp']=1;self.dice.value=0;self.round('atacar')
  self.assertIsNone(self.state['combat']);self.assertIn('ilmar_ul_gano_a_oscuras',self.state['flags'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_oido_fino'],1)
  for cid,setup in (('estrella_canasta','alumbrar'),('estrella_canasta',None)):
   other=self.person(924 if setup else 925,'felaryn');self.open_zone(other['state']);self.engine.add_item(other['state'],'luz_medusa');self.now+=600
   combat=self.fight('jardin_piedra',cid,other);self.dice.value=.99
   if setup:self.round('escuchar',char=other);self.round(setup,char=other)
   combat['hp']=1;self.dice.value=0;self.round('atacar',char=other)
   self.assertIsNone(other['state']['combat']);self.assertNotIn('ilmar_ul_gano_a_oscuras',other['state']['flags'])
  rival=self.person(926,'humano');self.open_zone(rival['state']);self.go('casa_golpes',rival)
  if self.choice('acercarse','mazo',rival):self.act('acercarse','mazo',rival)
  self.act('combatir','mazo',rival);combat=rival['state']['combat'];self.assertTrue(combat['fijo'] and m.located(combat))
  self.dice.value=.99;self.round('escuchar',char=rival);combat['hp']=1;self.dice.value=0;self.round('atacar',char=rival)
  self.assertIsNone(rival['state']['combat']);self.assertIn('ilmar_mazo_promesa',rival['state']['flags'])
  self.assertNotIn('ilmar_ul_gano_a_oscuras',rival['state']['flags'])

 def test_listening_outside_combat_marks_the_round_of_the_night_watchman(self):
  self.open_zone();self.go('calle_ventanas');self.act('escuchar')
  self.assertIn('ilmar_ul_ronda_oida',self.state['flags']);self.assertTrue(self.texts()[0].strip())
  self.go('ilmar_canal_salida');self.act('escuchar');self.assertEqual(self.texts()[0],'Agua, madera y viento. Nada que no conozcas.')
  intent=self.engine.parse_intent(self.char,self.world,{'text':'oír'});self.assertEqual(intent['id'],'escuchar')

 # ── secretos, misterio, jefe
 def test_five_species_secrets_open_shortcuts_only_for_their_species(self):
  for species,room,action,direction,destination in SECRETS:
   with self.subTest(species=species):
    stranger=self.person(930,'humano' if species!='humano' else 'marevyn');self.open_zone(stranger['state'])
    native=self.person(931,species);self.open_zone(native['state'])
    for char in (stranger,native):self.go(destination,char);self.go(room,char)
    self.assertIsNone(self.choice(action,char=stranger));self.assertTrue(self.choice('mover',direction,char=stranger)['disabled'])
    self.assertTrue(self.choice('mover',direction,char=native)['disabled'])
    self.act(action,char=native);self.assertIsNone(self.choice(action,char=native));self.act('mover',direction,char=native)
    self.assertEqual(native['state']['location'],P+destination)
    self.assertFalse(self.choice('mover',OPPOSITE[direction],char=native)['disabled'])
    gates=[self.content.rooms[P+room]['exit_requirements'][direction],self.content.rooms[P+destination]['exit_requirements'][OPPOSITE[direction]]]
    self.assertEqual(gates[0]['requires_flags'],gates[1]['requires_flags'])

 def test_mystery_five_steps_open_the_slab_and_wonders_cost_one_light(self):
  self.open_zone();story=self.content.stories['ilmar_sereno_de_ul']
  self.assertEqual([s['flag'] for s in story['steps']],['ilmar_ul_arropados','ilmar_ul_ronda_oida','ilmar_ul_rastro','ilmar_ul_patron','ilmar_ul_misterio_cerrado'])
  self.go('farolar_escucha');self.assertIsNone(self.choice('ilmar_ul_juntar_noticias'))
  self.go('cupula_seca');self.act('examinar','sandalias');self.go('calle_ventanas');self.act('escuchar')
  self.go('umbral_losa');self.act('examinar','rastro');self.assertIsNone(self.choice('ilmar_ul_esperar_losa'))
  self.assertTrue({'ilmar_ul_arropados','ilmar_ul_ronda_oida','ilmar_ul_rastro'}<=set(self.state['flags']))
  self.go('farolar_escucha');self.act('ilmar_ul_juntar_noticias')
  for now in (2*3600,14*3600):                                           # el cierre no depende de la hora
   self.now=now+86400;self.go('umbral_losa');self.assertIsNotNone(self.choice('ilmar_ul_esperar_losa'))
  self.assertTrue(self.choice('mover','oeste')['disabled']);self.act('ilmar_ul_esperar_losa')
  self.assertTrue({'ilmar_ul_misterio_cerrado','ilmar_ul_farolar_confia'}<=set(self.state['flags']))
  self.assertIn('a medio cerrar',self.engine.room(self.char,self.world)['description'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_ronda_sereno'],1)
  self.act('mover','oeste');self.assertEqual(self.state['location'],P+'antesala')
  nana=next(p for p in self.engine.people(self.content.rooms[REFUGE],self.state,self.world,{'time_of_day':'Día'}) if p['id']=='nana_cobija')
  self.assertTrue(nana['topics'])
  # Maravillas: una luz por sala; los ojos felaryn las ven sin gastar.
  [self.engine.add_item(self.state,'luz_medusa') for _ in range(2)]
  for room,action,flag in (('casa_mosaico','ilmar_ul_luz_mosaico','ilmar_ul_maravilla_mosaico'),('techo_conchas','ilmar_ul_luz_techo','ilmar_ul_maravilla_techo')):
   self.go(room);before=self.lights();self.act(action);self.assertEqual(self.lights(),before-1);self.assertIn(flag,self.state['flags'])
   self.assertIsNone(self.choice(action))
  self.go('sala_quieta');self.assertIsNone(self.choice('ilmar_ul_luz_espejo'))                      # sin luz no se ofrece
  cat=self.person(932,'felaryn');self.open_zone(cat['state']);self.go('sala_quieta',cat)
  self.act('ilmar_ul_ver_espejo',char=cat);self.assertIn('ilmar_ul_maravilla_espejo',cat['state']['flags'])
  self.go('fuente_gotas');self.act('ilmar_ul_gotas_pregunta');self.act('ilmar_ul_gotas_agua');self.assertNotIn('ilmar_ul_oido_afinado',self.state['flags'])
  self.act('ilmar_ul_gotas_piedra');self.assertIn('ilmar_ul_oido_afinado',self.state['flags'])

 def boss_fight(self,char):
  state=char['state'];self.open_zone(state);state['flags'].append('ilmar_ul_misterio_cerrado');self.go('escalera_honda',char)
  if self.choice('acercarse',BOSS,char):self.act('acercarse',BOSS,char)
  self.act('combatir',BOSS,char);return state['combat']

 def test_boss_is_prepared_softened_kind_and_written_to_world_legends(self):
  profile=m.PROFILES[BOSS]
  self.assertIn(BOSS,m.LEGEND_BOSSES);self.assertEqual(m.PARTY_HP[BOSS],2.9)
  self.assertEqual([p['id'] for p in profile['preparations']],['chorro_reversa','vuelta_caracol','arrullo','apagon'])
  self.assertEqual(len(profile['desgaste']),4);self.assertTrue(profile['escala_jugador'])
  self.assertLessEqual(profile['damage'],m.PROFILES['cangrejo_ermitaño_colosal']['damage'])
  self.open_zone();self.go('escalera_honda')
  self.assertIsNone(self.choice('acercarse',BOSS) or self.choice('combatir',BOSS))                 # sin cerrar el misterio no hay jefe
  combat=self.boss_fight(self.char);full=combat['profile']['hp'];self.assertEqual(combat['profile']['level'],42)
  life=self.state['hp'];[self.engine.add_item(self.state,'luz_medusa') for _ in range(2)]
  # Apagón sin luz ni oído: no hace nada. Con luz: la apaga y deja el farol.
  self.prepare(combat,'apagon');self.dice.value=0;self.round('defender','resistir')
  self.assertTrue(any('no había nada que apagar' in t for t in self.texts()));self.assertEqual(self.state['hp'],life)
  self.dice.value=.99;self.round('alumbrar');self.assertTrue(combat['luz']);self.assertIsNotNone(self.state['combat'])   # el jefe no se va con la luz
  self.prepare(combat,'apagon');self.dice.value=0;self.round('defender','resistir')
  self.assertNotIn('luz',combat);self.assertTrue(any('Es luz de andar' in t for t in self.texts()));self.assertEqual(self.state['hp'],life)
  self.assertTrue(any(i['id']=='farol_ul' for i in self.state['inventory']) or 'ilmar_ul_farol' in self.state['flags'])
  # Arrullo: una acción perdida, con motivo en cada botón; la campana lo evita. Chorro: pierdes el oído y luego choca.
  self.prepare(combat,'arrullo');self.round('defender','resistir');self.assertTrue(combat['dormido']);self.assertEqual(self.state['hp'],life)
  self.assertTrue(all(a.get('disabled') and 'arrullo' in a['reason'] for a in self.choices() if a['id'] in ('atacar','escuchar','defender','alumbrar')))
  with self.assertRaises(RuleError):self.act('atacar')
  combat['prepared']=False;self.dice.value=.99;hp=combat['hp'];self.round();self.assertEqual(combat['hp'],hp);self.assertNotIn('dormido',combat)
  self.state['flags'].append('ilmar_campana_afinada');self.prepare(combat,'arrullo');self.dice.value=0;self.round('tocar_campana');self.assertNotIn('dormido',combat)
  self.dice.value=.99;self.round('escuchar');self.assertTrue(m.located(combat))
  self.prepare(combat,'chorro_reversa');self.round('defender','resistir');self.assertFalse(m.located(combat));self.assertEqual(self.state['hp'],life)
  combat['prepared']=False;self.round('escuchar');self.assertEqual(combat['ubicado'],m.UBICADO_ROUNDS+1);self.assertTrue(any('Chocó con una columna' in t for t in self.texts()))
  # La Vuelta de caracol es lo único que quita vida, y la campana no la anula contra el jefe.
  self.prepare(combat,'vuelta_caracol');self.dice.value=0;self.round('defender','resistir');self.assertLess(self.state['hp'],life)
  # Caer: sin susto, en la cocina de Nana, y la próxima vez viene más blando.
  self.prepare(combat,'vuelta_caracol');self.state['hp']=1;self.round('defender','resistir')
  self.assertIsNone(self.state['combat']);self.assertEqual(self.state['location'],REFUGE)
  fall=next(t for t in self.texts() if 'manta de alga' in t)
  self.assertTrue(fall.startswith('Te sientas en el suelo, mareado.'));self.assertNotIn('Recuperas el conocimiento',fall);self.assertNotIn('campana te sube',fall)
  self.assertEqual(self.state['alivio'][BOSS],1)
  self.go('escalera_honda');self.act('acercarse',BOSS) if self.choice('acercarse',BOSS) else None;self.act('combatir',BOSS);combat=self.state['combat']
  self.assertEqual(combat['profile']['hp'],round(full*.9))
  self.dice.value=.99;self.round('escuchar');combat['hp']=1;self.dice.value=0;self.round('atacar')
  self.assertIsNone(self.state['combat']);self.assertIn(BOSS,self.world['legends'])
  texts=self.texts()
  self.assertTrue(any(t.startswith('Vences al Guardián de la Escalera Honda.') for t in texts));self.assertFalse(any('ya no puede seguir' in t for t in texts))
  self.assertTrue({WON,'ilmar_ul_ciudad_visita'}<=set(self.state['flags']))
  self.assertTrue(any(i['id']=='espiral_sereno' for i in self.state['inventory']))
  self.assertEqual(self.content.items['espiral_sereno']['slot'],'amuleto')
  self.assertFalse(any(s['creature']==BOSS for s in self.engine.room(self.char,self.world)['signals'] if self.engine.allowed(s,self.state,self.world)))
  self.assertIn('te deja el primero',self.engine.room(self.char,self.world)['description'])
  for direction,destination in (('oeste','rellano'),('norte','cuarto_sereno')):
   self.go('escalera_honda');self.act('mover',direction);self.assertEqual(self.state['location'],P+destination)
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_primer_escalon'],1);self.assertEqual(len(ACHIEVEMENTS),91)
  self.go('umbral_losa');self.assertIn('entreabierta',self.engine.room(self.char,self.world)['description'])

 def test_every_preparation_comes_when_alternating_listening_and_attack_alone_and_in_pairs(self):
  cycle=['chorro_reversa','vuelta_caracol','arrullo','apagon','chorro_reversa']
  combat=self.boss_fight(self.char);seen=[];combat['profile']=dict(combat['profile'],hp=10**6);combat['hp']=10**6
  for index,_ in enumerate(cycle):
   seen.append(combat['prepared_action']['id']);self.round('escuchar' if index%2 else 'atacar')
  self.assertEqual(seen,cycle)
  self.state['combat']=None;self.world.pop('encounters',None);self.world.pop('creature_states',None)
  other=self.person(935,'vesperi');party=[self.char,other];mine=self.boss_fight(self.char);self.boss_fight(other);seen=[]
  for first,second in (('atacar','escuchar'),('escuchar','atacar'),('atacar','atacar'),('escuchar','escuchar'),('atacar','escuchar')):
   seen.append(mine['prepared_action']['id']);self.act(first);self.act(second,char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.assertEqual(seen,cycle)
  self.assertEqual(other['state']['combat']['prepared_action']['id'],mine['prepared_action']['id'])

 def test_winner_can_accompany_without_loot_legend_or_achievement(self):
  won=f'victoria:{P}escalera_honda:{BOSS}';self.open_zone();self.state['flags']+=['ilmar_ul_misterio_cerrado',won];self.go('escalera_honda')
  self.assertIsNone(self.choice('acercarse',BOSS) or self.choice('combatir',BOSS))
  other=self.person(936,'dravak');self.boss_fight(other)
  self.act('combatir',BOSS);combat=self.state['combat'];self.assertTrue(combat['companion'])
  xp,items,seals=self.state['xp'],len(self.state['inventory']),self.state['seals']
  def turn():
   self.act('atacar');self.act('atacar',char=other);self.now+=4;self.engine.tick_shared([self.char,other],self.world)
  turn()
  for char in (self.char,other):char['state']['combat']['hp']=1
  self.world['creature_states'][P+'escalera_honda:'+BOSS]['hp']=1;self.dice.value=0;turn()
  self.assertIsNone(self.state['combat']);self.assertIsNone(other['state']['combat'])
  self.assertEqual((self.state['xp'],len(self.state['inventory']),self.state['seals']),(xp,items,seals))
  self.assertNotIn(WON,self.state['flags']);self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_primer_escalon'],0)
  self.assertTrue(any(i['id']=='espiral_sereno' for i in other['state']['inventory']))
  self.assertIn('Buzo936',json.dumps(self.world['legends'],ensure_ascii=False));self.assertNotIn('Buzo921',json.dumps(self.world['legends'],ensure_ascii=False))

 def test_light_is_shared_by_the_party(self):
  other=self.person(937,'marevyn');self.open_zone();self.open_zone(other['state']);self.engine.add_item(self.state,'luz_medusa')
  for char in (self.char,other):self.fight('puente_susurros','calamar_capa',char)
  party=[self.char,other]
  self.act('alumbrar');self.act('atacar',char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.assertTrue(other['state']['combat']['luz']);self.assertEqual(self.engine.snapshot(other,self.world)['character']['combat']['eco'],'Hay luz')
  # Quien entra tarde al mismo combate hereda la luz de la sala, solo o en grupo, y lo que la luz ya decidió.
  late=self.person(938,'dravak');self.open_zone(late['state']);joined=self.fight('puente_susurros','calamar_capa',late)
  self.assertTrue(joined['luz'] and joined['luz_usada']);self.assertFalse(joined.get('aviso_oculto'))
  solo=self.person(940,'humano');self.open_zone(solo['state']);self.engine.add_item(solo['state'],'luz_medusa')
  mine=self.fight('patio_columnas','anguila_jardinera',solo,big=True);self.round('alumbrar',char=solo)
  late=self.person(941,'dravak');self.open_zone(late['state']);joined=self.fight('patio_columnas','anguila_jardinera',late)
  self.assertEqual((joined['luz'],joined['luz_usada'],joined['se_va']),(True,True,mine['se_va']))
  fresh=self.person(939,'humano');self.open_zone(fresh['state']);self.assertNotIn('luz',self.fight('calle_tinajas','camaron_tronador',fresh))

 def test_light_of_a_finished_fight_is_not_inherited_hours_later(self):
  self.open_zone();self.engine.add_item(self.state,'luz_medusa')
  combat=self.fight('puente_susurros','calamar_capa',big=True);self.round('alumbrar');self.assertTrue(combat['luz'])
  key=P+'puente_susurros:calamar_capa';self.assertTrue(self.world['creature_states'][key]['eco']['luz'])
  self.state['hp']=1;self.dice.value=0;self.round('defender','resistir')
  self.assertIsNone(self.state['combat']);self.assertEqual(self.state['location'],REFUGE)
  self.assertNotIn('eco',self.world.get('creature_states',{}).get(key,{}))
  self.now+=3*3600;later=self.person(942,'vesperi');self.open_zone(later['state'])
  fresh=self.fight('puente_susurros','calamar_capa',later)
  self.assertNotIn('luz',fresh);self.assertNotIn('luz_usada',fresh)
  self.assertEqual(self.engine.snapshot(later,self.world)['character']['combat']['eco'],'Oscuridad: no sabes dónde está')
  # Aunque quedara el dato viejo guardado, sin combate vivo de otra persona no se hereda.
  later['state']['combat']=None;self.world['encounters'].pop(key,None)
  self.world.setdefault('creature_states',{}).setdefault(key,{})['eco']={'luz':True,'luz_usada':True}
  self.now+=600;self.go('puente_susurros');self.assertNotIn('luz',self.fight('puente_susurros','calamar_capa'))

 def test_the_fallen_wake_in_nana_kitchen_of_their_own_zone(self):
  """El refugio lo elige Content.recovery_zone (prefijo ilmar_ul) y lo busca Engine.nearest_settlement, llamado por Engine.death."""
  refuge=self.content.rooms[REFUGE]
  self.assertEqual((refuge['kind'],refuge['safe'],refuge['recovery_service']),('settlement',True,True))
  for rid in self.rooms():self.assertEqual(self.engine.nearest_settlement(rid)[0],REFUGE,rid)
  self.assertNotEqual(self.engine.nearest_settlement(BORDE)[0],REFUGE)
  self.open_zone();self.fight('patio_columnas','cangrejo_castanuela');self.state['hp']=1;self.dice.value=0;self.round('defender','resistir')
  self.assertEqual(self.state['location'],REFUGE);self.assertGreater(self.state['hp'],1)
  self.assertTrue(any('ella te sopla el caldo' in t for t in self.texts()))
  # Caer en una sala de inmersión de Ul tampoco antepone la campana: el texto de Nana va solo.
  self.fight('pozo_cuerdas','medusa_farola');self.assertIn('air',self.state['combat']);self.state['hp']=1;self.round('defender','resistir')
  fall=next(t for t in self.texts() if 'manta de alga' in t)
  self.assertTrue(fall.startswith('Te sientas en el suelo, mareado.'));self.assertNotIn('campana te sube',fall)
  for rid in (BORDE,'ilmar_arr_primer_pilar'):self.assertNotIn('strict',self.content.rooms[rid]['exit_requirements']['sur'])
  strict=[(rid,d) for rid,room in self.content.rooms.items() if room['region']=='ilmar' and rid.startswith(P) for d,g in room['exit_requirements'].items() if g.get('strict')]
  self.assertEqual(len(strict),10)
  self.assertIsNotNone(self.choice('recuperacion') or self.choice('descansar'))

 # ── habitantes, rivales, pesca, hallazgos
 def test_residents_rivals_fishing_and_finds(self):
  ilmar=[npc for npc in self.content.npcs.values() if self.content.rooms[npc['home_room']]['region']=='ilmar']
  self.assertEqual(len(ilmar),42)
  for npc_id in ('pabilo','quedita','nana_cobija','quinque','tiento','chispa','tio_sedal','gotera','calma'):
   self.assertGreaterEqual(len(self.content.npcs[npc_id]['topics']),3,npc_id)
  for rival in ('mazo','tintin','bostezo'):
   self.assertEqual(self.content.creatures[rival]['victory_flags'],[f'ilmar_{rival}_promesa'])
   self.assertNotRegex(self.content.creatures[rival]['defeat_text'],r'(?i)matar|muere')
  self.open_zone();self.go('casa_golpes');self.assertIn('cruces de gis',self.engine.room(self.char,self.world)['description'])
  self.state['flags']+=['ilmar_mazo_promesa','ilmar_tintin_promesa','ilmar_bostezo_promesa']
  self.assertIn('borradas',self.engine.room(self.char,self.world)['description'])
  self.assertFalse([s for s in self.engine.room(self.char,self.world)['signals'] if self.engine.allowed(s,self.state,self.world)])
  for cid in (*FAUNA,BOSS):
   creature=self.content.creatures[cid];self.assertTrue(39<=m.PROFILES[cid]['level']<=42)
   self.assertTrue(all(creature.get(field) for field in ('description','presagio','warning','habitat','combat_intro','defeat_text','illustration','sound')),cid)
   if cid!=BOSS:self.assertIn(f'material_{cid}',self.content.items)
  self.dice.value=0
  for room,rare,hour,word in (('boya_ojo','pez_volador_ojo',12,'maroma'),('farolar_pesca','pez_farolito',23,'no es medusa')):
   for now,expected in ((hour,True),((hour+12)%24,False)):
    self.now=now*3600+self.now//86400*86400+86400;self.go(room);self.state['fishing']={};self.world['fishing_stock']={}
    before=sum(i['quantity'] for i in self.state['inventory'] if i['id']==rare)
    self.act('pescar');self.assertEqual(sum(i['quantity'] for i in self.state['inventory'] if i['id']==rare)-before,int(expected),(room,now))
    self.assertEqual(any(word in t for t in self.texts()),expected,(room,now))
    self.assertFalse(any(t.startswith('Entre el agua ves') for t in self.texts()))
  zone=self.content.regions['ilmar']['search_zones']['ilmar_ul']
  self.assertFalse(any('sardina' in json.dumps(entry,ensure_ascii=False).casefold() for entry in (zone['finds'],zone['traces'],zone['empty'])))
  self.assertTrue(all(len(text)>20 for text in zone['empty']))
  for value in (0,.99):
   self.now+=3600;self.go('jardin_piedra');self.dice.value=value;self.act('buscar');self.assertTrue(all(len(t)>20 for t in self.texts()),value)

 def test_mud_and_rpg_show_the_same_echo_line_and_actions(self):
  for client in ('client/app.js','client-rpg/rpg.js'):
   source=(ROOT/client).read_text()
   self.assertIn('combat.eco',source,client)
   for action in ('alumbrar','tocar_campana'):self.assertIn(f"'{action}'",source,client)

if __name__=='__main__':unittest.main()
