"""Fronda's shared room catalog drives MUD movement and RPG presentation."""
import json
from datetime import datetime
from collections import deque
from pathlib import Path
from zoneinfo import ZoneInfo
import unittest

from server import mechanics
from server.achievements import metrics
from server.content import Content
from server.engine import Engine, RuleError


ROOT = Path(__file__).resolve().parents[1]


class FrondaRegionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.content = Content(ROOT / "content")
        cls.rooms = {key: room for key, room in cls.content.rooms.items()
                     if room.get("region") == "fronda"}

    def make_engine(self, local_time):
        self.now = datetime(2026, 12, 12, *local_time,
                            tzinfo=ZoneInfo("America/Mexico_City")).timestamp()
        engine = Engine(self.content, lambda: self.now)
        return engine, {"flags": [], "deaths": {}, "version": 0}

    def make_character(self, character_id, location, flags=()):
        state = mechanics.new_state("humano", "juramentado", "home:humano", self.now)
        state["location"] = location
        state["known"].append(location)
        state["visited"].append(location)
        state["visits"][location] = 1
        state["flags"].extend(flags)
        return {"id": character_id, "name": f"Explorador {character_id}",
                "species": "humano", "class_id": "juramentado", "state": state}

    def test_complete_connected_walk_and_three_returning_entries(self):
        start = "fronda_umbral_piedra"
        seen, queue = {start}, deque([start])
        while queue:
            room_id = queue.popleft()
            room = self.content.rooms[room_id]
            for direction, destination in room.get("exits", {}).items():
                self.assertIn(destination, self.content.rooms)
                if destination.startswith("fronda_") and destination not in seen:
                    seen.add(destination)
                    queue.append(destination)
        self.assertEqual(seen, set(self.rooms))
        for external, direction, destination, return_direction in (
            ("hoshai_lavadero_roca", "este", "fronda_umbral_piedra", "oeste"),
            ("nhal_sendero_altura", "oeste", "fronda_puente_copas", "este"),
            ("nhal_claro_silencio", "norte", "fronda_claro_regreso", "sur"),
        ):
            self.assertEqual(self.content.rooms[external]["exits"][direction], destination)
            self.assertEqual(self.content.rooms[destination]["exits"][return_direction], external)

    def test_room_contract_coordinates_examinations_and_rpg_scenes(self):
        spatial = self.content.spatial["positions"]
        coordinates = [spatial[room_id] for room_id in self.rooms]
        self.assertEqual(len(coordinates), len({tuple(point) for point in coordinates}))
        for room_id, room in self.rooms.items():
            x, y = spatial[room_id]
            self.assertTrue(19 <= x <= 31 and 1 <= y <= 15, (room_id, x, y))
            self.assertGreaterEqual(len(room["examine"]), 3, room_id)
            for field in ("day", "night", "rain", "return"):
                self.assertTrue(room.get(field), (room_id, field))
            scene = json.loads((ROOT / "client-rpg/scenes" / f"{room_id}.json").read_text())
            self.assertEqual(scene["room"], room_id)
            self.assertEqual({entry["direction"] for entry in scene["exits"]},
                             set(room.get("exits", {})))
            self.assertEqual({entry["id"] for entry in scene["npcs"]}, set(room["npcs"]))
            expected_creatures = {entry["creature"] for entry in
                                  room.get("signals", []) + room.get("wildlife_pool", [])}
            self.assertEqual({entry["id"] for entry in scene["creatures"]}, expected_creatures)

    def test_firefly_exit_is_locked_by_north_until_night_action(self):
        room = self.rooms["fronda_rincon_luciernagas"]
        action = next(entry for entry in room["actions"]
                      if entry["id"] == "fronda_seguir_luciernagas")
        self.assertEqual(action["requires_time"], ["noche"])
        self.assertEqual(action["set_flags"], ["fronda_luz_seguida"])
        self.assertEqual(room["exit_requirements"]["norte"]["requires_flags"],
                         ["fronda_luz_seguida"])
        self.assertEqual(room["exits"]["norte"], "fronda_claro_abierto")
        self.assertEqual(self.rooms["fronda_curva_arbol"]["exits"]["norte"],
                         "fronda_ramal_alto")
        spatial_road = next(road for road in self.content.spatial["roads"]
                            if {road["from"], road["to"]} ==
                            {"fronda_rincon_luciernagas", "fronda_claro_abierto"})
        self.assertEqual(spatial_road["requires_flags"], ["fronda_luz_seguida"])
        scene = json.loads((ROOT / "client-rpg/scenes/fronda_rincon_luciernagas.json").read_text())
        self.assertEqual(next(exit for exit in scene["exits"] if exit["direction"] == "norte")
                         ["requires_flags"], ["fronda_luz_seguida"])

        engine, world = self.make_engine((12, 0))
        character = self.make_character(601, "fronda_rincon_luciernagas")
        engine.visit(character["state"], character["state"]["location"])
        with self.assertRaises(RuleError):
            engine.apply(character, world, engine.parse_intent(character, world, {"text": "ir norte"}))
        with self.assertRaises(RuleError):
            engine.apply(character, world, engine.parse_intent(character, world,
                                                                {"text": "Seguir el sendero de luces"}))
        self.now = datetime(2026, 12, 12, 22, 0,
                            tzinfo=ZoneInfo("America/Mexico_City")).timestamp()
        engine.apply(character, world, engine.parse_intent(character, world,
                                                            {"text": "Seguir el sendero de luces"}))
        engine.apply(character, world, engine.parse_intent(character, world, {"text": "ir norte"}))
        self.assertEqual(character["state"]["location"], "fronda_claro_abierto")

    def test_legend_mystery_riddle_and_party_have_visible_flags(self):
        legend = self.content.creatures["don_brote"]
        self.assertEqual(legend["region"], "fronda")
        self.assertEqual(legend["combatant_kind"], "creature")
        self.assertEqual(mechanics.PROFILES["don_brote"]["level"], 40)
        self.assertIn("don_brote", mechanics.LEGEND_BOSSES)
        self.assertEqual(self.rooms["fronda_claro_abierto"]["signals"][0]["creature"], "don_brote")

        story = self.content.stories["fronda_bellotas_compas"]
        action_flags = {flag for room in self.rooms.values() for action in room.get("actions", [])
                        for flag in action.get("set_flags", [])}
        self.assertTrue(set(story["steps"]).issubset(action_flags))
        flower_actions = {action["id"]: action for action in
                          self.rooms["fronda_claro_flores"]["actions"]}
        miss = flower_actions["fronda_responder_sombra"]
        hit = flower_actions["fronda_responder_eco"]
        self.assertNotIn("fronda_eco_oido", miss.get("set_flags", []))
        self.assertIn("fronda_eco_oido", hit["set_flags"])
        self.assertIn("fronda_responder_viento", flower_actions)
        self.assertEqual({a["label"] for a in flower_actions.values()
                          if a["id"].startswith("fronda_responder_")},
                         {"Responder: la sombra", "Responder: el viento", "Responder: el eco"})
        festa = next(action for room in self.rooms.values() for action in room.get("actions", [])
                     if action["id"] == "fronda_fiesta_visible")
        self.assertEqual(festa["scope"], "world")
        self.assertEqual(festa["forbids_flags"], ["participated:fronda_fiesta_compartida"])
        self.assertIn("fronda_fiesta_compartida", festa["set_flags"])
        self.assertTrue(any("fiesta" in state.get("overrides", {}).get("day", "").lower()
                            for state in self.rooms["fronda_plaza_cesta_alta"].get("states", [])))

    def test_second_player_can_participate_in_shared_festival_and_unlock_achievement(self):
        engine, world = self.make_engine((12, 0))
        prerequisites = ["fronda_encargo_iniciado", "fronda_manteles_listos",
                         "fronda_seli_aviso_fiesta"]
        first = self.make_character(701, "fronda_plaza_cesta_alta", prerequisites)
        second = self.make_character(702, "fronda_plaza_cesta_alta", prerequisites +
                                     ["fronda_misterio_completado"])
        for character in (first, second):
            engine.visit(character["state"], character["state"]["location"])
        intent = engine.parse_intent(first, world, {"text": "Compartir la mesa preparada"})
        engine.apply(first, world, intent)
        self.assertIn("fronda_fiesta_compartida", world["flags"])
        self.assertIn("participated:fronda_fiesta_compartida", first["state"]["flags"])
        available = next(a for a in engine.actions(second, world)
                         if a["id"] == "fronda_fiesta_visible")
        self.assertFalse(available.get("disabled", False))
        intent = engine.parse_intent(second, world, {"text": "Compartir la mesa preparada"})
        engine.apply(second, world, intent)
        self.assertIn("participated:fronda_fiesta_compartida", second["state"]["flags"])
        self.assertEqual(metrics(second["state"], self.content, world)["fronda_cierre"], 1)

    def test_mother_tree_action_records_diary_xp_and_copa_del_mundo(self):
        engine, world = self.make_engine((12, 0))
        character = self.make_character(703, "fronda_arbol_madre")
        engine.visit(character["state"], character["state"]["location"])
        before = character["state"]["xp"]
        intent = engine.parse_intent(character, world, {"text": "Contemplar Vaisgard"})
        engine.apply(character, world, intent)
        state = character["state"]
        self.assertGreater(state["xp"], before)
        self.assertTrue(any(all(name in entry for name in
                                ("Vaisgard", "Khariel", "Velmora", "mar de Ilmar"))
                            for entry in state["journal"]))
        self.assertIn("fronda_copa_mundo", state["achievements"])

    def test_internal_exits_return_and_arrival_notices_cover_all_entries(self):
        for room_id, room in self.rooms.items():
            for direction, destination in room.get("exits", {}).items():
                if destination not in self.rooms:
                    continue
                reverse = {"norte": "sur", "sur": "norte", "este": "oeste", "oeste": "este"}[direction]
                self.assertEqual(self.rooms[destination]["exits"].get(reverse), room_id,
                                 (room_id, direction, destination))
        engine, world = self.make_engine((12, 0))
        for char_id, destination, source in (
            (704, "fronda_umbral_piedra", "hoshai_lavadero_roca"),
            (705, "fronda_puente_copas", "nhal_sendero_altura"),
            (706, "fronda_claro_regreso", "nhal_claro_silencio"),
        ):
            character = self.make_character(char_id, destination)
            character["state"]["last_room"] = source
            character["state"]["arrival"] = True
            prose = " ".join(line["text"] for line in engine.narrative(character, world))
            self.assertIn("treinta y siete", prose)
            self.assertIn("cuarenta", prose)

    def test_fronda_names_signals_species_and_per_creature_combat_prose(self):
        expected_names = {"fronda_nima": "Tilu", "fronda_oma": "Mendi", "fronda_seli": "Ruska"}
        for npc_id, name in expected_names.items():
            self.assertEqual(self.content.npcs[npc_id]["name"], name)
            self.assertTrue(self.content.npcs[npc_id]["portrait"].endswith(npc_id.removeprefix("fronda_") + "-anime-v1.webp"))
            self.assertEqual(self.content.npcs[npc_id]["species"], self.content.npcs[npc_id]["species"].lower())
        self.assertEqual(self.content.regions["fronda"]["species"], "mixta")
        for room_id, creature_id in (("fronda_bifurcacion", "fronda_rulo"),
                                     ("fronda_sendero_copas", "fronda_penca")):
            self.assertIn(creature_id, {entry["creature"] for entry in self.rooms[room_id]["signals"]})
            self.assertNotIn(creature_id, {entry["creature"] for entry in self.rooms[room_id].get("wildlife_pool", [])})
        ids = [f"fronda_{name}" for name in ("saltahoja", "tejedor_musgo", "polilla_farol", "sapo_campana", "ardilla_copaazul", "escarabajo_raiz", "rulo", "penca")]
        for creature_id in ids:
            creature = self.content.creatures[creature_id]
            self.assertTrue(creature.get("combat_intro"))
            self.assertTrue(creature.get("defeat_text"))
            self.assertIn(creature_id, mechanics.PROFILES)
            self.assertIn(creature_id, mechanics.THREAT_OBSERVATIONS)
            self.assertIn(creature_id, mechanics.PEACEFUL_WITHDRAWALS)
            self.assertIn(creature_id, mechanics.CREATURE_PROSE)
            self.assertEqual(len(mechanics.CREATURE_PROSE[creature_id]["hit"]), 2)

    def test_fronda_has_no_placeholder_clear_copy_and_has_lived_in_details(self):
        for room_id, room in self.rooms.items():
            self.assertNotIn("clear", room, room_id)
        self.assertTrue(all(room.get("day") and room.get("examine") for room in self.rooms.values()))


if __name__ == "__main__":
    unittest.main()
