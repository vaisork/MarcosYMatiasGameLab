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
        self.s.pop('quest_actions_version')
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

    def test_three_old_contracts_ready_without_inventing_examinations(self):
        self.s.pop('quest_actions_version')
        for qid in ('narevia_preparativos', 'vaisgard_toldo', 'valdren_estado_vado'):
            q = self.content.quests[qid]
            self.s['visited'].append(q['accept_room'])
            self.s['flags'].extend(q['required_flags'])
            self.s['quests'][qid] = dict(status='accepted', visited=q['required_rooms'][:],
                actions=[a for a in q['required_actions'] if a['id'] == 'hablar'])
        self.e.tick(self.c, self.w)
        entries = self.e.snapshot(self.c, self.w)['quests']
        self.assertEqual(len(entries), 3)
        for q in entries:
            self.assertEqual(q['status'], 'ready')
            self.assertEqual([s['label'] for s in q['steps'] if not s['done']],
                             [q['steps'][-1]['label']])
            self.assertIn(q['return_room_name'], q['steps'][-1]['label'])
            self.s['location'] = self.content.quests[q['id']]['accept_room']
            self.e.apply(self.c, self.w, dict(id='cobrar', target=q['id']))
        self.assertEqual(len(self.s['ledger']), 3)
        self.assertFalse(self.s.get('examined'))

    def test_new_crossings_still_need_examinations_and_give_hints(self):
        qid = 'valdren_estado_vado'
        quest = self.content.quests[qid]
        instance = self.s['quests'][qid] = dict(status='accepted', visited=[], actions=[])
        for room in quest['required_rooms']:
            self.s['location'] = room
            self.e.update_quests(self.s, self.w, dict(id='mover'))
        self.assertEqual(instance['status'], 'accepted')
        self.assertIn('examinar losa', self.s['events'][-1]['text'])
        self.assertIn('Examinar apoyos', str(self.e.snapshot(self.c, self.w)['quests']))
        for action in quest['required_actions']:
            self.s['location'] = action['room']
            self.e.update_quests(self.s, self.w, action)
        self.assertEqual(instance['status'], 'ready')

    def test_high_level_first_delivery_bonus(self):
        qid = 'korven_grieta_madre'
        self.s.update(level=31, location=self.content.quests[qid]['accept_room'])
        self.e.apply(self.c, self.w, dict(id='aceptar', target=qid))
        self.s['flags'].append('korven_grieta_en_calma')
        self.e.update_quests(self.s, self.w, dict(id='mirar'))
        before = self.s['xp']
        self.e.apply(self.c, self.w, dict(id='cobrar', target=qid))
        self.assertEqual(self.s['xp'] - before, 62)
        self.assertEqual(self.s['ledger'][-1]['amount'], 40)
