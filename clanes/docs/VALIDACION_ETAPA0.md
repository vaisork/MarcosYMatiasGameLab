# Etapa 0 no artística — validación de la retoma

Fecha: 29/11/2026. Fuente: encargo directo de Javier y comprobaciones locales de Codi. Clasificación: evidencia técnica del proyecto; no es validación de producción.

Rama `codex/clanes-etapa0`, WIP recibido `e3b3cce5`, árbol inicialmente limpio. `origin/main` coincide con `git ls-remote origin refs/heads/main`: `7d03c8293302fb10541f63ed845442b754c98286`. No se actualizó la rama ni se publicaron cambios. La retoma cambia pruebas y documentación; controles, simulación, render y Three.js vendorizado proceden de los dos commits WIP.

## Corrección y pruebas

La prueba «a defended harvest wins through normal orders; the same undefended opening loses» exigía 3★ a una estrategia que depositaba 80 Carga al tick 7229 (4:00.967), sin robos. Según la regla de menos de 3:30, le corresponden 2★. No se relajó el límite ni se alteraron recursos, IA o balance para hacerla pasar.

La regresión ahora compara tres partidas con órdenes normales: desatendida pierde a 6:00; defensa más reasignación al huerto cercano logra 2★ a 4:01; priorizar el huerto lejano logra 3★ al tick 4886 (2:42.867). Comprueba depósito, ausencia de robos, tiempo y al menos tres oleadas. No atribuye causalidad exclusivamente a la defensa, porque la reasignación también cambia.

`node --test clanes/tests/*.test.mjs`: **53/53 pasan**. Incluye máquina de gestos, impacto mínimo de 44 px CSS, órdenes inteligentes, determinismo de la IA, pago y reserva finita de salteadores, retirada, robo/penalización, polvo, derrota, estrellas, construcción, cola y persistencia. `git diff --check`: sin errores.

## Navegador y capturas

Chrome visible de `codex-browser`, CDP `127.0.0.1:9222`; servidor local del worktree en `127.0.0.1:8879`. Se reutilizó el script de QA de la entrega. Eventos Pointer/teclado sintéticos en DOM por CDP: no equivalen a un dedo físico ni a inyección táctil nativa.

- 390×844 y 1366×768: caja de dos Zanqueros y orden al huerto; grupos, Libres/Ejército, doble toque, minimapa, cámara, construcción con Confirmar, órdenes en pausa y Tab. Los controles del HUD conservan sus nodos durante la selección.
- 21 blancos visibles del HUD por tamaño: mínimo 48×48 px y dentro de pantalla. La función pura de impacto prueba el diámetro de unidad ≥44 px independientemente del radio visual.
- Caja y orden automatizadas: 186 ms y 181 ms; seis resoluciones contadas, cero fallos por tamaño. Son comprobaciones automatizadas, no resultados de usabilidad humana.
- Capturas inspeccionadas: `/home/jdiaz/proyectos/entregas/equipo/clanes/etapa0/etapa0-390x844.png` y `/home/jdiaz/proyectos/entregas/equipo/clanes/etapa0/etapa0-1366x768.png`.

## Rendimiento: no certificado

La muestra de 60.075 s con 40 tropas y 10 salteadores produjo **cero callbacks de requestAnimationFrame y cero cuadros**. Chrome 155, Linux, ANGLE/Mesa Intel HD Graphics 5500. `game.tick` quedó en 15, el avance previo a iniciar el bucle. Una comprobación independiente ejecutó un temporizador, pero no el callback de animación. También se comprobó una pestaña nueva del mismo Chrome; no se lanzó otro navegador ni se cambió su configuración.

La llamada directa a `view.draw()` sí dibujó un cuadro: 149 draw calls y 104224 triángulos. Eso no mide FPS. Los valores cero en `rendimiento.json` significan **muestra inválida**, no cero FPS del juego. No se usó tiempo virtual ni se sustituyó el bucle de animación para simular una medición. La pausa/animación temporal y los gestos mantenidos dependientes de cuadros requieren repetir la integración con callbacks activos; sus reglas puras sí pasan en Node.

## Criterios de §9

| Criterio | Estado de esta entrega |
|---|---|
| Adulto: caja y orden ≤3 toques y <4 s; niño al segundo intento | Flujo automatizado de caja + toque pasa; prueba humana pendiente |
| Fallos <10 % durante 3 min grabados | Contador funciona; sesión humana grabada pendiente |
| Controles ≥48 px y blanco de unidad ≥44 px | Verificado en HUD de ambos tamaños y pruebas de impacto |
| Novato falla 3★; niño consigue 1★ en ≤3 intentos | Resultados 0/2/3★ probados; calibración humana pendiente |
| 40 tropas + 10 salteadores, mediana ≥30 FPS y p1 ≥20 en teléfono | Pendiente; muestra de escritorio inválida y Android no accesible |
| HUD sin reconstrucción completa al seleccionar | Verificado: los nodos persisten |
| Lote de arte 1 y sus criterios | Fuera de este encargo; render provisional conservado |
| PR, CI, Android físico y video de 60 s | Sin publicación por encargo; no realizados |

Próxima consumidora: Claudi para revisar diff y pruebas, registrar commit e integrar por el flujo autorizado. Repetir la muestra de rendimiento con Chrome entregando cuadros; luego comprobar Android físico y sesiones de Javier/Marcos. La aceptación completa de Etapa 0 sigue pendiente.

## Ajustes tras la prueba de Javier (29/11/2026)

Javier jugó la etapa 0 en su celular: «no puedo moverme en el mapa», «me atacaron y los monitos no hacían nada», «los pones a recabar recursos y no regresan con el recurso», «me atacaron demasiado pronto», «se mueven muy rápido como hormigas».

- Gestos: un dedo mueve el mapa, dos dedos hacen zoom (y mueven); mantener y arrastrar = caja. El ajuste «Un dedo: cámara» queda activado por defecto.
- Cosecha: 8 s por carga (antes 30 s, se veía como obrero parado). Huerto ocupado o agotado: el Hortelano pasa solo al huerto libre más cercano. Tras huir de un golpe vuelve a su trabajo.
- Defensa: soldados desocupados a ≤8 celdas responden al atacante de un aliado.
- Ritmo: todas las unidades caminan a la mitad (`WALK = .5` en `engine.mjs`); primer asalto a 1:15 (antes 0:40), luego cada 25 s.
- Meta: 200 Carga (huertos 60/80/220). Simulación con órdenes normales: desatendido pierde; defensa + ruta cercana gana 1★ con robos; defensa + huerto lejano 3★ a 2:22 sin robos.
