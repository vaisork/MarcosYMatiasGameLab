# Lote de Edran · 17/12/2026

Desde clanes, ejecutar `bash tools/arte/build.sh [ruta-absoluta-concepto-3.png] [directorio-temporal]` con Blender 5.2.3 y Node 22. Los valores predeterminados apuntan a la hoja aprobada y a v1-tmp de la entrega. Usar un directorio temporal dedicado. El atlas de 512² comparte muestras UV del concepto de Javier y trazos generados por el script. COLOR_0 contiene la oclusión de 16 rayos por vértice y el degradado de altura. Los GLB intermedios se quedan en la carpeta temporal.

El exportador comprueba límites y canales, compacta los atributos y comparte tela.png entre todos los glTF. Los LOD de 1.120 triángulos reutilizan las poses del esqueleto principal. La animación casa se combina con estrellas en el juego. La torre y el cobertizo están disponibles para construcción, el arranque de la misión solo concede el Granero Mayor.

Fuentes de herramientas y licencias locales

- @gltf-transform/core 4.2.1 y property-graph 3.0.0 de npm, módulos modernos con importación relativa en vendor/gltf-transform.
- Three.js r180 con GLTFLoader y BufferGeometryUtils de examples/jsm de la misma versión, importaciones relativas en vendor/three.
- Catálogo consultado en /home/jdiaz/proyectos/conocimiento/07-Agentes/Catalogo-de-herramientas-de-produccion-visual.md §13. Dirección y presupuesto de PLAN_DE_JUEGO §8 y encargo de Javier del 17/12.
- pmndrs/postprocessing 6.38.0 de npm, build ESM con importación relativa de Three.js en vendor/postprocessing. Licencia Zlib incluida.
