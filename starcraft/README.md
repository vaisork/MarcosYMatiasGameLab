# StarCraft TMG — etapa 1

Guía local en español para dos personas en una pantalla. HTML, CSS y módulos JS,
sin instalación, compilación, servicios externos ni dependencias. Incluye 11 fichas
del 2P Starter Set, referencias de mejoras, cuatro fases, activaciones alternadas,
iniciativa, contador de ronda, Supply disponible y VP manuales.

## Abrir y probar

Desde la raíz del repositorio:

```sh
python3 -m http.server 8791 --bind 127.0.0.1
# Abrir http://127.0.0.1:8791/starcraft/
node --test starcraft/tests/*.test.mjs
git diff --check
```

Servir por HTTP permite cargar los JSON y módulos. No abrir `index.html` mediante
`file://`. El navegador guarda una partida bajo `starcraft-tmg-etapa1-v1`.
Errores de acceso, cuota o contenido inválido de localStorage se comunican sin
impedir una nueva partida. No hay sincronización entre teléfonos en esta etapa.

## Uso

1. Asigna nombres y lados. Indica las rondas de la misión y registra quién recibe
   el marcador inicial tras el Roll-Off (Part 8.2.2).
2. Resuelve efectos de inicio y ajusta Supply según tu misión. Quien tiene
   iniciativa elige quién activa primero en cada fase (Part 8.2).
3. «Siguiente paso» confirma una activación completa realizada en mesa y cambia
   de jugador. «Pasar» renuncia al resto de activaciones; el primer pase recibe el
   marcador de iniciativa. Dos pases llevan a la siguiente fase (Part 8.2.1).
4. En Combate, confirma que no quedan unidades trabadas elegibles antes de pasar.
   La app no conoce las posiciones ni las bajas (Part 8.8).
5. Sigue los seis pasos de Puntuación, salvo final de partida en la comprobación.
   Actualiza VP manualmente. El empate de iniciativa exige registrar el ganador
   de la tirada; no se elige aleatoriamente (Part 8.9).
6. Abre fichas de ambos lados para ver armas, habilidades y condiciones según la
   fase. Las invocadas no están automáticamente en mesa. Las mejoras no están
   aplicadas: se consultan dentro de «Ficha completa y mejoras».

## Decisiones y límites

- `game.mjs`: transiciones puras y persistencia validada; `guide.mjs`: resúmenes con citas;
  `app.mjs`: interfaz. `data/units.json` permanece íntegro; traducción en `data/es.json`.
- Se conservan datos nulos: no se inventa velocidad, evasión o armas para estructuras.
- Los contadores no calculan ejército, Supply de bajas ni puntos de misión. El
  Supply disponible se muestra ilimitado en la última ronda (Part 8.3.1).
- Las habilidades `Any` siguen requiriendo sus desencadenantes y, si son activas,
  la activación de la unidad. No se habilitan activas en Puntuación (Part 10.2).
- Las discrepancias de las fuentes están documentadas en [data/README.md](data/README.md),
  incluida la diferencia de empate/control entre el inicio rápido y Part 8.9.1.
- Etapas de partida compartida y árbitros quedan fuera. El portal y otros juegos
  no se modifican. Revisión e integración corresponden a Claudi.
