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

    def start_fight(self):
        self.s['location'] = 'edran_surcos'
        self.e.apply(self.c, self.w, dict(id='combatir', target='espinajo_rastrojo'))
        self.s['combat']['hp'] = 500
        self.e.rng.random = lambda: 0

    def test_two_due_rounds_and_no_replay(self):
        self.start_fight()
        self.now += 8
        self.assertTrue(self.e.tick(self.c, self.w))
        events = self.s['events']
        self.assertGreaterEqual(sum('de daño' in e['text'] for e in events), 4)
        self.assertEqual(len(events), len({line['id'] for line in events}))
        self.assertFalse(self.e.tick(self.c, self.w))
        self.now += 4
        self.e.tick(self.c, self.w)
        self.assertTrue({e['id'] for e in events}.isdisjoint(e['id'] for e in self.s['events']))

    def test_shared_rounds_retain_both_players_actions(self):
        self.start_fight()
        other = copy.deepcopy(self.c)
        other['id'] += 1
        self.w['creature_states']['edran_surcos:espinajo_rastrojo']['hp'] = 500
        self.now += 8
        self.e.tick_shared([self.c, other], self.w)
        for char in (self.c, other):
            self.assertGreaterEqual(sum('de daño' in e['text'] for e in char['state']['events']), 2)

    def test_hit_punctuation(self):
        frog = self.content.creatures['fronda_sapo_campana']
        self.assertIn('croac: 8 de daño.', m.creature_prose(frog, 'hit', 8, 1))

    def test_equipped_instance_hidden_but_spare_available(self):
        weapon = self.s['inventory'][0]
        self.s['inventory'].append(dict(weapon, id='spare'))
        options = [a['target'] for a in self.e.actions(self.c, self.w) if a['id'] == 'equipar']
        self.assertEqual(options, ['spare'])

    def test_fatigue_warning_and_recovery(self):
        self.s['fatigue'] = 96
        self.command('descansar')
        self.assertLess(self.s['fatigue'], 96)
        self.s['fatigue'] = 70
        self.start_fight()
        hint = self.e.snapshot(self.c, self.w)['character']['fatigue_help']
        self.assertIn('Descansar', hint)
        self.assertIn(hint, str(self.s['events']))

    def test_daily_notice_once_per_day_including_travel(self):
        self.command('salir')
        for errand in self.e.snapshot(self.c, self.w)['daily_errands']['errands']:
            self.assertIn(errand['title'], str(self.s['events']))
        self.command('hogar')
        self.assertNotIn('Recados de hoy', str(self.s['events']))
        self.now += 86400
        self.command('1salir')
        self.assertIn('Recados de hoy', str(self.s['events']))

    def test_bestiary_can_be_finished_without_rivals(self):
        self.s['bestiary'] = {cid: dict(id=cid) for cid in self.content.creatures}
        snap = self.e.snapshot(self.c, self.w)
        self.assertLess(snap['bestiary_total'], len(self.content.creatures))
        self.assertEqual(len(snap['bestiary']), snap['bestiary_total'])
        self.assertTrue(all(self.content.creatures[x['id']].get('combatant_kind') != 'human'
                            for x in snap['bestiary']))
        self.assertIn('Ya conoces', snap['character']['goals'][1]['text'])

    def test_veteran_milestones_and_full_map_without_home_shortcut(self):
        from server.achievements import update
        rooms = list(self.content.rooms)
        self.s.update(level=31, visited=[self.s['home']] + rooms[:-1],
                      flags=[f'victoria:lugar{i}:criatura' for i in range(137)],
                      bestiary={cid: {} for cid in self.content.creatures})
        earned = {a['id'] for a in update(self.s, self.content, self.w)}
        self.assertTrue({'explore_300','level_30','victory_100','beast_60','beast_all'} <= earned)
        self.assertFalse({'explore_all','victory_250','level_40'} & earned)
        self.s['visited'].append(rooms[-1])
        self.assertEqual([a['id'] for a in update(self.s, self.content, self.w)], ['explore_all'])

    def test_wrong_direction_does_not_guess_or_reveal_unknown_place(self):
        self.command('salir')
        missing = 'arriba'
        with self.assertRaises(RuleError) as error:
            self.command(missing)
        self.assertIn('No hay camino hacia arriba.', str(error.exception))
        self.content.rooms[self.s['location']]['exits'].pop('oeste', None)
        with self.assertRaisesRegex(RuleError, 'No hay camino al oeste'):
            self.command('oeste')
        self.assertIn('hogar (Hogar)', str(error.exception))
        self.assertNotIn('Quisiste', str(error.exception))

    def prepare_forge(self):
        self.s.update(location='cumbres_forja_primer_aliento', seals=2000)
        for recipe in self.content.forge_recipes.values():
            for material, count in recipe['materials'].items():
                for _ in range(count):
                    self.e.add_item(self.s, material)

    def test_local_suggestions_include_available_forge(self):
        self.prepare_forge()
        with self.assertRaisesRegex(RuleError, 'Puedes probar: Forjar'):
            self.command('algo por aquí')

    def test_unique_shortcuts_and_ambiguous_forge(self):
        self.prepare_forge()
        self.assertEqual(self.command('hablar sarka')['id'], 'saludar')
        with self.assertRaisesRegex(RuleError,'varias opciones'):
            self.command('forjar amuleto')
        self.assertEqual(self.s['seals'], 2000)
        self.assertEqual(self.command('forjar vara')['target'], 'vara_aliento_quellor')
        self.s['location'] = 'khariel_centro'
        self.assertEqual(self.command('exminar bancos')['target'], 'bancos')

    def test_frog_combat_synonyms(self):
        self.s['location'] = 'fronda_poza_tintineo'
        self.w['wildlife'] = {self.s['location']:dict(until=self.now+30,signal=dict(
            creature='fronda_sapo_campana', text='Se oye un sapo.'))}
        for text in ('atacar sapo','enfrentarte a sapo de campana'):
            intent = self.e.parse_intent(self.c, self.w, dict(text=text))
            self.assertEqual(intent, dict(id='combatir',target='fronda_sapo_campana'))

    def test_text_readouts(self):
        self.s['journal'] = [str(i) for i in range(9)]
        self.s['quests']['valdren_estado_vado'] = dict(status='accepted', visited=[], actions=[])
        for command, token in [('encargos','Examinar losa'),('estado','Fatiga'),('mapa','salir'),
                               ('diario','4\n5\n6\n7\n8')]:
            self.command(command)
            self.assertIn(token,self.s['events'][0]['text'])

    def test_help_has_examples_and_topics(self):
        self.command('ayuda')
        for term in ('buscar','ir a','forjar','recetas','encargos','descansar','Rivales'):
            self.assertIn(term, self.s['events'][0]['text'])
        for topic in ('forja','mapa','descansar'):
            self.assertEqual(self.command('ayuda '+topic)['target'], topic)

    def test_travel_uses_only_learned_paths_and_town_center(self):
        with self.assertRaises(RuleError):
            self.command('ir a narevia')
        for rid in ('narevia_centro','lethra_mercado_hojas','lethra_muelle_vecinal'):
            self.e.visit(self.s, rid)
        self.command('ir a narevia')
        self.assertEqual(self.s['location'], 'narevia_centro')
        self.command('ir a cestas')
        self.assertEqual(self.s['location'], 'lethra_muelle_vecinal')
        self.command('ir a lethra')
        self.assertEqual(self.s['location'], 'narevia_centro')

    def test_travel_respects_danger_for_beginners(self):
        for rid in ('edran_lindero','edran_surcos','edran_acequia'):
            self.e.visit(self.s, rid)
        self.command('ir a lindero')
        self.assertEqual(self.s['location'], 'edran_surcos')
        self.s['location'] = 'edran_acequia'
        self.s['level'] = 31
        self.command('ir a lindero')
        self.assertEqual(self.s['location'], 'edran_lindero')

    def test_companion_menu_and_mood_cadence(self):
        n = m.bond_numen(self.s, 'a', 'Luna', self.now-90000)
        cues = [m.exploration_cue(n, {}, self.now) for _ in range(6)]
        self.assertIn('Bocado', cues[0])
        self.assertIn('descanse', cues[5])
        self.assertEqual(cues[1:5], [None]*4)
        n['care']['last_fed'] = self.now
        self.assertTrue(m.exploration_cue(n, {}, self.now))
        self.e.apply(self.c, self.w, dict(id='descansar_numen',target=n['id']))
        self.assertEqual(n['care']['last_rested'], self.now)
        self.command('salir')
        remote = [a for a in self.e.actions(self.c, self.w) if a.get('target') == n['id']]
        self.assertEqual({a['id'] for a in remote}, {'traer_numen','alimentar_lejos','nombrar_numen'})
        self.assertTrue(all(a['menu']=='companion' for a in remote))

    def test_remote_new_paths_hide_destinations_and_news_only_once(self):
        self.s['visited'] += ['lethra_muelle_vecinal','cumbres_residencia_pyrrok']
        self.s['known'] = self.s['visited'][:]
        self.e.tick(self.c, self.w)
        self.assertEqual(len(self.s['news_seen']), 2)
        self.assertIn('Ilmar', str(self.s['journal']))
        self.assertIn('Forja del Primer Aliento', str(self.s['journal']))
        self.s['events'] = []
        self.e.tick(self.c, self.w)
        self.assertFalse(self.s['events'])
        paths = self.e.snapshot(self.c, self.w)['map']['new_paths']
        for origin, direction in [('lethra_muelle_vecinal','sur'),('cumbres_residencia_pyrrok','oeste')]:
            self.assertIn({'from':origin,'direction':direction}, paths)
        self.assertTrue(all(set(path)=={'from','direction'} for path in paths))
        self.s['location'] = 'lethra_muelle_vecinal'
        self.command('examinar cuerdas')
        self.assertIn('sur', str(self.s['events']))
        self.command('sur')
        self.assertNotIn({'from':'lethra_muelle_vecinal','direction':'sur'},
                         self.e.snapshot(self.c, self.w)['map']['new_paths'])

    def test_fronda_book_is_repeatable_without_unlock(self):
        rooms = [r for r in self.content.rooms.values() if r['region']=='fronda']
        self.assertTrue(all(len(r['description'])>=160 for r in rooms))
        self.s['location'] = 'fronda_arbol_madre'
        for _ in range(2):
            self.command('examinar libro')
            self.assertIn('La cesta que volvió llena de viento', str(self.s['events']))
            self.assertIn('nota del cucharón', str(self.s['events']))

    def test_commands_do_not_guess_transfers_or_rename_a_companion(self):
        self.s['location'] = 'edran_canal_entrada'
        self.e.add_item(self.s, 'cuerda_recuperada')
        with self.assertRaises(RuleError):
            self.command('hablar nela cuerd')
        self.assertNotIn('edran_cuerda_entregada', self.s['flags'])
        self.assertEqual(self.e.parse_intent(self.c,self.w,dict(text='1w'))['steps'],['oeste'])
        luna = m.bond_numen(self.s,'a','Luna',self.now)
        rayo = m.bond_numen(self.s,'b','Rayo',self.now)
        m.activate_numen(self.s,luna['id'])
        self.assertEqual(self.command('llamar Rayo')['target'], rayo['id'])
        self.assertEqual(luna['name'], 'Luna')
        self.assertEqual(m.get_active_numen(self.s)['name'], 'Rayo')

    def test_goals_prioritize_delivery(self):
        self.s['quests'] = {'valdren_estado_vado':dict(status='accepted'),
                            'narevia_preparativos':dict(status='ready')}
        goal = self.e.snapshot(self.c,self.w)['character']['goals'][0]
        self.assertEqual(goal['text'], self.content.quests['narevia_preparativos']['ready_text'])
