# Edran · La acequia seca · 17/12/2026

La referencia vigente es la hoja concepto-3 de Javier y el apartado 8 de PLAN_DE_JUEGO. El lote de Valdren combina jubón acolchado, madera con veta, pañuelos rojos, herrajes y lino. El sombrero identifica al Hortelano, los zancos y escudo al Zanquero, la honda al Hondero y el carro reforzado al Carretero. La banda lleva capucha roja. El Granero Mayor tiene tejas rojas, el cobertizo amarillo deja visibles las pacas y la torre verde se alza sobre vigas cruzadas.

Ver [arquitectura](ARQUITECTURA.md) y [receta del lote](../tools/arte/README.md). Las indicaciones siguientes documentan un prototipo retirado.

## Histórico de la escaramuza

La partida se lee como una maqueta de Nimbora: zonas de arena alrededor de las bases, lomas de piedra, copas agrupadas y agua turquesa. Las texturas de color salen de la semilla y no cambian la altura lógica, las rutas, los recursos ni la economía.

- **Dosel:** madera clara, formas redondeadas, hojas en capas y frutos ámbar. El Nido de Raíces parece habitado y el Semillero se reconoce por el capuchón verde y la bolsa.
- **Forja Errante:** plataformas con ángulos rectos, metal azul petróleo y un remate cobrizo. Las insignias usan siluetas distintas además de color.
- **Interfaz:** recursos separados, mapa con el encuadre de la cámara y mandos en los bordes. El mapa respeta la niebla de partida y no muestra rivales que el jugador no puede ver.
- **Rendimiento:** decorado y sombras de contacto en lotes de instancias. Sin texturas externas nuevas ni mapas de sombras. Alegreya se sirve localmente; su licencia está en `assets/OFL-Alegreya.txt`.

La escaramuza sigue siendo la de fase 2. No se añade campaña, un tercer clan ni reglas nuevas.

## Semillas al alba (28/11/2026)

La primera misión usa el mismo tablero al amanecer. Todo vive en `src/render/` y `assets/*.css`; la simulación no cambia por el arte.

- **Luz y cielo.** Paleta `dawn` en `nimbora.mjs` (mismos nombres de tono que `colors`). Rampa toon de cuatro tonos con sombras frías violeta y sol cálido bajo desde el este, más un contraluz azul tenue. El lienzo es transparente y el cielo es un degradado CSS en `.campaign-mission` (lila, rosa, melocotón, crema), así la niebla sin explorar se lee como bruma matinal y no como noche.
- **Personajes.** Semillero con cara (ojos, mejillas), capuchón con brote, cinturón, brazos y piernas articulados. Las extremidades giran sobre un pivote (`swing`, `pivot` en el modelo); la marcha, el bamboleo y el giro suave salen de `motion.mjs`. Al cargar, los brazos van al frente y la carga (cesta verde o cristal) va en las manos. Trabajar en un huerto mueve los brazos; depositar aplasta y estira (squash & stretch) al Semillero y al Nido; recoger da un saltito.
- **Nido de Raíces.** Puerta, ventanas y farol con emisivo cálido, raíces, estandarte con viento y un hongo. Las hojas marcadas `sway` se mecen; las piezas pequeñas (`plain`) no llevan contorno para no ensuciar la silueta.
- **Mundo.** Viento por shader (`wind()`) en copas, matorrales y ondas del agua: un uniforme de tiempo, cero actualizaciones de matrices. Agua con brillo animado en el fragmento. Flores de pradera cerca de la base, sombra de contacto bajo cada árbol, polen dorado (`Points` con deriva en el shader) y bayas en los huertos.
- **Respuesta.** Anillo pulsante y chincheta sobre lo seleccionado; marcador en el suelo donde se dio la orden (verde recolectar, dorado mover); destellos al recoger y al depositar; confeti en los hitos 25/50/75 % con aviso grande (`.milestone-toast`) y lluvia de confeti de tres segundos al ganar. Lo derrotado desaparece en estrellas. Sin sangre ni explosiones.
- **Eventos.** Si la simulación expone `game.events` (id, tick, type), el render los consume por id (`consume()`): `order-confirmed`, `cargo-ready`, `deposit`, `milestone`, `victory`, `worker-joined`, `challenge-earned`, `choice-made`, `worker-idle`. Sin eventos, `diff()` deduce lo mismo del estado. Ningún enganche en `main.mjs` es necesario.
- **HUD.** Tarjetas crema con tinta oscura, botones de 56–60 px con icono (máscaras SVG en CSS) para el pulgar, etiquetas de recurso con punto de color, barra de progreso con degradado, diálogo de victoria con entrada animada. Vertical 393×740 y horizontal 1366×768 verificados.
- **Movimiento reducido.** `prefers-reduced-motion` apaga viento, polen, pulsos y squash; la marcha se mantiene porque comunica estado. Las partículas duran menos.
- **Presupuesto.** Todo instanciado; 16 instancias por pieza en misión (256 en escaramuza). Sin sombras dinámicas ni postproceso. Pixel ratio máximo 1.5.
