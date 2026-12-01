// Only presentation is translated: action keys, form values and saved games stay stable.
// {0}, {1} preserve player names and numbers verbatim.
const messages = [
['GUÍA DE MESA','TABLE GUIDE'],['Preparen su primera ronda.','Prepare your first Round.'],['Elige los lados y sigue la partida aquí. Las fichas y el progreso quedan en este navegador.','Choose your sides and follow the game here. Cards and progress stay in this browser.'],
['Nombre del jugador 1','Player 1 name'],['Nombre del jugador 2','Player 2 name'],['Lado del jugador 1','Player 1 faction'],['Terran · Azul','Terran · Blue'],['Zerg · Morado','Zerg · Purple'],['Rondas según la misión','Rounds specified by the mission'],['Marcador de primer jugador','First Player Marker'],['Asignar tras la tirada','Assign after the roll'],['Jugador 1','Player 1'],['Jugador 2','Player 2'],
['El jugador 2 lleva el otro lado. Hagan una tirada enfrentada: 2D6 por jugador; repitan empates. El ganador asigna el marcador de primer jugador a cualquiera de los dos.','Player 2 uses the other faction. Roll-Off: each player rolls 2D6; reroll ties. The winner assigns the First Player Marker to either player.'],['Comenzar partida','Start game'],
['Partida finalizada','Game finished'],['Revisen el resultado según la misión. Si terminó por límite de rondas, gana quien tenga más VP; a igualdad, aplica el desempate de la misión. Sin desempate definido, es un empate.','Check the result using the mission. If the Round limit ended the game, the player with more VP wins. On equal points, use the mission tiebreaker. Without a defined tiebreaker, it is a draw.'],['Resultado conservado en este navegador','Result saved in this browser'],
['Preparar movimiento','Prepare Movement'],['Efectos de inicio: primero {0}','Start effects: {0} first'],['Resuelvan los efectos de inicio de ronda. Después comprueben el suministro disponible de ambos jugadores y actualicen los contadores.','Resolve Start of Round effects. Then check both players’ Available Supply and update the counters.'],
['Ronda 1: usa el suministro inicial de la misión. En rondas posteriores, aumenta la reserva por la escalada de la misión. En la última ronda la reserva es ilimitada. Disponible = reserva − suministro de unidades en mesa.','Round 1: use the mission’s starting Supply. In later Rounds, increase the pool using the mission’s escalation. In the last Round the pool is unlimited. Available Supply = pool − Supply of groups on the table.'],
['Preparar {0}','Prepare {0}'],['Decide quién empieza: {0}','Choose who starts: {0}'],['Quien tiene el marcador de primer jugador elige quién activa primero en esta fase.','The player with the First Player Marker chooses who activates first in this Phase.'],['Primer jugador en actuar','First player to act'],['Seleccionar jugador','Select player'],['Activa una unidad: {0}','Activate a group: {0}'],['{0} ya pasó. Continúa hasta terminar tus activaciones.','{0} has passed. Continue until your Activations are finished.'],['Ya no tengo unidades trabadas elegibles sin activar.','I have no eligible unactivated Engaged groups.'],
['Puntúan ambos jugadores simultáneamente','Both players score simultaneously'],['Determinen la iniciativa de la próxima ronda','Determine initiative for the next Round'],['Ambos jugadores · primero {0}','Both players · {0} first'],['Paso {0} de 6','Step {0} of 6'],['Comprobación en mesa','Check the table'],['Seleccionar resultado','Select result'],['La partida continúa','The game continues'],['Se cumple una condición de final','An end condition has been met'],['Última ronda: el siguiente paso finaliza la partida.','Last Round: the next step finishes the game.'],['Ganador de la tirada de desempate','Winner of the tiebreak roll'],['Registrar ganador','Record winner'],['Recibe el marcador: {0}.','Receives the marker: {0}.'],
['GUÍA DE PARTIDA / {0}','GAME GUIDE / {0}'],['Siguiente paso','Next step'],['Pasar','Pass'],['Turnos y pasar','Turns and passing'],['«Siguiente paso» cede el turno tras una activación. «Pasar» renuncia a las activaciones restantes de esta fase. El primero en pasar recibe la iniciativa para la siguiente fase. En Combate solo puedes pasar cuando no queden unidades trabadas elegibles sin activar.','Next step hands over the turn after an Activation. Pass gives up remaining Activations for this Phase. The first to pass receives initiative for the next Phase. In Combat, pass only when no eligible Engaged groups remain unactivated.'],['Cómo resolver esta fase','How to resolve this Phase'],
['Ronda {0}','Round {0}'],['Nueva partida','New game'],['TERRAN · INICIATIVA','TERRAN · INITIATIVE'],['ZERG · INICIATIVA','ZERG · INITIATIVE'],['suministro disponible','Available Supply'],['suministro ilimitado en la última ronda','Unlimited Supply in the last Round'],['Puntos de victoria','Victory Points'],['Contadores manuales según la misión y la mesa. suministro: Part 8.3.2 · VP: Part 8.9.2.','Manual counters following the mission and the table. Supply: Part 8.3.2 · VP: Part 8.9.2.'],['Tu referencia','Your reference'],['Todas','All'],['Armas y habilidades por fase. Abre una ficha para consultar sus condiciones; las mejoras opcionales no se aplican automáticamente.','Weapons and abilities by Phase. Open a card to check its conditions; optional upgrades are not applied automatically.'],['Cuándo usar las habilidades','When to use abilities'],
['Activas: solo durante la activación de la unidad, antes o después de su acción, una vez por ronda salvo Repetible. Pasivas: mientras esté en mesa y se cumplan sus condiciones. Reacciones: en su desencadenante exacto, una por jugador y activación; cada reacción con nombre, una vez por unidad y ronda salvo excepción. Fuera de una activación, solo se permite una reacción por fase, si esa unidad aún no la usó en la ronda; ante el mismo desencadenante, resuelve primero quien tiene el marcador de primer jugador. Estar en Reservas impide usar habilidades salvo permiso expreso.','Active: only during the group’s Activation, before or after its action, once per Round unless Repeatable. Passive: while on the table and its conditions are met. Reaction: at its exact trigger, one per player per Activation; each named Reaction once per group per Round unless an exception applies. Outside an Activation, only one Reaction per Phase is allowed if that group has not used it this Round. At the same trigger, the First Player resolves first. Groups in Reserves cannot use abilities without explicit permission.'],
['CP: puntos de mando · BM: biomasa. Las cartas tácticas y de facción pueden agotarse para generar el recurso de su facción o usar su habilidad.','CP: Command Points · BM: Biomass. Tactical and Faction Cards can be Exhausted to generate the faction’s resource or use their ability.'],['Un guion (—) conserva el valor nulo de la carta. La velocidad dividida usa el segundo valor solo con una miniatura.','A dash (—) preserves a null card value. Split Speed uses the second value only with one model.'],
['Jugadores y contadores','Players and counters'],['Secuencia de fases','Phase sequence'],['Fichas del starter','Starter cards'],['Filtrar fichas','Filter cards'],['No se pudo cargar la guía','Could not load the guide'],['Comprueba que los archivos de datos estén disponibles y vuelve a cargar la página. Abre la app desde un servidor web local, no como archivo suelto.','Check that the data files are available and reload the page. Open the app from a local web server, not as a standalone file.'],
['No se pudo recuperar la partida guardada. Puedes iniciar una nueva.','Could not restore the saved game. You can start a new one.'],['No se pudo guardar en este navegador. La partida sigue abierta; evita recargar la página.','Could not save in this browser. The game remains open; avoid reloading.'],

['Todos a 3″ o menos de la guía','All within 3″ of the leader'],['G = la que guía','G = the leader'],['3″ máximo','3″ maximum'],['Regla · pulgadas','Ruler · inches'],
['Trabados = muy cerca','Engaged = very close'],['Mide entre los bordes de las bases','Measure between base edges'],['Traza de base a base','Trace from base to base'],['Grande','Large'],['Chico: la línea sigue','Small: the line continues'],['No ve','Not visible'],
['Distancia = velocidad + dado','Distance = Speed + die'],['Mueve la guía','Move the leader'],['Si no llega, no se mueve','Cannot reach? Do not move'],['¿Quiénes pueden pelear?','Who can fight?'],['Enemigo','Enemy'],['Fila de pelea','Fighting Rank'],['Fila de apoyo','Supporting Rank'],['Apoyo: toca base con la fila de pelea','Support: touches a Fighting model’s base'],
['Quita las figuras en este orden','Remove models in this order'],['Fuera','Outside'],['de la pelea','the fight'],['Apoyo','Support'],['Frente','Front'],['Suministro: 1','Supply: 1'],['Suministro: 2','Supply: 2'],['Gana quien suma más y ve el marcador','Higher total with sight of the marker wins'],
['Aparta los dados que pegan','Set aside the dice that hit'],['Ejemplo: pega con 3 o más','Example: hits on 3 or more'],['Un dado normal → un dado de 1 a 3','A normal die → a D3'],
['suministro que te queda antes de entrar','Available Supply before deployment'],

['Ronda {0} de {1}','Round {0} of {1}'],
['UNA MESA · DOS JUGADORES','ONE TABLE · TWO PLAYERS'],
['Vamos a jugar.','Let’s play.'],
['Yo te digo qué sigue. Tú mueves las figuras.','I’ll tell you what comes next. You move the models.'],['¿Quién tira los dados?','Who rolls the dice?'],['Nosotros, con dados de verdad · tú escribes lo que salió','We do, with real dice · you type what you rolled'],['La app · aparece el botón «Tirar por mí»','The app · shows the «Roll for me» button'],['¿Qué salió en el dado? (1 a 6)','What did the die show? (1 to 6)'],
['¿Quién lleva Terran, los azules?','Who plays Terran, the blue models?'],
['¿Quién lleva Zerg, los morados?','Who plays Zerg, the purple models?'],
['¿Quién empieza?','Who starts?'],['Elijan en la mesa','Choose at the table'],['Quien lleva Terran','The Terran player'],['Quien lleva Zerg','The Zerg player'],
['¿Cuántas rondas dice la misión?','How many rounds does the mission specify?'],['Empezar','Start'],
['¿Qué grupo vas a usar?','Which group will you use?'],
['Escoge uno que tengas en la mesa o en reserva, sin fichita de este momento.','Choose a group on the table or in Reserves without an Activation Marker for this Phase.'],
['Escoge uno que tengas en la mesa, sin fichita de este momento.','Choose a group on the table without an Activation Marker for this Phase.'],
['{0} · grupo {1}','{0} · group {1}'],['{0} figuras · Ya tiene fichita','{0} models · Already activated'],['{0} figuras','{0} models'],
['ELEGIR OTRO GRUPO','CHOOSE ANOTHER GROUP'],['Otro grupo de este tipo','Another group of this type'],['Elegir este grupo','Choose this group'],
['¿Qué hacen tus {0}?','What will your {0} do?'],
['Solo pelean los grupos trabados: a 1 pulgada o menos de un enemigo. Pelear es obligatorio.','Only Engaged groups fight: within 1 inch of an enemy. Fighting is mandatory.'],
['Este grupo salió del combate. No puede disparar ni cargar, salvo que su suministro sea mayor que el de los enemigos de los que se separó.','This group Disengaged. It cannot shoot or Charge unless its Supply exceeds the combined Supply of the enemies it left.'],
['¿Contra qué grupo de {0}?','Which of {0}’s groups will you attack?'],['¿Con qué van a atacar?','Which weapon will they use?'],
['{0} ataques por figura · pega con {1} o más · Solo contra figuras que vuelan','{0} attacks per model · hits on {1}+ · Flying targets only'],
['{0} ataques por figura · pega con {1} o más','{0} attacks per model · hits on {1}+'],
['Revisa la carta si tienes una mejora o una habilidad activa.','Check the card if you have an upgrade or an active ability.'],
['Escoge una figura que guíe.','Choose a Leading Model.'],['Escoge una figura del grupo: es la que guía.','Choose one model in the group: it will lead.'],
['Muévela hasta {0} pulgadas.','Move it up to {0} inches.'],['Mide por donde caminaría de verdad.','Measure along the path it would actually travel.'],
['Deja espacio al enemigo.','Leave space around the enemy.'],
['No puede atravesar enemigos, ni figuras de otros grupos tuyos, ni obstáculos grandes. No puede terminar a 1 pulgada o menos de un enemigo que camina por el suelo.','It cannot move through enemies, models from your other groups or large obstacles. It cannot end within 1 inch of an enemy Ground model.'],
['Acomoda al resto pegadito.','Keep the rest close together.'],
['Todos a 3 pulgadas o menos de la que guía, formando una cadenita sin huecos.','Keep every model within 3 inches of the leader, forming a connected chain of bases.'],
['¿Te alcanza para entrar?','Do you have enough Supply to deploy?'],
['Tus {0} {1} necesitan {2} de suministro (lo que puedes traer al campo). Revisa cuánto te permite la misión esta ronda.','Your {0} {1} need {2} Supply to deploy. Check the amount allowed by the mission this Round.'],
['Suministro que te queda antes de entrar','Available Supply before deployment'],['Te quedarán','You will have left'],['Entra por tu orilla.','Deploy from your Entry Edge.'],
['Ponlos entrando por tu orilla de la mesa: la línea de tu color en la misión.','Deploy them from your table edge: the line in your colour on the Mission Card.'],
['Te quedan','You have left'],['de suministro después de entrar.','Supply after deploying.'],
['Separa a todo el grupo.','Move the whole group away.'],
['Muévelo como siempre, pero todas las figuras deben quedar a más de 1 pulgada de los enemigos. La que no pueda, se pierde.','Move as usual, but every model must end more than 1 inch from enemies. Any model that cannot do so is lost.'],
['Este grupo está trabado: a 1 pulgada o menos del enemigo.','This group is Engaged: within 1 inch of the enemy.'],
['Ojo con lo que sigue.','Remember what comes next.'],
['Después ya no podrá disparar ni cargar esta ronda, salvo que su suministro sea mayor que el de los enemigos de los que se separó.','It cannot shoot or Charge later this Round unless its Supply is greater than the combined Supply of the enemies it left.'],
['Se quedan aquí.','They stay here.'],['No hace nada. Ponle su fichita.','The group does nothing. Place its Activation Marker.'],
['Di a quién vas a cargar.','Declare who you will Charge.'],
['Di a qué grupo(s) enemigo(s) vas a cargar. No necesitas verlos. Solo pueden cargar los grupos que caminan por el suelo.','Declare the enemy group or groups you will Charge. You do not need to see them. Only Ground groups can Charge.'],
['Tira 1 dado y súmale {0}.','Roll 1 die and add {0}.'],['Esa es la distancia de la carga.','That is your Charge Distance.'],['¿Qué salió en el dado?','What did the die show?'],
['Puedes cargar hasta {0} pulgadas.','You can Charge up to {0} inches.'],
['Si la figura que guía llega a 1 pulgada o menos de todos los que dijiste, sin quedar pegada a otro enemigo que no dijiste, la carga funciona: muévela y acomoda al grupo lo más pegado posible al enemigo. Si no llega, no se mueve y su turno termina.','If the leader can reach within 1 inch of every declared enemy group without Engaging an undeclared enemy, the Charge succeeds: move it and arrange the group as close to the enemy as possible. If it cannot reach, it stays in place and its turn ends.'],
['¿La figura que guía puede llegar?','Can the leader reach?'],['Compruébalo en la mesa','Check on the table'],['Sí, ya moví el grupo','Yes, I moved the group'],['No llega; no lo muevo','It cannot reach; it stays put'],
['Acercarse es opcional.','Closing Ranks is optional.'],
['La figura que guía puede moverse hasta 3 pulgadas hacia el enemigo; acomoda al resto lo más pegado posible. Las que ya tocan base con base no se mueven.','The leader may move up to 3 inches towards the enemy; bring the rest as close as possible. Models already in base contact do not move.'],
['¿Cuántas figuras pueden pelear?','How many models can fight?'],
['Las figuras a 1 pulgada o menos del enemigo, más las que tocan base con base a una de esas: la fila de apoyo.','Models within 1 inch of the enemy, plus those touching the base of one of these models: the Supporting Rank.'],
['Cuenta solo las que pueden pelear','Count only the models that can fight'],
['¿Tus {0} ven a los {1}?','Can your {0} see the {1}?'],
['Deben estar a {0} pulgadas o menos. Traza una línea recta de base a base, sin un obstáculo grande en medio.','They must be within {0} inches. Trace a straight line from base to base with no large obstacle in between.'],
['Ya revisé la distancia y quién puede disparar.','I checked the distance and which models can shoot.'],
['Toma {0} dados.','Take {0} dice.'],['{0} {1} × {2} ataques = {3} dados.','{0} {1} × {2} attacks = {3} dice.'],['dados en tu mano','dice in your hand'],
['Duda: decidan entre ustedes. Revisa la carta de {0}: {1}. Estas reglas pueden cambiar los dados o el daño; el contador usa los números de la carta sin modificadores.','Unclear: decide together. Check the {0} card: {1}. These rules may change dice or damage; the counter uses the unmodified card values.'],
['Cada dado de {0} o más pega.','Each die showing {0} or more hits.'],['Tíralos. Aparta esos; los demás se van.','Roll them. Keep those hits; discard the rest.'],['¿Cuántos salieron buenos?','How many succeeded?'],['Tiras','Roll'],['dados','dice'],
['Potenciación contra este grupo.','Surge against this group.'],['Aquí no hay potenciación.','No Surge here.'],
['Tu arma tiene potenciación contra este tipo de figura. Tira 1 dado de 1 a 3: con un dado normal, 1–2 = 1, 3–4 = 2, 5–6 = 3. Ese número de balazos se salta la armadura, pero sí puede esquivarse si una regla lo permite.','Your weapon has Surge against this type of model. Roll one D3: on a normal die, 1–2 = 1, 3–4 = 2, 5–6 = 3. That many hits skip Armour, but can still be Evaded if a rule allows it.'],['Tu arma tiene potenciación contra este tipo de figura. Tira 1 dado normal (1 a 6). Ese número de balazos se salta la armadura, pero sí puede esquivarse si una regla lo permite.','Your weapon has Surge against this type of model. Roll one D6. That many hits skip Armour, but can still be Evaded if a rule allows it.'],
['El arma no tiene potenciación contra este tipo de figura. Sigue con los balazos que pegaron.','The weapon has no Surge against this type of model. Continue with the hits you rolled.'],
['Quedan','Remaining'],['balazos que pegaron','hits'],['¿Qué salió al convertir el dado? (1 a 3)','What was the converted result? (1 to 3)'],['Ningún dado pegó. No quedan balazos para salvar.','No dice hit. There are no hits to save.'],
['{0} tira armadura.','{0} rolls Armour.'],['Cada dado de {0} o más detiene uno.','Each die showing {0} or more stops one hit.'],
['Esta carta no tiene armadura: no detiene balazos aquí.','This card has no Armour: it stops no hits here.'],['Toma','Take'],['dados · {0} balazos no se pueden salvar','dice · {0} hits cannot be saved'],['¿Cuántos detuvo la armadura?','How many did Armour stop?'],
['¿Se pueden esquivar?','Can they Evade?'],['Revisa si una carta permite esquivar en cuerpo a cuerpo.','Check whether a card allows Evade in close combat.'],
['Solo se esquiva si una carta lo permite, si el que recibe ya está peleando cuerpo a cuerpo, o si está en terreno alto y tú más abajo.','Evade is only allowed by a card, if the defender is Engaged, or if it is on higher ground than you.'],
['balazos · {0} no se pueden salvar','hits · {0} cannot be saved'],['¿Se cumple alguna de esas condiciones?','Does any of those conditions apply?'],['Revisen en la mesa','Check on the table'],['No: aquí no aplica esquivar','No: Evade does not apply'],['Sí: una regla lo permite','Yes: a rule allows it'],
['Toma {0} dados. Cada {1} o más esquiva uno.','Take {0} dice. Each {1} or more Evades one hit.'],['¿Cuántos esquivó?','How many were Evaded?'],['No quedan balazos que se puedan esquivar.','There are no hits left that can be Evaded.'],['Esta carta no tiene esquiva. Aquí no aplica.','This card has no Evade. It does not apply here.'],
['{0} de daño.','{0} damage.'],['Cada balazo que quedó hace {0} de daño. Un {1} aguanta {2}. Quita una figura por cada balazo. Solo se quitan figuras que tus atacantes alcanzan a ver.','Each remaining hit deals {0} damage. One {1} has {2} HP. Remove one model per hit. Only remove models your attackers can see.'],
['Cada balazo que quedó hace {0} de daño. Un {1} aguanta {2}. Aplica el daño y revisa las heridas que ya tenían en la mesa. Solo se quitan figuras que tus atacantes alcanzan a ver.','Each remaining hit deals {0} damage. One {1} has {2} HP. Apply damage and check existing wounds on the table. Only remove models your attackers can see.'],
['Cada balazo que quedó hace {0} de daño. Un {1} aguanta {2}. Quita las figuras muertas empezando por las que no están peleando, luego las de apoyo y al final las del frente.','Each remaining hit deals {0} damage. One {1} has {2} HP. Remove casualties starting with non-fighting models, then Supporting models and finally the Fighting Rank.'],
['balazos × {0} = {1} de daño','hits × {0} = {1} damage'],
['¿Siguen pegados al enemigo?','Are they still Engaged?'],['Si ya nadie queda a 1 pulgada del enemigo, el grupo deja de estar trabado.','If no model remains within 1 inch of the enemy, the group is no longer Engaged.'],
['{0} · PASO {1} DE {2}','{0} · STEP {1} OF {2}'],
['¿Quién controla cada marcador?','Who controls each marker?'],
['Para cada marcador de la misión, suma el suministro de tus grupos que estén a 3 pulgadas o menos y lo vean. Gana quien sume más.','For each Mission Marker, add the Supply of your groups within 3 inches that can see it. The higher total wins.'],
['¿Cuántos puntos llevan?','How many points do you have?'],['Cada quien suma lo que diga la carta de misión. Anota el total de puntos de cada uno.','Each player adds the points specified on the Mission Card. Record each player’s total.'],
['¿Se acaba la partida?','Does the game end?'],['Se acaba si alguien ya no tiene nada en la mesa ni en reserva, o si fue la última ronda, según la misión.','It ends if a player has nothing on the table or in Reserves, or this was the last Round specified by the mission.'],
['Dejen lista la mesa.','Prepare the table.'],['Quita fichitas y marcadores, menos los de daño y los de misión. Voltea las cartas usadas.','Remove tokens and markers except Damage and Mission Markers. Refresh used cards.'],
['¿Quién empieza la siguiente ronda?','Who starts the next Round?'],['El que va perdiendo en puntos. Si empatan, tiran un dado.','The player with fewer points. If tied, roll a die.'],
['Duda: decidan entre ustedes. En empate, el reglamento (8.9.1) dice que nadie lo controla; el inicio rápido p. 8 dice otra cosa.','Unclear: decide together. On a tie, Core Rules 8.9.1 say neither player controls it; Quick Start p. 8 says otherwise.'],
['Esta es la última ronda indicada en la misión.','This is the last Round specified by the mission.'],['¿Alguien se quedó sin nada en mesa ni reserva?','Does a player have nothing on the table or in Reserves?'],['Revisen los dos','Both players check'],['No, seguimos jugando','No, keep playing'],['Sí, se acaba','Yes, the game ends'],
['¿Quién ganó la tirada?','Who won the roll?'],['Tiren y elijan','Roll and choose'],['Empieza','Starts'],['PRIMERO {0}','FIRST: {0}'],['Siguiente ronda','Next Round'],
['Cada ronda tiene 4 momentos: mover, atacar de lejos o cargar, pelear cuerpo a cuerpo y contar puntos.','Each Round has 4 Phases: Movement, Assault, Combat, and Scoring & Cleanup.'],
['Lo hace primero quien tiene la ficha de primer jugador.','The player with the First Player Marker goes first.'],
['Se van turnando: tú usas un grupo, luego el otro jugador usa un grupo. Cada grupo hace una sola cosa por momento.','Take turns: you use one group, then the other player uses one. Each group does one thing per Phase.'],
['Vamos paso a paso','Let’s go step by step'],['¿A QUIÉN LE TOCA?','WHOSE TURN IS IT?'],['Terran · Los azules','Terran · Blue models'],['Zerg · Los morados','Zerg · Purple models'],
['El otro jugador ya pasó. Puedes terminar tus grupos.','The other player has passed. You may finish your groups.'],['Elige un grupo y te digo qué sigue.','Choose a group and I’ll tell you what comes next.'],['Elegir mi grupo','Choose my group'],
['¿Cuántas figuras tiene este grupo?','How many models are in this group?'],['Cuenta tus {0} que siguen en la mesa, o las que van a entrar.','Count your {0} still on the table, or those about to deploy.'],['Figuras de este grupo','Models in this group'],['Así está mi grupo','That’s my group'],
['GRUPO LISTO','GROUP FINISHED'],['¡Listo!','Done!'],['Tus {0} ya hicieron lo suyo. Ponles una fichita al lado para acordarte.','Your {0} have acted. Put an Activation Marker next to them as a reminder.'],['¿A quién le toca ahora?','Whose turn is next?'],
['¿Ya no haces nada más aquí?','Are you finished for this Phase?'],['El otro jugador termina sus grupos y siguen. El primero que pasa empieza el siguiente momento.','The other player finishes their groups. The first player to pass starts the next Phase.'],
['Ya no tengo grupos trabados que falten por pelear. Pelear es obligatorio.','I have no unactivated Engaged groups left. Fighting is mandatory.'],['Sí, paso','Yes, I pass'],['Seguir con mis grupos','Continue with my groups'],
['Terminaron la partida.','The game is over.'],['puntos','points'],['Revisen el resultado según la carta de misión.','Check the result using the Mission Card.'],['Empezar otra partida','Start another game'],
['Atrás','Back'],['Ver carta','View card'],['Paso','Pass'],['Tirar por mí','Roll for me'],['Listo','Done'],['Ya está · Siguiente','Done · Next'],['¿De dónde sale esto?','Source'],['Ver otra carta','View another card'],['Volver al paso','Back to the step'],['⌂ Inicio','⌂ Home'],['Volver al inicio','Back to start'],
['Mover','Move'],['Atacar de lejos o cargar','Assault'],['Pelear cuerpo a cuerpo','Combat'],['Contar puntos','Scoring & Cleanup'],['Entrar al campo','Deploy'],['Salir del combate','Disengage'],['Quedarse','Hold'],['Disparar','Ranged Attack'],['Cargar','Charge'],['Correr','Run'],['Pelear','Fight'],
['No se pudo guardar. Mantén esta ventana abierta para conservar los pasos.','Could not save. Keep this window open to retain your progress.'],['No se pudo recuperar la partida. Puedes empezar otra.','Could not restore the game. You can start a new one.'],
['Salió: {0}. Resultado: {1}.','Rolled: {0}. Result: {1}.'],['Escribe un número entero entre {0} y {1}.','Enter a whole number between {0} and {1}.'],
['MODO ENTRENADOR','COACH MODE'],['GUÍA PARA DOS JUGADORES','TWO-PLAYER GUIDE'],['Cargando fichas y guía…','Loading cards and guide…'],
['Referencia de aficionados · Uso no comercial','Fan reference · Non-commercial use'],['Datos de','Data from'],['Reglas oficiales','Official rules'],['Fuentes y versión','Sources and version'],
['Traducción de referencia no oficial. Las citas usan la página impresa del inicio rápido y las secciones «Part» del reglamento completo. La carta y la regla oficial prevalecen (inicio rápido, p. 2).','Unofficial reference translation. Citations use printed Quick Start pages and Core Rules Parts. Official cards and rules take precedence (Quick Start, p. 2).'],
['No se pudo abrir el entrenador.','Could not open the coach.'],['Comprueba los archivos de datos y abre la app desde un servidor web local.','Check the data files and open the app from a local web server.'],['Reintentar','Retry'],
['Tus {0} {1}','Your {0} {1}'],['Contra {0}','Against {0}'],
['Los cuatro momentos','The four Phases'],['Controles del entrenador','Coach controls'],
['Figura que guía y cadena de bases a 3 pulgadas','Leading Model and connected bases within 3 inches'],['Grupos a 1 pulgada o menos','Groups within 1 inch'],['Líneas de vista entre bases','Line of Sight between bases'],['Distancia de carga y llegada','Charge Distance and arrival'],['Fila de pelea y de apoyo','Fighting and Supporting Ranks'],['Orden de retirar las figuras','Casualty removal order'],['Dados buenos apartados y conversión de 1 a 3','Successful dice and D3 conversion'],['Marcador con radio de 3 pulgadas y suma de suministro','Marker with a 3-inch radius and total Supply'],['Vista desde arriba de las figuras en la mesa','Top-down view of the models on the table'],['Los grupos de ambos jugadores vistos desde arriba','Both players’ groups seen from above']
];
const escapeRE = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exact = new Map(messages.filter(([s])=>!s.includes('{')));
const patterns = messages.filter(([s])=>s.includes('{')).sort((a,b)=>b[0].replace(/\{\d+\}/g,'').length-a[0].replace(/\{\d+\}/g,'').length).map(([s,t])=>[new RegExp('^'+s.split(/\{\d+\}/).map(escapeRE).join('(.+?)')+'$'),t]);
export function english(text) {
  const trimmed = text.trim();
  let result = exact.get(trimmed);
  if (result === undefined) for (const [pattern, replacement] of patterns) {
    const match = trimmed.match(pattern);
    if (match) { result = replacement.replace(/\{(\d+)\}/g, (_,i)=>match[Number(i)+1]); break; }
  }
  // An action name can occur inside a step heading; translate it after matching.
  if (result !== undefined) result = result.replace(/^(Mover|Disparar|Cargar|Pelear|Correr|Quedarse|Entrar al campo|Salir del combate)( · STEP)/,(_,a,b)=>exact.get(a)+b);
  if (result === undefined && trimmed.endsWith('.')) { const word = exact.get(trimmed.slice(0,-1)); if (word) result=word+'.'; }
  return result === undefined ? text : text.replace(trimmed,result);
}
export function localizeCoach(root, language) {
  if (language !== 'en') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while(walker.nextNode()) {
    const node=walker.currentNode;
    if (!node.parentElement.closest('script,style,.digital-card,[data-player-name],#legal,.reference p')) node.textContent=english(node.textContent);
  }
  root.querySelectorAll('[alt],[aria-label]').forEach(el=>{
    for(const attribute of ['alt','aria-label']) if(el.hasAttribute(attribute)) el.setAttribute(attribute,english(el.getAttribute(attribute)));
  });
}
