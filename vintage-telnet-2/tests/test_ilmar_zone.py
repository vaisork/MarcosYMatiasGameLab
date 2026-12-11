"""Recorrido, historia, acertijo, combate y contrato RPG de la Bahía de Ilmar."""
from collections import deque
import json
from pathlib import Path
import unittest

from server import mechanics as m
from server.content import Content
from server.engine import Engine, RuleError

ROOT = Path(__file__).resolve().parents[1]
ROOM_IDS = [
    'ilmar_canal_salida','ilmar_rompeolas','ilmar_faro_cestas_pie','ilmar_faro_cestas_cima','ilmar_astillero',
    'ilmar_nudo_pasarela','ilmar_nudo_plaza','ilmar_nudo_cocina','ilmar_nudo_velas','ilmar_nudo_redes',
    'ilmar_nudo_mercado','ilmar_nudo_escuela','ilmar_nudo_cuidados','ilmar_nudo_mastil','ilmar_nudo_bodega',
    'ilmar_bajos_arena','ilmar_bajos_charcas','ilmar_bajos_poste','ilmar_sargazo_borde','ilmar_sargazo_claro',
    'ilmar_sargazo_hondo','ilmar_sargazo_nido','ilmar_sargazo_salida','ilmar_islote_gaviotas','ilmar_islote_cima',
    'ilmar_cueva_entrada','ilmar_cueva_galeria','ilmar_cueva_lago','ilmar_cueva_fondo','ilmar_cascos_playa',
    'ilmar_cascos_proa','ilmar_cascos_bodega','ilmar_cascos_cubierta','ilmar_cascos_muelle_pulpo','ilmar_cascos_torre',
    'ilmar_ruta_boyas','ilmar_ruta_remolino','ilmar_ruta_banco','ilmar_ruta_niebla','ilmar_ruta_borde'
]


class FixedRandom:
    def random(self):
        return 0.99


class IlmarZoneTests(unittest.TestCase):
    def setUp(self):
        self.now = 12 * 3600
        self.content = Content(ROOT / 'content')
        self.engine = Engine(self.content, lambda: self.now, FixedRandom())
        self.world = {'flags': [], 'deaths': {}, 'version': 0}
        self.state = m.new_state('humano', 'juramentado', 'home:test', self.now)
        self.char = {'id': 73, 'name': 'Lector', 'species': 'humano', 'class_id': 'juramentado', 'state': self.state}
        self.engine.visit(self.state, 'lethra_muelle_vecinal')

    def act(self, action, target=None):
        self.engine.apply(self.char, self.world, {'id': action, **({'target': target} if target is not None else {})})

    def walk(self, destination):
        queue = deque([(self.state['location'], [])]); seen = {self.state['location']}
        while queue:
            room, path = queue.popleft()
            if room == destination:
                for direction in path:
                    self.act('mover', direction)
                return
            for direction, neighbor in self.content.rooms[room].get('exits', {}).items():
                if neighbor not in seen:
                    seen.add(neighbor); queue.append((neighbor, path + [direction]))
        self.fail(f'No existe recorrido a {destination}')

    def test_complete_route_entry_return_coordinates_and_rpg_parity(self):
        rooms = self.content.rooms
        self.assertEqual(set(ROOM_IDS), {rid for rid in rooms if rid.startswith('ilmar_')})
        self.assertEqual(rooms['lethra_muelle_vecinal']['exits']['sur'], 'ilmar_canal_salida')
        self.assertEqual(rooms['ilmar_canal_salida']['exits']['norte'], 'lethra_muelle_vecinal')
        self.now = 7 * 3600
        self.walk('ilmar_ruta_borde')
        self.assertTrue(set(ROOM_IDS).issubset(set(self.state['visited'])))
        self.walk('lethra_muelle_vecinal')
        spatial = self.content.spatial['positions']
        self.assertTrue(all(15 <= spatial[r][0] <= 30 and 36 <= spatial[r][1] <= 48 for r in ROOM_IDS))
        self.assertEqual(len({tuple(spatial[r]) for r in ROOM_IDS}), 40)
        scenes = {json.loads(p.read_text())['room'] for p in (ROOT / 'client-rpg/scenes').glob('ilmar_*.json')}
        self.assertEqual(scenes, set(ROOM_IDS))
        self.assertEqual(rooms['ilmar_ruta_borde']['blocked_exits']['este']['text'], 'la marea todavía no deja pasar')
        self.assertTrue(any(a['id'] == 'ilmar_intentar_borde' for a in rooms['ilmar_ruta_borde']['actions']))

    def test_cave_entry_follows_tide_window_even_after_visit(self):
        self.walk('ilmar_islote_cima')
        self.assertTrue(any(a['id'] == 'mover' and a['target'] == 'oeste' and a['disabled'] for a in self.engine.actions(self.char, self.world)))
        with self.assertRaises(RuleError):
            self.act('mover', 'oeste')
        self.now = 7 * 3600
        self.act('mover', 'oeste')
        self.assertEqual(self.state['location'], 'ilmar_cueva_entrada')
        self.now = 12 * 3600
        self.act('mover', 'este')
        with self.assertRaises(RuleError):
            self.act('mover', 'oeste')

    def test_mystery_and_knot_riddle(self):
        self.now = 7 * 3600
        self.walk('ilmar_nudo_escuela')
        self.act('ilmar_acertijo_nudo_error')
        self.assertNotIn('ilmar_nudo_de_marea', self.state['flags'])
        self.act('ilmar_acertijo_nudo_marea')
        self.assertIn('ilmar_nudo_de_marea', self.state['flags'])
        for room, clue, action in [
            ('ilmar_rompeolas', 'cinta azul', 'ilmar_cinta_rompeolas'),
            ('ilmar_sargazo_borde', 'cinta azul', 'ilmar_cinta_sargazo'),
            ('ilmar_cascos_proa', 'cinta azul', 'ilmar_cinta_cascos'),
        ]:
            self.walk(room); self.act('examinar', clue); self.act(action)
        self.walk('ilmar_nudo_plaza'); self.act('ilmar_misterio_ama')
        self.walk('ilmar_bajos_poste'); self.act('ilmar_misterio_poste')
        self.walk('ilmar_nudo_mastil'); self.act('ilmar_misterio_oleana')
        self.walk('ilmar_cascos_torre'); self.act('ilmar_misterio_cierre')
        self.assertIn('ilmar_misterio_completado', self.state['flags'])
        self.assertTrue(any(item['id'] == 'carta_nautica_oleana' for item in self.state['inventory']))

    def test_chronicles_and_cumbres_condition(self):
        self.now = 7 * 3600
        self.walk('ilmar_cueva_fondo'); self.act('ilmar_leer_cronica_1')
        first = self.state['journal'][-1]
        self.assertIn('Escribo esto en la tercera noche', first)
        self.assertIn('Hoy somos un nudo.', first)
        self.walk('ilmar_faro_cestas_pie'); self.act('ilmar_leer_cronica_2')
        second = self.state['journal'][-1]
        self.assertIn('Nosotros, Quellor, guardamos las aguas y los archivos.', second)
        self.assertNotIn('Al pie de la placa', second)
        self.assertFalse(any(a['id'].startswith('ilmar_marca_quellor_') for a in self.engine.actions(self.char, self.world)))
        self.state['flags'].append('leido_cronica_cumbres_4')
        self.assertTrue(any(a['id'] == 'ilmar_marca_quellor_4' for a in self.engine.actions(self.char, self.world)))
        self.act('ilmar_marca_quellor_4')
        self.assertTrue(any('Es la misma marca que viste en el Archivo de las Cinco Edades.' in event['text'] for event in self.state['events']))

    def test_boat_combat_oars_and_cutting_ends_without_reward(self):
        self.now = 7 * 3600
        self.walk('ilmar_ruta_remolino')
        self.act('combatir', 'pez_espada_joven')
        choices = self.engine.actions(self.char, self.world)
        self.assertTrue(any(a['id'] == 'remar' for a in choices))
        self.assertEqual(self.engine.parse_intent(self.char, self.world, {'text':'remar para acercar al rival'})['target'], 'acercar')
        hp_before = self.state['combat']['hp']
        self.act('remar', 'esquivar')
        self.assertEqual(self.state['combat']['hp'], hp_before)
        self.assertEqual(self.state['combat']['intervention']['id'], 'remar')
        self.assertEqual(self.state['combat']['intervention']['target'], 'esquivar')
        self.now += 4; self.engine.tick(self.char, self.world)
        self.assertIsNone(self.state['combat'].get('intervention'))
        self.act('remar', 'acercar')
        self.now += 4; self.engine.tick(self.char, self.world)
        self.assertTrue(self.state['combat'].get('acercado'))
        self.act('atacar')
        self.now += 4; self.engine.tick(self.char, self.world)
        self.assertNotIn('acercado', self.state['combat'] or {})
        self.act('cortar_amarras')
        self.assertIsNone(self.state['combat'])
        self.assertFalse(any(f.endswith(':pez_espada_joven') for f in self.state['flags']))
        self.assertFalse(any(item['id'] == 'material_pez_espada_joven' for item in self.state['inventory']))

    def test_fishing_and_bestiary_tiers(self):
        self.assertEqual([self.content.fishing['ilmar_ruta_banco']['fish'][0]['rarity']], ['raro'])
        self.assertEqual({entry['item'] for entry in self.content.fishing['ilmar_nudo_redes']['fish']}, {'sardinas_nudo','pulpito_charca'})
        for cid in ('anguila_sargazo','cangrejo_charca_gigante','gaviota_ladrona','medusa_luz','raya_arena','pez_espada_joven','langosta_roca','morena_muelle','pulpo_muelles'):
            self.assertIn(cid, m.PROFILES)
            self.assertIn(cid, self.content.creatures)
            self.assertTrue(30 <= next(s['level'] for r in self.content.rooms.values() for s in r.get('signals',[]) if s['creature']==cid) <= 33)
        self.assertNotIn('pulpo_muelles', m.LEGEND_BOSSES)


if __name__ == '__main__':
    unittest.main()
