"""The Primer Aliento forge validates and writes only its caller's state."""
import copy
import unittest
from pathlib import Path

from server.content import Content
from server.engine import Engine, RuleError
from server.mechanics import new_state


class FirstBreathForgeTests(unittest.TestCase):
    def setUp(self):
        self.engine = Engine(Content(Path(__file__).resolve().parents[1] / 'content'), lambda: 12 * 3600)
        self.world = {'flags': []}
        self.first = self.character(1)

    def character(self, character_id):
        state = new_state('humano', 'juramentado', 'cumbres_refugio_ceniza', 12 * 3600)
        state.update(location='cumbres_forja_primer_aliento', seals=1000)
        return {'id': character_id, 'name': f'Prueba {character_id}', 'species': 'humano',
                'class_id': 'juramentado', 'state': state}

    def add(self, character, item_id, quantity):
        item = dict(self.engine.content.items[item_id], id=item_id, quantity=quantity)
        character['state']['inventory'].append(item)

    def test_incomplete_recipe_does_not_consume_or_create(self):
        self.add(self.first, 'escama_dragon', 2)
        before = copy.deepcopy(self.first['state'])
        with self.assertRaises(RuleError):
            self.engine.apply(self.first, self.world, {'id': 'forjar', 'target': 'espada_primer_aliento'})
        self.assertEqual(self.first['state']['inventory'], before['inventory'])
        self.assertEqual(self.first['state']['seals'], before['seals'])

    def test_complete_recipe_consumes_exactly_and_delivers_piece(self):
        self.add(self.first, 'escama_dragon', 2)
        self.add(self.first, 'colmillo_dragon', 1)
        self.engine.apply(self.first, self.world, {'id': 'forjar', 'target': 'espada_primer_aliento'})
        state = self.first['state']
        self.assertEqual(state['seals'], 220)
        self.assertEqual(next(i['quantity'] for i in state['inventory'] if i['id'] == 'escama_dragon'), 1)
        self.assertFalse(any(i['id'] == 'colmillo_dragon' for i in state['inventory']))
        piece = next(i for i in state['inventory'] if i.get('catalog_id') == 'espada_primer_aliento')
        self.assertEqual(piece['quantity'], 1)
        self.assertIn('forjado_primer_aliento', state['flags'])

    def test_only_own_class_pieces_are_offered_and_forged(self):
        self.first['class_id'] = 'arcano'
        offered = {a['target'] for a in self.engine.actions(self.first, self.world) if a['id'] == 'forjar'}
        self.assertIn('vara_aliento_quellor', offered)
        self.assertNotIn('espada_primer_aliento', offered)
        self.assertIn('campana_aliento', offered)
        self.add(self.first, 'escama_dragon', 1)
        self.add(self.first, 'colmillo_dragon', 1)
        with self.assertRaises(RuleError):
            self.engine.apply(self.first, self.world, {'id': 'forjar', 'target': 'espada_primer_aliento'})

    def test_another_character_does_not_inherit_inventory_or_achievement(self):
        self.add(self.first, 'escama_dragon', 1)
        self.add(self.first, 'colmillo_dragon', 1)
        self.engine.apply(self.first, self.world, {'id': 'forjar', 'target': 'espada_primer_aliento'})
        second = self.character(2)
        self.assertFalse(any(i.get('catalog_id') == 'espada_primer_aliento' for i in second['state']['inventory']))
        self.assertNotIn('forjado_primer_aliento', second['state']['flags'])
        offer = next(a for a in self.engine.actions(second, self.world)
                     if a['id'] == 'forjar' and a['target'] == 'espada_primer_aliento')
        self.assertTrue(offer['disabled'])
        self.assertIn('faltan 1', offer['reason'])

    def test_mud_command_and_rpg_action_use_same_server_result(self):
        for character in (self.first,):
            self.add(character, 'escama_dragon', 1)
            self.add(character, 'colmillo_dragon', 1)
        mud = copy.deepcopy(self.first)
        rpg = copy.deepcopy(self.first)
        command = self.engine.parse_intent(mud, self.world, {'text': 'forjar Espada del Primer Aliento'})
        self.assertEqual(command, {'id': 'forjar', 'target': 'espada_primer_aliento'})
        self.engine.apply(mud, self.world, command)
        self.engine.apply(rpg, self.world, {'id': 'forjar', 'target': 'espada_primer_aliento'})
        summarize = lambda inventory: sorted((item.get('catalog_id', item['id']), item.get('quantity', 1))
                                             for item in inventory)
        self.assertEqual(summarize(mud['state']['inventory']), summarize(rpg['state']['inventory']))
        self.assertEqual(mud['state']['seals'], rpg['state']['seals'])
        self.assertEqual(mud['state']['events'], rpg['state']['events'])

    def test_recipes_show_full_cost_and_missing_amount(self):
        self.engine.apply(self.first, self.world, {'id': 'recetas'})
        text = self.first['state']['events'][0]['text']
        self.assertIn('Espada del Primer Aliento', text)
        self.assertIn('1 Gran escama de dragón (faltan 1)', text)
        self.assertIn('780 sellos', text)

    def test_gallery_piece_can_be_examined_before_it_is_owned(self):
        self.first['state']['location'] = 'cumbres_galeria_primer_aliento'
        intent = self.engine.parse_intent(self.first, self.world, {'text': 'examinar Espada del Primer Aliento'})
        self.engine.apply(self.first, self.world, intent)
        text = self.first['state']['events'][0]['text']
        self.assertIn('La hoja nació de una escama azul', text)
        self.assertGreaterEqual(len(text.split()), 150)

    def test_class_specific_piece_cannot_be_equipped_by_another_class(self):
        self.add(self.first, 'vara_aliento_quellor', 1)
        item = next(i for i in self.first['state']['inventory'] if i['id'] == 'vara_aliento_quellor')
        with self.assertRaises(RuleError):
            self.engine.apply(self.first, self.world, {'id': 'equipar', 'target': item['id']})


if __name__ == '__main__':
    unittest.main()
