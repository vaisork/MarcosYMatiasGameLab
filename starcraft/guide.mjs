// Summaries translated from the supplied official PDFs, not a copy of the full rulebook.
export const GUIDE = [
  {
    title: 'Movimiento', original: 'Movement', ref: 'Inicio rápido, p. 6–7; Part 8.4–8.5',
    summary: 'Activa una unidad y elige una acción: Desplegar (Deploy), Mover (Move), Retirarse (Disengage) o Mantener posición (Hold).',
    steps: [
      ['Desplegar desde reservas', 'Comprueba que su Suministro actual (Current Supply) cabe en el disponible. Desde el borde de entrada (Entry Edge), mueve la miniatura líder hasta su Velocidad (Speed) y coloca las demás en Coherencia (Coherency). Respeta la zona de influencia enemiga.', 'Inicio rápido, p. 6; Part 8.3.2–8.3.3, 8.5.5'],
      ['Mover una unidad no trabada', 'Elige la miniatura líder, mide su recorrido hasta su Velocidad y coloca las demás en Coherencia. No atravieses miniaturas enemigas, miniaturas amigas de otras unidades ni terreno de Tamaño (Size) 2 o más. No termines a 1″ o menos de una unidad terrestre enemiga. Consulta las excepciones de terreno y vuelo.', 'Inicio rápido, p. 6–7; Part 8.5.2–8.5.3'],
      ['Retirarse de un combate', 'Mueve la unidad trabada (Engaged) para salir del alcance de todos los enemigos. Las miniaturas que no puedan salir se destruyen; si la líder no puede salir, falla la retirada y se retira a la líder. No podrá disparar ni cargar en Asalto esta ronda, salvo que su Supply supere el Supply combinado de los enemigos con los que estaba trabada.', 'Inicio rápido, p. 6; Part 8.5.4'],
      ['Mantener posición y marcar', 'Mantener posición no realiza otra acción y cuenta como activación. Tras la activación, coloca el marcador con el lado Movimiento visible. Al pasar, marca también las unidades amigas en mesa que no se activaron.', 'Inicio rápido, p. 6–7; Part 8.4.1–8.4.2, 8.5.1'],
    ],
  },
  {
    title: 'Asalto', original: 'Assault', ref: 'Inicio rápido, p. 7–8; Part 8.6–8.7',
    summary: 'Comprueba los marcadores de Movimiento. Activa una unidad: Ataque a distancia (Ranged Attack), Carga (Charge), Carrera (Run) o Mantener posición (Hold). Las unidades en Reservas (Reserves) no actúan.',
    steps: [
      ['Elegir objetivo de disparo', 'Comprueba alcance, Línea de visión (Line of Sight) y tipo de objetivo del arma. Un atacante no trabado no puede disparar a una unidad trabada; uno trabado solo dispara a enemigos con los que esté trabado. Respeta las excepciones de las armas.', 'Inicio rápido, p. 7; Part 8.7.3'],
      ['Resolver el ataque a distancia', 'Suma los dados de Ataques por miniatura (RoA) y, si procede, un dado de Potenciación (Surge). Tira para Impactar (Hit); resuelve Surge si coincide el tipo; tira Armadura (Armour) y Evasión (Evade) solo si está permitida. Multiplica los dados restantes por Daño (DMG) y retira bajas. Resuelve por completo cada lote de armas antes del siguiente.', 'Inicio rápido, p. 7; Part 8.7.4–8.7.5'],
      ['Cargar', 'Solo unidades terrestres. Declara todos los objetivos sin necesitar Línea de visión. Tira 1D6 y suma Velocidad, salvo habilidad. La líder debe alcanzar legalmente a 1″ o menos de todos los objetivos declarados sin trabar otros. Si falla, no se mueve y termina su activación. Si tiene éxito, prioriza contacto de peanas, luego alcance de trabazón y finalmente Coherencia.', 'Inicio rápido, p. 8; Part 8.7.7'],
      ['Correr, mantener posición y marcar', 'Correr es un movimiento normal de una unidad no trabada. Mantener posición no realiza otra acción. Al terminar una activación, voltea el marcador al lado Asalto. Al pasar, voltea los marcadores de las unidades que aún no se activaron.', 'Inicio rápido, p. 7; Part 8.6.1–8.6.2, 8.7.1–8.7.2'],
    ],
  },
  {
    title: 'Combate', original: 'Combat', ref: 'Inicio rápido, p. 8; Part 8.8',
    summary: 'Alternen activaciones de unidades trabadas (Engaged). El combate es obligatorio para ellas. Solo pasa cuando ya no tengas unidades trabadas elegibles sin activar.',
    steps: [
      ['Cerrar filas (opcional)', 'Mueve la líder hasta 3″, terminando más cerca del enemigo con el que esté trabada, sin crear nuevas trabazones. Recoloca las demás para maximizar contacto de peanas. Las miniaturas ya en contacto de peanas no se mueven.', 'Inicio rápido, p. 8; Part 8.8.1'],
      ['Elegir atacantes', 'Atacan las miniaturas en primera fila (Fighting Rank), a 1″ o menos del enemigo, y las de apoyo (Supporting Rank), en contacto de peanas con una miniatura de su unidad en primera fila. No requiere Línea de visión.', 'Inicio rápido, p. 8; Part 8.8.1'],
      ['Resolver ataques y bajas', 'Usa la secuencia de dados del ataque a distancia con armas de Combate. Si una miniatura tiene varias, elige una. Evasión solo si una habilidad la permite. Retira primero miniaturas fuera de las filas, luego apoyo y al final primera fila; conserva hasta el final las que mantienen la trabazón.', 'Inicio rápido, p. 8; Part 8.8.1, 8.7.5'],
      ['Terminar activación', 'Retira el marcador de activación. Si una unidad deja de tener enemigos a 1″ o menos, deja de estar trabada y ya no puede activarse en esta fase si aún no lo había hecho.', 'Inicio rápido, p. 8; Part 8.8'],
    ],
  },
  {
    title: 'Puntuación y limpieza', original: 'Scoring & Cleanup', ref: 'Inicio rápido, p. 8; Part 8.9',
    steps: [
      ['Controlar marcadores', 'Para disputar un marcador: unidad en mesa, en Coherencia, una miniatura a 3″ o menos con Línea de visión y a la misma elevación. Suma el Supply actual de las unidades que lo disputan. El total mayor toma el control. El control persiste (Sticky Control): un empate no lo transfiere; conserva el dueño anterior o permanece neutral si nunca tuvo dueño. Una unidad con Supply 0 puede controlar si ningún enemigo disputa. Las unidades voladoras, las Enterradas (BURROWED) y las Estructuras (Structure) no disputan. Aplica las excepciones de las cartas. En la última ronda, las unidades aún en Reservas cuentan como destruidas para puntuar.', 'Reglamento, p. 69–72; Part 8.9.1, 8.10; Data Disc: Structure. Pendiente: confirmar la discrepancia con el empate del inicio rápido, p. 8 (Part 8.9.1).'],
      ['Anotar puntos', 'Ambos jugadores puntúan simultáneamente según su carta de misión. Actualiza los contadores de Puntos de victoria (VP) con lo resuelto en mesa.', 'Inicio rápido, p. 8; Part 8.9.2'],
      ['Comprobar el final', 'La partida termina si se cumple una victoria especial, un jugador no tiene miniaturas en mesa ni unidades en Reservas, o es la última ronda. Si un jugador queda sin fuerzas, añade manualmente 10 VP al superviviente antes de finalizar.', 'Inicio rápido, p. 8; Part 8.9.3'],
      ['Efectos de fin de ronda', 'Resuelve las habilidades de final de ronda. Quien tiene el marcador de primer jugador resuelve primero sus efectos; cada efecto se resuelve por completo antes del siguiente.', 'Inicio rápido, p. 8; Part 8.9.4'],
      ['Limpiar y recuperar', 'Retira fichas y marcadores excepto daño, misión, indicadores de facción que representan control y los que Permanecen en juego (STAY IN PLAY). Voltea boca arriba las cartas tácticas y de facción agotadas.', 'Inicio rápido, p. 8; Part 8.9.5'],
      ['Determinar iniciativa', 'El jugador con menos VP recibe el marcador de primer jugador. Si empatan, hagan una tirada enfrentada (Roll-Off): cada jugador tira 2D6, suma y repite los empates. El ganador recibe el marcador. Comienza la siguiente ronda.', 'Inicio rápido, p. 3, 8; Part 3.2, 8.9.6'],
    ],
  },
];
