# Guerra de Clanes — Plan de juego (mundo de Vaisgard)

Versión 2.0 · 28/11/2026 · Este documento manda sobre el GDD v0.1 donde se contradicen. Está escrito para que Javier lo lea como papá y para que una programadora lo convierta en tareas sin preguntar. Todo el contenido es original: se estudian **patrones de diseño** de juegos comerciales, nunca sus nombres, personajes, unidades ni arte.

**Decisión de Javier (28/11):** el juego ocurre en **Vaisgard**, el mundo de Vintage Telnet 2, Vaisgard RPG y las Crónicas. Fuente de canon: `vintage-telnet-2/docs/CANON_VIGENTE.md` (manda), `CANON_EXPANSION.md`, `GUIA_NARRATIVA.md`, `ESTADO_REGIONES.md`, `CUMBRES_BESTIARIO.md`, `DRAGONES_ARTE.md` y `content/world.json`. Todo lo que este plan **añade** al canon está marcado como **[propuesta, no canon]** para que Claudi lo valide antes de programar o escribir texto de juego.

**Vara de calidad (Javier):** «no es copiar juegos, pero sí hacerlos como ellos». La referencia de acabado y profundidad es la de juegos comerciales de estrategia; se mide en §8 y en los criterios de aceptación de §9.

---

## 0. Qué se conserva de Nimbora y qué se renombra

| Antes (GDD v0.1) | Ahora | Qué se conserva |
|---|---|---|
| Archipiélago de Nimbora | **Vaisgard**: Cuenca de Veyra y sus seis regiones | Nada del mundo anterior; se borra como ficción |
| Guardianes del Dosel | **Clan de Valdren** (Llanos de Edran, humanos: campos, acequias, reservas, carros) | Mecánica: expansión rápida, sostén cercano a casa, control de terreno |
| Compañía de la Forja Errante | **Clan de Brumak** (Pedrales de Korven, dravak: piedra, medidas, piezas, trabajo en superficie) | Mecánica: precisión, defensa, asedio, producción lenta |
| Vecindad de la Marea Clara | **Clan de Narevia** (Aguas de Lethra, marevyn: riberas, plataformas, barcas) | Mecánica: movilidad, agua, control, fragilidad |
| Nara, aprendiz de mapas | **Ovi**, aprendiz de la archivera Nera en la Plaza de Rutas de Vaisgard **[propuesta]** | Rol: protagonista niña, héroe de campaña que ve y guía |
| Brote / Prisma | **Carga** (grano, madera, fibra) / **Cuarzo** (vetas expuestas) **[propuesta]** | Toda la economía: cifras, agotamiento, rebrote, techo |
| Faro de Concordia | **Contrapeso de Viento** **[propuesta]** | Condición de victoria alternativa construida y sostenida 90 s |
| Capitana Bruma, Brumosos | **Corva la Negociante** y los salteadores de la Cuenca (adversarios humanos, canon) + remolinos térmicos (canon de Cumbres) | Rol: antagonista con razón propia, giro, final sin aniquilar a nadie |
| Semillero, Zarzapaso… | Rosters nuevos (§4.4) con nombres de oficio de cada pueblo | Roles, contras, cifras de `balance.csv` (se renombran filas) |
| Títulos de misiones | Nuevos (§7); los ids de `campaign.mjs` cambian | Estructura 12 misiones / 3 actos |

**Importante sobre el canon:** `world.json` registra que los adversarios son humanos «sin guerra de especies» y `CANON_EXPANSION.md` dice que la ampliación «no define guerras pretéritas». Por eso en este plan **«Guerra de Clanes» es el nombre que los niños de Vaisgard dan a las Pruebas de Rutas** [propuesta]: una competencia anual de estrategia entre los clanes de ruta en campos de prueba, con equipo blando y con la regla de que lo vencido «vuelve a casa» (nuestras estrellas). La **campaña** es el año en que las Pruebas se interrumpen por el Viento de Ceniza y los clanes tienen que cooperar contra salteadores, bestias y remolinos. La **escaramuza** son las Pruebas. Nadie muere, ninguna especie pelea contra otra, y los clanes son compañías de ruta **mixtas** (cada una con cultura dominante de su pueblo, pero con miembros de todos, como en el canon: Daren humano vive en Khariel; Tov dravak y Seli marevyn trabajan en Veyra).

---

## 1. Análisis de referencia

Doce juegos de estrategia estudiados por **patrones**, no por contenido. Donde un dato no está verificado se dice «en general». Lo que tomamos se vuelve a citar en §3 (historia), §4.4 (tropas), §5 (controles) y §6 (reto).

| Juego | Historia / campaña | Facciones y tropas | Cómo crea reto | Controles (táctil si existe) | Lección que tomamos |
|---|---|---|---|---|---|
| **StarCraft II** | Campaña con base-centro entre misiones donde se compran mejoras y se eligen misiones; objetivos opcionales con logro; cada misión introduce una unidad o mecánica nueva | 3 facciones totalmente asimétricas (economía, producción y unidades distintas); contras duras (unidad A anula B) | Oleadas temporizadas, multitarea base/frente, cuatro dificultades que cambian la IA, no los recursos | Ratón + atajos; grupos de control; sin táctil | **Una mecánica nueva por misión**, centro entre misiones, dificultad por inteligencia y no por trampa, objetivos opcionales que no bloquean |
| **Warcraft III** | Campaña por actos, un acto por facción, historia continua; héroes con nombre que llevan la trama | 4 facciones; **héroes que suben de nivel** y tienen 3–4 habilidades; criaturas neutrales en el mapa; **mantenimiento**: a más ejército, menos ingreso | Héroe caído = tiempo de regreso; mantenimiento castiga apilar ejército; criaturas custodian recursos | Ratón + atajos; sin táctil | Héroes como ancla emocional y táctica; **un acto por clan**; bestias neutrales que custodian el Cuarzo; freno al «tortuguismo» |
| **Age of Empires II / IV** | Campañas históricas con narración entre misiones; en general, misiones de escolta, defensa y construcción | Roster **compartido** con bonificaciones por civilización (II) y edificios únicos (IV); triángulo claro: lanceros > caballería > arqueros > infantería; tiradores > arqueros | Avanzar de era cuesta y abre unidades; aldeanos son blanco permanente de incursión | Ratón + atajos; sin táctil | **Roster con roles iguales en los tres clanes** (lo aprendido sirve para el siguiente) + 2–3 unidades únicas por clan; eras = nuestros 3 niveles |
| **Command & Conquer (clásico)** | Historia por videos entre misiones, dos bandos | Dos facciones asimétricas; cosechadoras visibles que llevan el recurso a la refinería | Proteger cosechadoras; ataques a la economía | **Barra lateral única** de construcción y producción | Economía visible (el trabajador camina con la carga, como ya hacemos); **un solo panel de producción** fácil de pasar al pulgar |
| **Northgard** | Capítulos cortos; en general una campaña ligera con clanes que se van sumando | Clanes con bonificaciones propias; el mapa se **coloniza por zonas**; recursos: comida, madera, dinero, saber; **invierno** como presión cíclica; varias condiciones de victoria | Cada invierno aprieta; expandir cuesta; alternativas de victoria evitan la aniquilación | Ratón; existe versión móvil (en general, con menús grandes) | **Victoria alternativa** (Contrapeso de Viento), **ciclo de presión** (los remolinos cada 7 días), expansión por zonas de recursos |
| **Kingdom Rush** | Mapa de campaña lineal con viñetas cortas | Torres por rama con 2 mejoras finales excluyentes; héroes; **enciclopedia de enemigos con debilidades** | **3 estrellas por nivel**, modos Veterano/Hierro con restricciones (sin cierta torre, pocas vidas) | **Táctil ejemplar**: toque sobre torre abre tarjeta radial; botones de 56–64 px; héroe por toque + destino | Tarjeta contextual de toque, retos de estrella con **restricciones**, ficha de enemigo al mantener pulsado |
| **Iron Marines** | Misiones con viñetas; puntos de tecnología que se gastan entre misiones | Escuadras que **cambian de tipo en la base**, héroes con habilidades, pocas unidades a la vez | Objetivos con tiempo, oleadas anunciadas, 3 dificultades, estrellas | **RTS táctil**: toque en escuadra, toque en destino, habilidades en botones grandes, cámara con dos dedos; pocas entidades para que el pulgar alcance | **El modelo táctil de RTS que funciona en celular**: pocas selecciones a la vez, orden en un toque, habilidades como botones, dos dedos para cámara |
| **Clash of Clans** | Campaña individual contra aldeas de duendes como práctica; la historia es mínima | Tropas con roles claros (tanque, rompemuros, distancia, curandera, voladora) y contras de defensa (antiaéreo) | **1 estrella basta**; 3 estrellas premian; reintentos libres | Toque para desplegar, pellizco para zoom; menús grandes y brillantes | **La vara de acabado**: modelos chunky, color saturado, UI con bisel y brillo (ver §8); patrón 1★ avanza / 3★ domina |
| **Clash Royale** | Sin campaña | 8 cartas, mano de 4, elixir; cada carta tiene contra barata y clara | Partidas de 3 minutos; leer y responder | Arrastrar carta al campo | Contras **baratas y legibles**; que la respuesta correcta cueste menos que la amenaza |
| **Pikmin** | Historia corta con **límite de días** | Tipos por color con inmunidades (fuego, agua, electricidad); se lanzan y se agrupan | El reloj del día; perder pikmin se siente | Mando; en general no táctil | **Cuenta atrás visible** (el Viento de Ceniza), tipos por color/forma, el peso de perder a alguien |
| **Bad North** | Islas sucesivas, roguelite ligero | Pocas escuadras (3–4) con clases; posiciones en la isla | Oleadas por barco desde direcciones anunciadas; perder una escuadra es definitivo | **Táctil nativo**: tocar escuadra, tocar zona; **pausa táctica** para ordenar | Pausa táctica en campaña, oleadas por dirección anunciada, mapas pequeños y legibles |
| **Into the Breach / Advance Wars / Wesnoth** | Misiones con jefes y grados; en Wesnoth, **veteranos que pasan de misión a misión** | Reglas deterministas; **tabla de daño visible** (Advance Wars); poderes de comandante; hora del día cambia fuerza (Wesnoth) | Amenazas **telegrafiadas**: siempre sabes qué va a hacer el enemigo | Táctil por toque en casilla (Into the Breach tiene versión móvil) | Avisos de 20 s antes de oleadas, **ficha de contras dentro del juego**, héroe de campaña que sube de nivel (Ovi) |

Síntesis: **profundidad de StarCraft/Warcraft/Age** (economía que se agota, 3 niveles, contras, héroes, niebla) con **la mano de Iron Marines/Kingdom Rush/Bad North** (tocar-ordenar, tarjeta contextual, pausa táctica, pocas cosas a la vez) y **la cadena de reto de Clash of Clans/Kingdom Rush** (1★ avanza, 3★ con restricción), todo con el **acabado visual** de los juegos comerciales de celular (§8).

---

## 2. Visión y pilares

**Visión (5 líneas).** Guerra de Clanes es un RTS de caricatura 3D para celular ambientado en Vaisgard. Un niño de 8 a 10 años dirige un clan de ruta (Valdren, Brumak o Narevia) el año en que el Viento de Ceniza baja de las Cumbres Veladas, seca acequias, llena cisternas de polvo y deja a los salteadores sueltos en los cruces. Cada partida tensa recolectar, construir, explorar y pelear, con una decisión cada 30 segundos y una IA que presiona de verdad. Se juega con el pulgar: tocar, arrastrar y dos dedos para la cámara. La profundidad es la de un RTS clásico; la piel es toon, luminosa y sin violencia: lo vencido se va en estrellas y «vuelve a casa».

**Pilares:**

1. **Siempre hay algo urgente.** Nunca pasan 30 s sin una decisión con consecuencia: un huerto se agota, un explorador salteador aparece, la población topa, una oleada se anuncia.
2. **Tocar es ordenar.** Mover, atacar, recolectar y reparar toman un solo toque sobre el mapa. Los modos armados quedan para órdenes raras.
3. **Piedra, papel, tijera legible.** Cada tropa vence a dos tipos y pierde con dos; el juego lo muestra al seleccionar un enemigo.
4. **Escasez real.** La Carga se acaba; el Cuarzo rebrota lento y tiene techo; la población tiene tope. Expandirse es obligatorio y peligroso.
5. **Perder enseña, no castiga.** Reintento inmediato con una pista concreta. Una estrella basta para avanzar.
6. **Vaisgard de verdad.** Campos con agua entre parcelas en Edran, piedra medida en Korven, plataformas sobre el agua en Lethra, raíces y poca luz en Nhal, terrazas de altura en Hoshai, piedra antigua de origen desconocido en Veyra. Nada de Japón, enanos subterráneos, ciudades submarinas ni murciélagos góticos (CANON_VIGENTE).

---

## 3. Historia

### Premisa — El año del Viento de Ceniza [propuesta, no canon]

Las rutas de la Cuenca de Veyra se encuentran en la **Plaza de Rutas de Vaisgard**, donde la archivera **Nera** (canon) separa llegadas concluidas de envíos pendientes. Tres compañías de ruta, que todos llaman **clanes**, mueven las cargas: el **Clan de Valdren** por los campos de Edran, el **Clan de Brumak** por los pedrales de Korven y el **Clan de Narevia** por las aguas de Lethra. Cada otoño compiten en las **Pruebas de Rutas**, que los niños llaman la Guerra de Clanes.

Este año, antes de las Pruebas, un viento tibio y gris baja de las Cumbres Veladas durante semanas: el **Viento de Ceniza**. Trae **remolinos térmicos** (criatura canon: «entidad eólica nacida del choque entre las corrientes frías del norte y el vapor volcánico»). Seca las acequias de Edran, llena de polvo las cisternas de Brumak y mueve los bancos de arena de Lethra. Las cargas dejan de llegar. Y los **salteadores de la Cuenca** (adversarios humanos canon, con sus cuatro caracteres: desesperado, bravucón, veterano, negociante) empiezan a quedarse con las cargas en los cruces, dirigidos por una **Negociante** que ofrece «protección» a cambio de una parte.

**Ovi**, 11 años, aprendiz de Nera, lleva el **Tablero de Rutas**: fichas de madera que marcan cada carga. Es la única que ve que todo se está deteniendo a la vez. Convence a los tres clanes de suspender las Pruebas y abrir las rutas juntos, región por región.

### Los tres clanes

| Clan | Pueblo dominante y región (canon) | Cómo trabaja (canon → mecánica) | Qué quiere en la historia | Debilidad de carácter |
|---|---|---|---|---|
| **Clan de Valdren** | Humanos de los Llanos de Edran: campos, agua entre parcelas, reservas, cargas, cuidado cotidiano | Huertos y acequias → expansión rápida, sostén cerca de casa, control de terreno con agua y barro | Que las acequias vuelvan a correr antes de la siembra | Esperan demasiado; les cuesta atacar primero |
| **Clan de Brumak** | Dravak de los Pedrales de Korven: piedra, medidas, piezas, carros compactos con cuñas, revisiones acústicas, trabajo en superficie | Cuñas, losas, contrapesos → precisión, defensa, asedio, producción lenta | Limpiar la cisterna y volver a medir el cauce | Orgullo: si no se mide, no existe |
| **Clan de Narevia** | Marevyn de las Aguas de Lethra: riberas, juncales, tablas, pasarelas, embarcadero, plataformas sobre el agua | Barcas, pontones, redes → movilidad, agua, control; frágiles | Que las barcas puedan volver a cruzar al mercado | Esquivan y no se comprometen |

Los clanes son mixtos: cada uno tiene miembros de todos los pueblos (en Valdren hay un cantero dravak; en Brumak, una remendadora marevyn). Las tropas que siguen son los **oficios** de cada clan, y su cuerpo responde al pueblo dominante: los dravak son bajos, compactos, con placas pétreas y sienten vibraciones por los sólidos; los marevyn son altos, con membranas interdigitales y respiran aire; los humanos son ordinarios. Felaryn (Khariel) y vesperi (Velmora) aparecen como aliados y héroes invitados; serán clanes jugables en una fase posterior si Javier lo decide.

### Personajes principales [propuesta, no canon salvo Nera, Bren, Oma, Sola]

**Ovi** (protagonista, héroe en las 12 misiones). Humana, 11 años, aprendiz de Nera. Terca, dibuja rutas en cualquier tabla. Va en un **carrito de dos ruedas** que empuja ella misma (no vuela: nadie vuela en Vaisgard). Habilidades: **Trazo** (dibuja una línea en el suelo con cal; los aliados que la pisan van +40 % por 6 s) y **Tablero** (revela un área grande 8 s y marca a los enemigos vistos: reciben +15 % de daño). Sube de nivel entre misiones.

**Valdren — Dalia y Galo.** *Dalia*: hortelana mayor, pequeña y risueña, siempre con semillas en los bolsillos. **Siembra** (zona que cura 6 HP/s por 8 s) y **Buena cosecha** (huertos en 6 celdas rinden +30 % por 20 s). *Galo*: carretero grandote y tímido, sobrino de Bren (canon: Bren conoce la rueda de su carro). **Empujón de carro** (empuja enemigos 3 celdas, sin daño) y **Barricada de fardos** (barrera de 4 celdas por 10 s).

**Brumak — Ruda y Brasco.** *Ruda*: dravak revisora de medidas, impaciente, habla con el metro en la mano; aprendiz de Oma (canon: Oma limita una advertencia a la franja realmente observada). **Mojón** (marca una zona: aliados +1 alcance 10 s) y **Remiendo** (repara 150 HP de un edificio al instante). *Brasco*: dravak cantero, calmado, oye la piedra. **Temblor** (golpea el suelo: aturde 2 s en 2 celdas y revela lo que se mueve en 12 celdas por 6 s, por vibración) y **Losa en alto** (aliados en 3 celdas −30 % daño por 8 s).

**Narevia — Ria y Tumbo.** *Ria*: marevyn joven, capitana de barca, le gusta apostar carreras; conoce a Sola (canon: cuidadora de embarcaciones). **Corriente** (canal temporal que acelera +60 % en línea) y **Compuerta** (abre o cierra un paso de agua 10 s antes). *Tumbo*: marevyn enorme y abuelo de todos, duerme en las reuniones. **Ancla** (aliados en 3 celdas no pueden ser empujados) y **Remojón** (hunde a un enemigo en agua baja 4 s: no ataca ni recibe daño).

Los NPC canon (Nera, Bren, Oma, Sola, Daro, Tov, Seli, Arel) aparecen en los briefings con su oficio y su preocupación real; **no combaten ni cambian de historia.**

### Antagonista: Corva la Negociante y la banda de los cruces [propuesta sobre adversarios canon]

**Corva** es la Negociante: una salteadora alta, de voz amable y sombrero de ala ancha con una ficha de ruta rota cosida en la cinta. Dirige a los salteadores de la Cuenca: **Desesperados** (roban carga y huyen), **Bravucones** (choque), **Veteranos** (distancia y defensa), **Negociantes** (apoyo: convencen a tus trabajadores de parar 3 s). Pelean con redes, boleadoras y empujones; vencidos, huyen en estrellas «a esconderse». Además del mapa vienen los **remolinos térmicos** (empujan y dispersan) y las bestias del bestiario de VT2 (p. ej. el **Espinajo** de los rastrojos de Edran, que protege su espacio y vuelve a asomar). La campaña nunca pide eliminar a los salteadores: se los **aleja** del cruce.

### Giro

Misión 8: con los mojones de Brumak, Ruda demuestra que los remolinos bajan por el **Paso de los Torbellinos** (sala canon de Cumbres) cada 7 días, y que la banda de Corva no los provoca: los sigue. Misión 11: Corva se quita el sombrero en el Tablero de Rutas. Su gente perdió sus campos del norte de la cuenca con la primera ceniza y la Plaza no los registró como clan porque «no tenían ruta». Ella quería una ficha en el Tablero, no las cargas. Pero una banda hambrienta no espera.

### Final

Misión 12: los cuatro grupos (tres clanes y la banda de Corva) construyen juntos el **Contrapeso de Viento** en el Mirador de Vaisgard, al pie de las Cumbres (sala canon `cumbres_mirador_vaisgard`; no se entra al territorio de los dragones): madera de Valdren, medidas y losas de Brumak, ruedas de agua de Narevia, brazos de la banda. Mientras tanto llegan los remolinos más fuertes del año en oleadas. Si el Contrapeso aguanta 90 s, el viento se parte en dos y baja manso. A lo lejos, una silueta blanca cruza las nubes (un dragón del clan Aethelgard, cameo sin diálogo [propuesta]). Ovi pone en el Tablero una ficha nueva: **Clan del Camino**. Nadie explica de dónde viene el viento ni quién levantó la piedra antigua de Vaisgard (límites del canon).

### Tono

Español claro y cercano (GUIA_NARRATIVA). Humor físico: bravucones que se enredan en su propia red, un remolino que se lleva un sombrero. Nadie muere ni sangra: «vuelve a casa», «corre a esconderse». Corva no grita; su misterio es cortesía. Vocabulario para 8 años; voz opcional con subtítulos. No aparece ningún narrador omnisciente ni nombre reservado.

---

## 4. Gameplay núcleo

### 4.1 Economía (dos recursos + población)

| Recurso | Dónde | Cómo se agota | Para qué | Cifras |
|---|---|---|---|---|
| **Carga** (verde-dorado: grano, madera, fibra) | Huertos, arboledas, juncales (nodos) | **Se agota y no vuelve.** Nodo 150–250. La base inicial (3–4 nodos) se vacía a los 6–8 min con 8 trabajadores | Casi todo | Trabajador lleva 10; viaje corto 1.8 s |
| **Cuarzo** (violeta-azul: vetas expuestas, pigmento azul del canon) | Vetas lejos del centro, a veces custodiadas por bestias | Veta 55; rebrota 90 s. **Techo de ingreso** por veta | Tecnología, héroes, habilidades, tropas N2/N3 | Lleva 5 |
| **Población** (hogares) | Edificios | 12 inicial; recolección +8; apoyo +12; tope 100 | Límite de ejército | Tropas 1–3, épicas 6, héroes 4 |

Tomamos de Age/StarCraft el trío recurso común / recurso raro / tope porque un niño lo entiende con tres íconos (saco, cristal, casita) y porque obliga a expandir, a subir de nivel y a construir. Descartado un tercer recurso: las **cargas con nombre** (una carga de Tov, el paño de Mira) son **objetivos de misión** (escoltar, proteger), no contadores.

### 4.2 Construcción

- Trabajador construye; hasta 3 ayudan (100 %, 65 %, 40 %). El edificio conserva progreso si el trabajador huye.
- 8 edificios por clan + Contrapeso: centro, recolección, defensa, producción, visión, apoyo, tecnología, tránsito (puente/pasarela/pontón: cruza hasta 3 celdas y abre flancos).
- **Radio de recolección:** el edificio de recolección rinde ×1.25 a ≤5 celdas y es depósito. Expandir = construirlo junto a nodos nuevos. Barato (100 Carga), frágil (520 HP): el blanco favorito del hostigamiento.
- **Reparación:** 15 HP/s por 1 Carga cada 10 HP. Brumak repara al doble (canon: piezas y medidas).

| Rol del edificio | Valdren | Brumak | Narevia |
|---|---|---|---|
| Centro | Granero Mayor | Patio de Medidas | Embarcadero |
| Recolección | Cobertizo de Campo | Cisterna de Cantera | Secadero de Juncos |
| Defensa | Torre de Hondas | Campana de Aviso | Atalaya de Tablas |
| Producción | Era (patio de trillar) | Taller de Cuñas | Astillero |
| Visión | Palomar | Mojón Alto | Farola de Ribera |
| Apoyo | Casa de Hierbas | Banco de Piezas | Casa de Redes |
| Tecnología | Casa del Consejo | Sala de Medidas | Pozo de Compuertas |
| Tránsito | Pasarela de Tablas | Puente de Losas | Pontón de Juncos |

Nombres [propuesta]; todos son oficios cotidianos del canon, nada monumental ni subterráneo.

### 4.3 Árbol tecnológico (3 niveles, una senda excluyente)

```
Nivel 1  Centro + Producción → trabajador, explorador, distancia, tanque; Herramientas I, Guardia I, Vigor I
Nivel 2  Tecnología → control, apoyo, antiaéreo, héroes; mejoras II; ELIGE UNA SENDA (excluyente):
           Valdren:  Acequia Abierta (agua, control, cura)  |  Camino de Carros (movilidad, carga, visión)
           Brumak:   Cuña Ligera (hostigo, recarga)         |  Losa Pesada (escudo, asedio)
           Narevia:  Marea de Tablas (barcas, cura)         |  Red Honda (control, asedio)
Nivel 3  Tecnología + Apoyo + senda → asedio, épico, mejora final; Contrapeso de Viento
```

De Kingdom Rush tomamos las dos mejoras finales excluyentes presentadas como **dos tarjetas grandes con dibujo**; de Age, que subir de nivel abra unidades.

### 4.4 Tropas: 10 comunes + 2 héroes por clan

**Tipos de daño y armadura** (de Advance Wars tomamos que la tabla sea **visible en el juego** al mantener pulsado un enemigo):

| Daño ↓ / Armadura → | Ligera | Pesada | Aire | Edificio |
|---|---|---|---|---|
| **Golpe** (choque, tanque) | ×1.25 | ×1 | ×0.5 | ×0.75 |
| **Punzante** (distancia, antiaéreo) | ×1 | ×0.75 | ×1.5 | ×0.5 |
| **Pesado** (asedio, épico) | ×0.75 | ×1.25 | ×0.5 | ×1.5 |

**Roles iguales en los tres clanes** (de Age: lo aprendido con uno sirve con el siguiente), resueltos con el oficio y el cuerpo de cada pueblo. «Aire» en Vaisgard son **animales adiestrados y cometas**, nunca personas voladoras (canon: ningún pueblo vuela). Costos en Carga/Cuarzo; tiempo en s. Las filas nuevas deben entrar en `balance.csv` (hoy tiene 8 + 2 por clan con los nombres viejos).

**Clan de Valdren** (humanos; paja, lino crudo, madera clara, agua)

| # | Tropa | Rol | Costo | Pop | Armad./Daño | Fuerte contra | Débil contra | Habilidad | Aspecto toon |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Hortelano | Trabajador | 45/0 · 12 s | 1 | Ligera/Golpe | — | Todo | Recolecta, construye, repara | Sombrero de paja grande, delantal, cesta al hombro, mejillas rojas |
| 2 | Zanquero | Explorador / hostigo | 70/0 · 18 s | 1 | Ligera/Golpe | Trabajadores, distancia | Tanque, control | **Zancada**: cruza una acequia o 3 celdas (12 s) | Chico flaco en zancos cortos, bufanda al viento, piernas de palo exageradas |
| 3 | Hondero de Surcos | Distancia | 80/10 · 20 s | 2 | Ligera/Punzante | Aire, choque ligero | Tanque, choque pesado | Tiro arqueado pasa sobre aliados | Honda de cuero gigante, saco de piedras de río, gorra ladeada |
| 4 | Carretero | Tanque | 115/15 · 28 s | 2 | Pesada/Golpe | Distancia, hostigo | Asedio, control | Regenera 2 HP/s a ≤5 celdas de un Cobertizo | Empuja un carro de tablones reforzado como escudo; brazos enormes, rueda chirriante |
| 5 | Bandada | Aire | 95/25 · 24 s | 2 | Aire/Punzante | Asedio, trabajadores | Antiaéreo, distancia | Revela; ignora terreno | Nube de palomas adiestradas con cintas de colores; una paloma gorda lidera |
| 6 | Acequiero | Control | 110/20 · 26 s | 2 | Pesada/Golpe | Choque, explorador | Distancia, aire | **Compuerta**: barro en 2 celdas, −50 % velocidad 4 s | Botas altas de goma, pala ancha, llave de compuerta a la espalda |
| 7 | Curandera de Campo | Apoyo | 85/30 · 22 s | 2 | Ligera/— | — | Todo | Cura 4 HP/s; **Hierbas**: cura en área (30 Cuarzo) | Abuela ágil con mandil de bolsillos llenos de hierbas, lentes redondos |
| 8 | Matraquero | Antiaéreo | 100/25 · 24 s | 2 | Pesada/Punzante | Aire | Choque, asedio | **Matraca**: aturde aire 2 s en 3 celdas | Espantapájaros vivo con sombrero de cubo y matracas en los brazos |
| 9 | Lanzafardos | Asedio | 145/40 · 32 s | 3 | Pesada/Pesado | Edificios, tanque | Aire, hostigo | Alcance 6, mínimo 2 | Catapulta de madera tirada por un buey toon que bosteza; lanza fardos de heno |
| 10 | Gran Carro de Cosecha | Épico N3 | 320/120 · 60 s | 6 | Pesada/Pesado | Choque, edificios | Aire, control múltiple | Transporta 6; **Granero móvil**: +12 pop al desplegar | Carro de cuatro pisos con graneros, gallinas, lonas; ruedas como molinos |
| H1 | Dalia | Heroína apoyo | 260/100 · 60 s | 4 | Pesada/Golpe | — | — | Siembra, Buena cosecha | Hortelana mayor pequeña, trenza blanca, regadera de cobre |
| H2 | Galo | Héroe control | 260/115 · 60 s | 4 | Pesada/Golpe | Choque | Asedio | Empujón de carro, Barricada de fardos | Grandote tímido, carro de mano, pañuelo al cuello |

Tomamos de Clash of Clans la **curandera que sigue a la tropa** y el **rompemuros** convertido en asedio lento; de StarCraft, el **transporte épico** que también es edificio.

**Clan de Brumak** (dravak; piedra gris cálida, cobre, cuero, cuerda de medir)

| # | Tropa | Rol | Costo | Pop | Armad./Daño | Fuerte contra | Débil contra | Habilidad | Aspecto toon |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Cantero | Trabajador | 50/0 · 13 s | 1 | Ligera/Golpe | — | Todo | Repara ×2 | Dravak bajo y cuadrado, placas pétreas en hombros, mazo pequeño, lentes de medir |
| 2 | Rodacanto | Explorador / hostigo | 70/0 · 18 s | 1 | Ligera/Golpe | Trabajadores, asedio | Tanque, antiaéreo | **Rodar**: se hace bola y cruza 3 celdas (10 s) | Dravak redondito que rueda como canto de río; placas como caparazón, ojos grandes |
| 3 | Tirador de Cuñas | Distancia | 75/15 · 20 s | 2 | Ligera/Punzante | Aire, grupos ligeros | Choque pesado | Rebota a 2 blancos (50 % al segundo) | Cinturón lleno de cuñas de madera y hierro; lanza con honda de cuero |
| 4 | Escudo de Losa | Tanque | 130/20 · 30 s | 2 | Pesada/Golpe | Distancia | Asedio, control | **Formación**: aliados detrás −40 % daño a distancia | Carga una losa de piedra más grande que él; asoman solo pies y ojos |
| 5 | Mazo de Cantera | Choque | 85/0 · 21 s | 2 | Pesada/Golpe | Ligera, distancia | Control, asedio | Carga: +50 % en el primer golpe | Mazo de madera de dos manos, placas en la frente, pasos que levantan polvo |
| 6 | Medidora | Apoyo | 100/35 · 25 s | 2 | Ligera/— | — | Todo | Recarga habilidades aliadas 30 % más rápido en 3 celdas | Dravak con plomada, cinta de medir y pizarra; dibuja números en el aire |
| 7 | Cometa de Mojón | Aire | 100/20 · 23 s | 2 | Aire/Punzante | Asedio, trabajadores | Antiaéreo | Visión 9; **Destello** (espejo de cobre): ciega 2 s | Cometa de lona con un dravak pequeñísimo colgado midiendo con catalejo |
| 8 | Red de Cuerda | Antiaéreo | 100/25 · 24 s | 2 | Pesada/Punzante | Aire | Choque | **Red**: baja un volador 3 s (pasa a Ligera) | Lanzador de redes de cuerda trenzada; carretes en la espalda |
| 9 | Contrapeso | Asedio | 150/45 · 34 s | 3 | Pesada/Pesado | Edificios, tanque | Hostigo, aire | Alcance 7; **despliegue** 2 s | Catapulta de contrapeso con bloques de piedra numerados; crujidos de madera |
| 10 | Losa Andante | Épico N3 | 330/125 · 62 s | 6 | Pesada/Pesado | Edificios | Aire, control | Transporta 6; **Fortín**: se despliega como torre | Plataforma de losas con ocho patas de madera, banderines de medida, dos ballestas |
| H1 | Ruda | Heroína apoyo | 270/100 · 62 s | 4 | Pesada/Punzante | — | — | Mojón, Remiendo | Dravak flaca y rápida, lentes de soldar en la frente, metro de madera |
| H2 | Brasco | Héroe control | 270/120 · 62 s | 4 | Pesada/Golpe | Choque | Asedio | Temblor, Losa en alto | Dravak ancho y sereno, barba de polvo de piedra, oreja pegada al suelo |

Tomamos de Warcraft III la **unidad que se despliega** (asedio que debe plantarse) y de StarCraft la **Formación** que protege a los de atrás. Brasco usa la **sensibilidad a vibración** del canon dravak como habilidad de revelado.

**Clan de Narevia** (marevyn; turquesa, junco, madera mojada, farol)

| # | Tropa | Rol | Costo | Pop | Armad./Daño | Fuerte contra | Débil contra | Habilidad | Aspecto toon |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Juncalero | Trabajador | 45/0 · 12 s | 1 | Ligera/Golpe | — | Todo | Crea paso de tablas de 1 celda sobre agua baja | Marevyn alto y flaco, membranas en manos, haz de juncos al hombro, sombrero cónico de fibra |
| 2 | Saltarribera | Explorador / choque | 75/0 · 19 s | 1 | Ligera/Golpe | Trabajadores, distancia | Tanque, control | Retrocede 2 celdas tras golpear | Marevyn ágil con pértiga; salta de tabla en tabla, cola de agua al caer |
| 3 | Arponero | Distancia | 85/10 · 21 s | 2 | Ligera/Punzante | Aire, pesada marcada | Choque | **Marca**: +20 % daño al blanco 5 s | Arpón de punta roma con cuerda; chaleco de red; mira con un ojo |
| 4 | Guardia de Pontón | Tanque | 125/15 · 29 s | 2 | Pesada/Golpe | Distancia | Asedio | Aliados en 2 celdas −2 daño por golpe | Escudo hecho de tablas de pontón atadas; faldón de alga |
| 5 | Garza Adiestrada | Aire | 100/25 · 24 s | 2 | Aire/Punzante | Asedio, trabajadores | Antiaéreo | Cruza agua; rapidísima, frágil | Garza grande con collar de conchas y jinete marevyn chiquito |
| 6 | Redero | Control | 105/25 · 26 s | 2 | Pesada/— | Choque, explorador | Distancia | **Red mojada**: −50 % velocidad en 3 celdas 6 s | Lanza una red de pesca circular; carrete en la cadera |
| 7 | Farolera | Apoyo | 90/35 · 23 s | 2 | Ligera/— | — | Todo | Cura 3 HP/s en área; revela | Farol de junco en una pértiga; luz cálida; velo de niebla |
| 8 | Hondera de Guijarros | Antiaéreo | 100/25 · 24 s | 2 | Pesada/Punzante | Aire | Choque, asedio | **Ráfaga**: empuja voladores 2 celdas | Honda doble con guijarros pulidos por el río; morral mojado |
| 9 | Ariete de Balsa | Asedio | 150/45 · 34 s | 3 | Pesada/Pesado | Edificios, tanque | Hostigo, aire | Abre compuertas de marea | Balsa con tronco-ariete y seis remeros; cabeza de pez tallada |
| 10 | Gran Barcaza | Épico N3 | 325/120 · 61 s | 6 | Pesada/Pesado | Edificios, choque | Antiaéreo, control | Lleva 6 por agua; **Oleada**: empuja todo 2 celdas | Barcaza de dos pisos con rueda de agua, redes colgando, farolitos |
| H1 | Ria | Heroína movilidad | 265/105 · 61 s | 4 | Pesada/Golpe | Ligera | Tanque | Corriente, Compuerta | Marevyn joven con gorra de capitana, remo corto, siempre mojada |
| H2 | Tumbo | Héroe defensa | 265/120 · 61 s | 4 | Pesada/Golpe | Choque | Asedio | Ancla, Remojón | Marevyn enorme y lento, barba de algas, ancla de madera al hombro |

Tomamos de Northgard la ventaja de **terreno propio** (Narevia es más fuerte junto al agua, Valdren junto a huertos, Brumak sobre piedra) como asimetría suave.

**Enemigos de campaña** (sobre adversarios canon; cifras [propuesta])

| Enemigo | Rol | Nota |
|---|---|---|
| Salteador desesperado | Ladrón: roba 5 Carga y huye | Débil, muchos; enseña a defender la economía |
| Salteador bravucón | Choque | Se enreda en su propia red al ser vencido |
| Salteador veterano | Distancia / defensa | Boleadoras; cubre la retirada de los demás |
| Salteadora negociante | Apoyo: convence a 2 trabajadores de parar 3 s | Nunca ataca; la primera que hay que alejar |
| Remolino térmico | Empuja 2 celdas, dispersa grupos | Criatura canon; llega en oleadas anunciadas |
| Espinajo y bestias regionales | Custodian vetas de Cuarzo | Ids reales del bestiario de VT2 a definir con Claudi |
| Campamento de cruce | «Base» salteadora móvil (carretas) que produce | Las bases enemigas se mueven: hay que cazarlas |

### 4.5 Héroes, niebla y combate

- **Héroes:** 2 habilidades, costo en Cuarzo, recarga visible; si cae, vuelve al centro en 35 s (+15 s por caída, máx. 80 s). Ovi es gratis en campaña; en escaramuza se escoge 1 héroe del clan al inicio.
- **Niebla:** visible, explorado-oscuro, desconocido. Visión 4–9 celdas. **Polvo de ceniza**: zonas del mapa donde solo revelan Bandada/Cometa/Garza, Farolera, edificios de visión, Temblor y el Tablero de Ovi.
- **Atacar-mover** por defecto para combate; trabajadores huyen por defecto (botón «Esconderse» al centro).
- **Contraataque automático** salvo en Mantener; torres pican a quien ataque edificios cercanos.
- **Foco:** toque sobre un enemigo concentra fuego. La IA lo hace sola.
- **Retirada paga:** al 25 % la tropa parpadea; en Apoyo se cura 10 HP/s.
- **Épicos y héroes con Ancla** no sufren empujes ni aturdimientos.

### 4.6 Qué decide el jugador cada minuto

| Minuto | Decisiones |
|---|---|
| 0–1 | ¿Cuántos trabajadores antes del primer soldado? ¿Explorador al norte o al este? Punto de reunión. |
| 1–3 | ¿Segundo edificio de producción o Cobertizo para expandir? ¿Torre en la rampa o junto al Cuarzo? Primer choque con el explorador enemigo. |
| 3–6 | Se agota la Carga de casa. ¿Expando al nodo cercano (seguro, pequeño) o al lejano (grande, expuesto)? La IA hostiga a los trabajadores. |
| 6–10 | Senda excluyente. Composición contra lo que vi. ¿Héroe ahora o épico después? Defender la expansión mientras ataco la del rival. |
| 10–15 | Población al tope: ¿hogares o cambiar tropas viejas por mejores? El golpe: asedio, cazar el campamento móvil, o Contrapeso (90 s con todo el mapa encima). |
| 15+ | La Carga del mapa se acaba: gana quien administró. Límite opcional de 20 min con desempate por cargas con nombre entregadas. |

---

## 5. Controles táctiles rediseñados

### 5.1 Diagnóstico de los controles actuales (por qué cansan)

Evidencia en `clanes/src/app/main.mjs` y `opening-controls.mjs` (28/11/2026):

1. **Un dedo arrastrado mueve la cámara; no existe caja de selección táctil.** `pointermove` llama `view.pan` siempre que `drag.moved`; la selección múltiple solo existe con Shift (PC). No se pueden seleccionar 2 unidades: el juego no puede ser un RTS y cada trabajador se maneja desde una lista de botones de texto («1 · Libre»).
2. **Blanco de toque minúsculo.** `openingTap` acepta un Semillero a <0.76 celdas (<0.43 si hay nodo cerca). Con 14 celdas en 393 px, una celda mide ~28 px: el blanco efectivo es ~21 px, menos de la mitad de los 48 px mínimos. Tocas, fallas, `selected.clear()` borra lo seleccionado y empiezas otra vez.
3. **Órdenes modales de dos toques que se apagan solas.** Mover exige tocar «Mover» y luego el suelo; el modo se cancela tras una orden. Mover tres grupos son seis toques con viaje de pulgar de esquina a mapa.
4. **La orden más común está en el lugar más lejano.** Botones de texto de ancho completo en un dock; tocar el suelo con un trabajador seleccionado lo **deselecciona** en vez de moverlo.
5. **Asignar grupos requiere clic derecho** (`oncontextmenu`) o Shift+número: inexistente en táctil.
6. **El minimapa no recibe toques.** `#minimap` se dibuja pero no tiene manejador.
7. **Colocar edificios depende del hover** (`pointermove` sin dedo); en táctil la sombra solo aparece arrastrando y se coloca al soltar, sin confirmar.
8. **El HUD se reconstruye por clave de estado cada frame** (`hud()` en `frame`): parpadeo y toques perdidos en Android cuando el dedo cae durante el reemplazo del DOM.
9. **No hay enemigo**, así que no hay nada que seleccionar rápido: los controles de RTS no se ejercitan y los de lista aburren.

Conclusión: reescribir la entrada como **máquina de estados de gestos** separada del HUD, con orden inteligente en el mapa y caja como gesto principal.

### 5.2 Principios

- **48 px mínimo** en todo lo tocable; blanco de unidad **≥44 px** en pantalla (el mayor entre radio real y 22 px; gana el más cercano al dedo).
- **Un toque = una orden** para lo frecuente (Iron Marines). Dos toques solo para construir y habilidades dirigidas.
- **Pulgar derecho ordena, izquierdo elige.** Opción mano izquierda espeja.
- **Siempre se ve qué está seleccionado y qué va a pasar**: retratos abajo, anillo en el mapa, cursor fantasma con el ícono de la orden.
- **Nunca un modo pegado sin salida**: X siempre en la misma esquina.
- **Pausa táctica en campaña** (Bad North): con el juego en pausa se pueden dar órdenes; en escaramuza, solo en Brisa.

### 5.3 Gestos

| Gesto | Sobre | Resultado |
|---|---|---|
| **Toque** (<200 ms, <8 px) | Unidad/edificio propio | Selecciona (reemplaza). Si ya era el único seleccionado, abre su ficha |
| Toque | Propio con «+» mantenido o segundo dedo apoyado | Añade/quita |
| Toque | Enemigo (con selección) | **Atacar** (foco) |
| Toque | Suelo (combate) | **Atacar-mover** |
| Toque | Suelo (trabajadores) | **Mover** |
| Toque | Nodo (trabajador) | **Recolectar** |
| Toque | Edificio propio dañado/en obra (trabajador) | **Reparar / Ayudar** |
| Toque | Aliado | **Escoltar** |
| Toque | Suelo (edificio de producción) | **Punto de reunión** |
| Toque | Suelo sin selección | Nada (limpiar es la X o un retrato vacío) |
| **Doble toque** | Propio | Todas las **visibles** del mismo tipo |
| **Mantener** 400 ms | Propio | Todas las del tipo **en el mapa** |
| Mantener | Enemigo/edificio | **Ficha**: vida, daño, fuerte/débil contra (Kingdom Rush) |
| **Arrastrar un dedo** desde suelo | — | **Caja** tras 8 px; número y tipo dominante en el borde; borde de pantalla panea despacio |
| Arrastrar un dedo desde propio | — | Caja (la unidad entra si queda dentro) |
| **Arrastrar dos dedos** | — | **Paneo** |
| **Pellizco** | — | Zoom anclado al punto medio; 14×10 celdas a mapa completo |
| Arrastrar en **minimapa** | — | La cámara sigue; toque = salto |
| Minimapa con Atacar armado | — | Atacar-mover lejos |
| **Deslizar desde el borde inferior** | — | Hoja de producción/construcción |

**Decisión abierta (probar 5 minutos con Marcos):** un dedo = caja y dos dedos = cámara (recomendado) **o** un dedo = cámara y mantener-arrastrar = caja. Se implementa la primera con ajuste para invertir.

### 5.4 Selección, grupos y alertas

- **Retratos** (hasta 8, con vida): toque = subgrupo; doble = quitar; «+N» si hay más.
- **Grupos 1–4**: fichas 56 px en el borde izquierdo con ícono y número vivo; toque = seleccionar; doble = centrar; **mantener = asignar** (vibración). Forma además de color (círculo, rombo, cuadrado, triángulo).
- **Ejército** (ficha 0): todas las de combate. **Libres**: trabajadores sin tarea (toque uno, doble todos).
- **Alertas**: pip rojo en el borde hacia el ataque + ícono en minimapa; toque salta. «Base atacada» vibra.

### 5.5 Tarjeta de órdenes 2×4 (pulgar derecho)

| Selección | Fila 1 | Fila 2 |
|---|---|---|
| Combate | Atacar (doble: patrullar) · Mantener · Reunir · Parar | Habilidad 1 · Habilidad 2 · + · X |
| Trabajadores | Recolectar · Construir · Reparar · Esconderse | + · · · X |
| Héroe | Atacar · Mantener · Hab. A · Hab. B | Auto (mantener) · · + · X |
| Producción | 4 tropas frecuentes | Reunión · Hoja · Cancelar último · X |
| Tecnología | Mejoras (hasta 4) | Senda (tarjetas grandes) · · · X |

Órdenes dirigidas arman el modo (anillo de alcance, botón hundido, X parpadea) y **se quedan armadas** hasta usarse o cancelar. Mantener un botón = descripción y costo. Auto-lanzar en habilidades de apoyo por defecto.

### 5.6 Construcción, producción y PC

- **Construir:** paleta en hoja → sombra en el centro de la cámara → arrastrar la sombra (no la cámara) → **Confirmar**. Nunca se coloca al soltar.
- **Producción:** 4 tropas en tarjeta, roster completo en la hoja con costo, pop y contras; toque encola (hasta 5), **doble toque encola 5**; chips de cola cancelables.
- **Barra superior:** Pausa, Velocidad (práctica), Inicio, Objetivo.
- **PC:** clic/arrastre, botón derecho orden inteligente, rueda, 1–4 grupos, Ctrl+número asigna, A/M/S/H/P/Q, Tab subgrupo, F1 libres, F2 ejército, Espacio última alerta.

### 5.7 Bocetos del HUD

**Vertical (393×740):**

```
┌───────────────────────────────────────┐
│ ▣Carga 240  ◆Cuarzo 60  ⌂18/28  ▶⏸ ⚑ ⌂│ barra superior (44 px)
│ Aleja a los salteadores · 2:31 ▓▓▓▓░░ │ objetivo + tiempo (32 px)
├───────────────────────────────────────┤
│ ┌───────┐                           ! │ minimapa 110 px; pip de alerta
│ │  mini │                             │
│ │  mapa │                             │
│ └───────┘                             │
│ ◯1 ×8                                 │ grupos: ficha 56 px
│ ◇2 ×4           MUNDO 3D              │
│ □3                                    │
│ △4                                    │
│ ⚔Ejército                             │
│ ⚒Libres 2                             │
│                      [cola: ▣▣▣ 12s]  │
├───────────────────────────────────────┤
│ ▣ ▣ ▣ ▣ ▣ ▣     Zanquero ×6  ❤▓▓▓░    │ retratos (64 px)
│ ┌──────┬──────┬──────┬──────┐        │
│ │Atacar│Manten│Reunir│Parar │        │ tarjeta 2×4, 60 px
│ ├──────┼──────┼──────┼──────┤        │
│ │Zancad│  ·   │  +   │  X   │        │
│ └──────┴──────┴──────┴──────┘        │
│ ═══════ deslizar: hoja de producción ═│
└───────────────────────────────────────┘
```

**Horizontal (844×390 teléfono; 1366×768 PC):**

```
┌──────────────────────────────────────────────────────────────────────┐
│ ▣240 ◆60 ⌂18/28   Aleja a los salteadores · 2:31 ▓▓▓▓░░    ▶⏸ ⚑ ⌂  │
│ ┌──────┐                                               ┌──────┬──────┐│
│ │ mini │                                               │Atacar│Manten││
│ │ mapa │                                               ├──────┼──────┤│
│ └──────┘                MUNDO 3D                       │Reunir│Parar ││
│ ◯1×8 ◇2×4                                              ├──────┼──────┤│
│ □3   △4                                                │Zancad│  ·   ││
│ ⚔Ejérc ⚒Libres2                                        ├──────┼──────┤│
│                                                        │  +   │  X   ││
│  ▣ ▣ ▣ ▣ ▣ ▣  Zanquero ×6 ❤▓▓▓░      [cola ▣▣▣ 12s]    └──────┴──────┘│
└──────────────────────────────────────────────────────────────────────┘
```

---

## 6. Dificultad y reto

### 6.1 Cómo presiona la IA (sin trampas)

Guion de apertura + metas por minuto + reacción a lo que ve. Sin recursos, visión ni vida extra.

- **Economía:** N trabajadores por nodo; expande cuando los nodos bajan del 40 %; reconstruye.
- **Hostigamiento:** desde el minuto 2–3, 2–3 exploradores a tus trabajadores; se retiran ante torre o 4+ defensores; repite cada 90–150 s.
- **Oleadas:** minutos 6, 10, 14… con composición que **contrarresta lo explorado**. Anunciadas 20 s antes (Into the Breach) en niveles bajos; sin aviso en el alto.
- **Mapa:** toma la veta de Cuarzo más cercana a ti para negártela; en niveles altos planta torre.
- **Retirada** al perder 35 % de una fuerza; cura; vuelve con más.
- **Campaña:** campamentos de cruce que **se mueven** y generan salteadores cerca de tus nodos; cazarlos corta las oleadas. Remolinos cada 7 días del juego (ciclo tipo invierno de Northgard) anunciados en el cielo.

### 6.2 Niveles

| Nivel | Nombre | Qué cambia |
|---|---|---|
| 1 | **Brisa** | Hostigo cada 3 min, oleadas cada 6 anunciadas, nunca más de 8, una expansión. Pausa táctica permitida. |
| 2 | **Viento** | Hostigo cada 2 min, oleadas cada 4–5, expande, contrarresta. **Normal de campaña.** |
| 3 | **Tormenta** | Dos frentes, oleadas sin aviso, héroe y habilidades, torres en su expansión, apunta a trabajadores y Apoyo. |
| 4 | **Ceniza** | Reacción 1 s, microgestión (retira heridos, foco), dos grupos coordinados, Contrapeso si ve ventaja. Sin bonificaciones. |

### 6.3 Estrellas (Clash of Clans / Kingdom Rush)

- **1★:** objetivo. Basta para avanzar; reintento infinito con pista.
- **2★:** cantidad o cuidado («ningún Cobertizo perdido», «6 de 6 faroleras»).
- **3★:** tiempo o restricción («antes de 8:00», «sin torres», «≤20 de población»).
- Estado en vivo (logrado / en riesgo / perdido) sin interrumpir. Reloj visible solo si un reto lo usa.

### 6.4 Curva sin tutorial aburrido

Misiones 1–4 enseñan en orden: **seleccionar y mover bajo presión → construir y expandir → ver y esconderse → héroe, foco y retirada**. Nunca con «ahora toca aquí»: con la situación. Ovi dice una frase corta por concepto (cerrable). En práctica, tutoriales de 60 s con cronómetro para batir el récord propio.

### 6.5 Por qué la misión 1 ya es un reto

**«La acequia seca».** Ovi llega al Granero Mayor de Valdren con 4 Hortelanos y 2 Zanqueros. Objetivo: **depositar 80 de Carga antes de que la ceniza cubra los huertos** (cuenta atrás 6:00 visible en el cielo; el huerto más lejano se cubre a los 4:00). **Salteadores desesperados** llegan de dos en dos cada 40 s a robar Carga y huyen con 5; si llegan al cruce, la cuenta baja 10 s. Hay que mover Zanqueros entre huertos (caja + toque), reasignar Hortelanos cuando un huerto se cubre, y decidir si gastar 20 de Carga en un quinto Hortelano. 2★: ningún robo. 3★: antes de 3:30. En Brisa, cada 60 s y 7:00. Un adulto sin práctica falla la 3★ al primer intento; un niño logra 1★ al segundo o tercero.

---

## 7. Campaña: 12 misiones en 3 actos por las regiones reales

Ovi sube 1 punto por estrella: Trazo más largo, Tablero más amplio, carrito más rápido. Lugares: regiones y rasgos canon; las salas concretas son referencia visual, no mapa 1:1.

### Acto I — Los Llanos de Edran (Clan de Valdren)

| # | Título | Lugar | Objetivo (1★) | Enseña | Amenaza | Giro | 2★ / 3★ |
|---|---|---|---|---|---|---|---|
| 1 | La acequia seca | Huertos y acequias de Valdren | 80 Carga antes de 6:00 | Toque, caja, mover, atacar, reasignar | Desesperados ladrones cada 40 s; huertos que se cubren de ceniza | A los 4:00 el huerto lejano se cubre con el Hortelano encima si no lo sacaste | Ningún robo / 3:30 |
| 2 | Dos graneros | Plaza con graneros y patio inclinado (canon) | Construir Pasarela de Tablas y Cobertizo en la parcela de enfrente | Construir, expandir, reparar, cola | Veteranos con boleadoras derriban la pasarela en obra | La parcela tiene una veta de Cuarzo: primera decisión económica | Sin perder el Cobertizo / 7:00 |
| 3 | El camino de los carros | Camino de los campos hacia Veyra: rodadas, terraplén, calzada (canon) | Escoltar el carro de Bren (cameo) con 3 cargas hasta la calzada | Niebla de ceniza, Bandada, esconder trabajadores | Espinajos en rastrojos; emboscadas en polvo | La Bandada revela un **campamento de cruce**: la primera base enemiga que se mueve | Las 3 cargas / cazar el campamento |
| 4 | El huerto grande | Reservas y cobertizos de Elva (canon) | Defender el Cobertizo Grande 3 oleadas | Dalia, habilidades, foco, retirar heridos, Carretero al frente | Bravucones + Veteranos + remolino al tercer pulso | El tercer pulso llega por la pasarela que tú construiste | Ningún edificio perdido / remolino disipado antes de llegar |

### Acto II — Los Pedrales de Korven (Clan de Brumak)

| # | Título | Lugar | Objetivo (1★) | Enseña | Amenaza | Giro | 2★ / 3★ |
|---|---|---|---|---|---|---|---|
| 5 | La cisterna | Cisterna que separa agua propia de escorrentía (canon) | Reparar y activar 2 Cisternas de Cantera llenas de polvo | Cantero repara ×2, Escudo de Losa, Ruda | Bravucones ocupan las cisternas; desesperados roban mientras reparas | Una boleadora lleva cuñas de Brumak: la banda compra piezas en Veyra | Sin perder Canteros / 6:00 |
| 6 | La campana de Oma | Mojones y cauce (canon) | Detener 3 grupos por 3 rutas (Campana avisa 20 s) | Grupos 1–4, Mantener, Red de Cuerda | Grupos mixtos con cometas salteadoras | El tercer grupo trae un ariete para la Campana: sin aviso para el resto | Campana intacta / ≤1 torre |
| 7 | La senda del Viento Bajo | Senda que pierde paredes hacia Edran (canon) | Llevar Contrapeso desplegado a la loma y desmontar 2 campamentos | Asedio, despliegue, Puente de Losas, escolta, Brasco | Campamentos con Veteranos; el camino existe mientras el Puente esté | Al caer un campamento salen niños salteadores con cestas: el juego no deja atacarlos | Contrapeso vivo / 9:00 |
| 8 | Los mojones del paso | Collado hacia Hoshai; terrazas Khariel a lo lejos | Plantar 4 mojones de medida y proteger el Patio 12 min | Exploración, senda tecnológica, Losa Andante; aliados felaryn (IA) | IA en Viento completa: expande, hostiga, oleadas | Los mojones prueban que los remolinos bajan del **Paso de los Torbellinos** cada 7 días. **Giro** | Patio >70 % vida / 4 mojones antes de 10:00 |

### Acto III — Las Aguas de Lethra y la Plaza de Rutas (Clan de Narevia)

| # | Título | Lugar | Objetivo (1★) | Enseña | Amenaza | Giro | 2★ / 3★ |
|---|---|---|---|---|---|---|---|
| 9 | Marea de tablas | Juncal, tablas y canales (canon) | Activar 3 boyas en 3 ventanas de 40 s de agua alta | Pulsos de agua, Garza, Juncalero crea pasos, Ria | Bravucones en las boyas; en agua baja tus tropas quedan en el fondo | Ria adelanta el pulso con Compuerta: tú controlas el reloj | Las 3 al primer ciclo / sin perder Garzas |
| 10 | El paño de Mira | Embarcadero y plataformas de Narevia (canon) | Escoltar 6 Faroleras y el paño de Mira hasta la plataforma de Sola | Escoltar, Guardia de Pontón, Redero, Tumbo, Barcaza | Emboscadas en polvo; remolinos empujan Faroleras al agua honda | Las Faroleras revelan a los salteadores escondidos: tienen frío y hambre | 6 de 6 / 8:00 |
| 11 | El Tablero de Rutas | Plaza de Rutas de Vaisgard, canal de calle, barrio de cargas (canon) | Capturar y sostener 3 cargas con nombre 90 s cada una | Control de mapa, población al tope, 3 clanes aliados, senda + épico; aliados vesperi de Velmora | IA en Tormenta: dos frentes, Corva en persona | Al sostener la tercera, Corva se quita el sombrero: quería una ficha en el Tablero. **Giro** | Sin perder una carga / ≤60 población |
| 12 | El Contrapeso de Viento | Mirador de Vaisgard, al pie de las Cumbres (sala canon) | Construir el Contrapeso y sostenerlo 90 s | Todo; eliges clan, los otros dos y la banda de Corva son aliados IA | Remolinos del año en oleadas crecientes; algunos salteadores que no confían | A los 60 s el Contrapeso parte el viento; los últimos salteadores bajan las redes; silueta blanca en las nubes | Contrapeso >50 % / 3 héroes en pie |

### Escaramuza (las Pruebas de Rutas) y desafíos

- **Escaramuza:** 1 vs IA (Brisa/Viento/Tormenta/Ceniza), 3 clanes, mapas 48×48: *Era de Valdren* (campos y acequias), *Cantera de Brumak* (losas y rampas), *Juncal de Narevia* (agua y pontones); semilla, duración 15/20/sin límite; victoria por centro, Contrapeso (420 Carga, 260 Cuarzo, 90 s) o mayoría de cargas con nombre al límite. Después: 2 vs 2 con aliado IA.
- **Desafíos** (3–6 min, rotación local): *Diez oleadas con población fija*, *Carrera de Carga*, *Solo héroes*, *Caja rápida*. Medallas bronce/plata/oro.

---

## 8. Dirección de arte y producción

### 8.1 La vara

Javier: «colores mucho mejores y figuras más detalladas; espero ver la calidad y colores de Clash of Clans». La vara es el **nivel de acabado** de los juegos comerciales de celular: proporciones chunky con cabeza grande, siluetas que se leen a 1 cm, texturas pintadas con luz horneada, materiales que se reconocen (madera, piedra, metal, tela, agua), animaciones exageradas, efectos con brillo, UI con bisel. **No** se copian su estética, personajes ni edificios: el mundo es Vaisgard.

### 8.2 Paleta (saturada y luminosa; hex)

**Por clan (UI, estandartes, acento de tropas)**

| Clan | Primario | Secundario | Acento | Sombra |
|---|---|---|---|---|
| Valdren | Verde hierba `#5FB236` | Trigo `#F2C14E` | Agua acequia `#4FB3D9` | Tierra `#8A5A2B` |
| Brumak | Cobre `#D9803A` | Gris cálido `#A89F91` | Verde musgo `#8FAF4B` | Basalto `#4E4A52` |
| Narevia | Turquesa `#38C6C1` | Violeta tarde `#8E7CC3` | Arena `#EAD3A0` | Madera mojada `#6E4A32` |
| Banda de Corva (enemigo) | Rojo ladrillo `#C94A3B` | Negro humo `#2B2B30` | Cuerda `#C98B4A` | — |
| Neutral / Ovi | Crema `#FFF3DC` | Tinta `#2F2A3A` | Cal del Trazo `#FFFFFF` | — |

**Por región (terreno, agua, cielo)**

| Región | Suelo | Vegetación | Agua | Cielo | Nota canon |
|---|---|---|---|---|---|
| Edran | Tierra `#B8743A`, parcela `#7CC243` | Trigo `#F2C14E`, huerto `#4E9E3A` | Acequia `#4FB3D9` | `#8ED3F7` | Agua entre parcelas, cobertizos |
| Korven | Losa `#A89F91`, grava `#8C8378` | Musgo `#8FAF4B`, líquen `#C9D27A` | Cisterna `#5E8FA8` | `#B9D6F2` | Piedra medida, en superficie |
| Lethra | Arena `#EAD3A0`, barro `#8A6B4A` | Junco `#9FCB5E` | Turquesa `#38C6C1`, honda `#1F7F8C` | `#A7E0F2` → violeta `#8E7CC3` | Plataformas, nunca ciudad bajo el agua |
| Nhal (aliados) | Hojarasca `#6B4A33` | Verde profundo `#2F6B4F`, musgo luminoso `#9BE28F` | Charca `#3A4E7A` | Lámpara `#F8C96A` | Baja luz orientada a tareas |
| Hoshai (aliados) | Piedra clara `#D8CBB3` | Pino `#3D7A4F` | Corriente fría `#7FC4E8` | `#A9D3F5` | Terrazas; no Japón |
| Veyra / Plaza de Rutas | Piedra antigua `#CFC3AE` | Toldos `#E2574C` `#F5B64B` | Canal `#5BB2D6` | `#9ED1F5` | Origen de la piedra: desconocido |
| Cumbres (final, de lejos) | Basalto `#2E2A33` | — | Vapor turquesa `#7FD6D1` | Ceniza cálida `#C27C5A`, nácar `#F1E6D2`, dorado `#E3B341` | Paleta de DRAGONES_ARTE |

Reglas: saturación alta en lo jugable (tropas, recursos, UI) y media en el terreno para que lo jugable salte; **sombras de color** (violeta/azul), nunca negro; borde iluminado cálido en las siluetas; el cielo cambia con la cuenta atrás de ceniza (azul → ocre).

### 8.3 Forma, material, animación, VFX, UI

- **Proporciones:** cabeza 1/3 de la altura en tropas, manos y herramientas grandes, pies anchos; dravak 0.7 de alto y 1.3 de ancho respecto al humano; marevyn 1.3 de alto y 0.8 de ancho. Silueta reconocible en gris a 24 px de alto.
- **Materiales que leen:** madera con veta pintada y borde desgastado; piedra con lascas y musgo en la base; metal (cobre) con brillo especular pintado; tela con pliegues y costuras; agua con espuma y reflejo del cielo.
- **Texturas pintadas a mano con luz horneada:** AO en pliegues, degradado claro arriba/oscuro abajo, borde iluminado; sin texturas fotográficas.
- **Animación por tropa (mínimo 6):** reposo con respiración, caminar, atacar, habilidad, recibir golpe, vencer/irse en estrellas; **squash & stretch** en saltos y golpes; anticipación de 3 frames antes del golpe.
- **VFX por habilidad (mínimo 1 + impacto):** trazo de cal, barro que salpica, red que vuela, remolino de polvo, estrellas al vencer; partículas con sprites pintados, no puntos.
- **UI:** tarjetas crema con bisel de 2 px, sombra interior, brillo superior; botones con relieve y estado hundido; números grandes con contorno; íconos pintados (no SVG plano) para recursos y tropas.

### 8.4 Por qué el render actual no llega

`three-view.mjs` construye todo con **primitivas** (esferas, cilindros, cajas, conos, toros, icosaedros) sin textura: no hay `TextureLoader` ni `GLTFLoader`; 10 de los materiales son `MeshBasicMaterial` (sin iluminación), hay un `MeshToonMaterial` con rampa de 4 tonos y dos `ShaderMaterial` (viento, agua). No hay AO, ni sombras de contacto reales, ni contorno por pase, ni postproceso. El movimiento es procedural por piezas (`motion.mjs`), sin esqueleto ni animaciones autoriales. Resultado: lectura de «juguete de primitivas», colores planos sin degradado ni borde iluminado, siluetas sin detalle. Para subir de nivel hace falta **arte autoral**: concepto 2D, modelo con detalle, textura pintada, rig y animación, y un render con contorno, AO y gradación de color. El código actual sirve como banco de pruebas de rendimiento; no se parchea, se sustituye por el pipeline de abajo.

### 8.5 Pipeline real con lo que ya tenemos (sin herramientas de pago nuevas)

Restricción de Javier: «hemos gastado bastante en herramientas». Camino principal: **Blender 5.2.3** (ya instalado, `/home/jdiaz/.local/bin/blender`), **generación de imagen de Codex/Grok** (ya pagadas) y **librerías libres**.

1. **Hoja de concepto 2D por tropa/edificio** (image gen de Codex o Grok): vista frontal, 3/4 y trasera, paleta del clan, fondo plano, misma pose A. Una hoja de materiales por clan. Aprobación de Javier/Marcos sobre la hoja antes de modelar.
2. **Modelo 3D en Blender por script** (`bpy`): kit de piezas por clan (cabezas, torsos, manos, herramientas, techos, muros) modeladas una vez a mano/por script con bevel y subdivisión ligera, y **ensamblaje por script** de cada tropa desde la hoja de concepto (kitbash controlado). Un humano revisa silueta y proporciones contra la hoja.
3. **Retopo / LOD**: decimado por script a presupuesto (abajo) con LOD1 al 50 %; comprobar siluetas.
4. **Textura pintada con luz horneada**: UV por script (smart project + packing), **bake de AO y degradado vertical en Blender**, color base por material, y **detalle pintado proyectando la hoja de concepto** (image gen → proyección UV en Blender). Atlas por clan 1024², 512² por tropa.
5. **Rig y animación**: armadura simple (≤40 huesos, Rigify opcional), 6 clips por tropa escritos por script con curvas de squash/stretch y anticipación; edificios con 2–3 clips (reposo, trabajo, daño).
6. **Exportar glTF 2.0** con el exportador oficial de Blender → **glTF-Transform** (MIT): dedup, meshopt, KTX2/Basis, resample de animaciones.
7. **Three.js** (vendorizado, sin CDN en producción): `MeshToonMaterial` con textura + rampa, contorno y color grading con **pmndrs/postprocessing** (Zlib; pase de contorno + SMAA + bloom bajo), sombras de contacto horneadas en el terreno, `InstancedMesh` para decorado y `SkinnedMesh` instanciado para tropas.
8. **Validación de calidad** (§8.7) antes de aceptar cada lote.

**Límite honesto:** image-to-3D local (modelos abiertos tipo TripoSR/Hunyuan3D) necesita GPU dedicada; la NUC (Intel HD 5500) no la tiene, así que no está en el camino principal. **Opción marcada «gasto, decide Javier»:** un servicio de image-to-3D de pago (p. ej. Meshy u otro) para acelerar las 36 tropas; sin cifra de costo aquí porque no se ha cotizado. **MCP para Blender** (`ahujasid/mcp-for-blender`, MIT) existe y permitiría dirigir Blender por agente, pero **registrar un MCP requiere autorización de Javier**.

### 8.6 Presupuesto técnico para celular (cifras)

| Elemento | Triángulos | Textura | Huesos | Clips |
|---|---|---|---|---|
| Tropa común | ≤2 500 (LOD1 ≤1 200) | 512² en atlas de clan 1024² | ≤40 | 6 |
| Héroe / épico | ≤5 000 (LOD1 ≤2 500) | 1024² propia | ≤60 | 8 |
| Edificio | ≤6 000 | 1024² (atlas 2 por clan) | 0–4 | 3 |
| Tile de terreno (4×4 celdas) | ≤800 | 512² + máscara de mezcla 256² | — | — |
| Prop (árbol, roca, junco) | ≤300 | atlas región 1024² | — | viento por shader |
| **Escena** | ≤300 000 en pantalla | ≤180 MB GPU | — | ≤80 draw calls, 30 FPS mediana, p1 ≥20 |

Librerías libres propuestas (verificadas por Claudi el 28/11 en GitHub; **nada se instala aún**): `Mugen87/yuka` (MIT; IA: steering, estados, metas para la IA enemiga); `isaac-mason/navcat` (MIT; navmesh JS puro) o `isaac-mason/recast-navigation-js` (MIT; Recast en WASM) para rutas de muchas unidades; `vonWolfehaus/flow-field` (sin licencia → solo referencia de técnica para grupos grandes); `NateTheGreatt/bitECS` (MPL-2.0) si la simulación pasa de cientos de unidades; `gkjohnson/three-mesh-bvh` (MIT; raycast rápido al tocar); `pmndrs/postprocessing` (Zlib; contorno, bloom, color grading); `donmccurdy/glTF-Transform` (MIT; compresión). Three.js se vendoriza bajo `clanes/vendor/`.

### 8.7 Primeros assets (prueba vertical) y cómo se valida

**Lote 1 — Clan de Valdren para la misión 1:** Hortelano, Zanquero, Hondero de Surcos, Carretero, Salteador desesperado (enemigo); Granero Mayor, Cobertizo de Campo, Torre de Hondas; 1 tile de terreno de Edran (parcela + acequia + camino) con 4 props (huerto, cerca, carro, junco); Ovi con carrito.

**Validación de calidad (cada lote):**
1. **Captura lado a lado** a 393 px de ancho: nuestra escena junto a una captura de referencia de nivel comercial (solo para comparar acabado; la referencia no se publica). Criterio: una persona ajena identifica en 3 s qué es cada tropa y qué hace.
2. **Prueba de gris**: la escena en escala de gris; cada tropa se distingue por silueta a 24 px.
3. **Prueba de material**: 5 personas nombran madera/piedra/metal/tela/agua en capturas sin contexto; ≥4 de 5.
4. **Prueba de movimiento**: video de 10 s por tropa; se nota anticipación y squash sin cámara lenta.
5. **Presupuesto**: `glTF-Transform inspect` dentro de las cifras de §8.6; FPS en Android físico.
6. **Revisión de Javier/Marcos** en el teléfono: «¿se ve de nivel comercial?» sí/no por asset; lo que falla vuelve al paso 1 o 4.

---

## 9. Plan de construcción por etapas (con criterios de calidad comercial)

Regla: cada etapa termina con PR, CI verde, prueba en Android físico de Javier y video de 60 s. No se publica a Pages sin autorización.

### Etapa 0 — Controles + misión 1 con reto real + lote de arte 1 · 2 semanas

Máquina de gestos (§5.3), caja, orden inteligente, doble toque/mantener, grupos + Ejército + Libres, tarjeta 2×4, retratos, minimapa táctil, pips, cursor fantasma; Zanquero, Hondero, Carretero y Salteador desesperado en simulación (atacar-mover, contraataque, huida con carga); misión 1 (§6.5); HUD vertical y horizontal; pista al perder; **pipeline de arte §8.5 funcionando de punta a punta con el lote 1**; Three.js vendorizado.

Aceptación medible:
- Adulto sin instrucciones selecciona 2 Zanqueros con caja y los manda a un huerto en **≤3 toques y <4 s**; niño de 8–10 lo logra al **segundo intento**.
- Toques fallidos **<10 %** en sesión grabada de 3 min (contador en consola).
- Todo tocable **≥48 px**; blanco de unidad ≥44 px (`node --test` sobre la función de impacto).
- Misión 1: adulto novato **falla 3★ al primer intento**; niño logra 1★ en ≤3 intentos (sesión con Marcos).
- 30 FPS mediana con 40 tropas y 10 salteadores en el teléfono de Javier; p1 ≥20.
- HUD sin reconstrucción completa del DOM al cambiar selección.
- **Arte:** los 5 personajes y 3 edificios del lote 1 pasan §8.7 (lado a lado, gris, material 4/5, movimiento, presupuesto §8.6); cada tropa con **6 clips**; **1 VFX por habilidad + impacto**; texturas pintadas con AO horneado (no color plano) verificadas en el inspector.

### Etapa 1 — Núcleo de RTS completo con Valdren · 2.5 semanas

Economía con agotamiento/rebrote, construcción con sombra + Confirmar, reparación, radio, población, cola, reunión, niebla con polvo de ceniza, árbol de 3 niveles con senda, 10 tropas + 2 héroes de Valdren con tipos y habilidades, retirada/cura, IA **Brisa y Viento** (yuka para estados/metas), mapa *Era de Valdren*, victoria por centro y Contrapeso; **lote de arte 2** (resto de Valdren + 8 edificios + props de Edran).

Aceptación: escaramuza Valdren vs Valdren IA Viento dura 10–18 min y la IA gana ≥1 de 3 contra un adulto novato, siempre con causa visible en la pantalla de derrota; **200 tropas a ≥30 FPS** en el teléfono de prueba; hash determinista (`node --test`); `balance.csv` con las 12 filas por clan y prueba de ≥2 fuertes y ≥2 débiles por tropa; **arte**: 12 tropas de Valdren con 6 clips y VFX, lado a lado aprobado por Javier.

### Etapa 2 — Acto I completo (misiones 2–4) y banda de Corva · 1.5 semanas

Los 4 salteadores + remolino + campamento móvil, misiones 2–4 con estrellas, Ovi con niveles, pistas de derrota, guardado, pantalla de campaña con mapa de la Cuenca; cameos canon en briefings revisados por Claudi.

Aceptación: cada misión 1★ en Viento en ≤12 min por un probador nuevo que falla al menos una estrella; frases de ayuda en ≤2 líneas a 393 px; secuencia 1→4 en Android grabada; **arte**: enemigos y remolino con 6 clips; terreno de Edran completo (8 tiles) pasa lado a lado.

### Etapa 3 — Brumak + Acto II + IA Tormenta · 2.5 semanas

Roster Brumak (Losa Andante con transporte), misiones 5–8, Tormenta, mapa *Cantera de Brumak*, aliados felaryn (IA) con 2 tropas de cameo; **lote de arte 3** (Brumak + Korven + Hoshai de fondo).

Aceptación: espejo Valdren vs Brumak IA contra IA 20 partidas (5, 10, 15 min) con victoria 40–60 % por lado (sin render); misión 8 dura 10–15 min y el giro se ve en escena de 20 s; **arte**: Brumak 12 tropas + 8 edificios aprobados; dravak reconocibles como «bajos, compactos, con placas» sin leer texto (prueba 4/5).

### Etapa 4 — Narevia + Acto III + Ceniza · 2.5 semanas

Roster Narevia con pulsos de agua, Barcaza, misiones 9–12 con aliados IA (incluida la banda de Corva), nivel Ceniza, mapa *Juncal de Narevia*, final con cameo lejano y Clan del Camino; **lote de arte 4** (Narevia + Lethra + Plaza de Rutas + Mirador).

Aceptación: 3 clanes en espejo 40–60 %; misión 12 con 1★ en Viento por 3 de 3 probadores en ≤3 intentos; sin pérdida de progreso al cerrar la app; **arte**: 36 tropas, 24 edificios, 4 regiones; agua con espuma y reflejo aprobada lado a lado.

### Etapa 5 — Desafíos, audio, pulido y QA · 1.5 semanas

4 desafíos, 3 temas musicales originales con capas, efectos, voces opcionales, accesibilidad (daltonismo, movimiento reducido, mano izquierda), PWA offline, revisión humana de arte y textos con Claudi (canon) y Javier (producto).

Aceptación: lista de accesibilidad del GDD §12; sesión de 30 min con Marcos y un amigo sin ayuda; carga en frío <5 s en 4G; **tamaño total <60 MB** con KTX2; cero nombres reservados visibles.

### Orden y tiempo total

Etapas 0→5 en secuencia: ~12.5 semanas con una programadora principal más una agente de arte (hojas de concepto, scripts de Blender). Los rosters de Brumak y Narevia (etapas 3 y 4) se paralelizan con una tercera agente desde la etapa 2 si el arquitecto reparte archivos sin solaparse (`content/` y `balance.csv` por clan; `assets/models/<clan>/`).

---

## 10. Decisiones que debe tomar Javier

1. **Marco narrativo:** aprobar que «Guerra de Clanes» sea el nombre infantil de las Pruebas de Rutas (escaramuza) y que la campaña sea el año del Viento de Ceniza contra salteadores y remolinos, sin guerra entre pueblos [propuesta]; Claudi valida contra el canon.
2. **Clanes jugables:** Valdren, Brumak y Narevia primero; Khariel y Velmora como aliados ahora y jugables después.
3. **Antagonista:** Corva la Negociante y la banda (sobre los salteadores canon), con final de integración como Clan del Camino; cameo lejano de un dragón Aethelgard sí/no.
4. **Recursos:** renombrar Brote/Prisma a Carga/Cuarzo (misma mecánica).
5. **Tropas vencidas:** se van en estrellas y **no** regresan (pérdida real). El GDD decía lo contrario.
6. **Gesto principal:** un dedo = caja y dos dedos = cámara (recomendado) o al revés; probar 5 minutos con Marcos.
7. **Misión 1:** reemplazar «Semillas al alba» por «La acequia seca» (se pierde el guardado v2, que solo tiene esa misión).
8. **Roster:** 10 comunes + 2 héroes por clan con los nombres de §4.4; nuevas filas en `balance.csv`.
9. **Gastos opcionales:** servicio image-to-3D de pago (sin cotizar aquí) sí/no; registrar MCP de Blender sí/no. El camino principal no los necesita.
10. **Alcance autorizado:** la nota del 28/11 en ENTREGAS_CAMPAÑA.md limita el trabajo a la misión 1 en Android. Este plan propone que la etapa 0 **sea** esa misión 1 (controles nuevos, reto real, lote de arte 1) y pide autorización explícita para las etapas 1–5.

### Decisiones tomadas (Javier, 28/11/2026)

- Misión 1 = «La acequia seca» (reemplaza a «Semillas al alba»).
- Autorizadas las etapas 1, 2 y 3; la etapa 0 se ejecuta como base. Etapas 4 y 5 pendientes de autorización.
- Gesto principal: **arrastrar con un dedo = caja para agarrar tropas** (elección de Marcos); la cámara se mueve con dos dedos.
- Historia, nombres y canon: los valida Claudi como directora de Vaisgard; todo lo nuevo sigue marcado «propuesta, no canon» hasta su revisión.
- Estilo de arte aprobado: conceptos 2D v2 (`entregas/equipo/clanes/concepto-2d/concepto-1..4.png` y `felaryn-1..2.png`). Proporciones heroicas de estrategia móvil, sin chibi ni anime; guerreros de campo rudos y gastados, nada de caballeros de armadura brillante; Felaryn como montañeses felinos, sin estética japonesa. Los modelos 3D se construyen para parecerse a estas hojas.
