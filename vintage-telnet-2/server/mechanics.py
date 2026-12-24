"""Document-sourced rules: GAMEPLAY §§20,22,24,27,36,42,43; WEAPON_CATALOG.
All values transcribed from documents, not imported from the former engine.
"""
import json
import math
from pathlib import Path

ATTRIBUTES = ('fuerza','resistencia','agilidad','percepcion','intelecto','voluntad','destreza','presencia')
CLASS_ATTRIBUTES = {
 'juramentado': {'fuerza':11,'resistencia':10,'agilidad':9,'percepcion':9,'intelecto':9,'voluntad':10,'destreza':10,'presencia':12},
 'arcano': {'fuerza':7,'resistencia':10,'agilidad':8,'percepcion':12,'intelecto':13,'voluntad':10,'destreza':10,'presencia':10},
 'sombra': {'fuerza':8,'resistencia':10,'agilidad':13,'percepcion':12,'intelecto':7,'voluntad':10,'destreza':11,'presencia':9},
 'artifice': {'fuerza':8,'resistencia':10,'agilidad':9,'percepcion':12,'intelecto':11,'voluntad':10,'destreza':13,'presencia':7},
}
ATTRIBUTE_EFFECTS = {
 'fuerza': 'Aumenta el daño físico en combate y permite forzar pasos bloqueados o mover obstáculos pesados.',
 'resistencia': 'Aumenta la vitalidad máxima, acelera la recuperación al descansar y reduce el gasto de fatiga.',
 'agilidad': 'Mejora la evasión y la huida en combate, y permite trepar, saltar obstáculos y usar atajos.',
 'percepcion': 'Aumenta la probabilidad de hallar objetos al buscar y revela pistas y marcas ocultas al examinar.',
 'intelecto': 'Potencia los impulsos y barreras arcanas y permite descifrar inscripciones, notas y textos antiguos.',
 'voluntad': 'Aumenta la barrera mágica y la vitalidad máxima, templa el ánimo contra la fatiga y ayuda a calmar criaturas.',
 'destreza': 'Mejora la precisión con armas y el bloqueo con escudo, además de facilitar tareas delicadas y cerrojos.',
 'presencia': 'Inspira respeto en la gente y abre temas y respuestas adicionales en las conversaciones con habitantes.',
}
CLASS_ACTIONS = {
 'juramentado': [
  {'id':'guardia_comprometida','name':'Guardia Comprometida','label':'Guardia Comprometida','description':'Reduce el 50% del daño del próximo golpe directo frontal y anula empujes.','cooldown':2,'cost':4,'signature':True},
  {'id':'paso_ruptura','name':'Paso de Ruptura','label':'Paso de Ruptura','description':'Entras para forzar una reacción; un impacto interrumpe una preparación interrumpible.','cooldown':4,'cost':5},
 ],
 'arcano': [
  {'id':'impulso_arcano','name':'Impulso Arcano','label':'Impulso Arcano','description':'Empuje de fuerza pura que cancela preparaciones y aleja al rival.','cooldown':4,'cost':4,'signature':True},
  {'id':'velo_contencion','name':'Velo de Contención','label':'Velo de Contención','description':'Una barrera breve absorbe parte del próximo impacto.','cooldown':4,'cost':5},
  {'id':'destello_frio','name':'Destello Frío','label':'Destello Frío','description':'Resplandor repentino que desorienta al rival reduciendo su precisión o facilita la huida.','cooldown':2,'cost':4},
 ],
 'sombra': [
  {'id':'borrar_foco','name':'Borrar el Foco','label':'Borrar el Foco','description':'Rompe la línea visual reduciendo la precisión del rival; si falla, abre tu siguiente ataque.','cooldown':4,'cost':5,'signature':True},
  {'id':'finta_vacio','name':'Finta de Vacío','label':'Finta de Vacío','description':'Provoca una respuesta arriesgada; si el rival falla, deja una apertura para tu siguiente ataque.','cooldown':4,'cost':5},
  {'id':'golpe_apertura','name':'Golpe a la Apertura','label':'Golpe a la Apertura','description':'Puñalada veloz en ángulo descubierto; demoledora si aprovechas una apertura previa.','cooldown':2,'cost':5},
  {'id':'distraccion','name':'Lanzar Distracción','label':'Lanzar Distracción','description':'Ruido con piedras para girar al rival, cancelando cargas y mermando su ataque.','cooldown':2,'cost':4},
 ],
 'artifice': [
  {'id':'tiro_interrupcion','name':'Tiro de Interrupción','label':'Tiro de Interrupción','description':'Disparo certero a las articulaciones que corta la carga o reduce su precisión.','cooldown':2,'cost':5,'signature':True},
  {'id':'traba_campo','name':'Traba de Campo','label':'Traba de Campo','description':'Una obstrucción breve reduce el daño y la precisión de la próxima respuesta.','cooldown':4,'cost':5},
  {'id':'balsamo_campo','name':'Bálsamo de Campo','label':'Bálsamo de Campo','description':'Aplica un ungüento herbal rápido que restaura 15 de vida y alivia la fatiga.','cooldown':4,'cost':2},
 ],
}
CLASSES = {
 'juramentado': {'name':'Juramentado','signature':'Guardia Comprometida','signature_id':'guardia_comprometida','effect':'Reduce el daño del próximo golpe que te alcance.','cooldown':2,'weapon':'espada_juramento','actions':CLASS_ACTIONS['juramentado']},
 'arcano': {'name':'Arcano','signature':'Impulso Arcano','signature_id':'impulso_arcano','effect':'Rompe la preparación y dificulta que te alcance.','cooldown':4,'weapon':'varita_aprendiz','actions':CLASS_ACTIONS['arcano']},
 'sombra': {'name':'Sombra','signature':'Borrar el Foco','signature_id':'borrar_foco','effect':'Reduce su precisión; si falla, abre tu siguiente ataque.','cooldown':4,'weapon':'punal_camino','actions':CLASS_ACTIONS['sombra']},
 'artifice': {'name':'Artífice','signature':'Tiro de Interrupción','signature_id':'tiro_interrupcion','effect':'Un disparo acertado corta la carga o reduce su precisión.','cooldown':2,'weapon':'arco_ruta','actions':CLASS_ACTIONS['artifice']},
}
# Especializaciones de nivel 20 (docs: entregas claude2/vt2-especializaciones/DISENO.md).
SPECIALIZATIONS = {
 'arcano_ecos': {'name':'Arcano de los Ecos','base':'arcano','level':20},
 'juramentado_heroico': {'name':'Juramentado Heroico','base':'juramentado','level':20},
}
SPEC_ACTIONS = {
 'arcano_ecos': [
  {'id':'invocar_eco','name':'Invocar Eco','label':'Invocar Eco','description':'Llamas el eco brillante de una criatura que venciste: pelea a tu lado 3 rondas y atrae miradas.','cooldown':6,'cost':6},
  {'id':'velo_espectral','name':'Velo Espectral','label':'Velo Espectral','description':'Durante una ronda (4 segundos) los golpes te atraviesan como si fueras niebla.','cooldown':6,'cost':5},
 ],
 'juramentado_heroico': [
  {'id':'inspirar_valentia','name':'Inspirar Valentía','label':'Inspirar Valentía','description':'Atacas gritando tu juramento: tu grupo gana precisión, aguante y firmeza por unas rondas.','cooldown':6,'cost':4},
 ],
}
ECO_ROUNDS, ECO_ACCURACY, ECO_DISTRACTION, ECO_FATIGUE, ECO_FACTOR, ECO_MAX = 3, 70, 10, 1.5, .4, 8
VELO_ROUNDS = 1
# rango: (precisión, ahorro de fatiga, reducción de daño, rondas)
INSPIRE = {'escudero':(5,.15,0,2),'defensor':(6,.20,0,3),'campeon':(8,.25,.05,3),'heroe':(10,.30,.08,3)}
RANK_ORDER = ('escudero','defensor','campeon','heroe')
HERO_RANKS = {
 'escudero': lambda flags: any(f.startswith('encargo_pagado:') for f in flags),
 'defensor:valdren': lambda flags: bool({'victoria:edran_prado:cornalomo','victoria:edran_canal_compuerta:forajido_camino'} & flags),
 'defensor:khariel': lambda flags: 'victoria:hoshai_campamento_lona:forajido_camino' in flags,
 'defensor:brumak': lambda flags: bool({'victoria:korven_almacen_cruce:forajido_camino','victoria:korven_grieta_nido:quebrarrocas_canoso','victoria:korven_grieta_telar:tejecristal'} & flags),
 'defensor:narevia': lambda flags: 'victoria:lethra_orilla_silente:dorsalodo' in flags,
 'defensor:velmora': lambda flags: 'victoria:nhal_raiz_marcada:rasgacorteza' in flags,
 'defensor:vaisgard': lambda flags: bool({'victoria:veyra_mazmorra_galeria_ecos:quebrarrocas','victoria:veyra_mazmorra_cornisa:mordesombra'} & flags),
 'campeon:veyra': lambda flags: bool({'victoria:veyra_mazmorra_boveda_guardian:dragon_aguas_antiguas','participated:dragon_vencido'} & flags),
 'campeon:korven': lambda flags: {'victoria:korven_grieta_nido:quebrarrocas_canoso','victoria:korven_grieta_telar:tejecristal'} <= flags,
 'heroe': lambda flags: 'victoria:korven_grieta_corazon:sierpe_veta_madre' in flags or sum(f.startswith('rango:campeon:') for f in flags)>=3,
}
def ranks_from_flags(flags):
 flags=set(flags)
 ranks={f'rango:{rank}' for rank,qualifies in HERO_RANKS.items() if qualifies(flags)}
 if any(r.startswith('rango:defensor:') for r in ranks):ranks.add('rango:defensor')
 return ranks
# Vida de los jefes de la Grieta por cada jugador extra (en pareja el jefe solo golpea al primero).
# Calibrado con entregas/equipo/claude2/vt2-mazmorra-2/pareja_sim.py: ~60 % de victoria en pareja por intento.
PARTY_HP = {
 'quebrarrocas_canoso':3.3,'tejecristal':3.5,'sierpe_veta_madre':2.6,
 'ceniciento_alado':2.5,'vaelok_forjador':2.8,'oros_khar_escriba':3.0,'zephyros_ventisca':3.2,'archidragon_ignis_aethel':3.5
}
# Jefes únicos: su caída queda escrita en la sala para quien llegue después.
LEGEND_BOSSES = ('dragon_aguas_antiguas',*PARTY_HP)
def party_hp(creature_id, base, players):
 return round(base*(1+(PARTY_HP.get(creature_id,1)-1)*max(0,players-1)))
def specialization(state): return (state.get('especializacion') or {}).get('id')
def class_actions(state, cls): return CLASS_ACTIONS.get(cls,[])+SPEC_ACTIONS.get(specialization(state),[])
def eco_power(creature_id): return clamp(rounded(ECO_FACTOR*PROFILES[creature_id]['damage']),3,ECO_MAX)
def ecos(state, exclude=()):
 """Ecos = criaturas vencidas (bandera personal victoria:<sala>:<criatura>), sin humanos."""
 found={f.rsplit(':',1)[1] for f in state.get('flags',[]) if f.startswith('victoria:')}
 return sorted(({'id':c,'power':eco_power(c)} for c in found if c in PROFILES and c not in exclude),key=lambda e:-e['power'])
def hero_rank(state):
 ranks=[f.split(':')[1] for f in state.get('flags',[]) if f.startswith('rango:') and f.split(':')[1] in RANK_ORDER]
 return max(ranks,key=RANK_ORDER.index) if ranks else None
def tick_effects(combat):
 for key in ('eco','inspirado'):
  if combat.get(key):
   combat[key]['rounds']-=1
   if combat[key]['rounds']<=0:combat.pop(key)
 if combat.get('velo'):
  combat['velo']-=1
  if combat['velo']<=0:combat.pop('velo')

WEAPONS = {
 'espada_juramento': {'id':'espada_juramento','name':'Espada de juramento','kind':'weapon','damage':10,'block':True,'activated':True},
 'varita_aprendiz': {'id':'varita_aprendiz','name':'Varita de aprendiz','kind':'weapon','damage':7,'focus':True,'activated':True},
 'punal_camino': {'id':'punal_camino','name':'Puñal de camino','kind':'weapon','damage':8,'activated':True},
 'arco_ruta': {'id':'arco_ruta','name':'Arco de ruta','kind':'weapon','damage':9,'ranged':True,'activated':True},
 'espada_bastion': {'id':'espada_bastion','name':'Espada del Bastión','kind':'weapon','damage':14,'block':True,'activated':True},
 'vara_caudales': {'id':'vara_caudales','name':'Vara de los Caudales','kind':'weapon','damage':11,'focus':True,'activated':True},
 'daga_aguas_profundas': {'id':'daga_aguas_profundas','name':'Daga de las Aguas Profundas','kind':'weapon','damage':12,'activated':True},
 'arco_esclusa': {'id':'arco_esclusa','name':'Arco de la Esclusa','kind':'weapon','damage':13,'ranged':True,'activated':True},
}
PROFILES = {
 'mordelinde': {'hp':28,'accuracy':45,'damage':5,'reduction':0,'evasion':15,'level':1,'category':'comparable','family':'mordelinde'},
 'espinajo_rastrojo': {'hp':40,'accuracy':50,'damage':8,'reduction':.10,'level':2,'category':'comparable','prepared':True,'prepared_action':{'id':'embestida_territorial','name':'Embestida territorial','accuracy':60,'interruptible':True,'frontal':True},'family':'espinajo'},
 'cornalomo': {'hp':120,'accuracy':65,'damage':20,'reduction':.20,'level':8,'category':'abrumador','family':'cornalomo'},
}

# Regional fauna reuse the established threat tiers; no new numeric combat scale.
for creature_id in ('dorsalodo','rasgacumbres','quebrarrocas','rasgacorteza'):
 PROFILES[creature_id]=dict(PROFILES['cornalomo'],family=creature_id)
# GAMEPLAY §§36.3,40.7: regional intentions use the same intervention contract.
# The physical tactics are authored extensions; all established numeric tiers stay intact.
REGIONAL_INTENTIONS = {
 'rasgacumbres': {'id':'zarpazo_lateral','name':'Zarpazo lateral','interruptible':True,'frontal':False,'tell':'El Rasgacumbres desplaza el peso hacia una pata delantera y prepara un zarpazo lateral. Puedes interrumpirlo, esquivar o huir; una guardia frontal no cubre ese ángulo.'},
 'quebrarrocas': {'id':'empuje_anclado','name':'Empuje anclado','interruptible':False,'frontal':True,'tell':'El Quebrarrocas afirma el cuerpo contra los bloques y prepara un empuje frontal. El impulso ya está anclado: puedes cubrirte, esquivar o huir, pero no interrumpirlo.'},
 'dorsalodo': {'id':'barrido_pesado','name':'Barrido pesado','interruptible':False,'frontal':False,'tell':'El Dorsalodo extiende el cuerpo entre los juncos para barrer de lado. Su peso ya domina el paso: la guardia frontal y la interrupción no sirven; todavía puedes esquivar o huir.'},
 'rasgacorteza': {'id':'golpe_desde_tronco','name':'Golpe desde el tronco','interruptible':True,'frontal':True,'tell':'El Rasgacorteza separa las patas del tronco y reúne fuerza para un golpe frontal. Puedes interrumpir esa preparación, cubrirte, esquivar o huir.'},
}
for creature_id,intention in REGIONAL_INTENTIONS.items():
 PROFILES[creature_id].update(prepared=True,prepared_action=dict(intention,accuracy=PROFILES[creature_id]['accuracy']))

PROFILES['cascapedernal']=dict(PROFILES['mordelinde'],family='cascapedernal')
PROFILES['forajido_camino']=dict(PROFILES['mordelinde'],family='forajidos')

# Observable tactics enrich existing tiers without inventing another combat scale.
THREAT_OBSERVATIONS = {
 'mordelinde': 'Busca un hueco por donde escapar. Mantener libre su salida evita arrinconarlo.',
 'espinajo_rastrojo': 'Afirma las patas antes de una embestida frontal. Puedes interrumpir esa preparación o protegerte del golpe.',
 'cascapedernal': 'Sus placas forman una cubierta baja junto a la roca. No prepara una carga: conserva distancia si prefieres evitar el contacto.',
 'cornalomo': 'Afirma el peso dentro de su territorio. Apartarte antes del contacto conserva la distancia segura.',
 'dorsalodo': 'El movimiento del agua revela cuánto espacio ocupa entre los juncos. Dejar libre ese paso permite retroceder.',
 'rasgacorteza': 'Las ramas dobladas muestran su alcance junto al tronco. Puedes salir de ese espacio antes del contacto.',
 'rasgacumbres': 'Ocupa el paso alto. Conviene conservar espacio para retroceder antes del contacto.',
 'quebrarrocas': 'Su peso domina el terreno de piedra. Mantener distancia evita entrar en su alcance.',
 'forajido_camino': 'Bloquea el camino y vigila tu acercamiento. Comprueba los desvíos antes de decidir un enfrentamiento.',
}
PEACEFUL_WITHDRAWALS = {
 'cornalomo': 'Retrocedes fuera del herbazal que ocupa. El Cornalomo deja de orientarse hacia ti y conserva su territorio.',
 'dorsalodo': 'Dejas libre el paso entre los juncos. El Dorsalodo vuelve hacia el agua mientras recuperas distancia.',
 'rasgacorteza': 'Te apartas del tronco y de las ramas dobladas. El Rasgacorteza permanece junto a la corteza.',
 'rasgacumbres': 'Retrocedes por el paso alto sin acercarte más. El Rasgacumbres permanece en su territorio.',
 'quebrarrocas': 'Te apartas del terreno que ocupa. El Quebrarrocas conserva su espacio entre las piedras.',
}

def scaled(profile,level,player_level=None):
 """Same creature, stronger with level: +20% hp, +12% damage, +2 accuracy per level above its base."""
 if profile.get('escala_jugador') and player_level and int(player_level)>max(profile['level'],int(level or 0)):
  # Cumbres: never below the player's level. Gentle steps (+3% hp, +2% damage, +1 accuracy every 2 levels) track player growth.
  steps=int(player_level)-profile['level']
  return dict(profile,level=int(player_level),hp=rounded(profile['hp']*(1+.03*steps)),damage=rounded(profile['damage']*(1+.02*steps)),accuracy=min(85,profile['accuracy']+steps//2))
 if not level or profile.get('category') not in ('favorable','comparable','peligroso'):return dict(profile)
 steps=max(0,int(level)-profile['level'])
 return dict(profile,level=max(profile['level'],int(level)),hp=rounded(profile['hp']*(1+.2*steps)),damage=rounded(profile['damage']*(1+.12*steps)),accuracy=min(85,profile['accuracy']+2*steps))

def threat_observation(creature_id):
 text=THREAT_OBSERVATIONS.get(creature_id,'Conserva una salida antes de entrar en su alcance.')
 intention=REGIONAL_INTENTIONS.get(creature_id) or MINOR_INTENTIONS.get(creature_id)
 return text+(' '+intention['tell'] if intention else '')

def peaceful_withdrawal(creature_id):
 return PEACEFUL_WITHDRAWALS.get(creature_id,'Te apartas antes del contacto. La criatura no te persigue.')

def clamp(value, low, high): return max(low,min(high,value))
def rounded(value): return math.floor(value+.5)
def cg(state): return 8*(state['level']-1)/99
# Body slots for armour pieces and accessories; legacy 'armor' stays valid as the torso piece of older characters.
ARMOR_SLOTS=('cabeza','torso','brazos','piernas','pies')
ACCESSORY_SLOTS=('anillo','amuleto')
SLOT_NAMES={'weapon':'arma','block':'escudo','armor':'armadura','cabeza':'cabeza','torso':'torso','brazos':'brazos','piernas':'piernas','pies':'pies','anillo':'anillo','amuleto':'amuleto'}
ARMOR_CAP=.5
FUSION_RATES={1:.25,2:.50,3:1.00}
FUSION_REQUIREMENTS={
 1:{'material':'espina_espinajo','quantity':5,'rate':.25},
 2:{'material':'placa_cascapedernal','quantity':5,'rate':.50},
 3:{'material':'escama_dragon','quantity':3,'rate':1.00},
}
MATERIAL_SOURCES={
 'espina_espinajo':'en los espinajos de rastrojo de los caminos de Edran',
 'fibra_espinajo':'en los espinajos de rastrojo de los caminos de Edran',
 'colmillo_mordelinde':'en los mordelindes de los llanos de Edran',
 'piel_mordelinde':'en los mordelindes de los llanos de Edran',
 'placa_cascapedernal':'en los cascapedernales de las tierras de Korven',
 'garra_rasgacumbres':'en los rasgacumbres de los pasos altos de Korven',
 'placa_quebrarrocas':'en los quebrarrocas de los pedrales de Korven',
 'cristal_veta':'en las vetas de piedra de Korven',
 'escama_dragon':'en el Dragón de las Aguas Antiguas en el Bastión',
 'colmillo_dragon':'en el Dragón de las Aguas Antiguas en el Bastión',
 'hierro_viejo':'en los talleres y ruinas del camino',
 'cuero_curtido':'en curtidores y puestos de artesanos',
 'piedra_veteada':'buscando entre las rocas del camino',
}

def gear(state):
 """Equipped items, once each, from any slot."""
 equipped={v for v in (state.get('equipment') or {}).values() if v}
 return [i for i in state.get('inventory',[]) if i.get('id') in equipped]

def gear_bonus(state,key):
 return sum(i.get('bonus',{}).get(key,0) for i in gear(state))

def armor_total(state):
 return min(ARMOR_CAP,sum((i.get('armor_reduction',0)+i.get('fusion',0)*.02) for i in gear(state) if i.get('kind') in ('armor','block')))

def use_consumable(state,item):
 """Apply a potion or provision; returns the narrated result."""
 effect=item.get('effect')
 if effect=='basic_provision':heal,fatigue,wound_steps=.18,20,0
 elif effect=='potion':heal,fatigue,wound_steps=item.get('heal',0),item.get('fatigue',0),item.get('wound_steps',0)
 else:return None
 before=state['hp'];state['hp']=min(hp_max(state),state['hp']+heal*hp_max(state));state['fatigue']=max(0,state['fatigue']-fatigue)
 order=[None,'leve','moderada','grave']
 if wound_steps and state.get('wound') in order:state['wound']=order[max(0,order.index(state['wound'])-wound_steps)]
 parts=[]
 if state['hp']>before:parts.append(f"recuperas {rounded(state['hp']-before)} de vida")
 if fatigue:parts.append('se te pasa el cansancio')
 if wound_steps:parts.append('la herida deja de doler tanto')
 return f"Usas {item['name']}: "+(', '.join(parts) if parts else 'no notas cambios')+'.'

def hp_max(state):
 a=state.get('attributes') or {}; base=100+1.25*(state.get('level',1)-1)+2.5*(a.get('resistencia',10)-10)+.5*(a.get('voluntad',10)-10)+gear_bonus(state,'vida')
 return base*(.9 if state.get('class_id')=='arcano' and specialization(state)=='arcano_ecos' else 1)
# One lifetime reward per room, secret, journal text, ending flag, quest or behavior.
EXPLORATION_XP = {'room':1, 'secret':10, 'clue':3, 'closure':25, 'quest':15, 'behavior':3}
def xp_next(level): return rounded(100+18*(level-1)+.25*(level-1)**2)
def fatigue_cost(state, base):
 multiplier = (1.10 if state.get('wound')=='leve' else 1.20 if state.get('wound')=='moderada' else 1.35 if state.get('wound')=='grave' else 1)
 a = state.get('attributes') or {}
 res_mod = .007*(a.get('resistencia',10)-10)
 vol_mod = .003*(a.get('voluntad',10)-10)
 return base*max(.50,1-res_mod-vol_mod)*multiplier

def penalties(state):
 f=state['fatigue']; accuracy=10 if f>=90 else 5 if f>=70 else 0
 accuracy+=10 if state['wound']=='grave' else 5 if state['wound']=='moderada' else 0
 power=(.8 if f>=90 else .9 if f>=70 else 1)*(.9 if state['wound']=='grave' else 1)
 return accuracy,power

MAX_BONDED_NUMENES = 6

NUMENES_MODELS = {
 'a': {
  'id': 'a',
  'species_name': 'Perro de cuatro orejas',
  'base': 'perro',
  'room': 'edran_camino_carros',
  'anomaly': 'Dos orejas normales y dos más pequeñas detrás con movimiento independiente.',
  'power_id': 'oido_ruta',
  'power_name': 'Oído de Ruta',
  'power_desc': 'Advierte el movimiento del rival antes del golpe, aumentando tu evasión.',
  'cooldown': 3,
  'step1': {'id': 'esperar_carro', 'label': 'Esperar a que pase el carro sin invadir su espacio', 'text': 'Baja una de las orejas pequeñas. Deja de seguir tus manos y tolera tu presencia.'},
  'step2': {'id': 'caminar_borde', 'label': 'Caminar despacio por el borde sin bloquear su vista', 'text': 'Camina a unos pasos de ti; cada tanto se detiene para confirmar que puede volver a la piedra. La confianza se afianza.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Intentar agarrarlo de golpe', 'text': 'Las cuatro orejas se pliegan; el perro retrocede detrás de la piedra y guarda distancia sin atacarte.'},
  'cue': 'Un perro de cuatro orejas descansa junto a una piedra, atento a los ruidos del camino.'
 },
 'b': {
  'id': 'b',
  'species_name': 'Gato de ojos profundos',
  'base': 'gato',
  'room': 'lethra_orilla_silente',
  'anomaly': 'Ojos azules cuya profundidad visual parece continuar sin fondo.',
  'power_id': 'mirada_profunda',
  'power_name': 'Mirada Profunda',
  'power_desc': 'Fija la mirada en el rival, señalando un ángulo descubierto para tu ataque (+precisión).',
  'cooldown': 3,
  'step1': {'id': 'sentarse_distancia', 'label': 'Sentarte sin ocupar la tabla del canal', 'text': 'El gato deja de golpear el suelo con la cola y vuelve la mirada a la corriente, tolerando tu cercanía.'},
  'step2': {'id': 'mirar_canal', 'label': 'Mirar la corriente y dejar que elija la distancia', 'text': 'Estira las patas delanteras y se acomoda cerca de tu sombra, compartiendo el silencio.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Alzarlo sin invitación', 'text': 'Su cuerpo se vuelve rígido. Salta al borde más lejano del canal, evitando tu mirada.'},
  'cue': 'Un gato de ojos azules profundos observa la corriente desde una tabla seca.'
 },
 'c': {
  'id': 'c',
  'species_name': 'Conejo de cuatro orejas',
  'base': 'conejo',
  'room': 'hoshai_terraza_cargas',
  'anomaly': 'Dos pares de orejas finas e independientes que captan vientos y pisadas.',
  'power_id': 'apoyo_terreno',
  'power_name': 'Apoyo de Terreno',
  'power_desc': 'Señala un apoyo firme en el suelo rocoso, ahorrándote fatiga (-fatiga).',
  'cooldown': 3,
  'step1': {'id': 'retroceder_paso', 'label': 'Retroceder del paso entre rocas', 'text': 'Las patas dejan de presionar la piedra. El conejo vuelve a masticar briznas y te observa de lado.'},
  'step2': {'id': 'quedarse_quieto', 'label': 'Quedarte inmóvil mientras cambia el viento', 'text': 'Se adelanta una longitud de cuerpo. Sus cuatro orejas quedan abiertas pero ya no busca refugio.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Cerrar la salida para acorralarlo', 'text': 'Las orejas desaparecen entre las piedras en un parpadeo, buscando una grieta segura.'},
  'cue': 'Un conejo con dos pares de orejas finas mastica hierba entre las cargas.'
 },
 'd': {
  'id': 'd',
  'species_name': 'Ratón de bigotes luminosos',
  'base': 'raton',
  'room': 'korven_almacen_grano',
  'anomaly': 'Bigotes delgados que emiten una tenue hebra de luz fría en la penumbra.',
  'power_id': 'hilo_penumbra',
  'power_name': 'Hilo de Penumbra',
  'power_desc': 'Emite un destello sutil con sus bigotes que desorienta al rival (-precisión rival).',
  'cooldown': 3,
  'step1': {'id': 'despejar_grieta', 'label': 'Mover el pie que cubre la grieta', 'text': 'El ratón asoma el hocico, comprueba la salida y vuelve por el grano; la luz de sus bigotes tiembla junto a la tabla.'},
  'step2': {'id': 'esperar_recorrido', 'label': 'Esperar en silencio a que traslade el grano', 'text': 'Deja el grano junto a la pared y avanza hacia tu bota con curiosidad tranquila antes de apartarse.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Intentar atraparlo en un cuenco', 'text': 'La rendija queda vacía al instante. La tenue hebra de luz se oculta tras el zócalo.'},
  'cue': 'Un ratón menudo cuyos bigotes emiten una tenue luz fría cruza junto a los sacos de grano.'
 },
 'e': {
  'id': 'e',
  'species_name': 'Ave de sombra doble',
  'base': 'ave',
  'room': 'veyra_huerta_baja',
  'anomaly': 'Ave pequeña que proyecta dos sombras sobre el suelo bajo una única fuente de luz.',
  'power_id': 'doble_sombra',
  'power_name': 'Doble Sombra',
  'power_desc': 'Proyecta dos sombras que confunden el ataque rival, reduciendo el daño recibido.',
  'cooldown': 3,
  'step1': {'id': 'guardar_distancia', 'label': 'Guardar distancia y observar la zona soleada', 'text': 'El ave picotea una semilla sin dejar de mirarte. No necesita elevarse para alejarse.'},
  'step2': {'id': 'despejar_vuelo', 'label': 'Apartarte de donde podría abrir las alas', 'text': 'Se posa en la piedra cerca de ti, con un movimiento elegido en vez de forzado.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Lanzar un objeto para obligarla a volar', 'text': 'Bate las alas y remonta hacia una cornisa lejana, perdiendo la cercanía ganada.'},
  'cue': 'Un ave pequeña brinca en la huerta proyectando dos sombras nítidas sobre la piedra.'
 },
 'f': {
  'id': 'f',
  'species_name': 'Cachorro de aire ondulante',
  'base': 'cachorro',
  'room': 'edran_reparo',
  'anomaly': 'El aire alrededor de su lomo vibra suavemente con una refracción tibia.',
  'power_id': 'calma_cercana',
  'power_name': 'Calma Cercana',
  'power_desc': 'Transmite una tibia calma que templa el ánimo y alivia la fatiga (-fatiga).',
  'cooldown': 3,
  'step1': {'id': 'esperar_despierte', 'label': 'Sentarte a distancia y esperar a que despierte', 'text': 'Al rato se estira solo, bosteza y se acerca a oler el suelo a un paso de ti.'},
  'step2': {'id': 'dejar_oler', 'label': 'Dejar la mano quieta y permitir que se acerque', 'text': 'Se sienta cerca, con la cola golpeando suavemente la tabla y el aire ondulando con suavidad.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Alzarlo bruscamente mientras descansa', 'text': 'Se encoge, esconde el hocico y busca el rincón más apartado del refugio.'},
  'cue': 'Un cachorro mestizo duerme en el refugio; el contorno de su pelo hace ondular levemente la pared de fondo.'
 },
 'g': {
  'id': 'g',
  'species_name': 'Gato de dos colas',
  'base': 'gato',
  'room': 'veyra_patio_porte',
  'anomaly': 'Dos colas independientes que se mueven en ritmos opuestos.',
  'power_id': 'paso_jugueton',
  'power_name': 'Paso Juguetón',
  'power_desc': 'Agita sus dos colas con ritmos opuestos distrayendo al rival (-precisión rival).',
  'cooldown': 3,
  'step1': {'id': 'observar_juego', 'label': 'Seguir el juego con la mirada sin extender las manos', 'text': 'Una cola queda inmóvil mientras la otra sigue moviéndose. El gato no abandona la piedra.'},
  'step2': {'id': 'esperar_baje', 'label': 'Aceptar el ritmo de espera sin perseguirlo', 'text': 'Baja al suelo, vuelve a subir y se queda más cerca, observando qué harás tú.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Intentar sujetarlo por una de sus colas', 'text': 'Sube a lo alto de un fardo fuera de tu alcance y desvía la mirada con disgusto.'},
  'cue': 'Un gato ágil descansa sobre una piedra del patio; dos colas salen de su espalda moviéndose a ritmos distintos.'
 },
 'h': {
  'id': 'h',
  'species_name': 'Conejo silencioso',
  'base': 'conejo',
  'room': 'nhal_suelo_hojas',
  'anomaly': 'Sus saltos sobre hojas secas, ramas o grava no emiten el menor chasquido.',
  'power_id': 'pausa_silenciosa',
  'power_name': 'Pausa Silenciosa',
  'power_desc': 'Enseña a moverse en el silencio del bosque, reforzando la postura defensiva (+defensa).',
  'cooldown': 3,
  'step1': {'id': 'detener_pasos', 'label': 'Detener tus pasos para no tapar el silencio', 'text': 'En el silencio que dejas, una hoja se levanta sin sonido bajo su pata. El conejo nota que te has parado.'},
  'step2': {'id': 'despejar_tronco', 'label': 'Retroceder un paso dejando libre el tronco', 'text': 'El conejo cruza el sendero con tres saltos mudos y se queda cerca, sin huir a la espesura.'},
  'unfavorable': {'id': 'forzar_acercamiento', 'label': 'Lanzar una piedra para ver si hace ruido al huir', 'text': 'El animal desaparece entre los helechos sin emitir un sonido. Su confianza se ha quebrado por hoy.'},
  'cue': 'Un conejo salta sobre una alfombra de hojas secas sin producir el menor ruido.'
 }
}

def _load_numenes_reacciones():
 path = Path(__file__).resolve().parents[1] / 'content' / 'numenes.json'
 if not path.is_file():
  return
 data = json.loads(path.read_text(encoding='utf-8')).get('numenes', {})
 for m_id, entry in data.items():
  if m_id in NUMENES_MODELS and 'reacciones' in entry:
   NUMENES_MODELS[m_id]['reacciones'] = entry['reacciones']

_load_numenes_reacciones()

TRUST_STAGES = {
 1: 'vínculo_naciente',
 2: 'confianza_estable',
 3: 'armonía_profunda'
}

def get_active_numen(state):
 numenes = state.get('numenes') or {}
 active_id = numenes.get('active')
 if not active_id: return None
 return next((n for n in numenes.get('bonded', []) if n.get('id') == active_id), None)

def numen_mood(numen, now=None):
 if not numen:
  return 'contento'
 care = numen.get('care') or {}
 last_fed = care.get('last_fed')
 last_rested = care.get('last_rested', last_fed)
 if now is None:
  if numen.get('mood') in ('contento', 'con hambre', 'decaído') and care.get('_mood_fed') == last_fed:
   return numen['mood']
  return 'contento'
 if last_fed is None:
  return 'contento'
 unfed_h = max(0.0, (now - last_fed) / 3600.0)
 unrested_h = max(0.0, (now - (last_rested if last_rested is not None else last_fed)) / 3600.0)
 if unfed_h > 24 or (unfed_h > 16 and unrested_h > 24):
  return 'decaído'
 if unfed_h > 8:
  return 'con hambre'
 return 'contento'

def sync_numenes(state, now):
 numenes = state.get('numenes') or {}
 for n in numenes.get('bonded', []):
  care = n.setdefault('care', {})
  mood = numen_mood(n, now)
  n['mood'] = mood
  care['_mood_fed'] = care.get('last_fed')
  care['well_cared'] = (mood == 'contento')
  care['fed_today'] = (max(0.0, now - care.get('last_fed', now)) <= 86400)
  mod = NUMENES_MODELS.get(n.get('model'), {})
  n.setdefault('power_desc', mod.get('power_desc', ''))
  if not n.get('last_reaction'):
   n['last_reaction'] = f"{n.get('name', 'Tu compañero')} te acompaña con atención."
 return numenes

def pick_numen_reaction(numen, situation='llegar', now=None, rng=None):
 if not numen:
  return ''
 m_id = numen.get('model', 'a')
 name = numen.get('name', 'Tu compañero')
 mod = NUMENES_MODELS.get(m_id, {})
 reacciones = mod.get('reacciones') or {}
 mood = 'contento' if situation == 'comer' else numen_mood(numen, now)
 numen['mood'] = mood
 suffix = ''
 if situation == 'comer':
  pool = reacciones.get('comer') or ["{name} come su Bocado de Númen con apetito."]
 elif situation == 'apoyo_combate':
  if mood in ('decaído', 'con hambre'):
   pool = reacciones.get('apoyo_combate_decaido') or reacciones.get('apoyo_combate') or ["Aunque está cansado, {name} te apoya en combate."]
  else:
   pool = reacciones.get('apoyo_combate') or ["{name} te apoya con atención en combate."]
 elif situation in ('llegar', 'observar'):
  if mood == 'decaído':
   pool = reacciones.get('decaido') or ["{name} camina despacito a tu lado; está decaído."]
  elif mood == 'con hambre':
   pool = reacciones.get('hambre') or ["{name} mira tu mochila con hambre."]
  else:
   pool = reacciones.get('llegar') or ["{name} explora el lugar a tu lado."]
 else:
  pool = reacciones.get(situation) or reacciones.get('llegar') or ["{name} está a tu lado."]
  if mood == 'decaído':
   suffix = ''
  elif mood == 'con hambre':
   suffix = ' Notas que tiene hambre.'
 formatted = [tpl.format(name=name) + suffix for tpl in pool]
 prev = numen.get('last_reaction')
 candidates = [p for p in formatted if p != prev] or formatted
 if len(candidates) == 1:
  chosen = candidates[0]
 elif rng is not None and hasattr(rng, 'random'):
  idx = min(int(rng.random() * len(candidates)), len(candidates) - 1)
  if candidates[idx] == prev and len(candidates) > 1:
   idx = (idx + 1) % len(candidates)
  chosen = candidates[idx]
 else:
  step = int(numen.get('_reaction_seq', 0))
  chosen = candidates[step % len(candidates)]
 numen['_reaction_seq'] = int(numen.get('_reaction_seq', 0)) + 1
 numen['last_reaction'] = chosen
 return chosen

def validate_numen_name(name):
 if name is None:
  raise ValueError('Escribe un nombre para tu compañero Númen (entre 2 y 24 caracteres).')
 clean = str(name).strip()
 if not (2 <= len(clean) <= 24):
  raise ValueError('El nombre del Númen debe tener entre 2 y 24 caracteres.')
 if '<' in clean or '>' in clean or any(ord(c) < 32 or ord(c) == 127 for c in clean):
  raise ValueError('El nombre del Númen no puede contener <, > ni caracteres de control.')
 return clean

def rename_numen(state, numen_id, name):
 clean_name = validate_numen_name(name)
 numenes = state.setdefault('numenes', {'active': None, 'bonded': [], 'encounters': {}})
 bonded = numenes.setdefault('bonded', [])
 target = next((n for n in bonded if n['id'] == numen_id), None) if numen_id else get_active_numen(state)
 if not target:
  raise ValueError('No se encontró ese Númen entre tus compañeros vinculados.')
 target['name'] = clean_name
 return target

def bond_numen(state, model_id, name, now):
 numenes = state.setdefault('numenes', {'active': None, 'bonded': [], 'encounters': {}})
 bonded = numenes.setdefault('bonded', [])
 # El compañero del DM no desplaza vínculos previos de un roster completo.
 if len(bonded) >= MAX_BONDED_NUMENES and not (is_vaisork(state) and model_id == 'b' and name == 'Senku'):
  raise ValueError(f'Límite alcanzado: máximo {MAX_BONDED_NUMENES} Númenes vinculados.')
 clean_name = validate_numen_name(name)
 if model_id not in NUMENES_MODELS:
  raise ValueError('Modelo de Númen desconocido.')
 if any(n.get('model') == model_id for n in bonded):
  raise ValueError('Ya tienes un vínculo con un ejemplar de este modelo.')
 numen_id = f"numen_{model_id}_{len(bonded)+1}"
 numen = {
  'id': numen_id,
  'model': model_id,
  'species_name': NUMENES_MODELS[model_id]['species_name'],
  'name': clean_name,
  'trust': 1,
  'trust_stage': TRUST_STAGES[1],
  'mood': 'contento',
  'care': {
   'last_fed': now,
   'last_rested': now,
   '_mood_fed': now,
   'well_cared': True,
   'fed_today': True
  },
  'power': NUMENES_MODELS[model_id]['power_id'],
  'power_name': NUMENES_MODELS[model_id]['power_name'],
  'power_desc': NUMENES_MODELS[model_id]['power_desc'],
  'bonded_at': now,
  'location': 'travel' if numenes.get('active') is None else 'home'
 }
 pick_numen_reaction(numen, 'llegar', now=now)
 bonded.append(numen)
 if numenes.get('active') is None:
  numenes['active'] = numen_id
 return numen

def activate_numen(state, numen_id):
 numenes = state.setdefault('numenes', {'active': None, 'bonded': [], 'encounters': {}})
 bonded = numenes.setdefault('bonded', [])
 target = next((n for n in bonded if n['id'] == numen_id), None)
 if not target:
  raise ValueError('No se encontró ese Númen entre tus compañeros vinculados.')
 numenes['active'] = target['id']
 for n in bonded:
  n['location'] = 'travel' if n['id'] == target['id'] else 'home'
 return target

def send_numen_home(state, numen_id=None):
 numenes = state.setdefault('numenes', {'active': None, 'bonded': [], 'encounters': {}})
 bonded = numenes.setdefault('bonded', [])
 numenes['active'] = None
 for n in bonded:
  n['location'] = 'home'

def care_numen(state, action, now):
 active = get_active_numen(state)
 if not active:
  raise ValueError('No tienes un compañero Númen activo a tu lado.')
 care = active.setdefault('care', {})
 if action == 'alimentar':
  inv = state.get('inventory', [])
  bocado = next((i for i in inv if (i.get('id') == 'bocado_numen' or i.get('catalog_id') == 'bocado_numen' or i.get('kind') == 'numen_food') and i.get('quantity', 1) > 0), None)
  if not bocado:
   raise ValueError('Necesitas un Bocado de Númen; cuesta 2 sellos en los puestos de comida y pociones.')
  if bocado.get('quantity', 1) > 1:
   bocado['quantity'] -= 1
  else:
   inv.remove(bocado)
  care['last_fed'] = now
  care['_mood_fed'] = now
  care['well_cared'] = True
  care['fed_today'] = True
  active['mood'] = 'contento'
  reaction = pick_numen_reaction(active, 'comer', now=now)
  if active.get('trust', 1) < 3:
   active['trust'] = active.get('trust', 1) + 1
   active['trust_stage'] = TRUST_STAGES[active['trust']]
   return f"{reaction} Su confianza aumenta a {active['trust_stage']}."
  return reaction
 elif action == 'cuidar':
  care['last_rested'] = now
  mood = numen_mood(active, now)
  active['mood'] = mood
  care['well_cared'] = (mood == 'contento')
  return pick_numen_reaction(active, 'caricia', now=now)
 return 'Cuidas a tu compañero.'

def feed_numen_remote(state, numen_id, now):
 numenes = state.setdefault('numenes', {'active': None, 'bonded': [], 'encounters': {}})
 bonded = numenes.setdefault('bonded', [])
 target = next((n for n in bonded if n['id'] == numen_id), None)
 if not target:
  raise ValueError('No se encontró ese Númen entre tus compañeros vinculados.')
 if target['id'] == numenes.get('active'):
  raise ValueError('Tu compañero viaja contigo; puedes alimentarlo directamente.')
 care = target.setdefault('care', {})
 care['last_fed'] = now
 care['_mood_fed'] = now
 care['well_cared'] = True
 care['fed_today'] = True
 target['mood'] = 'contento'
 reaction = pick_numen_reaction(target, 'comer', now=now)
 trust_msg = ''
 if target.get('trust', 1) < 3:
  target['trust'] = target.get('trust', 1) + 1
  target['trust_stage'] = TRUST_STAGES[target['trust']]
  trust_msg = f" Su confianza aumenta a {target['trust_stage']}."
 return target, reaction, trust_msg

def exploration_cue(numen, room, now=None, ambient=None, rng=None):
 if not numen:
  return None
 mood = numen_mood(numen, now)
 steps = numen.get('cue_steps', 0) + 1
 if numen.get('cue_mood') == mood and steps < 5:
  numen['cue_steps'] = steps
  return None
 numen.update(cue_mood=mood, cue_steps=0)
 if mood in ('con hambre', 'decaído'):
  cue = f"{numen['name']} mira tu mochila. Puedes compartir un Bocado de Númen y dejar que descanse en casa."
  numen['last_reaction'] = cue
  return cue
 sit = 'llegar'
 if ambient:
  weather = str(ambient.get('weather', '')).lower()
  if weather in ('lluvia', 'tormenta', 'rain') or ambient.get('time_of_day') == 'Noche':
   sit = 'lluvia_noche'
 return pick_numen_reaction(numen, sit, now=now, rng=rng)

def new_state(species,class_id,home,now):
 weapon=dict(WEAPONS[CLASSES[class_id]['weapon']],quantity=1)
 attrs=dict(CLASS_ATTRIBUTES.get(class_id, dict.fromkeys(ATTRIBUTES,10)))
 return {'species':species,'class_id':class_id,'location':home,'home':home,'level':1,'xp':0,'pa':0,'pp':0,'attributes':attrs,
 'hp':100,'fatigue':0,'wound':None,'seals':20,'inventory':[weapon],'equipment':{'weapon':weapon['id'],'armor':None,'block':None},
 'flags':[],'visited':[home],'known':[home],'known_residents':[],'routes':[],'bestiary':{},'rivals':{},'journal':[],'visits':{home:1},'last_room':None,
 'combat':None,'victories':[],'rest_budget':None,'quests':{},'quest_actions_version':1,'ledger':[],'last_active':now,'events':[], 'arrival':True,
 'numenes':{'active':None,'bonded':[],'encounters':{}}}


def rest(state):
 missing=hp_max(state)-state.get('hp',100)
 if missing>0 and state.get('rest_budget') is None: state['rest_budget']=.3*missing
 cap=(.65 if state.get('wound')=='grave' else .85 if state.get('wound')=='moderada' else 1)*hp_max(state)
 healed=max(0,min(.1*hp_max(state),state.get('rest_budget') or 0,cap-state.get('hp',100),missing))
 state['hp']=state.get('hp',100)+healed
 if state.get('rest_budget') is not None: state['rest_budget']-=healed
 a=state.get('attributes') or {}
 state['fatigue']=max(0,state.get('fatigue',0)-(25+.2*(a.get('resistencia',10)-10)+.1*(a.get('voluntad',10)-10)))
 return healed


def wound(state,damage):
 ratio=damage/hp_max(state)
 new='grave' if ratio>=.5 else 'moderada' if ratio>=.35 else 'leve' if ratio>=.2 else None
 order={None:0,'leve':1,'moderada':2,'grave':3}
 if order[new]>order[state['wound']]:state['wound']=new


def preparation(combat):
 if not combat.get('prepared'):return None
 return combat.get('prepared_action') or combat['profile'].get('prepared_action',{'name':'Acción preparada','accuracy':60,'interruptible':True,'frontal':True})

def preparations_for(profile,hp):
 phase2=profile.get('preparations_fase2')
 if phase2 and hp<=profile['hp']*profile.get('fase2_umbral',.5):
  bonus=profile.get('fase2_accuracy_bonus',0)
  return [dict(prep,accuracy=prep.get('accuracy',profile['accuracy'])+bonus) for prep in phase2]
 return profile.get('preparations',[])

def capability_hint(class_id, prepared=None):
 if class_id=='artifice' and prepared:
  if not prepared.get('interruptible',False):return f"{prepared['name']} no puede interrumpirse. El disparo sólo hará daño si acierta; puedes elegir una defensa o huir."
  return f"Si aciertas, interrumpes {prepared['name']}. El rival aún puede responder con su precisión ordinaria."
 if class_id=='arcano' and not prepared:return 'Reduce la precisión de la respuesta ordinaria durante esta ronda.'
 return CLASSES[class_id]['effect']

# Narración de combate: sólo cambia el texto. Daño, precisión y azar no se tocan;
# la variante sale del número de ronda y la intensidad, del daño ya calculado.
WEAPON_PROSE = {
 'espada_juramento': {
  'hit': ['Tajo amplio con la espada', 'La hoja silba en el aire', 'Adelantas la hoja y diriges el golpe', 'Descargas la espada con las dos manos'],
  'miss': ['Tu tajo corta el aire.', 'La espada muerde el suelo; {c} ya no estaba ahí.', 'Estocada: {c} gira y la hoja pasa rozando.'],
  'final': ['Último tajo, firme y limpio. {c} ya no puede seguir: {d} de daño.']},
 'punal_camino': {
  'hit': ['Entras rápido por debajo', 'Amago a un lado, pinchazo al otro', 'Te pegas a su costado con el puñal', 'Golpe corto y seco'],
  'miss': ['El puñal sólo encuentra aire.', '{c} no se cree el amago.', '{c} es más rápido esta vez.'],
  'final': ['Te deslizas a su lado y el puñal decide: {d} de daño a {c}.']},
 'arco_ruta': {
  'hit': ['Tensas, sueltas: la flecha silba', 'Retrocedes un paso y disparas', 'Esperas... ¡ahora! Sueltas la cuerda', 'Disparo rápido, casi sin apuntar'],
  'miss': ['La flecha pasa silbando junto a {c}.', 'Disparas con prisa: la flecha se queda corta.', '{c} se mueve justo al soltar la cuerda.'],
  'final': ['Última flecha, bien apuntada. {c} deja de pelear: {d} de daño.']},
 'varita_aprendiz': {
  'hit': ['Cosquilleo en los dedos: el impulso sale', 'Un círculo en el aire, y el aire empuja', 'Sueltas el impulso de golpe', 'La varita vibra y empuja'],
  'miss': ['El impulso sale torcido y sólo mueve hojas.', 'Pierdes la concentración: un chasquido y nada.', 'El impulso pasa junto a {c}, que ni se inmuta.'],
  'final': ['Toda tu concentración en la punta de la varita: {c} se queda sin fuerzas. {d} de daño.']},
}
# Si un arma nueva no está en la tabla, se elige por sus propiedades.
FALLBACK_NOUNS = {'varita_aprendiz': ('la varita',), 'espada_juramento': ('la espada', 'la hoja'), 'arco_ruta': ('el arco',), 'punal_camino': ('el puñal',)}
WEAPON_PROSE_FALLBACK = (('ranged', 'arco_ruta'), ('focus', 'varita_aprendiz'), ('block', 'espada_juramento'))
# Intensidad del acierto según la parte de la vida máxima del rival que quita (como los mensajes de daño clásicos).
HIT_TIERS = ((.10, '. Apenas rozas a {c}: {d} de daño.'), (.20, '. Alcanzas a {c}: {d} de daño.'),
             (.30, '. ¡Das de lleno a {c}! {d} de daño.'), (None, '. ¡Golpe tremendo! {c} se tambalea: {d} de daño.'))
DEFENSE_PROSE = {
 'esquivar': ['Te mueves de lado, ligero.', 'Rodillas dobladas, listo para saltar.', 'Un paso atrás y otro al lado.'],
 'bloquear': ['Te cubres con los brazos firmes.', 'Pones el arma delante del cuerpo.', 'Pies firmes: esperas el choque.'],
 'resistir': ['Aprietas los dientes y te plantas.', 'Bajas el cuerpo, tenso.', 'Respiras hondo y aguantas.'],
}
# Ataque propio de cada rival. {n} es el nombre mostrado (incluye nombres locales como Seran).
CREATURE_PROSE = {
 'mordelinde': {'hit': ['{n} se lanza a tus tobillos y te muerde antes de retroceder', '{n} te araña con las manos delanteras y vuelve a mirar su hueco', '{n} se escurre por un lado y te muerde la mano'],
                'miss': ['{n} amaga hacia tus pies, pero sólo muerde el aire.', '{n} da un salto corto y se queda a medio camino, mirando su salida.']},
 'espinajo_rastrojo': {'hit': ['{n} embiste agachado y sus espinas te pinchan las piernas', '{n} gira de golpe y te golpea con el lomo erizado', '{n} carga desde los tallos con las espinas por delante'],
                       'miss': ['{n} carga, pero te apartas y pasa de largo entre los tallos.', 'Las espinas de {n} se quedan a un palmo de ti.']},
 'cornalomo': {'hit': ['{n} baja la cabeza y te empuja con el cuerno; sales despedido hacia atrás', '{n} pisa fuerte y te alcanza con el costado, como chocar contra un muro', '{n} da un cabezazo que te deja sin aire'],
               'miss': ['{n} embiste, pero sólo levanta tierra donde estabas.', 'El cuerno de {n} pasa rozándote el hombro.']},
 'dorsalodo': {'hit': ['{n} barre los juncos con el cuerpo y te tira al suelo con el agua', 'La espalda rugosa de {n} te golpea de lado', '{n} sale del agua de golpe y te empuja hacia la orilla'],
               'miss': ['{n} levanta una ola de barro, pero no llega a tocarte.', 'El cuerpo de {n} pasa a tu lado y el agua te salpica hasta las rodillas.']},
 'rasgacumbres': {'hit': ['{n} lanza un zarpazo de lado y sus garras te alcanzan', '{n} salta desde la roca y te derriba con las patas', 'Las garras de {n} te raspan el brazo antes de que puedas apartarlo'],
                  'miss': ['Las garras de {n} arañan la piedra donde estabas hace un momento.', '{n} salta, pero calcula mal y cae a un paso de ti.']},
 'quebrarrocas': {'hit': ['{n} te empuja con todo su peso, como una pared que se mueve', '{n} lanza una piedra con el hombro y te golpea', '{n} avanza y te arrincona contra las rocas'],
                  'miss': ['{n} empuja, pero te apartas y sólo mueve un bloque.', 'Una piedra lanzada por {n} rebota a tu lado.']},
 'rasgacorteza': {'hit': ['{n} se separa del tronco y te golpea con un brazo duro como la madera', 'Las ramas crujen y {n} te alcanza desde arriba', '{n} te empuja contra un tronco'],
                  'miss': ['{n} golpea el tronco en vez de a ti, y caen hojas por todas partes.', 'El golpe de {n} pasa por encima de tu cabeza.']},
 'cascapedernal': {'hit': ['{n} se lanza de lado y su caparazón te golpea la pierna', 'El borde del caparazón de {n} te da un golpe seco en la mano', '{n} choca contra tu bota con un ruido de piedra'],
                   'miss': ['{n} golpea la roca con el caparazón, lejos de ti.', '{n} se lanza, pero se queda corto y se recoge.']},
 'forajido_camino': {'hit': ['{n} te da un golpe con el palo en el hombro', '{n} barre con el palo a la altura de las piernas y te alcanza', '{n} amaga arriba y golpea abajo con el palo'],
                     'miss': ['{n} descarga un golpe con el palo, pero lo esquivas por poco.', 'El palo de {n} silba junto a tu oreja sin tocarte.']}}

ACTION_PROSE = {
 'guardia_comprometida': {
  'hit': 'Plantas las botas en el suelo y levantas la hoja frente al pecho. El golpe choca contra el acero con un estruendo seco y apenas te hace retroceder.',
  'nonfrontal': 'El ataque viene de lado: tu guardia frontal no reduce este golpe y el impacto te alcanza de lleno.',
 },
 'paso_ruptura': {
  'hit': 'Entras detrás de tu hoja y fuerzas a {c} a ceder espacio.',
  'miss': 'Entras con decisión, pero {c} evita el contacto y conserva su postura.',
 },
 'impulso_arcano': {
  'interrupt': 'Rompes su preparación y reduces la precisión de su respuesta. La varita zumba como una cuerda tensa con olor a tormenta fresca y empuja a {c}.',
  'deflect': 'Desvías su respuesta con un impulso. Pierde precisión en esta ronda. Un círculo en el aire y una onda transparente desvía a {c}.',
  'noninterruptible': 'Esta preparación no puede ser interrumpida; {c} mantiene su respuesta a pesar del impulso.',
 },
 'velo_contencion': {
  'cast': 'Trazas un círculo en el aire; una lámina de luz azulada se interpone por un instante.',
  'absorb': 'El velo azulado cruje como hielo fino y absorbe {a} de daño del golpe de {c}.',
  'full_absorb': 'El golpe de {c} choca contra la lámina de luz y se disipa en un estallido de chispas frías sin tocarte.',
 },
 'destello_frio': {
  'cast': 'Un fogonazo repentino de luz blanca y fría estalla frente a los ojos de {c}. La bestia sacude la cabeza, cegada y desorientada.',
 },
 'borrar_foco': {
  'cast': 'Te agachas en silencio y te pegas a la penumbra. {c} pierde tu silueta y atacará al vacío; si falla, tendrás una apertura.',
  'opening': 'La respuesta de {c} pasa de largo en la penumbra. Reconoces su hueco: tienes una apertura clara para tu siguiente golpe.',
 },
 'finta_vacio': {
  'cast': 'Presentas una entrada falsa. {c} se compromete con una respuesta más arriesgada; si falla, tendrás una apertura.',
  'opening': 'La respuesta de {c} pasa de largo. La finta dejó un hueco para tu siguiente golpe.',
 },
 'golpe_apertura': {
  'hit_opening': '¡Golpe a la apertura! Te deslizas con rapidez por su flanco descubierto y clavas el puñal en el punto vulnerable: {d} de daño a {c}.',
  'hit_normal': 'Lanzas una puñalada rápida al costado de {c}: {d} de daño.',
  'miss': 'El puñal roza el aire; {c} gira a tiempo y cierra su ángulo descubierto.',
 },
 'distraccion': {
  'interrupt': 'Lanzas unas piedras secas hacia los matorrales. El chasquido hace que {c} gire la cabeza desconcertado, cortando su ataque.',
  'deflect': 'Un golpe de piedras distrae a {c}; la fiera vacila buscando el ruido y pierde precisión.',
 },
 'tiro_interrupcion': {
  'hit_interrupt': 'Tensas la cuerda y la flecha silba clavándose en la articulación de {c}, frenando su carga en seco: {d} de daño.',
  'hit_normal': 'La flecha alcanza a {c} de lleno: {d} de daño, haciéndole perder precisión.',
  'miss': 'La flecha pasa rozando a {c} y se clava en la tierra sin frenar su avance.',
 },
 'traba_campo': {
  'cast': 'Ajustas una cuerda y una cuña en el paso. La obstrucción dificulta la respuesta de {c}.',
 },
 'balsamo_campo': {
  'cast': 'Extiendes un ungüento de hierbas sobre tus cortes. El ardor fresco calma el dolor (recuperas {h} de vida) y despeja el cansancio.',
 },
}

def weapon_prose(weapon, kind, creature_name, damage, combat_round, max_hp=1):
    key = str(weapon.get('catalog_id', weapon.get('id', ''))).split(':')[0]
    fallback = key not in WEAPON_PROSE
    if fallback:
        key = next((wid for flag, wid in WEAPON_PROSE_FALLBACK if weapon.get(flag)), 'punal_camino')
    options = WEAPON_PROSE[key][kind]
    text = options[combat_round % len(options)]
    if kind == 'hit':
        share = damage / max(1, max_hp)
        text += next(tail for limit, tail in HIT_TIERS if limit is None or share < limit)
    text = text.format(c=creature_name, d=damage)
    # Que el jugador vea que su arma equipada es la que hace el daño.
    name = weapon.get('name')
    if name and fallback:
        # La prosa prestada nombra otra arma («la varita»): se cambia por la que lleva.
        for generic in FALLBACK_NOUNS.get(key, ()):
            text = text.replace(generic, f'tu {name}').replace(generic.capitalize(), f'Tu {name}')
    if name and kind in ('hit', 'final') and name not in text:
        text = text.replace(' de daño', f' de daño con tu {name}', 1)
    return text

def defense_prose(action, creature_name, combat_round):
    options = DEFENSE_PROSE[action]
    return options[combat_round % len(options)].format(c=creature_name)

def creature_prose(creature, kind, damage, combat_round):
    options = CREATURE_PROSE.get(creature.get('id'), {}).get(kind)
    if not options:
        return f"{creature['name']} te alcanza: {damage} de daño." if kind == 'hit' else f"La respuesta de {creature['name']} pasa sin alcanzarte."
    text = options[combat_round % len(options)].format(n=creature['name'])
    return text.rstrip('.') + f": {damage} de daño." if kind == 'hit' else text

def is_vaisork(state):
 return bool(isinstance(state,dict) and (state.get('vaisork') or 'vaisork' in state.get('flags',[])))

# Inmersión (Arrecife de los Pilares): la campana canta un toque por ronda bajo el agua.
# Ninguna de estas reglas quita vida ni sube el daño de nadie; solo cambian ritmo, aire y posición.
AIR_MAX = 6          # toques de una campana llena
RITMO_MAX = 3        # rondas seguidas atacando que cuentan
RITMO_ACCURACY = 4   # precisión propia por punto de ritmo
BORED_SURFACES = 3   # subidas por jugador antes de que una criatura común se vaya
DIVE_BLUR = 10       # precisión que quitan el destello de la farolera o los payasos

def bell(combat):
 """«Campana: ●●●●○○» para MUD y RPG; None fuera de la inmersión."""
 if 'air' not in combat:return None
 return 'Campana: '+'●'*combat['air']+'○'*(AIR_MAX-combat['air'])+(f" · ritmo {combat['ritmo']}" if combat.get('ritmo') else '')

def dive_round_end(combat, events, surfaced=False):
 if 'air' not in combat:return
 if not surfaced:
  combat['air']=max(0,combat['air']-1);combat.pop('surfaced',None)
 every=combat.get('current',0)
 if every and combat['round']%every==every-1:
  combat['push']=True;events.append({'kind':'danger','text':'La corriente se junta detrás del pilar.'})

# Eco (Ciudad Ahogada de Ul): en sala oscura se pelea de oído. Sin ubicar se pelea normal; solo no se ven los avisos.
# Ninguna de estas reglas quita vida ni sube el daño de nadie.
UBICADO_ROUNDS = 2   # rondas que dura «ubicada» después de escuchar
ECO_QUIET = 20       # precisión que pierde la criatura la ronda en que te quedas quieto (igual que cavar)
ECO_BELL = 40        # precisión que pierde con el toque de campana (igual que remar para esquivar)
ECO_AIM = 10         # precisión propia con la criatura ubicada (igual que «acercado»)
ECO_PLACES = ('a tu izquierda','a tu derecha','detrás de ti','arriba, en el techo')

def located(combat):
 return not combat.get('dark') or bool(combat.get('luz') or combat.get('fijo') or combat.get('ubicado',0)>0)

def eco_line(combat):
 """Línea de estado del Eco, igual en MUD y RPG; None fuera de las salas oscuras."""
 if not combat.get('dark'):return None
 if combat.get('luz'):return 'Hay luz'
 if combat.get('fijo'):return 'Lo oyes: suena solo'
 if combat.get('ubicado',0)>0:return f"La oyes: {combat.get('donde',ECO_PLACES[0])}"
 return 'Oscuridad: no sabes dónde está'

def tell_event(combat, prep, creature):
 """Aviso de una preparación: el verdadero si la criatura está ubicada; si no, solo su sonido."""
 if not prep:return None
 hidden=not located(combat);combat['aviso_oculto']=hidden
 if hidden:return {'kind':'danger','text':f"{creature.get('sound','Algo se mueve.')} Viene de algún lado: algo prepara."}
 return {'kind':'danger','text':prep['tell']} if prep.get('tell') else None

def visible_preparation(combat):
 """Lo que el servidor deja ver de la preparación: nada mientras su aviso siga oculto en lo oscuro."""
 return None if combat.get('dark') and combat.get('aviso_oculto') else preparation(combat)

def due_preparations(profile, hp, round_number):
 """Preparaciones que tocan esta ronda: los jefes preparan siempre; la fauna con `prep_every`, una ronda de cada tantas."""
 every=profile.get('prep_every')
 return preparations_for(profile,hp) if not every or round_number%every==every-1 else []

def eco_shared(combat):
 """Lo del Eco que es de la sala y no de cada jugador: quien entra tarde al mismo combate lo hereda."""
 return {key:combat[key] for key in ('luz','luz_usada','se_va') if key in combat}

def lose_ear(combat):
 """Quita «ubicado» si lo había; con luz o con rival que suena solo no quita nada."""
 if combat.get('luz') or combat.get('fijo') or combat.get('ubicado',0)<=0:return False
 combat['ubicado']=0;return True

def eco_round_end(combat, events, action):
 if not combat.get('dark') or combat.get('fijo') or action=='escuchar' or combat.get('ubicado',0)<=0:return
 combat['ubicado']-=1
 if not combat['ubicado'] and not combat.get('luz'):events.append({'kind':'info','text':'La pierdes: sus pasos se mezclan con el goteo.'})

# Tormenta (El Ojo de la Marea, Zona 5 de Ilmar): las olas llegan avisando y la barca va más o menos firme.
# Con `firme` en 0 se pelea como un combate normal de su nivel. Ninguna de estas reglas quita vida ni sube el daño de nadie.
FIRME_MAX = 3        # barca derechita
FIRME_AIM = 3        # precisión propia por punto de `firme`
STORM_HOLD = 20      # la criatura falla más si alguien sostiene en ronda de ola (igual que cavar)
STORM_RIDE = 40      # montar la ola esquiva (igual que remar para esquivar)
STORM_FOOT = 10      # pegar a pie firme mientras otro sostiene (igual que «acercado»)
STORM_WET = 10       # precisión que quita el Resoplido una ronda
STORM_LEAVE = 12     # ronda en que se van las criaturas fijas de las aguas de dos
STORM_TIRED = 85     # fatiga a la que ya no se puede montar olas
ESTIRON_2 = {'id':'estiron_2','name':'Estirón (segunda ola)','accuracy':72,'interruptible':False,'frontal':True,'ola':True}
ATTACK_CHOICES = ('atacar','capacidad','paso_ruptura','impulso_arcano','golpe_apertura','tiro_interrupcion','guardia_comprometida','borrar_foco','inspirar_valentia')

def ola_adelanto(every, flags=()):
 """Rondas de adelanto del aviso con `ilmar_ojo_ve_venir`: min(2, N−1); sin la flag o con ola cada ronda, ninguna."""
 return max(0,min(2,every-1)) if every and 'ilmar_ojo_ve_venir' in flags else 0

def storm_gust(combat, round_number):
 every=combat.get('gust_every',0)
 return bool(every and round_number%every==every-1)

def storm_wave(combat):
 """¿Cae una ola en la ronda que se está resolviendo? Del Rizo o de una preparación que cuenta como ola."""
 prep=preparation(combat)
 return storm_gust(combat,combat['round']) or bool(prep and prep.get('ola'))

def storm_line(combat):
 """«Barca: ▲▲△» para MUD y RPG; None fuera de la Tormenta. Nunca dice una ola que el jugador no oyó venir."""
 if not combat.get('storm'):return None
 firme=combat.get('firme',0)
 line='La barca baila' if firme<=0 else 'Barca: '+'▲'*firme+'△'*(FIRME_MAX-firme)
 return line+(' · Viene una ola' if combat.get('ola_vista') else '')

def storm_shake(combat, amount=1):
 """Quita `firme` a la barca sin bajar de 0; amarrada a Doña Ancla no se mueve. Devuelve si quitó algo."""
 if combat.get('amarrada') or combat.get('firme',0)<=0:return False
 combat['firme']=max(0,combat['firme']-amount);return True

def storm_round_end(combat, events, flags=()):
 """Avisos de la ronda que viene. El redoble del pez tambor los tapa, también en la respuesta del servidor."""
 if not combat.get('storm'):return
 prep=preparation(combat);r=combat['round'];every=combat.get('gust_every',0)
 hidden=bool(prep and prep.get('id')=='redoble')
 combat['ola_vista']=bool(storm_wave(combat) and not hidden)
 if hidden:return
 if storm_gust(combat,r):events.append({'kind':'danger','text':'Una ola larga se levanta por la proa.'})
 lead=ola_adelanto(every,flags)
 if lead and storm_gust(combat,r+lead):events.append({'kind':'info','text':'Ya viste la mediana: la que sigue es la grande.'})
 if not every and 'ilmar_ojo_ve_venir' in flags and combat.get('prepared'):
  preps=preparations_for(combat['profile'],combat['hp'])
  following=preps[(combat.get('prep_i',0)+1)%len(preps)] if preps else None
  if following and following.get('ola') and prep and prep.get('id')!='estiron':events.append({'kind':'info','text':'Ya viste la mediana: la que sigue es la grande.'})

def storm_next(combat, preps, prep_i):
 """Siguiente preparación: tras el Estirón viene su segunda ola sin aviso nuevo y sin avanzar la rotación."""
 if combat.pop('estiron_2',False):return ESTIRON_2,prep_i-1
 return preps[prep_i%len(preps)],prep_i

def resolve_round(state, creature, rng, respond=True):
 combat=state['combat']; profile=combat['profile']; intervention=combat.pop('intervention',None) or {'id':'atacar'}
 if combat.pop('dormido',False):intervention={'id':'dormido'}   # el Arrullo se lleva una sola acción
 previous_creature_hp=combat['hp']
 action=intervention['id']; target=intervention.get('target'); a=state['attributes']; penalty,power=penalties(state)
 cls=state.get('_class') or state.get('class_id','juramentado')
 dive='air' in combat
 if dive and (combat['air']<=0 or action=='respirar'):
  # Subida a respirar: nadie golpea a nadie; la preparación pendiente espera y repite su aviso.
  chosen=action=='respirar' and combat['air']>0
  combat.update(air=AIR_MAX,ritmo=0,surfaces=combat.get('surfaces',0)+1,surfaced=True)
  for key in ('acercado','push','payasos','deslumbrado'):combat.pop(key,None)
  events=[{'kind':'action','text':'Subes a respirar por tu cuenta, llenas la campana y bajas otra vez; el agua ya te cambió de lugar.' if chosen else 'La campana da su último toque. Subes, respiras hondo y bajas otra vez; el agua ya te cambió de lugar.'}]
  waiting=preparation(combat)
  if waiting and waiting.get('tell'):events.append({'kind':'danger','text':waiting['tell']})
  combat['_response']={'skip':True,'surfaced':True,'action':'respirar'}
  combat['round']+=1;combat['cooldown']=max(0,combat.get('cooldown',0)-1);tick_effects(combat)
  if 'cooldowns' in combat:combat['cooldowns']={k:max(0,v-1) for k,v in combat['cooldowns'].items() if v>1}
  dive_round_end(combat,events,surfaced=True)
  return events,'ongoing'
 if action=='capacidad':
  action=CLASSES[cls].get('signature_id','guardia_comprometida')
 weapon=next((i for i in state['inventory'] if i['id']==state['equipment']['weapon']),None)
 accuracy=clamp(55+.45*(a['destreza']-10)+.18*(a['percepcion']-10)+.5*(cg(state)-8*(profile['level']-1)/99)-penalty-profile.get('evasion',0)+gear_bonus(state,'precision'),25,90)
 inspired=combat.get('inspirado')
 if inspired:accuracy=min(95,accuracy+inspired['acc'])
 if cls=='arcano':stat_bonus=.48*(a['intelecto']-10)+.12*(a['voluntad']-10)
 elif cls=='sombra':stat_bonus=.48*(a['agilidad']-10)+.12*(a['percepcion']-10)
 elif cls=='artifice':stat_bonus=.48*(a['destreza']-10)+.12*(a['percepcion']-10)
 else:stat_bonus=.48*(a['fuerza']-10)+.12*(a['destreza']-10)
 raw=(weapon['damage'] if weapon else 0)+stat_bonus+.25*cg(state)+gear_bonus(state,'dano')+(weapon.get('fusion',0)*2 if weapon else 0)
 prepared=preparation(combat)
 enemy_accuracy=prepared.get('accuracy',60) if prepared else profile['accuracy']
 reduction=0; guard=0; barrier=0; events=[]; signature=action in (CLASSES[cls].get('signature_id'),'capacidad')
 skip=False  # la criatura no golpea esta ronda
 fan=dive and bool(prepared) and prepared.get('id')=='abanico_corriente'
 push=dive and (combat.pop('push',False) or fan)
 if dive:
  if action=='agarrarse':
   enemy_accuracy-=20;events.append({'kind':'action','text':'Te abrazas al pilar. La corriente pasa de largo y tú sigues en tu sitio.' if push else 'Te agarras al pilar y esperas con calma; desde ahí eres más difícil de alcanzar.'})
  elif action=='dejarse_llevar':
   if push:
    enemy_accuracy-=40;combat['acercado']=True
    events.append({'kind':'action','text':f"Te sueltas y la corriente te pasa por detrás de {creature['name']}. Quedas justo a su lado."})
   else:events.append({'kind':'action','text':'Te sueltas… y no pasa nada. Un pez te mira raro.'})
  elif push:
   combat['ritmo']=0 if fan else max(0,combat.get('ritmo',0)-1);combat.pop('acercado',None)
   events.append({'kind':'action','text':'La corriente te da media vuelta como a un calcetín.'})
  accuracy=clamp(accuracy+RITMO_ACCURACY*combat.get('ritmo',0)-(DIVE_BLUR if combat.pop('deslumbrado',False) else 0)-(DIVE_BLUR if combat.get('payasos') else 0),25,90)
 dark=bool(combat.get('dark'));was_located=located(combat);target_here=state.get('_blanco',True);curious=False
 if dark:
  name=creature['name']
  if action=='dormido':events.append({'kind':'action','text':'Cabeceas, calientito. Esta ronda se te va en un bostezo.'})
  elif action=='escuchar':
   again=combat.get('escucho_ronda')==combat['round']-1;bump=combat.pop('choco',False)
   combat.update(escucho=True,escucho_ronda=combat['round'])
   if combat.get('luz') or combat.get('fijo'):events.append({'kind':'action','text':'Te quedas quieto y escuchas, aunque no hacía falta: ya sabes dónde está.'})
   else:
    combat['ubicado']=UBICADO_ROUNDS+(1 if bump or profile.get('oido_facil') else 0)
    combat['donde']=ECO_PLACES[min(len(ECO_PLACES)-1,int(rng.random()*len(ECO_PLACES)))]
    if not was_located and not again:enemy_accuracy-=ECO_QUIET
    copies=creature.get('imita') or []
    sound=(copies[min(len(copies)-1,int(rng.random()*len(copies)))]+' ' if copies else '')+creature.get('sound','Algo se mueve.')
    events.append({'kind':'action','text':('Bum. Chocó con una columna. Ahí está. ' if bump else 'Te quedas quieto y escuchas. ')+f"{sound} Está {combat['donde']}."})
   if 'ilmar_ul_oido_afinado' in state.get('flags',[]) and prepared and combat.get('aviso_oculto'):
    combat['aviso_oculto']=False
    if prepared.get('tell'):events.append({'kind':'danger','text':prepared['tell']})
  elif action=='alumbrar':
   light=next((i for i in state['inventory'] if i.get('catalog_id',i['id'])=='luz_medusa'),None)
   if combat.get('luz'):events.append({'kind':'action','text':'Ya hay luz. Guarda esa para después.'})
   elif not light:events.append({'kind':'action','text':'Buscas en la bolsa. No queda ni una luz. Toca escuchar.'})
   else:
    light['quantity']=light.get('quantity',1)-1
    if light['quantity']<=0:state['inventory'].remove(light)
    combat.update(luz=True,luz_usada=True,aviso_oculto=False);reaction=creature.get('light')
    text=f"Destapas una luz de medusa y la sala entera se enseña. Ahí está {name}."
    if reaction=='timida':combat['se_va']=combat['round']+1;text+=' Con tanta luz le da pena: empieza a esconderse.'
    elif reaction=='curiosa':curious=True;text+=' Se acerca muy contento, a ver tu frasco de cerca.'
    elif reaction=='encandilada':enemy_accuracy-=ECO_QUIET;text+=' Parpadea, encandilado, y no atina.'
    events.append({'kind':'action','text':text})
    if prepared and prepared.get('tell'):events.append({'kind':'danger','text':prepared['tell']})
  elif action=='tocar_campana':
   enemy_accuracy-=ECO_BELL;combat['campana_ronda']=combat['round'];lose_ear(combat)
   events.append({'kind':'action','text':'Das un toque. La ciudad entera lo repite. Nadie sabe dónde está nadie, tú incluido.'})
   if prepared and prepared.get('frontal') and profile.get('category')!='abrumador':
    skip=True;events.append({'kind':'combat','text':f"{name} embiste hacia donde sonó la campana, que fue en todos lados. No te encuentra."})
  elif located(combat) and not combat.get('fijo'):accuracy=min(90,accuracy+ECO_AIM)
 storm=bool(combat.get('storm'));wave=storm and storm_wave(combat);grupo=state.get('_grupo');held=False
 if storm:
  # Tormenta: `firme` da tino; en ronda de ola se sostiene, se monta o la barca hace su reverencia.
  held=action=='sostener' or bool(grupo and grupo.get('sostiene'))
  accuracy=clamp(accuracy+FIRME_AIM*combat.get('firme',0)-(STORM_WET if combat.pop('empapado',False) else 0),25,90)
  if action=='sostener':
   combat.update(firme=FIRME_MAX,sostuvo_ronda=combat['round'])
   events.append({'kind':'action','text':'Pones la proa derechita. La ola te sube, te enseña el mar entero y te baja del otro lado.' if wave else 'Enderezas la proa y acomodas los remos. La barca vuelve a ir derechita.'})
  elif action=='montar_ola':
   if wave:
    enemy_accuracy-=STORM_RIDE;combat['acercado']=True;combat['montadas']=combat.get('montadas',0)+1
    events.append({'kind':'action','text':'Bajas la ola como resbaladilla. La barca llega abajo derechita y quedas justo junto a tu rival.'})
   else:events.append({'kind':'action','text':'Remas con todo hacia una ola que no viene. Un petrel te mira con lástima.'})
  elif wave and held:
   accuracy=min(90,accuracy+STORM_FOOT)
   events.append({'kind':'action','text':'Alguien sostiene la proa por los dos: la ola pasa por debajo y tú te quedas a pie firme.'})
  elif wave:
   combat.pop('acercado',None)
   if not grupo:storm_shake(combat)
   events.append({'kind':'action','text':'La ola pasa por debajo y la barca hace una reverencia que nadie le pidió.'})
  if wave and held:enemy_accuracy-=STORM_HOLD
 if action not in ('remar','dejarse_llevar','montar_ola') and combat.pop('acercado',False):accuracy=min(90,accuracy+10)
 if curious:combat['acercado']=True   # el curioso se arrima: tu siguiente golpe atina mejor
 costs={'atacar':4,'esquivar':6,'bloquear':5,'resistir':3,'huir':8,'capacidad':5,'usar':2,
        'remar':3,
        'guardia_comprometida':4,'paso_ruptura':5,
        'impulso_arcano':4,'velo_contencion':5,'destello_frio':4,
        'borrar_foco':5,'golpe_apertura':5,'distraccion':4,
        'tiro_interrupcion':5,'traba_campo':5,'balsamo_campo':2,
        'apoyo_numen':0,'invocar_eco':6,'velo_espectral':5,'inspirar_valentia':4,'subir_a_roca':0,'cavar':0,
        'respirar':0,'agarrarse':0,'dejarse_llevar':3,
        'escuchar':0,'alumbrar':0,'tocar_campana':3,'dormido':0,
        'sostener':0,'montar_ola':3}
 if action=='defender':action=target
 if action=='subir_a_roca':
  combat['rock_guard']=True;enemy_accuracy=profile['accuracy'];events.append({'kind':'action','text':'Subes a una roca firme; el agua pasa por debajo sin alcanzarte.'})
 if action=='cavar':
  enemy_accuracy-=20;events.append({'kind':'action','text':'Encuentras una almeja entre la arena y la haces rodar; los cangrejos miran hacia ella un instante.'})
 if action=='usar':
  item=next((i for i in state['inventory'] if i['id']==target),None)
  text=use_consumable(state,item) if item else None
  if text:
   item['quantity']-=1
   if not item['quantity']:state['inventory'].remove(item)
  events.append({'kind':'action','text':text or 'No encuentras ese objeto en la mochila.'})
 if action=='remar':
  if target=='acercar':
   combat['acercado']=True
   events.append({'kind':'action','text':'Remas para acercarte. El rival queda a mejor alcance para tu siguiente acción.'})
  else:
   enemy_accuracy-=40
   events.append({'kind':'action','text':'Remas para apartarte. La siguiente respuesta del rival pierde precisión.'})
 if action=='huir':
  chance=clamp(50+.45*(a['agilidad']-10)+.15*(a['percepcion']-10)+min(30,.6*max(0,profile['level']-state['level']))+15*combat.get('failed_flee',0)-penalty,20,95)
  if combat.pop('destello_frio',False):chance=100
  if rng.random()*100<chance:
   state['fatigue']=min(100,state['fatigue']+fatigue_cost(state,8));state['combat']=None
   return [{'kind':'action','text':'Te apartas del alcance de tu rival y recuperas distancia.'}], 'fled'
  combat['failed_flee']=combat.get('failed_flee',0)+1;events.append({'kind':'danger','text':'Tu rival corta tu retirada; ahora reconoces mejor su ritmo.'})

 # Class combat actions
 if action=='guardia_comprometida':
  signature=True;combat['cooldown']=CLASSES['juramentado']['cooldown']+1
  combat.setdefault('cooldowns',{})['guardia_comprometida']=CLASSES['juramentado']['cooldown']+1
  if not prepared or prepared.get('frontal',False):
   guard=.50;enemy_accuracy=min(enemy_accuracy,profile['accuracy'])
   events.append({'kind':'action','text':f"Usas Guardia Comprometida. {ACTION_PROSE['guardia_comprometida']['hit']}"})
  else:
   events.append({'kind':'action','text':f"Usas Guardia Comprometida. {ACTION_PROSE['guardia_comprometida']['nonfrontal']}"})
 elif action=='paso_ruptura':
  combat.setdefault('cooldowns',{})['paso_ruptura']=5
  if not weapon:
   events.append({'kind':'action','text':'Sin un arma activa no puedes ejecutar el paso de ruptura.'})
  else:
   if rng.random()*100<accuracy:
    dmg=max(1,rounded(raw*.75*power*(1-profile['reduction'])));combat['hp']-=dmg
    if prepared and prepared.get('interruptible',False):
     combat['prepared']=False;enemy_accuracy=profile['accuracy']-15
     events.append({'kind':'combat','text':f"Usas Paso de Ruptura. "+ACTION_PROSE['paso_ruptura']['hit'].format(c=creature['name'])+f" ({dmg} de daño). Interrumpes {prepared['name']}."})
    else:
     enemy_accuracy-=20
     events.append({'kind':'combat','text':f"Usas Paso de Ruptura. "+ACTION_PROSE['paso_ruptura']['hit'].format(c=creature['name'])+f" ({dmg} de daño). {creature['name']} se tambalea y pierde precisión."})
   else:
    events.append({'kind':'combat','text':f"Intentas el Paso de Ruptura. "+ACTION_PROSE['paso_ruptura']['miss'].format(c=creature['name'])})
 elif action=='impulso_arcano':
  signature=True;combat['cooldown']=CLASSES['arcano']['cooldown']+1
  combat.setdefault('cooldowns',{})['impulso_arcano']=CLASSES['arcano']['cooldown']+1
  if prepared and prepared.get('interruptible',False):
   enemy_accuracy=profile['accuracy']-10;combat['prepared']=False
   events.append({'kind':'action','text':f"Usas Impulso Arcano. {ACTION_PROSE['impulso_arcano']['interrupt'].format(c=creature['name'])}"})
  elif prepared and not prepared.get('interruptible',False):
   events.append({'kind':'action','text':f"Usas Impulso Arcano. {ACTION_PROSE['impulso_arcano']['noninterruptible'].format(c=creature['name'])}"})
  else:
   enemy_accuracy=profile['accuracy']-20
   events.append({'kind':'action','text':f"Usas Impulso Arcano. {ACTION_PROSE['impulso_arcano']['deflect'].format(c=creature['name'])}"})
 elif action=='velo_contencion':
  combat.setdefault('cooldowns',{})['velo_contencion']=5
  barrier=max(1,rounded(profile['damage']*.25))
  combat['barrier']=barrier
  events.append({'kind':'action','text':f"Usas Velo de Contención. {ACTION_PROSE['velo_contencion']['cast']}"})
 elif action=='destello_frio':
  combat.setdefault('cooldowns',{})['destello_frio']=3
  enemy_accuracy-=30;combat['destello_frio']=True
  events.append({'kind':'action','text':f"Usas Destello Frío. {ACTION_PROSE['destello_frio']['cast'].format(c=creature['name'])}"})
 elif action=='borrar_foco':
  signature=True;combat['cooldown']=CLASSES['sombra']['cooldown']+1
  combat.setdefault('cooldowns',{})['borrar_foco']=CLASSES['sombra']['cooldown']+1
  enemy_accuracy-=25
  events.append({'kind':'action','text':f"Usas Borrar el Foco. {ACTION_PROSE['borrar_foco']['cast'].format(c=creature['name'])}"})
 elif action=='finta_vacio':
  combat.setdefault('cooldowns',{})['finta_vacio']=5
  enemy_accuracy+=10
  events.append({'kind':'action','text':f"Usas Finta de Vacío. {ACTION_PROSE['finta_vacio']['cast'].format(c=creature['name'])}"})
 elif action=='golpe_apertura':
  combat.setdefault('cooldowns',{})['golpe_apertura']=3
  if not weapon:
   events.append({'kind':'action','text':'Sin un arma activa no puedes ejecutar el golpe a la apertura.'})
  else:
   had_opening=combat.pop('opening',False)
   hit_acc=min(95,accuracy+(25 if had_opening else 5))
   mult=1.6 if had_opening else 0.9
   if rng.random()*100<hit_acc:
    dmg=max(1,rounded(raw*mult*power*(1-profile['reduction'])));combat['hp']-=dmg
    if had_opening:events.append({'kind':'combat','text':ACTION_PROSE['golpe_apertura']['hit_opening'].format(c=creature['name'],d=dmg)})
    else:events.append({'kind':'combat','text':ACTION_PROSE['golpe_apertura']['hit_normal'].format(c=creature['name'],d=dmg)})
   else:
    events.append({'kind':'combat','text':ACTION_PROSE['golpe_apertura']['miss'].format(c=creature['name'])})
 elif action=='distraccion':
  combat.setdefault('cooldowns',{})['distraccion']=3
  if prepared and prepared.get('interruptible',False):
   combat['prepared']=False;enemy_accuracy=profile['accuracy']-15
   events.append({'kind':'action','text':f"Usas Lanzar Distracción. {ACTION_PROSE['distraccion']['interrupt'].format(c=creature['name'])}"})
  else:
   enemy_accuracy-=20
   events.append({'kind':'action','text':f"Usas Lanzar Distracción. {ACTION_PROSE['distraccion']['deflect'].format(c=creature['name'])}"})
 elif action=='tiro_interrupcion':
  signature=True;combat['cooldown']=CLASSES['artifice']['cooldown']+1
  combat.setdefault('cooldowns',{})['tiro_interrupcion']=CLASSES['artifice']['cooldown']+1
  raw*=.75
  if prepared:
   effect=f"Disparas hacia {prepared['name']}. "+('El impacto decidirá si consigues interrumpirlo.' if prepared.get('interruptible',False) else 'No puedes interrumpirlo; el impacto sólo dañará a tu rival.')
  else:
   effect=f"Disparas hacia {creature['name']} para desviar su respuesta. Necesitas acertar para reducir su precisión."
  events.append({'kind':'action','text':f"Usas Tiro de Interrupción. {effect}"})
 elif action=='traba_campo':
  combat.setdefault('cooldowns',{})['traba_campo']=5
  if prepared and prepared.get('interruptible',False):
   combat['prepared']=False;enemy_accuracy=profile['accuracy']-15
  else:enemy_accuracy-=15
  reduction+=.25
  events.append({'kind':'action','text':ACTION_PROSE['traba_campo']['cast'].format(c=creature['name'])})
 elif action=='balsamo_campo':
  combat.setdefault('cooldowns',{})['balsamo_campo']=5
  before_hp=state['hp'];state['hp']=min(hp_max(state),state['hp']+15);healed=rounded(state['hp']-before_hp)
  state['fatigue']=max(0,state['fatigue']-20)
  events.append({'kind':'action','text':ACTION_PROSE['balsamo_campo']['cast'].format(h=healed)})
 elif action=='invocar_eco':
  combat.setdefault('cooldowns',{})['invocar_eco']=7
  eco=intervention.get('eco') or {}
  combat['eco']={'id':eco.get('id'),'name':eco.get('name','un eco'),'power':eco.get('power',3),'rounds':ECO_ROUNDS}
  events.append({'kind':'action','text':f"Usas Invocar Eco. Alzas tu cristal y llamas al eco de {combat['eco']['name']}. Una figura de luz aparece a tu lado, lista para pelear."})
 elif action=='velo_espectral':
  combat.setdefault('cooldowns',{})['velo_espectral']=7;combat['velo']=VELO_ROUNDS
  events.append({'kind':'action','text':'Usas Velo Espectral. Te envuelves en luz. Tu cuerpo brilla y se vuelve ligero como niebla.'})
 elif action=='inspirar_valentia':
  combat.setdefault('cooldowns',{})['inspirar_valentia']=7
  acc,fat,red,rounds=INSPIRE[intervention.get('rank') or hero_rank(state) or 'escudero']
  current=combat.get('inspirado')
  inspired=dict(current) if current else {'acc':acc,'fat':fat,'red':red,'rounds':rounds}
  inspired['rounds']=max(inspired.get('rounds',0),rounds)
  combat['inspirado']=inspired
  events.append({'kind':'action','text':'Usas Inspirar Valentía. Levantas tu espada y gritas tu juramento. Tu voz llena el lugar y sientes que nadie aquí está solo.'})
 elif action=='apoyo_numen':
  active=get_active_numen(state)
  if active:
   cd=2 if active.get('trust',1)>=4 else 3
   combat.setdefault('cooldowns',{})['apoyo_numen']=cd+1
   m_id=active['model']
   now_combat=state.get('_now')
   cue=pick_numen_reaction(active,'apoyo_combate',now=now_combat,rng=rng)
   if m_id=='a':
    enemy_accuracy-=15;events.append({'kind':'action','text':f"{cue} (+evasión)"})
   elif m_id=='b':
    combat['opening']=True;events.append({'kind':'action','text':f"{cue} (+precisión)"})
   elif m_id=='c':
    state['fatigue']=max(0,state['fatigue']-8);events.append({'kind':'action','text':f"{cue} (-fatiga)"})
   elif m_id=='d':
    enemy_accuracy-=15;events.append({'kind':'action','text':f"{cue} (-precisión rival)"})
   elif m_id=='e':
    reduction+=.25;events.append({'kind':'action','text':f"{cue} (-daño)"})
   elif m_id=='f':
    state['fatigue']=max(0,state['fatigue']-12);events.append({'kind':'action','text':f"{cue} (-fatiga)"})
   elif m_id=='g':
    enemy_accuracy-=20;events.append({'kind':'action','text':f"{cue} (-precisión rival)"})
   elif m_id=='h':
    guard=max(guard,.25);events.append({'kind':'action','text':f"{cue} (-daño)"})
  else:
   events.append({'kind':'action','text':'No tienes un compañero Númen activo a tu lado.'})

 attack=action in ('atacar','inspirar_valentia') or (signature and cls=='artifice')
 if attack and not weapon:
  attack=False;events.append({'kind':'action','text':'Sin un arma activa no puedes ejecutar el ataque físico de tu formación.'})
 if attack:
  if combat.pop('opening',False):accuracy=min(90,accuracy+15)
  if rng.random()*100<accuracy:
   damage=max(1,rounded(raw*power*(1-profile['reduction'])));combat['hp']-=damage
   events.append({'kind':'combat','text':creature['final_blow'].format(d=damage) if combat['hp']<=0 and creature.get('final_blow') else weapon_prose(weapon,'final' if combat['hp']<=0 else 'hit',creature['name'],damage,combat['round'],profile['hp'])})
   if signature and cls=='artifice':
    if prepared and prepared.get('interruptible',False):
     combat['prepared']=False;enemy_accuracy=profile['accuracy'];events.append({'kind':'combat','text':f"Tu disparo interrumpe {prepared['name']}."})
    elif not prepared:
     enemy_accuracy-=15;events.append({'kind':'combat','text':'El disparo le hace perder precisión en su siguiente respuesta.'})
  else:events.append({'kind':'combat','text':weapon_prose(weapon,'miss',creature['name'],0,combat['round'])})
 eco=combat.get('eco')
 if eco:
  enemy_accuracy-=ECO_DISTRACTION
  if rng.random()*100<ECO_ACCURACY:
   eco_damage=max(1,rounded(eco['power']*(1-profile['reduction'])));combat['hp']-=eco_damage
   events.append({'kind':'combat','text':f"El eco de {eco['name']} se lanza contra {creature['name']}: {eco_damage} de daño."})
 spent=fatigue_cost(state,costs.get(action,4))*(ECO_FATIGUE if eco else 1)*(1-(inspired or {}).get('fat',0))
 state['fatigue']=min(100,state['fatigue']+spent)
 if combat['hp']<=0:return events,'victory'
 if dive:
  landed=combat['hp']<previous_creature_hp;name=creature['name'];held=action=='agarrarse'
  if attack:
   combat['ritmo']=min(RITMO_MAX,combat.get('ritmo',0)+1)
   if combat['ritmo']==RITMO_MAX and not combat.get('ritmo_dicho'):
    combat['ritmo_dicho']=True;events.append({'kind':'info','text':'Llevas el ritmo del agua.'})
  move=prepared.get('id') if prepared and combat.get('prepared') else None
  efecto=profile.get('efecto')
  if move in ('cosquillas','llamar_payasos') and landed:
   combat['prepared']=False;skip=True;move=None
   events.append({'kind':'combat','text':f"Tu golpe llega a tiempo: {name} encoge el tentáculo y se le olvida lo que iba a hacer."})
  if move=='cortina_tentaculos':
   if held:skip=True;events.append({'kind':'combat','text':'Te cubres detrás del pilar y la cortina de tentáculos pasa de largo, haciendo cosquillas al agua.'})
  elif move=='cosquillas':
   skip=True
   if rng.random()*100<clamp(enemy_accuracy,20,90):
    combat['air']=max(0,combat['air']-(1 if held else 2))
    events.append({'kind':'combat','text':'El tentáculo te encuentra la planta del pie. Te da tanta risa que sueltas burbujas'+(', pero agarrado al pilar se te escapan pocas.' if held else ' a montones.')})
   else:events.append({'kind':'combat','text':'El tentáculo busca tu pie y solo encuentra agua.'})
  elif move=='abanico_corriente':
   skip=True
   if combat.pop('payasos',None):events.append({'kind':'combat','text':'El abanico se lleva a los payasos dando maromas.'})
   if action not in ('agarrarse','dejarse_llevar'):events.append({'kind':'combat','text':f"El abanico de {name} te aparta sin lastimarte. Pierdes el ritmo que llevabas."})
  elif move=='llamar_payasos':
   skip=True;combat['payasos']=True
   events.append({'kind':'combat','text':'Los peces payaso te rodean y te tapan la vista. Se irán cuando subas a respirar o cuando la Señora abra su abanico.'})
  elif push and not fan:
   if efecto=='rueda':skip=True;events.append({'kind':'combat','text':f"La corriente también se lleva a {name}, que pasa rodando y pierde su turno."})
   elif efecto=='vuelo':
    if held or action=='dejarse_llevar':skip=True;events.append({'kind':'combat','text':f"{name} llega con el vuelo de la corriente y pasa de largo sin tocarte."})
    else:enemy_accuracy=90;events.append({'kind':'danger','text':f"{name} llega montada en la corriente."})
   elif efecto!='anclado':enemy_accuracy-=10
  elif efecto in ('tinta','destello','bostezo') and combat['round']%3==2:
   skip=True
   if efecto=='tinta':
    combat['ritmo']=max(0,combat.get('ritmo',0)-1)
    events.append({'kind':'combat','text':f"{name} suelta una nube de tinta que huele a tinta de escribir. No te hace nada, pero pierdes un poco el ritmo."})
   elif efecto=='destello':
    combat['deslumbrado']=True
    events.append({'kind':'combat','text':f"{name} da un destello azul y verde. Ves lucecitas un momento; tu próximo golpe será menos certero."})
   else:
    combat.pop('acercado',None)
    events.append({'kind':'combat','text':f"{name} bosteza, y el bostezo jala el agua: te aleja unas brazadas sin tocarte."})
 if dark:
  # Golpear a ciegas sí interrumpe; las mañas de Ul quitan oído, luz o una acción, nunca vida.
  move=prepared if prepared and combat.get('prepared') else None
  if move and move.get('interruptible') and combat['hp']<previous_creature_hp:
   combat['prepared']=False;skip=True;move=None
   events.append({'kind':'combat','text':f"Tu golpe llega a tiempo: {name} pierde el hilo de lo que preparaba." if was_located else 'Le diste a algo. Algo dijo «uf».'})
  move=move.get('id') if move else None
  lands=lambda:rng.random()*100<clamp(enemy_accuracy,20,90)
  if move=='tronido':
   skip=True
   events.append({'kind':'combat','text':'¡PAC! El tronido rebota por todas las paredes y ya no sabes de dónde venía.' if lands() and target_here and lose_ear(combat) else '¡PAC! El tronido se pasea por la sala. No te hace nada.'})
  elif move=='chorro_reversa':
   skip=True;combat['choco']=True;combat.pop('acercado',None)
   if target_here:lose_ear(combat)
   events.append({'kind':'combat','text':f"{name} sale disparado de reversa y cambia de lugar. Lo pierdes un momento; por allá se oye un golpe sordo."})
  elif move=='arrullo':
   skip=True
   if action=='tocar_campana':events.append({'kind':'combat','text':'El tarareo se pone tibio, pero tu campana te despabila a tiempo.'})
   elif target_here and lands():combat['dormido']=True;events.append({'kind':'combat','text':'El arrullo te envuelve. Te gana un sueño riquísimo: tu siguiente acción se te va en cabecear.'})
   else:events.append({'kind':'combat','text':'El arrullo pasa de largo. Te tallas los ojos y sigues despierto.'})
  elif move=='apagon':
   skip=True
   if lands():
    had=combat.pop('luz',None);lost=target_here and lose_ear(combat)
    events.append({'kind':'combat','text':('Todas las medusas se encogen a la vez. '+('Tu luz destapada se apaga. ' if had else '')+('Pierdes de dónde venía el tarareo. ' if lost else '') if had or lost else 'El Guardián infla el manto, pero no había nada que apagar. ')+'Tu farol de los pies ni lo toca: ese te lo deja. Es luz de andar.'})
   else:events.append({'kind':'combat','text':'El Guardián infla el manto y las medusas dudan. No se apaga nada.'})
 if storm:
  # Mañas del Ojo: quitan `firme`, `acercado` o un aviso; nunca vida de más.
  name=creature['name'];target_here=state.get('_blanco',True)
  move=prepared if prepared and combat.get('prepared') else None
  if move and move.get('interruptible') and combat['hp']<previous_creature_hp:
   combat['prepared']=False;skip=True;move=None
   events.append({'kind':'combat','text':f"Tu golpe llega a tiempo: {name} pierde el hilo de lo que preparaba."})
  mid=move.get('id') if move else None;efecto=profile.get('efecto');rode=wave and action=='montar_ola'
  lands=lambda:rng.random()*100<clamp(enemy_accuracy,20,90)
  if efecto=='volador' and wave and (held or rode):
   skip=True;events.append({'kind':'combat','text':f"{name} llega con la ola, muy seguro de sí mismo, y pasa volando por encima de la vela."})
  elif efecto=='medusa' and wave:
   skip=True;events.append({'kind':'combat','text':'La ola se lleva a las medusas de la proa, muy formales. Pierden su turno.'})
  if mid=='baile':
   skip=True;lost=target_here and combat.pop('acercado',None) is not None
   events.append({'kind':'combat','text':f"{name} te baila alrededor de la barca"+(' hasta marearte: ya no estás tan cerca.' if lost else '. Te mareas tantito y nada más.')})
  elif mid in ('chispa','empujon'):
   skip=True;shook=target_here and storm_shake(combat)
   events.append({'kind':'combat','text':(f"{name} te hace cosquillas con sus chispitas y se te para el pelo." if mid=='chispa' else f"{name} empuja la barca con la nariz, para ver qué cara pones.")+(' La barca se ladea.' if shook else ' La barca ni se mueve.')})
  elif mid=='redoble':
   skip=True;events.append({'kind':'combat','text':f"{name} redobla con la panza: bum, bum, bum. No se oye otra cosa."})
  elif mid=='embestida_de_meta':
   if held:skip=True;events.append({'kind':'combat','text':f"Con la proa derechita, {name} pasa de largo como quien corre su propia carrera."})
   elif rode:events.append({'kind':'combat','text':f"Bajas la ola junto a {name}. Por un momento corren parejos."})
  elif mid=='estocada_veleta' and rode:
   skip=True;events.append({'kind':'combat','text':f"Bajas la ola y el colmillo de {name} apunta a donde estabas. Se disculpa girando."})
  elif mid=='vuelta_en_cama':
   skip=True
   if action=='remar' and target!='acercar':events.append({'kind':'combat','text':'Remas a tiempo y la aleta cae lejos. El mar se acomoda sin ti.'})
   else:
    shook=target_here and storm_shake(combat)
    if target_here:combat.pop('acercado',None)
    events.append({'kind':'combat','text':'La aleta cae del otro lado y el mar entero cambia de lugar.'+(' La barca se ladea.' if shook else '')})
  elif mid=='bostezo_de_mar' and target_here and not held and not rode and not combat.get('amarrada'):
   combat['firme']=0;events.append({'kind':'combat','text':'El bostezo jala el agua y la barca se va de lado: baila sola.'})
  elif mid=='resoplido':
   skip=True
   if target_here and lands():combat['empapado']=True;events.append({'kind':'combat','text':'Cae una lluvia tibia tan cerrada que no ves bien la proa. Tu próximo golpe será con menos tino.'})
   else:events.append({'kind':'combat','text':'El chorrito de vapor se va para otro lado y llueve tibio sobre el agua.'})
  elif mid in ('estiron','estiron_2'):
   skip=True
   if mid=='estiron':combat['estiron_2']=True
   events.append({'kind':'combat','text':'Se estira y el mar se levanta de un lado.' if mid=='estiron' else 'Ahora la ola llega del otro lado, como avisó la cola.'})
 if action in DEFENSE_PROSE:events.append({'kind':'action','text':defense_prose(action,creature['name'],combat['round'])})
 if action=='esquivar':enemy_accuracy-=.48*(a['agilidad']-10)+.12*(a['percepcion']-10)-penalty
 elif action=='bloquear':
  _block_item=next((i for i in state['inventory'] if i['id']==state['equipment'].get('block')),None) or (weapon if weapon and weapon.get('block') else None)
  _block_bonus=(_block_item.get('fusion',0)*.02) if _block_item else 0
  reduction=max(0,min(.32+_block_bonus,.10+.0035*(a['destreza']-10)+_block_bonus)-penalty/100)
 elif action=='resistir':reduction=max(0,min(.38,.0055*(a['resistencia']-10))-penalty/100)
 enemy_accuracy-=gear_bonus(state,'esquiva')
 if inspired:reduction+=inspired['red']
 phase=combat.get('velo',0)>0
 combat['_response']={'accuracy':enemy_accuracy,'reduction':reduction,'guard':guard,'signature':signature,'action':action,'phase':phase,'skip':skip}
 if profile.get('preparations_fase2') and combat['hp']>0 and previous_creature_hp>profile['hp']*profile.get('fase2_umbral',.5)>=combat['hp']:
  events.append({'kind':'danger','text':profile.get('aviso_fase2','El rival cambia de ritmo y prepara respuestas más intensas.')})
 if not respond:
  combat['round']+=1;combat['cooldown']=max(0,combat.get('cooldown',0)-1);tick_effects(combat);dive_round_end(combat,events);eco_round_end(combat,events,action)
  if 'cooldowns' in combat:combat['cooldowns']={k:max(0,v-1) for k,v in combat['cooldowns'].items() if v>1}
  return events,'ongoing'
 connected=not skip and rng.random()*100<clamp(enemy_accuracy,20,90)
 barrier=combat.pop('barrier',0)
 if skip:pass
 elif connected:
  damage=max(1,rounded(profile['damage']*(1-reduction)*(1-state.get('armor_reduction',0))*(1-guard)))
  if barrier>0:
   absorbed=min(damage,barrier);damage-=absorbed
   events.append({'kind':'combat','text':ACTION_PROSE['velo_contencion']['absorb'].format(a=absorbed,c=creature['name'])})
  rock_guard=combat.pop('rock_guard',False)
  if is_vaisork(state) or phase or rock_guard:damage=0
  if phase:events.append({'kind':'combat','text':f"El golpe de {creature['name']} te atraviesa como si fueras niebla. No sientes nada."})
  elif rock_guard:events.append({'kind':'combat','text':f"Desde la roca dejas pasar el agua; el golpe de {creature['name']} no te alcanza."})
  elif damage>0:
   state['hp']-=damage;wound(state,damage)
   events.append({'kind':'combat','text':creature_prose(creature,'hit',damage,combat['round'])})
  elif barrier>0:
   events.append({'kind':'combat','text':ACTION_PROSE['velo_contencion']['full_absorb'].format(c=creature['name'])})
  else:
   events.append({'kind':'combat','text':creature_prose(creature,'hit',0,combat['round'])})
 else:
  events.append({'kind':'combat','text':creature_prose(creature,'miss',0,combat['round'])})
  if (signature and cls=='sombra') or action in ('borrar_foco','finta_vacio'):
   combat['opening']=True
   prose='finta_vacio' if action=='finta_vacio' else 'borrar_foco'
   events.append({'kind':'combat','text':ACTION_PROSE[prose]['opening'].format(c=creature['name'])})
 combat['round']+=1;combat['cooldown']=max(0,combat.get('cooldown',0)-1);tick_effects(combat);dive_round_end(combat,events);eco_round_end(combat,events,action)
 preps=due_preparations(profile,combat['hp'],combat['round'])
 if preps and state['hp']>0 and combat['hp']>0:
  combat['prepared']=True
  # Avanza por la última preparación resuelta, no por la ronda: subir a respirar no se salta ninguna.
  next_prep,combat['prep_i']=storm_next(combat,preps,combat.get('prep_i',0)+1)
  combat['prepared_action']=next_prep
  told=tell_event(combat,next_prep,creature)
  if told:events.append(told)
 else:
  combat['prepared']=False
 storm_round_end(combat,events,state.get('flags',()))
 if 'cooldowns' in combat:combat['cooldowns']={k:max(0,v-1) for k,v in combat['cooldowns'].items() if v>1}
 if is_vaisork(state):
  return events,'ongoing'
 return events,'death' if state['hp']<=0 else 'ongoing'


# Minor fauna of Lethra and Nhal (historian's risk bestiary, PR #669). Three risk tiers on the existing scale:
# defensive prey (favorable), common rivals (comparable) and dangerous predators (peligroso, warned and avoidable).
# Existing species (pinzajunco, saltalodo, rondamusgo, hilaria_niebla) stay non-combatant as implemented.
MINOR_FAUNA = {
 'mordijunco': {'profile':{'hp':24,'accuracy':45,'damage':5,'reduction':0,'evasion':10,'level':1,'category':'favorable'},
  'observation':'Muerde y retrocede hacia su madriguera. Si no le cierras el paso, prefiere huir.',
  'prose':{'hit':['{n} te muerde la bota con sus incisivos anchos y retrocede','{n} se revuelve entre los tallos y te muerde la mano','{n} salta desde los juncos y te muerde el tobillo'],
           'miss':['{n} da un mordisco al aire y vuelve a esconderse entre los tallos.','Los dientes de {n} se cierran a un dedo de tu mano.']}},
 'cienfango': {'profile':{'hp':38,'accuracy':52,'damage':7,'reduction':.10,'level':2,'category':'comparable'},
  'intention':{'id':'emboscada_raices','name':'Emboscada desde las raíces','interruptible':True,'frontal':False,'tell':'El Cienfango se pega bajo una raíz húmeda y encoge las patas: va a salir de lado. Puedes interrumpirlo antes de que salte.'},
  'observation':'Ataca desde debajo de troncos y raíces mojadas. Mantente en el centro del paso, lejos de su escondite.',
  'prose':{'hit':['{n} sale de debajo de la raíz y sus mandíbulas te cortan el cuero de la manga','Las patas de {n} se te agarran a la pierna y te muerde','{n} se enrosca y te muerde de lado'],
           'miss':['{n} sale disparado de la raíz, pero sus mandíbulas sólo cortan barro.','Las patas de {n} resbalan en la madera mojada y falla el mordisco.']}},
 'raizacapa': {'profile':{'hp':46,'accuracy':46,'damage':7,'reduction':.20,'level':2,'category':'comparable'},
  'observation':'Su caparazón rugoso aguanta muchos golpes. Es lento: puedes tomarte tiempo para apuntar.',
  'prose':{'hit':['{n} estira el cuello de golpe y te muerde el brazo','{n} te embiste con el borde del caparazón','La mordida de {n} te pilla la pierna y no suelta enseguida'],
           'miss':['{n} saca la cabeza, muerde el aire y se recoge bajo el caparazón.','Tu golpe y su mordisco se cruzan sin tocaros; {n} se esconde otra vez.']}},
 'aguaculebra': {'profile':{'hp':34,'accuracy':50,'damage':7,'reduction':0,'evasion':15,'level':2,'category':'comparable'},
  'observation':'Muerde y se mete en una grieta del agua. Golpea cuando asome la cabeza.',
  'prose':{'hit':['{n} sale de una grieta inundada y te muerde la mano','La cabeza plana de {n} aparece junto a tu pie y te muerde','{n} se enrosca en tu tobillo y te muerde antes de soltarse'],
           'miss':['{n} asoma, abre la boca y vuelve a desaparecer en el agua.','Sólo ves un remolino: {n} ya no está donde golpeaste.']}},
 'cortacorriente': {'profile':{'hp':32,'accuracy':55,'damage':8,'reduction':0,'evasion':10,'level':2,'category':'comparable'},
  'observation':'Es rápido y muerde fuerte dentro del agua, pero fuera de ella es torpe. Quédate en lo seco.',
  'prose':{'hit':['{n} salta desde la corriente y sus dientes te enganchan la pierna','{n} te muerde la mano que tenías cerca del agua','{n} da un coletazo y te muerde al pasar'],
           'miss':['{n} salta, pero cae al agua sin alcanzarte.','Los dientes de {n} chocan contra la tabla donde apoyabas el pie.']}},
 'faucecieno': {'profile':{'hp':80,'accuracy':58,'damage':13,'reduction':.20,'level':4,'category':'peligroso'},
  'intention':{'id':'arrastre','name':'Arrastre al agua','interruptible':False,'frontal':True,'tell':'El Faucecieno abre el hocico ancho y se desliza hacia ti desde el agua turbia: va a morder y arrastrar. No puedes interrumpirlo; protégete o apártate.'},
  'observation':'Embosca desde el agua turbia y arrastra a su presa. No luches donde no haya suelo firme.',
  'withdrawal':'Te alejas del borde y buscas suelo firme. El Faucecieno vuelve a hundirse; sólo quedan burbujas.',
  'prose':{'hit':['{n} te muerde con su hocico ancho y tira de ti hacia el agua','Las placas de {n} te golpean al revolverse en el barro','{n} cierra las mandíbulas sobre tu pierna y sacude la cabeza'],
           'miss':['{n} muerde la orilla donde estabas y levanta una ola de barro.','Te apartas a tiempo: {n} se queda medio fuera del agua, mirándote.']}},
 'tragacharco': {'profile':{'hp':80,'accuracy':56,'damage':13,'reduction':.10,'level':4,'category':'peligroso'},
  'intention':{'id':'embestida_corta','name':'Embestida corta','interruptible':True,'frontal':True,'tell':'El montículo de barro se hincha: el Tragacharco va a lanzarse de frente con la boca abierta. Puedes cortarle el impulso.'},
  'observation':'Parece un montón de barro que respira. Ataca de frente y a poca distancia.',
  'withdrawal':'Retrocedes despacio. El Tragacharco se aplasta otra vez en el charco y vuelve a parecer barro.',
  'prose':{'hit':['{n} se lanza desde el charco y te muerde con su boca enorme','{n} te embiste con todo el cuerpo y te tira al barro','La mandíbula de {n} te atrapa el brazo un momento'],
           'miss':['{n} salta y cae en el barro, a un paso de ti.','{n} abre la boca enorme, pero sólo traga agua.']}},
 'sombranutria': {'profile':{'hp':72,'accuracy':62,'damage':12,'reduction':0,'evasion':15,'level':4,'category':'peligroso'},
  'observation':'Caza de noche bajo los muelles y defiende su sitio. Si te apartas de su territorio, te deja ir.',
  'withdrawal':'Te alejas del muelle. La Sombranutria da dos golpes bajo la madera y se queda en su sitio.',
  'prose':{'hit':['{n} sale de debajo del muelle y te muerde la pierna','{n} te araña con las patas palmeadas','{n} se te sube al brazo y te muerde antes de saltar'],
           'miss':['{n} se lanza, pero resbala en la madera mojada.','Oyes el chapoteo de {n} detrás de ti: falló por poco.']}},
 'velomembrana': {'profile':{'hp':18,'accuracy':45,'damage':4,'reduction':0,'evasion':25,'level':1,'category':'favorable'},
  'observation':'Sólo muerde para defenderse y planea lejos. Es difícil de acertar.',
  'prose':{'hit':['{n} baja planeando y te muerde la oreja','{n} te roza la cara con la membrana y te muerde','Las uñas de {n} te arañan el cuello al pasar'],
           'miss':['{n} planea por encima de tu cabeza y se aleja.','Tu golpe atraviesa el aire donde estaba la sombra de {n}.']}},
 'roecorteza': {'profile':{'hp':28,'accuracy':48,'damage':6,'reduction':0,'evasion':5,'level':1,'category':'favorable'},
  'observation':'Muerde y araña si lo molestas mientras busca larvas, pero no persigue.',
  'prose':{'hit':['{n} te araña con sus uñas curvas','{n} te muerde con los incisivos y suelta tiras de corteza','{n} se te encarama a la pierna y te muerde'],
           'miss':['{n} araña el tronco en vez de a ti.','{n} muerde, pero se queda con un trozo de corteza.']}},
 'quebracascara': {'profile':{'hp':44,'accuracy':48,'damage':7,'reduction':.20,'level':2,'category':'comparable'},
  'observation':'Su cubierta dura frena los golpes. Sus pinzas son lentas: aprovecha cuando las abra.',
  'prose':{'hit':['Las mandíbulas de {n} te pellizcan la mano con fuerza','{n} te pinza el tobillo y no suelta','{n} te golpea con su cubierta dura al girar'],
           'miss':['Las pinzas de {n} se cierran en el aire con un chasquido.','{n} se encoge y tu golpe resbala por su cubierta.']}},
 'escarbaraiz': {'profile':{'hp':42,'accuracy':50,'damage':8,'reduction':.10,'level':2,'category':'comparable'},
  'observation':'Protege la entrada de su refugio. Empuja con las patas delanteras antes de dar el zarpazo.',
  'prose':{'hit':['{n} te empuja con sus patas delanteras y te da un zarpazo','{n} te lanza tierra a los ojos y te araña','Las uñas de {n} te rasgan el pantalón'],
           'miss':['{n} escarba con fuerza y te cubre de tierra, pero no te toca.','El zarpazo de {n} se clava en la raíz.']}},
 'clavaespina': {'profile':{'hp':44,'accuracy':50,'damage':8,'reduction':.10,'level':2,'category':'comparable'},
  'intention':{'id':'carga_de_puas','name':'Carga de púas','interruptible':True,'frontal':True,'tell':'El Clavaespina levanta los hombros y eriza las púas: va a cargar de frente. Puedes interrumpirlo o protegerte.'},
  'observation':'No dispara sus púas: carga con ellas. Si lo golpeas de frente, te pincharás.',
  'prose':{'hit':['{n} carga y sus púas te pinchan el brazo','{n} te golpea con los hombros y las púas','Al golpearlo, las púas de {n} se te clavan en la mano'],
           'miss':['{n} carga, pero pasa de largo entre los helechos.','Las púas de {n} se quedan clavadas en un tronco.']}},
 'mordesombra': {'profile':{'hp':70,'accuracy':62,'damage':13,'reduction':0,'evasion':10,'level':4,'category':'peligroso'},
  'intention':{'id':'acometida_veloz','name':'Acometida veloz','interruptible':True,'frontal':False,'tell':'Entre los helechos se mueven seis patas a la vez: el Mordesombra va a atacar de lado y retirarse. Puedes adelantarte.'},
  'observation':'Ataca muy rápido desde los helechos y se retira. Vigila los lados, no sólo el frente.',
  'withdrawal':'Sales de los helechos a la senda abierta. El Mordesombra no te sigue a la luz.',
  'prose':{'hit':['{n} sale de los helechos y te muerde la pierna antes de que lo veas','{n} te ataca de lado y vuelve a desaparecer','Sus seis patas lo llevan de un salto hasta ti: {n} te muerde'],
           'miss':['{n} sale disparado, pero muerde helechos.','Los ojos bajos de {n} te miran desde la sombra; el ataque no llega.']}},
 'garfarrama': {'profile':{'hp':76,'accuracy':60,'damage':14,'reduction':.10,'level':4,'category':'peligroso'},
  'intention':{'id':'salto_descendente','name':'Salto desde la rama','interruptible':True,'frontal':False,'tell':'Arriba, la corteza cruje: el Garfarrama se suelta para caer sobre ti. Puedes adelantarte antes de que salte.'},
  'observation':'Acecha desde las ramas y salta desde arriba. Mira hacia arriba antes de pasar bajo los árboles.',
  'withdrawal':'Te alejas de los árboles bajos. El Garfarrama se queda en su rama, con la cola rígida.',
  'prose':{'hit':['{n} cae desde la rama y te clava las uñas ganchudas','{n} te golpea con la cola rígida','Las garras de {n} te rasgan el hombro'],
           'miss':['{n} salta, pero cae a tu lado y vuelve a trepar.','Las uñas de {n} se clavan en la corteza, no en ti.']}},
 'tronchacolmillo': {'profile':{'hp':85,'accuracy':55,'damage':14,'reduction':.15,'level':4,'category':'peligroso'},
  'intention':{'id':'carga_anunciada','name':'Carga anunciada','interruptible':True,'frontal':True,'tell':'El Tronchacolmillo resopla, rasca la tierra y baja los colmillos: va a cargar de frente. Interrúmpelo o protégete.'},
  'observation':'Es tranquilo si no se siente cercado. Si le dejas un camino libre, se va.',
  'withdrawal':'Te apartas y le dejas el claro libre. El Tronchacolmillo resopla y vuelve a levantar raíces.',
  'prose':{'hit':['{n} te embiste con los colmillos y te levanta del suelo','El peso de {n} te tira al suelo','{n} te golpea de lado con la cabeza'],
           'miss':['{n} carga y pasa a tu lado como un tronco rodando.','Los colmillos de {n} levantan tierra donde estabas.']}},
}
MINOR_INTENTIONS={}  # signature manoeuvres of minor fauna; REGIONAL_INTENTIONS stays for the great fauna
for creature_id,spec in MINOR_FAUNA.items():
 PROFILES[creature_id]=dict(spec['profile'],family=creature_id)
 THREAT_OBSERVATIONS[creature_id]=spec['observation']
 CREATURE_PROSE[creature_id]=spec['prose']
 if 'withdrawal' in spec:PEACEFUL_WITHDRAWALS[creature_id]=spec['withdrawal']
 if 'intention' in spec:
  MINOR_INTENTIONS[creature_id]=spec['intention']
  PROFILES[creature_id].update(prepared=True,prepared_action=dict(spec['intention'],accuracy=PROFILES[creature_id]['accuracy']))

# Grieta Madre fauna stays on its authored level instead of scaling from early-game profiles.
GRIETA_FAUNA = {
 'tallagrietas': {'profile':{'hp':105,'accuracy':62,'damage':13,'reduction':.05,'evasion':15,'level':11,'category':'peligroso'},
  'intention':{'id':'latigazo_pared','name':'Latigazo desde la pared','accuracy':66,'interruptible':True,'frontal':False,'tell':'El Tallagrietas se pega a la pared y enrosca la cola, plana como una laja. Va a soltar un latigazo de lado: puedes adelantarte antes de que lo suelte.'},
  'observation':'El Tallagrietas prepara el latigazo desde la pared. Puedes interrumpirlo antes de que suelte la cola.',
  'withdrawal':'Te apartas de la pared. El Tallagrietas se aplana contra la roca y deja libre el paso.',
  'prose':{'hit':['{n} suelta la cola desde la pared y te golpea de lado.','La cola plana de {n} te alcanza al cruzar la cueva.'],'miss':['{n} azota la pared; te apartas antes del golpe.','El latigazo de {n} corta el aire junto a ti.']}},
 'cuarzarana': {'profile':{'hp':110,'accuracy':64,'damage':13,'reduction':.10,'evasion':10,'level':12,'category':'peligroso'},
  'intention':{'id':'lluvia_esquirlas','name':'Lluvia de esquirlas','accuracy':68,'interruptible':False,'frontal':False,'tell':'La Cuarzaraña frota las patas contra el techo y empiezan a caer esquirlas brillantes. No puedes detenerla: apártate o rompe su vista.'},
  'observation':'La Cuarzaraña lanza esquirlas desde arriba. Puedes esquivar o borrar su foco.',
  'withdrawal':'Te alejas del techo de cristal. La Cuarzaraña recoge sus patas entre las grietas.',
  'prose':{'hit':['{n} sacude el techo y una lluvia de esquirlas te alcanza.','Las patas de {n} raspan el cristal; varias esquirlas te golpean.'],'miss':['Las esquirlas caen donde estabas; te apartas a tiempo.','La lluvia de cristal de {n} se estrella contra el suelo.']}},
 'vetasierpe': {'profile':{'hp':120,'accuracy':62,'damage':14,'reduction':.10,'evasion':5,'level':13,'category':'peligroso'},
  'intention':{'id':'abrazo_anillos','name':'Abrazo de anillos','accuracy':70,'interruptible':True,'frontal':True,'tell':'La Vetasierpe junta sus anillos y se lanza de frente para rodearte. Puedes interrumpirla o cubrirte.'},
  'observation':'La Vetasierpe junta sus anillos antes de lanzarse de frente. Puedes interrumpirla o usar guardia.',
  'withdrawal':'Retrocedes fuera del alcance de sus anillos. La Vetasierpe vuelve a enroscarse entre las piedras.',
  'prose':{'hit':['{n} se enrosca en tu brazo y aprieta antes de soltarte.','Los anillos de {n} te rodean y te sacuden.'],'miss':['Te apartas antes de que {n} cierre sus anillos.','{n} pasa de largo y vuelve a enroscarse entre las piedras.']}},
 'rodacanto': {'profile':{'hp':130,'accuracy':60,'damage':15,'reduction':.20,'evasion':0,'level':14,'category':'peligroso'},
  'intention':{'id':'rodada_canto','name':'Rodada','accuracy':72,'interruptible':False,'frontal':True,'tell':'El Rodacanto se hace bola; sus placas crujen como cantos de río. Va a rodar de frente y ya nadie lo para: cúbrete o salta a un lado.'},
  'observation':'El Rodacanto rueda de frente y no se le puede detener. Usa guardia frontal o velo.',
  'withdrawal':'Te apartas del paso. El Rodacanto se desenrolla y vuelve a su rincón de cantos.',
  'prose':{'hit':['{n} se hace bola y te golpea al rodar.','Las placas de {n} chocan contra ti como cantos de río.'],'miss':['{n} rueda por donde estabas y choca contra la pared.','Saltas a un lado; {n} pasa sin alcanzarte.']}},
 'espinacuarzo': {'profile':{'hp':140,'accuracy':66,'damage':16,'reduction':.15,'evasion':10,'level':15,'category':'peligroso'},
  'intention':{'id':'erizar_puas','name':'Erizar púas','accuracy':72,'interruptible':False,'frontal':False,'tell':'El Espinacuarzo levanta las placas del lomo y hace vibrar sus púas. No puedes detenerlo: apártate o rompe su vista.'},
  'observation':'El Espinacuarzo hace vibrar sus púas sin apuntar al frente. Puedes esquivar o borrar su foco.',
  'withdrawal':'Sales de su alcance. El Espinacuarzo baja las púas y se queda entre las geodas.',
  'prose':{'hit':['Las púas de {n} vibran y te alcanzan al acercarte.','{n} sacude el lomo; una púa te golpea el hombro.'],'miss':['Te apartas y las púas de {n} silban junto a ti.','Las púas de {n} rebotan contra la piedra.']}},
 'brasaluz': {'profile':{'hp':150,'accuracy':66,'damage':17,'reduction':.10,'evasion':5,'level':16,'category':'peligroso'},
  'intention':{'id':'vaho_tibio','name':'Vaho caliente','accuracy':72,'interruptible':True,'frontal':True,'tell':'El Brasaluz toma aire y su vientre se enciende. Va a lanzar un vaho caliente de frente: puedes interrumpirlo o cubrirte.'},
  'observation':'El Brasaluz reúne aire caliente antes de soltarlo de frente. Puedes interrumpirlo o usar guardia.',
  'withdrawal':'Te apartas de la grieta caliente. El Brasaluz deja de exhalar vapor y vuelve a su rincón.',
  'prose':{'hit':['El vaho de {n} te alcanza con una ráfaga caliente.','{n} exhala vapor y te empuja contra la roca.'],'miss':['Te apartas mientras el vaho de {n} cubre el suelo.','El vapor caliente de {n} pasa por encima de tu hombro.']}},
 'callaecos': {'profile':{'hp':130,'accuracy':68,'damage':16,'reduction':0,'evasion':20,'level':17,'category':'peligroso'},
  'intention':{'id':'salto_silencio','name':'Salto en silencio','accuracy':74,'interruptible':True,'frontal':False,'tell':'De pronto no oyes tus propios pasos. El Callaecos se agacha en lo oscuro: saltará de lado. Haz ruido o golpea antes de que salte.'},
  'observation':'El Callaecos prepara un salto lateral. Puedes interrumpirlo antes de que desaparezca en la oscuridad.',
  'withdrawal':'Retrocedes haciendo sonar las piedras. El Callaecos se aleja hacia una grieta oscura.',
  'prose':{'hit':['{n} salta desde el silencio y te alcanza de lado.','{n} aparece junto a ti y te golpea antes de retirarse.'],'miss':['Haces ruido y {n} pierde el salto entre las sombras.','{n} salta junto a ti; alcanzas a apartarte.']}},
}
for creature_id,spec in GRIETA_FAUNA.items():
 PROFILES[creature_id]=dict(spec['profile'],family=creature_id,prepared=True)
 intention=spec['intention']
 PROFILES[creature_id]['prepared_action']=dict(intention)
 THREAT_OBSERVATIONS[creature_id]=spec['observation'];CREATURE_PROSE[creature_id]=spec['prose']
 PEACEFUL_WITHDRAWALS[creature_id]=spec['withdrawal']
 MINOR_INTENTIONS[creature_id]=intention
# Prey, rivals and predators all scale with level; overwhelming fauna stays fixed.
SCALED_CATEGORIES=('favorable','comparable','peligroso')
AVOIDABLE_CATEGORIES=('peligroso','abrumador')

# Light combat for the three existing defensive prey (user decision 2026-10-09); Hilaria de niebla stays non-combatant.
LIGHT_PREY = {
 'pinzajunco': {'profile':{'hp':22,'accuracy':44,'damage':4,'reduction':.15,'level':1,'category':'favorable'},
  'observation':'Defiende su madriguera con la pinza mayor y se repliega enseguida. Si no pisas el borde, no ataca.',
  'prose':{'hit':['{n} te da un pinzazo en el tobillo y retrocede de lado','La pinza mayor de {n} te pellizca la mano','{n} se lanza de lado y te pinza la bota'],
           'miss':['{n} chasca la pinza en el aire y se repliega hacia su agujero.','{n} amaga con la pinza, pero se queda en el borde.']}},
 'saltalodo': {'profile':{'hp':18,'accuracy':40,'damage':3,'reduction':0,'evasion':20,'level':1,'category':'favorable'},
  'observation':'Salta lejos y sólo ataca para defenderse. Cuesta acertarle.',
  'prose':{'hit':['{n} salta contra ti y te golpea con las patas traseras','{n} te escupe barro a la cara y te da un cabezazo','{n} te muerde la mano y salta hacia atrás'],
           'miss':['{n} da un salto enorme y cae lejos de tu golpe.','{n} hincha la bolsa del cuello y se aparta de un brinco.']}},
 'rondamusgo': {'profile':{'hp':26,'accuracy':40,'damage':4,'reduction':.05,'level':1,'category':'favorable'},
  'observation':'Empuja para apartarte y huye hacia una raíz hueca. No persigue.',
  'prose':{'hit':['{n} te empuja con el lomo y casi te tira','{n} te da un topetazo en las rodillas','{n} gira y te golpea con el cuerpo cubierto de musgo'],
           'miss':['{n} embiste, pero tropieza con una raíz.','{n} se encoge y tu golpe sólo arranca un poco de musgo.']}},
}
# Bandit personalities share the 'forajidos' family (repeat-victory limits apply to all of them).
BANDITS = {
 'salteador_desesperado': {'profile':{'hp':22,'accuracy':42,'damage':4,'reduction':0,'evasion':5,'level':1,'category':'comparable'},
  'observation':'Le tiemblan las manos y mira más tu comida que tu mochila. Probablemente se rinda pronto.',
  'prose':{'hit':['{n} te da un golpe torpe con el palo','{n} te empuja con las dos manos','{n} agita el palo y te alcanza el brazo'],
           'miss':['{n} lanza un golpe sin fuerza que no llega.','{n} da un paso atrás, dudando.']}},
 'salteador_bravucon': {'profile':{'hp':36,'accuracy':50,'damage':7,'reduction':0,'level':2,'category':'comparable'},
  'intention':{'id':'golpe_aplastante','name':'Golpe aplastante','interruptible':True,'frontal':True,'tell':'El bravucón levanta el garrote por encima de la cabeza, gritando: va a descargar un golpe enorme. Puedes interrumpirlo o protegerte.'},
  'observation':'Grita mucho y pega fuerte, pero avisa cada golpe grande levantando el garrote.',
  'prose':{'hit':['{n} te da un garrotazo en el hombro mientras se ríe','{n} te empuja con el pecho y te golpea','{n} descarga el garrote y te alcanza la pierna'],
           'miss':['{n} golpea el suelo con el garrote y maldice.','{n} se lanza gritando, pero lo esquivas.']}},
 'salteador_veterano': {'profile':{'hp':50,'accuracy':58,'damage':9,'reduction':.10,'level':3,'category':'comparable'},
  'intention':{'id':'finta_veterana','name':'Finta del veterano','interruptible':True,'frontal':False,'tell':'El veterano baja la espada corta y mira a un lado: es una finta, el golpe vendrá por el otro. Puedes adelantarte.'},
  'observation':'Pelea con calma, con una espada corta y una cota vieja. Engaña con fintas laterales.',
  'prose':{'hit':['{n} te corta en el brazo con un movimiento seco','{n} te engaña con una finta y te golpea en el costado','{n} bloquea tu golpe y te devuelve otro'],
           'miss':['{n} retrocede un paso y estudia tu guardia.','Tu golpe y el de {n} chocan; ninguno pasa.']}},
 'salteadora_negociante': {'profile':{'hp':30,'accuracy':52,'damage':5,'reduction':0,'evasion':10,'level':1,'category':'comparable'},
  'observation':'Prefiere hablar a pelear. Si peleas, es rápida y busca terminar pronto.',
  'prose':{'hit':['{n} te pincha con un cuchillo corto y se aparta','{n} te da una patada rápida en la rodilla','{n} te golpea con la empuñadura del cuchillo'],
           'miss':['{n} se aparta con una sonrisa: «Todavía podemos hablar».','{n} amaga y vuelve a guardar distancia.']}},
}
for creature_id,spec in {**LIGHT_PREY,**BANDITS}.items():
 PROFILES[creature_id]=dict(spec['profile'],family='forajidos' if creature_id in BANDITS else creature_id)
 THREAT_OBSERVATIONS[creature_id]=spec['observation'];CREATURE_PROSE[creature_id]=spec['prose']
 if 'intention' in spec:
  MINOR_INTENTIONS[creature_id]=spec['intention']
  PROFILES[creature_id].update(prepared=True,prepared_action=dict(spec['intention'],accuracy=PROFILES[creature_id]['accuracy']))

PROFILES['dragon_aguas_antiguas'] = {
 'hp': 240,
 'accuracy': 68,
 'damage': 22,
 'reduction': .20,
 'level': 10,
 'category': 'abrumador',
 'family': 'dragon',
 'prepared': True,
 'prepared_action': {
  'id': 'aliento_torrente',
  'name': 'Torrente frontal de agua',
  'accuracy': 70,
  'interruptible': False,
  'frontal': True,
  'tell': 'El dragón abre el pecho entre sus alas y toma aire; el remolino se levanta frente a su hocico y las gotas tiemblan en los arcos. Va a lanzar un torrente frontal imposible de interrumpir: una guardia frontal reduce el golpe; también puedes esquivar o huir.'
 },
 'preparations': [
  {
   'id': 'aliento_torrente',
   'name': 'Torrente frontal de agua',
   'accuracy': 70,
   'interruptible': False,
   'frontal': True,
   'tell': 'El dragón abre el pecho entre sus alas y toma aire; el remolino se levanta frente a su hocico y las gotas tiemblan en los arcos. Va a lanzar un torrente frontal imposible de interrumpir: una guardia frontal reduce el golpe; también puedes esquivar o huir.'
  },
  {
   'id': 'coletazo_giratorio',
   'name': 'Barrido de cola',
   'accuracy': 65,
   'interruptible': True,
   'frontal': False,
   'tell': 'La cola rodea el pedestal, golpea una losa y salpica hasta el techo. Las alas se tensan: viene un barrido amplio. Puedes interrumpir el giro con un tiro o un empuje arcano antes de que alcance el suelo, o esquivar.'
  },
  {
   'id': 'embate_ciego',
   'name': 'Zarpazo en abanico',
   'accuracy': 75,
   'interruptible': False,
   'frontal': False,
   'tell': 'El dragón baja el cuello. Un rugido corta el aire y hace caer gotas del techo; su garra se abre para barrer sin rumbo fijo. No es frontal ni se puede interrumpir: Sombra puede borrar el foco y abrir una oportunidad; también puedes esquivar o huir.'
  }
 ]
}
CREATURE_PROSE['dragon_aguas_antiguas'] = {
 'hit': [
  'El pecho de {n} se ilumina bajo las escamas; un torrente te alcanza y te empuja contra las losas mojadas',
  'El ala de {n} barre el vapor y su ráfaga te golpea antes de que puedas afirmarte',
  'La cola de {n} sacude la cuenca, levanta una ola y te derriba sobre la piedra',
  '{n} deja caer una garra enorme; el golpe te alcanza entre lluvia de gotas'
 ],
 'miss': [
  'El torrente de {n} pasa junto a ti, golpea un arco y lo cubre de espuma; las gotas caen como lluvia.',
  'La cola de {n} pasa por encima de ti; te agachas y una ola se deshace contra el pedestal.',
  '{n} abre la garra en abanico. Alcanzas a apartarte y sus uñas arrancan chispas de la piedra húmeda.'
 ]
}
THREAT_OBSERVATIONS['dragon_aguas_antiguas'] = 'Observa las corrientes de vapor y el movimiento de sus aletas antes de cada ataque para anticipar su preparación.'
PEACEFUL_WITHDRAWALS['dragon_aguas_antiguas'] = 'Retrocedes despacio hacia la entrada de la bóveda. El dragón repliega sus alas y vuelve a reposar sobre el pedestal de las aguas.'

_GRIETA_WEAR = {
 'tejecristal': [
  'Algunos hilos del Tejecristal pierden tensión, aunque la red aún cubre el telar.',
  'La araña recoge una pata y su telar vibra con cada respiración.',
  'Varios hilos se han roto; el Tejecristal apenas logra sostenerse.',
  'El Tejecristal se recoge en el centro de su red, temblando bajo los hilos sueltos.'
 ],
 'quebrarrocas_canoso': [
  'El polvo se desprende de la coraza del Canoso, que sigue protegiendo el nido.',
  'Una de sus patas cede y su respiración levanta polvo entre las piedras.',
  'La coraza blanqueada tiene grietas nuevas; el Canoso se apoya contra la roca.',
  'El Canoso baja el cuerpo sobre las piedras, cansado, pero no deja el nido.'
 ],
 'sierpe_veta_madre': [
  'Algunas escamas de la Sierpe pierden su brillo, pero sus anillos aún rodean la veta.',
  'La luz bajo las escamas parpadea; la Sierpe se mueve con una pausa entre cada anillo.',
  'La Sierpe necesita apoyar la cabeza en la roca para alzarse; varias escamas se han opacado.',
  'La Sierpe baja la cabeza y respira hondo. La luz de sus anillos late con esfuerzo.'
 ]
}
for creature_id,profile,preparations in (
 ('quebrarrocas_canoso',
  {'hp':220,'accuracy':66,'damage':20,'reduction':.20,'evasion':0,'level':16,'category':'abrumador','family':'quebrarrocas_canoso'},
  [
   {'id':'empuje_anclado','name':'Empuje anclado','accuracy':70,'interruptible':False,'frontal':True,'tell':'El Quebrarrocas Canoso afirma el cuerpo contra los bloques: prepara un empuje frontal imposible de interrumpir. Usa guardia, esquiva o huye.'},
   {'id':'zarpazo_losa','name':'Zarpazo de losa','accuracy':68,'interruptible':True,'frontal':False,'tell':'El Canoso levanta una pata cubierta de polvo blanco para dar un zarpazo lateral. Puedes interrumpirlo antes del golpe.'},
   {'id':'temblor_lecho','name':'Temblor del lecho','accuracy':74,'interruptible':False,'frontal':False,'tell':'El suelo vibra en todas direcciones bajo el Canoso. No es frontal ni se puede interrumpir: esquiva o huye.'}
  ]),
 ('tejecristal',
  {'hp':190,'accuracy':68,'damage':18,'reduction':.15,'evasion':10,'level':17,'category':'abrumador','family':'tejecristal'},
  [
   {'id':'hilos_cuarzo','name':'Hilos de cuarzo','accuracy':72,'interruptible':True,'frontal':False,'tell':'El Tejecristal tensa los hilos de cuarzo alrededor de tus piernas. Puedes cortar la tensión antes de que te alcance.'},
   {'id':'embestida_patas','name':'Embestida de patas','accuracy':70,'interruptible':False,'frontal':True,'tell':'El Tejecristal recoge sus patas y se lanza de frente. No puedes interrumpirlo: usa guardia o esquiva.'},
   {'id':'telar_que_canta','name':'El telar que canta','accuracy':76,'interruptible':False,'frontal':False,'tell':'Todos los hilos vibran y el telar canta a la vez. No puedes detenerlo ni cubrirte de frente: esquiva o huye.'}
  ]),
 ('sierpe_veta_madre',
  {'hp':300,'accuracy':70,'damage':21,'reduction':.25,'evasion':5,'level':20,'category':'abrumador','family':'sierpe_veta_madre',
   'fase2_umbral':.5,'fase2_accuracy_bonus':4,'desgaste':_GRIETA_WEAR['sierpe_veta_madre'],
   'aviso_fase2':'Las vetas se encienden bajo las escamas de la Sierpe. Sus anillos brillan más; el combate entra en una segunda fase.'},
  [
   {'id':'rodada_anillos','name':'Rodada de anillos','accuracy':72,'interruptible':False,'frontal':True,'tell':'La Sierpe se cierra en un anillo inmenso y va a rodar de frente. No se puede interrumpir: usa guardia, esquiva o huye.'},
   {'id':'lluvia_cristal','name':'Lluvia de cristal','accuracy':70,'interruptible':True,'frontal':False,'tell':'La Sierpe sacude las escamas y prepara una lluvia de fragmentos. Puedes interrumpirla antes de que caigan.'},
   {'id':'pulso_veta','name':'Pulso de la veta','accuracy':76,'interruptible':False,'frontal':False,'tell':'Todas las vetas se encienden a la vez y el suelo late. No se puede cortar ni bloquear: Sombra puede borrar el foco; cualquiera puede esquivar o huir.'},
   {'id':'mordida_cuarzo','name':'Mordida de cuarzo','accuracy':72,'interruptible':True,'frontal':True,'tell':'La Sierpe abre la mandíbula de cristal y se lanza de frente. Puedes interrumpirla antes de que muerda o cubrirte.'}
  ])
):
 profile.update(prepared=True,preparations=preparations,prepared_action=preparations[0],desgaste=_GRIETA_WEAR[creature_id])
 if creature_id=='sierpe_veta_madre':
  profile['preparations_fase2']=[preparations[2],preparations[1],preparations[2],preparations[0]]
 PROFILES[creature_id]=profile
 THREAT_OBSERVATIONS[creature_id]='Observa sus movimientos antes de cada respuesta para anticipar la preparación.'
 CREATURE_PROSE[creature_id]={
  'hit':[f"{{n}} responde con su {preparations[0]['name'].lower()} y te alcanza.",f"{{n}} te golpea al cambiar de preparación."],
  'miss':[f"La respuesta de {{n}} pasa junto a ti.",f"Te apartas y el golpe de {{n}} choca contra la piedra."]
 }
 PEACEFUL_WITHDRAWALS[creature_id]=f"Retrocedes sin acorralar a {creature_id.replace('_',' ')}. La criatura conserva su territorio."
if 'dragon_aguas_antiguas' not in PROFILES['dragon_aguas_antiguas']:
 PROFILES['dragon_aguas_antiguas']['desgaste']=[
  'Algunas escamas del dragón han perdido su brillo. Mantiene la cola rodeando el manantial y sigue cada movimiento con sus ojos dorados.',
  'La respiración del dragón sacude el vapor a tirones. Una de sus alas queda baja, pero todavía se interpone entre tú y el manantial.',
  'El guardián necesita apoyar una garra contra el pedestal para levantarse. El agua tiembla bajo su pecho fatigado y su rugido sale más ronco.',
  'El dragón ya no logra sostener las alas abiertas. Baja la cabeza sobre la piedra tibia, respira hondo y protege con la cola el último borde del manantial.'
 ]

# Cumbres Veladas — Criaturas regulares y fauna térmica (niveles 21-35)
_CUMBRES_REGULARES = {
 'plumacresta_ceniza': {'hp':210,'accuracy':68,'damage':18,'reduction':.10,'evasion':15,'level':21,'category':'comparable','family':'plumacresta'},
 'draco_forja': {'hp':260,'accuracy':70,'damage':20,'reduction':.20,'evasion':5,'level':24,'category':'comparable','family':'draco_forja'},
 'custodio_basalto': {'hp':310,'accuracy':72,'damage':23,'reduction':.25,'evasion':0,'level':27,'category':'peligroso','family':'custodio_basalto'},
 'remolino_termico': {'hp':340,'accuracy':75,'damage':25,'reduction':.15,'evasion':20,'level':30,'category':'peligroso','family':'remolino_termico'},
 'surgencia_primordial': {'hp':390,'accuracy':76,'damage':28,'reduction':.20,'evasion':5,'level':33,'category':'peligroso','family':'surgencia_primordial'},
}
for cid, prof in _CUMBRES_REGULARES.items():
 PROFILES[cid] = dict(prof,escala_jugador=True)
 THREAT_OBSERVATIONS[cid] = 'Observa las corrientes térmicas y mantén distancia antes del contacto.'
 PEACEFUL_WITHDRAWALS[cid] = f"Retrocedes con calma. {cid.replace('_',' ').capitalize()} no te persigue fuera de su zona."

# Cumbres Veladas — Jefes únicos de las 5 áreas
_CUMBRES_BOSS_WEAR = {
 'ceniciento_alado': [
  'El plumaje de ceniza del Ceniciento pierde densidad; una de sus alas roza el basalto.',
  'El vapor de su pecho sale entrecortado mientras bate las alas con esfuerzo.',
  'El Ceniciento Alado pliega las alas y apoya las garras en la cornisa, jadeante.',
  'El Ceniciento baja la cresta y retrocede hacia la niebla alta, reconociendo tu paso.'
 ],
 'vaelok_forjador': [
  'Las chispas de la coraza de Vaelok se apagan; su maza de basalto golpea con menor ritmo.',
  'El maestro forjador apoya su peso en el yunque y respira hondo entre el humo.',
  'Varias placas de ceniza templada se han agrietado en el costado de Vaelok.',
  'Vaelok baja su martillo contra el suelo en señal de tregua y respeto por tu temple.'
 ],
 'oros_khar_escriba': [
  'El brillo rúnico de las losas de Oros-Khar titila con lentitud.',
  'El escriba silente hace una pausa prolongada entre cada resonancia.',
  'Oros-Khar repliega sus garras de cuarzo y sostiene su cuerpo contra los monolitos.',
  'El antiguo sabio inclina su cresta pétrea; la sala de los archivos queda en reverente calma.'
 ],
 'zephyros_ventisca': [
  'Las corrientes que envuelven a Zephyros pierden ímpetu y giran más lentas.',
  'Los carámbanos de sus alas se quiebran bajo la presión del combate.',
  'Zephyros desciende sobre una repisa rocosa buscando recomponer su vuelo.',
  'El Señor de la Ventisca recoge sus alas y permite que el viento calmo despeje el paso.'
 ],
 'archidragon_ignis_aethel': [
  'El resplandor blanco de las escamas del Archidragón late con suave cadencia.',
  'El calor del Primer Aliento se torna templado y sereno en torno al Trono.',
  'El soberano pliega sus colosales alas de nácar y basalto sobre el lecho de lava fría.',
  'El Archidragón exhala un suave aliento de vapor fragante y asiente solemnemente ante tu valor.'
 ]
}

for creature_id, profile, preparations in (
 ('ceniciento_alado',
  {'hp':320,'accuracy':72,'damage':22,'reduction':.20,'evasion':10,'level':22,'category':'abrumador','family':'ceniciento_alado'},
  [
   {'id':'manto_ceniza','name':'Manto de ceniza','accuracy':72,'interruptible':True,'frontal':False,'tell':'El Ceniciento Alado levanta una densa cortina de ceniza caliente. Puedes interrumpir la ráfaga antes de que ciegue tu posición.'},
   {'id':'torbellino_vapor','name':'Torbellino de vapor','accuracy':70,'interruptible':False,'frontal':True,'tell':'El Ceniciento Alado agita las alas y lanza un torbellino de vapor frontal. No se puede cortar: usa guardia o esquiva.'},
   {'id':'zarpazo_ignis','name':'Zarpazo ígneo','accuracy':74,'interruptible':True,'frontal':True,'tell':'El Ceniciento Alado desciende con las garras incandescentes. Puedes interrumpirlo en el descenso o cubrirte de frente.'}
  ]),
 ('vaelok_forjador',
  {'hp':420,'accuracy':74,'damage':25,'reduction':.25,'evasion':5,'level':25,'category':'abrumador','family':'vaelok_forjador'},
  [
   {'id':'golpe_yunque_basalto','name':'Martillazo de basalto','accuracy':74,'interruptible':False,'frontal':True,'tell':'Vaelok alza su colosal maza de basalto y descarga un martillazo frontal. El peso es inmenso: usa guardia o esquiva.'},
   {'id':'fuelle_ceniciento','name':'Fuelle ceniciento','accuracy':72,'interruptible':True,'frontal':False,'tell':'Vaelok inhala el gas del respiradero para avivar las brasas de su coraza. Puedes interrumpir la inhalación antes de la descarga.'},
   {'id':'temple_escama','name':'Temple de escama','accuracy':76,'interruptible':False,'frontal':False,'tell':'Vaelok golpea el suelo con la cola; una onda de calor se propaga en todas direcciones. No es frontal ni se interrumpe: esquiva o huye.'}
  ]),
 ('oros_khar_escriba',
  {'hp':480,'accuracy':76,'damage':27,'reduction':.25,'evasion':10,'level':28,'category':'abrumador','family':'oros_khar_escriba'},
  [
   {'id':'eco_cinco_edades','name':'Eco de las cinco edades','accuracy':76,'interruptible':False,'frontal':False,'tell':'Oros-Khar entona un canto gutural que resuena en las tablas basálticas. La vibración sacude la sala entera: esquiva o huye.'},
   {'id':'grabado_silente','name':'Grabado silente','accuracy':74,'interruptible':True,'frontal':True,'tell':'Oros-Khar alza su garra de cuarzo para trazar una runa punzante de frente. Puedes interrumpir el trazo o cubrirte.'},
   {'id':'pulso_telurico','name':'Pulso telúrico','accuracy':78,'interruptible':False,'frontal':True,'tell':'Oros-Khar apoya su peso colosal y desata un pulso telúrico directo. No se puede cortar: usa guardia férrea o sal de la trayectoria.'}
  ]),
 ('zephyros_ventisca',
  {'hp':550,'accuracy':78,'damage':30,'reduction':.25,'evasion':15,'level':31,'category':'abrumador','family':'zephyros_ventisca'},
  [
   {'id':'ojo_vendaval','name':'Ojo del vendaval','accuracy':78,'interruptible':False,'frontal':False,'tell':'Zephyros se eleva sobre una corriente ascendente y desata un torbellino helado en espiral. No hay ángulo seguro: esquiva o busca refugio.'},
   {'id':'garra_escarcha','name':'Garra de escarcha','accuracy':76,'interruptible':True,'frontal':True,'tell':'Zephyros se lanza en picado con garras cubiertas de carámbanos. Puedes interceptar su descenso antes del impacto.'},
   {'id':'rafaga_abismal','name':'Ráfaga abismal','accuracy':80,'interruptible':False,'frontal':True,'tell':'Zephyros bate sus alas colosales creando una ráfaga que empuja hacia el abismo. No se puede interrumpir: ancla tu posición con guardia o esquiva.'}
  ]),
 ('archidragon_ignis_aethel',
  {'hp':700,'accuracy':82,'damage':34,'reduction':.30,'evasion':10,'level':35,'category':'abrumador','family':'archidragon_ignis_aethel'},
  [
   {'id':'primer_aliento_sol','name':'El Primer Aliento','accuracy':82,'interruptible':False,'frontal':True,'tell':'El Archidragón exhala una columna de fuego y vapor blanco con el aliento primordial. Su poder es absoluto: usa guardia sagrada, esquiva o huye.'},
   {'id':'corona_magma','name':'Corona de magma','accuracy':80,'interruptible':True,'frontal':False,'tell':'Las crestas del Archidragón resplandecen al canalizar la marea volcánica de la caldera. Puedes interrumpir la concentración antes de la erupción.'},
   {'id':'marea_termica_primordial','name':'Marea térmica primordial','accuracy':84,'interruptible':False,'frontal':False,'tell':'Toda la caldera late al unísono con el corazón del Archidragón; una ola térmica barre el suelo. No se puede parar: esquiva o salta.'},
   {'id':'sentencia_alturas','name':'Sentencia de las alturas','accuracy':82,'interruptible':True,'frontal':True,'tell':'El Archidragón abre sus fauces majestuosas y se abalanza desde el Trono. Puedes anticipar el envite e interrumpirlo o resistir con entereza.'}
  ])
):
 profile.update(prepared=True,preparations=preparations,prepared_action=preparations[0],escala_jugador=True,desgaste=_CUMBRES_BOSS_WEAR[creature_id])
 PROFILES[creature_id]=profile
 THREAT_OBSERVATIONS[creature_id]='Observa atentamente sus movimientos antes de cada acción para anticipar la preparación.'
 CREATURE_PROSE[creature_id]={
  'hit':[f"{{n}} responde con su {preparations[0]['name'].lower()} y te alcanza.",f"{{n}} te golpea con fuerza elemental."],
  'miss':[f"La respuesta de {{n}} pasa rozando tu posición.",f"Te apartas a tiempo y el embate de {{n}} sacude el basalto."]
 }
 PEACEFUL_WITHDRAWALS[creature_id]=f"Retrocedes con respeto ante {creature_id.replace('_',' ').capitalize()}. La presencia ancestral permanece en su santuario."


# Ilmar Zone 1 uses the existing comparable-creature curve from level 29 onward.
ILMAR_PROFILES = {
 'anguila_sargazo': (64, 52, 8, .05), 'cangrejo_charca_gigante': (78, 55, 9, .15),
 'gaviota_ladrona': (52, 50, 7, 0), 'medusa_luz': (48, 45, 6, 0),
 'raya_arena': (66, 52, 8, .05), 'pez_espada_joven': (74, 58, 10, .05),
 'langosta_roca': (82, 56, 10, .15), 'morena_muelle': (86, 60, 11, .05),
 'pulpo_muelles': (105, 58, 12, .10),
 'rasco': (72, 54, 9, 0), 'cortacabo_mara': (68, 54, 9, 0), 'cortacabo_bolo': (76, 56, 9, .05),
 'cangrejo_cocos':(60,52,8,.05),'cangrejera_arena':(58,50,7,0),'pez_globo_marea':(70,54,9,.05),
 'pulpo_poza':(64,53,9,.05),'barracuda_plateada':(78,58,10,.05),'tortuga_mordedora_bajo':(80,56,10,.10),
 'almeja_labios_azules':(88,58,10,.20),'gavioton_palmas':(72,52,8,0),
}
for _ilmar_id, (_hp, _accuracy, _damage, _reduction) in ILMAR_PROFILES.items():
 _level=33 if _ilmar_id in ('cangrejo_cocos','cangrejera_arena') else 34 if _ilmar_id in ('pez_globo_marea','pulpo_poza') else 35 if _ilmar_id in ('barracuda_plateada','tortuga_mordedora_bajo') else 36 if _ilmar_id in ('almeja_labios_azules','gavioton_palmas') else 29
 PROFILES[_ilmar_id] = {'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':_reduction,
                        'evasion':5,'level':_level,'category':'comparable','family':_ilmar_id}
 THREAT_OBSERVATIONS[_ilmar_id] = 'Observa el agua y los movimientos de tu rival antes de elegir una respuesta.'
 PEACEFUL_WITHDRAWALS[_ilmar_id] = 'Te apartas con calma. El habitante de la bahía conserva su espacio.'
 CREATURE_PROSE[_ilmar_id] = {'hit':['{n} te alcanza con un movimiento breve.','{n} responde y luego recupera su distancia.'],
                              'miss':['{n} se mueve y tu golpe pasa junto a él.','El agua cambia el rumbo del movimiento; no te alcanza.']}

# Archipiélago de las Mareas: same gentle scaling, with distinct tide options.
_DON_CASCO_PREPARATIONS = [
 {'id':'casco_refugio','name':'Se esconde en el casco','accuracy':65,'interruptible':True,'frontal':False,'tell':'Don Casco se esconde en el casco y prepara una respuesta con su concha bien protegida.'},
 {'id':'pinza_barca','name':'Pinza de barca','accuracy':68,'interruptible':True,'frontal':True,'tell':'Don Casco levanta una pinza del tamaño de una barca y anuncia un golpe frontal.'},
 {'id':'ola_arena','name':'Ola de arena','accuracy':66,'interruptible':False,'frontal':False,'tell':'Don Casco mueve el casco y levanta una ola de arena; puedes subir a la roca con pleamar.'},
 {'id':'llamar_cangrejeras','name':'Llama a las cangrejeras','accuracy':62,'interruptible':True,'frontal':False,'tell':'Don Casco hace una señal a las cangrejeras, que se acercan para ayudarle.'},
]
_CASCO_WEAR = [
 'La concha de Don Casco pierde algo de arena; el cangrejo hace una pausa para acomodarla.',
 'Don Casco mueve las pinzas más despacio y revisa que sus botones de concha sigan seguros.',
 'El guardián apoya una pinza en la arena y deja escapar un largo suspiro.',
 'Don Casco baja las pinzas, se refugia en el casco y reconoce que necesita una pausa.',
]
profile={'hp':430,'accuracy':68,'damage':24,'reduction':.25,'evasion':5,'level':36,'category':'abrumador','family':'cangrejo_ermitaño_colosal','prepared':True,'preparations':_DON_CASCO_PREPARATIONS,'prepared_action':_DON_CASCO_PREPARATIONS[0],'escala_jugador':True,'desgaste':_CASCO_WEAR}
PROFILES['cangrejo_ermitaño_colosal']=profile
PARTY_HP['cangrejo_ermitaño_colosal']=3.0
LEGEND_BOSSES=tuple(dict.fromkeys((*LEGEND_BOSSES,'cangrejo_ermitaño_colosal')))
THREAT_OBSERVATIONS['cangrejo_ermitaño_colosal']='Don Casco anuncia cada movimiento y deja espacio para responder. Cavar en bajamar puede interrumpir su refugio.'
PEACEFUL_WITHDRAWALS['cangrejo_ermitaño_colosal']='Retrocedes con calma. Don Casco vuelve a acomodar la barca y deja libre el camino.'
CREATURE_PROSE['cangrejo_ermitaño_colosal']={'hit':['{n} mueve una pinza con cuidado y te toca.','{n} sacude arena y luego vuelve a su casco.'],'miss':['Te apartas de la pinza de {n} con tiempo.','La arena cae lejos y no te alcanza.']}

for _cid,_spec in {'bruma':(72,58,10),'trueno':(80,60,11),'gota':(68,56,9)}.items():
 _hp,_acc,_dmg=_spec
 PROFILES[_cid]={'hp':_hp,'accuracy':_acc,'damage':_dmg,'reduction':0,'evasion':5,'level':34,'category':'comparable','family':'pescadores_bruma'}
 THREAT_OBSERVATIONS[_cid]='Los Pescadores de Bruma esperan una respuesta clara y pueden rendirse sin lastimarse.'
 PEACEFUL_WITHDRAWALS[_cid]='Te apartas con calma. Los hermanos recogen sus redes y dejan libre el paso.'
 CREATURE_PROSE[_cid]={'hit':['{n} te toca con una vara acolchada.','{n} marca el ritmo del reto sin apurarse.'],'miss':['Tu movimiento pasa junto a {n}.','{n} esquiva y espera tu siguiente decisión.']}

# Ciudad Ahogada de Ul (Zona 4, niveles 39-42): un paso sobre el Arrecife. La fauna con aviso prepara una ronda de cada tres.
_UL_PREPARATIONS = {
 'cangrejo_castanuela': {'id':'pellizco','name':'Pellizco doble','interruptible':False,'frontal':True,'tell':'El cangrejo junta las dos pinzas, muy concentrado: va a pellizcar de frente.'},
 'camaron_tronador': {'id':'tronido','name':'Tronido','interruptible':True,'frontal':False,'tell':'El camarón echa hacia atrás su pinza gorda, como resorte. Un golpe a tiempo se la baja.'},
 'estrella_canasta': {'id':'barrida','name':'Barrida de ramitas','interruptible':False,'frontal':True,'tell':'La estrella recoge todas sus ramitas de un lado: va a barrer de frente.'},
 'calamar_capa': {'id':'capa_abierta','name':'Capa abierta','interruptible':False,'frontal':True,'tell':'El calamar se envuelve en su capa. La va a abrir de golpe, de frente, para lucirse.'},
}
_UL_PROFILES = {
 'cangrejo_castanuela': (104, 58, 14, .15, 39), 'anguila_jardinera': (96, 58, 13, .03, 39), 'pez_linterna_timido': (98, 60, 14, .05, 39),
 'camaron_tronador': (106, 60, 15, .10, 40), 'estrella_canasta': (112, 57, 15, .12, 40), 'pulpo_imitador': (110, 61, 15, .08, 40),
 'calamar_capa': (116, 62, 16, .06, 41), 'medusa_farola': (108, 58, 15, .05, 41), 'pez_roncador': (140, 60, 16, .12, 41),
}
_UL_PROSE = {
 'cangrejo_castanuela': (['{n} te pellizca la manga a destiempo.','{n} te da un pinzazo hueco, de pura casualidad.'],['{n} pellizca el agua y se felicita.','{n} pierde el compás y también el golpe.'],
  'El cangrejo suena todo el tiempo: escucharlo es fácil y dura más. Avisa juntando las dos pinzas.','Lo dejas con su música. El cangrejo sigue ensayando, de pared en pared.'),
 'anguila_jardinera': (['{n} te da un coletazo desde su hoyo.','Varias cabecitas de {n} te topan el tobillo a la vez.'],['{n} se mete a su hoyo antes de alcanzarte.','{n} se estira y se queda corta.'],
  'Las anguilas pelean desde su hoyo. Con una luz destapada se esconden todas y ya no salen.','Te quedas quieto. Las cabecitas vuelven a salir, una por una, a mirar.'),
 'pez_linterna_timido': (['{n} te da un tope redondo, casi una disculpa.','{n} te empuja con la frente, que es donde lleva la luz.'],['{n} apaga su luz y se pierde solo.','{n} pasa a tu lado sin atreverse.'],
  'El pez linterna se delata con su chispa. Con una luz destapada se acerca, creyendo que tu frasco es pariente.','Le das la espalda con educación. El pez prende su luz, saluda y se va.'),
 'camaron_tronador': (['{n} te da un pinzazo que truena.','{n} te alcanza con la pinza gorda.'],['{n} truena al aire.','{n} dispara su pinza contra una tinaja.'],
  'El camarón carga su pinza antes de tronar: su trueno no lastima, pero te hace perder de dónde venía. Un golpe a tiempo lo interrumpe.','Te alejas de su tinaja. El camarón truena una vez, de puro orgullo, y se mete.'),
 'estrella_canasta': (['{n} te barre los pies con muchas ramitas.','{n} te envuelve un brazo y te suelta.'],['{n} barre el piso junto a ti.','{n} se enreda sola y falla.'],
  'La estrella barre de frente y avisa recogiendo sus ramitas. Con una luz destapada se hace bolita y se acabó.','La dejas barrer. La estrella sigue con su piso, muy aplicada.'),
 'pulpo_imitador': (['{n} te da un manotazo de ventosas.','{n} te jala la manga y suena a ti quejándote.'],['{n} le pega a su propio eco.','{n} imita tu esquive y se va para el otro lado.'],
  'El pulpo suena a otra cosa, casi bien. Lo que oyes es mentira; el lugar de donde viene, no.','Te vas sin hacerle segunda. El pulpo imita tus pasos, y es él quien se aleja.'),
 'calamar_capa': (['{n} abre la capa de golpe y te empuja.','{n} te da un capotazo elegante.'],['{n} se envuelve tanto que se pierde.','{n} hace su entrada donde no estabas.'],
  'El calamar se envuelve antes de abrir la capa de frente. Con una luz destapada se tapa la cara y falla.','Le aplaudes bajito. El calamar hace una reverencia y se va de espaldas.'),
 'medusa_farola': (['{n} te abraza el farol y de paso a ti.','{n} te roza con sus hilos tibios.'],['{n} abraza el agua.','{n} se distrae con otra luz.'],
  'La medusa farola no pelea: quiere saludar a tu farol. Es grande y lenta, y se cansa pronto.','Tapas el frasco con la mano. La medusa se desanima y regresa con las demás.'),
 'pez_roncador': (['{n} te da un panzazo adormilado.','{n} te empuja con todo su sueño.'],['{n} bosteza a medio golpe.','{n} embiste a su propio nicho.'],
  'El pez roncador es gordo, lento y está de malas porque lo despertaron. No hace falta escucharlo: se oye solo.','Pasas de puntitas. El pez sigue roncando con toda la panza.'),
}
for _cid, (_hp, _accuracy, _damage, _reduction, _level) in _UL_PROFILES.items():
 PROFILES[_cid] = {'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':_reduction,'evasion':6,'level':_level,'category':'comparable','family':_cid}
 if _cid in _UL_PREPARATIONS:PROFILES[_cid].update(preparations=[dict(_UL_PREPARATIONS[_cid],accuracy=_accuracy)],prep_every=3)
 _hit,_miss,THREAT_OBSERVATIONS[_cid],PEACEFUL_WITHDRAWALS[_cid] = _UL_PROSE[_cid]
 CREATURE_PROSE[_cid] = {'hit':_hit,'miss':_miss}
PROFILES['cangrejo_castanuela']['oido_facil']=True   # la criatura para aprender: queda ubicada una ronda más
for _cid,(_hp,_accuracy,_damage) in {'mazo':(124,62,15),'tintin':(112,60,14),'bostezo':(104,62,14)}.items():
 PROFILES[_cid]={'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':0,'evasion':6,'level':40,'category':'comparable','family':'golpeadores_ul'}
 THREAT_OBSERVATIONS[_cid]='Los Golpeadores no son malos: aceptan un reto limpio y saben rendirse. Suenan solos; con ellos no hace falta escuchar.'
 PEACEFUL_WITHDRAWALS[_cid]='Te apartas con calma. El golpeador se rasca la cabeza y vuelve a mirar la pared.'
 CREATURE_PROSE[_cid]={'hit':['{n} te da un empujón de hombro.','{n} te alcanza con el antebrazo.'],'miss':['{n} le pega a la pared, por costumbre.','{n} tropieza con su propio costal.']}

# Guardián de la Escalera Honda («el Sereno»): jefe de leyenda de Ul. Solo la Vuelta de caracol quita vida; lo demás quita oído, luz o una acción.
_GUARDIAN_PREPARATIONS = [
 {'id':'chorro_reversa','name':'Chorro de reversa','accuracy':70,'interruptible':False,'frontal':False,'tell':'Junta todos los brazos en un manojo y apunta para el otro lado.'},
 {'id':'vuelta_caracol','name':'Vuelta de caracol','accuracy':78,'interruptible':False,'frontal':True,'tell':'Su concha rechina contra el escalón. Va a dar la vuelta entera.'},
 {'id':'arrullo','name':'Arrullo','accuracy':72,'interruptible':True,'frontal':False,'tell':'El tarareo baja de tono y se pone tibio. Se te antoja sentarte.'},
 {'id':'apagon','name':'Apagón','accuracy':72,'interruptible':True,'frontal':False,'tell':'El Guardián infla el manto. Todas las medusas de su fila se encogen a la vez.'},
]
_GUARDIAN_WEAR = [
 'El Guardián ya no te empuja con la concha: te empuja con un solo brazo, como a un niño que no se quiere acostar.',
 'Sus medusas se le desordenan. Dos se te quedan mirando.',
 'El tarareo se le corta a ratos, como a quien se le olvida la letra.',
 'El Guardián se queda quieto. Con un ojo te mira a ti; con el otro, tu farol.',
]
PROFILES['guardian_escalera_honda']={'hp':420,'accuracy':67,'damage':23,'reduction':.22,'evasion':6,'level':42,'category':'abrumador','family':'guardian_escalera_honda',
                                     'prepared':True,'preparations':_GUARDIAN_PREPARATIONS,'prepared_action':_GUARDIAN_PREPARATIONS[0],'escala_jugador':True,'desgaste':_GUARDIAN_WEAR}
PARTY_HP['guardian_escalera_honda']=2.9
LEGEND_BOSSES=tuple(dict.fromkeys((*LEGEND_BOSSES,'guardian_escalera_honda')))
THREAT_OBSERVATIONS['guardian_escalera_honda']='El Guardián avisa cada movimiento, pero en lo oscuro solo ves sus avisos si lo tienes ubicado o hay luz. Un golpe a tiempo corta su arrullo y su apagón; la campana le estorba la vuelta de caracol.'
PEACEFUL_WITHDRAWALS['guardian_escalera_honda']='Te retiras de puntitas, sin darle la espalda. El Guardián vuelve a acomodarse en su escalón y sigue tarareando.'
CREATURE_PROSE['guardian_escalera_honda']={'hit':['{n} da la vuelta entera y su concha te empuja escalón arriba.','{n} te aparta con tres brazos a la vez, firme y sin enojo.'],'miss':['{n} da su vuelta y solo mueve agua.','{n} choca de espaldas con una columna y murmura una disculpa.']}

# El Ojo de la Marea (Zona 5, niveles 42-45): un paso sobre Ul. `efecto` da a cada criatura su maña de Tormenta (ver resolve_round).
_OJO_PREPARATIONS = {
 'pez_tambor': {'id':'redoble','name':'Redoble','interruptible':True,'frontal':False,'tell':'El pez tambor se infla y empieza a redoblar con la panza. Con tanto ruido no se oye nada más.'},
 'pez_vela_relampago': {'id':'embestida_de_meta','name':'Embestida de meta','interruptible':False,'frontal':True,'tell':'El pez vela se aleja, da la vuelta y apunta derechito a tu proa. Va a embestir de frente, montado en la ola.'},
 'narval_veleta': {'id':'estocada_veleta','name':'Estocada veleta','interruptible':False,'frontal':True,'tell':'El colmillo del narval, por una vez, deja de apuntar al centro y te apunta a ti. Viene de frente.'},
 'petrel_bailarin': {'id':'baile','name':'Baile alrededor','interruptible':False,'frontal':False,'tell':'El petrel empieza a caminar en círculo alrededor de tu barca, muy serio.'},
 'anguila_chispa': {'id':'chispa','name':'Chispitas','interruptible':False,'frontal':False,'tell':'El lomo de la anguila se llena de chispitas azules. Va a hacer cosquillas a la barca.'},
 'delfin_bromista': {'id':'empujon','name':'Empujón de nariz','interruptible':False,'frontal':False,'tell':'El delfín se hunde, se acomoda y apunta la nariz a tu casco. Se está aguantando la risa.'},
}
_OJO_PROFILES = {
 'pez_volador_rizo': (112, 61, 16, 0.06, 42, 'volador', None),
 'petrel_bailarin': (104, 60, 15, 0.04, 42, 'petrel', 3),
 'medusa_vela': (108, 58, 15, 0.05, 43, 'medusa', None),
 'pez_tambor': (124, 61, 16, 0.12, 43, 'tambor', 3),
 'anguila_chispa': (110, 62, 16, 0.05, 43, 'anguila', 3),
 'delfin_bromista': (120, 62, 16, 0.08, 44, 'delfin', 2),
 'tortuga_boya': (160, 58, 16, 0.2, 44, 'tortuga', None),
 'pez_vela_relampago': (126, 64, 17, 0.06, 44, 'pez_vela', 3),
 'narval_veleta': (140, 63, 17, 0.12, 45, 'narval', 3),
}
_OJO_PROSE = {
 'pez_volador_rizo': (['{n} cae en tu barca de panza y te empuja al rebotar.', '{n} te da un aletazo al pasar volando.'],['{n} calcula mal y cae al agua del otro lado.', '{n} pasa zumbando sobre tu cabeza.'],
  'Llega con la ola: su golpe fuerte cae en la ronda de la ola. Si pones la proa o montas la ola, se pasa de largo.','Lo dejas con sus saltos. El pez volador da otro, más alto, para que veas lo que te perdiste.'),
 'petrel_bailarin': (['{n} te picotea el remo y te desacomoda.', '{n} te pasa rozando la oreja con un ala.'],['{n} da una vuelta de más y se marea solito.', '{n} hace una reverencia en vez de picar.'],
  'No quita vida de más: baila alrededor de la barca y te aleja de tu rival. Si estabas cerca, te lo deshace.','Le das la espalda con calma. El petrel termina su baile solo, para nadie.'),
 'medusa_vela': (['{n} te hace cosquillas en la mano con sus hilitos.', 'Una docena de {n} te empuja la barca a la vez.'],['{n} se va de lado con el viento.', '{n} se enreda con su vecina y se le olvida a qué venía.'],
  'No pelean de verdad: se te amontonan en la proa. En la ronda de la ola, el agua se las lleva y pierden su turno.','Apartas la barca con un remo. Las velitas pasan de largo, en fila, sin voltear.'),
 'pez_tambor': (['{n} te da un panzazo que retumba en las tablas.', '{n} choca contra tu barca y suena como tambor.'],['{n} retumba al lado de tu barca, sin tocarla.', '{n} se infla tanto que flota de lado.'],
  'Cuando redobla, no se oye venir la ola. Si lo golpeas en la ronda del redoble, se calla.','Lo dejas tocar. El pez tambor redobla un rato más, para nadie, y se va contento.'),
 'anguila_chispa': (['{n} te toca la mano y se te para todo el pelo.', '{n} te da un coletazo con cosquillas.'],['{n} chisporrotea en el agua, lejos de ti.', '{n} se enreda en su propia cola.'],
  'Su toque no quita vida de más: le quita firmeza a tu barca. Ponle la proa a la ola para recuperarla.','Te apartas despacio. La anguila apaga sus chispitas, una por una, y se va.'),
 'delfin_bromista': (['{n} te salpica de lleno y se ríe.', '{n} te da un empujoncito de nariz en el codo.'],['{n} salta por encima de tu barca, nomás por presumir.', '{n} se distrae persiguiendo su propia burbuja.'],
  'No quiere pelear: empuja tu barca y le quita firmeza. Si montas bien dos olas, da el juego por ganado y se va riendo.','Le dices adiós con la mano. El delfín te contesta con la aleta y se va a molestar a otra barca.'),
 'tortuga_boya': (['{n} te empuja con la aleta, sin prisa.', '{n} da medio giro y te mueve la barca entera.'],['{n} bosteza a medio golpe.', '{n} se acomoda y se le olvida que estaba peleando.'],
  'Mientras peleas junto a ella, tu barca va amarrada a su argolla y no pierde firmeza. Es lenta y paciente.','Te alejas remando quedito. Doña Ancla cierra el ojo que tenía abierto.'),
 'pez_vela_relampago': (['{n} pasa rozando tu barca y te despeina.', '{n} te da un aletazo al rebasarte.'],['{n} pasa tan rápido que no le da tiempo de tocarte.', '{n} corre la ola equivocada.'],
  'Avisa su embestida de frente. Si alguien pone la proa, pasa de largo; si alguien monta la ola, queda junto a él.','No lo retas. El pez vela da otra vuelta por puro gusto y sigue su carrera.'),
 'narval_veleta': (['{n} te da un empujoncito con el costado.', '{n} gira y te mueve la barca con la cola.'],['{n} gira para disculparse y se le pasa el golpe.', '{n} apunta al centro en vez de a ti.'],
  'Cuando el colmillo, por una vez, apunta hacia ti, viene su estocada de frente. Montar la ola la esquiva.','Te apartas con respeto. El narval suspira, aliviado, y sigue señalando el centro.'),
}
for _cid, (_hp, _accuracy, _damage, _reduction, _level, _efecto, _every) in _OJO_PROFILES.items():
 PROFILES[_cid] = {'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':_reduction,'evasion':6,'level':_level,'category':'comparable','family':_cid,'efecto':_efecto}
 if _cid in _OJO_PREPARATIONS:PROFILES[_cid].update(preparations=[dict(_OJO_PREPARATIONS[_cid],accuracy=_accuracy)],prep_every=_every)
 _hit,_miss,THREAT_OBSERVATIONS[_cid],PEACEFUL_WITHDRAWALS[_cid] = _OJO_PROSE[_cid]
 CREATURE_PROSE[_cid] = {'hit':_hit,'miss':_miss}
_MADRUGADORES = {
 'fanfarria': ((128, 62, 16),['{n} te da un empujón con el hombro.', '{n} te desacomoda con un codazo de corneta.'],['{n} se tropieza con el rollo de boletos.', '{n} se queda sin aire a medio empujón.'],'Fanfarria acepta un reto limpio y sabe rendirse. Pelea en la balsa, en calma, sin olas.','Te apartas con calma. Fanfarria limpia la corneta con la manga y suspira.'),
 'tambora': ((134, 60, 16),['{n} te da un empujón de hombro, firme como piedra.', '{n} te alcanza con el antebrazo blindado.'],['{n} le pega al tambor por costumbre.', '{n} se queda escuchando a medio golpe.'],'Tambora es fuerte y lenta. Acepta un reto limpio y sabe rendirse. Pelea en la balsa, en calma, sin olas.','Te apartas con calma. Tambora pone la mano en el tambor, como quien calma a un perro.'),
 'chiflo': ((118, 63, 15),['{n} te da un toque rápido con la mano abierta.', '{n} te empuja con la punta del pie.'],['{n} se tapa los oídos y se le pasa el golpe.', '{n} silba en vez de pegar.'],'Chiflo es rápido y tímido. Acepta un reto limpio y sabe rendirse. Pelea en el campo de velas, en calma, sin olas.','Te apartas con calma. Chiflo te dice adiós con el silbato, sin soplarlo.'),
}
for _cid,((_hp,_accuracy,_damage),_hit,_miss,_threat,_withdrawal) in _MADRUGADORES.items():
 PROFILES[_cid]={'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':0,'evasion':6,'level':43,'category':'comparable','family':'madrugadores'}
 THREAT_OBSERVATIONS[_cid]=_threat;PEACEFUL_WITHDRAWALS[_cid]=_withdrawal;CREATURE_PROSE[_cid]={'hit':_hit,'miss':_miss}

# Leviatán de Ilmar: jefe de leyenda mayor. Dos sueños (1-2 y 3-5), seis desgastes; solo Cinco minutitos y Bostezo de mar dan golpe; lo demás mueve la barca.
_LEVIATAN_PREPARATIONS = [
 {'id':'cinco_minutitos','name':'Cinco minutitos más','accuracy':76,'interruptible':False,'frontal':True,'ola':True,'tell':'El lomo entero se hunde un palmo, como quien se tapa con la cobija. El agua, que es la cobija, viene para acá.'},
 {'id':'vuelta_en_cama','name':'Vuelta en la cama','accuracy':72,'interruptible':False,'frontal':False,'ola':False,'tell':'Una aleta como vela sale del agua, escurre y empieza a caer hacia el otro lado.'},
 {'id':'bostezo_de_mar','name':'Bostezo de mar','accuracy':74,'interruptible':False,'frontal':False,'ola':True,'tell':'Abre la boca despacio, despacio. Cabría el Nudo de Ama con todo y plaza.'},
 {'id':'resoplido','name':'Resoplido','accuracy':72,'interruptible':True,'frontal':False,'ola':False,'tell':'Arriba de su cabeza empieza a silbar un chorrito de vapor, como olla que va a hervir.'},
 {'id':'estiron','name':'Estirón','accuracy':72,'interruptible':False,'frontal':True,'ola':True,'tell':'Las dos aletas se abren hasta donde dan y la cola, allá lejos, se levanta. Se está estirando.'},
]
_LEVIATAN_WEAR = ['El lomo ya no se hunde tanto. La cobija le queda corta.', 'Resopla, y te parece que con menos ganas de seguir dormido.', 'Un ojo se abre a medias, te busca, no te encuentra y se cierra.', 'Las cintas de sus barbas se mecen: está moviendo la boca, como quien sueña que desayuna.', 'El ojo se abre otra vez. Ahora sí te ve. Parpadea despacio, que en su tamaño es un atardecer.', 'El Leviatán deja de taparse. Está quieto, con los dos ojos entrecerrados, decidiendo si el día vale la pena.']
PROFILES['leviatan_ilmar']={'hp':460,'accuracy':68,'damage':24,'reduction':.22,'evasion':5,'level':45,'category':'abrumador','family':'leviatan_ilmar',
                             'prepared':True,'preparations':_LEVIATAN_PREPARATIONS[:2],'preparations_fase2':_LEVIATAN_PREPARATIONS[2:],'fase2_umbral':.5,
                             'aviso_fase2':'El lomo sube un poco más. Un párpado del tamaño de una vela se levanta apenas, deja ver una raya dorada y se vuelve a cerrar. Ya no está dormido. Tampoco despierto. Está en lo de «ya voy».',
                             'prepared_action':_LEVIATAN_PREPARATIONS[0],'escala_jugador':True,'desgaste':_LEVIATAN_WEAR}
PARTY_HP['leviatan_ilmar']=2.9
LEGEND_BOSSES=tuple(dict.fromkeys((*LEGEND_BOSSES,'leviatan_ilmar')))
THREAT_OBSERVATIONS['leviatan_ilmar']='No está enojado: tiene sueño. Avisa cada movimiento. Sus olas se aguantan poniendo la proa o montándolas; un golpe a tiempo corta su resoplido. Despiértalo despacio.'
PEACEFUL_WITHDRAWALS['leviatan_ilmar']='Remas de regreso al umbral, despacito. El Leviatán se vuelve a acomodar, a medio despertar.'
CREATURE_PROSE['leviatan_ilmar']={'hit':['{n} se da la vuelta en sueños y la ola te alcanza.', '{n} jala la cobija de agua y te sacude la barca.'],'miss':['{n} ronca, y la ola pasa por debajo de tu barca.', '{n} se acomoda de lado y el agua se va para otro rumbo.']}


# Fronda Honda fauna: un paso sobre Ilmar (36) y bajo Cumbres; Marcos nivel 38 gana ~2 de 3 (crítica 12/12).
# Arrecife de los Pilares (Zona 3, niveles 36-39): un paso sobre el Archipiélago y a la par de Fronda Honda.
# 'efecto' da a cada criatura su maña de inmersión; ninguna quita vida de más (ver resolve_round).
_ARRECIFE_PROFILES = {
 'pez_trompeta_pilares': (92, 58, 12, .05, 36, None),
 'erizo_rodador': (96, 55, 12, .15, 36, 'rueda'),          # en la ronda de empuje rueda él también y pierde su turno
 'cangrejo_decorador': (98, 58, 13, .12, 37, None),
 'caballito_cabezon': (100, 60, 13, .08, 37, 'anclado'),   # la corriente no le mueve la puntería
 'sepia_tintera': (94, 60, 13, .03, 37, 'tinta'),          # cada tercera ronda: tinta, -1 de ritmo, sin daño
 'manta_corriente': (112, 52, 14, .05, 38, 'vuelo'),       # su golpe seguro llega con el empuje; agarrarse o dejarse llevar lo evitan
 'pez_ballesta_grunon': (104, 62, 14, .10, 38, None),
 'babosa_farolera': (90, 58, 13, .05, 38, 'destello'),     # cada tercera ronda: destello, tu próximo golpe pierde precisión
 'mero_abuelo': (130, 60, 15, .12, 39, 'bostezo'),         # cada tercera ronda: bostezo, te quita «acercado»
}
_ARRECIFE_PROSE = {
 'pez_trompeta_pilares': (['{n} embiste derechito y te da con la trompa.','{n} se estira de golpe y te alcanza.'],['{n} pasa de largo, tieso como una vara.','{n} embiste a una sombra que no eras tú.'],
  'El pez trompeta se estira antes de embestir; mira cuál sombra parpadea.','Te apartas despacio. El pez trompeta se pega a su pilar y jura que nunca se movió.'),
 'erizo_rodador': (['{n} rueda contra ti y te empuja con sus púas romas.','{n} choca contigo y se queda pensando.'],['{n} pasa rodando a tu lado sin frenar.','{n} toma mal la curva y acaba en el pasto.'],
  'El erizo no sabe frenar: cuando la corriente empuja, se lo lleva a él también.','Te haces a un lado. El erizo sigue rodando hasta perderse.'),
 'cangrejo_decorador': (['{n} te pellizca la manga con una pinza.','{n} te da un tirón buscando tu sombrero.'],['{n} cierra la pinza en el aire.','{n} se distrae acomodándose una concha.'],
  'El cangrejo mira más tu sombrero que a ti; sus pinzas avisan antes de cerrarse.','Te alejas con el sombrero bien puesto. El cangrejo vuelve a sus adornos.'),
 'caballito_cabezon': (['{n} te da un cabezazo de carnero.','{n} se impulsa con la cola y te topa con la frente.'],['{n} cabecea el agua.','{n} se queda corto: la cola no da para más.'],
  'El caballito va amarrado a su pilar: la corriente no lo mueve, pero tampoco te alcanza lejos de ahí.','Te apartas del pilar. El caballito resopla y se queda agarrado.'),
 'sepia_tintera': (['{n} te da un coletazo de tentáculos.','{n} cambia de color y te empuja.'],['{n} se pone de lunares y se le olvida atacar.','{n} retrocede a rayas.'],
  'La sepia avisa con sus colores: a rayas está nerviosa. Su tinta despista, no lastima.','Te quedas quieto. La sepia se llena de lunares y se va.'),
 'manta_corriente': (['{n} te roza con un ala al pasar.','{n} te da un aletazo ancho y suave.'],['{n} pasa por encima sin tocarte.','{n} planea lejos de ti.'],
  'La manta llega con el empuje de la corriente; agarrarte al pilar o dejarte llevar la deja pasar de largo.','Te arrimas a un pilar. La manta da una vuelta completa y se aleja.'),
 'pez_ballesta_grunon': (['{n} te da un tope y gruñe.','{n} te empuja lejos de su hoyo.'],['{n} gruñe mucho y no te alcanza.','{n} vuelve a su nido a medio ataque, por si acaso.'],
  'El pez ballesta solo pelea cerca de su hoyo; gruñe antes de cada tope.','Te alejas del nido. El pez ballesta te deja ir y sigue barriendo.'),
 'babosa_farolera': (['{n} te roza con su lomo tibio.','{n} te da un empujoncito luminoso.'],['{n} se apaga del susto y te pierde.','{n} alumbra para otro lado.'],
  'La farolera sube el brillo antes de su destello; deslumbra un momento, nada más.','Te quedas quieto. La farolera se prende entera y se queda de lámpara.'),
 'mero_abuelo': (['{n} te da un empujón con la cabezota.','{n} te aparta de un coletazo lento.'],['{n} bosteza a media embestida.','{n} se acomoda y te pierde de vista.'],
  'El mero abuelo es lento y avisa con todo el cuerpo; su bostezo jala el agua y te aleja.','No lo molestas. El mero bosteza y se vuelve a dormir bajo su arco.'),
}
for _cid, (_hp, _accuracy, _damage, _reduction, _level, _efecto) in _ARRECIFE_PROFILES.items():
 PROFILES[_cid] = {'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':_reduction,'evasion':6,'level':_level,
                   'category':'comparable','family':_cid,**({'efecto':_efecto} if _efecto else {})}
 _hit,_miss,THREAT_OBSERVATIONS[_cid],PEACEFUL_WITHDRAWALS[_cid] = _ARRECIFE_PROSE[_cid]
 CREATURE_PROSE[_cid] = {'hit':_hit,'miss':_miss}
for _cid,(_hp,_accuracy,_damage) in {'garfio':(110,62,14),'cubeta':(120,60,14),'sorbo':(96,60,13)}.items():
 PROFILES[_cid]={'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':0,'evasion':6,'level':37,'category':'comparable','family':'buzos_bolsa_llena'}
 THREAT_OBSERVATIONS[_cid]='Los Buzos de la Bolsa Llena no son malos: aceptan un reto limpio y saben rendirse.'
 PEACEFUL_WITHDRAWALS[_cid]='Te apartas con calma. El buzo vuelve a sus costales, un poco pensativo.'
 CREATURE_PROSE[_cid]={'hit':['{n} te da un empujón de costal mojado.','{n} te alcanza con el hombro.'],'miss':['{n} resbala en la balsa y falla.','Tu paso a un lado deja a {n} abrazando el aire.']}

# Señora de las Anémonas: jefa de leyenda del Arrecife. Solo la Cortina quita vida; lo demás quita aire, ritmo o vista.
_SENORA_PREPARATIONS = [
 {'id':'cortina_tentaculos','name':'Cortina de tentáculos','accuracy':78,'interruptible':False,'frontal':True,'tell':'La Señora recoge todos sus tentáculos, como quien toma aire para soplar un pastel. Agarrarte al pilar te cubre.'},
 {'id':'cosquillas','name':'Ataque de cosquillas','accuracy':75,'interruptible':True,'frontal':False,'tell':'Un tentáculo larguísimo se acerca despacito a la planta de tu pie. Un golpe a tiempo lo espanta.'},
 {'id':'abanico_corriente','name':'Abanico de corriente','accuracy':70,'interruptible':False,'frontal':False,'tell':'Todos sus pétalos se inclinan hacia el mismo lado. Viene un empujón de agua: agárrate o déjate llevar.'},
 {'id':'llamar_payasos','name':'Llama a los payasos','accuracy':70,'interruptible':True,'frontal':False,'tell':'Los dos peces de su centro silban, y de todos los cuartos salen más. Un golpe a tiempo los regresa a su casa.'},
]
_SENORA_WEAR = [
 'La Señora guarda sus tentáculos más largos; ya no alcanza los pilares de arriba.',
 'Algunos pétalos se le cierran solos, como ojos con sueño.',
 'Los payasos se asoman a verte con más curiosidad que enojo.',
 'La Señora se mece despacio. Ya no te empuja: te está mirando.',
]
PROFILES['senora_anemonas']={'hp':380,'accuracy':66,'damage':22,'reduction':.20,'evasion':6,'level':39,'category':'abrumador','family':'senora_anemonas',
                             'prepared':True,'preparations':_SENORA_PREPARATIONS,'prepared_action':_SENORA_PREPARATIONS[0],'escala_jugador':True,'desgaste':_SENORA_WEAR}
PARTY_HP['senora_anemonas']=2.9
LEGEND_BOSSES=tuple(dict.fromkeys((*LEGEND_BOSSES,'senora_anemonas')))
THREAT_OBSERVATIONS['senora_anemonas']='La Señora avisa cada movimiento. Agarrarte al pilar te cubre de su cortina y de su abanico; un golpe a tiempo espanta las cosquillas y a los payasos. Subir a respirar no la esquiva: te espera.'
PEACEFUL_WITHDRAWALS['senora_anemonas']='Te retiras nadando hacia atrás, sin darle la espalda. La Señora vuelve a peinar su jardín y deja libre la avenida.'
CREATURE_PROSE['senora_anemonas']={'hit':['{n} te envuelve en tentáculos que pegan como miel y te saca del claro.','Un tentáculo de {n} te da un empujón blando pero firme.'],'miss':['Los tentáculos de {n} se cierran sobre puras burbujas.','{n} barre el agua y tú ya no estabas ahí.']}

_FRONDA_PROFILES = {
 'fronda_saltahoja': (96, 60, 13, .05, 37),
 'fronda_tejedor_musgo': (94, 61, 13, .08, 37),
 'fronda_polilla_farol': (94, 62, 14, .03, 38),
 'fronda_sapo_campana': (98, 62, 14, .10, 38),
 'fronda_ardilla_copaazul': (104, 63, 15, .05, 39),
 'fronda_escarabajo_raiz': (104, 63, 15, .12, 39),
 'fronda_rulo': (124, 64, 16, .03, 38),
 'fronda_penca': (132, 65, 17, .05, 39),
}
for _cid, (_hp, _accuracy, _damage, _reduction, _level) in _FRONDA_PROFILES.items():
 PROFILES[_cid] = {'hp':_hp,'accuracy':_accuracy,'damage':_damage,'reduction':_reduction,
                   'evasion':8,'level':_level,'category':'comparable','family':_cid}
 THREAT_OBSERVATIONS[_cid] = 'Observa por dónde se mueve y conserva un camino abierto hacia su refugio.'
 PEACEFUL_WITHDRAWALS[_cid] = 'Te apartas con calma. La criatura conserva su refugio y el sendero queda libre.'
 CREATURE_PROSE[_cid] = {'hit':['{n} responde con un movimiento breve y luego se aparta.','{n} marca su espacio sin cerrar la salida.'],
                         'miss':['Tu movimiento pasa junto a {n}.','{n} se retira hacia un claro y deja el paso libre.']}
CREATURE_PROSE.update({
 'fronda_saltahoja': {'hit':['El Saltahoja roza tu manga al brincar entre hojas.','El Saltahoja mueve una hoja y se aparta.'],'miss':['El Saltahoja salta a una rama cercana.','Tu movimiento pasa bajo las hojas que lo cubren.']},
 'fronda_tejedor_musgo': {'hit':['El tejedor de musgo te toca con una hoja doblada.','El tejedor aparta una ramita y vuelve a su refugio.'],'miss':['El tejedor se aplana bajo una hoja mullida.','Tu movimiento mueve el musgo, no a su pequeño guardián.']},
 'fronda_polilla_farol': {'hit':['La polilla farol roza tu manga con un ala suave.','Una vuelta luminosa de la polilla te toca antes de alejarse.'],'miss':['La polilla farol sube sobre una flor.','La luz de la polilla cruza el aire lejos de ti.']},
 'fronda_sapo_campana': {'hit':['El sapo de campana te toca al saltar junto a la poza.','Un salto corto del sapo termina con un croac.'],'miss':['El sapo cae en una piedra plana y croa.','Tu movimiento salpica agua, pero el sapo ya saltó.']},
 'fronda_ardilla_copaazul': {'hit':['La ardilla copaazul te roza al pasar con una semilla.','La cola azul de la ardilla te hace cosquillas al brincar.'],'miss':['La ardilla copaazul se esconde detrás de una rama.','Una semilla cae donde estaba la ardilla un instante antes.']},
 'fronda_escarabajo_raiz': {'hit':['El escarabajo de raíz te toca con su caparazón.','Una hoja que lleva el escarabajo te roza al pasar.'],'miss':['El escarabajo se mete bajo la raíz.','Tu paso llega cuando el escarabajo ya rodeó el tronco.']},
 'fronda_rulo': {'hit':['Rulo marca un toque con su bastón acolchado y ríe.','Rulo te alcanza con un golpe de práctica muy suave.'],'miss':['Rulo oye el paso y gira justo a tiempo.','Rulo esquiva al ritmo de las cestas.']},
 'fronda_penca': {'hit':['Penca toca tu hombro con el bastón y mantiene el equilibrio.','Penca hace un giro firme y te alcanza suavemente.'],'miss':['Penca cambia el peso y esquiva sobre la rama.','Tu movimiento pasa mientras Penca mantiene su postura.']},
})
THREAT_OBSERVATIONS.update({
 'fronda_saltahoja':'El Saltahoja se orienta hacia las hojas anchas de su refugio.',
 'fronda_tejedor_musgo':'El tejedor de musgo cubre su nido con una hoja suave.',
 'fronda_polilla_farol':'La polilla farol mueve las alas junto a una flor abierta.',
 'fronda_sapo_campana':'El sapo de campana busca una piedra plana junto a la poza.',
 'fronda_ardilla_copaazul':'La ardilla copaazul guarda una semilla en una rama baja.',
 'fronda_escarabajo_raiz':'El escarabajo de raíz se acerca a una grieta entre cortezas.',
 'fronda_rulo':'Rulo oye el paso y levanta su bastón acolchado para el reto.',
 'fronda_penca':'Penca prueba su equilibrio sobre una rama ancha antes del reto.',
})
PEACEFUL_WITHDRAWALS.update({
 'fronda_saltahoja':'El Saltahoja se esconde entre hojas blandas y deja libre el sendero.',
 'fronda_tejedor_musgo':'El tejedor vuelve bajo su hoja y conserva intacto el nido.',
 'fronda_polilla_farol':'La polilla regresa a una flor iluminada y deja el claro despejado.',
 'fronda_sapo_campana':'El sapo da un salto hasta la poza y deja la orilla libre.',
 'fronda_ardilla_copaazul':'La ardilla lleva su semilla a una rama y deja el paso abierto.',
 'fronda_escarabajo_raiz':'El escarabajo vuelve bajo la corteza y deja libre la raíz.',
 'fronda_rulo':'Rulo guarda el bastón acolchado y abre paso para otra vuelta.',
 'fronda_penca':'Penca baja de la rama con cuidado y despeja el sendero.',
})
_DON_BROTE_PREPARATIONS = [
 {'id':'brote_bellota','name':'Brote de bellotas','accuracy':70,'interruptible':True,'frontal':False,'tell':'Don Brote coloca bellotas sobre la senda y anuncia que va a mover una de ellas; puedes detener el gesto o cambiar de camino.'},
 {'id':'hoja_protectora','name':'Hoja protectora','accuracy':72,'interruptible':True,'frontal':True,'tell':'Don Brote levanta una hoja ancha a modo de escudo y se prepara para empujarla hacia delante.'},
 {'id':'paso_de_raiz','name':'Paso de raíz','accuracy':68,'interruptible':False,'frontal':False,'tell':'Don Brote rodea una raíz con su caparazón y desplaza el musgo; puedes esquivar o retirarte por una salida abierta.'},
]
_DON_BROTE_PROFILE = {'hp':320,'accuracy':70,'damage':20,'reduction':.22,'evasion':5,'level':40,
                      'category':'abrumador','family':'don_brote','prepared':True,
                      'preparations':_DON_BROTE_PREPARATIONS,'prepared_action':_DON_BROTE_PREPARATIONS[0],
                      'escala_jugador':True,'desgaste':[
  'Don Brote deja una bellota a un lado y se toma un momento para ordenar la otra.',
  'El caparazón verde pierde algunas hojas sueltas; las polillas siguen revoloteando cerca.',
  'Don Brote apoya una pata en la raíz y hace una pausa antes de responder.',
  'El guardián baja el caparazón y decide que el camino compartido ya está claro.'
 ]}
PROFILES['don_brote'] = _DON_BROTE_PROFILE
PARTY_HP['don_brote'] = 2.8
LEGEND_BOSSES = tuple(dict.fromkeys((*LEGEND_BOSSES, 'don_brote')))
THREAT_OBSERVATIONS['don_brote'] = 'Don Brote avisa cada movimiento y siempre deja libre el camino para retirarse.'
PEACEFUL_WITHDRAWALS['don_brote'] = 'Te retiras con calma. Don Brote vuelve a ordenar las bellotas y deja libre el claro.'
CREATURE_PROSE['don_brote'] = {'hit':['Don Brote mueve una hoja protectora y luego hace una pausa.','El guardián aparta una bellota antes de responder.'],
                               'miss':['Don Brote mueve el caparazón despacio y no te alcanza.','Te apartas de la raíz sin perder el equilibrio.']}
