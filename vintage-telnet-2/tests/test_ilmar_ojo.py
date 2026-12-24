"""Zona 5 del Mar de Ilmar: El Ojo de la Marea. Apertura, Tormenta, misterio, secretos, retos de dos y el Leviatán."""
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
P='ilmar_ojo_'
BOYA='ilmar_ul_boya_ojo'
BOSS='leviatan_ilmar'
WON='ilmar_leviatan_despierto'
REFUGE=P+'vuelta_cuidados'
SECRETS=[('vesperi','rizo_truenos',P+'oir_truenos','oeste','ventana_calma'),
         ('marevyn','rizo_remolino',P+'sentir_costura','oeste','balsa_madrugadores'),
         ('felaryn','rizo_sombra',P+'ver_sombra','oeste','jardin_velas'),
         ('dravak','rizo_granizo',P+'aguantar_granizo','sur','vuelta_cosecha'),
         ('humano','faro_sin_luz',P+'leer_faro','sur','bajo_tortuga')]
TEXT_FIELDS=('description','dawn','day','dusk','night','rain','clear','return','brief')
FAUNA=('pez_volador_rizo','petrel_bailarin','medusa_vela','pez_tambor','anguila_chispa','delfin_bromista','tortuga_boya','pez_vela_relampago','narval_veleta')
OPPOSITE={'norte':'sur','sur':'norte','este':'oeste','oeste':'este'}
PARTY=(P+'timon_de_dos',P+'banca_de_dos',P+'contestar_de_dos')

class Dice:
 """0 = todo acierta; .99 = nadie acierta."""
 def __init__(self):self.value=.99
 def random(self):return self.value

class OjoTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.content=Content(ROOT/'content')
 def setUp(self):
  self.now=12*3600;self.dice=Dice();self.engine=Engine(self.content,lambda:self.now,self.dice)
  self.world={'flags':[],'deaths':{},'version':0}
  self.char=self.person(951,'humano');self.state=self.char['state']
 def person(self,cid,species,room=BOYA,cls='juramentado'):
  state=m.new_state(species,cls,'home:test',self.now)
  char={'id':cid,'name':f'Remero{cid}','species':species,'class_id':cls,'status':'active','state':state}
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
 def boss_fight(self,char):
  char['state']['flags']+=[f for f in ('ilmar_zona5_abierta','ilmar_ojo_misterio_cerrado') if f not in char['state']['flags']];self.go('pupila',char)
  if self.choice('acercarse',BOSS,char):self.act('acercarse',BOSS,char)
  self.act('combatir',BOSS,char);return char['state']['combat']
 def open_zone(self,state=None):(state or self.state)['flags'].extend(['ilmar_ul_sabe_escuchar','ilmar_tiro_sabe_latido','ilmar_zona5_abierta'])
 def rooms(self):return {rid:room for rid,room in self.content.rooms.items() if rid.startswith(P)}
 def prepare(self,combat,prep_id):
  preps=combat['profile']['preparations']+combat['profile'].get('preparations_fase2',[])
  combat['prepared_action']=next(p for p in preps if p['id']==prep_id);combat['prepared']=True
 def leave(self,char=None):
  """Sale del combate huyendo, por el flujo real."""
  char=char or self.char;dice=self.dice.value;self.dice.value=0
  for _ in range(10):
   if not char['state']['combat']:break
   char['state']['combat']['prepared']=False;self.round('huir',char=char)
  self.dice.value=dice;self.assertIsNone(char['state']['combat'])
  self.assertNotIn(f"{char['state']['location']}:",' '.join(self.world.get('encounters',{})))
 def together(self,*chars):self.world['presence']={str(c['id']):{'room':c['state']['location'],'at':self.now} for c in chars}
 def person_in(self,npc_id,room):return next((p for p in self.engine.people(self.content.rooms[room],self.state,self.world,{'time_of_day':'Día'}) if p['id']==npc_id),None)

 # ── mapa, salas y textos
 def test_forty_rooms_grid_scenes_and_walk_without_secrets_or_wins(self):
  rooms=self.rooms();self.assertEqual(len(rooms),40)
  positions=self.content.spatial['positions']
  self.assertEqual(len({tuple(positions[rid]) for rid in rooms}),40)
  self.assertTrue(all(27<=positions[rid][0]<=34 and 50<=positions[rid][1]<=54 for rid in rooms))
  self.assertEqual(self.content.rooms[BOYA]['exits']['sur'],P+'puerta_nubes')
  self.assertEqual(self.content.rooms['ilmar_arch_errante_mirador']['exits']['sur'],P+'corriente_norte')
  for rid,room in rooms.items():
   self.assertEqual(self.content.recovery_zone(rid),'ilmar_ojo')
   self.assertEqual(len(room['examine']),3,rid);self.assertTrue(room['listen']['text'].strip(),rid)
   for direction,destination in room['exits'].items():
    self.assertIn(destination,self.content.rooms,(rid,direction))
    self.assertEqual(self.content.rooms[destination]['exits'][OPPOSITE[direction]],rid)
    dx,dy=(positions[destination][i]-positions[rid][i] for i in (0,1))
    self.assertTrue({'norte':dx==0 and dy<0,'sur':dx==0 and dy>0,'este':dy==0 and dx>0,'oeste':dy==0 and dx<0}[direction],(rid,direction))
    # De cada sala se vuelve a la anterior sin objetos ni flags.
    # (la Pupila y el Horizonte solo se pisan con la flag que pide su puerta)
    back=self.content.rooms[destination].get('exit_requirements',{}).get(OPPOSITE[direction])
    forward=room.get('exit_requirements',{}).get(direction,{})
    if destination in rooms and back and rid not in (P+'pupila',P+'horizonte'):self.assertLessEqual(set(back['requires_flags']),set(forward.get('requires_flags',[])),(destination,rid))
   scene=json.loads((ROOT/'client-rpg/scenes'/f'{rid}.json').read_text())
   self.assertTrue((ROOT/'client-rpg/tiled'/f'{rid}.tmj').is_file())
   self.assertEqual({e['direction'] for e in scene['exits']},set(room['exits']))
   self.assertEqual({n['id'] for n in scene['npcs']},set(room['npcs']))
   self.assertEqual({c['id'] for c in scene['creatures']},{s['creature'] for s in room.get('signals',[])+room.get('wildlife_pool',[])})
  for rid in (BOYA,'ilmar_arch_errante_mirador'):
   scene=json.loads((ROOT/'client-rpg/scenes'/f'{rid}.json').read_text())
   self.assertEqual({e['direction'] for e in scene['exits']},set(self.content.rooms[rid]['exits']))
   self.assertEqual({n['id'] for n in scene['npcs']},set(self.content.rooms[rid]['npcs']))
  # Todo se alcanza sin secretos de especie ni combates: solo la Pupila y el Horizonte piden historia.
  for flags,expected in ((set(),38),({'ilmar_ojo_misterio_cerrado'},39),({'ilmar_ojo_misterio_cerrado',WON},40)):
   seen={P+'puerta_nubes'};queue=[P+'puerta_nubes']
   while queue:
    rid=queue.pop(0)
    for direction,destination in rooms[rid]['exits'].items():
     gate=rooms[rid].get('exit_requirements',{}).get(direction,{})
     self.assertFalse(gate.get('requires_items') or gate.get('requires_species'),(rid,direction))
     if destination in rooms and destination not in seen and set(gate.get('requires_flags',[]))<=flags:seen.add(destination);queue.append(destination)
   self.assertEqual(len(seen),expected,flags)
  for rid,room in rooms.items():
   for entry in [*room['actions'],*room['exit_requirements'].values(),room['listen'],*room.get('signals',[])]:
    self.assertNotIn('requires_time',entry,rid);self.assertNotIn('requires_weather',entry,rid)

 def test_room_texts_have_no_template_and_share_no_sentence(self):
  owner={}
  for rid,room in self.rooms().items():
   self.assertGreaterEqual(len(room['description']),160,rid)
   texts=[room[field] for field in TEXT_FIELDS]+list(room['look'].values())+[room['listen']['text']]
   for target,value in room['examine'].items():texts.append(value if isinstance(value,str) else value['text'])
   self.assertEqual(set(room['look']),set(room['exits']),rid)
   for text in texts:
    self.assertTrue(text.strip(),rid);self.assertNotIn('Observas ',text,rid)
    for sentence in re.split(r'(?<=[.!?»])\s+',text):
     key=sentence.strip().casefold()
     if len(key)<8:continue
     self.assertIn(owner.setdefault(key,rid),(rid,),f'{rid} y {owner[key]} comparten: {sentence}')
   for state in room.get('states',[]):
    self.assertTrue(set(state['overrides'])<={'description','brief','day','examine','listen','art_variant','adversary_prose'},rid)
    if 'description' in state['overrides']:self.assertGreaterEqual(len(state['overrides']['description']),160,rid)

 # ── apertura
 def test_zone_opens_only_with_boat_and_rule_and_one_tiro_at_a_time(self):
  south=self.choice('mover','sur');self.assertTrue(south['disabled']);self.assertIn('barca que aguante',south['reason'])
  with self.assertRaises(RuleError):self.act('mover','sur')
  self.assertIsNone(self.person_in('tiro_capitan',BOYA))
  self.go('ilmar_astillero');self.assertIsNotNone(self.person_in('ilmar_tiro','ilmar_astillero'))
  self.state['flags'].append('ilmar_tiro_sabe_latido')
  self.assertIsNone(self.person_in('ilmar_tiro','ilmar_astillero'));self.assertIsNotNone(self.person_in('tiro_capitan',BOYA))
  self.assertFalse([a for a in self.content.rooms['ilmar_astillero']['actions'] if self.engine.allowed(a,self.state,self.world)])
  self.go(BOYA);self.assertIsNone(self.choice(P+'zarpar'))                         # sin barca
  self.act(P+'ver_barca');self.assertIn('ilmar_ojo_barca_lista',self.state['flags'])
  self.assertIsNone(self.choice(P+'zarpar'))                                       # barca sin la regla
  # Las respuestas de Calma no salen sin su pregunta, y la pregunta no sale sin que Tiro sepa qué late.
  stranger=self.person(957,'felaryn','ilmar_ul_farolar_vigia')
  self.assertFalse({a['id'] for a in self.choices(stranger)}&{P+'pregunta_regla',P+'regla_de_frente',P+'regla_a_favor',P+'regla_esperar'})
  self.go('ilmar_ul_farolar_vigia');self.assertIsNone(self.choice(P+'regla_a_favor'))
  self.act(P+'pregunta_regla');self.assertIn('¿Cómo se le entra?',self.texts()[0]);self.assertIsNone(self.choice(P+'pregunta_regla'))
  self.act(P+'regla_de_frente');self.act(P+'regla_esperar')
  self.assertNotIn('ilmar_ojo_regla_vuelta',self.state['flags'])
  self.act(P+'regla_a_favor');self.assertIsNone(self.choice(P+'regla_de_frente'))
  self.go(BOYA);self.act(P+'zarpar');self.assertIn('ilmar_zona5_abierta',self.state['flags'])
  self.assertIsNone(self.choice('ilmar_ul_intentar_ojo'))
  self.act('mover','sur');self.assertEqual(self.state['location'],P+'puerta_nubes')
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_barca_aguanta'],1)
  # El atajo de la Isla: cerrado antes de entrar por la Boya, abierto después y de ida y vuelta.
  other=self.person(952,'vesperi','ilmar_arch_errante_mirador');gate=self.choice('mover','sur',char=other)
  self.assertTrue(gate['disabled']);self.assertIn('Boya del Ojo',gate['reason'])
  self.go('ilmar_arch_errante_mirador');self.act('mover','sur');self.assertEqual(self.state['location'],P+'corriente_norte')
  self.act('mover','norte');self.assertEqual(self.state['location'],'ilmar_arch_errante_mirador')

 def test_closed_exits_show_their_text_and_shortcuts_are_strict(self):
  self.open_zone()
  for rid,room in self.rooms().items():
   for direction,gate in room['exit_requirements'].items():
    self.go(rid);exit=self.choice('mover',direction);self.assertTrue(exit['disabled'],(rid,direction));self.assertEqual(exit['reason'],gate['text'])
  for species,room,action,direction,destination in SECRETS:
   for rid,way in ((room,direction),(destination,OPPOSITE[direction])):self.assertTrue(self.content.rooms[P+rid]['exit_requirements'][way]['strict'],rid)
   other=self.person(960,'vesperi' if species!='vesperi' else 'humano');self.open_zone(other['state'])
   self.go(destination,other);self.go(room,other)                                 # conocer los dos extremos no abre el atajo
   self.assertIsNone(self.choice(action,char=other));self.assertTrue(self.choice('mover',direction,char=other)['disabled'],room)
   owner=self.person(961,species);self.open_zone(owner['state']);self.go(room,owner);self.act(action,char=owner)
   self.assertIsNone(self.choice(action,char=owner))
   self.act('mover',direction,char=owner);self.assertEqual(owner['state']['location'],P+destination)
  strict=[(rid,d) for rid,room in self.rooms().items() for d,g in room['exit_requirements'].items() if g.get('strict')]
  self.assertEqual(len(strict),10)

 # ── la Tormenta
 def test_firm_stays_between_zero_and_max_and_an_unanswered_wave_costs_no_life(self):
  self.open_zone();combat=self.fight('rizo_lluvia','pez_volador_rizo',big=True);combat['gust_every']=1
  self.assertEqual(combat['firme'],m.FIRME_MAX);self.assertIsNone(self.choice('sostener'))      # llena y sin ola a la vista
  combat['ola_vista']=False;life=self.state['hp']
  for expected in (2,1,0,0):
   self.round('defender','resistir');self.assertEqual(combat['firme'],expected);self.assertEqual(self.state['hp'],life)
  self.assertEqual(self.engine.snapshot(self.char,self.world)['character']['combat']['barca'].split(' · ')[0],'La barca baila')
  self.round('sostener');self.assertEqual(combat['firme'],m.FIRME_MAX)
  again=self.choice('sostener');self.assertTrue(again['disabled'])
  with self.assertRaises(RuleError):self.act('sostener')
  # Montar sin ola no da nada.
  combat['gust_every']=0;combat['prepared']=False;combat.pop('acercado',None)
  self.round('montar_ola');self.assertNotIn('acercado',combat);self.assertTrue(any('no viene' in t for t in self.texts()))
  self.assertEqual(m.ola_adelanto(4,{'ilmar_ojo_ve_venir'}),2);self.assertEqual([m.ola_adelanto(n,{'ilmar_ojo_ve_venir'}) for n in (4,3,2,1)],[2,2,1,0])
  self.assertEqual(m.ola_adelanto(4,()),0)

 def test_drum_roll_hides_the_wave_from_events_json_and_actions_for_every_class(self):
  for cls in ('juramentado','arcano','sombra','artifice'):
   char=self.person(970,'humano',cls=cls);self.open_zone(char['state']);char['state']['flags'].append('ilmar_ojo_ve_venir')
   combat=self.fight('rizo_truenos','pez_tambor',char,big=True);hidden=0
   for _ in range(14):
    self.round('defender','resistir',char)
    prep=combat.get('prepared_action') or {}
    if combat.get('prepared') and prep.get('id')=='redoble' and m.storm_gust(combat,combat['round']):
     hidden+=1;seen=json.dumps(self.engine.snapshot(char,self.world),ensure_ascii=False)+json.dumps(self.choices(char),ensure_ascii=False)
     for word in ('Viene una ola','Una ola larga','la que sigue es la grande','ola_vista','gust'):self.assertNotIn(word,seen,(cls,combat['round']))
     if combat['firme']>=m.FIRME_MAX:self.assertIsNone(self.choice('sostener',char=char),cls)
   self.assertGreater(hidden,0,cls)
   self.leave(char)

 def test_seeing_waves_come_warns_as_many_rounds_ahead_as_the_storm_allows(self):
  for flags in ((),('ilmar_ojo_ve_venir',)):
   for room,cid in (('rizo_lluvia','pez_volador_rizo'),('rizo_cresta','petrel_bailarin'),('rizo_truenos','pez_volador_rizo'),('aguas_dos_regata','pez_vela_relampago')):
    char=self.person(971,'marevyn');self.open_zone(char['state']);char['state']['flags']+=list(flags)
    combat=self.fight(room,cid,char,big=True);every=combat['gust_every'];warned=wave=None
    for tick in range(8):
     combat['prepared']=False
     if wave is None and m.storm_gust(combat,combat['round']) and warned is not None:wave=tick
     self.round('defender','resistir',char)
     if warned is None and any('la que sigue es la grande' in t for t in self.texts(char)):warned=tick
    lead=m.ola_adelanto(every,char['state']['flags'])
    if lead:self.assertEqual(wave-warned,lead+1,(room,flags))
    else:self.assertIsNone(warned,(room,flags))
    self.leave(char)

 def test_jellyfish_and_flying_fish_tricks_and_the_dolphin_game(self):
  self.open_zone();self.dice.value=0
  combat=self.fight('rizo_espuma','medusa_vela',big=True);combat['gust_every']=1;combat['prepared']=False;life=self.state['hp']
  self.round('defender','resistir');self.assertEqual(self.state['hp'],life);self.assertTrue(any('Pierden su turno' in t for t in self.texts()))
  self.leave()
  combat=self.fight('rizo_lluvia','pez_volador_rizo',big=True);combat['gust_every']=1;combat['prepared']=False;combat['firme']=1
  self.round('sostener');self.assertEqual(self.state['hp'],life);self.assertTrue(any('por encima de la vela' in t for t in self.texts()))
  combat['prepared']=False;self.round('defender','resistir');self.assertLess(self.state['hp'],life)          # sin responder a la ola, sí pega
  self.state['hp']=m.hp_max(self.state);self.leave()
  # El delfín se va contento a la segunda ola bien montada: sin botín, sin experiencia y con su entrada de bestiario.
  self.dice.value=.99;combat=self.fight('rizo_sur','delfin_bromista',big=True);combat['gust_every']=1
  items,xp=len(self.state['inventory']),self.state['xp']
  for _ in range(2):combat['prepared']=False;self.round('montar_ola')
  self.assertIsNone(self.state['combat']);self.assertEqual((len(self.state['inventory']),self.state['xp']),(items,xp))
  self.assertTrue(any('da el juego por ganado' in t for t in self.texts()));self.assertEqual(self.state['bestiary']['delfin_bromista']['status'],'encontrado')
  self.assertNotIn(P+'rizo_sur:delfin_bromista',self.world.get('encounters',{}));self.assertNotIn(P+'rizo_sur:delfin_bromista',self.world.get('creature_states',{}))

 def test_a_party_that_flees_leaves_no_encounter_nor_shared_boat_or_echo(self):
  for room,creature,flags in ((P+'rizo_cresta','petrel_bailarin',['ilmar_zona5_abierta']),('ilmar_ul_calle_tinajas','camaron_tronador',['ilmar_ul_farol','ilmar_ul_sabe_escuchar','ilmar_zona4_abierta'])):
   party=[self.person(980,'humano',room),self.person(981,'dravak',room)];key=f'{room}:{creature}'
   self.world.setdefault('wildlife',{})[room]={'signal':{'creature':creature,'level':m.PROFILES[creature]['level'],'text':'x'},'until':self.now+900}
   for char in party:char['state']['flags']+=flags;self.act('combatir',creature,char);char['state']['combat']['profile']['hp']=10**6;char['state']['combat']['hp']=10**6
   self.world['creature_states'][key]['hp']=10**6;self.dice.value=0
   for _ in range(8):
    fighting=[c for c in party if c['state']['combat']]
    if not fighting:break
    for char in fighting:char['state']['combat']['prepared']=False;self.act('huir',char=char)
    self.now+=4;self.engine.tick_shared(fighting,self.world)
   self.assertFalse([c for c in party if c['state']['combat']],room)
   self.assertNotIn(key,self.world.get('encounters',{}),room)
   self.assertFalse({'firme','eco'}&set(self.world.get('creature_states',{}).get(key,{})),room)
   self.dice.value=.99

 def test_in_a_group_firm_is_one_and_holding_saves_everyone(self):
  other=self.person(953,'dravak');self.open_zone();self.open_zone(other['state']);party=[self.char,other]
  mine=self.fight('rizo_cresta','petrel_bailarin',big=True);theirs=self.fight('rizo_cresta','petrel_bailarin',other)
  for combat in (mine,theirs):combat['gust_every']=1;combat['prepared']=False
  self.act('defender','resistir');self.act('defender','resistir',char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.assertEqual((mine['firme'],theirs['firme']),(m.FIRME_MAX-1,m.FIRME_MAX-1))            # una sola ola, una sola barca
  for combat in (mine,theirs):combat['prepared']=False
  self.act('sostener');self.act('atacar',char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.assertEqual((mine['firme'],theirs['firme']),(m.FIRME_MAX,m.FIRME_MAX))
  self.assertTrue(any('pie firme' in t for t in self.texts(other)))
  self.assertTrue(mine.get('dos_en_barca') and theirs.get('dos_en_barca'))

 def test_two_water_creatures_leave_at_round_twelve_with_one_keepsake(self):
  self.open_zone();life=self.state['hp']
  for room,cid in (('aguas_dos_regata','pez_vela_relampago'),('aguas_dos_veleta','narval_veleta')):
   for _ in range(2):
    combat=self.fight(room,cid,big=True)
    for _ in range(14):
     if not self.state['combat']:break
     combat['prepared']=False;self.round('defender','resistir')
    self.assertIsNone(self.state['combat']);self.assertLessEqual(combat['round'],m.STORM_LEAVE+1)
    self.assertEqual(self.state['bestiary'][cid]['status'],'encontrado')
   self.assertEqual(sum(i['quantity'] for i in self.state['inventory'] if i['id']==f'material_{cid}'),1)
   self.assertNotIn(P+room+':'+cid,self.world.get('creature_states',{}))
  self.assertEqual(self.state['hp'],life)

 # ── misterio, crónicas, secretos y retos
 def test_mystery_steps_and_answer_without_the_bell_item(self):
  self.open_zone();self.go('vuelta_timon');self.assertIsNone(self.choice(P+'tres_noticias'))
  self.go('vuelta_plaza');self.act('examinar','cuerda de la vuelta');self.assertIn('ilmar_ojo_vuelta_coja',self.state['flags'])
  self.go('espejo');self.act('escuchar');self.assertIn('ilmar_ojo_medio_latido',self.state['flags'])
  self.go('playa_llegan');self.assertIsNone(self.choice(P+'leer_recado_1'));self.act(P+'leer_recado_2')
  letter=self.state['journal'][-1];self.assertNotIn('bajó hasta mí',letter);self.assertIn('Que sigo en mi lugar',letter)
  self.assertIsNone(self.choice(P+'leer_recado_2'))
  self.go('umbral_pupila');self.assertIsNone(self.choice(P+'contestar_latido'))
  self.go('vuelta_timon');self.act(P+'tres_noticias');self.assertIn('ilmar_ojo_cuenta_hecha',self.state['flags'])
  self.state['flags'].append('ilmar_campana_afinada');self.assertFalse(any(i['id']=='campana_aliento' for i in self.state['inventory']))
  self.go('umbral_pupila');self.assertTrue(self.choice('mover','este')['disabled'])
  self.act(P+'contestar_latido');self.assertIn('ilmar_ojo_misterio_cerrado',self.state['flags'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_compas_faltaba'],1)
  self.act('mover','este');self.assertEqual(self.state['location'],P+'pupila')
  # Con el Dragón vencido en el mundo solo sale la primera versión.
  self.world['flags'].append('dragon_vencido');reader=self.person(954,'felaryn');self.open_zone(reader['state']);self.go('playa_llegan',reader)
  self.assertIsNone(self.choice(P+'leer_recado_2',char=reader));self.act(P+'leer_recado_1',char=reader)
  self.assertIn('bajó hasta mí',reader['state']['journal'][-1])

 def test_chronicle_riddle_and_party_actions(self):
  self.open_zone();self.go('vuelta_timon');self.act(P+'cronica_vueltas')
  self.assertTrue(self.state['journal'][-1].startswith('La cuenta de las vueltas'));self.assertIsNone(self.choice(P+'cronica_vueltas'))
  self.go('vuelta_amarre');self.assertIsNone(self.choice(P+'olas_proa'))
  self.act(P+'pregunta_olas');self.assertIn('¿Qué haces?',self.texts()[0]);self.act(P+'olas_descanso');self.act(P+'olas_regreso');self.assertNotIn('ilmar_ojo_ve_venir',self.state['flags'])
  self.act(P+'olas_proa');self.assertIn('ilmar_ojo_ve_venir',self.state['flags']);self.assertIsNone(self.choice(P+'olas_proa'))
  self.state['flags']+=['ilmar_ojo_cuenta_hecha','ilmar_campana_afinada']
  for action,room in zip(PARTY,('vuelta_timon','vuelta_mirador','umbral_pupila')):
   self.go(room);self.together(self.char);alone=self.choice(action);self.assertTrue(alone['disabled'],action)
   other=self.person(955,'marevyn',P+room);self.together(self.char,other);self.assertFalse(self.choice(action).get('disabled'),action)
  self.go('vuelta_mirador');self.go('vuelta_mirador',other);self.together(self.char,other);self.act(P+'banca_de_dos');self.assertIn('ilmar_ojo_dos_en_barca',self.state['flags'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_dos_en_barca'],1)
  self.go('vuelta_recados');read=[]
  for _ in range(7):self.act(P+'caja_recados');read+=[t for t in self.texts() if t.startswith('Tío Corcho mete la mano')]
  self.assertEqual(len(read),7);self.assertEqual(len(set(read[:6])),6);self.assertEqual(read[6],read[0])

 # ── el Leviatán
 def test_boss_is_prepared_changes_dream_is_kind_and_written_in_three_squares(self):
  profile=m.PROFILES[BOSS]
  self.assertIn(BOSS,m.LEGEND_BOSSES);self.assertEqual(m.PARTY_HP[BOSS],2.9);self.assertEqual(len(profile['desgaste']),6)
  self.assertEqual([p['id'] for p in profile['preparations']+profile['preparations_fase2']],['cinco_minutitos','vuelta_en_cama','bostezo_de_mar','resoplido','estiron'])
  self.open_zone();self.go('pupila');self.assertIsNone(self.choice('combatir',BOSS))
  combat=self.boss_fight(self.char);self.assertEqual(combat['profile']['level'],45);self.assertTrue(combat['storm'])
  combat['profile']=dict(combat['profile'],hp=10**6);combat['hp']=10**6
  # Sostener ante Cinco minutitos y el Bostezo no anula el golpe.
  for prep in ('cinco_minutitos','bostezo_de_mar'):
   combat['firme']=1;self.prepare(combat,prep);self.dice.value=0;life=self.state['hp'];self.round('sostener')
   self.assertLess(self.state['hp'],life,prep);self.state['hp']=life;combat['sostuvo_ronda']=-5
  # El Estirón trae olas dos rondas seguidas.
  self.dice.value=.99;self.prepare(combat,'estiron');self.round('defender','resistir')
  self.assertEqual(combat['prepared_action']['id'],'estiron_2');self.assertTrue(m.storm_wave(combat))
  # Media vida: cambia de sueño.
  combat['profile']=dict(combat['profile'],hp=460);combat['hp']=231;combat['prepared']=False;self.dice.value=0;self.round('atacar')
  self.assertTrue(any(profile['aviso_fase2'] in t for t in self.texts()))
  combat['hp']=1;combat['prepared']=False;self.round('atacar')
  self.assertIsNone(self.state['combat']);self.assertIn(WON,self.state['flags']);self.assertIn(BOSS,self.world['legends'])
  texts=self.texts();self.assertFalse([t for t in texts if 'venc' in t.casefold()])
  self.assertTrue(any(t.startswith('Despiertas con calma a') for t in texts))
  self.assertTrue(any(i['id']=='cinta_del_grande' for i in self.state['inventory']))
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_buenos_dias'],1)
  for square in (P+'vuelta_plaza','ilmar_nudo_plaza',P+'pupila'):
   self.go(square);told=json.dumps(self.engine.narrative(self.char,self.world,'mirar'),ensure_ascii=False)
   self.assertIn('Remero951 despertó con calma a',told,square);self.assertNotIn('venc',told.casefold(),square)
  # Horizonte abierto, recado y buenas noches una sola vez.
  self.go('bajo_petreles');self.act('mover','sur');self.assertEqual(self.state['location'],P+'horizonte')
  self.go('pupila');before=self.engine.room(self.char,self.world);self.act(P+'dar_recado')
  self.assertIn('ilmar_leviatan_arrullado',self.state['flags']);self.assertIsNone(self.choice(P+'dar_recado'))
  after=self.engine.room(self.char,self.world);self.assertNotEqual(before['description'],after['description'])
  self.assertNotEqual(self.engine.room(self.char,self.world)['listen'],before['listen'])
  self.go('bajo_petreles');self.assertFalse(self.choice('mover','sur').get('disabled'))
  # Oleana no regala dos mapas.
  self.state['flags'].append('ilmar_oleana_punto_ul');self.go('ilmar_nudo_mastil');self.act(P+'oleana_final')
  self.assertIsNone(self.choice(P+'oleana_final'));self.assertEqual(sum(i['quantity'] for i in self.state['inventory'] if i['id']=='mapa_cinco_zonas'),1)
  self.assertNotIn('sell_price',self.content.items['mapa_cinco_zonas'])

 def test_dragon_answer_only_where_he_rests(self):
  self.open_zone();self.state['flags'].append(WON)
  for room in (P+'pupila','ilmar_ul_rellano'):
   self.go(room);quiet=self.engine.room(self.char,self.world)['listen']['text']
   self.assertNotIn('río arriba',quiet);self.assertNotIn('son dos',quiet.casefold())
  self.world['flags'].append('dragon_vencido')
  self.go('ilmar_ul_rellano');self.assertIn('Ahora son dos',self.engine.room(self.char,self.world)['listen']['text'])
  self.go('pupila');self.assertIn('río arriba',self.engine.room(self.char,self.world)['listen']['text'])

 def test_winner_accompanies_without_loot_legend_or_achievement(self):
  won=f'victoria:{P}pupila:{BOSS}';self.open_zone();self.state['flags']+=['ilmar_ojo_misterio_cerrado',won];self.go('pupila')
  self.assertIsNone(self.choice('combatir',BOSS))
  other=self.person(956,'dravak');self.open_zone(other['state']);self.boss_fight(other)
  self.act('combatir',BOSS);combat=self.state['combat'];self.assertTrue(combat['companion'])
  xp,items,seals=self.state['xp'],len(self.state['inventory']),self.state['seals']
  def turn():
   for char in (self.char,other):char['state']['combat']['prepared']=False
   self.act('atacar');self.act('atacar',char=other);self.now+=4;self.engine.tick_shared([self.char,other],self.world)
  turn()
  self.world['creature_states'][P+'pupila:'+BOSS]['hp']=1
  for char in (self.char,other):char['state']['combat']['hp']=1
  self.dice.value=0;turn()
  self.assertIsNone(self.state['combat']);self.assertIsNone(other['state']['combat'])
  self.assertEqual((self.state['xp'],len(self.state['inventory']),self.state['seals']),(xp,items,seals))
  self.assertNotIn(WON,self.state['flags']);self.assertIn(WON,other['state']['flags'])
  legends=json.dumps(self.world['legends'],ensure_ascii=False);self.assertIn('Remero956',legends);self.assertNotIn('Remero951',legends)
  self.assertFalse([t for t in self.texts()+self.texts(other) if 'venc' in t.casefold()])

 def test_boss_labels_and_the_accompanied_one_wins_by_holding_the_boat(self):
  self.open_zone();self.state['flags'].append('ilmar_ojo_misterio_cerrado');self.go('pupila');self.act('acercarse',BOSS)
  label=next(a['label'] for a in self.choices() if a['id']=='combatir' and a['target']==BOSS)
  self.assertTrue(label.startswith('Despertar con calma al Leviatán de Ilmar'))
  self.assertEqual(self.choice('retirarse',BOSS)['label'],'Dejarlo dormir y alejarte');self.assertNotRegex(label,r'(?i)contra|enfrent')
  self.state['flags'].append(f'victoria:{P}pupila:{BOSS}')
  other=self.person(958,'vesperi');self.open_zone(other['state']);self.boss_fight(other)
  label=next(a['label'] for a in self.choices() if a['id']=='combatir' and a['target']==BOSS)
  self.assertTrue(label.startswith('Acompañar a quien lo está despertando'));self.assertNotIn('contra',label)
  self.act('combatir',BOSS);party=[self.char,other]
  for char in party:char['state']['combat']['prepared']=False
  self.act('defender','resistir');self.act('defender','resistir',char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.world['creature_states'][P+'pupila:'+BOSS].update(hp=1,firme=1)
  for char in party:char['state']['combat'].update(hp=1,firme=1,prepared=False)
  self.dice.value=0;self.act('atacar');self.act('sostener',char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.assertIsNone(other['state']['combat']);self.assertIn(WON,other['state']['flags']);self.assertNotIn(WON,self.state['flags'])
  self.assertFalse(any(i['id']=='cinta_del_grande' for i in self.state['inventory']))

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
  for rid,room in self.rooms().items():
   for variant in [room,*[state['overrides'] for state in room.get('states',[])]]:
    description=variant.get('description',room['description']);own=grams(description)
    self.assertNotRegex(description,r'(?i)\b(de día|de noche|el sol|la luna)\b',rid)
    for field in ('examine','brief','dawn','day','dusk','night','rain','clear','return'):
     for text in texts(variant.get(field,room.get(field))):self.assertFalse(own&grams(text),(rid,field,sorted(own&grams(text))))

 # ── refugio, habitantes, pesca y búsqueda
 def test_the_fallen_wake_under_the_awning(self):
  refuge=self.content.rooms[REFUGE]
  self.assertEqual((refuge['kind'],refuge['safe'],refuge['recovery_service']),('settlement',True,True))
  for rid in self.rooms():self.assertEqual(self.engine.nearest_settlement(rid)[0],REFUGE,rid)
  self.assertNotEqual(self.engine.nearest_settlement(BOYA)[0],REFUGE)
  self.open_zone()
  for fall in (lambda:self.fight('puerta_nubes','pez_volador_rizo'),lambda:self.boss_fight(self.char)):
   fall();self.state['hp']=1;self.state['combat']['prepared']=False;self.dice.value=0;self.round('defender','resistir')
   self.assertIsNone(self.state['combat']);self.assertEqual(self.state['location'],REFUGE)
   self.assertTrue(any('Toldo abajo, soplándote la sopa' in t for t in self.texts()))
   self.state['hp']=m.hp_max(self.state)

 def test_residents_rivals_fishing_and_finds(self):
  for npc_id in ('remanso','abuelo_giro','nube','escampa','proa','toldo','tio_corcho','hilvan','claro','tiro_capitan'):
   self.assertIn(self.content.npcs[npc_id]['home_room'],self.content.rooms,npc_id)
   self.assertGreaterEqual(len(self.content.npcs[npc_id]['topics']),2,npc_id)
  for rival in ('fanfarria','tambora','chiflo'):
   self.assertEqual(self.content.creatures[rival]['victory_flags'],[f'ilmar_{rival}_promesa'])
   self.assertNotRegex(self.content.creatures[rival]['defeat_text'],r'(?i)matar|muere')
  for cid in (*FAUNA,BOSS):
   creature=self.content.creatures[cid];self.assertTrue(42<=m.PROFILES[cid]['level']<=45,cid)
   self.assertTrue(all(creature.get(field) for field in ('description','presagio','warning','habitat','combat_intro','defeat_text','illustration','sound')),cid)
   if cid!=BOSS:self.assertIn(f'material_{cid}',self.content.items)
  self.dice.value=0
  for room,rare,hour in (('vuelta_pesca','pez_arcoiris_rizo',6),('bajo_petreles','pez_luna_ojo',23)):
   for now,expected in ((hour,True),((hour+7)%24,False)):
    self.now=now*3600+self.now//86400*86400+86400;self.go(room);self.state['fishing']={};self.world['fishing_stock']={}
    before=sum(i['quantity'] for i in self.state['inventory'] if i['id']==rare)
    self.act('pescar');self.assertEqual(sum(i['quantity'] for i in self.state['inventory'] if i['id']==rare)-before,int(expected),(room,now))
  zone=self.content.regions['ilmar']['search_zones']['ilmar_ojo'];old={f['item'] for f in self.content.regions['ilmar'].get('search',{}).get('finds',[])}
  self.assertFalse({f['item'] for f in zone['finds']}&old-{'perla_marea','cinta_azul_ilmar'})
  self.assertTrue(all(len(text)>20 and text.rstrip()[-1] in '.!»' for text in zone['empty']))
  for value in (0,.99):
   self.now+=3600;self.go('rizo_cresta');self.dice.value=value;self.act('buscar');self.assertTrue(all(len(t)>20 for t in self.texts()),value)
  self.assertEqual(len(ACHIEVEMENTS),91)

 def test_mud_and_rpg_show_the_same_boat_line_and_actions(self):
  for client in ('client/app.js','client-rpg/rpg.js'):
   source=(ROOT/client).read_text()
   self.assertIn('combat.barca',source,client)
  self.assertIn("'sostener','montar_ola'",(ROOT/'client-rpg/rpg.js').read_text())

if __name__=='__main__':unittest.main()
