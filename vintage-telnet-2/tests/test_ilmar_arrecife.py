"""Zona 3 del Mar de Ilmar: Arrecife de los Pilares. Apertura, inmersión, misterio, secretos y jefa."""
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
P='ilmar_arr_'
BORDE='ilmar_arch_borde_arrecife'
SPECIES_GATES={'ilmar_arr_hilo_tibio','ilmar_arr_chimenea_vista','ilmar_arr_repisa_fria','ilmar_arr_tubo_voz','ilmar_arr_signos_leidos'}
SECRETS=[('marevyn','callejon_corriente','ilmar_arr_sentir_corriente','oeste','pilar_marcas'),
         ('felaryn','gruta_faroleras','ilmar_arr_ver_oscuro','norte','pilar_marcas'),
         ('dravak','poza_fria','ilmar_arr_aguantar_frio','norte','raiz_pilar_mayor'),
         ('vesperi','gruta_eco','ilmar_arr_oir_agua','norte','plat_aprendices'),
         ('humano','pilar_marcas','ilmar_arr_leer_signos','oeste','camara_campanas')]
TEXT_FIELDS=('description','dawn','day','dusk','night','rain','clear','return','brief')
BOSS='senora_anemonas'

class Dice:
 """0 = todo acierta; .99 = nadie acierta."""
 def __init__(self):self.value=.99
 def random(self):return self.value

class ArrecifeTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.content=Content(ROOT/'content')
 def setUp(self):
  self.now=12*3600;self.dice=Dice();self.engine=Engine(self.content,lambda:self.now,self.dice)
  self.world={'flags':[],'deaths':{},'version':0}
  self.char=self.person(901,'humano');self.state=self.char['state']
 def person(self,cid,species,room=BORDE):
  state=m.new_state(species,'juramentado','home:test',self.now)
  char={'id':cid,'name':f'Buzo{cid}','species':species,'class_id':'juramentado','status':'active','state':state}
  self.engine.visit(state,room);return char
 def go(self,room,char=None):self.engine.visit((char or self.char)['state'],room if room.startswith('ilmar_') or room.startswith('lethra_') else P+room)
 def act(self,action,target=None,char=None):self.engine.apply(char or self.char,self.world,{'id':action,**({'target':target} if target is not None else {})})
 def choices(self,char=None):return self.engine.actions(char or self.char,self.world)
 def choice(self,action,target=None,char=None):return next((a for a in self.choices(char) if a['id']==action and a.get('target')==target),None)
 def round(self,action=None,target=None):
  if action:self.act(action,target)
  self.now+=4;self.engine.tick(self.char,self.world)
 def dive(self,room,creature,char=None):
  char=char or self.char;self.go(room,char)
  self.world.setdefault('wildlife',{})[P+room]={'signal':{'creature':creature,'level':m.PROFILES[creature]['level'],'text':'x'},'until':self.now+900}
  self.act('combatir',creature,char);return char['state']['combat']
 def open_zone(self,state=None):
  for flag in ('ilmar_campana_afinada','ilmar_arr_regla_toques','ilmar_zona3_abierta'):(state or self.state)['flags'].append(flag)
 def rooms(self):return {rid:room for rid,room in self.content.rooms.items() if rid.startswith(P)}

 # ── mapa, salas y paridad
 def test_forty_rooms_grid_scenes_and_walk_without_species_secrets(self):
  rooms=self.rooms();self.assertEqual(len(rooms),40)
  positions=self.content.spatial['positions']
  self.assertEqual(positions[P+'canal_este'],[34,35])
  self.assertTrue(all(34<=positions[rid][0]<=41 and 40<=positions[rid][1]<=44 for rid in rooms if rid!=P+'canal_este'))
  self.assertNotIn([34,43],[positions[rid] for rid in rooms])
  self.assertEqual(rooms[P+'borde_ul']['exits']['sur'],'ilmar_ul_puerta_honda');self.assertEqual(rooms[P+'primer_pilar']['exits']['sur'],'ilmar_ul_estela_pilares')
  opposite={'norte':'sur','sur':'norte','este':'oeste','oeste':'este'}
  for rid,room in rooms.items():
   self.assertIn(room['kind'],('wilderness','interior','settlement','landmark','road'),rid)
   self.assertEqual(self.content.recovery_zone(rid),'ilmar_arr')
   self.assertEqual(len(room['examine']),3,rid)
   for direction,destination in room['exits'].items():
    self.assertEqual(self.content.rooms[destination]['exits'][opposite[direction]],rid)
    dx,dy=(positions[destination][i]-positions[rid][i] for i in (0,1))
    self.assertTrue({'norte':dx==0 and dy<0,'sur':dx==0 and dy>0,'este':dy==0 and dx>0,'oeste':dy==0 and dx<0}[direction],(rid,direction))
   scene=json.loads((ROOT/'client-rpg/scenes'/f'{rid}.json').read_text())
   self.assertTrue((ROOT/'client-rpg/tiled'/f'{rid}.tmj').is_file())
   self.assertEqual({e['direction'] for e in scene['exits']},set(room['exits']))
   self.assertEqual({n['id'] for n in scene['npcs']},set(room['npcs']))
   self.assertEqual({c['id'] for c in scene['creatures']},{s['creature'] for s in room.get('signals',[])+room.get('wildlife_pool',[])})
  # Todo se alcanza sin secretos de especie; el Jardín solo pide cerrar el misterio.
  for flags,expected in (({'ilmar_zona3_abierta'},33),({'ilmar_zona3_abierta','ilmar_arr_misterio_cerrado'},40)):
   seen={P+'primer_pilar'};queue=[P+'primer_pilar']
   while queue:
    rid=queue.pop(0)
    for direction,destination in rooms[rid]['exits'].items():
     gate=rooms[rid].get('exit_requirements',{}).get(direction,{})
     if destination in rooms and destination not in seen and set(gate.get('requires_flags',[]))<=flags:seen.add(destination);queue.append(destination)
   self.assertEqual(len(seen),expected)
  immersion=[rid for rid,room in rooms.items() if room.get('combat_context',{}).get('immersion')]
  self.assertEqual(len(immersion),18)
  self.assertEqual({rooms[rid]['combat_context']['current_every'] for rid in immersion},{0,2,3,4})
  self.assertEqual(rooms[P+'glorieta']['combat_context']['current_every'],0)
  wild=[room for room in rooms.values() if not room['safe']]
  self.assertGreaterEqual(sum(bool(room.get('wildlife_pool')) for room in wild)/len(wild),.6)

 def test_room_texts_have_no_template_and_share_no_sentence(self):
  owner={}
  for rid,room in self.rooms().items():
   self.assertGreaterEqual(len(room['description']),160,rid)
   texts=[room[field] for field in TEXT_FIELDS]+list(room['look'].values())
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

 def test_clue_chronicles_and_requests_paid(self):
  self.open_zone();self.go('bosque_columnas');self.act('examinar','columnas')
  text=self.state['events'][0]['text']
  self.assertIn('Un bosque de columnas demasiado rectas bajo el agua; ningún árbol crece así.',text)
  self.assertIn('ilmar_pista_columnas',self.state['flags'])
  self.go('camara_campanas');self.act('ilmar_arr_cronica_liri')
  self.go('gruta_eco');self.act('ilmar_arr_cronica_eco')
  liri,eco=self.state['journal'][-2:]
  self.assertTrue(liri.startswith('Hoja uno.') and liri.endswith('se acuerda de ella.'))
  self.assertTrue(eco.startswith('Baja la voz.') and eco.endswith('que se va a quedar.'))
  self.assertTrue(all(800<=len(text.split())<=1300 for text in (liri,eco)))
  self.act('ilmar_arr_decir_bonito');self.assertIn('ilmar_arr_dicho_bonito',self.state['flags'])
  self.go('glorieta');self.assertIsNone(self.choice('ilmar_arr_saludo_liri'))
  self.state['flags'].append('ilmar_senora_derrotada');self.act('ilmar_arr_saludo_liri')
  self.assertIn('cosquillas',self.state['events'][0]['text'])

 # ── apertura
 def test_zone_needs_bell_and_riddle_and_opens_with_own_or_borrowed_bell(self):
  east=self.choice('mover','este');self.assertTrue(east['disabled']);self.assertIn('Nácar espera en su balsa',east['reason'])
  self.assertIsNone(self.choice('ilmar_arr_ensenar_campana'))            # no tiene campana
  self.assertIsNone(self.choice('ilmar_arr_toques_subir'));self.assertIsNone(self.choice('ilmar_arr_bajar_con_nacar'))
  self.assertFalse(any(i['id']=='campana_aliento' for i in self.state['inventory']))
  self.act('ilmar_arr_pedir_campana');self.assertIn('ilmar_campana_afinada',self.state['flags'])
  self.assertFalse(any(i['id']=='campana_aliento' for i in self.state['inventory']))   # la prestada es solo la flag
  self.assertIsNone(self.choice('ilmar_arr_bajar_con_nacar'));self.assertTrue(self.choice('mover','este')['disabled'])
  hp=self.state['hp'];self.act('ilmar_arr_toques_quedarse');self.act('ilmar_arr_toques_aventar')
  self.assertEqual(self.state['hp'],hp);self.assertNotIn('ilmar_arr_regla_toques',self.state['flags'])
  self.act('ilmar_arr_toques_subir');self.act('ilmar_arr_bajar_con_nacar')
  self.assertIn('ilmar_zona3_abierta',self.state['flags']);self.assertEqual(self.state['location'],P+'primer_pilar')
  self.assertFalse(self.choice('mover','oeste')['disabled'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_campana_canta'],1)
  # Con campana propia: Nácar le pone el badajo; también vale traerla después de la prestada.
  owner=self.person(902,'dravak');self.engine.add_item(owner['state'],'campana_aliento')
  self.assertIsNotNone(self.choice('ilmar_arr_pedir_campana',char=owner))
  self.act('ilmar_arr_ensenar_campana',char=owner);self.assertIn('ilmar_campana_afinada',owner['state']['flags'])
  self.assertIsNone(self.choice('ilmar_arr_pedir_campana',char=owner))
  self.act('ilmar_arr_toques_subir',char=owner);self.act('ilmar_arr_bajar_con_nacar',char=owner)
  self.assertEqual(owner['state']['location'],P+'primer_pilar')
  self.assertTrue(any(i['id']=='campana_aliento' for i in owner['state']['inventory']))
  self.go(BORDE);self.engine.add_item(self.state,'campana_aliento');self.act('ilmar_arr_ensenar_campana')
  self.assertIn('ilmar_arr_badajo_propio',self.state['flags'])
  self.assertIn('badajo de nácar',self.content.items['campana_aliento']['description'])
  self.assertNotIn('todavía no permite bucear',self.content.items['campana_aliento']['description'])

 def test_narevia_shortcut_and_closed_exits_show_their_text(self):
  self.go('lethra_cuidado_barcas');east=self.choice('mover','este')
  self.assertTrue(east['disabled']);self.assertIn('Pregunta por Nácar en el Borde del Arrecife',east['reason'])
  with self.assertRaises(RuleError):self.act('mover','este')
  self.open_zone();self.act('mover','este');self.assertEqual(self.state['location'],P+'canal_este')
  self.act('mover','sur');self.assertEqual(self.state['location'],P+'embarcadero_norte')
  for room,direction,text in (('paso_cortinas','este','las cortinas tienen dueña'),('arco_mero','sur','misma dueña que la primera')):
   self.go(room);exit=self.choice('mover',direction);self.assertTrue(exit['disabled']);self.assertIn(text,exit['reason'])
  self.go(BORDE);self.state['flags'].remove('ilmar_zona3_abierta')
  self.assertTrue(self.choice('mover','este')['disabled'])   # conocer la sala de enfrente no abre una puerta de historia
  self.assertNotIn('blocked_exits',self.content.rooms[BORDE])

 def test_knot_flag_is_one_and_opens_the_floating_dock_shortcut(self):
  self.go('ilmar_nudo_escuela');self.act('ilmar_acertijo_nudo_marea')
  self.assertIn('ilmar_nudo_de_marea',self.state['flags']);self.assertNotIn('nudo_de_marea',self.state['flags'])
  self.go('ilmar_arch_muelle_flotante');self.act('ilmar_atajo_nudo');self.assertEqual(self.state['location'],'ilmar_arch_isla_anclada')
  self.assertNotIn('"nudo_de_marea"',(ROOT/'content/regions/ilmar.json').read_text())

 # ── inmersión
 def test_air_drops_surfaces_without_losing_life_and_never_goes_below_zero(self):
  self.open_zone();combat=self.dive('jardin_somero','pez_trompeta_pilares')
  self.assertEqual((combat['air'],combat['ritmo']),(m.AIR_MAX,0))
  snapshot=self.engine.snapshot(self.char,self.world)['character']['combat']
  self.assertEqual(snapshot['bell'],'Campana: ●●●●●●');self.assertEqual((snapshot['air'],snapshot['air_max']),(6,6))
  self.dice.value=0;hp=combat['profile']['hp'];combat['profile']=dict(combat['profile'],hp=10**6,accuracy=0);combat['hp']=10**6
  life=self.state['hp'];self.round('atacar');self.round('atacar');self.assertEqual(combat['ritmo'],2)
  self.assertIn('ritmo 2',m.bell(combat));self.assertEqual(combat['air'],4)
  self.dice.value=.99
  for _ in range(4):self.round('atacar')
  self.assertEqual((combat['air'],combat['ritmo']),(0,m.RITMO_MAX))
  self.assertEqual(self.engine.snapshot(self.char,self.world)['character']['combat']['bell'],'Campana: ○○○○○○ · ritmo 3')
  for choice in self.choices():                                                         # sin aire nada se descarta en silencio
   self.assertEqual(bool(choice.get('disabled')),choice['id']!='respirar',choice['id'])
  self.assertEqual(self.choice('huir')['reason'],'Primero sube a respirar.')
  with self.assertRaises(RuleError):self.act('huir')
  self.dice.value=0;enemy=combat['hp'];life=self.state['hp'];self.round()      # subida automática
  self.assertTrue(any('La campana da su último toque' in e['text'] for e in self.state['events']))
  self.assertEqual((combat['air'],combat['ritmo'],combat['surfaces']),(m.AIR_MAX,0,1))
  self.assertEqual((self.state['hp'],combat['hp']),(life,enemy))                       # nadie golpea a nadie
  # Las cosquillas quitan toques, nunca por debajo de 0, y en 0 solo toca la subida normal.
  combat['prepared']=True;combat['prepared_action']=m.PROFILES[BOSS]['preparations'][1];combat['air']=1
  life=self.state['hp'];self.round('defender','resistir')
  self.assertEqual(combat['air'],0);self.assertEqual(self.state['hp'],life)
  self.round();self.assertEqual((combat['air'],combat['surfaces']),(m.AIR_MAX,2));self.assertEqual(self.state['hp'],life)
  self.assertIsNotNone(self.state['combat'])

 def test_breathing_is_never_twice_in_a_row_nor_with_full_air_and_the_boss_waits(self):
  self.open_zone();self.state['flags'].append('ilmar_arr_misterio_cerrado');self.go('glorieta')
  self.act('acercarse',BOSS);self.act('combatir',BOSS);combat=self.state['combat']
  self.assertTrue(combat['prepared']);self.assertEqual(combat['prepared_action']['id'],'cortina_tentaculos')
  breathe=self.choice('respirar');self.assertTrue(breathe['disabled']);self.assertIn('llena',breathe['reason'])
  with self.assertRaises(RuleError):self.act('respirar')
  self.round('agarrarse')                                    # la cortina pasa de largo detrás del pilar
  self.assertTrue(any('detrás del pilar' in e['text'] for e in self.state['events']))
  waiting=combat['prepared_action'];self.assertEqual(waiting['id'],'cosquillas')
  life=self.state['hp'];self.round('respirar')               # subir no anula ni gasta la preparación
  self.assertEqual(combat['prepared_action'],waiting);self.assertTrue(combat['prepared'])
  self.assertTrue(any(e['text']==waiting['tell'] for e in self.state['events']));self.assertEqual(self.state['hp'],life)
  self.assertTrue(self.choice('respirar')['disabled'])
  with self.assertRaises(RuleError):self.act('respirar')
  self.dice.value=0;self.round('defender','resistir')        # la preparación cae al volver abajo: cosquillas, sin vida
  self.assertEqual(combat['air'],m.AIR_MAX-2-1);self.assertEqual(self.state['hp'],life)
  self.assertFalse(self.choice('respirar')['disabled'])

 def test_holding_and_drifting_answer_the_current(self):
  self.open_zone();combat=self.dive('callejon_corriente','sepia_tintera');self.assertEqual(combat['current'],2)
  combat['profile']=dict(combat['profile'],hp=10**6);combat['hp']=10**6
  self.dice.value=0;self.round('atacar');self.assertTrue(combat['push'])
  self.assertTrue(any('La corriente se junta detrás del pilar' in e['text'] for e in self.state['events']))
  self.dice.value=.99;self.round('atacar')                   # sin respuesta: pierde 1 de ritmo, sin daño
  self.assertTrue(any('como a un calcetín' in e['text'] for e in self.state['events']));self.assertEqual(combat['ritmo'],1)
  life=self.state['hp'];self.round('atacar');self.assertTrue(combat['push']);ritmo=combat['ritmo']
  self.round('agarrarse');self.assertEqual(combat['ritmo'],ritmo);self.assertEqual(self.state['hp'],life)
  self.round('respirar');self.assertTrue(combat['push'])
  self.round('dejarse_llevar');self.assertTrue(combat['acercado'])
  self.round('dejarse_llevar');self.assertTrue(any('Un pez te mira raro' in e['text'] for e in self.state['events']))
  for action in ('respirar','agarrarse','dejarse_llevar'):self.assertIsNotNone(self.choice(action))
  self.state['combat']=None;self.go('pilar_nidos')
  self.world['wildlife'][P+'pilar_nidos']={'signal':{'creature':'cangrejo_decorador','level':37,'text':'x'},'until':self.now+900}
  self.act('combatir','cangrejo_decorador');self.assertNotIn('air',self.state['combat'])
  self.assertFalse({'respirar','agarrarse','dejarse_llevar'}&{a['id'] for a in self.choices()})   # solo en inmersión

 def test_creature_tricks_cost_rhythm_or_aim_but_never_life(self):
  self.open_zone();life=self.state['hp']
  for room,creature,check in (('poza_fria','sepia_tintera',lambda c:c['ritmo']==2),('gruta_faroleras','babosa_farolera',lambda c:c.get('deslumbrado')),('arco_mero','mero_abuelo',lambda c:'acercado' not in c)):
   combat=self.dive(room,creature);combat['profile']=dict(combat['profile'],hp=10**6);combat['hp']=10**6;combat['acercado']=True
   self.dice.value=.99
   for _ in range(2):self.round('atacar')
   combat['acercado']=True;combat['ritmo']=3;self.dice.value=0;self.round('defender','resistir')
   self.assertTrue(check(combat),creature);self.assertEqual(self.state['hp'],life);self.state['combat']=None
  for creature,action,safe in (('erizo_rodador','atacar',True),('manta_corriente','agarrarse',True),('manta_corriente','dejarse_llevar',True)):
   combat=self.dive('callejon_corriente',creature);combat['profile']=dict(combat['profile'],hp=10**6);combat['hp']=10**6
   self.dice.value=.99;self.round('agarrarse');self.assertTrue(combat['push'])
   self.dice.value=0;self.round(action);self.assertEqual(self.state['hp'],life,creature);self.state['combat']=None
  combat=self.dive('callejon_corriente','manta_corriente');limit=combat['profile']['damage']
  self.dice.value=.99;self.round('agarrarse');self.dice.value=.85;self.round('defender','resistir')        # golpe seguro, con su daño de siempre
  self.assertTrue(0<life-self.state['hp']<=limit)

 def test_common_creature_leaves_at_third_surface_alone_and_in_group(self):
  self.open_zone();combat=self.dive('jardin_somero','erizo_rodador');items=len(self.state['inventory']);life=self.state['hp']
  for surfaces in (1,2,3):
   self.round('atacar');self.assertIsNotNone(self.state['combat']);self.round('respirar')
   self.assertEqual(self.state['combat'] is None,surfaces==3)
  self.assertTrue(any('Se cansa de esperarte' in e['text'] for e in self.state['events']))
  self.assertEqual((len(self.state['inventory']),self.state['hp']),(items,life));self.assertNotIn('last_recovery',self.state)
  # En grupo: tres subidas por jugador, sumadas; solo se golpea a quien está abajo.
  other=self.person(903,'marevyn');self.open_zone(other['state']);self.now+=600
  for char in (self.char,other):self.dive('jardin_somero','pez_trompeta_pilares',char)
  party=[self.char,other]
  def turn(first,second):
   self.act(first);self.act(second,char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  turn('atacar','atacar');self.dice.value=0
  for char in party:char['state']['combat']['profile']=dict(char['state']['combat']['profile'],hp=10**6,accuracy=90);char['state']['combat']['hp']=10**6
  self.world['creature_states'][P+'jardin_somero:pez_trompeta_pilares']['hp']=10**6
  mine,theirs=self.state['hp'],other['state']['hp'];turn('respirar','atacar')
  self.assertEqual(self.state['hp'],mine);self.assertLess(other['state']['hp'],theirs)   # el dueño subió: golpea a quien sigue abajo
  self.dice.value=.99;turn('atacar','respirar');turn('respirar','atacar');turn('atacar','respirar');turn('respirar','atacar')
  self.assertEqual(sum(c['state']['combat']['surfaces'] for c in party),5);self.assertIsNotNone(self.state['combat'])
  turn('atacar','respirar');self.assertIsNone(self.state['combat']);self.assertIsNone(other['state']['combat'])

 def test_winning_in_one_breath_is_recorded(self):
  self.open_zone();combat=self.dive('jardin_somero','pez_trompeta_pilares');combat['hp']=1;self.dice.value=0;self.round('atacar')
  self.assertIsNone(self.state['combat']);self.assertIn('ilmar_un_solo_aliento',self.state['flags'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_un_solo_aliento'],1)
  other=self.person(904,'felaryn');self.open_zone(other['state']);self.now+=600;combat=self.dive('jardin_somero','erizo_rodador',other)
  self.dice.value=.99;self.act('atacar',char=other);self.now+=4;self.engine.tick(other,self.world)
  self.act('respirar',char=other);self.now+=4;self.engine.tick(other,self.world)
  combat['hp']=1;self.dice.value=0;self.act('atacar',char=other);self.now+=4;self.engine.tick(other,self.world)
  self.assertIsNone(other['state']['combat']);self.assertNotIn('ilmar_un_solo_aliento',other['state']['flags'])

 # ── secretos, misterio, jefa
 def test_five_species_secrets_open_shortcuts_only_for_their_species(self):
  for species,room,action,direction,destination in SECRETS:
   with self.subTest(species=species):
    stranger=self.person(910,'humano' if species!='humano' else 'marevyn');self.open_zone(stranger['state'])
    native=self.person(911,species);self.open_zone(native['state'])
    for char in (stranger,native):self.go(destination,char);self.go(room,char)      # conocer los dos extremos no abre el atajo
    self.assertIsNone(self.choice(action,char=stranger));self.assertTrue(self.choice('mover',direction,char=stranger)['disabled'])
    self.assertTrue(self.choice('mover',direction,char=native)['disabled'])
    self.act(action,char=native);self.act('mover',direction,char=native)
    self.assertEqual(native['state']['location'],P+destination)
    back={'norte':'sur','oeste':'este'}[direction];self.assertFalse(self.choice('mover',back,char=native)['disabled'])
    gates=[self.content.rooms[P+room]['exit_requirements'][direction],self.content.rooms[P+destination]['exit_requirements'][back]]
    self.assertEqual(gates[0]['requires_flags'],gates[1]['requires_flags']);self.assertTrue(set(gates[0]['requires_flags'])<=SPECIES_GATES)

 def test_mystery_five_steps_open_the_garden_at_any_hour(self):
  self.open_zone();story=self.content.stories['ilmar_amarres_cambiados']
  self.assertEqual([step['flag'] for step in story['steps']],['ilmar_arr_amarres','ilmar_arr_cortina','ilmar_arr_surcos','ilmar_arr_patron','ilmar_arr_misterio_cerrado'])
  self.go('plat_mirador');self.assertIsNone(self.choice('ilmar_arr_marcar_pilares'))
  for room,target in (('plat_amarres','moño de alga'),('paso_cortinas','cortina'),('jardin_pisado','surcos')):self.go(room);self.act('examinar',target)
  self.go('paso_cortinas');self.assertIsNone(self.choice('ilmar_arr_esperar_cortina'))
  self.go('plat_mirador');self.act('ilmar_arr_marcar_pilares')
  for hour in (2,12):
   self.now=hour*3600;self.go('paso_cortinas');self.assertIsNotNone(self.choice('ilmar_arr_esperar_cortina'))
  self.go('glorieta');self.assertFalse(self.engine.room(self.char,self.world)['signals'] and self.choice('acercarse',BOSS))
  self.go('paso_cortinas');self.act('ilmar_arr_esperar_cortina')
  self.assertTrue({'ilmar_arr_misterio_cerrado','ilmar_arr_plataforma_confia'}<=set(self.state['flags']))
  self.assertIn('entreabierta',self.engine.room(self.char,self.world)['description'])
  self.act('mover','este');self.assertEqual(self.state['location'],P+'umbral_jardin')
  self.go('arco_mero');self.assertFalse(self.choice('mover','sur')['disabled'])
  self.go('glorieta');self.assertIsNotNone(self.choice('acercarse',BOSS))
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_jardinera_monos'],1)

 def test_boss_is_prepared_softened_kind_and_written_to_world_legends(self):
  profile=m.PROFILES[BOSS]
  self.assertIn(BOSS,m.LEGEND_BOSSES);self.assertEqual(m.PARTY_HP[BOSS],2.9)
  self.assertEqual([p['id'] for p in profile['preparations']],['cortina_tentaculos','cosquillas','abanico_corriente','llamar_payasos'])
  self.assertEqual(len(profile['desgaste']),4);self.assertTrue(profile['escala_jugador'])
  self.assertLessEqual(profile['damage'],m.PROFILES['cangrejo_ermitaño_colosal']['damage'])
  self.open_zone();self.state['flags'].append('ilmar_arr_misterio_cerrado');self.go('glorieta')
  self.act('acercarse',BOSS);self.act('combatir',BOSS);combat=self.state['combat'];full=combat['profile']['hp']
  self.assertEqual(combat['profile']['level'],39)
  self.round('respirar') if combat['air']<m.AIR_MAX else None
  for _ in range(3*m.BORED_SURFACES):combat['surfaces']=combat.get('surfaces',0)+1
  self.round('agarrarse');self.assertIsNotNone(self.state['combat'])            # la jefa no se aburre
  # Abanico: sin respuesta se pierde todo el ritmo; los payasos tapan la vista hasta el abanico o la subida.
  combat['prepared_action']=profile['preparations'][3];combat['prepared']=True;life=self.state['hp'];self.round('defender','resistir')
  self.assertTrue(combat['payasos']);self.assertEqual(self.state['hp'],life)
  combat['prepared_action']=profile['preparations'][2];combat['prepared']=True;combat['ritmo']=3;self.round('defender','resistir')
  self.assertEqual(combat['ritmo'],0);self.assertNotIn('payasos',combat);self.assertEqual(self.state['hp'],life)
  combat['prepared_action']=profile['preparations'][2];combat['prepared']=True;self.round('dejarse_llevar');self.assertTrue(combat['acercado'])
  # Caer ante ella: sin ansiedad, en las Hamacas, y la próxima vez viene más blanda.
  combat['prepared_action']=profile['preparations'][0];combat['prepared']=True;self.state['hp']=1;self.dice.value=0;self.round('defender','resistir')
  self.assertIsNone(self.state['combat']);self.assertEqual(self.state['location'],P+'plat_cuidados')
  fall=next(e['text'] for e in self.state['events'] if 'Nácar te sienta en la balsa' in e['text'])
  self.assertTrue(fall.startswith('La campana te sube sola, como corcho.'));self.assertNotIn('Recuperas el conocimiento',fall)
  self.assertEqual(self.state['alivio'][BOSS],1)
  self.go('glorieta');self.act('acercarse',BOSS);self.act('combatir',BOSS);combat=self.state['combat']
  self.assertEqual(combat['profile']['hp'],round(full*.9))
  combat['hp']=1;self.round('atacar')
  self.assertIsNone(self.state['combat']);self.assertIn(BOSS,self.world['legends'])
  texts=[e['text'] for e in self.state['events']]
  self.assertTrue(any(t.startswith('Vences a la Señora de las Anémonas.') for t in texts));self.assertFalse(any('ya no puede seguir' in t for t in texts))
  self.assertTrue({'ilmar_senora_derrotada','ilmar_arr_visita_abierta'}<=set(self.state['flags']))
  self.assertTrue(any(i['id']=='anillo_anemona' for i in self.state['inventory']))
  self.assertEqual(self.content.items['anillo_anemona']['slot'],'anillo')
  self.assertTrue(any('jardín de visita' in e['text'] for e in self.state['events']))
  self.assertFalse(any(s['creature']==BOSS for s in self.engine.room(self.char,self.world)['signals'] if self.engine.allowed(s,self.state,self.world)))
  self.go('plat_amarres');self.assertIn('cada una con su moño',self.engine.room(self.char,self.world)['description'])
  self.go('jardin_pisado');self.assertIn('Los brotes nuevos ya tapan los surcos',self.engine.room(self.char,self.world)['description'])
  self.go('paso_cortinas');self.assertIn('dos payasos hacen de porteros',self.engine.room(self.char,self.world)['description'])
  marisma=next(p for p in self.engine.people(self.content.rooms[P+'plat_plaza'],self.state,self.world,{'time_of_day':'Día'}) if p['id']=='marisma')
  self.assertIn('pedir permiso todos los días',marisma['topics']['quedarse']['text'])
  self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_senora_abre_jardin'],1);self.assertEqual(len(ACHIEVEMENTS),91)

 def boss_fight(self,char):
  state=char['state'];self.open_zone(state);state['flags'].append('ilmar_arr_misterio_cerrado');self.go('glorieta',char)
  if self.choice('acercarse',BOSS,char):self.act('acercarse',BOSS,char)
  self.act('combatir',BOSS,char);return state['combat']

 def test_every_preparation_falls_when_alternating_breath_and_attack_alone_and_in_pairs(self):
  cycle=['cortina_tentaculos','cosquillas','abanico_corriente','llamar_payasos','cortina_tentaculos']
  combat=self.boss_fight(self.char);seen=[]
  for _ in cycle:
   seen.append(combat['prepared_action']['id']);self.round('atacar');self.round('respirar')
  self.assertEqual(seen,cycle)
  self.state['combat']=None;self.world.pop('encounters',None);self.world.pop('creature_states',None)
  other=self.person(905,'vesperi');party=[self.char,other];mine=self.boss_fight(self.char);self.boss_fight(other);seen=[]
  for first,second in (('atacar','atacar'),('respirar','respirar'),('atacar','atacar'),('respirar','atacar'),('atacar','respirar'),('respirar','atacar')):
   seen.append(mine['prepared_action']['id']);self.act(first);self.act(second,char=other);self.now+=4;self.engine.tick_shared(party,self.world)
  self.assertEqual(seen,[cycle[0],cycle[1],cycle[1],*cycle[2:]])        # solo espera cuando las dos subieron
  self.assertEqual(other['state']['combat']['prepared_action']['id'],mine['prepared_action']['id'])

 def test_winner_can_accompany_without_loot_legend_or_achievement(self):
  won='victoria:ilmar_arr_glorieta:senora_anemonas';self.open_zone();self.state['flags']+=['ilmar_arr_misterio_cerrado',won];self.go('glorieta')
  self.assertIsNone(self.choice('acercarse',BOSS) or self.choice('combatir',BOSS))                      # nadie pelea: no hay a quién acompañar
  other=self.person(906,'dravak');self.boss_fight(other)
  self.act('combatir',BOSS);combat=self.state['combat'];self.assertTrue(combat['companion'])
  self.assertNotIn('companion',other['state']['combat'])
  xp,items,seals=self.state['xp'],len(self.state['inventory']),self.state['seals']
  def turn():
   self.act('atacar');self.act('atacar',char=other);self.now+=4;self.engine.tick_shared([self.char,other],self.world)
  turn()                                                                # la vida de grupo se suma en la primera ronda compartida
  for char in (self.char,other):char['state']['combat']['hp']=1
  self.world['creature_states'][P+'glorieta:'+BOSS]['hp']=1;self.dice.value=0;turn()
  self.assertIsNone(self.state['combat']);self.assertIsNone(other['state']['combat'])
  self.assertEqual((self.state['xp'],len(self.state['inventory']),self.state['seals']),(xp,items,seals))
  self.assertNotIn('ilmar_senora_derrotada',self.state['flags']);self.assertEqual(metrics(self.state,self.content,self.world)['ilmar_senora_abre_jardin'],0)
  self.assertTrue(any('Acompañaste hasta el final' in e['text'] for e in self.state['events']))
  self.assertTrue(any(i['id']=='anillo_anemona' for i in other['state']['inventory']))
  self.assertIn('Buzo906',json.dumps(self.world['legends'],ensure_ascii=False));self.assertNotIn('Buzo901',json.dumps(self.world['legends'],ensure_ascii=False))

 def test_bored_creature_stays_for_another_diver_fighting_it_apart(self):
  other=self.person(907,'felaryn');self.open_zone(other['state']);self.open_zone();key=P+'jardin_somero:erizo_rodador'
  self.dive('jardin_somero','erizo_rodador',other);self.dive('jardin_somero','erizo_rodador')
  self.world.setdefault('creature_states',{})[key]={'hp':50}
  for _ in range(m.BORED_SURFACES):self.round('atacar');self.round('respirar')
  self.assertIsNone(self.state['combat']);self.assertIsNotNone(other['state']['combat'])
  self.assertEqual(self.world['encounters'][key],other['id']);self.assertIn(key,self.world['creature_states'])

 def test_descriptions_do_not_repeat_the_room_own_texts(self):
  stop=set('el la de que y en un una se con por los las del al su sus lo como mas a o e ni no es son esta estan hay para muy tan sin sobre entre desde hasta donde cuando si ya le les aqui'.split())
  def grams(text):
   plain=''.join(c for c in unicodedata.normalize('NFD',text.casefold()) if unicodedata.category(c)!='Mn')
   w=[x for x in re.findall(r'[a-zñ]+',plain) if x not in stop];return {tuple(w[i:i+3]) for i in range(len(w)-2)}
  def texts(value):
   if isinstance(value,str):yield value
   else:
    for item in (value.values() if isinstance(value,dict) else value):yield from texts(item)
  for rid,room in self.rooms().items():
   own=grams(room['description'])
   self.assertNotRegex(room['description'],r'(?i)\b(de día|de noche|el sol|la luna)\b',rid)
   for field in ('examine','brief','dawn','day','dusk','night','rain','clear','return'):
    for text in texts(room.get(field)):self.assertFalse(own&grams(text),(rid,field,sorted(own&grams(text))))

 def test_the_fallen_wake_in_the_hammocks_of_their_own_zone(self):
  """El refugio lo elige Content.recovery_zone (prefijo ilmar_arr) y lo busca Engine.nearest_settlement, llamado por Engine.death."""
  refuge=self.content.rooms[P+'plat_cuidados']
  self.assertEqual((refuge['kind'],refuge['safe'],refuge['recovery_service']),('settlement',True,True))
  for rid in self.rooms():
   self.assertEqual(self.engine.nearest_settlement(rid)[0],P+'plat_cuidados',rid)
  self.assertNotEqual(self.engine.nearest_settlement(BORDE)[0],P+'plat_cuidados')
  self.open_zone();self.dive('umbral_jardin','caballito_cabezon');self.state['hp']=1;self.dice.value=0;self.round('agarrarse')
  self.assertEqual(self.state['location'],P+'plat_cuidados');self.assertGreater(self.state['hp'],1)
  self.assertTrue(any('Nácar te sienta en la balsa y te da caldo' in e['text'] for e in self.state['events']))
  self.assertIsNotNone(self.choice('recuperacion') or self.choice('descansar'))

 # ── habitantes, rivales, pesca, hallazgos
 def test_residents_rivals_fishing_and_finds(self):
  ilmar=[npc for npc in self.content.npcs.values() if self.content.rooms[npc['home_room']]['region']=='ilmar']
  self.assertEqual(len(ilmar),42)
  for npc_id in ('nacar','maestro_burbuja','dona_percebe','marisma','timon','greda','velo_escucha','kiru','capitan_remolino'):
   self.assertGreaterEqual(len(self.content.npcs[npc_id]['topics']),3,npc_id)
  self.assertEqual(self.content.npcs['nacar']['home_room'],BORDE)
  burbuja=lambda:{a['topic'] for a in self.choices() if a['id']=='hablar' and a['target']=='maestro_burbuja'}
  self.open_zone();self.go('plat_campanario');self.assertNotIn('campana rota',burbuja())
  self.state['flags'].append('ilmar_don_casco_derrotado');self.assertIn('campana rota',burbuja())
  for rival in ('garfio','cubeta','sorbo'):
   self.assertEqual(self.content.creatures[rival]['victory_flags'],[f'ilmar_{rival}_promesa'])
   self.assertNotRegex(self.content.creatures[rival]['defeat_text'],r'(?i)matar|muere')
  self.go('balsa_buzos');self.assertIn('costales abultados',self.engine.room(self.char,self.world)['description'])
  self.state['flags']+=['ilmar_garfio_promesa','ilmar_cubeta_promesa','ilmar_sorbo_promesa']
  self.assertIn('ya no lleva costales',self.engine.room(self.char,self.world)['description'])
  self.assertFalse([s for s in self.engine.room(self.char,self.world)['signals'] if self.engine.allowed(s,self.state,self.world)])
  self.go('vivero_coral');self.now=12*3600;self.assertIn('Va ganando el coral',self.engine.room(self.char,self.world)['day'])
  for cid in ('pez_trompeta_pilares','erizo_rodador','cangrejo_decorador','caballito_cabezon','sepia_tintera','manta_corriente','pez_ballesta_grunon','babosa_farolera','mero_abuelo',BOSS):
   creature=self.content.creatures[cid];self.assertTrue(36<=m.PROFILES[cid]['level']<=39)
   self.assertTrue(all(creature.get(field) for field in ('description','presagio','warning','habitat','combat_intro','defeat_text','illustration')),cid)
   if cid!=BOSS:self.assertIn(f'material_{cid}',self.content.items)
  self.dice.value=0
  for room,rare,hour in (('plat_pesca','pez_angel_pilares',12),('laguna_pilares','calamar_farol',23)):
   for now,expected in ((hour,True),((hour+12)%24,False)):
    self.now=now*3600+self.now//86400*86400+86400;self.go(room);self.state['fishing']={};self.world['fishing_stock']={}
    before=sum(i['quantity'] for i in self.state['inventory'] if i['id']==rare)
    self.act('pescar');self.assertEqual(sum(i['quantity'] for i in self.state['inventory'] if i['id']==rare)-before,int(expected),(room,now))
  self.go('pradera_erizos');self.dice.value=0;self.act('buscar')
  self.assertTrue(any('nácar' in e['text'] for e in self.state['events']))               # bajo el agua no hay cestas de sardinas
  self.go('ilmar_nudo_mastil');self.act('ilmar_contar_pilares');self.assertIn('ilmar_oleana_punto_pilares',self.state['flags'])
  oleana=next(p for p in self.engine.people(self.content.rooms['ilmar_nudo_mastil'],self.state,self.world,{'time_of_day':'Día'}) if p['id']=='ilmar_oleana')
  self.assertIn('Ya son tres zonas con línea firme',oleana['topics']['mapa']['text'])

 def test_mud_and_rpg_show_the_same_bell_and_actions(self):
  for client in ('client/app.js','client-rpg/rpg.js'):
   source=(ROOT/client).read_text()
   self.assertIn('combat.bell',source,client)
   for action in ('respirar','agarrarse','dejarse_llevar'):self.assertIn(f"'{action}'",source,client)
  canon=(ROOT/'docs/CANON_VIGENTE.md').read_text()
  self.assertNotRegex(canon,r'(?i)campana[^\n]*(sin capacidad|no habilita)')

if __name__=='__main__':unittest.main()
