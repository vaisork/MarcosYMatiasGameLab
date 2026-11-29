# Arquitectura técnica — Guerra de Clanes

Estado: Etapa 0 no artística, retoma del 29/11/2026 sobre el WIP `e3b3cce5`. `src/render/three-view.mjs` usa Three.js 0.180.0 vendorizado en `vendor/three/`; la simulación sigue en módulos puros y sin dependencias gráficas. Las páginas `?prueba=50` (40 tropas + 10 salteadores en patrulla) y `?prueba=200` muestran mediana y p1 de FPS locales; no certifica rendimiento en teléfonos reales ni prepara conexión multijugador. Evidencia y límites de esta retoma en [VALIDACION_ETAPA0.md](VALIDACION_ETAPA0.md).

## Plataforma y módulos

- Cliente web estático dentro de `clanes/`, servido por HTTPS. Three.js como ES module fijado a una versión: CDN `three@0.180.0` para prototipos y alternativa vendorizada bajo `clanes/vendor/three/` para publicación offline/PWA. No mezclar ambas rutas en una misma build.
- La simulación no importa Three.js ni el DOM. Recibe órdenes, avanza a 30 ticks/s y emite estado de lectura para render. El render puede dibujar a 30–60 Hz según pantalla.
- ECS ligero por arreglos tipados: identificadores compactos y componentes contiguos para posición, vida, propietario, tipo, órdenes, enfriamientos y navegación. Sistemas separados: órdenes, economía, producción, movimiento, visión, combate, construcción y retirada.
- Semilla explícita y orden estable por ID para cualquier aleatoriedad. No leer reloj, `Math.random` ni estado del renderer desde la simulación. Guardar semilla, mapa, reglas y lista ordenada de órdenes para repetir una partida.
- Bucle fijo con acumulador y máximo de cuatro pasos de recuperación por frame. Si la pestaña pierde foco, pausar simulación local; no adelantar minutos al volver. El render interpola entre los dos estados de simulación.

## Terreno y navegación

- Mapas por celdas cuadradas en coordenadas de mundo X/Z; la cámara inclinada produce lectura isométrica. Cada celda registra coste, altura discreta, paso y visibilidad.
- Flow field por objetivo para grupos: Dijkstra inverso desde meta con coste de terreno; cada celda guarda distancia y dirección hacia una vecina de menor coste. Flujo compartido por objetivo y perfil de tamaño, no por unidad.
- Obstáculos dinámicos se actualizan por región y reconstruyen solo los campos afectados. Para metas cercanas, elegir el campo existente; limitar cantidad de destinos activos y consolidar órdenes de clic dentro de la misma región.
- El flujo da dirección global; una separación local corta evita que 200 agentes ocupen el mismo centro. Reglas estables por ID y radio limitado mantienen el costo acotado. Unidades pesadas usan perfil de paso más ancho.
- Prueba inicial usa BFS 4-direcciones y obstáculo estático. No se considera solución final de colisiones, puentes o mapas con varios niveles.

## Render 3D y presupuesto

- Reutilizar geometrías y materiales. El prototipo agrupa celdas de terreno, agua, árboles y piezas por modelo con `InstancedMesh`; entidades fuera del frustum no actualizan matrices. Niebla cambia al revelar celdas, no cada frame. No hay sombras dinámicas ni LOD todavía.
- Toon con `MeshToonMaterial` y rampa de cuatro tonos; contorno por extrusión de normales en back faces, solo en siluetas principales. No duplicar contorno en follaje pequeño ni cada accesorio.
- Cámara ortográfica isométrica a 35°, centrada en el Nido al iniciar. Zoom inicial encuadra cerca de 14×10 celdas; el mínimo muestra el mapa completo. Unidades visibles conservan silueta de 0.6–0.9 celdas.
- Iluminación hemisférica y direccional, sin sombras dinámicas. Evitar postprocesado caro en móvil; pixel ratio máximo 1.5.
- Objetivo de prueba: 200 unidades y al menos 30 FPS. Este cambio añade culling por frustum y reduce actualizaciones de niebla; falta medirlo en Intel HD 5500. Registrar dispositivo, navegador, resolución, duración, mediana y percentil 1%; una captura no certifica rendimiento.
- Presupuesto inicial por frame a 30 FPS: render GPU ≤22 ms; actualización de simulación ≤8 ms para 200 actores; interfaz/audio ≤3 ms; margen restante para GC y sistema. Límite de draw calls objetivo ≤80, memoria GPU ≤180 MB en móvil. Revalidar con arte final.
- Adaptación: bajar primero resolución interna y LOD; después follaje y partículas; conservar tamaño de texto, contraste y feedback de selección.

## Cámara táctil e interfaz

- `src/app/gestures.mjs` es una máquina pura, sin DOM: toque <200 ms, caja desde 8 px, mantener a 400 ms, doble toque, dos dedos para paneo/pellizco y cancelación al perder captura. Tres dedos bloquean la secuencia hasta soltar todos. Opción de invertir en ajustes.
- Un dedo dibuja caja. Toque selecciona o da orden inteligente: Carga/Cuarzo, suelo, enemigo, obra o reparación. Suelo vacío sin selección no borra nada. X cancela; + o segundo dedo añade/quita. El hit test usa píxeles CSS: radio mínimo 22 px en unidades, 24 px en recursos/edificios; gana el centro más cercano.
- Tarjeta de ocho botones persistentes, retratos por tipo con vida, cola cancelable y hoja de producción. El HUD actualiza texto/atributos a 10 Hz y conserva los nodos. No usa `innerHTML` ni reconstruye controles al seleccionar.
- Grupos 1–4: mantener asigna, doble centra. Ejército y Libres, minimapa táctil con ataque lejano, pip de alerta y sombra de construcción que exige Confirmar. Pausa de campaña permite ordenar.
- PC: clic/caja, Shift para añadir, derecho inteligente, rueda; Ctrl+número asigna, A/M/S/H/P/Q, Tab/Shift+Tab recorre subgrupos, F1 libres, F2 ejército, Espacio alerta.
- `window.clanesMetrics` expone intentos/fallos/porcentaje y, en prueba de carga, tiempos de cuadro. La consola registra cada resolución de toque/caja. La tasa automatizada no sustituye la sesión humana grabada de tres minutos.

## Misión 1 y límites de Etapa 0

- `La acequia seca`: cuatro Hortelanos y dos Zanqueros; 80 Carga depositada antes de 6:00 (Brisa 7:00). Dos salteadores cada 40 s (Brisa 60 s), aviso 20 s antes. Huerto lejano cubierto a 4:00; los otros a 5:00 y 5:30. Los robos que escapan restan 10 s.
- La banda parte con una expedición finita de 18 y paga precio de catálogo por cada miembro; no recibe recursos ni curación periódica. Patrulla rutas fijas, solo persigue trabajadores visibles, roba hasta cinco de su carga y se retira herida, ante torre o cuatro defensores. Las tropas vencidas salen en estrellas y se eliminan definitivamente.
- 1★ por objetivo; 2★ sin robos; 3★ además antes de 3:30. Gastar 20 Carga en el quinto Hortelano no reduce el total ya depositado. Un puesto de cosecha por huerto evita resolver la misión amontonando trabajadores; es una regla local de apertura, no de la futura economía completa.
- Regresión de partida completa sin modificar recursos ni reloj: apertura desatendida pierde; defensa con reasignación al huerto cercano obtiene 2★ a 4:01; priorizar el lejano obtiene 3★ a 2:43. Estos escenarios no aíslan el efecto de defender: también varían las órdenes de reasignación. La IA, la retirada y los robos tienen pruebas independientes.
- Guardado local v3 con respaldo y mejor puntuación. El v2 de Semillas al alba no se migra por decisión del plan. Una estrella satisface el requisito previo, pero la misión 2 sigue sin implementación y bloqueada.
- Se conservan las primitivas existentes; solo se añaden selección, vida, alcance de Zancada, distinción de salteadores, estrellas y polvo. El lote artístico, héroes completos, tecnologías y rosters futuros no se certifican aquí.

## Streaming de arte y glTF

1. Bloquear silueta, escala, paleta y vista de lectura en concepto aprobado.
2. Modelar y preparar malla base en Blender `/home/jdiaz/.local/bin/blender`; aplicar transformaciones, origen al suelo, nombres estables y escala 1 unidad = 1 metro.
3. Exportar glTF 2.0 binario. Mantener texturas ≤1024 px por unidad/héroe y ≤512 px para props; atlas por clan. Preferir materiales simples, una textura base/normal/ORM si hace falta.
4. Validar jerarquía, triángulos, materiales, UV, colisiones, animaciones, peso y licencia. LOD automático revisado visualmente; versión low-poly manual para figuras de lectura crítica.
5. Optimizar por meshopt y KTX2/Basis en build. Comprimir sin alterar silueta toon; conservar fuente `.blend` fuera del paquete público si contiene capas de trabajo.
6. Prueba visual con luz clara/oscura, zoom de juego y daltonismo; verificar nombres originales y que no haya recursos de terceros sin licencia.

## Carpetas propuestas

```text
clanes/
  index.html
  manifest.webmanifest
  src/
    app/             # entrada, escenas, adaptador UI
    sim/             # reloj fijo, estado, órdenes, sistemas puros
    path/            # grillas, costes, flow fields, obstáculos
    render/          # Three.js, instancias, cámara, LOD, selección
    content/         # catálogos por clan, misiones, mapas
    audio/           # bancos, mezclador y accesibilidad
  assets/
    models/<clan>/   # glTF/GLB y miniaturas
    textures/ audio/ maps/
  docs/ tests/ prueba-rendimiento/ vendor/
```

La demo de fase 1 es autocontenida bajo `prueba-rendimiento/`; no es aún la estructura de producción.

## Pruebas y criterios

- Unitarias con `node --test` para flow fields, pasos fijos, órdenes válidas, economía y combate determinista. Semillas y casos pequeños legibles.
- Integración de simulación sin WebGL: misma semilla + mismo registro de órdenes debe generar hash de estado igual en 1× y en pasos de pared agrupados.
- Renderer: prueba manual en escritorio y teléfonos Android/iOS objetivo. Inspeccionar toque, arrastre, pellizco, pérdida/restauración de contexto, giro y cambio de pestaña.
- Rendimiento: 200/400/800 entidades, campo estático y mapa denso; 60 s por escenario, mediana y p1 FPS, CPU/GPU, memoria, temperatura y consumo. Capturar modelo exacto del teléfono y navegador.
- Accesibilidad: contraste de clanes, forma además de color, texto mínimo legible, reducir movimiento y volumen, silenciar música/efectos por separado.
- CI: Node LTS para pruebas y validación de assets; publicar a Pages solo después de PR y aprobación de fase. La demo CDN requiere red y por sí sola no prueba instalación offline.
