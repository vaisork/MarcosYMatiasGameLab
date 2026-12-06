# Datos del starter — 29/11/2026

`units.json` es una copia íntegra, sin transformar, de la descarga suministrada de
[SCTMG Data Disc API v1](https://sctmgdatadisc.com/api/v1/units.json).
La copia contiene 59 perfiles; la app selecciona exclusivamente los 11 IDs del
encargo mediante `STARTER_IDS` en `../game.mjs`.

- `dataVersion`: **67b4011ab183**.
- `meta.costs`: **Cost table 09.10.2026**.
- `meta.cards`: Official card sheets, waves 1–3 (v1.09.26); Wave 4 from Archon's official online card database (sc.starcraft-tmg.com); four Wave 4 bases from v1.10.26 card photos (see units' baseSource).
- SHA-256 de `units.json`: `57d8e0119b972e316a0576c2fa49589758714d65dd6192268ff301af869cc5e0`.
- [Documentación y permiso de uso no comercial](https://github.com/zariaskobold/sctmg-data-disc/blob/main/API.md).
- Fuente local: `/home/jdiaz/proyectos/entregas/equipo/starcraft/fuentes/datadisc/units.json`.

El aviso `meta.legal` se muestra íntegro en inglés y traducido en español en el pie:

> Unofficial, free fan tool. Not affiliated with, endorsed by, or sponsored by Blizzard Entertainment or Archon Studio. StarCraft® is a trademark or registered trademark of Blizzard Entertainment, Inc. in the U.S. and/or other countries. Card text and game data © Blizzard Entertainment, Inc. and © Archon Sp. z o.o., used for non-commercial reference.

## Traducción y selección

`es.json` conserva separadamente la traducción no oficial, solo en español. El
botón ES/EN muestra los nombres y textos originales desde `units.json`. Los
números, fases, costes, valores nulos y perfiles proceden del JSON original.

| Lado | IDs de los perfiles |
|---|---|
| Terran | `marine`, `marauder`, `medic`, `raynor` |
| Invocada Terran | `pdd` |
| Zerg | `zergling`, `roach`, `queen`, `kerrigan` |
| Invocadas Zerg | `omegaworm`, `roachling` |

Selección confirmada por el encargo del 29/11/2026 y su manual de montaje oficial
`StarCraft-2P-Starter-Set-FE_EN.pdf`. Las composiciones de Data Disc son opciones
para crear ejércitos, no el número de miniaturas incluido en la caja. Las mejoras
se presentan como referencia opcional; no se consideran compradas ni se mezclan
con las armas y habilidades de base en la vista por fase.

## Reglas y citas

Los resúmenes propios de `../guide.mjs` proceden de los PDFs oficiales entregados,
extraídos con `pdftotext -layout`. [Descargas oficiales](https://starcraft-tmg.com/es/downloads).
No se redistribuye el reglamento completo ni se usa texto o código de TMGCraft,
TMG Command u otros proyectos sin licencia.

- `StarCraft-TMG-Quick-Start-Rules_EN.pdf`: p. 3 (dados), p. 4 (fichas, Phase Boxes / Part 5.1.9), p. 5 (habilidades), p. 6–8 (fases), p. 9 (resumen). Las citas corresponden a páginas impresas; el PDF tiene cubiertas además de sus ocho páginas de contenido.
- `StarCraft-TMG_EN.pdf`: Parts 8.1–8.9.6 (secuencia, turnos, iniciativa, Supply y puntuación), 8.10 (resultado), 10.2–10.5 (habilidades y recursos). Se usa el reglamento completo para resolver diferencias con el inicio rápido.
- `StarCraft-TMG-FAQ_EN.pdf`, p. 5: reacciones fuera de activación, una por fase; primero el titular de iniciativa ante el mismo desencadenante.
- Las fichas citan el archivo de Data Disc, ID y `dataVersion`; sus Phase Boxes se interpretan según Part 5.1.9. Las activas `Any` requieren activación (Part 10.2), por lo que no aparecen como utilizables en Puntuación. Las pasivas y reacciones conservan sus condiciones, no garantizan una acción legal.

### Diferencias detectadas y pendientes

1. **Pendiente: confirmar la discrepancia del empate en Part 8.9.1.** Inicio rápido p. 8 dice que nadie controla en empate. Reglamento p. 69 especifica *Sticky Control*: el empate no transfiere el control anterior. La app muestra «Duda: decidan entre ustedes», con ambas citas. El guion recibido describe la discrepancia en orden inverso; no se resuelve automáticamente.
2. Inicio rápido p. 6 menciona escalada al inicio de Movimiento sin distinguir ronda 1. Part 8.3.1, p. 55, distingue suministro inicial en ronda 1, escalada en posteriores e ilimitado en la final. La app usa esa distinción; el contador sigue siendo manual.
3. Las referencias de Mover en inicio rápido p. 6 apuntan a 8.5.3; el reglamento separa Mover (8.5.2) y vuelo (8.5.3). Las citas de la app incluyen ambas secciones.
4. `Glial Reconstitution` del Roach conserva **1 CP**, tal como Data Disc advierte que aparece impreso. No se corrige por intuición a BM. **Pendiente: confirmar en la carta oficial de Roach (Part 5.2).**

Las reglas de invocación están en cartas de facción/tácticas, fuera de estas fichas:
no se inventan condiciones de entrada. La guía no decide elegibilidad física,
compras, bajas, recursos gastados ni puntuación de una misión específica.

## Retoma del entrenador · 30/11/2026

- `glossary.json`: copia íntegra de la fuente local entregada en
  `/home/jdiaz/proyectos/entregas/equipo/starcraft/fuentes/datadisc/glossary.json`.
- SHA-256: `0e2133f4b6e281daf6a45a843990ac27ea17ad230054d221405d181b8362b2e8`.
- `glossary-es.json` traduce las entradas necesarias, por ID, sin añadir reglas.
  Las explicaciones inglesas se leen directamente de la definición de Data Disc.
- `ability-tips.json` explica aplicación en mesa y utilidad, separada del texto
  de carta. Costes y condiciones siguen `units.json`; se conserva CP cuando
  aparece en una carta Zerg y se señala la duda.
- Término desconocido: «Duda: revisar reglamento Part 11»; interacción no descrita:
  consultar Part 10. Ninguna de estas explicaciones modifica dados automáticamente.
- Los retratos propios de Antigravity estaban incorporados en `96957b74`; la
  interfaz reutiliza esos ocho archivos y sus iniciales de reserva.
