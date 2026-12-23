"""Recorrido, historia, acertijo, combate y contrato RPG de la Bahía de Ilmar."""
from collections import deque
import json
from pathlib import Path
import unittest

from server import mechanics as m
from server.content import Content
from server.engine import Engine, RuleError
from server.store import Store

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
                gate = self.content.rooms[room].get('exit_requirements', {}).get(direction, {})
                if gate and not self.engine.allowed(gate, self.state, self.world):
                    continue
                if neighbor not in seen:
                    seen.add(neighbor); queue.append((neighbor, path + [direction]))
        self.fail(f'No existe recorrido a {destination}')

    def test_complete_route_entry_return_coordinates_and_rpg_parity(self):
        rooms = self.content.rooms
        self.assertTrue(set(ROOM_IDS).issubset(rooms)); self.assertEqual(sum(rid.startswith('ilmar_') for rid in rooms), 120)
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
        self.assertEqual({rid for rid in scenes if rid.startswith('ilmar_arch_')}, {rid for rid in rooms if rid.startswith('ilmar_arch_')})
        self.assertEqual(rooms['ilmar_ruta_borde']['exits']['este'], 'ilmar_arch_bancal')

    def test_cave_open_all_day_with_low_tide_details(self):
        self.walk('ilmar_islote_cima')
        for hour in (12, 7, 22, 18, 10):
            self.now = hour * 3600
            self.act('mover', 'oeste')
            self.assertEqual(self.state['location'], 'ilmar_cueva_entrada')
            self.assertEqual(any('bajamar' in e['text'] for e in self.state['events']), hour in (7, 18))
            self.act('mover', 'este')
        self.walk('ilmar_arch_bancal')
        self.assertEqual(self.state['location'], 'ilmar_arch_bancal')

    def test_timed_exits_worldwide_have_permanent_detours(self):
        for start, room in self.content.rooms.items():
            for direction, gate in room.get('exit_requirements', {}).items():
                if not (gate.get('requires_time') or gate.get('requires_tide')):
                    continue
                queue = [start]
                seen = {start}
                for location in queue:
                    step = self.content.rooms[location]
                    for d, dest in step['exits'].items():
                        if dest not in seen and not step.get('exit_requirements', {}).get(d):
                            seen.add(dest)
                            queue.append(dest)
                self.assertIn(room['exits'][direction], seen, (start, direction))

    def test_knot_opens_the_pier_before_visiting_the_island(self):
        self.walk('ilmar_arch_muelle_flotante')
        with self.assertRaisesRegex(RuleError, 'Escuela de nudos'):
            self.act('mover', 'sur')
        self.walk('ilmar_nudo_escuela')
        self.act('ilmar_acertijo_nudo_marea')
        self.walk('ilmar_arch_muelle_flotante')
        self.assertNotIn('ilmar_arch_isla_anclada', self.state['visited'])
        self.act('mover', 'sur')
        self.assertEqual(self.state['location'], 'ilmar_arch_isla_anclada')
        self.act('mover', 'norte')
        self.assertEqual(self.state['location'], 'ilmar_arch_muelle_flotante')

    def test_legacy_knot_survives_reload_and_opens_north(self):
        self.walk('ilmar_arch_isla_anclada')
        self.assertNotIn('ilmar_arch_muelle_flotante', self.state['visited'])
        self.state['flags'].append('nudo_de_marea')
        for _ in range(2):
            self.state = Store.load({'state': json.dumps(self.state)})['state']
            self.assertNotIn('nudo_de_marea', self.state['flags'])
            self.assertEqual(self.state['flags'].count('ilmar_nudo_de_marea'), 1)
        self.char['state'] = self.state
        self.act('mover', 'norte')
        self.assertEqual(self.state['location'], 'ilmar_arch_muelle_flotante')

    def test_recovery_stays_on_its_side_of_the_archipelago(self):
        for location in self.content.rooms:
            if location.startswith('ilmar_'):
                refuge, _ = self.engine.nearest_settlement(location)
                self.assertEqual(refuge.startswith('ilmar_arch_'), location.startswith('ilmar_arch_'), location)
        self.walk('ilmar_arch_errante_guarida')
        self.assertEqual(self.engine.nearest_settlement(self.state['location']), ('ilmar_arch_isla_anclada', 2))
        self.assertEqual(self.engine.nearest_settlement('ilmar_arch_nudo_pasarela'), ('ilmar_arch_nudo_plaza', 1))

    def inject(self, room_id, exits, **extra):
        self.content.rooms[room_id] = {'id': room_id, 'name': room_id, 'region': 'ilmar', 'kind': 'wilderness', 'description': '', 'exits': exits, **extra}

    def test_room_without_recovery_zone_takes_it_from_its_id(self):
        self.inject('ilmar_arch_prueba_orilla', {'norte': 'ilmar_arch_isla_anclada'})
        self.content.rooms['ilmar_arch_isla_anclada']['exits']['prueba'] = 'ilmar_arch_prueba_orilla'
        self.assertEqual(self.content.recovery_zone('ilmar_arch_prueba_orilla'), 'ilmar_arch')
        self.assertEqual(self.content.recovery_zone('ilmar_arr_coral'), 'ilmar_arr')
        self.assertEqual(self.engine.nearest_settlement('ilmar_arch_prueba_orilla'), ('ilmar_arch_isla_anclada', 1))

    def test_zone_without_refuge_falls_back_to_the_region_town_and_death_never_raises(self):
        self.inject('ilmar_arr_coral', {'sur': 'ilmar_arr_poza'})
        self.inject('ilmar_arr_poza', {'norte': 'ilmar_arr_coral'}, recovery_zone='ilmar_arr')
        town = self.content.regions['ilmar']['settlement']
        for location in ('ilmar_arr_coral', 'ilmar_arr_poza'):
            with self.subTest(location=location):
                self.state['location'] = location
                self.state['combat'] = {'creature': 'cangrejo_ermitaño_colosal', 'profile': {}, 'hp': 1}
                self.engine.death(self.char, self.world)
                self.assertEqual(self.state['location'], town)
                self.assertIsNone(self.state['combat'])
        self.assertEqual(self.engine.nearest_settlement('ilmar_arr_coral'), (town, 0))

    def test_content_rejects_a_declared_zone_without_safe_settlement(self):
        self.content.validate_recovery_zones()
        self.inject('ilmar_zzz_poza', {}, recovery_zone='ilmar_zzz')
        with self.assertRaisesRegex(ValueError, 'ilmar_zzz'):
            self.content.validate_recovery_zones()
        self.inject('ilmar_zzz_refugio', {}, kind='settlement', safe=True)
        self.content.validate_recovery_zones()

    def test_don_casco_shows_progress_on_fall_and_retry_until_victory(self):
        boss = 'cangrejo_ermitaño_colosal'
        self.walk('ilmar_arch_nudo_vigia')
        self.act('ilmar_isla_avistamientos')
        self.walk('ilmar_arch_bajo_dunas')
        self.act('examinar', 'huellas')
        self.walk('ilmar_arch_bajo_restos')
        self.act('ilmar_isla_restos_accion')
        self.walk('ilmar_arch_nudo_mapas')
        self.act('ilmar_isla_mapa_accion')
        self.walk('ilmar_arch_errante_escotilla')
        self.act('ilmar_misterio_cierre')
        self.walk('ilmar_arch_errante_guarida')
        self.engine.rng.random = lambda: 0
        for attempt in range(5):
            self.act('acercarse', boss)
            self.act('combatir', boss)
            profile = self.state['combat']['profile']
            factor = 1 - .1 * min(3, attempt)
            self.assertEqual((profile['hp'], profile['damage']), (round(430 * factor), round(24 * factor)))
            if attempt:
                self.assertTrue(any(f'{10 * min(3, attempt)}% menos' in e['text'] for e in self.state['events']))
            if attempt == 4:
                self.state['combat']['hp'] = 1
            else:
                self.state['hp'] = 1
            self.act('atacar')
            self.now += 4
            self.engine.tick(self.char, self.world)
            self.assertIsNone(self.state['combat'])
            if attempt < 4:
                self.assertEqual(self.state['location'], 'ilmar_arch_isla_anclada')
                self.assertEqual(self.state['last_recovery']['distance'], 2)
                self.assertTrue(any(e['text'].startswith(self.content.creatures[boss]['name']) and f'{10 * min(3, attempt + 1)}% menos' in e['text'] for e in self.state['events']))
                self.act('mover', 'sur')
                self.act('mover', 'sur')
        self.assertIn('ilmar_don_casco_derrotado', self.state['flags'])
        self.assertNotIn(boss, self.state['alivio'])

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
