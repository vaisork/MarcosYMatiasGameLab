# Lote de Edran · 17/12/2026

Desde clanes, ejecutar `bash tools/arte/build.sh [ruta-absoluta-concepto-3.png] [directorio-temporal]` con Blender 5.2.3 y Node 22. Los valores predeterminados apuntan a la hoja aprobada y a v1-tmp de la entrega. Usar un directorio temporal dedicado. El atlas de 512² comparte muestras UV del concepto de Javier y trazos generados por el script. COLOR_0 contiene la oclusión de 16 rayos por vértice y el degradado de altura. Los GLB intermedios se quedan en la carpeta temporal.

El exportador comprueba límites y canales, compacta los atributos y comparte tela.png entre todos los glTF. Los LOD de 1.120 triángulos reutilizan las poses del esqueleto principal. La animación casa se combina con estrellas en el juego. La torre y el cobertizo están disponibles para construcción, el arranque de la misión solo concede el Granero Mayor.

Fuentes de herramientas y licencias locales

- @gltf-transform/core 4.2.1 y property-graph 3.0.0 de npm, módulos modernos con importación relativa en vendor/gltf-transform.
- Three.js r180 con GLTFLoader y BufferGeometryUtils de examples/jsm de la misma versión, importaciones relativas en vendor/three.
- Catálogo consultado en /home/jdiaz/proyectos/conocimiento/07-Agentes/Catalogo-de-herramientas-de-produccion-visual.md §13. Dirección y presupuesto de PLAN_DE_JUEGO §8 y encargo de Javier del 17/12.
- pmndrs/postprocessing 6.38.0 de npm, build ESM con importación relativa de Three.js en vendor/postprocessing. Licencia Zlib incluida.

## Ronda 3 · Biblia de Creative Architect del 17/12/2026

Para reconstruir los modelos, junto al directorio `concepto-2d/` debe existir `direccion-arte/hojas/` con los originales aprobados de 1672 × 941. El atlas conserva el jubón y la cara del Zanquero de concepto-3 y toma las otras caras de las hojas 01, 03, 04 y 05. El montaje de retratos del HUD en `assets/edran/retratos.png` es una lámina independiente de ocho vistas frontales de esos modelos, en celdas de 128 px. Las ilustraciones fuente permanecen fuera del repositorio.

El Zanquero mide 1,50 veces el Hortelano con el equipo puesto. Los humanos usan unas cinco cabezas sin contar zancos, capucha o herramienta. La escala de la casa y la torre es 0,91 y la del granero 0,75. En juego las alturas son 2,69, 4,83 y 3,77 celdas respectivamente. La casa inicial es decorado. El único centro seleccionable sigue siendo el Granero Mayor. La empalizada se exporta aparte de la cerca de huerto.

La cámara de juego tiene 32° de campo vertical y 52° de inclinación. La prueba de carga conserva el alejamiento del banco de la ronda 2 y su atlas de poses. Las sombras proyectadas comparten transformaciones y poses con los modelos. El búfer de esténcil limita cada píxel a una sombra proyectada y una elipse independiente aporta el contacto.

La acequia empieza seca en la misión 1. Para probar el agua desde el módulo de la aplicación, llamar a `view.setWaterReleased(true)` y revertir con `false`. La simulación todavía no emite una liberación de agua. La victoria por entregas y las reglas de paso siguen intactas. En el HUD, «+ Grupo» asigna la selección al primer número libre. Mantener un grupo existente sigue reemplazándolo.

## Ronda 4 · 18/12/2026

La cámara abre y vuelve a casa a 0,89×, con tope de 1,6×. La altura se mide de extremo a extremo de la silueta renderizada, incluido el equipo. La vista horizontal desplaza el centro para evitar el borde del mapa. La prueba de carga conserva su encuadre de 50 tropas. A escala de mapa, con la cámara quieta, el render dibuja la niebla y el minimapa un fotograma después de calcular la visibilidad para repartir el trabajo.

El golpe usa los fotogramas 1 a 3 del clip de ataque como preparación. En el cuarto se sincronizan el destello, el polvo y los dos fotogramas de reacción del objetivo. La simulación conserva sus tiempos. Las barras se dibujan al final para que el polvo de otra unidad no oculte el contorno. En la tarjeta de Zanquero, «Tropas y obras» conserva el acceso a la hoja y la habilidad ocupa dos celdas.

El atlas reserva cuatro muestras para paja sombreada, saco, tejamanil y desgaste. El retrato del Zanquero usa una cámara ortográfica de 3,68 unidades centrada a altura 3,24 y profundidad 0,2. El cauce baja 0,20 celdas entre taludes y mantiene el cruce a nivel junto a las tablas. El cambio solo afecta a la malla de terreno.
