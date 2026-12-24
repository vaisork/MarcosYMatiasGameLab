"""Cosmetic achievements and next steps derived from the character's saved state."""
from . import mechanics as m

ACHIEVEMENTS = [
    ("explore_5", "Primeros pasos", "Visita 5 lugares", "explore", 5),
    ("explore_15", "Rastreador", "Visita 15 lugares", "explore", 15),
    ("explore_30", "Gran caminante", "Visita 30 lugares", "explore", 30),
    ("explore_60", "Viajero de Vaisgard", "Visita 60 lugares", "explore", 60),
    ("explore_100", "Cien caminos", "Visita 100 lugares", "explore", 100),
    ("explore_200", "De plaza en plaza", "Visita 200 lugares", "explore", 200),
    ("explore_300", "Horizontes lejanos", "Visita 300 lugares", "explore", 300),
    ("explore_all", "Cartógrafo de Vaisgard", "Visita todos los lugares del mapa", "all_rooms", 1),
    ("regions_2", "Dos horizontes", "Explora 2 regiones", "regions", 2),
    ("regions_4", "Mapa en expansión", "Explora 4 regiones", "regions", 4),
    ("regions_6", "Conoce Vaisgard", "Explora 6 regiones", "regions", 6),
    ("secret_1", "Ojo atento", "Encuentra 1 secreto", "secrets", 1),
    ("secret_3", "Guardián de secretos", "Encuentra 3 secretos", "secrets", 3),
    ("beast_1", "Primera criatura", "Añade una criatura al bestiario", "bestiary", 1),
    ("beast_5", "Observador", "Descubre 5 criaturas", "bestiary", 5),
    ("beast_10", "Naturalista", "Descubre 10 criaturas", "bestiary", 10),
    ("beast_20", "Gran naturalista", "Descubre 20 criaturas", "bestiary", 20),
    ("beast_40", "Cuaderno de campo", "Descubre 40 criaturas", "bestiary", 40),
    ("beast_60", "Entre alas y escamas", "Descubre 60 criaturas", "bestiary", 60),
    ("beast_all", "Un libro lleno de huellas", "Completa el bestiario de Vaisgard", "all_beasts", 1),
    ("behavior_1", "Aprendiz de rastreador", "Aprende una conducta del bestiario", "behavior", 1),
    ("behavior_10", "Lector de huellas", "Aprende 10 conductas", "behavior", 10),
    ("behavior_30", "Experto en criaturas", "Aprende 30 conductas", "behavior", 30),
    ("quests_1", "Una mano amiga", "Entrega un encargo", "quests", 1),
    ("quests_3", "Ayudante del pueblo", "Entrega 3 encargos", "quests", 3),
    ("quests_6", "Amigo de los pueblos", "Entrega 6 encargos", "quests", 6),
    ("quests_10", "Gran colaborador", "Entrega 10 encargos", "quests", 10),
    ("story_1", "Una historia comienza", "Cierra una historia", "stories", 1),
    ("story_3", "Tejedor de historias", "Cierra 3 historias", "stories", 3),
    ("numen_1", "Compañía fiel", "Vincula un Númen", "numenes", 1),
    ("numen_2", "Amigos de viaje", "Vincula 2 Númenes", "numenes", 2),
    ("numen_3", "Hogar lleno", "Vincula 3 Númenes", "numenes", 3),
    ("numen_active", "A tu lado", "Viaja con un Númen", "active_numen", 1),
    ("numen_models_3", "Encuentros distintos", "Conoce 3 especies de Númen", "numen_models", 3),
    ("numen_models_6", "Amigo de todos", "Conoce 6 especies de Númen", "numen_models", 6),
    ("social_1", "Hola, compañero", "Comparte una actividad con alguien", "social", 1),
    ("social_3", "Buen compañero", "Comparte 3 actividades", "social", 3),
    ("social_10", "Amigo de aventuras", "Comparte 10 actividades", "social", 10),
    ("social_kinds_2", "Maneras de ayudar", "Prueba 2 acciones sociales distintas", "social_kinds", 2),
    ("social_kinds_4", "Equipo unido", "Prueba 4 acciones sociales distintas", "social_kinds", 4),
    ("victory_1", "Primer triunfo", "Gana un combate", "victories", 1),
    ("victory_5", "Valor sereno", "Gana 5 combates", "victories", 5),
    ("victory_20", "Defensor de caminos", "Gana 20 combates", "victories", 20),
    ("victory_50", "Paso firme", "Gana 50 combates", "victories", 50),
    ("victory_100", "Cien encuentros", "Gana 100 combates", "victories", 100),
    ("victory_250", "Maestría en combate", "Gana 250 combates", "victories", 250),
    ("victory_types_3", "Conoce a sus rivales", "Vence 3 tipos de adversario", "victory_types", 3),
    ("level_5", "Aventurero en marcha", "Alcanza el nivel 5", "level", 5),
    ("level_10", "Aventurero experto", "Alcanza el nivel 10", "level", 10),
    ("level_20", "Rumbo propio", "Alcanza el nivel 20", "level", 20),
    ("level_30", "Guía de caminos", "Alcanza el nivel 30", "level", 30),
    ("level_40", "Maestro de viajes", "Alcanza el nivel 40", "level", 40),
    ("level_50", "Leyenda de Vaisgard", "Alcanza el nivel 50", "level", 50),
    ("dragon", "Valor de leyenda", "Participa en la historia del Dragón", "dragon", 1),
    ("sierpe", "Corazón de la Grieta", "Vence a la Sierpe de la Veta Madre", "sierpe", 1),
    ("tejecristal", "Rompehilos", "Vence a Tejecristal", "tejecristal", 1),
    ("quebrarrocas", "Lajas en calma", "Vence al Quebrarrocas canoso", "quebrarrocas", 1),
    ("cumbres_descubiertas", "Tras el Velo de las Cumbres", "Descubre el paso a las Cumbres Veladas", "cumbres_descubiertas", 1),
    ("erudito_cumbres", "Erudito de las Cumbres", "Lee los seis capítulos de las crónicas de las cumbres", "erudito_cumbres", 6),
    ("jefe_ceniciento", "Brumas Disipadas", "Vence al Ceniciento Alado en el Umbral de los Riscos", "jefe_ceniciento", 1),
    ("jefe_vaelok", "Martillo de la Caldera", "Vence a Vaelok el Forjador en el Salón de Ceniza", "jefe_vaelok", 1),
    ("jefe_oros_khar", "Voz del Basalto", "Vence a Oros-Khar el Escriba en el Gran Archivo", "jefe_oros_khar", 1),
    ("jefe_zephyros", "Ojo del Vendaval", "Vence a Zephyros el Señor de la Ventisca en las Cumbres", "jefe_zephyros", 1),
    ("jefe_ignis_aethel", "El Primer Aliento", "Alcanza el Trono de la Caldera y vence al Archidragón Ignis-Aethel", "jefe_ignis_aethel", 1),
    ("tratados_quellor", "Guardián de los Tratados", "Lee los cuatro Tratados de Quellor y cuéntalos a la Matriarca", "tratados_quellor", 1),
    ("segunda_entrada_cumbres", "El Río que Respira", "Cruza el paso subterráneo de la cantera de Veyra hasta el Santuario del Resuello", "segunda_entrada_cumbres", 1),
    ("forjado_primer_aliento", "Forjado en el Primer Aliento", "Forja una pieza con materiales de dragón", "forjado_primer_aliento", 1),
    ("ilmar_mas_alla", "Más allá de los canales", "Llega al Rompeolas", "ilmar_mas_alla", 1),
    ("ilmar_nudo_marea", "Atado con nudo de marea", "Aprende el nudo de marea en la Escuela de nudos", "ilmar_nudo_marea", 1),
    ("ilmar_mar_respira", "El mar respira", "Cierra el misterio de las barcas desatadas", "ilmar_mar_respira", 1),
    ("ilmar_brazos_mas", "Brazos de más", "Vence al Pulpo de los Muelles", "ilmar_brazos_mas", 1),
    ("ilmar_entre_mareas", "Entre dos mareas", "Cruza el Banco largo durante la bajamar", "ilmar_entre_mareas", 1),
    ("ilmar_canto_marea", "Canto de marea", "Resuelve el acertijo de Tía Brisa", "ilmar_canto_marea", 1),
    ("ilmar_isla_con_patas", "Una isla con patas", "Cierra el misterio de la Isla que camina", "ilmar_isla_con_patas", 1),
    ("ilmar_don_casco_muda", "Don Casco se muda", "Ayuda a Don Casco a encontrar una barca tranquila", "ilmar_don_casco_muda", 1),
    ("ilmar_campana_canta", "La campana canta", "Baja con Nácar al primer pilar del Arrecife", "ilmar_campana_canta", 1),
    ("ilmar_un_solo_aliento", "De un solo aliento", "Gana un combate bajo el agua sin subir a respirar", "ilmar_un_solo_aliento", 1),
    ("ilmar_jardinera_monos", "La jardinera de los moños", "Cierra el misterio de los amarres cambiados", "ilmar_jardinera_monos", 1),
    ("ilmar_senora_abre_jardin", "La Señora abre su jardín", "Convence a la Señora de las Anémonas de que no tiras anclas", "ilmar_senora_abre_jardin", 1),
    ("ilmar_luz_no_se_apaga", "Una luz que no se apaga", "Baja a Ul con un farol bien cuidado y el oído despierto", "ilmar_luz_no_se_apaga", 1),
    ("ilmar_oido_fino", "Oído fino", "Gana un combate a oscuras escuchando y sin destapar una luz", "ilmar_oido_fino", 1),
    ("ilmar_ronda_sereno", "La ronda del sereno", "Descubre quién acomoda las sandalias en Ul", "ilmar_ronda_sereno", 1),
    ("ilmar_primer_escalon", "El primer escalón", "Convence al Guardián de la Escalera Honda de que tú también cuidas una luz", "ilmar_primer_escalon", 1),
    ("ilmar_barca_aguanta", "Una barca que aguanta", "Zarpa con Tiro hacia el Ojo de la Marea", "ilmar_barca_aguanta", 1),
    ("ilmar_dos_en_barca", "Dos en una barca", "Opcional, de compañía: completa con otro jugador cualquiera de los retos de dos", "ilmar_dos_en_barca", 1),
    ("ilmar_compas_faltaba", "El compás que faltaba", "Contesta el latido que esperaba bajo el Ojo", "ilmar_compas_faltaba", 1),
    ("ilmar_buenos_dias", "Buenos días, Leviatán", "Despierta con calma al Leviatán de Ilmar", "ilmar_buenos_dias", 1),
    ("fronda_pasos_copa", "Pasos de copa", "Entra a Fronda Honda por sus tres caminos", "fronda_entradas", 3),
    ("fronda_oido_hojas", "Oído de hojas", "Resuelve el acertijo de Ruska", "fronda_acertijo", 1),
    ("fronda_cesta_compartida", "Cesta compartida", "Cierra el misterio y participa en la fiesta", "fronda_cierre", 1),
    ("fronda_copa_mundo", "Copa del mundo", "Contempla Vaisgard, Khariel, Velmora y el mar de Ilmar desde el Árbol Madre", "fronda_copa_mundo", 1),
]

assert len(ACHIEVEMENTS) == 91


def fauna_ids(content):
    return {cid for cid, creature in getattr(content, 'creatures', {}).items() if creature.get('combatant_kind') != 'human'}


def metrics(state, content, world):
    rooms = getattr(content, "rooms", {})
    visited = set(state.get("visited", []))
    regions = {rooms[room]["region"] for room in visited if room in rooms}
    secrets = sum(1 for entry in getattr(content, "secrets", {}).values()
                  if entry.get("flag") in state.get("flags", []) or
                  "participated:" + str(entry.get("flag")) in state.get("flags", []))
    fauna = fauna_ids(content)
    known = fauna.intersection(state.get("bestiary", {}))
    behaviors = sum(len(state["bestiary"][cid].get("behavior", [])) for cid in known)
    paid = sum(1 for quest in state.get("quests", {}).values() if quest.get("status") == "paid")
    closed_stories = sum(1 for story in getattr(content, "stories", {}).values()
                         if story.get("steps") and all(step in state.get("flags", [])
                                                       for step in story["steps"]))
    numenes = state.get("numenes", {})
    bonded = numenes.get("bonded", [])
    social = state.get("social_stats", {})
    victories = [flag for flag in state.get("flags", []) if flag.startswith("victoria:")]
    world_flags = set(world.get("flags", []))
    return {
        "all_rooms": int(bool(rooms) and visited.issuperset(rooms)),
        "all_beasts": int(bool(fauna) and known == fauna),
        "explore": len(visited), "regions": len(regions), "secrets": secrets,
        "bestiary": len(known), "behavior": behaviors,
        "quests": paid, "stories": closed_stories, "numenes": len(bonded),
        "active_numen": int(bool(numenes.get("active"))),
        "numen_models": len({entry.get("model") for entry in bonded}),
        "social": sum(social.values()), "social_kinds": sum(value > 0 for value in social.values()),
        "victories": len(victories), "victory_types": len({flag.rsplit(":", 1)[-1] for flag in victories}),
        "level": state.get("level", 1),
        "dragon": int("dragon_vencido" in state.get("flags", []) or
                       "participated:dragon_vencido" in state.get("flags", []) or
                       ("dragon_vencido" in world_flags and state.get("id") in world.get("dragon_participants", []))),
        "sierpe": int(any(flag.endswith(":sierpe_veta_madre") for flag in victories)),
        "tejecristal": int(any(flag.endswith(":tejecristal") for flag in victories)),
        "quebrarrocas": int(any(flag.endswith(":quebrarrocas_canoso") for flag in victories)),
        "cumbres_descubiertas": int("cumbres_paso_escamas" in visited or "cumbres_descubiertas" in state.get("flags", [])),
        "erudito_cumbres": sum(1 for i in range(1, 7) if f"leido_cronica_cumbres_{i}" in state.get("flags", [])),
        "jefe_ceniciento": int(any(flag.endswith(":ceniciento_alado") for flag in victories)),
        "jefe_vaelok": int(any(flag.endswith(":vaelok_forjador") for flag in victories)),
        "jefe_oros_khar": int(any(flag.endswith(":oros_khar_escriba") for flag in victories)),
        "jefe_zephyros": int(any(flag.endswith(":zephyros_ventisca") for flag in victories)),
        "jefe_ignis_aethel": int(any(flag.endswith(":archidragon_ignis_aethel") for flag in victories)),
        "tratados_quellor": int("hilo_tratados_quellor_concluido" in state.get("flags", [])),
        "segunda_entrada_cumbres": int("paso_cantera_cumbres_cruzado" in state.get("flags", []) or ("cumbres_santuario_resuello" in visited and "cantera_cauce_termico" in visited)),
        "forjado_primer_aliento": int("forjado_primer_aliento" in state.get("flags", [])),
        "ilmar_mas_alla": int("ilmar_rompeolas" in visited),
        "ilmar_nudo_marea": int("ilmar_nudo_de_marea" in state.get("flags", [])),
        "ilmar_mar_respira": int("ilmar_misterio_completado" in state.get("flags", [])),
        "ilmar_brazos_mas": int(any(flag.endswith(":pulpo_muelles") for flag in victories)),
        "ilmar_entre_mareas": int("ilmar_cruzo_banco_largo" in state.get("flags", [])),
        "ilmar_canto_marea": int("canto_de_marea" in state.get("flags", [])),
        "ilmar_isla_con_patas": int("ilmar_misterio_cerrado" in state.get("flags", [])),
        "ilmar_don_casco_muda": int("ilmar_don_casco_derrotado" in state.get("flags", [])),
        "ilmar_campana_canta": int("ilmar_zona3_abierta" in state.get("flags", [])),
        "ilmar_un_solo_aliento": int("ilmar_un_solo_aliento" in state.get("flags", [])),
        "ilmar_jardinera_monos": int("ilmar_arr_misterio_cerrado" in state.get("flags", [])),
        "ilmar_senora_abre_jardin": int("ilmar_senora_derrotada" in state.get("flags", [])),
        "ilmar_luz_no_se_apaga": int("ilmar_zona4_abierta" in state.get("flags", [])),
        "ilmar_oido_fino": int("ilmar_ul_gano_a_oscuras" in state.get("flags", [])),
        "ilmar_ronda_sereno": int("ilmar_ul_misterio_cerrado" in state.get("flags", [])),
        "ilmar_primer_escalon": int("ilmar_guardian_derrotado" in state.get("flags", [])),
        "ilmar_barca_aguanta": int("ilmar_zona5_abierta" in state.get("flags", [])),
        "ilmar_dos_en_barca": int("ilmar_ojo_dos_en_barca" in state.get("flags", [])),
        "ilmar_compas_faltaba": int("ilmar_ojo_misterio_cerrado" in state.get("flags", [])),
        "ilmar_buenos_dias": int("ilmar_leviatan_despierto" in state.get("flags", [])),
        "fronda_entradas": len({room for room in ("fronda_umbral_piedra", "fronda_puente_copas", "fronda_claro_regreso") if room in state.get("visited", [])}),
        "fronda_acertijo": int("fronda_acertijo_resuelto" in state.get("flags", [])),
        "fronda_cierre": int("fronda_misterio_completado" in state.get("flags", []) and "participated:fronda_fiesta_compartida" in state.get("flags", [])),
        "fronda_copa_mundo": int("fronda_copa_mundo" in state.get("flags", [])),
    }


def update(state, content, world):
    values = metrics(state, content, world)
    unlocked = list(state.get("achievements", []))
    notices = []
    for key, name, description, metric, goal in ACHIEVEMENTS:
        if key in unlocked or values[metric] < goal:
            continue
        unlocked.append(key)
        notices.append({"id": key, "name": name, "description": description})
    if notices:
        state["achievements"] = unlocked
    return notices


def book(state, content, world):
    values = metrics(state, content, world)
    unlocked = set(state.get("achievements", []))
    entries = [{"id": key, "name": name, "description": description,
                "unlocked": key in unlocked, "progress": min(values[metric], goal), "target": goal}
               for key, name, description, metric, goal in ACHIEVEMENTS]
    return {"unlocked": len(unlocked), "total": len(ACHIEVEMENTS), "entries": entries}


def goals(state, content, world):
    accepted = [(qid, quest) for qid, quest in state.get("quests", {}).items()
                if qid in content.quests and quest.get("status") in ("accepted", "ready")]
    accepted.sort(key=lambda pair: pair[1]['status'] != 'ready')
    next_quest = content.quests[accepted[0][0]] if accepted else None
    prompt = "ready_text" if accepted and accepted[0][1]['status'] == 'ready' else "accept_text"
    room_counts = {}
    for room_id, room in content.rooms.items():
        room_counts[room["region"]] = room_counts.get(room["region"], 0) + 1
    visited_by_region = {}
    for room_id in state.get("visited", []):
        if room_id in content.rooms:
            region = content.rooms[room_id]["region"]
            visited_by_region[region] = visited_by_region.get(region, 0) + 1
    current_region = content.rooms.get(state.get("location"), {}).get("region")
    here = min(room_counts.get(current_region, 0), visited_by_region.get(current_region, 0))
    fauna = fauna_ids(content)
    candidates = fauna.difference(state.get("bestiary", {}))
    active = m.get_active_numen(state)
    unfinished = [story for story in content.stories.values()
                  if story.get("steps") and not all(step in state.get("flags", [])
                                                     for step in story["steps"])]
    now = ({"title": next_quest["name"], "text": next_quest.get(prompt, "Continúa tu encargo.")}
           if next_quest else {"title": "Explora este lugar", "text": "Observa las señales y descubre qué puedes hacer aquí."})
    week = {"title": "Completa tu colección", "text": f"Bestiario: {len(fauna)-len(candidates)} de {len(fauna)} criaturas conocidas."
            if candidates else "Ya conoces todas las criaturas observadas disponibles."}
    if active:
        week = {"title": f"Acompaña a {active['name']}", "text": "Puedes cuidar de tu compañero cuando quieras."}
    grand = {"title": unfinished[0].get("title", "Una historia de Vaisgard"),
             "text": "Sigue los pasos que el mundo ya te ofrece."} if unfinished else {
                 "title": "Explora una nueva región", "text": f"Has visitado {here} lugares de esta región."}
    return [{"period": "Ahora", **now}, {"period": "Esta semana", **week},
            {"period": "Gran aventura", **grand}]
