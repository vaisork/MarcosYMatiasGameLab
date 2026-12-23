import unittest
from pathlib import Path
from types import SimpleNamespace

from server import mechanics
from server.content import Content
from server.engine import Engine


class SearchResultTests(unittest.TestCase):
    def run_search(self, search, roll):
        room = {'id': 'test-road', 'region': 'test', 'kind': 'road', 'description': 'Hay marcas recientes junto al camino.'}
        engine = object.__new__(Engine)
        engine.encounter = lambda character, world: None
        engine.room = lambda character, world: room
        engine.clock = lambda: 100
        engine.rng = SimpleNamespace(random=lambda: roll)
        engine.content = SimpleNamespace(regions={'test': {'search': search} if search is not None else {}}, items={})
        character = {'state': {'location': room['id'], 'flags': [], 'attributes': {}}}
        engine.search(character, {})
        return character['state']['events'][0]['text']

    def test_empty_text_is_a_whole_message(self):
        message = 'El agua ya se llevó las huellas.'
        self.assertEqual(self.run_search({'empty': message}, .91), message)

    def test_empty_search_in_every_room(self):
        content = Content(Path(__file__).resolve().parents[1] / 'content')
        engine = Engine(content, lambda: 43200, SimpleNamespace(random=lambda: .99))
        state = mechanics.new_state('humano', 'arcano', 'home:test', 0)
        character = {'state': state, 'species': 'humano'}
        world = {'flags': [], 'deaths': {}}
        for region in content.regions.values():
            options = region.get('search', {}).get('empty', [])
            self.assertIsInstance(options, list)
            for text in options:
                self.assertGreater(len(text.strip()), 1)
        for room in content.rooms:
            state['location'] = room
            engine.search(character, world)
            for line in state['events']:
                self.assertGreater(len(line['text'].strip()), 1, room)

    def test_search_without_region_table_describes_the_place(self):
        self.assertIn('marcas recientes', self.run_search(None, 0.9))

    def test_search_with_empty_result_lists_describes_the_place(self):
        self.assertIn('marcas recientes', self.run_search({'finds': [], 'traces': [], 'empty': []}, 0.9))


if __name__ == '__main__':
    unittest.main()
