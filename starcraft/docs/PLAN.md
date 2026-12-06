# StarCraft TMG — guía y árbitro para jugar en familia

Fecha: 29/11/2026. Autora: Claudi (arquitecta). Estado: **plan aprobado; etapa 1 implementada localmente por Codi, pendiente de revisión e integración por Claudi**.
Encargo de Javier: «una aplicación que me vaya guiando paso a paso en el juego», dentro de Marcos y Matías Game Lab, en la que «nos conectemos los dos y cada uno ponga su lado» y que «sirva como árbitro o me conteste dudas». Regla del encargo: **no inventar reglas ni datos**; reunir, citar y consolidar lo que ya existe.

Antecedentes: nota de Conocimiento `06-Proyectos/StarCraft-TMG-Arsenal-familiar.md` (expo, compra del starter, herramientas revisadas).

## 1. El juego

- **StarCraft: Tabletop Miniatures Game (TMG)**, de Archon Studio bajo licencia de Blizzard. No es el videojuego ni el *StarCraft: The Board Game* antiguo.
- Starter de la familia: **Terran contra Zerg**. El encargo del 29/11/2026 confirma los perfiles del 2P Starter Set mediante el manual de montaje oficial; selección y fuentes en [`../data/README.md`](../data/README.md).
- Cada ronda tiene cuatro fases: **Movimiento, Asalto, Combate y Puntuación y limpieza**, confirmadas en el inicio rápido oficial, p. 6–8, y Part 8.1 del reglamento.

## 2. Fuentes y qué tomamos de cada una

| Fuente | Qué contiene | Licencia o permiso | Uso en nuestra app |
|---|---|---|---|
| [Descargas oficiales](https://starcraft-tmg.com/es/downloads) | Reglamento `StarCraft-TMG_EN`, inicio rápido `StarCraft-TMG-Quick-Start-Rules_EN`, FAQ, juego organizado, tabla de costes 10.2026, changelog, hojas de cartas por oleada, `StarCraft-2P-Starter-Set-FE_EN` | Descarga gratuita; texto © Blizzard/Archon. Solo en inglés | **Autoridad final.** Traducimos y citamos sección y versión. El reglamento traducido completo no va en la página pública (ver §5). |
| [SCTMG Data Disc API](https://sctmgdatadisc.com/api/v1/index.json) ([repo](https://github.com/ZariasKobold/sctmg-data-disc), [API.md](https://github.com/zariaskobold/sctmg-data-disc/blob/main/API.md)) | JSON estático: 59 unidades, 59 cartas (facción, tácticas, creep), 7 misiones, 14 despliegues, escalas, glosario de 120 términos. Campos por unidad: `stats`, `abilities`, `weapons`, `upgrades`, `compositions`, `base`, `armySlot`… Versión de datos `67b4011ab183`, costes 09.10.2026, cartas oleadas 1–3 v1.09.26 | **Permitido** para uso no comercial con el aviso `meta.legal` visible y crédito | **Fuente de datos de unidades y cartas.** Copia local versionada (no dependemos de su servidor en partida). |
| [Command Center oficial](https://sc.starcraft-tmg.com/) | App oficial beta v1.4: reglas, cartas, constructor, dados, checker, mapas | Oficial, en inglés | Contraste cuando Data Disc y el PDF no coincidan. |
| [TMGCraft](https://www.tmgcraft.com/es/) | Guía en español por lecciones (00 «Cómo se juega» a 16 «Referencia rápida»), simulador de partida | Sin licencia publicada | **Solo comparación** de redacción en español. No copiamos texto. |
| [TMG Command](https://github.com/talh25/tmg-command) | Web app: rastreador de partida con anunciador de rondas y fases, reglas con buscador (`rules.json` generado del reglamento) | Sin licencia | **Solo referencia de diseño.** No copiamos código ni `rules.json`. |
| [TMG Command Sheet](https://github.com/wchavis/tmg-command-sheet) | Habilidades y armas ordenadas por fase (Movement, Assault, Combat, Scoring, Always on) | Sin licencia | Idea de presentación «qué puedo hacer en esta fase». |
| [SC TMG IA Compañero](https://apps.apple.com/mx/app/sc-tmg-ia-compa%C3%B1ero/id6809428019) | Lista acciones legales en cada momento, modo «Aprender a jugar», bot con consejos | iOS, de pago o gratuita no verificado | Referencia del comportamiento que buscamos; no hay versión Android. |
| [SC-TMG-Companion](https://github.com/xCriticalStrikex/SC-TMG-Companion) | APK Android 617 MB con guía de rondas y sonidos | Sin licencia | No se usa. |

Regla de copia: **solo** copiamos datos donde hay permiso explícito (Data Disc) y textos oficiales para uso privado citado. Lo que no tiene licencia se mira, no se copia.

## 3. Qué hace la app

1. **Partida compartida en dos celulares.** Javier abre una partida y recibe un código; Marcos entra con el código. Cada uno elige su lado (Terran o Zerg) y ve su ejército; los dos ven la misma ronda, fase, jugador activo, Supply y puntos. (Data Disc ya prueba que esto funciona con código de partida.)
2. **Guía paso a paso.** En cada fase muestra a quién le toca, qué unidades pueden actuar, qué acciones tiene cada una en esa fase y qué falta para pasar de fase. Botón «Siguiente paso».
3. **Cartas digitales sencillas.** Ficha por unidad con stats, armas y habilidades en español, generada de los datos de Data Disc. Sin arte de alta calidad.
4. **Árbitro calculador (sin IA).** Lo que se puede calcular con reglas: tiradas, impactos, daño, Supply, puntos de misión. Muestra la regla aplicada con su cita.
5. **Árbitro de dudas (con IA de OpenAI).** Pregunta libre en español («¿mi Marine puede disparar si ya se movió?»). Responde **solo** con base en los fragmentos del reglamento, FAQ y cartas que le pasamos, cita sección y versión, y dice «no está claro, decidan entre ustedes» cuando el texto no alcanza. Nunca inventa una regla.
6. **Registro de la partida** por ronda y fase, para repasar después.

## 4. Arquitectura propuesta

- **Página** `starcraft/` del Game Lab: HTML, CSS y JS sin compilación, como el resto del Game Lab; instalable en el celular.
- **Datos**: `starcraft/data/` con la copia de Data Disc (`units.json`, `cards.json`, `missions.json`, `deployments.json`, `scales.json`, `glossary.json`) + traducción al español en un archivo aparte, y el aviso `meta.legal` visible en la app.
- **Partida compartida y árbitro de dudas**: un servicio pequeño en la Raspberry (o el NUC) que guarda el estado de la partida y llama a OpenAI. La **clave de OpenAI vive solo en ese servidor**, nunca en la página pública. El reglamento traducido completo vive también ahí, no en GitHub.
- **Modelo de OpenAI**: uno barato (`gpt-5-mini` o el que use hoy Glamping, a confirmar) con búsqueda por fragmentos del reglamento (recuperar las secciones relevantes y mandar solo esas).

## 5. Riesgos y decisiones

| Tema | Riesgo | Propuesta |
|---|---|---|
| Texto oficial en página pública | El Game Lab se publica en GitHub Pages. El reglamento completo traducido sería redistribuir material © Blizzard/Archon | Datos de Data Disc sí (tienen permiso no comercial). Reglamento completo solo en el servidor de la casa |
| Saldo de OpenAI compartido con el bot de Glamping | Si el juego gasta de más, el bot de clientes se queda sin saldo | Límite diario de preguntas y de gasto en el servidor del juego; medir costo por pregunta antes de abrirlo a Marcos. Clave separada o proyecto separado en OpenAI si Javier lo prefiere |
| Datos de Data Disc desactualizados | Cambian costes o cartas | Guardar `dataVersion` y avisar cuando cambie; contrastar con PDF oficial |
| Exactitud del árbitro IA | Respuestas confiadas pero erróneas | Siempre citar; si no hay cita, no responder como regla |

## 6. Etapas

| Etapa | Entrega | Prueba de cierre |
|---|---|---|
| 1 | Datos locales (Data Disc) + fichas en español de las unidades del starter + guía de fases para una sola pantalla | Javier y Marcos juegan una ronda siguiendo la guía |
| 2 | Partida compartida en dos celulares con código | Cada uno en su celular, misma ronda y fase en ambos |
| 3 | Árbitro calculador (dados, daño, puntos) con citas | Casos del reglamento reproducidos |
| 4 | Árbitro de dudas con OpenAI, límite de gasto | 20 preguntas reales con cita correcta; costo medido |

## 7. Pendiente de Javier

1. Resuelto para etapa 1: unidades confirmadas por el encargo del 29/11/2026 y el manual oficial de montaje. No se necesita foto para esta selección.
2. Confirmar que el reglamento completo traducido viva solo en el servidor de la casa.
3. Límite de gasto mensual para el árbitro con OpenAI y si usa la misma clave que Glamping o una aparte.

## 8. Entrega local de etapa 1 (Codi, 29/11/2026)

Implementación y uso en [`../README.md`](../README.md). Contadores manuales, una pantalla, sin servicio ni publicación. Discrepancias y citas dudosas en [`../data/README.md`](../data/README.md). Informe de revisión: `/home/jdiaz/proyectos/entregas/equipo/starcraft/etapa1-codex.md`. El sandbox impide escribir el índice Git: los cambios quedan sin commit para Claudi. Etapas 2–4 no implementadas.

## Más unidades y Protoss (decisión de Javier, 30/11/2026)

«Aunque en este momento no tengamos los otros Terran, Zerg y los Protoss, en algún momento sí… No lo agregues todavía.»
- Hoy la app solo muestra el 2P Starter Set (`STARTER_IDS` en `game.mjs`).
- Todo lo nuevo se escribe **por datos**: unidades, cartas y textos salen de los JSON de Data Disc (59 unidades de las tres razas, oleadas 1–4) y de `es.json`, nunca escritos a mano por unidad. Así, sumar unidades será agregar sus IDs a una lista de colección y su traducción.
- Pendiente para cuando lleguen: lista «Mi colección» (qué cajas tiene la familia), Protoss como tercera facción (Shield, Psionic Energy y sus reglas propias), retratos propios por unidad.
