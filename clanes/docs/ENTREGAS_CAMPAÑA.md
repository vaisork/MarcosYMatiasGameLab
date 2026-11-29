# Guerra de Clanes: campaña y calidad

Encargo continuo de Javier, 28 de noviembre de 2026. El mundo vigente es Vaisgard según `PLAN_DE_JUEGO.md`; Nimbora pertenece a las entregas históricas. La referencia es el pulido de Clash of Clans, no su estética literal, sus aldeas ni su economía. De su [campaña individual](https://support.supercell.com/clash-of-clans/en/articles/single-player-attacks-2.html) tomamos el patrón de una estrella suficiente para avanzar, reintentos libres y objetivos adicionales para quien quiera dominar la misión.

Retoma de Codi del 29/11/2026: alcance directo limitado a Etapa 0 no artística, sobre `e3b3cce5`, sin push, PR ni merge. Las 53 pruebas pasan; [VALIDACION_ETAPA0.md](VALIDACION_ETAPA0.md) registra la corrección de la prueba, capturas y criterios pendientes. La etapa no se declara cerrada: faltan rendimiento válido, sesiones humanas y el lote artístico separado.

## Alcance vigente: etapas 0 a 3 de PLAN_DE_JUEGO.md

Actualización de Javier, 28/11/2026 (noche): la misión 1 pasa a ser «La acequia seca» y autoriza las etapas 1, 2 y 3 del plan (con la 0 como base). Gesto principal: arrastrar con un dedo para agarrar tropas. Lo que sigue en esta sección es el alcance anterior, ya reemplazado.

Antes: Javier indicó el 28 de noviembre que no autoriza trabajar en otra misión. La única entrega en curso es pulir de principio a fin la primera en Android, con controles para jugar con el pulgar. No ampliar la campaña ni desbloquear otra misión, aunque la primera cumpla estos criterios. Los títulos históricos del diseño no representan trabajo autorizado.

- Entender qué se busca al entrar y poder dar la primera orden sin que alguien explique el juego.
- Leer y tocar controles cómodamente en vertical, sin clic derecho ni teclado. El paisaje debe seguir funcionando.
- Distinguir lo que está seleccionado, confirmar órdenes, seguir a los Semilleros, notar depósitos y entender por qué una orden no se pudo completar. El sonido no es requisito para entender el juego; siempre se puede silenciar.
- Completar, repetir y guardar el mejor resultado de la primera misión sin depender de la conexión para el guardado.
- Verificar el recorrido real y el ritmo en Android físico al final; la emulación no sustituye el dispositivo ni certifica rendimiento.

## Entregas

1. **Base visual.** PR #950: Dosel/Forja, HUD, terreno y minimapa.
2. **Semillas al alba.** PR #951: objetivo de 80 Brotes, dos retos opcionales, estrellas, reintento y guardado local.
3. **Primer pase de gameplay táctil en la misma PR.** Órdenes grandes para Brote, Prisma, mover, parar, centrar y pausar. Una orden rápida asigna a un Semillero libre sin interrumpir a los demás; un toque permite seleccionar y reasignar a uno. Barra de objetivo, etiquetas visibles, avisos de depósito y audio opcional.

El siguiente incremento también es de esta misión: revisar legibilidad de la marcha y la carga, tiempo sin interacción entre entregas, y sensación de victoria en Android. Registrar evidencias, limitaciones y cambios. No fusionar ni publicar por cuenta propia.
