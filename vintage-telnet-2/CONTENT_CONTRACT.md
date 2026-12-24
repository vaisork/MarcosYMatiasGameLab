# Contrato de contenido del motor nuevo

El catálogo `content/world.json` es nuevo, escrito desde el canon y la ampliación autorizada. No importar módulos ni copiar las descripciones del motor anterior.

Objeto raíz: `version`, `regions` (por id), `rooms` (por id), `npcs` (por id), `creatures` (por id), `stories` (por id).

Sala: `id`, `name`, `region`, `kind` (`home`, `settlement`, `road`, `landmark`, `wilderness`, `interior`), `description` (geografía y orientación), `exits` (norte/sur/este/oeste a ids), `arrivals` (por origen opcional), `day` y `night` (actividad concreta), `rain` y `clear`, `return` (memoria de visita), `examine` (objetivo a texto), `npcs` (lista ids), `signals` (lista `{creature,text}`), `actions` (lista opcional).

NPC: `id`, `name`, `species`, `role`, `home_room`, `description`, `topics` (tema a respuesta), `day`, `night`, `memory` (por flag opcional). Intereses y trabajo deben corresponder a su cultura y ubicación. Los horarios no teletransportan personajes ni permiten hablar con alguien ausente.

Acción narrativa: `id`, `label`, `text`, `set_flags` (lista), `requires_flags` (lista), `forbids_flags` (lista), `scope` (`player` o `world`, predeterminado player), `next` (sala existente opcional), `journal` (texto opcional). Las acciones sociales no conceden números inventados de XP, monedas, estadísticas o botín. Las recompensas mecánicas existentes requieren contrato de Jugabilidad consumido por el backend.

`requires_party_action: true` mantiene la acción visible pero deshabilitada hasta que otro personaje tenga presencia reciente en la misma sala. El servidor vuelve a comprobar la presencia al ejecutar; la explicación indica que hace falta un compañero. Estas acciones son opcionales y no deben cerrar salidas de la historia principal.

Historia: `id`, `title`, `premise`, `steps` (lista de flags/textos de diario), `source` (canon anterior o ampliación autorizada). Todo flag utilizado debe tener significado en el mundo y al menos una consecuencia observable en texto, diálogo o acceso.

Región: `id`, `name`, `identity`, `settlement`, `species`, `weather` (variantes físicas) y `source`. Criaturas: datos canónicos y señales previas; sus valores de combate sólo entran desde el contrato cerrado de Jugabilidad.

### Crafteo y pesca v1

`recipes` registra recetas por id con `name`, `materials` (2–3 ids de materiales y cantidades), `seals` y `output` (ítem existente). Cada registro `crafting_stations.<sala>` tiene `id` igual al id de sala y el campo `npc` del servicio que debe estar presente. `fabricar <receta>` consume materiales y sellos y añade el resultado; `recetas` lista las opciones. Las ocho recetas actuales producen provisiones con el efecto ya existente, sin bonificaciones de combate.

Cada registro `fishing.<sala>` tiene `id` igual al id de sala y una lista `fish` de especies (`item` y `rarity`). La pesca v1 está limitada a las seis salas homologadas en `docs/VT2_PESCA.md`, usa el inventario y precio de venta existentes, tiene un intento personal cada 120 segundos, 3 de fatiga y agota el cardumen durante 900 segundos tras una captura. No pesca durante combate ni con fatiga desde 70; no genera daño ni encuentros.

### Forja del Primer Aliento

`forge_recipes` define equipo nuevo de `weapon`, `armor`, `accessory` y objetos de misión, con `output`, `materials` y `seals`. El servidor solo permite `forjar <pieza>` en `cumbres_forja_primer_aliento` con su NPC presente; valida recursos, los consume en la misma transacción y entrega una instancia al personaje que ejecutó la acción. Las piezas con `class_id` solo se pueden equipar con esa clase. Un objeto con `chronicle` se puede examinar desde el inventario; las piezas de la galería también se pueden leer allí. La campana es un prototipo sin efecto de inmersión.

Balance de salida: Juramentado 10→16, Arcano 7→14, Sombra 8→15 y Artífice 9→16 de daño base frente a sus armas de inicio. Las armas del Bastión ya alcanzan 11–14; por eso la mejora queda cerca de las recompensas actuales. Las armaduras dan 10–12 % por torso, bajo el máximo existente de 35 % por pieza y el tope global de 50 %. Los amuletos aportan entre 1 y 2 puntos de precisión/esquiva o 8–12 de vida. Se conserva el escalado de Cumbres: vida +3 % y daño +2 % por nivel sobre el perfil base; precisión +1 cada dos niveles, hasta 85.

### Plantillas de recados diarios

`quest_templates` define encargos que se mezclan con los tres recados diarios existentes: `deliver`, `observe_creature`, `escort_numen` y `bring_material`. Cada plantilla declara región, sala y NPC que la ofrece, sala de destino y sus referencias específicas (`target_npc`, `creature` o `item`), además de título, instrucción y recompensas base. El validador exige IDs existentes, presencia de los NPC/criaturas en sus salas y materiales de tipo `material`. La entrega de material consume una unidad. Las recompensas base de experiencia y sellos se multiplican por el nivel del personaje al completar el encargo; las reglas y racha de los recados diarios existentes se conservan.

La composición combina espacio, transición, hora, clima, actividad, amenaza y memoria con prioridad y ritmo; no concatena todas las capas en cada lectura ni sustituye escenas concretas por frases genéricas.

Piloto MUD clásico: `brief` es un resumen editorial opcional de la geografía permanente. Sólo se usa en navegación tras la primera visita; `mirar` devuelve siempre la descripción completa mediante un evento `LOOK`. Un estado que cambia `description` sin su propio `brief` descarta el resumen anterior. Lo mismo ocurre al cambiar la descripción por ausencia de una criatura. Las capas dinámicas, amenazas, acciones y salidas conservan sus contratos. El encabezado muestra el lugar; `LOCATION` permanece en el historial, sin repetirse en la terminal. No extender los seis resúmenes del piloto masivamente sin una revisión regional.

Extensiones integradas: `dawn`/`dusk` son actividades originales de amanecer/atardecer. `requires_time`, `requires_weather`, `forbids_weather`, `requires_npc`, especie/clase son guardas del servidor para observación, temas y acciones. `states:[{requires_flags,overrides:{description,day,dawn,dusk,night,rain,clear,weather,return,examine}}]` reemplaza hechos físicos obsoletos; `examine` mezcla objetivos. Los NPC admiten estados descriptivos equivalentes y `schedule`. Las acciones mundiales registran también `participated:<flag>` en quien actuó; una consecuencia pública no se atribuye automáticamente a otro personaje. `focus` y `max_layers` organizan prioridades de lectura (el límite incluye la descripción), con capas secundarias accesibles mediante observar.

Los encargos exigen visitas y `required_actions` nuevas por cada instancia. La fauna compartida tiene una sola salud y ronda, participación real, respuesta enemiga al objetivo principal y un material físico único; la huida usa una salida existente. Presencia local expira a los30 segundos; chat reciente a los10 minutos. La terminal permanece textual; las representaciones visuales opcionales usan el mismo estado autorizado del servidor.

La forja de Daro usa `forge_service` para presencia autorizada. Las armas del catálogo se compran como instancias con `catalog_id`; `price` y `sell_price` son del servidor. Venta de arma exige confirmación y otra pieza utilizable, y rechaza equipo activo. `condition:damaged_event` permite reparación excepcional8, sin activar Forja ni equipar. Fusión de objetos: acción `fusionar <objeto>` es exclusiva de la forja con el herrero presente (`forge_service`); exige dos instancias del mismo `catalog_id` de arma, armadura o bloqueo, cobrando sellos según el nivel destino y precio del objeto (+1: 25%, +2: 50%, +3: 100%) y materiales en varias unidades (+1: 5 espina_espinajo, +2: 5 placa_cascapedernal, +3: 3 escama_dragon; el herrero indica qué falta y dónde conseguirlo). Consume una instancia, sellos y materiales exactos, y mejora la otra con campo `fusion` +1 (máx +3), sufijo ' +1/+2/+3' en su nombre, bonificación mecánica real (+2 daño por nivel en armas, +0.02 reducción en armadura/bloqueo) y mayor valor de venta (`sell_price` sube +50% por nivel de fusión, visible en la ficha). Conserva el equipo activo si una de las dos piezas estaba equipada y exige confirmación previa mostrando coste de sellos y materiales. Arquitectura completa: docs/ARCHITECTURE.md.

El snapshot de mapa conserva `nodes`/`edges` y añade `routes:[{from,to,direction,points}]` sólo para parejas recorridas, con direcciones derivadas de las salidas reales. No supone que volver siempre use el punto cardinal opuesto. `frontiers:[{from,direction}]` contiene salidas del lugar actual sin recorrido registrado y nunca el destino oculto. El hogar conserva su propia identidad aunque el personaje esté fuera. La brújula HTML es local y el plan sólo usa conexiones aprendidas; sólo recibe coordenadas de salas conocidas y trazados de conexiones aprendidas; no recibe el atlas global ni distancias inventadas.

`content/spatial.json` fija posiciones esquemáticas únicas para todas las salas y reserva un hogar por región. Sus caminos usan unidades de cuarto de casilla; las salidas de las salas siguen siendo la autoridad de navegación. Descubrir nuevos lugares no recalcula calles existentes. Los cruces gráficos sin conexión se dibujan con una interrupción, sin inventar puentes o túneles. El servidor traduce únicamente el hogar del personaje y entrega geometría sólo de rutas recorridas. Contenido técnico sin atlas conserva el renderizado de compatibilidad.

## Extensión autorizada: exploración y láminas

`regions.<id>.search` contiene `finds` (item y texto), `traces` y `empty`. `rooms.<id>.wildlife_pool` contiene señales locales; sólo se sortea al llegar/buscar. Nuevos campos se inicializan de forma compatible con partidas existentes. `creatures.<id>.illustration` es opcional y sólo se entrega en entradas del bestiario ya descubierto. El arte está autorizado en bestiario; el lector permanece textual. `map.nodes[].unexplored_directions` sólo contiene direcciones de salidas sin recorrer desde lugares visitados, sin IDs ni nombres de destinos.

## Extensiones de campaña nocturna

`exit_requirements.<direction>` utiliza `requires_flags` y `text`; las acciones de presentación están en el mismo acceso y el motor conserva excepciones de origen/recuperación. Acciones y temas admiten `requires_items`, `consume_items`, `give_items` como diccionarios itemID:cantidad. Sus premios persistentes deben tener `forbids_flags`/`set_flags`. `combatant_kind:human` distingue salteadores de fauna: sin bestiario ni materiales animales. `honing_material` señala un material del catálogo para el afinado común; no representa poderes de Forja.

`rooms.<id>.buy_items` es una lista opcional de materiales aceptados por el comprador presente. Si se omite, se conserva la aceptación anterior; si se declara, el motor sólo ofrece ventas cuyo `catalog_id` esté incluido. Los préstamos para encargos usan `kind:quest` sin `sell_price`, distinto del material común de la misma procedencia. Los mercados regionales pueden tener catálogos diferentes sin crear precios nuevos.

Los lugares de cuidados nuevos usan `safe:true`, `recovery_service:true` y `recovery_npc:<npcID>`. El cuidador tiene `home_room` en ese lugar y presencia real; la identificación opcional permite conservar el servicio booleano de Valdren. La recuperación mantiene coste y efectos del contrato anterior, sin añadir poder a la especie ni a la clase.


## Representación visual y continuidad de visitas

`client/world3d.js` materializa únicamente nodos y rutas aprendidos del snapshot. Las posiciones del mapa son esquemáticas; los pasos y las salidas siguen procediendo del servidor. Three.js se carga cuando se abre una vista 3D, con licencia MIT local. El mapa HTML y las ilustraciones permanecen disponibles cuando WebGL no está disponible o pierde su contexto. Por decisión posterior de Javier, el bestiario usa texto e ilustraciones 2D; los modelos de figura 3D se muestran sólo para especies. El mapa 3D sigue siendo una vista de orientación del mundo descubierto.

Las condiciones admiten `requires_visits:{min,max}`, relativo al contador existente de la ubicación actual. Consultarlas no incrementa visitas. Los estados de habitación pueden sobreescribir `focus` además de las descripciones y horas. La prioridad editorial nunca desplaza un peligro presente ni una memoria relevante; los regresos alternan espacio con clima y actividad sin ampliar el presupuesto normal de tres capas. Los estados de tareas cotidianas se escriben antes de los estados de misión, que conservan su precedencia y sus flags personales o compartidos.

Las amenazas regionales usan `prepared_action` con nombre, aviso `tell`, precisión, frontalidad e interrupción explícitos. Sus diferencias cambian qué capacidades sirven en la primera respuesta; los perfiles conservan sus cifras. La ayuda del botón describe el efecto real, incluida una preparación que no se puede interrumpir.

Personaje: `gender` puede ser `masculino` o `femenino`; partidas anteriores y clientes anteriores sin selección conservan `null`. La interfaz pide elegir durante creación y permite guardar la elección con `/api/character/profile`, sólo para el personaje seleccionado perteneciente a la cuenta. No altera especie, clase, atributos o inventario; modelos de especie no infieren ni determinan el género.

Las memorias persistentes compiten por atención en revisitas: se destacan al inicio y periódicamente usando el contador existente. El estado causal nunca se pierde ni se escribe durante una lectura del narrador. Amenazas siempre conservan prioridad.

Conversaciones: `dialogue_memories` se inicializa al hablar y evita repetir el mismo recuerdo en cada tema de una misma visita. Un tópico contextual ya expresa su hecho; en los otros temas el recuerdo se muestra una vez por NPC/visita/contexto. Cambiar el flag del recuerdo permite reconocer el nuevo hecho sin salir del lugar. Nunca se marca memoria al consultar GET.

Descansar conserva exactamente sus límites existentes. La acción anticipa efectos mediante una copia numérica del estado; cuando ni vida ni fatiga cambiarían, queda deshabilitada y la API rechaza el intento sin afectar recursos. Se explica provisión/cuidados al agotarse el margen.

Las salas pueden declarar `absent_creatures: {creature_id: overrides}` para describir las consecuencias locales cuando `world.deaths[room:creature]` sigue activo o la criatura está refugiada. Sólo se aplican campos narrativos description/dawn/day/dusk/night/examine; los detalles examine se combinan con los existentes. Cuando vuelve una criatura presente, se restablece el texto normal. Las acciones de contacto y evaluación requieren presencia viva; una huella persistente no autoriza evaluar, examinar la criatura ni combatirla.

## Variantes de ilustración por estado

Los estados de sala pueden resolver `overrides.art_variant` con las mismas guardas
personales o compartidas que su descripción. El snapshot de la sala actual expone
únicamente la variante resuelta; no entrega flags ni destinos desconocidos.
`placeArt` selecciona una pareja de archivos finales registrada por ID de sala y
variante. Una variante desconocida conserva la vista base. Las vistas del mapa
sin estado actual conservan su representación base. Hora y clima siguen siendo
representativos y se explican en la lectura. El manifiesto
`client/art/place-variants.json` registra rutas, SHA-256, tamaño y dimensiones;
los originales de producción permanecen fuera del repositorio.

Las miniaturas del bestiario son vistas ligeras de ilustraciones ya integradas.
El cliente selecciona únicamente archivos del mapping cerrado
`client/art/bestiary-thumbnails.json`; el snapshot sigue entregando las mismas
criaturas descubiertas y sus ilustraciones completas. Ampliar usa el original.
Ilustraciones anteriores sin mapping mantienen su archivo completo.

Las acciones admiten `requires_examined:[objetivo]`: exige haber examinado esos objetivos en la sala actual. El motor conserva la observación personal en `state.examined` por ID de sala; mirar y observar no la conceden, ni se escribe durante consultas GET. Los alias por palabras clave sólo resuelven acciones locales y conservan todas sus guardas; las coincidencias ambiguas ofrecen sugerencias sin ejecutar acciones.

El bestiario expone `behavior:[texto]` por criatura descubierta. Examinar una
criatura viva aprende un solo texto todavía no registrado, en orden `warning`,
`presagio`, `habitat`, usando la prosa local resuelta
cuando existe. Conserva literalmente el contenido y descarta duplicados y la
misma descripción de la ficha. Observar aprende un dato de la primera criatura
viva examinable de la sala; mirar y las lecturas GET no enseñan datos. La entrada
persistente guarda los textos aprendidos, incluidos los de otras localidades;
partidas anteriores exponen una lista vacía hasta aprender. Si no queda ningún
dato local nuevo, el evento lo indica. Las personas no entran en el bestiario.

## Contrato de combate por clases y acciones disponibles (Fase 1 Motor)

El motor expone en `engine.actions()` (consumido por `/api/state` en el array `actions`) las acciones disponibles de combate para que el cliente pueda renderizar un botón por acción (Fase 2).

### Formato de cada acción de combate en `actions`
Cada elemento de acción expuesto en combate incluye:
- `id`: identificador de la acción.
  - Juramentado: `guardia_comprometida`, `paso_ruptura`.
  - Arcano: `impulso_arcano`, `velo_contencion`, `destello_frio`.
  - Sombra: `borrar_foco`, `golpe_apertura`, `distraccion`.
  - Artífice: `tiro_interrupcion`, `traba_campo`, `balsamo_campo`.
- `label`: etiqueta para el botón de la interfaz (ej. "Guardia Comprometida", "Velo de Contención").
- `description`: descripción breve y funcional del efecto mecánico.
- `disabled`: booleano (`true` si está en recarga o no cumple requisitos de arma/contexto; `false` si está disponible).
- `reason`: texto explicativo de recarga (`"Recarga: N rondas"`), impedimento o descripción funcional.

### Compatibilidad con `capacidad`
Las peticiones o estados anteriores que envíen `id: 'capacidad'` son mapeados de forma transparente a la acción insignia equivalente de la clase (`guardia_comprometida`, `impulso_arcano`, `borrar_foco`, `tiro_interrupcion`).

### Ajuste de canon del Arcano
El Arcano **no activa mecanismos antiguos** ni manipula compuertas mecánicas; su interacción en exploración (`requires_classes: ["arcano"]`) se limita a revelar resonancias, marcas, inscripciones o pistas ocultas sin explicar quién las hizo.

## Progresión de atributos y asignación de PA (Fase Motor y API)

Al subir de nivel, el personaje recibe 2 Puntos de Atributo (`pa`). Los puntos acumulados se reflejan en `state.character.pa`.

### Asignación vía API
El cliente asigna puntos enviando una acción estándar a `POST /api/action`:
- `id`: `"atributo"`
- `target`: nombre del atributo a mejorar (`"fuerza"`, `"resistencia"`, `"agilidad"`, `"percepcion"`, `"intelecto"`, `"voluntad"`, `"destreza"`, `"presencia"`).
- `confirmed`: `true` (requerido para confirmar el gasto irreversible de PA).
- `request_id`: identificador único de la petición (8–120 caracteres).

Escala de coste en PA según el valor actual del atributo:
- Valor < 20: 1 PA por punto.
- Valor 20–34: 2 PA por punto.
- Valor 35–44: 3 PA por punto.
- Valor 45–59: 4 PA por punto.
- Valor >= 60: 5 PA por punto.

### Efectos de atributos expuestos en `/api/state`
`snapshot.character.attribute_effects` (y a nivel raíz `snapshot.attribute_effects`) expone un diccionario `{atributo: frase}` con la descripción funcional de cada atributo en una frase para la pantalla de personaje.

### Guarda de contenido `requires_attribute`
Las acciones de sala, temas de conversación de NPCs, exámenes y requisitos de acceso admiten la guarda `requires_attribute: {<atributo>: <mínimo>}` (o su variante plural `requires_attributes`). El motor la evalúa en `allowed()`. Opcionalmente, las acciones narrativas pueden definir `soft_check: {attribute, dc, fail_text, fail_fatigue, success_text}` como una tirada suave que aporta matices narrativos y leve coste de fatiga sin bloquear jamás el progreso principal.

## Experiencia por descubrimiento (decisión de Javier, 2026-10-14)

El motor concede una sola vez por personaje: sala nueva 1 XP (excepto hogar),
secreto del catálogo 10, texto nuevo del diario 3, cierre 25, encargo 15 y dato
nuevo de conducta 3. La tabla `EXPLORATION_XP` vive en `server/mechanics.py`.
Los encargos dan XP al pasar a `ready`; esa XP de exploración se concede una sola vez. La primera entrega de cada ID añade 2 XP por nivel y deja recibo en el registro de pagos. El cierre se reconoce por el flag del último paso de `stories`,
por flags `hilo`/`arco` terminados en `completado`, `concluido`, `cerrado` o
`resuelto`, o por entradas de diario que comienzan con «Cierre»/«Conclusión».
Las fuentes distintas pueden sumar premios; varias historias con el mismo flag
final cuentan como un único cierre. Un diario de cierre y un flag final nuevos
en la misma transición reciben un solo premio de cierre. Un flag mundial sólo cuenta con participación
personal. La XP de combate y la curva de niveles se conservan.

`state.exploration_xp` guarda los identificadores premiados en el JSON persistente.
Se inicializa con los logros anteriores a la primera acción, sin XP retroactiva;
la carga y las lecturas sin transiciones no conceden premios ni migran el estado.
Cada premio muestra `+N experiencia: <motivo>` y usa la subida de nivel existente.
La calibración aislada de todas las salas, diarios y secretos de origen más un cierre
alcanza entre los niveles 3 y 4 para las cinco especies, sin combate.
Es una prueba de balance del motor con transiciones sintéticas, no un recorrido
humano ni una validación de producción; otras pistas y encargos suman XP.

## Revisión del Bastión — 2026-10-14

Acceso desde nivel 3, incluido el disco de Brumak. La cornisa admite asegurar
la cuerda sin requisito de clase y la primera consola admite equilibrar su
contrapeso con Intelecto 10. El Arcano revela las marcas del caudal; la cadena
se acciona a mano, sin activar mecanismos mediante magia.
La salud del dragón se conserva en `world.creature_states` tras retiradas y
recargas; al vencer queda en cero y `dragon_vencido` impide otro encuentro.
Cada participante cobra una vez su arma de clase, joyas y escama o colmillo.
Las pruebas recorren todas las salas y cinco combates con arcanos de nivel 3
(humano, felaryn y pareja), usando tiradas favorables deterministas: demuestran
accesibilidad y resolución, sin estimar probabilidad de victoria ni certificar producción.

## Variantes de Númen y compañero del DM — 2026-10-16

Un vínculo puede guardar `variant`; su arte usa
`client/art/numenes/numen-<modelo>-<variant>-v1.webp` con caída al arte normal
si falla la carga. Sin variante conserva el archivo del modelo.
El login de Vaisork asegura Senku (modelo b, variante senku), confianza 3,
alimentado, descansado y activo. Reutiliza su vínculo b y conserva los demás;
si el roster ya está completo, este compañero del DM puede exceder el límite.
La ficha y tarjeta del DM muestran los vínculos aprobados en lectura: nombre,
especie, activo y ánimo calculado con el reloj del servidor. El resumen de otros
personajes se sirve únicamente en `/api/master/state`, con sesión master.

## Región o parte nueva: entrega completa (decisión de Javier, 2026-11-16)

Una región, mazmorra o parte nueva del juego no se publica solo con texto y mecánicas. En el mismo lote se entregan:

- **Paisajes:** fondo de cada sala nueva (`client-rpg/backgrounds/`) y escena si el estilo lo usa.
- **Bestiario:** `illustration` + miniatura de cada criatura nueva.
- **Rivales:** retrato de cada enemigo humano (`combatant_kind: "human"`), visible en combate y en la pestaña Rivales.
- **Habitantes:** `portrait` + miniatura de cada habitante nuevo, visible al hablar y en la pestaña Habitantes.
- **Mapa:** la región aparece en el mapa descubierto y en el mapa ilustrado del mundo. La pintura del sur ocupa `y=0..41` en `client/art/map/mundo-anime-v1.webp`; Cumbres Veladas ocupa `y=-24..-1` en `client/art/map/mundo-cumbres-v1.webp`. Ambos clientes alinean las pinturas a la cuadrícula y aplican la misma niebla. Las miniaturas terminan en `-thumb.webp`.
- **Hallazgos:** texto (`text`) en cada hallazgo de búsqueda.

Las pruebas de contenido fallan si falta cualquiera de estos. Motivo: Cumbres Veladas salió sin 10 criaturas, sin rivales ni habitantes ilustrados y con «Buscar» roto; Marcos lo notó jugando.

## Encargos y partidas anteriores · 23/12/2026

El servidor conserva en cada instancia una evidencia por acción exigida, con sala y tema cuando corresponden. Al cargar por primera vez compacta las listas antiguas y reevalúa las instancias abiertas. En el vado antiguo cuentan las dos visitas de la instancia. Al repetirlo se exigen ambos exámenes. La decisión de Seli y el acuerdo con Nima permiten entregar sin volver a examinar la tela. El registro personal de exámenes queda intacto. Ambos clientes reciben los mismos pasos y el punto de entrega. El pago sigue exigiendo la acción de entregar y la presencia correspondiente.

El mapa añade `new_paths` para salidas de lugares visitados hacia lugares desconocidos. Cada entrada contiene únicamente `from` y `direction`. La estrella desaparece cuando el destino ya se conoce. Las noticias del mundo se anotan una vez en el diario al reconocer un punto de partida visitado o al regresar tras cuatro horas si aún queda ese camino por descubrir.

## Zona de recuperación (`recovery_zone`) · 23/12/2026

`rooms.<id>.recovery_zone` nombra la zona donde despierta quien cae en esa sala (p. ej. `ilmar_arch`). Al caer, `Engine.nearest_settlement` (`server/engine.py`) busca el refugio más cercano de la misma zona —una sala `kind: settlement` con `safe: true`, o el pueblo de una región— y solo camina por salidas cuyo regreso no tenga `exit_requirements`, para no dejar al viajero detrás de un paso cerrado.

- **Derivación por prefijo.** Si la sala no declara `recovery_zone`, la zona son las dos primeras palabras de su id (`ilmar_arr_poza` → `ilmar_arr`); un id de dos palabras o menos no tiene zona. La regla vive en `Content.recovery_zone` (`server/content.py`). Declarar el campo sigue siendo lo recomendado en toda sala de zona nueva.
- **Zona sin refugio.** Si la zona no tiene refugio alcanzable, se usa el pueblo más cercano por caminos reales fuera de las zonas declaradas (el comportamiento anterior a las zonas) y, si tampoco lo hay, el `settlement` de la región de la sala, a 0 tramos. `nearest_settlement` nunca lanza error para una sala del contenido, así que `death()` siempre termina en un lugar seguro.
- **Validación.** `Content.validate_recovery_zones` rechaza al cargar («Recovery zone without a safe settlement») toda zona declarada que no tenga al menos una sala `settlement` + `safe` cuya zona, declarada o derivada, sea esa misma.

Pruebas: `tests/test_ilmar_zone.py` (sala sin `recovery_zone`, zona sin refugio, caída sin excepción y rechazo de zona sin refugio).

## Inmersión y Arrecife de los Pilares (Zona 3 de Ilmar) · 23/12/2026

- `rooms.<id>.combat_context.immersion: true` hace el combate bajo el agua: el combate lleva `air` (6 toques, `mechanics.AIR_MAX`) y `ritmo` (tope 3, +4 de precisión por punto). Cada ronda gasta un toque; con 0 la ronda siguiente es una subida obligada (aire lleno, ritmo 0, nadie golpea, nunca quita vida). Acciones extra: `respirar` (subir antes; no con la campana llena ni dos veces seguidas), `agarrarse` y `dejarse_llevar`. `combat_context.current_every: N` anuncia un empuje de corriente cada N rondas (0 = sin corriente). El cliente recibe `combat.bell`, `air`, `air_max` y `ritmo`.
- Una criatura común se va sin premio ni castigo a la tercera subida por jugador (`mechanics.BORED_SURFACES`); los jefes de `LEGEND_BOSSES` esperan y conservan su preparación. En grupo la criatura solo golpea a quien está abajo.
- `PROFILES[...]['efecto']` (`rueda`, `vuelo`, `anclado`, `tinta`, `destello`, `bostezo`) da la maña de inmersión de cada criatura; ninguna quita vida de más.
- `exit_requirements.<dir>.strict: true` impide que la puerta se abra solo por conocer ya el destino (atajos de especie y puertas de historia entre salas alcanzables por otro lado).
- `rooms.<id>.recovery_text` reemplaza el texto de despertar del refugio de una zona; `recovery_air_prefix` (opcional) se antepone solo si la caída fue en inmersión.
- `regions.<id>.search_zones.<zona>` reemplaza la tabla `search` de la región dentro de esa zona de recuperación.
- `fishing.<sala>.fish[].requires_time` filtra el pez por franja horaria igual que `requires_tide` por marea.
- Mapa: la pintura `mundo-anime-v1.webp` cubre 42×45 celdas (2880×3086 px); `client/app.js` y `client-rpg/rpg.js` aplican la misma escala, alineación y niebla. Las escenas RPG nuevas declaran `background` y cada fondo tiene sidecar con hash, bytes, dimensiones y prompt.
- Señal «Acompañar»: una segunda señal del mismo jefe con `companion: true` y `requires_encounter: true` solo sale a quien ya lo venció mientras otra persona pelea con él en la sala; entra al combate compartido y al ganar no recibe botín, experiencia, leyenda ni hazaña.
- Las preparaciones de un jefe avanzan por `combat.prep_i` (última preparación resuelta), no por el número de ronda.
- `creatures.<id>.victory_name` (nombre con artículo para «Vences a …») y `final_blow` (texto del último golpe, con `{d}`) son opcionales.
- Con el aire en 0 todas las acciones salvo `respirar` salen deshabilitadas con «Primero sube a respirar.».

Pruebas: `tests/test_ilmar_arrecife.py`.

## Eco y Ciudad Ahogada de Ul (Zona 4 de Ilmar) · 23/12/2026

- `rooms.<id>.combat_context.dark: true` hace el combate a oscuras: el combate lleva `dark` y la criatura empieza sin ubicar. Sin ubicarla se pelea normal; solo no se ven sus avisos. Ninguna regla del Eco quita vida ni sube daño.
- `escuchar` (gratis, no ataca) ubica a la criatura `mechanics.UBICADO_ROUNDS` rondas (una más con `PROFILES[...]['oido_facil']` o tras un Chorro de reversa) y da +`ECO_AIM` de precisión; la criatura pierde `ECO_QUIET` de precisión solo la ronda en que pasa de no ubicada a ubicada, nunca dos rondas seguidas. Con la flag `ilmar_ul_oido_afinado` enseña además lo que prepara.
- `alumbrar` gasta una `luz_medusa`: hay luz hasta el final del combate, para todo el grupo. Con luz, o sin luces en la bolsa, sale deshabilitada con motivo y no gasta. `creatures.<id>.light` da la reacción: `timida` (se va a la ronda siguiente, sin premio ni castigo), `curiosa` (se acerca), `encandilada` (pierde precisión esa ronda).
- `tocar_campana` (pide `ilmar_campana_afinada`, 3 de aguante): la criatura pierde `ECO_BELL` de precisión, el golpe frontal de la fauna común falla y tú pierdes el oído salvo que haya luz. No se toca dos rondas seguidas. Contra un jefe solo resta precisión.
- Mientras la criatura no esté ubicada, el servidor sustituye el aviso por `creatures.<id>.sound` y manda `combat.prepared_action: null`: lo oculto al jugador no viaja en la respuesta. `creatures.<id>.imita` (lista de sonidos) hace que al escuchar suene a otra cosa.
- `PROFILES[...]['prep_every']: n` hace que la fauna prepare una ronda de cada `n`; los jefes preparan siempre. Un golpe que acierta interrumpe una preparación `interruptible` aunque sea a ciegas.
- Mañas de Ul (`tronido`, `chorro_reversa`, `arrullo`, `apagon`): quitan oído, luz destapada o una acción; nunca vida. Tras un Arrullo todas las acciones salen deshabilitadas con motivo durante una ronda.
- Los rivales humanos suenan solos (`combat.fijo`): siempre ubicados, sin bono, y no cuentan para la hazaña «Oído fino» (`ilmar_ul_gano_a_oscuras`: ganar habiendo escuchado y sin destapar luz).
- `combat.eco` es la línea de estado («Oscuridad: no sabes dónde está» / «La oyes: …» / «Hay luz»); MUD y RPG la muestran junto a la de la campana.
- `rooms.<id>.listen` (`text`, opcionales `set_flags` y `journal`) responde al comando `escuchar` fuera de combate (alias «oír»), que pide la flag `ilmar_ul_sabe_escuchar`.
- `fishing.<sala>.fish[].text` reemplaza el texto genérico de la captura.
- Mapa: las 40 salas de Ul ocupan `x=34..41, y=45..49`, debajo de la pintura actual (42×45). La cuadrícula de los clientes no se alarga hasta que llegue la pintura de esa franja.

Pruebas: `tests/test_ilmar_ul.py`.

## Tormenta y El Ojo de la Marea (Zona 5 de Ilmar) · 23/12/2026

- `rooms.<id>.combat_context.storm: true` con `gust_every: n` hace el combate en barca con tormenta: cae una ola del Rizo en la ronda `r` con `r % n == n-1` (`0` = solo las olas que traen las preparaciones con `ola: true`). `leave_round` hace que la fauna fija se vaya en esa ronda, sin derrota y sin botín.
- `combat.firme` (0..`mechanics.FIRME_MAX`) da +`FIRME_AIM` de precisión por punto. Una ola sin respuesta quita 1 de `firme` y nunca vida; con `firme` en 0 se pelea normal. En grupo la barca es una sola: una ola quita 1 a todos, y si alguien sostiene nadie pierde.
- `sostener` (gratis, no ataca) devuelve `firme` al máximo; en ronda de ola la criatura pierde `STORM_HOLD` y quien ataca en el mismo grupo gana `STORM_FOOT`. Solo sale si falta `firme` o hay ola a la vista, y no dos rondas seguidas. `montar_ola` (3 de aguante, apagada con fatiga ≥ `STORM_TIRED`) esquiva `STORM_RIDE` y acerca, solo si hay ola; sin ola no da nada.
- `combat.barca` es la línea de estado («Barca: ▲▲△» / «La barca baila», más «Viene una ola» si se ve venir); MUD y RPG la muestran junto a la del Eco. El redoble del pez tambor tapa la ola: no sale en eventos, ni en `combat.barca`, ni en las acciones.
- Con la flag `ilmar_ojo_ve_venir` el aviso llega `min(2, gust_every-1)` rondas antes.
- `PROFILES[...]['efecto']` de la fauna del Ojo: `volador`, `medusa`, `delfin` (se va a la segunda ola bien montada). Ningún efecto quita vida extra.
- `creatures.<id>.recuerdo_flag`: la criatura que se va por `leave_round` deja su `material` una sola vez por jugador y su entrada de bestiario como encontrada.
- `creatures.<id>.legend_verb` (`leyenda` [singular, plural], `recompensa`, `felicitacion`) cambia el verbo de la línea de leyenda, del premio y de la felicitación; `legend_rooms` agrega plazas donde se cuenta la leyenda. `combat_label` (prefijo, p. ej. «Despertar con calma al ») y `companion_label` (texto entero) cambian el botón de combate y el de «Acompañar»; `retreat_label`, el de retirarse. `PROFILES[...]['desgaste']` acepta 4 o 6 textos.
- `rooms.<id>.states[].overrides` acepta además `listen` y `adversary_prose`. Una acción de sala con `texts` (lista) rota su texto en cada uso.
- Refugio: en una zona con un `settlement` seguro con `recovery_service`, quien cae despierta ahí y no en otro pueblo de la zona.
- Mapa: las 40 salas del Ojo ocupan `x=27..34, y=50..54`, debajo de la pintura actual. La cuadrícula de los clientes se alarga a 42×55 cuando llegue la pintura de esa franja.

Pruebas: `tests/test_ilmar_ojo.py`.
