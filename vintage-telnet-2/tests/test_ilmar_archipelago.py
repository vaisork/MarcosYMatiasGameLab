"""Marea, rutas seguras, misterio y paridad de Zona 2."""
import json
import re
import unicodedata
from pathlib import Path
import unittest

from server import mechanics as m
from server.achievements import ACHIEVEMENTS
from server.content import Content
from server.engine import Engine, RuleError

ROOT=Path(__file__).resolve().parents[1]
ROOMS='bancal banco_largo poza_estrellas poste_mayor arrecife_somero muelle_flotante nudo_pasarela nudo_plaza nudo_fogon nudo_mapas nudo_conchas nudo_tortugas nudo_canto nudo_cuidados nudo_vigia nudo_popa isla_palmas isla_manantial isla_cueva_viento isla_mirador isla_anclada anclada_huertos anclada_consejo anclada_embarcadero bajo_almejas bajo_dunas bajo_canal bajo_puente_partido bajo_garzas bajo_corriente bajo_restos bajo_niebla errante_orilla errante_palmar errante_escotilla errante_bodega errante_cubierta errante_guarida errante_mirador borde_arrecife'.split()
IDS=[f'ilmar_arch_{name}' for name in ROOMS]
class FixedRandom:
 def random(self):return .99
class ZeroRandom:
 def random(self):return 0.0

class ArchipelagoTests(unittest.TestCase):
 def setUp(self):
  self.now=6*3600;self.content=Content(ROOT/'content');self.engine=Engine(self.content,lambda:self.now,ZeroRandom())
  self.world={'flags':[],'deaths':{},'version':0};self.state=m.new_state('marevyn','juramentado','home:test',self.now)
  self.char={'id':903,'name':'Marinero','species':'marevyn','class_id':'juramentado','state':self.state}
  self.engine.visit(self.state,'ilmar_arch_bancal')
 def go(self,room):self.engine.visit(self.state,room)
 def act(self,action,target=None):self.engine.apply(self.char,self.world,{'id':action,**({'target':target} if target is not None else {})})
 def test_all_rooms_routes_scenes_and_mud_rpg_parity(self):
  self.assertEqual(set(IDS),{rid for rid in self.content.rooms if rid.startswith('ilmar_arch_')})
  self.assertEqual(self.content.rooms['ilmar_ruta_borde']['exits']['este'],IDS[0])
  self.assertTrue(all(26<=self.content.spatial['positions'][rid][0]<=40 and 36<=self.content.spatial['positions'][rid][1]<=50 for rid in IDS))
  for rid in IDS:
   room=self.content.rooms[rid];scene=json.loads((ROOT/'client-rpg/scenes'/f'{rid}.json').read_text())
   self.assertEqual(scene['room'],rid);self.assertEqual({e['direction'] for e in scene['exits']},set(room['exits']))
   self.assertEqual({n['id'] for n in scene['npcs']},set(room.get('npcs',[])))
   self.assertEqual({c['id'] for c in scene['creatures']},{s['creature'] for s in room.get('signals',[])+room.get('wildlife_pool',[])})
   self.assertEqual(len(room.get('examine',{})),3)
  for tide in ('baja','pleamar'):
   seen={IDS[0]};queue=[IDS[0]]
   while queue:
    rid=queue.pop(0)
    for direction,dest in self.content.rooms[rid]['exits'].items():
     gate=self.content.rooms[rid].get('exit_requirements',{}).get(direction,{})
     if gate.get('requires_tide') and gate['requires_tide']!=tide:continue
     if dest in IDS and dest not in seen:seen.add(dest);queue.append(dest)
   self.assertEqual(seen,set(IDS))
 def test_examinations_arrivals_and_views_have_their_own_details(self):
  details=set()
  for rid in IDS:
   room=self.content.rooms[rid]
   self.go(rid)
   for target in room['examine']:
    text=self.engine.narrative(self.char,self.world,'examinar',target)[0]['text'].strip()
    self.assertNotRegex(text,r'(?i)^observas\b', (rid,target))
    self.assertNotIn(text.casefold(),room['description'].casefold(),(rid,target))
    self.assertNotIn(text,details,(rid,target))
    details.add(text)
   for layer in ('brief','dawn','day','dusk','night','clear','rain','return'):
    self.assertNotIn(room['description'].split('.')[0].casefold(),room[layer].casefold(),rid)
   for direction,text in room['look'].items():
    self.assertTrue(text.startswith(f'Hacia el {direction} '),rid)
    destination=self.content.rooms[room['exits'][direction]]
    self.assertNotIn(destination['name'].casefold(),text.casefold(),rid)
  self.assertEqual(len(details),120)
 def test_no_ilmar_room_examines_with_the_template_or_its_own_description(self):
  for rid,room in self.content.rooms.items():
   if not rid.startswith('ilmar_'):continue
   for target,value in (room.get('examine') or {}).items():
    text=(value if isinstance(value,str) else value['text']).strip()
    self.assertNotRegex(text,r'(?i)^observas\b',(rid,target))
    self.assertNotIn(text.casefold().rstrip('.'),room['description'].casefold(),(rid,target))

 def test_archipelago_descriptions_are_at_least_160_characters(self):
  for rid in IDS:self.assertGreaterEqual(len(self.content.rooms[rid]['description']),160,rid)
 def test_archipelago_descriptions_do_not_repeat_the_room_own_texts(self):
  stop=set('el la de que y en un una se con por los las del al su sus lo como mas a o e ni no es son esta estan hay para muy tan sin sobre entre desde hasta donde cuando si ya le les aqui'.split())
  def words(text):
   plain=''.join(c for c in unicodedata.normalize('NFD',text.casefold()) if unicodedata.category(c)!='Mn')
   return [w for w in re.findall(r'[a-zñ]+',plain) if w not in stop]
  def grams(text):
   w=words(text);return {tuple(w[i:i+3]) for i in range(len(w)-2)}
  def texts(value):
   if isinstance(value,str):yield value
   elif isinstance(value,dict):
    for item in value.values():yield from texts(item)
   elif isinstance(value,list):
    for item in value:yield from texts(item)
  for rid in IDS:
   room=self.content.rooms[rid];own=grams(room['description'])
   for field in ('examine','brief','dawn','day','dusk','night','rain','clear','return'):
    for text in texts(room.get(field)):self.assertFalse(own&grams(text),(rid,field,sorted(own&grams(text))))
 def test_tide_command_shortcuts_push_and_exact_canto(self):
  self.state['location']=IDS[1];self.now=6*3600
  self.act('marea');self.assertIn('baja',self.state['events'][0]['text'])
  self.now=12*3600;choices=self.engine.actions(self.char,self.world)
  blocked=next(a for a in choices if a.get('id')=='mover' and a.get('target')=='este')
  self.assertTrue(blocked['disabled']);self.assertIn('busca una barca',blocked['reason'])
  self.assertTrue(any(a['id']=='mover' and not a.get('disabled') for a in choices))
  self.state['location']=IDS[1];self.state['tide_was_low']=True;self.act('marea')
  self.assertEqual(self.state['location'],IDS[0]);self.assertTrue(any('nadas tres brazadas' in e['text'] for e in self.state['events']))
  self.state['flags'].append('canto_de_marea');self.state['location']=IDS[3];self.act('marea')
  self.assertIn('próxima bajamar',self.state['events'][0]['text'])
 def test_canto_error_is_free_and_success_records_hazaña(self):
  self.state['location']=IDS[12];before=self.state['hp'];self.act('ilmar_canto_error');self.assertEqual(before,self.state['hp']);self.assertNotIn('canto_de_marea',self.state['flags'])
  self.act('ilmar_canto_alta');self.assertIn('canto_de_marea',self.state['flags']);self.assertEqual(len(ACHIEVEMENTS),87)
 def test_boss_is_prepared_softened_and_written_to_world_legends(self):
  boss='cangrejo_ermitaño_colosal';self.go(IDS[34]);self.state['flags']=['ilmar_isla_vigilia','ilmar_isla_huellas','ilmar_isla_restos','ilmar_isla_mapa','ilmar_misterio_cerrado']
  self.assertIn(boss,m.LEGEND_BOSSES);self.assertEqual(m.PARTY_HP[boss],3.0);self.assertEqual(len(m.PROFILES[boss]['preparations']),4);self.assertEqual(len(m.PROFILES[boss]['desgaste']),4)
  self.go(IDS[37]);self.act('acercarse',boss);self.act('combatir',boss);self.assertTrue(self.state['combat']['prepared']);self.assertEqual(self.state['combat']['profile']['level'],36)
  self.assertTrue(any(a['id']=='subir_a_roca' for a in self.engine.actions(self.char,self.world)))
  self.state['combat']['hp']=1;self.state['combat']['next_round']=self.now+4;self.act('atacar');self.now+=4;self.engine.tick(self.char,self.world)
  self.assertIsNone(self.state['combat']);self.assertIn(boss,self.world['legends']);self.assertIn('ilmar_don_casco_derrotado',self.state['flags'])
 def test_mystery_five_steps_and_festival_errand(self):
  self.go(IDS[14]);self.act('ilmar_isla_avistamientos')
  self.go(IDS[25]);self.act('examinar','huellas');self.assertIn('ilmar_isla_huellas',self.state['flags'])
  self.go(IDS[30]);self.act('ilmar_isla_restos_accion')
  self.go(IDS[9]);self.act('ilmar_isla_mapa_accion')
  self.go(IDS[34]);self.act('ilmar_misterio_cierre');self.assertIn('ilmar_misterio_cerrado',self.state['flags'])
  self.go(IDS[7]);self.act('aceptar','ilmar_agua_todos');self.assertEqual(self.state['quests']['ilmar_agua_todos']['status'],'accepted')
  self.go(IDS[17]);self.act('ilmar_agua_todos_llenar');self.assertEqual(self.state['quests']['ilmar_agua_todos']['status'],'ready')
  self.go(IDS[7]);self.act('cobrar','ilmar_agua_todos');self.assertIn('ilmar_agua_todos_cerrado',self.state['flags'])
  self.now=18*3600;self.go(IDS[1]);self.assertTrue(any('fiesta de marea baja' in self.engine.room(self.char,self.world)['dusk'] for _ in [0]))
  self.assertTrue(any(n['id']=='luma' for n in self.engine.people(self.engine.room(self.char,self.world),self.state,self.world,self.engine.ambient(self.engine.room(self.char,self.world),self.world))))
 def test_marea_combat_options_are_soft_and_phase_gated(self):
  self.go(IDS[25]);self.act('combatir','cangrejera_arena');self.assertTrue(next(a for a in self.engine.actions(self.char,self.world) if a['id']=='cavar')['disabled'] is False)
  hp=self.state['hp'];limit=self.state['combat']['profile']['damage'];self.act('cavar');self.now+=4;self.engine.tick(self.char,self.world);self.assertLessEqual(hp-self.state['hp'],limit);self.assertTrue(any(i['id']=='perla_marea' for i in self.state['inventory']))
  self.state['combat']=None;self.now=12*3600;self.go(IDS[26]);self.engine.encounter(self.char,self.world);room=self.engine.room(self.char,self.world);target=room['signals'][0]['creature'];self.act('combatir',target)
  self.assertFalse(next(a for a in self.engine.actions(self.char,self.world) if a['id']=='subir_a_roca')['disabled'])
  hp=self.state['hp'];self.act('subir_a_roca');self.now+=4;self.engine.tick(self.char,self.world);self.assertEqual(self.state['hp'],hp)

if __name__=='__main__':unittest.main()
