"""Regression journeys with invented characters and a simulated clock."""
import copy
import json
import random
import unittest
from pathlib import Path

from server import mechanics as m
from server.content import Content
from server.engine import Engine, RuleError


class QualityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.content = Content(Path(__file__).resolve().parents[1] / 'content')

    def setUp(self):
        self.now = 43200
        self.e = Engine(self.content, lambda: self.now, random.Random(42))
        self.w = dict(flags=[], deaths={}, weather={}, version=1)
        self.s = m.new_state('humano', 'arcano', 'home:test', self.now)
        self.c = dict(id=999, name='Prueba', species='humano', class_id='arcano',
                      state=self.s, status='approved')

    def command(self, text):
        intent = self.e.parse_intent(self.c, self.w, {'text': text})
        self.e.apply(self.c, self.w, intent)
        return intent

    def test_large_saved_copy_only_keeps_required_evidence(self):
        quests = self.s['quests']
        for qid, status in zip(('valdren_recado_forja', 'valdren_revision_cobertizos',
                                'ilmar_agua_todos'), ('accepted', 'ready', 'paid')):
            need = self.content.quests[qid]['required_actions'][0]
            noise = [dict(id='examinar', target=f'pista {n}', room='valdren_cobertizo')
                     for n in range(3600)]
            quests[qid] = dict(status=status, visited=[], actions=noise + [dict(need, extra=1)] * 3)
        quests['futuro'] = dict(status='accepted', actions=[dict(id='otra')])
        saved = json.dumps(self.c)
        self.assertGreater(len(saved), 722000)
        restored = json.loads(saved)
        self.e.tick(restored, self.w)
        compact = restored['state']['quests']
        self.assertLess(len(json.dumps(compact)), 1000)
        self.assertEqual(compact['futuro'], quests['futuro'])
        for qid in self.content.quests.keys() & compact.keys():
            self.assertEqual(compact[qid]['actions'], self.content.quests[qid]['required_actions'][:1])
            self.assertEqual(compact[qid]['status'], quests[qid]['status'])
        before = copy.deepcopy(restored)
        self.e.tick(restored, self.w)
        self.assertEqual(restored, before)
        self.assertEqual(restored['state']['inventory'], self.s['inventory'])
        for n in range(100):
            self.e.update_quests(restored['state'], self.w, dict(id='examinar', target=str(n)))
        self.assertEqual(compact, before['state']['quests'])
