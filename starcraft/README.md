# StarCraft TMG — entrenador de mesa

Guía paso a paso para dos personas con figuras y dados reales. `index.html` abre el
entrenador; `mesa.html` conserva la vista de referencia de la etapa 1. Ambas usan
español por defecto y el botón ES/EN. Sin instalación, compilación ni dependencias.

## Abrir y comprobar

Desde la raíz del repositorio:

```sh
python3 -m http.server 8836 --bind 127.0.0.1
# Chrome: http://127.0.0.1:8836/starcraft/
node --test starcraft/tests/*.test.mjs
git diff --check
```

Usar HTTP, no `file://`. Con el Chrome visible `codex-browser` disponible, y el
servidor anterior abierto, las comprobaciones reproducibles son:

```sh
python3 starcraft/qa/browser-smoke.py
python3 starcraft/qa/translation-audit.py
```

Las pruebas del navegador usan una sesión propia `starcraft-entrenador`, datos
sintéticos en el origen local 8836 y capturas en
`/home/jdiaz/proyectos/entregas/equipo/starcraft/entrenador/`. Sustituyen solo las
partidas sintéticas de ese origen de prueba. No lanzan ni cierran Chrome.

## Uso

1. Indica quién lleva cada facción, quién empieza y cuántas rondas dice la misión.
2. Sigue los cuatro momentos. Elige un grupo, cuenta sus figuras y elige su acción.
3. Resuelve una ventana por paso. La app multiplica los dados y te pide los éxitos
   reales; solo genera tiradas al tocar «Tirar por mí».
4. «Listo» pone la fichita del grupo en la app; colócala también junto a las figuras.
   El siguiente botón cambia de jugador. «Paso» renuncia al resto del momento y
   exige confirmación; en Combate confirma además que no quedan grupos por pelear.
5. «Atrás» deshace la última ventana, incluidos sus contadores. «Ver carta» permite
   consultar cualquier ficha y regresar al mismo paso. El contenido de la carta se
   desplaza dentro de un panel separado del botón de regreso.
6. Registra puntos según la misión. Los empates y discrepancias de fuentes aparecen
   como dudas, con citas, sin elegir una regla por los jugadores.

El idioma se guarda como `starcraft-tmg-language`; el entrenador usa
`starcraft-tmg-entrenador-v1` y la mesa anterior `starcraft-tmg-etapa1-v1`.
Recargar conserva el paso actual, pero el historial de «Atrás» pertenece a la
visita actual. Un guardado dañado se rechaza sin impedir empezar otra partida.
Si el navegador bloquea almacenamiento, se puede jugar y cambiar idioma durante
la visita; no hay sincronización entre dispositivos.

## Datos, contenido y límites

- `docs/GUION_ENTRENADOR.md` gobierna tono, ventanas y reglas del entrenador.
  `trainer.mjs` compone el motor existente `game.mjs`; `coach.mjs` presenta los pasos.
- `card.mjs` presenta las cartas compartidas: retrato, fichas de atributos, armas,
  texto de carta, explicación práctica, coste real CP/BM y glosario citado.
  Los originales ingleses se leen de Data Disc; español es traducción no oficial.
- `data/units.json` y `data/glossary.json` conservan las fuentes íntegras.
  `data/es.json`, `data/glossary-es.json` y `data/ability-tips.json` son capas de lectura.
  No se infiere el significado de palabras clave ausentes del glosario.
- `locale.mjs` protege el almacenamiento de idioma; `coach-en.mjs` traduce solo la
  presentación, conservando claves de acciones, valores y nombres de jugadores.
  `guide-en.mjs` traduce la referencia anterior de mesa.
- Ocho diagramas propios en `img/diagramas/`, sin arte de Blizzard. La versión
  inglesa de sus rótulos se genera en memoria desde los mismos SVG. Ocho retratos
  de Antigravity en `img/unidades/`; si falta un archivo, aparece una inicial.
- El contador usa las armas de base: RoA, Hit, Surge D3, Armour, Evade, HP y Damage.
  Ejemplo: 6 Soldados → 12 dados → 3+ → Zerglings con armadura 6+; sin permiso de
  esquiva, no la aplica. Ocho impactos, potenciación 2 y una salvación dejan 7 de daño.
- Posiciones, visibilidad, figuras elegibles, bajas, suministro de misión y recursos
  se comprueban en la mesa. Habilidades, mejoras y modificadores se explican, pero
  no se aplican automáticamente al contador; las armas con palabras clave lo avisan.
- Las discrepancias se conservan en `data/README.md`. Integración, publicación y
  despliegue corresponden a Claudi; esta entrega no incluye push ni PR.
