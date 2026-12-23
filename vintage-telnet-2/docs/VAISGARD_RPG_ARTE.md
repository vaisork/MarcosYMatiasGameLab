# Vaisgard RPG: entrega de arte #731 — 2026-10-17

Base de trabajo: `origin/main` 327da044c02aaaca556c7620d67e6a33d7f576d7.
Rama: `codex/vaisgard-rpg-arte`. Cambios sin commit, publicación ni despliegue.

## Inventario propio

Generado mediante la herramienta integrada imagegen; sin dependencias nuevas.
PNG RGBA para actores, WebP RGB para fondos; los hashes corresponden a los archivos finales.
El identificador de cada fondo coincide con la sala real; `edran_battle` es sólo presentación.
`lina` representa `edran_lina`; `espinajo` y `espinajo-battle`, `espinajo_rastrojo`.
`avatar` representa al jugador como figura de presentación del piloto, sin añadir canon de especie/clase.

| asset_id / archivo en client-rpg | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/edran_acequia.webp` | 1280×960 | 248218 | `89f97792302ce1622bf6dcaaaf1882468a9775da2838a6579196e2d26da53417` |
| `backgrounds/edran_battle.webp` | 1280×960 | 231376 | `0956b0508983dd2bf602d6194cd3773b690c50bb1ce111437cf2d15908fc066b` |
| `backgrounds/edran_salida_huertos.webp` | 1280×960 | 236104 | `3cf82de4ecf1c18e8ab36a32684dcd4a13d59d720631705153d88bfa06858d6e` |
| `backgrounds/edran_surcos.webp` | 1280×960 | 230340 | `118945e9545ea902d8f09e9e92bb43bd7e26c9dc259c1dd2526caf4ca082762c` |
| `sprites/avatar.png` | 192×384 | 101921 | `2b302dce0d1b492909bf8025b24df9a95166462c40d6b6bd05ca708a7d2ca0ef` |
| `sprites/lina.png` | 192×384 | 96149 | `eb0723ec96be3093847c5aff817885f24e3bc15e9bf3588d0be8c5f6e71a22eb` |
| `sprites/espinajo.png` | 48×48 | 5313 | `26bf59af8cfa729d0442361b9206fdf877f1c31f26d093a0f4dbf626e76e6bcd` |
| `sprites/espinajo-battle.png` | 192×192 | 75222 | `fd0ff04305c8243ad22280b76f76767d44ea1cfefc8657935f17b93a9ea26074` |

## Decisiones y briefs finales

Pixel art moderno de vista superior 3/4, textura rica, luz cálida superior izquierda,
materiales de madera, piedra y tierra, verdes oliva y ocres acordes con las referencias
anime de Edran. Composición sobre cuadrícula 20×15, sin horizonte ni actores pintados
sobre el fondo. Huertos con cercas bajas y verduras; acequia con agua turquesa, losa
ancha de piedra y hojas junto a la abertura; surcos cosechados de tallos bajos. El fondo
de batalla usa perspectiva profunda del mismo campo, sin plataformas geométricas.

Avatar: pelo castaño, túnica azul petróleo, bufanda ocre, mochila y botas de cuero.
Lina: pelo recogido, blusa crema, chaleco teja y falda oliva. Espinajo: cuadrúpedo
compacto marrón con defensa de espinas de rastrojo, mirada ámbar, sin rasgos humanoides.
Sprites originales normalizados por celda, pie común y transparencia; poses laterales
reflejadas cuando la generación miraba al sentido opuesto. Avatar y Lina tienen tres
poses por dirección; Lina permanece en la posición de escena definida, sin añadir IA.

Las colisiones de la acequia incluyen el agua y ambas orillas (columnas 13–16), salvo
la losa (filas 6–7). Cercas exteriores y aperturas mantienen todas las salidas accesibles;
la abertura superior del huerto se representa también en colisión, sin añadir una salida.
Los ids y posiciones explícitas de spawn, NPC y criaturas, y rectángulos de salida,
se conservan. La posición visual de reserva de criaturas sin marca de escena pasa de
columna 14 a 12, para evitar el agua; no cambia presencia ni acciones del servidor.
La capa `foreground` está implementada y probada; estas tres salas no necesitan capas altas.
Los tiles CC0 existentes se conservan para salas genéricas y fallback (ver CREDITOS.md).

## Validación

- Suite solicitada: 313 pruebas en 132,184 s, OK, una omitida.
- `node scripts/check-rpg-client.mjs`: OK, incluidas orden de fondo/actores/frente,
  celdas 64×96, fallback de 300 tiles y restricción de rutas.
- `npm run check:client`, `node --check client-rpg/rpg.js`, `git diff --check`: OK.
- Pruebas de escenas: conversión Tiled de ida/vuelta preserva ambos campos;
  recorrido de celdas confirma acceso a salidas, spawns y posiciones explícitas.
- QA con `codex-browser`, servidor desechable `scripts/qa-rpg-battle.py`, sin datos reales:
  tres salas y batalla, escritorio 1366×768 y móvil 390×844; ocho capturas revisadas.
  Movimiento sobre la acequia: fila 5 se detiene en x=12,764; fila 7 cruza hasta x=17,78.
  Chrome reportó la pestaña oculta durante parte de la revisión: se llamó a `draw`
  explícitamente en QA para inspeccionar el render y simular los pasos, sin cambiar el cliente.

## Entrega externa y límites

El sandbox sólo permite escribir en este worktree y `/tmp`; no permite la carpeta
`/home/jdiaz/proyectos/entregas/equipo/`. Capturas y hoja 3D se preparan en
`/tmp/vaisgard-rpg-delivery/`, fuera del repositorio. El traslado a la ruta solicitada
queda pendiente para el arquitecto: `bash /tmp/vaisgard-rpg-delivery/entregar.sh`.
El script conserva archivos existentes (`cp -n`); revisar colisiones de nombres si las hubiera.

`impresion-3d/vaisgard-rpg-avatar/`: turnaround anime de frente/perfil izquierdo/espalda/
tres cuartos, mismo vestuario y colores, ojos verde azulado, formas gruesas, fondo blanco,
sin texto ni sombras proyectadas; además cuatro vistas individuales de 1024×1024.
La hoja es una referencia para modelado, no un modelo 3D validado para fabricación.

No se probó hardware Raspberry ni producción. La interfaz de escritorio conserva el
scroll previo para controles de combate bajo el pliegue de 768 px; no se modificó CSS.
No se tocaron motor, contenido, cliente MUD, portal, Senku ni VT1. Próximo consumidor:
arquitecto/Javier, revisión visual, traslado externo y commit; sin autorización de push/deploy.

El Salteador veterano que puede ofrecer la partida aislada conserva el símbolo `?`
del piloto: no se creó arte para criaturas fuera del Espinajo encargado.

## Edran Campos 01 — 2026-10-17

Extensión del piloto con seis salas: estanque, lindero, parcela vieja, zanja seca, hondonada húmeda y sauces. Canon: `content/regions/edran.json` de `8b62492`; referencias visuales: `client/art/places/<id>-anime-v1.webp`. Fondos originales generados con imagegen integrado, sin actores incorporados, conservando vista superior 3/4, luz superior izquierda y paleta oliva/ocre. Geometría final y QA en [RPG_EDRAN_CAMPOS_01.md](RPG_EDRAN_CAMPOS_01.md).

| Archivo en client-rpg | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/edran_bajo_humedo.webp` | 1280×960 | 213612 | `6772468ee5eda6751e2f6169d0eeec14e3ab1d8b5566bc2b3695b1f074afaea7` |
| `backgrounds/edran_estanque.webp` | 1280×960 | 232790 | `ed7c455c359a128448f1cffde5d913f6d8eeb150a4c0e2dd6c2d77adfd0113e2` |
| `backgrounds/edran_lindero.webp` | 1280×960 | 244538 | `db60b0f964dfed7ed9f8de3042603492f825ba7bed1dfb73da4b3692dd419c0d` |
| `backgrounds/edran_parcela_vieja.webp` | 1280×960 | 239454 | `9904cea70697b7001fef037979274d5c9a4257d52245d004ab37e43b3d53beb7` |
| `backgrounds/edran_sauces.webp` | 1280×960 | 223154 | `03d62a347ffa25af62c1b6408098d6c475e8f7ea35541c088237de9a4bc3f89c` |
| `backgrounds/edran_zanja_antigua.webp` | 1280×960 | 218482 | `57f0dcaf3c5d6ef3f4d115da894a228fbe4161fe4ea08aa89acd9108ab9f8dcc` |
| `sprites/cornalomo-battle.png` | 192×192 | 32339 | `cd74bfb8306fcdb96f12e075c6aa95b5010ca92490b5c48267a6fe704077ad5b` |
| `sprites/cornalomo.png` | 48×48 | 2052 | `ad76e92d98400491fd02de8d4d28bd9156ad763d9ad89a700b81499238eba4cb` |
| `sprites/mordelinde-battle.png` | 192×192 | 29486 | `7ec90eb3ec9554b05b2e6fccac0b5b611aa64d9bf37fdcd5488b4c0e72432851` |
| `sprites/mordelinde.png` | 48×48 | 1707 | `772a2f82304a602e79789c603010c83cbfb17a0ed31ef9c77cb4c91f0afa8b63` |
| `sprites/salteador-battle.png` | 192×192 | 30917 | `35e8a5fe3210461ec98b381744c7ae3fac4d87fad9f27506bb0a914d2bfd04ad` |
| `sprites/salteador.png` | 48×48 | 1728 | `dc704f3f2f7cc62cc26f12ca3bfdbe505b8ef4e248c9761baec24b2634d913aa` |

Mordelinde y Cornalomo conservan la anatomía de sus referencias de bestiario MUD. La salteadora sigue la descripción específica de `salteador_veterano` en `content/world.json`: mujer de pelo gris con cota cuidada y espada corta; la ilustración MUD genérica de un forajido varón con garrote no representa esa descripción. No se modifica el canon ni la referencia MUD.

Los atlas originales tienen dos vistas con transparencia real: mapa superior y batalla 3/4. Se separan y normalizan a PNG RGBA de 48×48 y 192×192, respectivamente. El cliente asigna arte a los cuatro IDs conocidos y mantiene el símbolo de reserva para criaturas sin sprite. La existencia del arte no revela ninguna criatura: su presencia procede únicamente de las acciones o el combate del snapshot. No se añaden NPC, acciones, recompensas, fórmulas ni balance.

## Piloto de nueva dirección visual — 2026-10-17

Las tres referencias conceptuales de Javier sustituyen el objetivo visual anterior por fantasía luminosa con interfaz azul y oro. `client-rpg/PRODUCT.md` y `DESIGN.md` documentan el alcance. Los fondos `ui_title.webp` (vertical) y `ui_title_wide.webp` (horizontal) representan una vista ilustrativa rural de Edran; `ui_battle.webp` es un claro de bosque sin actores. Son imágenes originales de imagegen, sin texto o controles incorporados. No definen salas, edificios o mecánicas nuevas. Se conserva la relación de aspecto; el recorte depende del viewport. Estas láminas de interfaz se cargan de forma independiente de los fondos navegables de sala, cuyo límite sigue siendo250000 bytes.

`sprites/avatar-battle.png` añade una pose de combate de512×512 con transparencia real: conserva pelo castaño, túnica azul petróleo, mangas crema, bufanda ocre, mochila, guantes y botas marrones. No añade arma o equipo. La referencia anime de impresión3D asociada sigue fuera del repositorio en `entregas/equipo/impresion-3d/vaisgard-rpg-avatar/vaisgard-rpg-avatar-3d-turnaround.png`, con sus cuatro vistas individuales. La hoja existente se utilizó expresamente para preservar identidad y vestuario de esta pose.

Los prompts exactos y originales se conservan en `entregas/equipo/rpg-visual-piloto/arte/`. El PNG incluye el prompt en metadatos; cada WebP incluye sidecar de procedencia `.webp.json`. La tipografía de títulos es Cinzel, obtenida del repositorio oficial Google Fonts y alojada localmente en `client-rpg/fonts/cinzel.ttf`; su licencia SIL OFL acompaña el archivo en `fonts/OFL.txt`. No se requieren fuentes o scripts remotos en ejecución.

La generación de arte no prueba la interfaz: los resultados de integración y QA se documentarán con la entrega del piloto, sin atribuirle las pruebas de la base anterior.

El marco `sprites/ui-frame.png` es un borde ornamental original con transparencia, reutilizado mediante nine-slice. El piloto añade aproximadamente1,6MB de recursos de ejecución y1,4MB de capturas documentales. Resultados y límites de pruebas: [RPG_VISUAL_PILOTO.md](RPG_VISUAL_PILOTO.md).
## Valdren01 — candidato integrado, 2026-10-18

Seis fondos originales de plaza, huertos, graneros, patio de carros, cobertizo y pozo se preparan para integración. Conservan las referencias de lugares del cliente MUD, reinterpretadas en vista superior3/4, sin actores incorporados. Todos1280×960 y≤250000bytes, cuadrícula visual640×480 ampliada2×, compresión WebP ajustada por archivo. Prompts exactos y originales externos en `entregas/equipo/rpg-valdren-01/arte/`; sidecars de procedencia acompañan los WebP.

El único NPC del lote es `edran_bren`, cuidador de carros del cobertizo. `sprites/bren.png` es una hoja192×384 RGBA con12celdas64×96 y cuatro direcciones; gorra oscura, mangas crema y delantal de trabajo marrón distinguen su interpretación visual del avatar y Lina. No añade datos de personaje, armas, acciones, actividades o recompensas. No representa jugador, Vaisork o Númen y no requiere nueva hoja de impresión3D.

Huertos recibió una edición nativa para añadir el espantapájaros descrito en el canon dentro de su parcela cerrada, conservando caminos y salidas. El fondo final pesa248088bytes y su sidecar conserva el prompt de edición. Escenas, Tiled y mapeo de Bren están integrados localmente sobre el piloto7226843. Recorridos, capturas, pruebas y límites en [RPG_VALDREN_01.md](RPG_VALDREN_01.md). No constituye integración a main o despliegue; el piloto PR742 y esta iteración siguen sujetos al OK del propietario.

## Valdren02 — candidato integrado, 2026-10-18

Seis fondos originales para calle de la fragua, casa de semillas, comedor, casa de cuidados, fragua y patio de ropa. Canon de content/regions/edran.json sin cambios desde8b62492; referenciasMUD de client/art/places/ correspondientes. Vista superior3/4, sin actores pintados; fondos normalizados640×480 ampliados2× y WebP≤250000bytes. Casa de cuidados corrigió una puerta sur ajena al canon; comedor conserva tazas invertidas. Prompts exactos y originales en entregas/equipo/rpg-valdren-02/arte/, sidecars junto a losWebP.

Daro y Elva preservan su aspecto de las ilustracionesMUD: herrero de pelo/barba castaños y delantal de cuero; anfitriona de pañuelo crema y vestido ciruela. Iria y Sena carecen de retrato fijo: trenza cobriza/vestido salvia y moño oscuro/vestido azul son interpretaciones visuales de sus roles, sin añadir datos canónicos. SonNPC, no jugadores/Vaisork/Númenes. Hojas transparentes192×384,12frames64×96, cuatrodirecciones; corregidas dosposes invertidas deElva. El cliente presenta soloNPCqueofreceelestadoautoridativo; no nuevas acciones/mecánicas.

| Recurso en client-rpg | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/valdren_calle_alta.webp` | 1280×960 | 249002 | `be24fdc2d3d8eb1b19889fa503927298efdce768f827df33040cb8c834358ebf` |
| `backgrounds/valdren_casa_semillas.webp` | 1280×960 | 244878 | `dfda1462dc8f283e8b3021746e4d1655b43f5f7ef0c8f0ce1df629d1cc79c5ff` |
| `backgrounds/valdren_comedor.webp` | 1280×960 | 249600 | `a1aa4aefae439dbf9d43db4aceee1d76e05ff6a504bec2a88d0347dfea5eea96` |
| `backgrounds/valdren_cuidado.webp` | 1280×960 | 248840 | `494f8b3264d8b847dbea3a57d542bbc999800a4e47f4e41da2d944e7e313ba1d` |
| `backgrounds/valdren_fragua.webp` | 1280×960 | 249388 | `7d7e9d0eb0b27ae63e6240d1f1de990822ccaa5587a9c14c45f5f2853e86ec82` |
| `backgrounds/valdren_patio_ropa.webp` | 1280×960 | 246912 | `c99f8b61c358365070dd894b20653e87030eaaae3826714b00ff18b59ba0b0fb` |
| `sprites/daro.png` | 192×384 | 102731 | `7b1bd4147004c3adc72c362a66c93c313e62b41c276c1ff399774b4f5aad61f1` |
| `sprites/elva.png` | 192×384 | 98306 | `9be13bcf7f6dc1028fc7f5f19c77f8a6d040200da40833d10bce3b85e2796d6f` |
| `sprites/iria.png` | 192×384 | 105184 | `8ea08b73ce322644cce5ca380bacc5fabfaf1e519b83969715b51bebb50ad132` |
| `sprites/sena.png` | 192×384 | 103053 | `592b020ea043d8788905033e7719e0470060ba496dbccad3790682025f7cc5fd` |

Las seis escenas y sus fuentesTiled están integradas en el candidato. La revisión corrigió obstáculos omitidos, el ramal curvo O y la puerta interior E; las posiciones deNPC evitan solapes con el relato. Las12capturas finales recibieron revisión visual favorable, con lienzo dimensionado explícitamente durante QA de pestaña oculta. Resultados y límites en [RPG_VALDREN_02.md](RPG_VALDREN_02.md). No constituye integración a main ni despliegue.

## Caminos de Edran01 — recursos preparados, 2026-10-18

Seis fondos originales para senda de regreso, arboleda, cobertizo de estacas, camino de carros, refugio y era. Referencias client/art/places/<id>-anime-v1.webp y canoncontent sin cambios desdee679761. Se conservan curvaU de senda, tresárboles de arboleda, estacas con medidas (sin dibujos secretos), dosrodadas de carros, refugio de dosbancos y era de tierra firme. Era corrigió el ramalO que gira alS. Sin actores incorporados; fondos640×480 ampliados2× y WebP≤250000bytes. Prompts/originales externos entregas/equipo/rpg-edran-caminos-01/arte/, sidecars junto aWebP.

Forajido y Negociante añaden mapa48×48 y batalla192×192 transparentes. El primero conserva persona de capaocre/palocorto de referenciaMUD. La negociante sigue su descripción propia: mujerjoven,sonrisa,cuchillocorto ybolsallena; la referenciaMUDgenérica masculina compartida encontent no representa su identidad. No se modifica esa referencia ni el canon. La veterana gris conserva sus sprites previos. Son adversarios canónicos, no nuevos jugadores/Vaisork/Númenes. Dosvistas originales se recortan por hueco transparente, normalizan proporciones sin deformar ni repintar; boundingbox ignora alfa≤32 solo al elegir el recorte porque originales tenían píxeles casiinvisibles dispersos. Se conserva alfa original dentro de recorte. Solo snapshotofrecido/combate lospresenta.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/edran_sendero_regreso.webp` | 1280×960 | 248476 | `b202d3265871abd9d3a64b1997fb6ac863988663f15ff492e23fbca64f4ff7a5` |
| `backgrounds/edran_arboleda.webp` | 1280×960 | 249664 | `3ce9b6e8c29976e53b8ae2d3db99ff7a197099927befa742b887b625bc2815a2` |
| `backgrounds/edran_cobertizo_campo.webp` | 1280×960 | 242684 | `b44b87ce7484a5abb8e29fa7fd0ed8a08bcd84991839ef0e2a6d159e2c3eb2fa` |
| `backgrounds/edran_camino_carros.webp` | 1280×960 | 249602 | `d97b9dd412f70f64eb9f459ac661cea0b96d88c316c94b03689ecc6282f329a4` |
| `backgrounds/edran_reparo.webp` | 1280×960 | 249710 | `4e82ff2b64cb5afd80624678f0118d032698ec9c751fb3d8950a5636b4418de9` |
| `backgrounds/edran_era.webp` | 1280×960 | 248148 | `5e64d8c8a1e524a3e8826d6a484c315664743cd3f24b6412064a60f8dcbf4468` |
| `sprites/forajido.png` | 48×48 | 5216 | `87ecec366cdf9825c5658782546064abba46d5bf2fd922524532c14a04e3a0e1` |
| `sprites/forajido-battle.png` | 192×192 | 45363 | `b3dfea8284db888ecc423876a24a7dcbb6d4fb1ab83aa37573c0e647b42137a0` |
| `sprites/negociante.png` | 48×48 | 5035 | `def093583b390389574b10f2d227ffb57fec9160cc0d20478f5757437f9d23cd` |
| `sprites/negociante-battle.png` | 192×192 | 42369 | `eda8d4157fc1949fe90bbf84d1dc31c70a538e3fc084fc388e96bbe69c7f4743` |

Recursos, mapeo, seis escenas y sus Tiled incorporados al candidato. Navegación y capturas móvil/escritorio verificadas; la negociante se situó en(9,9) para evitar el relato en escritorio. Resultados y límites en [RPG_EDRAN_CAMINOS_01.md](RPG_EDRAN_CAMINOS_01.md). No constituye integración a main ni despliegue.


## Canal de Edran01 — candidato, 2026-10-19

Seis fondos de sala, una variante de la repisa con caja y un fondo interior de combate; dos atlas propios para Nela y Oren. Canon verificado contra la base029bcf8 sin cambios de contenido. Fondos originales de imagegen, reducidos a640×480 y ampliados por vecino más cercano a1280×960, WebP de hasta250000bytes. El fondo de combate ajusta mecánicamente el encuadre a4:3 antes del escalado. Los atlas se normalizan a192×384, doce cuadros de64×96, con escala uniforme por personaje y recortes por cuadro para conservar las proporciones y todas las extremidades. El alfa solo se analiza para elegir recortes; los píxeles originales no se repintan ni se aplica umbral al archivo final.

Nela conserva botas embarradas y tablilla de madera; Oren, ropa de viajero, cordones gastados y venda limpia. Son NPC canónicos, no jugadores/Vaisork/Númenes: no requieren nuevas hojas3D. Los fondos no incluyen actores ni revelan el conducto/anillo ocultos de la repisa. La compuerta conserva una posición para el forajido ya existente, solo visible mediante snapshot.

La repisa base está vacía. La variante con caja se elige mediante background_actions cuando snapshot.actions contiene edran_recoger_caja, incluso si está deshabilitada; al desaparecer esa acción se vuelve al fondo vacío. Selector compartido por escena y minimapa, con fallback durante carga. No crea estado, reglas ni recompensas nuevas.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/edran_canal_entrada.webp` | 1280×960 | 205900 | `211b33f771c0b71cd6a93c38363787b81719b3bd1a023275007e027237b55c8a` |
| `backgrounds/edran_canal_herramientas.webp` | 1280×960 | 236848 | `742c36191289a3661779165827067f4a27e62b14fa4f09c7f64c1a352c3c9191` |
| `backgrounds/edran_canal_bifurcacion.webp` | 1280×960 | 242890 | `ebd10479988d334c9064fd721a2f2fd82b59a42ca5bc867157e58ecd8840c7bc` |
| `backgrounds/edran_canal_refugio.webp` | 1280×960 | 240082 | `afd065ef99add2798182b6b79917f24adb7f9feaa527059acd6bd7e14356d84f` |
| `backgrounds/edran_canal_compuerta.webp` | 1280×960 | 183106 | `47991b92ae2b3847396499fa73789a204f869307f556b6cc7734db3500665e5c` |
| `backgrounds/edran_canal_repisa.webp` | 1280×960 | 234810 | `fba2d2ca1187dca88a8a13d21378014d844be5d5f5cabbbce912b9629e5e3dd3` |
| `backgrounds/edran_canal_repisa_caja.webp` | 1280×960 | 222572 | `8878cc2d893ae8db44aaf7189182c473ffbaf41a6900d0d2833064ec3422beaf` |
| `backgrounds/edran_canal_battle.webp` | 1280×960 | 244698 | `291bdd47b505c074ff2bbebed08c23a5c5d25f1bbb108072b5c9b16120989390` |
| `sprites/nela.png` | 192×384 | 98879 | `4d3203dd3f0b6d1f2b615eec39695e8122df6fe13f4eb6cfe5f31cd4ec29f977` |
| `sprites/oren.png` | 192×384 | 82491 | `69d00d9e57ba68d8648bd3c487fcae3c13d2f11cccc7276862ae8af989d31165` |

Prompts, originales, manifiesto y normalización mecánica en entregas/equipo/rpg-edran-canal-01; sidecars de los fondos junto al recurso y prompt embebido en PNG. Revisión visual independiente de diez recursos, cierre de geometría y dieciséis capturas: SHIP. Seis escenas y fuentes Tiled reconciliadas; QA de móvil/escritorio, recogida/devolución/revisita de caja, rodeo canónico y combate interior con reloj real comprobados. Resultados y límites en [RPG_EDRAN_CANAL_01.md](RPG_EDRAN_CANAL_01.md). Este candidato no constituye merge ni despliegue.


## Norte de Edran01 — candidato, 2026-10-21 (CM-12)

Cinco fondos de sala ilustrados, un atlas para Aren y sprites de mapa/combate para Salteador Bravucón. Base de integración `33bf41a`. Fondos WebP normalizados a 1280×960, todos ≤250000 bytes. Atlas de Aren normalizado a 192×384 (doce cuadros de 64×96), escala uniforme, sin tableta opcional y transparencia alfa preservada. Bravucón normalizado a 48×48 en mapa y 192×192 en combate.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/edran_terraplen.webp` | 1280×960 | 243592 | `0cc6e54e90be12fde0df767733141923d18f871fe7db91baaa0aed1c6aee6b4b` |
| `backgrounds/edran_casa_camino.webp` | 1280×960 | 243046 | `d2dd2a2c3e02631f1166c2e0a44211291714b3d36784ae4e5afa5750826c015a` |
| `backgrounds/edran_calzada.webp` | 1280×960 | 236726 | `1766b1241188d64a2ab4b9c57f503ed21514040b6087c8b8e1bbd40f300a5531` |
| `backgrounds/edran_hito_campos.webp` | 1280×960 | 240182 | `ae9e2c8d6a8fd900747d39884cb0c6e963ee1ff7d74f686a38739b81ced02230` |
| `backgrounds/edran_vista_cuenca.webp` | 1280×960 | 243158 | `0b8af36aed3b50b0e4f786ba7f834713c27913b623f18ba0092546faa9162889` |
| `sprites/aren.png` | 192×384 | 95916 | `7ddb3434a359b9a9b49d810385ab479f969c53d415f9383b4847b0f26fff688d` |
| `sprites/bravucon.png` | 48×48 | 3150 | `6ea54f068f2a1307d353729515800237f921b6345defc6572a43aa8860a35108` |
| `sprites/bravucon-battle.png` | 192×192 | 40635 | `64a8f9fc9b1ee8e07f401cfb22916f98b4b044ba0eeb50aed5bd5ea579f79002` |

Manifiesto y sidecars individuales en `entregas/equipo/cm-12/arte` y junto a cada asset en `client-rpg/`. Sin alteración de arte ni copias privadas fuera del manifiesto. Estado: INTEGRADO en GitHub main (`aab05d4b`) mediante PR #749 (tras PR #748); no desplegado aún (Raspberry conserva `8b62492` con 3 salas). Ver [RPG_EDRAN_NORTE_01.md](RPG_EDRAN_NORTE_01.md).

QA Norte: 18 recorridos y 14 capturas reales de escritorio/viewport móvil; Aren, Bravucón y ronda con desbloqueo comprobados en SQLite temporal. Arte y geometría con revisión independiente SHIP. Límites y evidencia en RPG_EDRAN_NORTE_01.md.

## Edran Restante 01 — candidato, 2026-10-21 (CM-12)

Seis fondos de sala ilustrados para completar las salas de Edran (loma, prado, ladera de piedra, linde de piedra, sendero de juncos y vado/puente de juncos). Base de integración `1bec001`. Fondos WebP normalizados a 1280×960, todos ≤250000 bytes. Reutilización completa de los 8 atlas NPC y 7 criaturas existentes sin nuevos recursos de personaje. El conjunto candidato alcanza 44 salas ilustradas de 191 (235 mapas totales: 191 generados + 44 pintados).

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/edran_ladera_piedra.webp` | 1280×960 | 238182 | `326f57421adea2dc226beea0add0375c4250114c8b5449284742b41cfb0da091` |
| `backgrounds/edran_linde_piedra.webp` | 1280×960 | 240160 | `6f0f21f8241fc4b629e463527bf04117178e5be93c7ef292dcc9613dbb0fdfe4` |
| `backgrounds/edran_loma.webp` | 1280×960 | 238230 | `e578136824f1626b0cbe2d430debeb6fda6fff21c2791e421c27439090d258a1` |
| `backgrounds/edran_prado.webp` | 1280×960 | 240298 | `2b02205c3601ba4f4c6c0aa1df19f08e6103df178fe5de8fd7bcbe09192b7155` |
| `backgrounds/edran_puente_juncos.webp` | 1280×960 | 241462 | `9d379faf04c2caa04d372c1d768929cfba4282b73239097d8bc9845a1d9b9d0e` |
| `backgrounds/edran_sendero_juncos.webp` | 1280×960 | 236786 | `6cc3739b999799762d7637338bee7a9390cff4e6894ea5eb64a94b92afa1af12` |

Manifiesto en `entregas/equipo/cm-12/edran-restante-01/manifest-arte.json` y sidecars `.webp.json` junto a cada fondo en `client-rpg/backgrounds/`. Revisión visual independiente en `review-arte-1.md` y `review-arte-2.md`: dictamen SHIP para los seis fondos. Estado: CANDIDATO publicado en PR #750 (`ac30829`, 44 salas), no integrado en GitHub main aún (main 38 tras PR #749) ni desplegado (producción 3 en `8b62492`). Ver [RPG_EDRAN_RESTANTE_01.md](RPG_EDRAN_RESTANTE_01.md).

QA Edran restante: 33recorridos/14salidas, 6exámenes yCornalomo/examen reales, 12capturas escritorio/móvil conrecaptura lateral dePrado. Falla inicial deCornalomo bajo relato móvil corregida; arte ygeometría conrevisiónindependienteSHIP. No teléfono físico/tacto/FPS. Ver RPG_EDRAN_RESTANTE_01.md.

Corrección visual heredada detectada en QA del Prado: `sprites/cornalomo.png` rehecho nativamente usando el diseño aprobado de bestiario y el sprite de batalla como referencias; torso, cuatro patas, cuernos y cola legibles. PNG48×48, 3608bytes, SHA256 `9078de2480073933ff506d4b2e447492ac81dcb5276bf04c0e8029280735c073`. Normalización mecánica uniforme y padding transparente; revisión independiente SHIP enreview-cornalomo.md. Escala1.6 sólo en mapa, anclaje de pies y batalla conservados, sin reglas nuevas.

## Korven 01 — candidato local, 2026-10-22 (CM-20)

Seis salas nuevas sobre `ec425a4`: Parada de los Cardos, Senda del viento, Almacén de grano, Patio de Brumak, Escalones bajos y Taller de Brumak. El conjunto candidato alcanza **50/191** salas ilustradas (241 mapas comprobables: 191 generados y 50 pintados); quedan 141. Este lote no está publicado, integrado ni desplegado. La base ya contiene el candidato Edran restante; el `main` remoto consultado continúa en `aab05d4b` (38 salas).

Siete fondos 1280×960 de hasta 250000 bytes, dos atlas NPC 192×384 (celdas 64×96) y tres parejas de fauna 48×48/192×192. Ved y Beran usan cuerpo compacto de hasta 68 px por celda y pie común en y=92; no se añaden combates para NPC. Quebrarrocas comparte la escala de mapa 1.6 de Cornalomo, conservando anclaje y tamaño de batalla. Su presencia sigue dependiendo del snapshot autoritativo.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `sprites/beran.png` | 192×384 | 71387 | `da258cba75d6edcc735cafab2838395b5d72fae27bc4f8378ad51abcaa4a2309` |
| `backgrounds/brumak_centro.webp` | 1280×960 | 236006 | `988364fa2056e302deb85bd274513508cfa022cc627475c7db837991e28209bb` |
| `sprites/cascapedernal-battle.png` | 192×192 | 45759 | `8e4c8492a4f65165367b480215c3071bec9e48407c8f51d0c24a772df2c90709` |
| `sprites/cascapedernal.png` | 48×48 | 3905 | `d7b111e0faa27e6a526766dc2816691c116b8991f9e103a9063ace551d29caa3` |
| `sprites/colagrieta-battle.png` | 192×192 | 44464 | `e8ff6f0e36efdea0932921fe365bbf2c25ad15df12d05333586e90755e1f5639` |
| `sprites/colagrieta.png` | 48×48 | 3856 | `4cbc96ffd67bd4ea6926a576c5ce407fa65559930f275da2fa940ca156fdfd74` |
| `backgrounds/korven_almacen_grano.webp` | 1280×960 | 205878 | `f4078bc180dc5cadeaa3a6afbbb0630eea72ea1e02c113e00264c48b03f33522` |
| `backgrounds/korven_battle.webp` | 1280×960 | 249158 | `4e24c4c248148f7777e8697de129202d0e8e42117e8d37b567a69295f120871d` |
| `backgrounds/korven_borde_tierra.webp` | 1280×960 | 241302 | `e93ec42ae945d710f7e1dd9754ccd3ab6cfd3ce95bc92aef8fcb7590c9a82e94` |
| `backgrounds/korven_peldanos_cortos.webp` | 1280×960 | 247978 | `a2ed129ec188307e0a678dd9ee1f412c63b88ce3e5c78124411353cb82e3fc0c` |
| `backgrounds/korven_senda_viento.webp` | 1280×960 | 236932 | `2c4a83a69770617c941dda287d979fb83e1cc8924255a3ada88018f37e86fb3a` |
| `backgrounds/korven_taller_juntas.webp` | 1280×960 | 176512 | `a85c29641b7cd20ed914cc64cf60d44b1300d4c42dd23df8967417e3fd13642c` |
| `sprites/quebrarrocas-battle.png` | 192×192 | 44755 | `cd9a733d55869004b04db35f2031881ca9b450c6e8e861d09ef1bd2ada580ceb` |
| `sprites/quebrarrocas.png` | 48×48 | 4145 | `09accaf01aa5e1a3bb2ad32f633d012998b9ebff18403c17b482517c43ed1080` |
| `sprites/ved.png` | 192×384 | 68533 | `998c404b48d1e236744373be99a09ba87660e65da6d408776f83603887328980` |

Generación nativa `image_gen`; los dos primeros fondos reutilizan el SHIP de CM-12. Normalización mecánica, extracción por alfa, escala proporcional y padding. Se corrigió con `image_gen` la abertura norte accidental de Escalones bajos. Originales, prompts, manifiesto y QA en `entregas/equipo/cm-20/`; sidecars junto a cada recurso final. Autorrevisión de coherencia con Edran y canon, pendiente de revisión del arquitecto. Ver [RPG_KORVEN_01.md](RPG_KORVEN_01.md).

## Korven 02 — candidato local, 2026-10-22 (CM-20)

Siete salas nuevas sobre `05ec5eb`: Puerta del almacén viejo, Mesa de pesaje, Cruce de los sacos vacíos, Pasillo detrás de los sacos, Depósito del fondo, Calle de las casas y Casa de cuidados de Brumak. El conjunto candidato alcanza **57/191** salas ilustradas (248 mapas comprobables: 191 generados y 57 pintados); quedan 134. Este lote no está publicado, integrado ni desplegado.

Siete fondos 1280×960 de hasta 250000 bytes y dos atlas NPC 192×384 (celdas 64×96, escala proporcional Dravak con altura útil de hasta 68 px y pie común en y=92). Ruma (`korven_ruma`) y Neru (`korven_neru`) usan el estándar canónico de Aren y Ved. Cruce de los sacos vacíos utiliza `backgrounds/korven_battle.webp` para el slot de combate del forajido de caminos.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/korven_almacen_balanzas.webp` | 1280×960 | 123880 | `7d245762bd1574ce31e6435d0d6a4bf14064867d33341fcbf6a4fbfd5693838e` |
| `backgrounds/korven_almacen_cruce.webp` | 1280×960 | 128994 | `d6df70b960d8b0f11c2922af5dfdf821021dfe5a38a5c9c7b5a5f20379cda592` |
| `backgrounds/korven_almacen_entrada.webp` | 1280×960 | 239554 | `1f5526542cdc55561dab7dfbc3547da50bf20d43de8210681925ab3e686475e7` |
| `backgrounds/korven_almacen_fondo.webp` | 1280×960 | 205316 | `d1fe9ef50f38191cc7cbbc394eb31aa70eb22fd7db20a887cfce2a36a63f8fd7` |
| `backgrounds/korven_almacen_lateral.webp` | 1280×960 | 245322 | `76ad351e2cf3006355268621ceca6ce8c254872fc653fbcb4fa28acfdd860431` |
| `backgrounds/korven_calle_fachadas.webp` | 1280×960 | 244158 | `3698be8decd6e8439c46e2df3bb284beb09a692ddc56ced6d8f5d28846926cbd` |
| `backgrounds/korven_sala_cuidados.webp` | 1280×960 | 92682 | `aeea7929a0a1480c6a9dd9c214544ab6f555f732271717cfe780bfbb5d45f6b7` |
| `sprites/neru.png` | 192×384 | 68085 | `dba898d697ce9c00e9b1cfe4777bfa104d5dfd391270a29257a1942f250b2d67` |
| `sprites/ruma.png` | 192×384 | 67655 | `7797af82693ddfc64426f6db3f0f2cd00f2f9e42133c6404044c4fdc54d6b9d6` |

Generación nativa `image_gen` (subagente AGY); normalización mecánica, extracción por canal alfa sobre croma verde, escala proporcional y pie en baseline y=92. Originales, prompts y manifiesto en `/home/jdiaz/proyectos/entregas/equipo/cm-20/korven-02/arte/`; sidecars junto a cada recurso final. Autorrevisión de coherencia con Brumak, Edran y canon, pendiente de revisión del arquitecto. Ver [RPG_KORVEN_02.md](RPG_KORVEN_02.md).

## Korven 03 — candidato local, 2026-10-22 (CM-20)

Siete salas nuevas sobre `4cc5852`: Cisterna común, Patio de lavado, Depósito de cubiertas, Mirador de las grietas, Cauce de piedras movidas, Plataforma de escucha y Registro del cauce. El conjunto candidato alcanza **64/191** salas ilustradas (255 mapas comprobables: 191 generados y 64 pintados); quedan 127. Este lote no está publicado, integrado ni desplegado.

Siete fondos 1280×960 de hasta 250000 bytes y un atlas NPC 192×384 (celdas 64×96, escala proporcional Dravak con altura útil de hasta 68 px y pie común en y=92). Oma (`korven_oma`) usa el estándar canónico de Ved, Ruma y Neru. Salas con fauna (`cisterna_comun`, `mirador_grietas`, `cauce_observacion`, `plataforma_escucha`) utilizan `backgrounds/korven_battle.webp` para los encuentros de combate.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/korven_cauce_observacion.webp` | 1280×960 | 206504 | `913ad8227924b9aab57b6581e25fda473f80949827cece680a449bfb124f641e` |
| `backgrounds/korven_cisterna_comun.webp` | 1280×960 | 207556 | `e61af975a2a4c48a6711d5d3e41b6a31457330564dadf9fa8ff60386485ebc0c` |
| `backgrounds/korven_deposito_cubiertas.webp` | 1280×960 | 153998 | `73227edbf3aceeb0441edd9367299f943a1dacff203dec05bb266a5c2686e77b` |
| `backgrounds/korven_mirador_grietas.webp` | 1280×960 | 243950 | `22df9b4256baa96b60ebb2591d42681ca5a71b003047fe41f91930a8b83844f6` |
| `backgrounds/korven_patio_lavado.webp` | 1280×960 | 230454 | `cf39d3f8f74bbad09f2feb9fb0ea8ed68852976f6b2ea660749c14c36838d7ce` |
| `backgrounds/korven_plataforma_escucha.webp` | 1280×960 | 199720 | `60651c70bcf995fea69252a992ecba69a56088b27ba8d5325dcf8481036379f7` |
| `backgrounds/korven_registro_cauce.webp` | 1280×960 | 236408 | `07952f6a67ccfdf3f38711e9e732a45090951d3a8e3f4f4643c0514443269783` |
| `sprites/oma.png` | 192×384 | 75213 | `68c0a40b18e939f30df8d28396ccff3b3ad0afabf392a2ab921fadc4de1fd5d7` |

Generación nativa `image_gen` (subagente AGY); normalización mecánica, extracción por canal alfa sobre croma verde, escala proporcional y pie en baseline y=92. Originales, prompts y manifiesto en `/home/jdiaz/proyectos/entregas/equipo/cm-20/korven-03/arte/`; sidecars junto a cada recurso final. Autorrevisión de coherencia con Brumak, Edran y canon, pendiente de revisión del arquitecto. Ver [RPG_KORVEN_03.md](RPG_KORVEN_03.md).

## Korven 04 — candidato local, 2026-10-22 (CM-20)

Seis salas nuevas sobre `4fe925b`: Banco de revisión, Refugio de Lajas, Paso estrecho, Camino de los mojones, Pared que corta el viento y Meseta de las dos piedras. El conjunto candidato alcanza **70/191** salas ilustradas (261 mapas comprobables: 191 generados y 70 pintados); quedan 121 salas sin ilustrar (de las cuales 6 en Korven). Este lote no está publicado, integrado ni desplegado.

Seis fondos 1280×960 de hasta 250000 bytes. Este lote no introduce NPCs fijos nuevos; la fauna y salteadores canónicos reutilizan los atlas y sprites existentes. Las seis salas con fauna utilizan `backgrounds/korven_battle.webp` para los encuentros de combate.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/korven_asiento_revision.webp` | 1280×960 | 226842 | `50cb583e585889f2a8c0a245ec0f3e911bbc296b9f9b1fb111143baa35e93217` |
| `backgrounds/korven_hendidura_transito.webp` | 1280×960 | 162922 | `c31e6b9cccd1feb8d0d00e6677b5851b248a916dd50df1ff2e6a937ffb0d8d4e` |
| `backgrounds/korven_hitos_paso.webp` | 1280×960 | 192442 | `e322e549b5cbd2fa75ebd5f8a8079fa474285111ea6cc5580ba9d248a994a75b` |
| `backgrounds/korven_meseta_baja.webp` | 1280×960 | 238808 | `d1f7f6d378234ad0775d52d2d499615ca40ec5fae4d3b47f632fd5b898caaa5b` |
| `backgrounds/korven_meseta_relevo.webp` | 1280×960 | 238890 | `ca250e41d0219b303c843e3c0f5cff5c746ab2afcb2a465713d16593be5fee45` |
| `backgrounds/korven_pared_sotavento.webp` | 1280×960 | 220052 | `93352232219ea5dd3ae075bd60f40e9d6392eab4a93e944955fc082f2ebf6bf8` |

Generación nativa `image_gen` (subagente AGY); normalización mecánica, redimensionado proporcional a 1280×960 y compresión WebP. Originales, prompts y manifiesto en `/home/jdiaz/proyectos/entregas/equipo/cm-20/korven-04/arte/`; sidecars junto a cada recurso final. Autorrevisión de coherencia con Brumak, Edran y canon, pendiente de revisión del arquitecto. Ver [RPG_KORVEN_04.md](RPG_KORVEN_04.md).

## Korven 05 — candidato local, 2026-10-23 (CM-20)

Seis salas finales de Korven sobre `57c0eb7`: Cauce seco, Loma de las piedras claras, Roca del Cascarón, Desvío del Horno, Horno de reposo y Rincón de las muestras; atlas NPC de Taren. Con este lote se completa la región de Korven al 100% (**32/32 salas de Korven ilustradas**). El conjunto candidato alcanza **76/191** salas ilustradas (267 mapas comprobables: 191 generados y 76 pintados); quedan 115 salas sin ilustrar (0 en Korven). Este lote no está publicado, integrado ni desplegado.

Seis fondos 1280×960 de hasta 250000 bytes y un atlas NPC 192×384 (celdas 64×96, escala proporcional Dravak con altura útil de hasta 68 px y pie común en y=92). Taren (`korven_taren`) usa el estándar canónico de Ved, Beran, Ruma, Neru y Oma. Las seis salas con fauna utilizan `backgrounds/korven_battle.webp` para los encuentros de combate.

| Recurso | Dimensiones | Bytes | SHA-256 |
|---|---|---:|---|
| `backgrounds/korven_cauce_duro.webp` | 1280×960 | 189284 | `e1332dea0bf7826a704ddf963af9f1b26c32762f0a1aad8739926cae00fbdbd3` |
| `backgrounds/korven_desvio_horno.webp` | 1280×960 | 237274 | `313cde39f28009db6ec8d024b32f0134ff14b7ed790d478b7e2de6ee929af129` |
| `backgrounds/korven_entrante_piezas.webp` | 1280×960 | 125066 | `4d933fd9e2799044935dc06e6509e9107c506857f6f4bd257b3d8737ebebab99` |
| `backgrounds/korven_horno_reposo.webp` | 1280×960 | 157786 | `c62d824ba9791d2e13e0996bfa24d19860937dc1b210a02a3a85f8947dd16b5e` |
| `backgrounds/korven_loma_cascajo.webp` | 1280×960 | 158766 | `a31c2a63b76ddcc214291bc8c855ed53719e64408b4f42c2cf3ad2baed7e476b` |
| `backgrounds/korven_roca_cascaron.webp` | 1280×960 | 130390 | `4fec01c720666230fce2b97cd4412ea343b20eda41bd063de472e62f88f298e9` |
| `sprites/taren.png` | 192×384 | 70312 | `a3519da2cb70640e7542ae59d7806c0bbc5a946385d50331d88c570962210e86` |

Generación nativa `image_gen` (subagente AGY); normalización mecánica, extracción por canal alfa sobre croma verde, escala proporcional y pie en baseline y=92. Originales, prompts y manifiesto en `/home/jdiaz/proyectos/entregas/equipo/cm-20/korven-05/arte/`; sidecars junto a cada recurso final. Autorrevisión de coherencia con Brumak, Edran y canon, pendiente de revisión del arquitecto. Ver [RPG_KORVEN_05.md](RPG_KORVEN_05.md).

Revisión de `korven_desvio_horno` (Codex, 2026-10-23): fondo rehecho con `image_gen` nativo tomando Horno de reposo, Cauce seco y Taller de juntas como referencias. Vista 3/4 pintada y terreno hasta los bordes, sin márgenes vacíos. Tras tres intentos se conserva el segundo y se bloquean 15 casillas limítrofes ocupadas por roca; salidas norte/sur, spawns y posiciones de criaturas intactos. Sólo se ajustan el `.tmj` y la escena de esta sala, con roundtrip exacto. El sidecar registra prompt, original, normalización, bytes y SHA-256; pendiente de revisión del arquitecto.

## Hoshai 02 — arte y escenas, 2026-10-27 (CM-20)

Se ilustran las primeras seis salas del camino principal desde la frontera norte de Korven: Garganta hacia Korven, Camino de las lajas, Refugio del rebaño, Paso del último pino, Refugio de las piñas y Pinar abierto. Se añaden seis fondos con escenas/Tiled cableados y tres pares de sprites para criaturas Hoshai que faltaban. El candidato pasa a **82/191 salas ilustradas**; quedan 109 sin ilustrar. Base `5928559`; cambios locales sin commit ni publicación.

Fondos image_gen nativos, 1280×960 WebP ≤250000 bytes; vista 3/4 pixel-art detallada, terreno hasta los bordes, sin actores ni texto. Los sidecars registran prompt, SHA-256, bytes y normalización. Las escenas conservan IDs, posiciones, salidas y spawns de Hoshai 01.

| Sala | Fondo | Bytes | SHA-256 |
|---|---|---:|---|
| `hoshai_garganta_oeste` | `backgrounds/hoshai_garganta_oeste.webp` | 246602 | `9497e743bd8b23d7d6ca45078988018225b908b9f1378b57172858aec0796446` |
| `hoshai_hombro_lajas` | `backgrounds/hoshai_hombro_lajas.webp` | 243810 | `588210f155c039c8f6c6ee841ca6a5c61f5925226885290db263e3be020bdc6a` |
| `hoshai_aprisco_abierto` | `backgrounds/hoshai_aprisco_abierto.webp` | 246478 | `2507b41f3956f4cdb7d6a04ab983b0289f32bb75d13d3dbdb60ac0bdea967f77` |
| `hoshai_collado_pino` | `backgrounds/hoshai_collado_pino.webp` | 245260 | `36a674b7eda19ead0a8496bbea0a933f269b27ffea4d83a01e6f5f9c3607134b` |
| `hoshai_abrigo_pinas` | `backgrounds/hoshai_abrigo_pinas.webp` | 247770 | `c34be68a9643eb1d50271c29b16665b953dc18ebba2246e5d106434450da01ed` |
| `hoshai_pinar_discontinuo` | `backgrounds/hoshai_pinar_discontinuo.webp` | 243848 | `43c6e2eb235478737441e1ebb1ef9e1b7918b2155562b91fd94518ce27de280a` |

Criaturas nuevas: `rasgacumbres`, `saltacresta` y `unapiedra`; sprite de mapa 48×48 y combate 192×192, alpha preservado y mapping añadido. Los salteadores conservan sprites compartidos. No hay NPCs en estas seis salas. No se crean Númenes, jugadores ni Vaisorks; no aplica turnaround 3D.

Validación: `node scripts/check-rpg-client.mjs` OK; `tests.test_rpg_scenes` 13/13 OK; suite completa 339 tests OK (1 omitido); `git diff --check` OK. Sin QA en producción, push, PR, merge ni despliegue.
## Hoshai 03 — arte y escenas, 2026-10-27 (CM-20)

Se ilustran las seis salas siguientes del camino principal desde el Pinar abierto: Cruce de agua fría, Ladera de las señales, Paso entre paredes, Terraza de las cargas, Escalones al sol y Plaza de Khariel. Se añaden seis fondos con escenas/Tiled cableados. Los sprites de las criaturas ya existían desde Hoshai 02; no se crean atlas nuevos. El candidato pasa a **88/191 salas ilustradas** (12/29 salas de Hoshai); quedan 103 sin ilustrar. Base `38fa9cf`; cambios locales sin commit ni publicación.

Fondos image_gen nativos, 1280×960 WebP ≤250000 bytes; pixel-art 3/4 coherente con Korven, terreno hasta los bordes, sin actores ni texto. Sidecars con prompt, SHA-256, bytes y normalización. Se conservan IDs, salidas, spawns y fauna real de Hoshai 01.

| Sala | Fondo | Bytes | SHA-256 |
|---|---|---:|---|
| `hoshai_agua_fria` | `backgrounds/hoshai_agua_fria.webp` | 125174 | `bc57adfccdbfaf59d55fd0249bcc75b8f9090ef603d90debf196a1030902078f` |
| `hoshai_ladera_hitos` | `backgrounds/hoshai_ladera_hitos.webp` | 134106 | `8df3c7ac73d4cc6820201ab53fadc00f0089b6ccf1664d6191e2f3cdf48a3127` |
| `hoshai_cuello_roca` | `backgrounds/hoshai_cuello_roca.webp` | 104594 | `97b85f38edb99e9f4f4ecd8f957025b807da5c489980542f4e6f3765ae7a66ca` |
| `hoshai_terraza_cargas` | `backgrounds/hoshai_terraza_cargas.webp` | 129018 | `dcbb99e88f198a82b96853554cc4f655bebc7b919e063144f963a559ff2b584f` |
| `hoshai_escalones_sol` | `backgrounds/hoshai_escalones_sol.webp` | 131426 | `457fcb8324773bcd4fa4811646faacd663b1d2b1116f6ce633235607c5e25612` |
| `khariel_centro` | `backgrounds/khariel_centro.webp` | 130662 | `b2bab2b6472a88624cdefd90159d72ec259552d74c0f79da9881c8024eb89b52` |

Validación: `node scripts/check-rpg-client.mjs` OK (296 mapas); `tests.test_rpg_scenes` 13/13 OK; suite completa 339 pruebas OK (1 omitida); `git diff --check` OK. Sin push, PR, merge ni despliegue.

## Mapa ilustrado de Cumbres Veladas — 2026-12-11

Pintura anime panorámica original generada con imagegen. El borde sur continúa la geografía norte de `mundo-anime-v1.webp`: nieve y roca a la izquierda, bosque a la derecha. Cubre 35×24 celdas (`x=0..34`, `y=-24..-1`), con niebla, fumarolas y barrios en terrazas. Miniatura proporcional de 480×329.

| Asset ID | Dimensiones | Bytes | SHA-256 |
|---|---:|---:|---|
| `map/mundo-cumbres-v1.webp` | 2400×1646 | 1000508 | `e80382990c7468b2985c80029b0e4ae76b3a63e3511bb5f1dbde3eff99291150` |
| `map/mundo-cumbres-v1-thumb.webp` | 480×329 | 88316 | `59a47c9fcab47440711d8475185408350278f5facac71ab4ec6e969c7c92e2e0` |

El cliente clásico y el RPG cargan el asset regional con la misma cuadrícula y máscara de niebla que el mapa principal. `test_cumbres_map_art` valida existencia y dimensiones WebP. La unión se revisó en un recorte compuesto con el borde norte de `mundo-anime-v1.webp`.


## Ilmar 03 — Arrecife de los Pilares · 2026-12-23

Arte anime luminoso para la Zona 3. Se generaron 40 lugares (1200×800 y miniatura 360×240), 40 fondos RPG (1280×960, cada uno con sidecar), diez criaturas de bestiario (1536×1024 y miniatura 384×256), nueve residentes (1024² y miniatura 256²), tres rivales (1024² y miniatura 384×256), y el mapa ampliado a 42×45 celdas. Las escenas `ilmar_arr_*` y sus manifiestos Tiled enlazan cada fondo; las miniaturas del bestiario quedan registradas en `client/art/bestiary-thumbnails.json`.

El mapa conserva la pintura existente arriba a la izquierda, añade el corredor de agua desde Narevia y el arrecife al este. Los dos clientes usan 42×45 celdas con la niebla y alineación actuales. Las hojas de contacto de lugares, fondos, bestiario, habitantes y rivales se revisaron; se corrigieron la Glorieta, Borde de Ul y Greda. La Señora muestra dos peces payaso.

| Sala | Fondo | Bytes | SHA-256 |
|---|---|---:|---|
| `ilmar_arr_arco_mero` | `backgrounds/ilmar_arr_arco_mero.webp` | 174760 | `605362e63890576b8b6f10aa732bb82c87b348f267ac323da94e9233ce051345` |
| `ilmar_arr_avenida_anemonas` | `backgrounds/ilmar_arr_avenida_anemonas.webp` | 200984 | `acc5fa9e6691e710973f062b17e715ffd11aa64a074e63d301dfdda74eb4500d` |
| `ilmar_arr_balcon_fondo` | `backgrounds/ilmar_arr_balcon_fondo.webp` | 127152 | `f5ef9d3b22f42443a0294440126ab0e923bc2898cf83211fd4d56461b603e283` |
| `ilmar_arr_balsa_buzos` | `backgrounds/ilmar_arr_balsa_buzos.webp` | 218096 | `b015860316448a63b1db8d523f797dcbdf78c5819d22ec2e657007d5f605f791` |
| `ilmar_arr_borde_ul` | `backgrounds/ilmar_arr_borde_ul.webp` | 126062 | `84e906eff1e981ee6f81b914a1aaa891fd68756099d1f23ba347a8edd551226e` |
| `ilmar_arr_bosque_columnas` | `backgrounds/ilmar_arr_bosque_columnas.webp` | 193844 | `d03b9eaec91aa3e0f85eac16ae68c4c63072aab4bbed4efc4bd33eb85b811a22` |
| `ilmar_arr_callejon_corriente` | `backgrounds/ilmar_arr_callejon_corriente.webp` | 212028 | `bea23260881d99498407d8e60f2a3ef6986a3e5881676931c3689d35bc864916` |
| `ilmar_arr_camara_campanas` | `backgrounds/ilmar_arr_camara_campanas.webp` | 200000 | `0ceb84fe02e70286d7cd6df97d479ce44da00e57efd84b53fd51c8171eb6483e` |
| `ilmar_arr_canal_este` | `backgrounds/ilmar_arr_canal_este.webp` | 205178 | `33ac26b52c207c4ddf5a7b8695cc6ab5389d34ab3c97c446bddc961aab61a58f` |
| `ilmar_arr_casa_payasos` | `backgrounds/ilmar_arr_casa_payasos.webp` | 159978 | `3cb8b304770b116a77a8bef2a683e39c4b3357d21839a5e2f8ea179cfc8ca53a` |
| `ilmar_arr_embarcadero_norte` | `backgrounds/ilmar_arr_embarcadero_norte.webp` | 202124 | `dbeb8fd413f97de444d64ac29cf998f497ad7b3cb1ed0dab5e8c19bac707d9a1` |
| `ilmar_arr_escala_cuerda` | `backgrounds/ilmar_arr_escala_cuerda.webp` | 214328 | `94059a2e0f8f0255c887b7a8a2332b4fe896e7a9a3c1c78c0eea497c61c712d9` |
| `ilmar_arr_glorieta` | `backgrounds/ilmar_arr_glorieta.webp` | 196444 | `b7b9803d6ca0a078e6cbc1adf37fdb2adca9335087885fcf87e492a251719ce3` |
| `ilmar_arr_gruta_eco` | `backgrounds/ilmar_arr_gruta_eco.webp` | 167972 | `e9d814dcca5726d2d850d665907fc9ea3aba62f78a485cb6b35e731355ce49f5` |
| `ilmar_arr_gruta_faroleras` | `backgrounds/ilmar_arr_gruta_faroleras.webp` | 172104 | `09b3b78d70ad227404436eaaacc7417da19c2a2074e699e97594a420ad458bd3` |
| `ilmar_arr_jardin_pisado` | `backgrounds/ilmar_arr_jardin_pisado.webp` | 213138 | `facd3a723728097f14e93a9e1f9a1e4525ab2ad22707280359297e236923398a` |
| `ilmar_arr_jardin_somero` | `backgrounds/ilmar_arr_jardin_somero.webp` | 181984 | `ba4b05d9b804ff4c7df879df916913de483224495813b36e22554aef48e07e3d` |
| `ilmar_arr_laguna_pilares` | `backgrounds/ilmar_arr_laguna_pilares.webp` | 216164 | `c715d4b839e8b4e339551831e4521b8adab4ad8909b27a22656f7ce7b68a74cf` |
| `ilmar_arr_nido_ballesta` | `backgrounds/ilmar_arr_nido_ballesta.webp` | 167194 | `a585e5b5f43575e197df4e4eb0f6b1c3e24fbaed28117904d661b531beabffbc` |
| `ilmar_arr_paso_cortinas` | `backgrounds/ilmar_arr_paso_cortinas.webp` | 216858 | `35de2ff473e3d1c5691853addeeb93c84f89e6ec211c4f674faa6a079d1642ee` |
| `ilmar_arr_pilar_marcas` | `backgrounds/ilmar_arr_pilar_marcas.webp` | 219884 | `d7ec928dc8bf33c225ef16d52c5b60e4a23f4c25c2c87e4712f3362443b3ad1b` |
| `ilmar_arr_pilar_medidas` | `backgrounds/ilmar_arr_pilar_medidas.webp` | 215162 | `bd52f135377272b505ade636fd1dc3142b7ac28b93d7d97110d7c841828bad28` |
| `ilmar_arr_pilar_nidos` | `backgrounds/ilmar_arr_pilar_nidos.webp` | 205144 | `287eda4b0cc8cd6bf91d1f5d209df43a3a9700fd56e05e11e491f3987f4d8620` |
| `ilmar_arr_plat_amarres` | `backgrounds/ilmar_arr_plat_amarres.webp` | 249442 | `f4f118b9bf42b55bd5bd5727f8c5079e5dbd669408743d589de094397f152b43` |
| `ilmar_arr_plat_aprendices` | `backgrounds/ilmar_arr_plat_aprendices.webp` | 232014 | `0158c03da139f1322c139e59e0c2760595a643a589f204ac69ad4a580f68936f` |
| `ilmar_arr_plat_campanario` | `backgrounds/ilmar_arr_plat_campanario.webp` | 235672 | `916ca4ffc04d1f7412c4c0eac8df46188683480091bbda10bfeb9b60579ac119` |
| `ilmar_arr_plat_cocina` | `backgrounds/ilmar_arr_plat_cocina.webp` | 216870 | `da3fa4e8f9906efeb9f522410e25fec875d1273636b07875b6c8e2bb714848d2` |
| `ilmar_arr_plat_cuidados` | `backgrounds/ilmar_arr_plat_cuidados.webp` | 231952 | `92dd2a399dd665e60f02ea6c93378a15fae5c10d7b3fac9ebb2b81f7d0c0fa66` |
| `ilmar_arr_plat_mirador` | `backgrounds/ilmar_arr_plat_mirador.webp` | 221832 | `e6cf2b3c37dd9341b5d466f452aaa66395987c3ede751bf13acce755b6ac9a50` |
| `ilmar_arr_plat_pesca` | `backgrounds/ilmar_arr_plat_pesca.webp` | 242568 | `ab5dbe13eb7dcedcce604b6d85d4792f3261b1ce68a53bed37aeb42c444eb834` |
| `ilmar_arr_plat_plaza` | `backgrounds/ilmar_arr_plat_plaza.webp` | 196932 | `b2aee461149254f4708a0d450f41a3ce891c4e54899420fd392d80f12af827e9` |
| `ilmar_arr_plat_puentes` | `backgrounds/ilmar_arr_plat_puentes.webp` | 209320 | `31d24221781fa58852346f3558f1ec76e4b340b78f55cc4f6a405b2ae1971c75` |
| `ilmar_arr_plat_subida` | `backgrounds/ilmar_arr_plat_subida.webp` | 225024 | `62d699397ab481b0fb21d50bbf619dc1ad47a2a0efed244d58a5874cc7844df4` |
| `ilmar_arr_poza_fria` | `backgrounds/ilmar_arr_poza_fria.webp` | 158166 | `22ba3eed8c41a05b3b7370f63548cd9e6faac30edb4f6b37f91785b4254a9359` |
| `ilmar_arr_pradera_erizos` | `backgrounds/ilmar_arr_pradera_erizos.webp` | 182240 | `9d33094d791b4910e89428abb339cf5ef918bf9f7da8a4f213d7f3a9c197bac4` |
| `ilmar_arr_primer_pilar` | `backgrounds/ilmar_arr_primer_pilar.webp` | 228014 | `a125d0575148bb6cc03f857275279a5ab481c7822851d1bc9bf4e1d25a4726c2` |
| `ilmar_arr_raiz_pilar_mayor` | `backgrounds/ilmar_arr_raiz_pilar_mayor.webp` | 158914 | `f3254626a1199dfd3cf203e4bf58a4ed9b65c251e0504dc24c8ebcf120d042eb` |
| `ilmar_arr_semillero` | `backgrounds/ilmar_arr_semillero.webp` | 161946 | `6411c68d1dc872132d5f18bcccd4e2bb8a553c7d6791e821b487b690fc7c05e9` |
| `ilmar_arr_umbral_jardin` | `backgrounds/ilmar_arr_umbral_jardin.webp` | 162758 | `178a9005165b07ae19666c07eeaf4119c234aa9ad37b4a32fa94d0f0ae76207c` |
| `ilmar_arr_vivero_coral` | `backgrounds/ilmar_arr_vivero_coral.webp` | 214988 | `3a496df47b5506685630376eb04eb08bd8379511f703a8fe70a27c5a4687b8a5` |

Los prompts y metadatos se conservan junto a cada WebP en `.webp.json`; las miniaturas del bestiario incluyen SHA-256 y hash de su ilustración padre. Sin commit ni publicación.
