"""Fresh state transitions and authored situational narrative."""
import difflib
import json
import hashlib
import math
import random
import re
import unicodedata
import uuid
from datetime import datetime
from zoneinfo import ZoneInfo
from . import mechanics as m
from . import achievements as achievement_book
from . import daily_errands
from . import social
from . import felicitaciones

ARTICLES = {'el', 'la', 'los', 'las', 'un', 'una', 'al', 'del'}

def strip_articles(value):
    words = [w for w in str(value).split() if w not in ARTICLES]
    return ' '.join(words) if words else str(value)

class RuleError(ValueError):
    def __init__(self,message,status=400):self.status=status;super().__init__(message)

def event(kind,text,**extra):return {'kind':kind,'text':text,**extra}

def signal_present(signal,room,world,now):
 key=f"{room['id']}:{signal['creature']}"
 return signal.get('persistent_trace',False) or (world['deaths'].get(key,0)<=now and world.get('creature_states',{}).get(key,{}).get('stage')!='sheltered')

def flags_for(state,world):return set(state['flags'])|set(world['flags'])
def check_attribute_requirement(item,state):
    req=item.get('requires_attribute') or item.get('requires_attributes')
    if not req or not isinstance(req,dict):return True
    attrs=state.get('attributes') or {}
    for attr,min_val in req.items():
        if attrs.get(attr,10)<min_val:return False
    return True
def allowed(item,state,world):
 flags=flags_for(state,world)
 return (set(item.get('requires_flags',[])).issubset(flags) and not set(item.get('forbids_flags',[]))&flags
         and (not item.get('requires_species') or state.get('species') in item['requires_species'])
         and (not item.get('requires_classes') or state.get('class_id') in item['requires_classes'])
         and (not item.get('requires_level') or state.get('level',1)>=item['requires_level'])
         and check_attribute_requirement(item,state))

class Engine:
    FATIGUE_HELP = ('Desde 70 de fatiga tus golpes pierden fuerza y precisión. '
                    'Para bajarla, elige «Descansar» en tu hogar o en un lugar seguro, o usa una provisión.')
    HELP_TOPICS = {
        'forja': ('Forja del Primer Aliento', 'Desde la Residencia Pyrrok ve al oeste por el arco.', 'Con la maestra Sarka, usa «recetas» para ver los materiales. «forjar vara» crea la pieza y gasta los materiales y sellos indicados.'),
        'mapa': ('Mapa', '«mapa» muestra salidas y vecinos conocidos. La estrella marca caminos por explorar.', 'Usa «ir a Narevia» si ya conoces el camino hasta la plaza.'),
        'descansar': ('Descansar', FATIGUE_HELP, 'Prueba «estado» para ver cuánto has recuperado.'),
        'moverse': ('Moverse', 'Usa norte, sur, este u oeste para salir de una sala.', 'En el mapa, elige un lugar conocido y toca «Ir a».', 'Escribe «n n e» para seguir pasos que ya conoces.'),
        'hablar': ('Hablar', 'Elige un tema disponible junto al personaje.', 'Puedes escribir «hablar con nombre tema».', 'Para conversar con otro jugador, usa «decir» si está aquí.'),
        'combatir': ('Combatir', 'Observa la señal y revisa las opciones antes de acercarte.', 'Elige una respuesta disponible en cada ronda.', 'Puedes huir cuando el combate lo permita.'),
        'numen': ('Tu Númen', 'Obsérvalo y acércate con paciencia.', 'Usa las opciones para cuidarlo y darle comida.', 'El menú Compañero muestra su estado y lo que necesita.'),
        'encargos': ('Encargos', 'Pregunta a los personajes de los pueblos.', 'Revisa el Diario para ver tus encargos y sus avances.', 'Regresa con quien te lo pidió cuando esté listo.'),
        'hermano': ('Hablar con tu hermano', 'Usa «decir mensaje» si está en la misma sala.', 'El mensaje llega a quienes están aquí ahora.', 'El mapa te ayuda a volver a lugares que ya conoces.'),
    }

    def __init__(self,content,clock,rng=None,timezone='UTC'):self.content=content;self.clock=clock;self.rng=rng or random.SystemRandom();self.timezone=ZoneInfo(timezone)

    def allowed(self,item,state,world):
        if not allowed(item,state,world):return False
        if not set(item.get('requires_examined',[])).issubset(state.get('examined',{}).get(state['location'],[])):return False
        visit_requirement=item.get('requires_visits',{})
        visits=state.get('visits',{}).get(state['location'],0)
        if visits<visit_requirement.get('min',0) or ('max' in visit_requirement and visits>visit_requirement['max']):return False
        quest_id=item.get('requires_quest')
        if quest_id and state.get('quests',{}).get(quest_id,{}).get('status') not in ('accepted','ready'):return False
        for item_id,quantity in item.get('requires_items',{}).items():
            if sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])==item_id)<quantity:return False
        room=self.content.rooms.get(state['location'])
        if not room:
            key,_=self.region_for(state['species']);room={'region':key}
        ambient=self.ambient(room,world);phase=ambient['time_of_day'].lower();weather=ambient['weather'].lower()
        if item.get('requires_encounter') and f"{state['location']}:{item['creature']}" not in (world or {}).get('encounters',{}):return False
        if item.get('requires_time') and phase not in item['requires_time']:return False
        if item.get('requires_tide') and (('baja' if phase in ('amanecer','atardecer') else 'pleamar') != item['requires_tide']):return False
        if item.get('requires_weather') and weather not in item['requires_weather']:return False
        if weather in item.get('forbids_weather',[]):return False
        npc_id=item.get('requires_npc')
        if npc_id:
            npc=self.content.npcs.get(npc_id)
            if not npc or npc_id not in room.get('npcs',[]) or state['location'] not in [npc.get('home_room',state['location']),*npc.get('guest_rooms',[])]:return False
            if not self.allowed({k:v for k,v in npc.items() if k!='requires_npc'},state,world):return False
            if npc.get('schedule') and phase not in npc['schedule'] and not (phase in ('amanecer','atardecer') and 'día' in npc['schedule']):return False
        return True

    def region_for(self,species):
        aliases={'humano','humanos'} if species=='humano' else {species}
        for key,region in self.content.regions.items():
            value=region.get('species','');values={str(i).lower() for i in value} if isinstance(value,list) else {str(value).lower()}
            if aliases&values:return key,region
        raise RuleError('No hay una comunidad de origen disponible para esta especie.')

    def creature_prose(self,room,creature_id):
        creature=dict(self.content.creatures.get(creature_id,{}))
        overrides=room.get('adversary_prose',{}).get(creature_id,{})
        for field in ('name','description','warning','dialogue','combat_intro','defeat_text'):
            value=overrides.get(field)
            if field=='dialogue' and isinstance(value,dict):
                creature[field]={topic:text for topic,text in value.items() if isinstance(text,str)}
            elif field!='dialogue' and isinstance(value,str):creature[field]=value
        return creature

    def room(self,character,world=None):
        state=character['state'];location=state['location']
        if location==state['home']:
            key,region=self.region_for(character['species']);template=region.get('home',{})
            return dict(template,id=location,name=template.get('name',f"Hogar de {character['name']}"),kind='home',region=key,
                        description=(template.get('introduction') if state['visits'].get(location,0)==1 else None) or template.get('description','Tu hogar abre hacia la comunidad de origen. El equipo de viaje ocupa su lugar junto a la salida.'),
                        exits={'salir':region['settlement']},npcs=[],safe=True)
        if location not in self.content.rooms:raise RuleError('La ubicación no pertenece al mundo.',409)
        room=dict(self.content.rooms[location])
        for variant in room.get('states',[]):
            if world is not None and self.allowed(variant,state,world):
                for key,value in variant.get('overrides',{}).items():
                    if key not in ('description','brief','dawn','day','dusk','night','rain','clear','weather','return','examine','focus','art_variant','listen','adversary_prose'):continue
                    if key=='description' and 'brief' not in variant['overrides']:room.pop('brief',None)
                    room[key]=dict(room.get(key,{}),**value) if key=='examine' else value
        for cid,overrides in room.get('absent_creatures',{}).items():
            key=f'{location}:{cid}'
            if (world or {}).get('deaths',{}).get(key,0)>self.clock() or (world or {}).get('creature_states',{}).get(key,{}).get('stage')=='sheltered':
                for field,value in overrides.items():
                    if field=='description':room.pop('brief',None)
                    if field in ('description','dawn','day','dusk','night','examine'):room[field]=dict(room.get(field,{}),**value) if field=='examine' else value
        encounter=(world or {}).get('wildlife',{}).get(location)
        if encounter and encounter.get('signal') and (encounter.get('until',0)>self.clock() or f"{location}:{encounter['signal']['creature']}" in (world or {}).get('encounters',{})):
            room['signals']=[*room.get('signals',[]),encounter['signal']]
        return room

    def encounter(self,character,world):
        room=self.room(character,world);pool=room.get('wildlife_pool',[])
        if not pool:return
        records=world.setdefault('wildlife',{});previous=records.get(room['id'],{})
        now=self.clock()
        if previous.get('until',0)>now:return
        if previous.get('signal') and f"{room['id']}:{previous['signal']['creature']}" in world.get('encounters',{}):
            previous['until']=now+300;return
        # Spawn is shared by the room. Personal knowledge filters visibility later,
        # and must not let the first visitor choose wildlife for everyone else.
        ambient_keys=('requires_time','requires_weather','forbids_weather')
        candidates=[signal for signal in pool if self.allowed({k:v for k,v in signal.items() if k in (*ambient_keys,'requires_tide')},character['state'],world)
                    and signal_present(dict(signal,persistent_trace=False),room,world,now)]
        # Fair fights are three times likelier than overwhelming fauna; most wild places hold something.
        weighted=[c for c in candidates for _ in range({'favorable':3,'comparable':3,'peligroso':2}.get(m.PROFILES.get(c['creature'],{}).get('category'),1))]
        roll=self.rng.random();signal=None
        if weighted and roll<.7:
            signal=dict(weighted[min(int(roll/.7*len(weighted)),len(weighted)-1)])
            # Farther from a town, stronger rivals: level 1-6 from distance, with a little chance either way.
            if m.PROFILES.get(signal['creature'],{}).get('category') in m.SCALED_CATEGORIES and 'level' not in signal:
                try:_,distance=self.nearest_settlement(room['id'])
                except RuleError:distance=4
                wobble=self.rng.random();signal['level']=max(1,min(6,1+distance//3+(-1 if wobble<.25 else 1 if wobble>=.75 else 0)))
        records[room['id']]={'signal':signal,'until':now+300}

    def remember_clue(self,state,room,clue):
        if not isinstance(clue,dict) or not clue.get('flag'):return
        if clue['flag'] not in state['flags']:state['flags'].append(clue['flag'])
        memory=f"En {room['name']}: {clue['text']}"
        if memory not in state['journal']:state['journal'].append(memory)

    def search(self,character,world):
        self.encounter(character,world)
        state=character['state'];room=self.room(character,world);now=self.clock()
        region=self.content.regions[room['region']]
        # A zone inside a shared region may bring its own finds (underwater pillars do not hide sardine baskets).
        search=(('search_zones' in region and region['search_zones'].get(self.content.recovery_zone(room['id']))) or region.get('search')) if room['kind'] in ('road','wilderness','landmark') and not room.get('safe',False) else None
        state.setdefault('searches',{})[room['id']]=now
        searched='buscado:'+room['id']
        if searched not in state['flags']:state['flags'].append(searched)
        p_val=(state.get('attributes') or {}).get('percepcion',10)
        p_bonus=max(0.0,min(0.25,0.025*(p_val-10)))
        for index,hidden in enumerate(room.get('hallazgos',[])):
            if hidden.get('item') not in self.content.items:continue
            key=f"hallazgo_sala:{room['id']}:{index}"
            if hidden.get('unico'):
                if key in state['flags']:continue
                state['flags'].append(key)
            else:
                stock=world.setdefault('search_stock',{})
                if stock.get(key,0)>now or self.rng.random()>=min(0.95,hidden.get('chance',.5)+p_bonus):continue
                stock[key]=now+1800
            self.add_item(state,hidden['item'])
            memory=f"En {room['name']} encontraste {self.content.items[hidden['item']]['name']}."
            if memory not in state['journal']:state['journal'].append(memory)
            state['events']=[event('discovery',hidden['text']),event('action',f"Guardas {self.content.items[hidden['item']]['name']} en la mochila.")]
            return
        if not search:
            detail=room.get('description') or 'El lugar está tranquilo y no hay nada nuevo a la vista.'
            state['events']=[event('world',f"Revisas cada rincón. {detail}")];return
        roll=self.rng.random();finds=search.get('finds') or [];stock=world.setdefault('search_stock',{})
        find_limit=.5+p_bonus
        found=finds[min(int(roll/find_limit*len(finds)),len(finds)-1)] if finds and roll<find_limit else None
        if found and stock.get(room['id']+':'+found['item'],0)<=now:
            self.add_item(state,found['item']);stock[room['id']+':'+found['item']]=now+1800
            flag='hallazgo:'+found['item']
            if flag not in state['flags']:state['flags'].append(flag)
            memory=f"En {room['name']} encontraste {self.content.items[found['item']]['name']}."
            if memory not in state['journal']:state['journal'].append(memory)
            state['events']=[event('discovery',found.get('text') or f"Entre las piedras aparece {self.content.items[found['item']]['name']}."),event('action',f"Guardas {self.content.items[found['item']]['name']} en la mochila.")]
        elif roll<.75:
            traces=search.get('traces') or [room.get('description') or 'No encuentras rastros nuevos; el lugar está tranquilo.'];fraction=(roll-.5)/.25 if roll>=.5 else roll/.5
            fraction=max(0.0,min(0.999,fraction))
            trace=traces[min(int(fraction*len(traces)),len(traces)-1)]
            # A clue may remember that it was seen, so the place that explains it can offer to follow it up.
            if isinstance(trace,dict):
                self.remember_clue(state,room,trace)
                trace=trace['text']
            state['events']=[event('trace',trace)]
        else:
            empty=search.get('empty') or [room.get('description') or 'No encuentras nada nuevo; el lugar está tranquilo.'];fraction=(roll-.75)/.25
            fraction=max(0.0,min(0.999,fraction))
            if isinstance(empty,str):empty=[empty]
            state['events']=[event('world',empty[min(int(fraction*len(empty)),len(empty)-1)])]

    def ambient(self,room,world):
        now=self.clock();hour=datetime.fromtimestamp(now,self.timezone).hour;phase='Noche' if hour<6 or hour>=20 else 'Amanecer' if hour<8 else 'Atardecer' if hour>=18 else 'Día'
        region=self.content.regions[room['region']];weather=region.get('weather',['Despejado'])
        if isinstance(weather,dict):choices=list(weather)
        elif isinstance(weather,list):choices=[v.get('id',v.get('name','Despejado')) if isinstance(v,dict) else v for v in weather]
        else:choices=['Despejado']
        offset=region.get('weather_offset',int.from_bytes(hashlib.sha256(room['region'].encode()).digest()[:2],'big'))
        value=choices[(int(now//7200)+offset)%len(choices)] if choices else 'Despejado'
        value=str(value).capitalize()
        description=weather.get(str(value).lower(),weather.get(value,'')) if isinstance(weather,dict) else ''
        return {'time_of_day':phase,'weather':value,'weather_description':description,'region':room['region'],'timestamp':now}

    def purchase_price(self,item,world):
        price=item.get('price',0)
        event=world.get('active_event') or {}
        if event.get('event_id')=='feria' and event.get('ends_at',0)>self.clock():
            return max(1,int(price*.9+.5))
        return price

    def people(self,room,state,world,ambient):
        people=[]
        for npc_id in room.get('npcs',[]):
            npc=self.content.npcs[npc_id]
            if room['id'] not in [npc.get('home_room',room['id']),*npc.get('guest_rooms',[])] or not self.allowed(npc,state,world):continue
            schedule=npc.get('schedule')
            if schedule and ('noche' if ambient['time_of_day']=='Noche' else 'día') not in schedule:continue
            person=dict(npc,id=npc_id)
            for variant in npc.get('states',[]):
                if self.allowed(variant,state,world):
                    for key,value in variant.get('overrides',{}).items():
                        if key in ('topics','memory','world_memory') and isinstance(value,dict):
                            person[key]={**person.get(key,{}),**value}
                        if key in ('description','dawn','day','dusk','night'):
                            person[key]=value
            people.append(person)
        return people

    def narrative(self,character,world,mode='navigation',target=None):
        state=character['state'];room=self.room(character,world);ambient=self.ambient(room,world);lines=[]
        if mode=='examinar':
            raw_detail=room.get('examine',{}).get(target)
            detail=raw_detail
            if isinstance(raw_detail,dict):
                if not self.allowed(raw_detail,state,world):detail=None
                else:detail=raw_detail.get('text')
            if not detail:
                return [event('world','Buscas un detalle nuevo, pero aquí no encuentras una señal adicional.')]
            lines=[event('world',detail)]
            attrs=state.get('attributes') or {}
            p_val=attrs.get('percepcion',10)
            if isinstance(raw_detail,dict) and raw_detail.get('pista_percepcion') and p_val>=raw_detail.get('percepcion_min',11):
                lines.append(event('discovery',raw_detail['pista_percepcion']))
            elif isinstance(raw_detail,dict) and raw_detail.get('percepcion') and p_val>=11:
                lines.append(event('discovery',raw_detail['percepcion']))
            elif p_val>=12 and isinstance(raw_detail,dict) and raw_detail.get('pista'):
                lines.append(event('discovery',raw_detail['pista']))
            i_val=attrs.get('intelecto',10)
            is_text=any(w in str(target).lower() for w in ('inscripcion','inscripciones','nota','notas','grabado','grabados','runa','runas','placa','signo','signos')) or any(w in detail.lower() for w in ('inscripción','inscripcion','grabado','runa','letras','signos'))
            if isinstance(raw_detail,dict) and raw_detail.get('texto_intelecto') and i_val>=raw_detail.get('intelecto_min',11):
                lines.append(event('discovery',raw_detail['texto_intelecto']))
            elif isinstance(raw_detail,dict) and raw_detail.get('intelecto') and i_val>=11:
                lines.append(event('discovery',raw_detail['intelecto']))
            elif is_text and i_val>=11 and not any(l['kind']=='discovery' for l in lines):
                lines.append(event('discovery','Tu intelecto te permite descifrar las marcas y comprender el sentido del texto.'))
            return lines
        if mode=='observar':
            for signal in room.get('signals',[]):
                if self.allowed(signal,state,world) and signal_present(signal,room,world,self.clock()):lines.append(event('danger' if m.PROFILES.get(signal['creature'],{}).get('category') not in (None,'favorable') else 'trace',signal['text']))
            for npc in self.people(room,state,world,ambient):lines.append(event('world',npc.get('description',npc['name'])))
            phase_key={'Amanecer':'dawn','Día':'day','Atardecer':'dusk','Noche':'night'}[ambient['time_of_day']]
            if not room.get(phase_key):phase_key='night' if phase_key=='night' else 'day'
            for text in (room.get(phase_key), self.local_weather(room,ambient)):
                if text and not any(line['text']==text for line in lines):lines.append(event('world',text))
            details=[detail.get('text') if isinstance(detail,dict) else detail for detail in room.get('examine',{}).values() if not isinstance(detail,dict) or self.allowed(detail,state,world)]
            if details:
                index=max(0,state.get('observations',{}).get(room['id'],1)-1)%len(details)
                if details[index]:lines.append(event('trace',details[index]))
            active_numen=m.get_active_numen(state)
            if active_numen:
                cue=m.exploration_cue(active_numen,room,now=self.clock(),ambient=ambient,rng=self.rng)
                if cue and not any(l['text']==cue for l in lines):lines.append(event('discovery',cue))
            return lines or [event('world',room.get('description',''))]
        # Space stays explicit; secondary layers compete for attention rather than accumulate.
        layers={};priority=[]
        if state.get('arrival'):
            arrival=room.get('arrivals',{}).get(state.get('last_room'))
            if arrival:layers['arrival']=event('world',arrival)
        phase_key={'Amanecer':'dawn','Día':'day','Atardecer':'dusk','Noche':'night'}[ambient['time_of_day']]
        activity=room.get(phase_key) or room.get('night' if phase_key=='night' else 'day')
        if activity:layers['activity']=event('world',activity)
        weather_name=str(ambient['weather']).lower()
        weather=self.local_weather(room,ambient)
        if weather and weather not in (room.get('day'),room.get('night')):layers['weather']=event('world',weather)
        memories=[i for i in room.get('memories',[]) if self.allowed(i,state,world)]
        if memories:layers['memory']=event('discovery',memories[-1]['text'])
        elif state['visits'].get(room['id'],0)>1 and room.get('return'):layers['return']=event('world',room['return'])
        present=self.people(room,state,world,ambient)
        people_lines=[event('world',npc.get(phase_key) or npc.get('night' if phase_key=='night' else 'day') or npc['name']+' está aquí.') for npc in present]
        for signal in room.get('signals',[]):
            if self.allowed(signal,state,world) and signal_present(signal,room,world,self.clock()):
                sig_text=signal['text']
                cid=signal.get('creature');profile=m.PROFILES.get(cid,{})
                wear=self.content.creatures.get(cid,{}).get('desgaste') or profile.get('desgaste')
                if isinstance(wear,list) and len(wear) in (4,6):
                    creature_hp=world.get('creature_states',{}).get(f"{room['id']}:{cid}",{}).get('hp',profile.get('hp',0))
                    max_hp=profile.get('hp',0)
                    if 0<=creature_hp<max_hp:
                        # Cuatro o seis desgastes, repartidos parejo según la vida que le queda.
                        tier=min(len(wear)-1,int((1-creature_hp/max_hp)*len(wear)))
                        sig_text=f"{sig_text} {wear[tier]}"
                layers['danger']=event('danger' if m.PROFILES.get(signal['creature'],{}).get('category') not in (None,'favorable') else 'trace',sig_text);break
        visits=state['visits'].get(room['id'],0)
        recall=visits<=2 or visits%3==2
        priority=['danger']+(['memory','return'] if recall else [])+['arrival']
        priority+=['weather','activity'] if weather_name in ('lluvia','tormenta','nieve','niebla','viento') else ['activity','weather']
        priority+=['people','memory','return']
        authored=room.get('focus',room.get('order',[]))
        if isinstance(authored,str):authored=[authored]
        priority=['danger']+(['memory'] if recall else [])+[key for key in authored if key in layers and key!='danger']+priority
        limit=room.get('max_layers',3)
        limit=min(8,max(1,limit)) if isinstance(limit,int) else 3
        brief=room.get('brief') if mode=='navigation' and visits>1 else None
        description=brief or room['description']
        lines=[event('look' if mode=='mirar' else 'world',description)];seen={description}
        for legend_id,legend in world.get('legends',{}).items():
            told=self.content.creatures.get(legend_id,{})
            if (legend.get('room')==room['id'] or room['id'] in told.get('legend_rooms',[])) and legend.get('by'):
                names=legend['by'];who=names[0] if len(names)==1 else ', '.join(names[:-1])+' y '+names[-1]
                verb=told.get('legend_verb',{}).get('leyenda',['venció a','vencieron a'])[0 if len(names)==1 else 1]
                text=f"{'Aquí' if legend.get('room')==room['id'] else 'Se cuenta que'} {who} {verb} {legend['name']}. Su hazaña quedó en la memoria del lugar."
                lines.append(event('discovery',text));seen.add(text)
        # The walk is told before the place it leads to.
        if mode=='navigation' and 'arrival' in layers:
            arrival=layers.pop('arrival');lines.insert(0,arrival);seen.add(arrival['text']);limit+=1
        # First step into a region: say where the player is before describing the place.
        previous=self.content.rooms.get(state.get('last_room') or '')
        region=room.get('region');entry=self.content.regions.get(region,{}).get('entry')
        if mode=='navigation' and state.get('arrival') and isinstance(entry,str) and isinstance(previous,dict) and previous.get('region')!=region and not any(self.content.rooms.get(v,{}).get('region')==region for v in state.get('visited',[]) if v!=room['id']):
            lines.insert(0,event('discovery',entry));seen.add(entry);limit+=1
        if brief:
            options=list(dict.fromkeys(key for key in priority if key in layers and key!='danger'))
            if options:
                shift=visits%len(options);options=options[shift:]+options[:shift]
            chosen=(['danger'] if 'danger' in layers else [])+options
            # Three live layers, as authored; danger always occupies the first slot.
            chosen=chosen[:3]
        else:chosen=priority
        selected=[]
        for key in chosen:
            if not brief and len(lines)>=limit:break
            line=layers.get(key)
            if line and line['text'] not in seen:
                lines.append(line);seen.add(line['text']);selected.append(key)
        # A remembered person does not establish their current presence.
        for npc,line in zip(present,people_lines):
            if any(npc['name'] in layers[key]['text'] for key in selected if key in ('activity','weather','arrival')):continue
            text=npc['name']+' está aquí.' if brief else line['text']
            if text not in seen:lines.append(event('world',text));seen.add(text)
        echoes=[item.get('text') if isinstance(item,dict) else item for item in room.get('echoes',[]) if not isinstance(item,dict) or self.allowed(item,state,world)]
        stayed=self.clock()-state.get('arrived_at',self.clock())
        if mode=='navigation' and echoes and stayed>=60 and 'danger' not in layers and not state.get('combat'):
            window=int((stayed-60)//75)
            if window<len(echoes):lines.append(event('world',echoes[(window+visits)%len(echoes)]))
        mod=next((v for v in m.NUMENES_MODELS.values() if v['room']==room['id']),None)
        if mod and not any(b.get('model')==mod['id'] for b in state.get('numenes',{}).get('bonded',[])):
            if not any(l.get('text')==mod['cue'] for l in lines):
                lines.append(event('world',mod['cue']))
        return lines

    @staticmethod
    def local_weather(room,ambient):
        weather_name=str(ambient['weather']).lower()
        return room.get('weather',{}).get(weather_name) or (room.get('rain') if weather_name in ('lluvia','tormenta','rain') else room.get('clear') if weather_name in ('despejado','nublado') else None)

    def observe(self,state,room,world):
        for signal in room.get('signals',[]):
            if not self.allowed(signal,state,world) or not signal_present(signal,room,world,self.clock()):continue
            creature_id=signal['creature'];creature=self.creature_prose(room,creature_id)
            if creature and creature.get('combatant_kind')=='human':
                self.record_rival(state,room,creature_id,creature)
            elif creature:
                state['bestiary'].setdefault(creature_id,{'id':creature_id,'name':creature['name'],'description':creature.get('description',signal['text']),'first_seen':self.clock(),'status':'avistado'})

    def record_rival(self,state,room,creature_id,creature):
        if creature.get('combatant_kind')!='human':return
        state.setdefault('bestiary',{}).pop(creature_id,None)
        region_id=room.get('region')
        region=self.content.regions.get(region_id,{})
        entry=state.setdefault('rivals',{}).setdefault(creature_id,{
            'id':creature_id,'name':creature['name'],'description':creature.get('description',''),
            'region':region.get('name',region_id or ''),'first_seen':self.clock(),'defeated':0,
        })
        entry.update(name=creature['name'],description=creature.get('description',''))
        return entry

    def learn_creature_behavior(self,state,room,creature_id,quiet=False):
        creature=self.creature_prose(room,creature_id)
        if creature.get('combatant_kind')=='human':return
        entry=state['bestiary'][creature_id]
        learned=entry.setdefault('behavior',[])
        for field in ('warning','presagio','habitat'):
            text=creature.get(field)
            if isinstance(text,str) and text.strip() and text!=entry.get('description') and text not in learned:
                learned.append(text)
                state['events'].append(event('discovery','Aprendes algo nuevo: '+text))
                return
        if not quiet:state['events'].append(event('action',f"Ya conoces todos los datos de conducta disponibles aquí sobre {creature['name']}."))

    def tick_shared(self,participants,world):
        before=[self.exploration_facts(p['state']) for p in participants]
        result=self.tick_shared_action(participants,world)
        if result and len(participants)>1:
            for player in participants:self.mark_combat_events(player['state'])
        for p,old in zip(participants,before):
            if old!=self.exploration_facts(p['state']):self.reward_exploration(p,old)
        return result

    def tick_shared_action(self,participants,world):
        if len(participants)==1:return self.tick(participants[0],world)
        now=self.clock();key=f"{participants[0]['state']['location']}:{participants[0]['state']['combat']['creature']}"
        animal=world.setdefault('creature_states',{}).setdefault(key,{})
        animal.setdefault('hp',min(p['state']['combat']['hp'] for p in participants))
        boss=participants[0]['state']['combat']['creature']
        if boss in m.PARTY_HP and animal.get('party',1)<len(participants):
            base=animal.setdefault('base_hp',participants[0]['state']['combat']['profile']['hp']);top=m.party_hp(boss,base,len(participants))
            animal['hp']+=top-m.party_hp(boss,base,animal.get('party',1));animal['party']=len(participants)
            for p in participants:p['state']['combat']['profile']['hp']=top
        due=min(p['state']['combat']['next_round'] for p in participants)
        changed=False
        for index_round in range(min(60,max(0,int((now-due)//4)+1))):
            active=[p for p in participants if p['state']['combat']]
            if not active:break
            owner=world.setdefault('encounters',{}).get(key)
            primary=next((p for p in active if p['id']==owner),active[0]);world['encounters'][key]=primary['id']
            creature_id=primary['state']['combat']['creature'];creature=self.creature_prose(self.room(primary,world),creature_id)
            prepared=primary['state']['combat'].get('prepared',False);prepared_action=primary['state']['combat'].get('prepared_action');prep_i=primary['state']['combat'].get('prep_i',0)+1;responses=[]
            storm=primary['state']['combat'].get('storm')
            if storm:
                # Una sola barca: `firme` vive junto a la vida compartida; basta que uno sostenga para todos.
                animal.setdefault('firme',primary['state']['combat'].get('firme',m.FIRME_MAX))
                wave=m.storm_wave(primary['state']['combat'])
                chosen_all={p['id']:(p['state']['combat'].get('intervention') or {}).get('id','atacar') for p in active}
                holding=any(c=='sostener' for c in chosen_all.values())
            for player in active:
                state=player['state'];combat=state['combat'];combat['hp']=animal['hp'];combat['prepared']=prepared;combat['prepared_action']=prepared_action
                if (combat.get('intervention') or {}).get('id')=='abrir_salida':
                    animal['escape_open']=True
                    for person in active:self.withdraw_animal(person,world,creature_id)
                    return True
                chosen=(combat.get('intervention') or {}).get('id','atacar')
                has_weapon=bool(state['equipment'].get('weapon'))
                class_action_ids={a['id'] for a in m.class_actions(state,player['class_id'])}
                contribution=(chosen=='atacar' and has_weapon) or chosen=='capacidad' or chosen in class_action_ids or (player is primary and chosen in ('defender','esquivar','bloquear','resistir')) or chosen in ('sostener','montar_ola')
                if contribution and not combat.get('cooperation_counted'):
                    self.record_cooperative_activity(state);combat['cooperation_counted']=True
                state['_class']=player['class_id'];state['_now']=now;state['_blanco']=player is primary;lit=combat.get('luz')
                if storm:combat['firme']=animal['firme'];state['_grupo']={'sostiene':holding}
                lines,outcome=m.resolve_round(state,creature,self.rng,respond=False)
                for scratch in ('_class','_now','_blanco','_grupo'):state.pop(scratch,None)
                if storm and state['combat']:animal['firme']=combat.get('firme',0)
                if combat.get('dark') and combat.get('luz')!=lit:
                    # La luz es de la sala: alumbra a todos, y un Apagón la apaga para todos.
                    for other in active:
                        shared=other['state']['combat']
                        if other is player or not shared:continue
                        if combat.get('luz'):shared.update(luz=True,luz_usada=True,aviso_oculto=False,**({'se_va':combat['se_va']} if 'se_va' in combat else {}))
                        else:shared.pop('luz',None)
                if combat.get('dark'):animal['eco']=m.eco_shared(combat)
                if index_round == 0:state['events']=[]
                state['events'].extend(lines)
                state['last_active']=now;changed=True
                if combat.get('_response',{}).get('action')=='inspirar_valentia':
                    for other in active:
                        if other is not player:other['state']['combat']['inspirado']=dict(combat['inspirado'])
                if outcome=='fled':self.flee(player,world);continue
                combat['eligible']=combat.get('eligible',False) or contribution;animal['hp']=max(0,combat['hp']);prepared=combat.get('prepared',False)
                if creature_id=='dragon_aguas_antiguas' and contribution:
                    if player['id'] not in world.setdefault('dragon_participants',[]):
                        world['dragon_participants'].append(player['id'])
                responses.append((player,dict(combat.get('_response',{}),used=any('Usas ' in line['text'] for line in lines))));combat['next_round']=due+4
                if animal['hp']<=0:
                    eligible=[p for p in active if p['state']['combat'] and p['state']['combat'].get('eligible')]
                    group=1 if len(eligible)==1 else .8 if len(eligible)==2 else .7 if len(eligible)==3 else .6
                    # Quien solo acompaña nunca ocupa el turno del botín.
                    for index,person in enumerate(sorted(eligible,key=lambda p:bool(p['state']['combat'].get('companion')))):self.victory(person,world,person['state']['combat'],creature,group,index==0)
                    for person in active:
                        if person['state']['combat']:person['state']['combat']=None
                    return True
            remaining=[p for p in active if p['state']['combat']]
            if storm and remaining:
                if wave and not holding and any(c!='montar_ola' for c in chosen_all.values()):
                    animal['firme']=max(0,animal['firme']-1)   # una sola reverencia por barca, no una por jugador
                pair=wave and holding and any(c in m.ATTACK_CHOICES for c in chosen_all.values())
                for p in remaining:
                    p['state']['combat']['firme']=animal['firme']
                    if pair:p['state']['combat']['dos_en_barca']=True
            if not remaining:self.end_encounter(world,key);break
            if not primary['state']['combat']:primary=remaining[0];world['encounters'][key]=primary['id']
            if self.bored(remaining,world):return True
            # Inmersión: la criatura solo alcanza a quien está abajo; si todos subieron, no golpea y su preparación espera.
            below=[p for p,r in responses if p['state']['combat'] and not r.get('surfaced')]
            all_up=not below;victim=primary if all_up or primary in below else below[0]
            state=victim['state'];combat=state['combat'];reply=next((r for p,r in responses if p['id']==victim['id']),{})
            accuracy=reply.get('accuracy',combat['profile']['accuracy'])
            for player,response in responses:
                if player is victim:continue
                if player['class_id'] in ('arcano','sombra','artifice') and response['used']:accuracy=min(accuracy,response.get('accuracy',accuracy))
            if reply.get('skip'):pass
            elif self.rng.random()*100<m.clamp(accuracy,20,90):
                damage=max(1,m.rounded(combat['profile']['damage']*(1-reply.get('reduction',0))*(1-state.get('armor_reduction',0))*(1-reply.get('guard',0))))
                barrier=combat.pop('barrier',0)
                damage=max(0,damage-barrier)
                if m.is_vaisork(state) or reply.get('phase'):damage=0
                if damage>0:
                    state['hp']-=damage;m.wound(state,damage)
                if reply.get('phase'):
                    state['events'].append(event('combat',f"El golpe de {creature['name']} te atraviesa como si fueras niebla. No sientes nada."))
                else:state['events'].append(event('combat',m.creature_prose(creature,'hit',damage,combat['round'])))
                if state['hp']<=0:self.death(victim,world)
            else:
                state['events'].append(event('combat',m.creature_prose(creature,'miss',0,combat['round'])))
                for player,response in responses:
                    if player['class_id']=='sombra' and (response.get('signature') or response.get('action')=='borrar_foco') and player['state']['combat']:
                        player['state']['combat']['opening']=True
                        player['state']['events'].append(event('combat','Su respuesta falla. Tienes una apertura para tu siguiente ataque básico.'))
            second=any(p['state']['combat'].pop('estiron_2',False) for p in remaining if p['state']['combat'])
            for player in remaining:
                if player['state']['combat']:
                    shared=player['state']['combat'];shared['hp']=animal['hp']
                    if all_up:continue
                    shared['prepared']=False
                    preps=m.due_preparations(shared['profile'],animal['hp'],shared['round'])
                    if preps:
                        if second:shared['estiron_2']=True
                        nxt,shared_i=m.storm_next(shared,preps,prep_i)
                        shared.update(prepared=True,prep_i=shared_i,prepared_action=nxt)
                        told=m.tell_event(shared,shared['prepared_action'],creature)
                        if told:player['state']['events'].append(told)
                    m.storm_round_end(shared,player['state']['events'],player['state']['flags'])
            due+=4
        return changed

    def mark_combat_events(self,state):
        for index,line in enumerate(state['events']):
            line.setdefault('id',f"round:{self.clock()}:{index}")

    def tick(self,character,world):
        state=character['state'];before=self.exploration_facts(state)
        fighting=bool(state.get('combat'))
        result=self.tick_action(character,world)
        if fighting and result:self.mark_combat_events(state)
        if not state.get('quest_actions_version'):
            self.compact_quest_actions(state)
            self.update_quests(state,world,None)
            result=True
        if before!=self.exploration_facts(state):self.reward_exploration(character,before)
        return result

    def tick_action(self,character,world):
        state=character['state'];now=self.clock();combat=state['combat'];changed=False
        if not combat:
            room=self.content.rooms.get(state.get('location'))
            if room and room.get('region')=='ilmar':
                phase=self.ambient(room,world)['time_of_day'];low=phase in ('Amanecer','Atardecer')
                pushed=bool(room.get('tide_low') and state.get('tide_was_low') is True and not low and room.get('safe_tide_room') in self.content.rooms)
                if pushed:
                    self.visit(state,room['safe_tide_room']);state.setdefault('events',[]).insert(0,event('action','El agua te levanta los pies; nadas tres brazadas hasta la roca segura.'))
                state['tide_was_low']=low
            else:pushed=False
            elapsed=max(0,now-state['last_active']);previous_fatigue=state['fatigue'];state['fatigue']=max(0,state['fatigue']-math.floor(elapsed/10));state['last_active']+=math.floor(elapsed/10)*10
            greeted=False
            for news in self.content.news:
                if news['id'] in state.get('news_seen',[]):continue
                origin=news['origin']
                if origin not in state['visited'] and elapsed<4*3600:continue
                destination=self.content.rooms[origin]['exits'][news['direction']]
                if destination in state['visited']:continue
                text='Noticias de Vaisgard · '+news['text']
                state.setdefault('news_seen',[]).append(news['id'])
                state['events'].append(event('discovery',text))
                state['journal'].append(text)
                greeted=True
            if elapsed>=4*3600:
                active_numen=m.get_active_numen(state)
                if active_numen:
                    cue=m.pick_numen_reaction(active_numen,'saludo_regreso',now=now,rng=self.rng)
                    state.setdefault('events',[]).append(event('info',cue))
                    state['last_active']=now
                    greeted=True
            return state['fatigue']<previous_fatigue or greeted or pushed
        # Persist every due round exactly once; reconnect does not pause combat.
        rounds=min(60,max(0,int((now-combat['next_round'])//4)+1))
        if rounds:state['events']=[]
        for _ in range(rounds):
            if not state['combat']:break
            combat=state['combat'];state['_class']=character['class_id'];state['_now']=now
            creature=self.creature_prose(self.room(character,world),combat['creature'])
            if (combat.get('intervention') or {}).get('id')=='abrir_salida':
                world.setdefault('creature_states',{}).setdefault(f"{state['location']}:{combat['creature']}",{})['escape_open']=True
                state.pop('_class',None);state.pop('_now',None)
                self.withdraw_animal(character,world,combat['creature']);changed=True;break
            lines,outcome=m.resolve_round(state,creature,self.rng);state.pop('_class',None);state.pop('_now',None);state['events'].extend(lines);changed=True
            world.setdefault('creature_states',{}).setdefault(f"{state['location']}:{combat['creature']}",{}).update(hp=max(0,combat['hp']),**({'eco':m.eco_shared(combat)} if combat.get('dark') else {}),**({'firme':combat.get('firme',0)} if combat.get('storm') else {}))
            if combat['creature']=='dragon_aguas_antiguas':
                if character['id'] not in world.setdefault('dragon_participants',[]):
                    world['dragon_participants'].append(character['id'])
            if outcome=='victory':self.victory(character,world,combat,creature)
            elif outcome=='death':self.death(character,world)
            elif outcome=='fled':
                self.end_encounter(world,f"{state['location']}:{combat['creature']}");self.flee(character,world)
            elif self.bored([character],world):break
            else:combat['next_round']+=4
        state['last_active']=now
        return changed

    def bored(self,players,world):
        """Inmersión: una criatura común se va tras tres subidas por jugador (sumadas). Sin botín y sin derrota."""
        fights=[p for p in players if p['state']['combat']]
        if not fights or fights[0]['state']['combat']['creature'] in m.LEGEND_BOSSES:return False
        # Eco: la criatura tímida se va, para todos, a la ronda siguiente de destapar una luz.
        shy=any(p['state']['combat'].get('se_va') is not None and p['state']['combat']['round']>p['state']['combat']['se_va'] for p in fights)
        # Tormenta: las criaturas fijas de las aguas de dos se van en la ronda límite; el delfín, a la segunda ola bien montada.
        tired=any(p['state']['combat'].get('se_va_ronda') and p['state']['combat']['round']>=p['state']['combat']['se_va_ronda'] for p in fights)
        played=m.PROFILES.get(fights[0]['state']['combat']['creature'],{}).get('efecto')=='delfin' and sum(p['state']['combat'].get('montadas',0) for p in fights)>=2
        if tired or played:
            creature=self.content.creatures.get(fights[0]['state']['combat']['creature'],{})
            for player in fights:self.storm_farewell(player,world,creature,played)
            return True
        if not shy and ('air' not in fights[0]['state']['combat'] or sum(p['state']['combat'].get('surfaces',0) for p in fights)<m.BORED_SURFACES*len(fights)):return False
        for player in fights:
            state=player['state'];key=f"{state['location']}:{state['combat']['creature']}"
            self.clear_attention(player,world)
            # Otra persona no agrupada puede seguir con la misma criatura: su combate conserva dueño y vida.
            if world.get('encounters',{}).get(key) in (None,*(p['id'] for p in fights)):self.end_encounter(world,key);world.setdefault('creature_states',{}).pop(key,None)
            state['combat']=None;state['events'].append(event('world','Con tanta luz le da pena: se esconde y ya no sale. Nadie ganó y nadie perdió.' if shy else 'Se cansa de esperarte y se va a sus asuntos.'))
        return True

    def storm_farewell(self,player,world,creature,played):
        """Fin adelantado de la Tormenta: sin derrota y sin botín, salvo el recuerdo único del pez vela y el narval."""
        state=player['state'];cid=state['combat']['creature'];key=f"{state['location']}:{cid}"
        self.clear_attention(player,world)
        if world.get('encounters',{}).get(key) in (None,player['id']):self.end_encounter(world,key);world.setdefault('creature_states',{}).pop(key,None)
        state['combat']=None
        state['events'].append(event('world','Se ríe con todo el cuerpo, da el juego por ganado y se va dando maromas. Nadie ganó y nadie perdió.' if played else 'Se cansó de esperarte. Da una vuelta de despedida y se va.'))
        state['bestiary'].setdefault(cid,{'id':cid,'name':creature.get('name',cid),'description':creature.get('description',''),'first_seen':self.clock()})['status']='encontrado'
        keepsake=creature.get('recuerdo_flag')
        if not played and keepsake and keepsake not in state['flags'] and creature.get('material') in self.content.items:
            state['flags'].append(keepsake);self.add_item(state,creature['material'])
            state['events'].append(event('reward','Al irse deja algo flotando junto a tu borda, como quien deja propina: '+self.content.items[creature['material']]['name']+'.'))

    def end_encounter(self,world,key):
        # Al acabar un combate (victoria, caída, huida o aburrimiento) la luz destapada no se queda guardada en la sala.
        world.setdefault('encounters',{}).pop(key,None)
        for shared in ('eco','firme'):world.get('creature_states',{}).get(key,{}).pop(shared,None)

    def flee(self,character,world):
        state=character['state'];room=self.room(character,world)
        if m.specialization(state)=='juramentado_heroico':state['valor_apagado_hasta']=self.clock()+600
        destinations=list(room.get('exits',{}).values())
        self.clear_attention(character,world)
        if destinations:
            previous=state.get('last_room')
            destination=previous if previous in destinations else destinations[0]
            self.visit(state,destination)
            self.observe(state,self.room(character,world),world)
            state['events'].append(event('action',f"Recuperas distancia en {self.room(character,world)['name']}."))

    def victory(self,character,world,combat,creature,group=1,salvage=True):
        # A resolved encounter cannot credit this character twice, including a repeated tick.
        if character['state']['combat'] is not combat:return
        if combat.get('companion'):
            # Acompañar: quien ya venció ayuda a otra persona; sin botín, experiencia, leyenda ni hazaña.
            self.clear_attention(character,world);character['state']['combat']=None
            if combat.get('dos_en_barca') and 'ilmar_ojo_dos_en_barca' not in character['state']['flags']:character['state']['flags'].append('ilmar_ojo_dos_en_barca')
            character['state']['events'].append(event('world',self.content.creatures.get(combat['creature'],{}).get('companion_victory','Acompañaste hasta el final. Hoy el anillo y la historia son de quien vino contigo.')));return
        character['state'].get('alivio',{}).pop(combat['creature'],None)
        creature=self.creature_prose(self.room(character,world),combat['creature'])
        self.clear_attention(character,world)
        state=character['state'];profile=combat['profile'];family=profile['family'];history=(state['victories']+[family])[-10:];count=history.count(family);multiplier=1 if count<=3 else .6 if count<=5 else .25
        coefficient={'trivial':.02,'favorable':.07,'comparable':.12,'peligroso':.20,'abrumador':.25}[profile['category']]
        level_delta = state.get('level', 1) - profile.get('level', 1)
        if level_delta >= 8:
            level_gap_mult = 0.0
        elif level_delta >= 6:
            level_gap_mult = 0.05
        elif level_delta >= 5:
            level_gap_mult = 0.15
        elif level_delta >= 4:
            level_gap_mult = 0.50
        elif level_delta >= 3:
            level_gap_mult = 0.80
        else:
            level_gap_mult = 1.0
        now = self.clock()
        room_id = state['location']
        room_victories = [entry for entry in state.get('room_victories', []) if now - entry.get('at', 0) <= 3600]
        recent_in_room = sum(1 for entry in room_victories if entry.get('room') == room_id)
        if recent_in_room >= 4:
            room_mult = 0.0
        elif recent_in_room == 3:
            room_mult = 0.25
        elif recent_in_room == 2:
            room_mult = 0.50
        else:
            room_mult = 1.0
        room_victories.append({'room': room_id, 'at': now})
        state['room_victories'] = room_victories[-30:]
        gain=m.rounded(min(m.xp_next(profile['level'])*coefficient,.25*m.xp_next(state['level']))*multiplier*level_gap_mult*room_mult*group)
        state['xp']+=gain;state['victories']=history;state['combat']=None
        self.end_encounter(world,f"{state['location']}:{combat['creature']}")
        if creature.get('combatant_kind')=='human':
            rival=self.record_rival(state,self.room(character,world),combat['creature'],creature)
            rival['defeated']=rival.get('defeated',0)+1
            amount=creature.get('seal_reward',4)+2*(profile['level']-1)
            if type(amount) is not int or amount<1:raise RuleError('El adversario no tiene una recompensa de sellos válida.',409)
            state['seals']+=amount
            state['ledger'].append({'kind':'combat_seals','creature':combat['creature'],'room':state['location'],'at':self.clock(),'amount':amount})
            state['events'].append(event('world',creature.get('defeat_text',f"{creature['name']} deja de impedirte el paso. El enfrentamiento ha terminado; ya puedes decidir por dónde seguir.")))
            state['events'].append(event('reward',f"Vences a {creature.get('victory_name',creature['name'])}. Ganas {gain} XP y {amount} sellos.".replace('Vences a el ','Vences al ')))
        else:
            if creature.get('defeat_text'):state['events'].append(event('world',creature['defeat_text']))
            state['events'].append(event('reward',f"{creature.get('legend_verb',{}).get('recompensa','Vences a')} {creature.get('victory_name',creature['name'])}. Ganas {gain} XP; este enfrentamiento no entrega sellos.".replace(' a el ',' al ')))
        stolen=combat.get('stolen_item')
        if stolen:
            self.add_item(state,stolen.get('catalog_id',stolen['id'].split(':')[0]))
            state['events'].append(event('discovery',f"La Gaviota ladrona suelta {stolen['name']} y lo guardas de nuevo."))
        active_numen=m.get_active_numen(state)
        if active_numen:
            state['events'].append(event('info',m.pick_numen_reaction(active_numen,'combate_fin',now=self.clock(),rng=self.rng)))
        self.advance_levels(state, character)
        if combat['creature'] == 'dragon_aguas_antiguas' and state['location'].startswith('veyra_mazmorra_'):
            felicitaciones.record(character, 'mazmorra:bastion_aguas',
                                  'Conquistó el Bastión de las Aguas Antiguas', now)
        elif combat['creature'] in m.LEGEND_BOSSES:
            felicitaciones.record(character, f"jefe:{combat['creature']}",
                                  f"{creature.get('legend_verb',{}).get('felicitacion','Venció a')} {creature['name']}", now)
        deathkey=f"{state['location']}:{combat['creature']}";world['deaths'][deathkey]=self.clock()+300
        world.setdefault('creature_states',{}).pop(deathkey,None)
        if combat['creature']=='dragon_aguas_antiguas':
            world.setdefault('creature_states',{})[deathkey]={'hp':0}
            world.setdefault('flags',[])
            if 'dragon_vencido' not in world['flags']:world['flags'].append('dragon_vencido')
            if 'participated:dragon_vencido' not in state['flags']:state['flags'].append('participated:dragon_vencido')
        if combat['creature'] in m.LEGEND_BOSSES:self.record_legend(character,world,combat['creature'],creature)
        local_victory=f"victoria:{state['location']}:{combat['creature']}"
        if local_victory not in state['flags']:state['flags'].append(local_victory)
        by_ear=combat.get('dark') and not combat.get('fijo') and combat.get('escucho') and not combat.get('luz_usada')
        for flag in [*creature.get('victory_flags',[]),*(['ilmar_un_solo_aliento'] if 'air' in combat and not combat.get('surfaces') else []),*(['ilmar_ul_gano_a_oscuras'] if by_ear else []),*(['ilmar_ojo_dos_en_barca'] if combat.get('dos_en_barca') else [])]:
            if flag not in state['flags']:state['flags'].append(flag)
        self.sync_ranks(state)
        daily_errands.record_victory(self,character,combat['creature'],state['location'])
        self.update_quests(state,world,{'id':'vencer','target':combat['creature']})
        material=creature.get('material')
        if salvage and creature.get('loot'):
            # Every rival leaves something worth carrying back to a buyer; repeated farming yields less.
            for drop in creature['loot']:
                if drop.get('item') in self.content.items and self.rng.random()<min(1,drop.get('chance',1)*(1+.15*(profile['level']-1)))*max(multiplier,.5):
                    self.add_item(state,drop['item']);state['events'].append(event('reward',drop.get('text') or f"Recoges {self.content.items[drop['item']]['name']}."))
        elif creature.get('combatant_kind')!='human' and salvage and material and profile['level'] in (1,2) and self.rng.random()<.7*multiplier:
            item_id=material.get('id') if isinstance(material,dict) else material
            if item_id in self.content.items:
                self.add_item(state,item_id)
                state['events'].append(event('reward',f"Recuperas una unidad de {self.content.items[item_id]['name']}."))

    def nearest_settlement(self,location):
        rooms=self.content.rooms
        towns={region['settlement'] for region in self.content.regions.values()}
        def search(zone,gated=True):
            # Without a zone, the walk stays outside every declared zone, as before zones existed.
            zone_of=self.content.recovery_zone if zone else lambda place:rooms.get(place,{}).get('recovery_zone')
            queue=[(location,0)];seen={location}
            for place,distance in queue:
                room=rooms.get(place,{})
                if zone_of(place)!=zone:continue
                if place in towns or (room.get('kind')=='settlement' and room.get('safe') and (not zone or not cared or room.get('recovery_service'))):
                    return place,distance
                for destination in room.get('exits',{}).values():
                    if destination in seen or destination not in rooms:continue
                    if zone and gated:
                        # The return walk must work without a timed or locked shortcut.
                        other=rooms[destination]
                        gates=other.get('exit_requirements',{})
                        if not any(target==place and not gates.get(d) for d,target in other.get('exits',{}).items()):continue
                    seen.add(destination);queue.append((destination,distance+1))
        zone=self.content.recovery_zone(location)
        # A zone with a care service wakes the fallen there, not in the first settlement on the way.
        cared=bool(zone) and any(r.get('recovery_service') and r.get('kind')=='settlement' and r.get('safe') and self.content.recovery_zone(k)==zone for k,r in rooms.items())
        # A corner behind a story gate (the Lady's Garden) still wakes in its own zone.
        found=(zone and (search(zone) or search(zone,False))) or search(None)
        if found:return found
        # A zone without a refuge falls back to the town of its region.
        region=self.content.regions.get(rooms.get(location,{}).get('region'))
        if region:return region['settlement'],0
        raise RuleError('No hay un pueblo accesible desde este lugar.',409)

    def death(self,character,world):
        state=character['state']
        if m.is_vaisork(state):
            return
        self.clear_attention(character,world)
        state=character['state'];room=self.room(character,world);destination,distance=self.nearest_settlement(state['location'])
        recovery={'from':state['location'],'from_name':room['name'],'to':destination,'to_name':self.content.rooms[destination]['name'],'distance':distance,'at':self.clock()}
        state['last_recovery']=recovery
        self.end_encounter(world,f"{state['location']}:{state['combat']['creature']}")
        if state['combat'].get('profile',{}).get('escala_jugador'):
            rival=state['combat']['creature']
            alivio=state.setdefault('alivio',{})
            alivio[rival]=min(3,alivio.get(rival,0)+1)
            state['events'].append(event('info',f"{self.creature_prose(room,rival)['name']} también acusa el esfuerzo: la próxima vez tendrá un {10*alivio[rival]}% menos de vida y fuerza. Conservas la ventaja hasta la victoria."))
        state['hp']=.6*m.hp_max(state);state['fatigue']=40;state['rest_budget']=None
        state['wound']={'grave':'moderada','moderada':'leve','leve':None,None:None}[state['wound']]
        own=self.content.rooms[destination].get('recovery_text')
        if own:own=(self.content.rooms[destination].get('recovery_air_prefix','') if 'air' in state['combat'] else '')+own
        state['combat']=None
        self.visit(state,destination,mark_route=False);state['events'].append(event('danger',own or f"Caes en {room['name']}. Recuperas el conocimiento en {recovery['to_name']}, el pueblo más cercano, a {distance} tramos del lugar de la derrota. Es un traslado de recuperación; conservas tu progreso."))
        active_numen=m.get_active_numen(state)
        if active_numen:
            state['events'].append(event('info',f"Tu compañero {active_numen['name']} se refugió a tiempo del peligro y permanece a salvo a tu lado."))

    def clear_attention(self,character,world):
        state=character['state'];key=state.pop('wildlife_target',None)
        if key:
            animal=world.get('creature_states',{}).get(key,{})
            animal['attention']=[owner for owner in animal.get('attention',[]) if owner!=character['id']]
            if not animal['attention']:animal.pop('stage',None)

    def withdraw_animal(self,character,world,target):
        state=character['state'];key=f"{state['location']}:{target}"
        animal=world.setdefault('creature_states',{}).setdefault(key,{})
        animal['stage']='sheltered';animal.setdefault('attention',[])
        if character['id'] not in animal['attention']:animal['attention'].append(character['id'])
        state['wildlife_target']=key;state['combat']=None
        self.end_encounter(world,key)
        state['events']=[event('danger','El Mordelinde aprovecha el paso libre y se recoge entre la maleza y su refugio. No vuelve para perseguirte.')]

    def visit(self,state,destination,mark_route=True):
        previous=state['location']
        if mark_route and previous!=destination:
            pair=sorted((previous,destination))
            if pair not in state['routes']:state['routes'].append(pair)
        state['last_room']=previous;state['location']=destination;state['arrival']=True;state['arrived_at']=self.clock()
        for key in ('known','visited'):
            if destination not in state[key]:state[key].append(destination)
        state['visits'][destination]=state['visits'].get(destination,0)+1

    def known_neighbors(self,character,state):
        known=set(state['known']);neighbors={room:{} for room in known};region=self.region_for(character['species'])[1]
        for pair in state['routes']:
            if len(pair)!=2 or not set(pair).issubset(known):continue
            for source,destination in (pair,tuple(reversed(pair))):
                exits={'salir':region['settlement']} if source==state['home'] else dict(self.content.rooms.get(source,{}).get('exits',{}))
                if source==region['settlement']:exits['hogar']=state['home']
                for direction,target in exits.items():
                    if target==destination:neighbors.setdefault(source,{})[direction]=destination
        return neighbors

    def known_route(self,character,state,destination):
        neighbors=self.known_neighbors(character,state);start=state['location']
        queue=[(start,[])];seen={start}
        for room,path in queue:
            if room==destination:return path
            for direction,target in neighbors.get(room,{}).items():
                if target not in seen:seen.add(target);queue.append((target,path+[direction]))
        return None

    def travel_danger(self,character,world):
        state=character['state']
        if not any(item.get('kind')=='danger' for item in state['events']):return False
        room=self.room(character,world)
        found=False
        for signal in room.get('signals',[]):
            if not self.allowed(signal,state,world) or not signal_present(signal,room,world,self.clock()):continue
            profile=m.PROFILES.get(signal['creature'])
            if not profile:continue
            found=True
            effective=m.scaled(profile,signal.get('level'),state['level'])
            if effective['category']!='favorable' and effective['level']>state['level']-10:return True
        return not found

    def speedwalk(self,character,world,intent):
        state=character['state'];neighbors=self.known_neighbors(character,state)
        if state.get('combat'):raise RuleError('No puedes viajar mientras estás en combate.',409)
        steps=intent.get('steps')
        if 'target' in intent:
            def normalize(value):
                value=''.join(c for c in unicodedata.normalize('NFKD',str(value)) if not unicodedata.combining(c)).casefold()
                return ' '.join(re.sub(r'[^\w\s]',' ',value).split())
            query=strip_articles(normalize(intent['target']))
            names={rid:strip_articles(normalize(self.room({**character,'state':{**state,'location':rid}},world)['name']))
                   for rid in state['known'] if rid==state['home'] or rid in self.content.rooms}
            known=[rid for rid,name in names.items() if query==name]
            if not known:
                for region_id,region in self.content.regions.items():
                    center=region['settlement']
                    if center not in names:continue
                    town=names[center].partition(' de ')[2]
                    if query and query in (normalize(region_id),strip_articles(normalize(region['name'])),town):
                        known.append(center)
            if not known and query:
                known=[rid for rid,name in names.items() if set(query.split())<=set(name.split())]
            if len(known)!=1:raise RuleError('Prueba con el nombre de un pueblo conocido o añade otra palabra del lugar.')
            steps=self.known_route(character,state,known[0])
            if steps is None:raise RuleError('Todavía no conoces un camino hasta ese lugar.')
        if not steps:
            state['events']=[event('info','Ya estás en ese lugar conocido.')];return
        if len(steps)>30:raise RuleError('Ese recorrido es demasiado largo; prueba hasta 30 pasos.')
        cursor=state['location']
        for direction in steps:
            target=neighbors.get(cursor,{}).get(direction)
            if not target:raise RuleError('El recorrido incluye un paso que todavía no conoces; no te has movido.')
            cursor=target
        moved=0;stopped='';notices=[]
        for direction in steps:
            step={'id':'mover','target':direction}
            region=daily_errands.region_for(self,character)
            self.apply_action(character,world,step);moved+=1
            offset=len(state['events'])
            daily_errands.record_action(self,character,step,region)
            notices.extend(state['events'][offset:])
            del state['events'][offset:]
            if state.get('combat') or self.travel_danger(character,world):
                stopped=f' El camino se detuvo en {self.room(character,world)["name"]} al aparecer una señal de peligro.';break
        state['events'].extend(notices)
        total=len(steps);state['events'].insert(0,event('info',f'Recorriste {moved} de {total} {"sala" if total==1 else "salas"}.{stopped}'))

    def add_item(self,state,item_id):
        if self.content.items[item_id].get('kind')=='weapon':
            state['inventory'].append(dict(self.content.items[item_id],catalog_id=item_id,id=item_id+':'+uuid.uuid4().hex,quantity=1,condition='intact'))
            return
        existing=next((i for i in state['inventory'] if i['id']==item_id and i.get('fusion',0)==0),None)
        if existing:existing['quantity']+=1
        else:state['inventory'].append(dict(self.content.items[item_id],id=item_id,quantity=1))

    def adversary_dialogue(self,creature):
        return creature.get('dialogue') or {
            'exigencia':'La carga se queda aquí. Si quieres seguir, tendrás que buscar otro paso.',
            'salida':'Puedes dar media vuelta. No he cerrado todos los caminos.'}

    def quest_speaker(self,quest,room,state,world):
        return next((npc for npc in self.people(room,state,world,self.ambient(room,world)) if npc['id']==quest.get('npc')),None)

    def quest_reward(self,state,qid,now):
        quest=self.content.quests[qid];family=quest.get('family','valdren_paid_errands')
        repeatable=quest.get('repeatable',qid in ('valdren_recado_forja','valdren_revision_cobertizos','valdren_estado_vado'))
        count=sum(1 for line in state['ledger'] if line.get('family')==family and now-line['at']<3600)
        multiplier=(1 if count<2 else .6 if count<4 else .3) if repeatable else 1
        return family,math.floor(quest['payout']*multiplier)

    def record_legend(self,character,world,creature_id,creature):
        # The first party to fell a unique boss is remembered; companions in the same fight join it.
        now=self.clock();legend=world.setdefault('legends',{}).get(creature_id)
        if legend is None:
            world['legends'][creature_id]={'room':character['state']['location'],'name':creature.get('name',creature_id),
                                           'by':[character['name']],'at':now}
        elif now-legend.get('at',0)<=8 and character['name'] not in legend['by']:legend['by'].append(character['name'])

    def sync_dragon_participation(self,character,world):
        state=character.get('state') if isinstance(character,dict) else None
        if not state:return
        if 'dragon_vencido' in world.get('flags',[]):
            if character.get('id') in world.get('dragon_participants',[]):
                if 'participated:dragon_vencido' not in state.setdefault('flags',[]):
                    state['flags'].append('participated:dragon_vencido')

    def actions(self,character,world):
        self.sync_dragon_participation(character,world)
        state=character['state'];room=self.room(character,world);combat=state['combat'];actions=[]
        if combat:
            actions=[{'id':'atacar','label':'Mantener ataque básico'}, {'id':'huir','label':'Intentar huir'},
                     {'id':'defender','target':'esquivar','label':'Esquivar'},{'id':'defender','target':'resistir','label':'Resistir'}]
            weapon=next((i for i in state['inventory'] if i['id']==state['equipment']['weapon']),{})
            block=next((i for i in state['inventory'] if i['id']==state['equipment']['block']),{})
            if weapon.get('block') or block:actions.append({'id':'defender','target':'bloquear','label':'Bloquear'})
            for item in state['inventory']:
                if item.get('kind')=='consumable' and item.get('effect') in ('potion','basic_provision'):actions.append({'id':'usar','target':item['id'],'label':f"Beber {item['name']} ({item.get('quantity',1)})" if item.get('effect')=='potion' else f"Comer {item['name']} ({item.get('quantity',1)})",'reason':'Gastas la ronda en usarlo; tu rival responde.'})
            penalty,_=m.penalties(state);attributes=state['attributes']
            dodge=.48*(attributes['agilidad']-10)+.12*(attributes['percepcion']-10)-penalty
            resist=max(0,min(.38,.0055*(attributes['resistencia']-10))-penalty/100)
            blocking=max(0,min(.32,.10+.0035*(attributes['destreza']-10))-penalty/100)
            reasons={'esquivar':f'Reduce la precisión del rival en {dodge:g} puntos.' if dodge>0 else 'Tus atributos y estado actuales no dan ventaja a la esquiva.',
                     'resistir':f'Reduce el daño recibido un {resist*100:g}%.' if resist>0 else 'Tu resistencia y estado actuales no reducen el daño con esta defensa.',
                     'bloquear':f'Reduce el daño recibido un {blocking*100:g}%.' if blocking>0 else 'Tu estado actual anula la reducción del bloqueo.'}
            for defense in actions:
                if defense['id']=='defender':defense['reason']=reasons[defense['target']]
            cls=character['class_id'];context=room.get('combat_context',{})
            prepared=m.visible_preparation(combat)   # lo que el jugador no ve tampoco decide motivos ni botones
            class_acts=[]
            for act in m.class_actions(state,cls):
                aid=act['id']
                if aid=='invocar_eco':
                    human_ids={cid for cid,creature in self.content.creatures.items() if creature.get('combatant_kind')=='human'}
                    available=m.ecos(state,human_ids)[:3]
                    focus=bool(weapon.get('focus'))
                    cd=combat.get('cooldowns',{}).get(aid,0)
                    for eco in available:
                        name=self.content.creatures.get(eco['id'],{}).get('name',eco['id'].replace('_',' ').title())
                        valid=focus
                        reason=f'Recarga: {cd} rondas' if cd else ('Necesitas un foco arcano para llamar un eco.' if not focus else act['description'])
                        class_acts.append({'id':aid,'target':eco['id'],'label':f"Invocar eco: {name} (fuerza {eco['power']})",'description':act['description'],'cooldown':act['cooldown'],'cooldown_remaining':cd,'disabled':bool(cd) or not valid,'reason':reason})
                    if not available:
                        class_acts.append({'id':aid,'label':act['label'],'description':act['description'],'cooldown':act['cooldown'],'cooldown_remaining':combat.get('cooldowns',{}).get(aid,0),'disabled':True,'reason':'Aún no tienes ecos de criaturas vencidas.'})
                    continue
                cd=combat.get('cooldowns',{}).get(aid,0)
                if act.get('signature') and combat.get('cooldown',0)>cd:cd=combat['cooldown']
                valid=True;invalid_reason=''
                if aid=='guardia_comprometida':
                    if not (weapon.get('block') or block):valid=False;invalid_reason='Tu equipo no permite esa respuesta: necesitas arma con guardia o escudo.'
                    elif prepared and not prepared.get('frontal',False):valid=False;invalid_reason='Esta acción preparada no es frontal; la guardia no puede responderla.'
                elif aid=='paso_ruptura':
                    if not weapon or weapon.get('ranged'):valid=False;invalid_reason='Necesitas un arma de corto alcance para ejecutar el paso de ruptura.'
                elif aid=='impulso_arcano':
                    if not weapon.get('focus'):valid=False;invalid_reason='Necesitas un foco arcano para canalizar el impulso.'
                    elif prepared and not prepared.get('interruptible',False):valid=False;invalid_reason='Esta acción preparada no puede interrumpirse.'
                elif aid in ('velo_contencion','destello_frio'):
                    if not weapon.get('focus'):valid=False;invalid_reason='Necesitas un foco arcano para esta capacidad.'
                elif aid=='velo_espectral':
                    if not weapon.get('focus'):valid=False;invalid_reason='Necesitas un foco arcano para esta capacidad.'
                    elif world.get('encounters',{}).get(f"{state['location']}:{combat['creature']}") not in (None,character.get('id')):
                        valid=False;invalid_reason='El Velo solo protege a quien recibe la respuesta del rival.'
                elif aid=='inspirar_valentia' and state.get('valor_apagado_hasta',0)>self.clock():
                    valid=False;invalid_reason=f"Huiste hace poco. Tu valor vuelve en {math.ceil((state['valor_apagado_hasta']-self.clock())/60)} min."
                elif aid=='borrar_foco':
                    if not context.get('focus_break_possible',True):valid=False;invalid_reason='El entorno no permite romper la línea visual.'
                elif aid=='finta_vacio':
                    if not context.get('feint_possible',True):valid=False;invalid_reason='Este rival no puede responder a una finta.'
                elif aid=='golpe_apertura':
                    if not weapon:valid=False;invalid_reason='Sin un arma activa no puedes ejecutar el golpe.'
                elif aid=='tiro_interrupcion':
                    if not weapon.get('ranged'):valid=False;invalid_reason='Necesitas un arma a distancia para el tiro.'
                    elif not context.get('line_of_fire',True):valid=False;invalid_reason='No tienes línea de tiro despejada.'
                elif aid=='balsamo_campo':
                    if state['hp']>=m.hp_max(state) and state['fatigue']<=0:valid=False;invalid_reason='No tienes heridas ni fatiga que aliviar.'
                disabled=bool(cd) or (not valid)
                reason=f"Recarga: {cd} rondas" if cd else (invalid_reason if not valid else act['description'])
                cooldown_fields={'cooldown':act.get('cooldown',0),'cooldown_remaining':cd} if aid in ('invocar_eco','velo_espectral','inspirar_valentia') else {}
                class_acts.append({'id':aid,'label':act['label'],'description':act['description'],**cooldown_fields,'disabled':disabled,'reason':reason})
            actions=[actions[0]]+class_acts+actions[1:]
            active_numen=m.get_active_numen(state)
            if active_numen:
                numen_cd=combat.get('cooldowns',{}).get('apoyo_numen',0)
                numen_mod=m.NUMENES_MODELS.get(active_numen['model'],{})
                actions.append({'id':'apoyo_numen','label':f"Apoyo de {active_numen['name']} ({numen_mod.get('power_name','Apoyo')})",'description':numen_mod.get('power_desc','Apoyo de tu compañero Númen.'),'disabled':bool(numen_cd),'reason':f"Recarga: {numen_cd} rondas" if numen_cd else numen_mod.get('power_desc','')})
            if combat['creature']=='mordelinde' and room.get('combat_context',{}).get('escape_can_be_opened'):
                actions.insert(0,{'id':'abrir_salida','label':'Dejar libre la salida del Mordelinde'})
            if room['id'].startswith('ilmar_arch_'):
                tide='baja' if self.ambient(room,world)['time_of_day'] in ('Amanecer','Atardecer') else 'pleamar'
                actions.append({'id':'subir_a_roca','label':'Subir a la roca','disabled':tide!='pleamar','reason':'Evita el siguiente golpe de criaturas nadadoras.' if tide=='pleamar' else 'Esta opción aparece con pleamar.'})
                actions.append({'id':'cavar','label':'Cavar','disabled':tide!='baja','reason':'Encuentras almejas y distraes un momento a cangrejos y cangrejeras.' if tide=='baja' else 'Esta opción aparece con bajamar.'})
            if room.get('combat_context',{}).get('in_boat'):
                actions.extend([
                    {'id':'remar','target':'esquivar','label':'Remar para esquivar','reason':'Cambias de posición para evitar la siguiente respuesta del rival.'},
                    {'id':'remar','target':'acercar','label':'Remar para acercar al rival','reason':'Te colocas más cerca y mejoras la precisión de tu siguiente ataque.'},
                    {'id':'cortar_amarras','label':'Cortar amarras','disabled':not combat.get('boarding'),
                     'reason':'Termina el abordaje y el rival vuelve al agua; no recibes botín.' if combat.get('boarding') else 'Solo sirve cuando el rival ha abordado.'},
                ])
            if combat.get('storm'):
                # «Poner la proa» solo sale si falta firme o hay ola a la vista; nunca delata una ola tapada por el redoble.
                if combat.get('firme',0)<m.FIRME_MAX or combat.get('ola_vista'):
                    again=combat.get('sostuvo_ronda')==combat['round']-1
                    actions.append({'id':'sostener','label':'Poner la proa a la ola','disabled':again,
                                    'reason':'Ya la llevas derecha. Suelta tantito el remo.' if again else 'No atacas esta ronda: la barca vuelve a ir derechita, y si llega una ola tu rival falla más y quien pelea contigo pega a pie firme.'})
                tired=state['fatigue']>=m.STORM_TIRED
                actions.append({'id':'montar_ola','label':'Montar la ola','disabled':tired,
                                'reason':'Estás muy cansado para montar olas: rema despacio o descansa.' if tired else 'Solo sirve cuando llega la ola: la bajas como resbaladilla, esquivas y quedas junto a tu rival.'})
            if 'air' in combat:
                full=combat['air']>=m.AIR_MAX;again=bool(combat.get('surfaced'))
                actions.extend([
                    {'id':'respirar','label':'Subir a respirar','disabled':full or again,
                     'reason':'Tu campana está llena.' if full else 'Acabas de subir; primero baja una ronda.' if again else 'Subes, llenas la campana y bajas otra vez. Nadie golpea esa ronda, pero pierdes el ritmo; un aviso del rival te espera abajo.'},
                    {'id':'agarrarse','label':'Agarrarse al pilar','reason':'No atacas esta ronda. La corriente no te mueve, conservas el ritmo y eres más difícil de alcanzar.'},
                    {'id':'dejarse_llevar','label':'Dejarse llevar','reason':'Solo sirve cuando la corriente empuja: pasas por detrás del rival, lo esquivas y quedas cerca para tu siguiente golpe.'},
                ])
            if combat.get('dark'):
                lights=sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])=='luz_medusa')
                rang=combat.get('campana_ronda')==combat['round']-1;tuned='ilmar_campana_afinada' in state['flags']
                actions.extend([
                    {'id':'escuchar','label':'Escuchar','reason':'No atacas esta ronda: te quedas quieto y ubicas a tu rival por el oído. Mientras lo tengas ubicado ves sus avisos y atinas mejor.'},
                    {'id':'alumbrar','label':'Destapar una luz de medusa','disabled':bool(combat.get('luz')) or not lights,
                     'reason':'Ya hay luz. Guarda esa para después.' if combat.get('luz') else 'Gastas una luz de medusa: hay luz hasta el final del combate y cada criatura reacciona a su modo.' if lights else 'Buscas en la bolsa. No queda ni una luz. Toca escuchar.'},
                    {'id':'tocar_campana','label':'Dar un toque de campana','disabled':rang or not tuned,
                     'reason':'La campana sigue temblando; espera a que se calle.' if rang else 'La ciudad repite el toque y tu rival no sabe dónde estás; tú también pierdes de dónde venía.' if tuned else 'Hace falta una campana afinada en los Pilares.'},
                ])
            if combat.get('dormido'):
                for available in actions:available['disabled']=True;available['reason']='El arrullo te ganó: esta ronda se te va en cabecear.'
            if combat.get('air',1)<=0:
                for available in actions:
                    if available['id']!='respirar':available['disabled']=True;available['reason']='Primero sube a respirar.'
            if combat.get('intervention'):
                for available in actions:
                    available['disabled']=True;available['reason']='Tu decisión está preparada para esta ronda.'
            return actions
        actions=[{'id':'mirar','label':'Mirar'},{'id':'observar','label':'Observar'}]
        if (self.content.regions[room['region']].get('search') and room['kind'] in ('road','wilderness','landmark') and not room.get('safe',False)) or room.get('hallazgos'):
            remaining=state.get('searches',{}).get(room['id'],-60)+60-self.clock()
            actions.append({'id':'buscar','label':'Buscar alrededor','disabled':remaining>0,'reason':f'Ya revisaste este lugar. Puedes buscar de nuevo en {int(remaining)+1} s.' if remaining>0 else 'Revisar suelo, refugios y objetos que hayan quedado en el camino.'})
        for attribute,value in (state.get('attributes') or {}).items():
            cost=1 if value<20 else 2 if value<35 else 3 if value<45 else 4 if value<60 else 5
            if state.get('pa',0)>=cost:actions.append({'id':'atributo','target':attribute,'label':f'Mejorar {attribute} · {cost} PA','confirmation':f'Aumentar {attribute} de {value} a {value+1} por {cost} PA. No podrás deshacerlo.'})
        actions += [{'id':'examinar','target':key,'label':f"Examinar {key.replace('_', ' ')}"} for key,value in room.get('examine',{}).items() if not isinstance(value,dict) or self.allowed(value,state,world)]
        actions += [{'id':'mirar_direccion','target':direction,'label':f'Mirar hacia el {direction}'} for direction in room.get('look',{}) if direction in room.get('exits',{})]
        if room['region']=='ilmar':actions.extend([{'id':'marea','label':'Consultar marea'},{'id':'escuchar','label':'Escuchar'}])
        for direction,destination in room.get('exits',{}).items():
            gate=room.get('exit_requirements',{}).get(direction,{})
            tide_closed=bool(gate.get('requires_tide') and not self.allowed(gate,state,world))
            _,origin=self.region_for(character['species'])
            # 'strict' gates (species shortcuts, story curtains) never open just because both ends are already known.
            gate_open=(destination==origin['settlement'] or (destination in state['visited'] and not gate.get('strict')) or state.get('tester_enabled') is True or self.allowed(gate,state,world))
            actions.append({'id':'mover','target':direction,'label':f"{direction.capitalize()} · {self.content.rooms[destination]['name'] if destination in state['visited'] else 'Salida por explorar'}",'disabled':not gate_open or tide_closed,'reason':('El agua cubre el banco; vuelve con la marea baja o busca una barca.' if tide_closed else gate.get('text','Solicita permiso antes de entrar.') if not gate_open else '')})
        _,region=self.region_for(character['species'])
        if state['location']==region['settlement']:actions.append({'id':'mover','target':'hogar','label':'Regresar a tu hogar'})
        if room.get('safe',room['kind'] in ('home','settlement','interior')):
            rested=state.copy();healing=m.rest(rested);relief=state['fatigue']-rested['fatigue']
            changes=([f'+{healing:g} vida'] if healing>0 else [])+([f'−{relief:g} fatiga'] if relief>0 else [])
            reason='' if changes else ('Ya estás sin fatiga y con toda tu vitalidad.' if state['hp']>=m.hp_max(state) else 'El descanso ya no recupera más vida. Puedes usar una provisión o buscar cuidados.')
            actions.append({'id':'descansar','label':'Descansar'+(' · '+' · '.join(changes) if changes else ''),'disabled':not changes,'reason':reason})
        for npc in self.people(room,state,world,self.ambient(room,world)):
            actions += [{'id':'hablar','target':npc['id'],'topic':topic,'label':f"{npc['name']} · {value.get('label',topic) if isinstance(value,dict) else topic}"} for topic,value in npc.get('topics',{}).items() if not isinstance(value,dict) or self.allowed(value,state,world)]
        for item in room.get('actions',[]):
            if self.allowed(item,state,world):
                choice={'id':item['id'],'label':item['label']}
                if item.get('requires_party_action'):
                    now=self.clock();presence=world.get('presence',{})
                    together=isinstance(presence,dict) and any(
                        isinstance(entry,dict) and str(cid)!=str(character['id'])
                        and entry.get('room')==state['location'] and now-entry.get('at',0)<=30
                        for cid,entry in presence.items())
                    if not together:
                        choice.update(disabled=True,reason='Necesitas que otro jugador esté contigo en esta sala para hacerlo.')
                actions.append(choice)
        forge_present=bool(room.get('forge_service') and any(n['id']==room['forge_service'] for n in self.people(room,state,world,self.ambient(room,world))))
        if forge_present and room.get('id') == 'cumbres_forja_primer_aliento':
            actions.append({'id':'recetas','label':'Listar recetas de la Forja'})
            for recipe_id,recipe in self.content.forge_recipes.items():
                if self.content.items[recipe['output']].get('class_id') not in (None,character['class_id']):continue
                missing=[]
                for material,quantity in recipe.get('materials',{}).items():
                    owned=sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])==material)
                    if owned<quantity:missing.append(f"{quantity} {self.content.items[material]['name']} (faltan {quantity-owned})")
                seals=recipe['seals'];short=seals-state.get('seals',0)
                reasons=[]
                if short>0:reasons.append(f"faltan {short} sellos")
                if missing:reasons.append('necesitas '+', '.join(missing))
                output=self.content.items[recipe['output']]
                requirements=', '.join(f"{qty} {self.content.items[mid]['name']}" for mid,qty in recipe.get('materials',{}).items())
                actions.append({'id':'forjar','target':recipe_id,'label':f"Forjar {output['name']} · {seals} sellos",
                                'disabled':bool(reasons),'reason':'; '.join(reasons) if reasons else
                                f"Necesitas {seals} sellos, {requirements}. La pieza irá a tu inventario."})
        for item in state['inventory']:
            if item.get('chronicle'):
                actions.append({'id':'examinar_objeto','target':item['id'],'label':f"Examinar {item['name']}"})
        if room.get('id') == 'cumbres_galeria_primer_aliento':
            owned={item.get('catalog_id',item['id']) for item in state['inventory']}
            actions.extend({'id':'examinar_objeto','target':'catalog:'+item_id,'label':'Examinar '+item['name']}
                           for item_id,item in self.content.items.items() if item.get('chronicle') and item_id not in owned)
        for signal in room.get('signals',[]):
            cid=signal['creature']
            if cid in self.content.creatures and self.allowed(signal,state,world) and signal_present(dict(signal,persistent_trace=False),room,world,self.clock()):
                actions.append({'id':'examinar_criatura','target':cid,'label':f"Examinar {self.creature_prose(room,cid)['name']}"})
                creature=self.creature_prose(room,cid)
                if creature.get('combatant_kind')=='human' and f"{state['location']}:{cid}" not in world.get('encounters',{}):
                    npc_topics={(npc['name'],topic) for npc in self.people(room,state,world,self.ambient(room,world)) for topic,value in npc.get('topics',{}).items() if not isinstance(value,dict) or self.allowed(value,state,world)}
                    for topic,text in self.adversary_dialogue(creature).items():
                        if isinstance(text,str) and (creature['name'],topic) not in npc_topics:actions.append({'id':'hablar_adversario','target':cid,'topic':topic,'label':f"Hablar con {creature['name']} · {topic}"})
            if cid in m.PROFILES and (cid in state['bestiary'] or self.content.creatures.get(cid,{}).get('combatant_kind')=='human') and self.allowed(signal,state,world) and signal_present(dict(signal,persistent_trace=False),room,world,self.clock()):actions.append({'id':'evaluar','target':cid,'label':f"Evaluar {self.creature_prose(room,cid)['name']}"})
            key=f"{state['location']}:{cid}"
            if cid in m.PROFILES and cid in self.content.creatures and self.allowed(signal,state,world) and signal_present(dict(signal,persistent_trace=False),room,world,self.clock()) :
                warned=state.get('wildlife_target')==key or key in world.get('encounters',{})
                if m.PROFILES[cid]['category'] in m.AVOIDABLE_CATEGORIES and not warned:
                    actions.append({'id':'acercarse','target':cid,'label':f"Observar de cerca a {self.creature_prose(room,cid)['name']}"})
                else:
                    told=self.content.creatures[cid];name=self.creature_prose(room,cid)['name']
                    # `companion_label` y `combat_label` dan el verbo propio de una criatura; el resto se enfrenta.
                    label=told['companion_label'] if signal.get('companion') and told.get('companion_label') else ('Acompañar contra ' if signal.get('companion') else told.get('combat_label') or ('Insistir en enfrentarte a ' if m.PROFILES[cid]['category'] in m.AVOIDABLE_CATEGORIES else 'Enfrentarte a '))+name
                    actions.append({'id':'combatir','target':cid,'label':label+(f" · nivel {m.scaled(m.PROFILES[cid],signal.get('level'),state['level'])['level']}" if signal.get('level') else '')})
                if m.PROFILES[cid]['category'] in m.AVOIDABLE_CATEGORIES and warned:actions.append({'id':'retirarse','target':cid,'label':self.content.creatures[cid].get('retreat_label','Retirarte antes del enfrentamiento')})
                if (state.get('attributes') or {}).get('voluntad',10)>=11 and not state.get('combat'):actions.append({'id':'calmar','target':cid,'label':f"Calmar a {self.creature_prose(room,cid)['name']}"})
        for qid,q in self.content.quests.items():
            if q.get('accept_room')==state['location']:
                instance=state['quests'].get(qid)
                speaker=self.quest_speaker(q,room,state,world)
                absent=bool(q.get('npc') and not speaker)
                quest_npc=self.content.npcs.get(q.get('npc'),{})
                absence_reason=f"{quest_npc.get('name','Quien ofrece el encargo')} no está aquí ahora. Vuelve cuando esté presente."
                if quest_npc.get('schedule'):absence_reason+=' Su horario aquí es de '+', '.join(quest_npc['schedule'])+'.'
                if instance and instance['status']=='paid' and not q.get('repeatable',qid in ('valdren_recado_forja','valdren_revision_cobertizos','valdren_estado_vado')):continue
                actions.append({'id':'cobrar' if instance and instance['status']=='ready' else 'aceptar','target':qid,'label':('Entregar ' if instance and instance['status']=='ready' else 'Aceptar ')+q['name'],'disabled':absent or bool(instance and (instance['status']=='accepted' or (instance['status']=='paid' and not q.get('repeatable',qid in ('valdren_recado_forja','valdren_revision_cobertizos','valdren_estado_vado'))))),'reason':absence_reason if absent else ('El encargo está en marcha; completa la tarea antes de entregarlo.' if instance and instance['status']=='accepted' else '')})
        for category,item_id in state['equipment'].items():
            if item_id:actions.append({'id':'desequipar','target':category,'label':{'weapon':'Guardar arma','armor':'Quitar armadura','block':'Guardar escudo'}.get(category,'Quitar pieza de '+m.SLOT_NAMES.get(category,category))})
        forge=bool(room.get('forge_service') and any(n['id']==room['forge_service'] for n in self.people(room,state,world,self.ambient(room,world))))
        for item in state['inventory']:
            if forge and item.get('kind')=='weapon' and item.get('activated',True) and item.get('condition','intact')=='intact' and not item.get('honed'):
                actions.append({'id':'afinar','target':item['id'],'label':f"Afinar {item['name']} · 12 sellos · +1 daño",'disabled':bool(room.get('honing_material') and not self.allowed({'requires_items':{room['honing_material']:1}},state,world)),'reason':('Consume 1 '+self.content.items[room['honing_material']]['name']) if room.get('honing_material') else '', 'confirmation':f"Afinar {item['name']}: daño base {item['damage']} → {item['damage']+1}. Coste: 12 sellos"+(' y 1 '+self.content.items[room['honing_material']]['name'] if room.get('honing_material') else '')+'. Sólo una vez por pieza. No activa ni valida Forja.'})
            if forge and item.get('condition')=='damaged_event':actions.append({'id':'reparar','target':item['id'],'label':'Reparar '+item['name']+' · 8 sellos'})
            catalog=self.content.items.get(item.get('catalog_id',item['id']),{})
            if forge and catalog.get('kind')=='weapon' and item['id'] not in state['equipment'].values() and item.get('condition','intact')=='intact' and sum(i.get('quantity',1) for i in state['inventory'] if i.get('kind')=='weapon' and i.get('activated',True) and i.get('condition','intact')=='intact')>1:
                sell_val=item.get('sell_price') if isinstance(item.get('sell_price'),int) else catalog.get('sell_price',0)
                actions.append({'id':'vender','target':item['id'],'label':f"Vender {item['name']} · {sell_val} sellos",'confirmation':f"¿Vender {item['name']} por {sell_val} sellos?"})
            elif forge and catalog.get('kind')=='weapon' and item.get('condition','intact')=='intact':
                actions.append({'id':'vender','target':item['id'],'label':f"Vender {item['name']}",'disabled':True,'reason':'Guárdala primero: no puedes vender el arma que llevas equipada.' if item['id'] in state['equipment'].values() else 'Es tu única arma: consigue otra antes de venderla.'})
            fusion_cat=item.get('catalog_id') or item['id'].split(':')[0]
            fusion_copies=sum(i.get('quantity',1) for i in state['inventory'] if (i.get('catalog_id') or i['id'].split(':')[0])==fusion_cat)
            if forge and item.get('kind') in ('weapon','armor','block') and fusion_copies>=2 and item.get('fusion',0)<3:
                next_lvl=item.get('fusion',0)+1
                req=m.FUSION_REQUIREMENTS.get(next_lvl,{})
                mat_id=item.get('fusion_material') or req.get('material','espina_espinajo')
                qty=item.get('fusion_quantity') or req.get('quantity',5)
                mat_name=self.content.items.get(mat_id,{}).get('name',mat_id)
                where=m.MATERIAL_SOURCES.get(mat_id,'en los caminos y parajes del mundo')
                base_price=catalog.get('price') or (item.get('price') if isinstance(item.get('price'),int) else 40)
                cost=max(5,round(base_price*req.get('rate',0.25)))
                owned_mat=sum(i.get('quantity',1) for i in state['inventory'] if (i.get('catalog_id') or i['id'].split(':')[0])==mat_id and i.get('kind') not in ('weapon','armor','block'))
                smith=self.content.npcs.get(room['forge_service'],{}).get('name','Daro')
                can_afford_seals=state.get('seals',0)>=cost
                can_afford_mat=owned_mat>=qty
                disabled=item.get('condition','intact')!='intact' or not item.get('activated',True) or not can_afford_seals or not can_afford_mat
                if item.get('condition','intact')!='intact':reason='La pieza necesita reparación.'
                elif not item.get('activated',True):reason='La pieza requiere validación de Forja.'
                elif not can_afford_seals:reason=f"{smith} pide {cost} sellos por la fusión. Te faltan {cost-state.get('seals',0)} sellos."
                elif not can_afford_mat:reason=f"{smith} necesita {qty} unidades de {mat_name} ({where}). Te faltan {qty-owned_mat}."
                else:reason=''
                base_name=re.sub(r'\s*\+\d+$','',item['name'])
                confirmation=f"¿Fusionar dos ejemplares para obtener {base_name} +{next_lvl}? Coste: {cost} sellos y {qty} {mat_name}. Uno de los dos objetos se consumirá."
                actions.append({'id':'fusionar','target':item['id'],'label':f"Fusionar {item['name']} · {cost} sellos · +{next_lvl}",'confirmation':confirmation,'disabled':disabled,'reason':reason})
            if item.get('kind') in ('weapon','armor','block','accessory') and item['id'] not in state['equipment'].values():
                wrong_class=item.get('class_id') and item['class_id']!=character['class_id']
                reason='La pieza fue forjada para otra clase.' if wrong_class else 'La pieza necesita reparación.' if item.get('condition','intact')!='intact' else 'La pieza requiere validación de Forja.' if not item.get('activated',True) else ''
                actions.append({'id':'equipar','target':item['id'],'label':'Equipar '+item['name'],'disabled':bool(wrong_class) or item.get('condition','intact')!='intact' or not item.get('activated',True),'reason':reason})
            if item.get('kind')=='consumable':actions.append({'id':'usar','target':item['id'],'label':'Usar '+item['name']})
            if item.get('kind') in ('armor','accessory','consumable') and room.get('buys_gear') and item['id'] not in state['equipment'].values() and isinstance(item.get('sell_price'),int) and any(n['id']==room.get('buyer') for n in self.people(room,state,world,self.ambient(room,world))):actions.append({'id':'vender','target':item['id'],'label':f"Vender {item['name']} · {item['sell_price']} sellos"})
            if item.get('kind')=='material' and room.get('buyer') and ('buy_items' not in room or item.get('catalog_id',item['id']) in room['buy_items']) and isinstance(item.get('sell_price'),int) and 0<item['sell_price']<=60 and any(n['id']==room['buyer'] for n in self.people(room,state,world,self.ambient(room,world))):actions.append({'id':'vender','target':item['id'],'label':f"Vender {item['name']} · {item['sell_price']} sellos"})
        recovery_present=not room.get('recovery_npc') or any(n['id']==room['recovery_npc'] for n in self.people(room,state,world,self.ambient(room,world)))
        if room.get('recovery_service') and recovery_present and room.get('safe',room['kind'] in ('home','settlement','interior')):
            no_effect=state['hp']>=.9*m.hp_max(state) and state['fatigue']==0 and state['wound'] is None and state['rest_budget'] is None
            actions.append({'id':'recuperacion','label':'Servicio de recuperación · 18 sellos','disabled':no_effect,'reason':'No necesitas atención ahora.' if no_effect else ''})
        for item_id in room.get('shop',[]):
            item=self.content.items.get(item_id)
            if item and 'price' in item and (not room.get('forge_service') or forge):
                details=[]
                if item.get('kind')=='weapon':
                    details.append(f"daño base {item['damage']}")
                    for key,value in item.get('bonus',{}).items():details.append(f"+{value} {key.replace('dano','daño').replace('precision','precisión')}")
                    if item.get('ranged'):details.append('a distancia')
                    if item.get('focus'):details.append('foco arcano')
                    if item.get('block'):details.append('permite bloquear')
                    active=next((piece for piece in state['inventory'] if piece['id']==state['equipment'].get('weapon')),None)
                    reference=f" Tu arma activa tiene {active['damage']} de daño base." if active else ' No llevas un arma activa.'
                    explanation='Va a tu mochila; debes equiparla para usarla.'+reference
                elif item.get('kind')=='armor':
                    details.append(f"{m.SLOT_NAMES.get(item.get('slot','torso'))} · −{round(item['armor_reduction']*100)}% daño recibido")
                    explanation=item.get('description','Protege una parte del cuerpo.')
                elif item.get('kind')=='accessory':
                    details.append(m.SLOT_NAMES.get(item.get('slot'),'')+' · '+', '.join(f"+{v} {k.replace('dano','daño').replace('precision','precisión')}" for k,v in item.get('bonus',{}).items()))
                    explanation=item.get('description','')
                elif item.get('effect')=='potion':
                    details.append(', '.join(x for x in (f"+{round(item.get('heal',0)*100)}% vida" if item.get('heal') else '',f"−{item['fatigue']} fatiga" if item.get('fatigue') else '','alivia heridas' if item.get('wound_steps') else '') if x))
                    explanation='Puedes usarla también en mitad de un combate.'
                elif item.get('effect')=='basic_provision':
                    # Same capped recovery as usar; no change to its price or effect.
                    details.append(f"recupera hasta {.18*m.hp_max(state):g} vida; reduce hasta 20 fatiga")
                    explanation='Recuperación limitada por tu vida máxima y fatiga actual. No trata heridas.'
                else:
                    explanation=item.get('description','Va a tu mochila.')
                suffix=' · '+' · '.join(details) if details else ''
                price=self.purchase_price(item,world)
                actions.append({'id':'comprar','target':item_id,'label':f"Comprar {item['name']} · {price} sellos{suffix}",'reason':explanation})
        # Shop sections: the client groups purchases and sales by what kind of thing they are.
        for choice in actions:
            if choice['id'] not in ('comprar','vender'):continue
            item=self.content.items.get(choice['target']) if choice['id']=='comprar' else next((i for i in state['inventory'] if i['id']==choice['target']),None)
            kind=(item or {}).get('kind')
            choice['category']={'weapon':'armas','armor':'armaduras','accessory':'joyas','consumable':'pociones','numen_food':'pociones','material':'materiales'}.get(kind,'otros')
            if kind in ('armor','accessory'):choice['slot']=item.get('slot','torso')
        for choice in actions:
            cost=self.purchase_price(self.content.items[choice['target']],world) if choice['id']=='comprar' else {'afinar':12,'reparar':8,'recuperacion':18}.get(choice['id'])
            if cost is None:continue
            choice['cost']=cost
            if state['seals']<cost and not (choice['id']=='recuperacion' and choice.get('disabled')):
                choice.update(disabled=True,reason=f"Te faltan {cost-state['seals']} sellos.")
        active_numen=m.get_active_numen(state)
        if active_numen:
            actions.append({'id':'cuidar_numen','target':active_numen['id'],'label':f"Atender a {active_numen['name']}",'reason':f"Comprobar el estado de {active_numen['name']} y ofrecerle afecto."})
            actions.append({'id':'alimentar_numen','target':active_numen['id'],'label':f"Compartir comida con {active_numen['name']}",'reason':f"Ofrecer un Bocado de Númen a {active_numen['name']}."})
            actions.append({'id':'nombrar_numen','target':active_numen['id'],'label':f"Cambiar nombre de {active_numen['name']}",'reason':f"Darle un nuevo nombre a {active_numen['name']}."})
        numenes_data=state.get('numenes',{})
        bonded=numenes_data.get('bonded',[])
        food_price=self.content.items.get('bocado_numen',{}).get('price',2)
        remote_feed_cost=food_price+2
        if room.get('kind')=='home':
            for b in bonded:
                if b['id']!=numenes_data.get('active'):
                    actions.append({'id':'activar_numen','target':b['id'],'label':f"Viajar con {b['name']}",'reason':f"Elegir a {b['name']} ({m.NUMENES_MODELS.get(b['model'],{}).get('species_name','Númen')}) como tu acompañante de viaje."})
                    actions.append({'id':'nombrar_numen','target':b['id'],'label':f"Cambiar nombre de {b['name']}",'reason':f"Darle un nuevo nombre a {b['name']}."})
                    feed_dis=state.get('seals',0)<remote_feed_cost
                    feed_rsn=f"Te faltan {remote_feed_cost-state.get('seals',0)} sellos para enviar comida." if feed_dis else f"Pagar {remote_feed_cost} sellos (comida y mensajero) para alimentar a {b['name']} en casa."
                    actions.append({'id':'alimentar_lejos','target':b['id'],'label':f"Enviar comida a {b['name']} · {remote_feed_cost} sellos",'cost':remote_feed_cost,'disabled':feed_dis,'reason':feed_rsn})
                else:
                    actions.append({'id':'descansar_numen','target':b['id'],'label':f"Dejar a {b['name']} descansando en casa",'reason':'Dejar a tu compañero descansando al abrigo de tu hogar.'})
        else:
            for b in bonded:
                if b['id']!=numenes_data.get('active'):
                    call_cost=15
                    call_dis=state.get('seals',0)<call_cost
                    call_rsn=f"Te faltan {call_cost-state.get('seals',0)} sellos para pagar al mensajero." if call_dis else f"Pagar 15 sellos a un mensajero para que traiga a {b['name']} hasta aquí."
                    actions.append({'id':'traer_numen','target':b['id'],'label':f"Llamar a {b['name']} · {call_cost} sellos",'cost':call_cost,'disabled':call_dis,'reason':call_rsn})
                    feed_dis=state.get('seals',0)<remote_feed_cost
                    feed_rsn=f"Te faltan {remote_feed_cost-state.get('seals',0)} sellos para enviar comida." if feed_dis else f"Pagar {remote_feed_cost} sellos (comida y mensajero) para alimentar a {b['name']} en casa."
                    actions.append({'id':'alimentar_lejos','target':b['id'],'label':f"Enviar comida a {b['name']} · {remote_feed_cost} sellos",'cost':remote_feed_cost,'disabled':feed_dis,'reason':feed_rsn})
                    actions.append({'id':'nombrar_numen','target':b['id'],'label':f"Cambiar nombre de {b['name']}",'reason':f"Darle un nuevo nombre a {b['name']}."})
        mod=next((v for v in m.NUMENES_MODELS.values() if v['room']==room['id']),None)
        if mod:
            already_bonded=any(b.get('model')==mod['id'] for b in state.get('numenes',{}).get('bonded',[]))
            if not already_bonded:
                encs=state.setdefault('numenes',{}).setdefault('encounters',{})
                enc=encs.setdefault(mod['id'],{'stage':0,'rejected':False})
                stage=enc.get('stage',0)
                rejected=enc.get('rejected',False)
                if rejected:
                    actions.append({'id':'calmar_numen','target':mod['id'],'label':'Aguardar con respeto a que el animal recupere la calma','reason':'Esperar en silencio a que la criatura pierda la tensión.'})
                elif stage==0:
                    actions.append({'id':'observar_numen','target':mod['id'],'label':f"Observar con calma al animal ({mod['base']})",'reason':'Guardar distancia y observar con atención sus movimientos.'})
                elif stage==1:
                    actions.append({'id':'aproximar_numen','target':mod['id'],'label':mod['step1']['label'],'reason':'Demostrar paciencia y comprensión de su espacio.'})
                    actions.append({'id':'forzar_numen','target':mod['id'],'label':mod['unfavorable']['label'],'reason':'Intentar un acercamiento brusco.'})
                elif stage==2:
                    actions.append({'id':'confiar_numen','target':mod['id'],'label':mod['step2']['label'],'reason':'Consolidar la cercanía respetando su ritmo.'})
                    actions.append({'id':'forzar_numen','target':mod['id'],'label':mod['unfavorable']['label'],'reason':'Intentar forzar la situación.'})
                elif stage>=3:
                    bonded_count=len(state.get('numenes',{}).get('bonded',[]))
                    disabled=bonded_count>=m.MAX_BONDED_NUMENES
                    reason=f'Ya has alcanzado el límite de {m.MAX_BONDED_NUMENES} Númenes vinculados (R06).' if disabled else 'El animal ha aceptado tu compañía por voluntad propia.'
                    actions.append({'id':'vincular_numen','target':mod['id'],'label':'Aceptar el vínculo y darle nombre','disabled':disabled,'reason':reason})
        if not combat:
            fishing=self.content.fishing.get(room['id'])
            if fishing:
                now=self.clock();last=state.get('fishing',{}).get(room['id'],0)
                stock=world.get('fishing_stock',{}).get(room['id'],0)
                disabled=state.get('fatigue',0)>=70 or last+120>now or stock>now
                reason=('Necesitas descansar antes de mantener el sedal.' if state.get('fatigue',0)>=70 else
                        'El cardumen volverá a este tramo más tarde.' if stock>now else
                        'Espera un poco antes de volver a lanzar el sedal.' if last+120>now else '')
                actions.append({'id':'pescar','label':'Pescar','disabled':disabled,'reason':reason})
            station=self.content.crafting_stations.get(room['id'],{}).get('npc')
            present={npc['id'] for npc in self.people(room,state,world,self.ambient(room,world))}
            if station and station in present:
                actions.append({'id':'recetas','label':'Listar recetas'})
                for recipe_id,recipe in self.content.recipes.items():
                    missing=any(sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])==item_id)<qty
                                for item_id,qty in recipe['materials'].items())
                    actions.append({'id':'fabricar','target':recipe_id,'label':f"Fabricar {recipe['name']}",
                                    'disabled':state.get('seals',0)<recipe['seals'] or missing,
                                    'reason':f"Necesitas {recipe['seals']} sellos y los materiales de la receta."})
        story_ids={item['id'] for item in room.get('actions',[])}
        numen_prio={'observar_numen','aproximar_numen','confiar_numen','calmar_numen','vincular_numen','cuidar_numen','alimentar_numen','nombrar_numen','activar_numen','descansar_numen','apoyo_numen','traer_numen','alimentar_lejos'}
        for action in actions:
            if action['id'] in ('traer_numen','alimentar_lejos','nombrar_numen','activar_numen'):
                action['menu']='companion'
        actions.sort(key=lambda action:2 if action.get('menu')=='companion' else 0 if action['id'] in story_ids or action['id'] in ('cobrar','examinar_criatura','buscar','combatir','acercarse','retirarse','calmar') or action['id'] in numen_prio else 1)
        return actions

    def exit_summary(self,character,state,choices):
        learned=self.known_neighbors(character,state).get(state['location'],{})
        labels=[]
        for choice in choices:
            if choice['id']!='mover':continue
            direction=choice['target']
            rid=learned.get(direction)
            name='Hogar' if rid==state['home'] else self.content.rooms.get(rid,{}).get('name')
            labels.append(direction+(f" ({name})" if name else ''))
        return 'Salidas: '+(', '.join(labels) or 'ninguna disponible')+'.'

    def parse_intent(self,character,world,intent):
        if intent.get('id')=='decir':return intent
        if 'text' not in intent:return intent
        text=intent['text']
        if not isinstance(text,str) or not 1<=len(text.strip())<=300:raise RuleError('Escribe una acción breve del lugar.')
        def normalize(value):
            value=''.join(c for c in unicodedata.normalize('NFKD',str(value)) if not unicodedata.combining(c)).casefold().replace('_', ' ')
            return ' '.join(re.sub(r'[^\w\s]',' ',value).split())
        if text.strip().casefold().startswith('decir '):return {'id':'decir','text':text.strip()[6:]}
        typed=normalize(text);state=character['state'];room=self.room(character,world);matches=[]
        if typed in ('estado','diario','mapa','encargos'):return {'id':typed}
        if typed.startswith('enfrentarte a '):typed='combatir '+typed.removeprefix('enfrentarte a ')
        if typed in ('marea','mirar marea'):return {'id':'marea'}
        if typed in ('escuchar','oir'):return {'id':'escuchar'}
        if typed in ('recetas','lista de recetas','listar recetas'):
            return {'id':'recetas'}
        if typed in ('mira','mirar','l') or strip_articles(typed) in ('mira','mirar'):typed='mirar'
        elif typed.startswith('mira '):typed='mirar '+typed[5:]
        elif typed.startswith('l '):typed='mirar '+typed[2:]
        elif typed in ('i','inv','inventario') or strip_articles(typed) in ('i','inv','inventario'):return {'id':'inventario'}
        elif typed=='ayuda' or typed.startswith('ayuda '):
            topic=typed[6:].strip() if typed.startswith('ayuda ') else ''
            if topic in ('temas','todo'):topic='*'
            if topic:
                aliases={'movimiento':'moverse','mover':'moverse','viajar':'moverse','numenes':'numen','compañero':'numen','companero':'numen','encargo':'encargos','hermano':'hermano','social':'hermano'}
                topic=aliases.get(topic,topic)
                if topic!='*' and topic not in self.HELP_TOPICS:raise RuleError('Temas de ayuda: moverse, hablar, combatir, Númen, encargos, hermano, forja, mapa, descansar.')
            return {'id':'ayuda','target':topic}
        elif typed.startswith('ir a '):
            return {'id':'speedwalk','target':typed[5:].strip()}
        elif (len(typed.split())>1 or typed[:1].isdigit()) and re.fullmatch(r'(?:\d*[nsewo]|\d*(?:norte|sur|este|oeste|arriba|abajo|salir|hogar))(?:\s+\d*[nsewo]|\s+\d*(?:norte|sur|este|oeste|arriba|abajo|salir|hogar))*',typed):
            steps=[]
            for token in typed.split():
                match=re.fullmatch(r'(\d*)(n|s|e|o|w|norte|sur|este|oeste|arriba|abajo|salir|hogar)',token)
                count=int(match.group(1) or 1);direction=match.group(2)
                direction={'n':'norte','s':'sur','e':'este','o':'oeste','w':'oeste'}.get(direction,direction)
                if count<1 or count>20 or len(steps)+count>30:raise RuleError('Ese recorrido es demasiado largo; prueba hasta 30 pasos.')
                steps.extend([direction]*count)
            return {'id':'speedwalk','steps':steps}
        elif typed=='x':typed='examinar'
        elif typed.startswith('x '):typed='examinar '+typed[2:].strip()
        choices=self.actions(character,world)
        direction=typed.removeprefix('ir ').removeprefix('mover ')
        direction={'n':'norte','s':'sur','e':'este','o':'oeste','w':'oeste','ar':'arriba','ab':'abajo'}.get(direction,direction)
        if not state['combat'] and direction in ('norte','sur','este','oeste','arriba','abajo'):
            if not any(a['id']=='mover' and a.get('target')==direction for a in choices):
                raise RuleError(f"No hay camino {'hacia' if direction in ('arriba','abajo') else 'al'} {direction}. "+self.exit_summary(character,state,choices),409)
        if typed.isdigit():
            idx=int(typed)-1
            if 0<=idx<len(choices):
                matches.append(choices[idx])
        raw_clean=text.strip()
        for prefix in ('vincular numen ','vincular ','adoptar '):
            if raw_clean.casefold().startswith(prefix):
                v_choice=next((c for c in choices if c['id']=='vincular_numen'),None)
                if v_choice:
                    if v_choice.get('disabled'):raise RuleError(v_choice.get('reason') or 'Esa decisión todavía no está disponible.',409)
                    return {'id':'vincular_numen','target':v_choice.get('target'),'name':raw_clean[len(prefix):]}
        for prefix in ('nombrar numen ','renombrar numen ','nombrar ','renombrar '):
            if raw_clean.casefold().startswith(prefix):
                n_choice=next((c for c in choices if c['id']=='nombrar_numen'),None)
                if n_choice:
                    return {'id':'nombrar_numen','target':n_choice.get('target'),'name':raw_clean[len(prefix):]}
        for npc in self.people(room,state,world,self.ambient(room,world)) if not state['combat'] else []:
            if typed in {normalize(prefix+' '+npc['name']) for prefix in ('hablar','hablar con','conversar con')} or strip_articles(typed) in {strip_articles(normalize(prefix+' '+npc['name'])) for prefix in ('hablar','hablar con','conversar con')}:
                return {'id':'saludar','target':npc['id']}
        if not state['combat'] and typed.startswith(('hablar ','conversar con ')):
            name=typed.removeprefix('hablar ').removeprefix('conversar ').removeprefix('con ')
            people=[n for n in self.people(room,state,world,self.ambient(room,world))
                    if set(name.split()) <= set(normalize(n['name']).split())]
            if len(people)==1:return {'id':'saludar','target':people[0]['id']}
        partial=[];by_alias={}
        words=strip_articles(typed).split()
        candidate_map={'mirar':'mirar','inventario':'inventario','ayuda':'ayuda'}
        for choice in choices:
            id=choice['id'];target=choice.get('target');aliases={normalize(choice['label'])}
            if target is None:aliases.add(normalize(id))
            if id=='mover':
                aliases.update(normalize(v) for v in (target,'ir '+target,'mover '+target))
                if target=='hogar':aliases.update(('volver a casa','volver al hogar','casa'))
                short={'norte':'n','sur':'s','este':'e','oeste':'o','arriba':'ar','abajo':'ab'}
                if target in short:aliases.add(short[target])
                if target=='oeste':aliases.add('w')
            elif id=='descansar':aliases.add('descansar')
            elif id=='examinar':
                aliases.add(normalize('examinar '+target))
                aliases.add(normalize('x '+target))
            elif id=='mirar_direccion':aliases.update(normalize(v) for v in ('mirar '+target,'mirar al '+target,'mirar hacia el '+target))
            elif id=='remar':aliases.add(normalize('remar '+target))
            elif id=='hablar':
                npc=self.content.npcs.get(target,{})
                for prefix in ('hablar','hablar con','conversar con'):
                    aliases.add(normalize(prefix+' '+npc.get('name',target)+' '+choice['topic']))
            elif id=='hablar_adversario':
                creature=self.creature_prose(room,target)
                aliases.add(normalize('hablar con '+creature['name']+' '+choice['topic']))
                aliases.add(normalize('hablar '+creature['name']+' '+choice['topic']))
            elif id=='defender':aliases.add(normalize(target))
            elif id in ('equipar','usar','comprar','vender','reparar','afinar','fusionar'):
                item=self.content.items.get(target) or next((i for i in state['inventory'] if i['id']==target),{})
                aliases.add(normalize(id+' '+item.get('name',target)))
                base_name=re.sub(r'\s*\+\d+$','',item.get('name',target))
                if base_name!=item.get('name',target):aliases.add(normalize(id+' '+base_name))
                cat=item.get('catalog_id') or str(item.get('id',target)).split(':')[0]
                aliases.add(normalize(id+' '+cat))
            elif id=='examinar_objeto':
                item=(self.content.items.get(target[8:]) if target.startswith('catalog:') else next((i for i in state['inventory'] if i['id']==target),{})) or {}
                aliases.update((normalize('examinar '+item.get('name',target)),normalize('x '+item.get('name',target))))
            elif id=='fabricar':
                recipe=self.content.recipes.get(target,{})
                aliases.update((normalize('fabricar '+recipe.get('name',target)),normalize('fabricar '+target)))
            elif id=='forjar':
                recipe=self.content.forge_recipes.get(target,{})
                item=self.content.items.get(recipe.get('output'),{})
                aliases.update((normalize('forjar '+item.get('name',target)),normalize('forjar '+target)))
            elif id in ('combatir','evaluar','acercarse','retirarse','examinar_criatura','calmar'):
                creature=self.creature_prose(room,target)
                aliases.add(normalize(id+' '+creature.get('name',target)))
                if id=='calmar':
                    aliases.add(normalize('calmar'))
                    aliases.add(normalize('tranquilizar '+creature.get('name',target)))
                if id=='combatir':aliases.add(normalize('atacar '+creature.get('name',target)))
            elif id in ('cuidar_numen','alimentar_numen','nombrar_numen','activar_numen','descansar_numen','observar_numen','aproximar_numen','confiar_numen','forzar_numen','calmar_numen','vincular_numen','apoyo_numen','traer_numen','alimentar_lejos'):
                aliases.add(normalize(id))
                if id=='cuidar_numen':aliases.update(('cuidar','atender','acariciar','cuidar numen'))
                elif id=='alimentar_numen':aliases.update(('alimentar','dar comida','comida numen','alimentar numen'))
                elif id=='traer_numen':aliases.update(('traer','llamar','llamar numen','traer numen'))
                elif id=='alimentar_lejos':aliases.update(('enviar comida','alimentar lejos','alimentar a distancia','enviar comida numen'))
                elif id=='nombrar_numen':aliases.update(('nombrar','renombrar','cambiar nombre','nombrar numen','renombrar numen'))
                elif id=='apoyo_numen':aliases.update(('apoyo','apoyo numen','companero'))
                elif id=='vincular_numen':aliases.update(('vincular','vincular numen','adoptar'))
            all_aliases=set(aliases)
            for a in aliases:
                stripped=strip_articles(a)
                if stripped:all_aliases.add(stripped)
            for a in all_aliases:
                by_alias.setdefault(a,[]).append(choice)
                if not choice.get('disabled'):candidate_map[a]=a
            if len(words)>1 and any(a.startswith(words[0]+' ') and set(words[1:])<=set(a.split()[1:]) for a in all_aliases):
                partial.append(choice)
            if typed in all_aliases or strip_articles(typed) in all_aliases:matches.append(choice)
        for authored in room.get('actions',[]):
            lbl=normalize(authored['label'])
            candidate_map[lbl]=lbl
            candidate_map[strip_articles(lbl)]=strip_articles(lbl)
        if not matches and not state['combat']:
            def keywords(value):return set(normalize(value).split())-{'a','al','la','las','el','los','de','del','en','con','y','un','una'}
            words=keywords(typed)
            for authored in room.get('actions',[]):
                label=keywords(authored['label'])
                water=typed=='nadar' and bool(label&{'nadar','agua','sumergirse'})
                typed_first=strip_articles(typed).split()[0] if strip_articles(typed).split() else ''
                auth_first=strip_articles(normalize(authored['label'])).split()[0] if strip_articles(normalize(authored['label'])).split() else ''
                if not ((words and words.issubset(label) and typed_first==auth_first) or water):continue
                without_species={k:v for k,v in authored.items() if k not in ('requires_species','requires_attribute','requires_attributes')}
                if not self.allowed(without_species,state,world):continue
                if not self.allowed(authored,state,world):
                    if authored.get('requires_species'):
                        raise RuleError('Tu especie no puede realizar esa acción. Requiere: '+', '.join(authored['requires_species'])+'.',409)
                    if authored.get('requires_attribute') or authored.get('requires_attributes'):
                        req=authored.get('requires_attribute') or authored.get('requires_attributes')
                        desc=', '.join(f"{k} {v}" for k,v in req.items())
                        raise RuleError(f'Requiere mayor formación: {desc}.',409)
                matches.append({'id':authored['id']})
        if matches:partial=[]
        else:matches=partial
        if not matches and len(typed)>=5:
            # Several aliases can describe one action. Never guess a purchase or a decision.
            near=difflib.get_close_matches(typed,by_alias,n=max(1,len(by_alias)),cutoff=.8)
            possible=[choice for alias in near for choice in by_alias[alias]]
            if possible and all(choice==possible[0] for choice in possible):
                if possible[0]['id'] in ('mirar','observar','examinar','examinar_objeto','examinar_criatura','evaluar','buscar','descansar'):
                    matches=[possible[0]]
        if len(matches)>1 and len({(m['id'],str(m.get('target','')).split(':')[0]) for m in matches})==1 and matches[0]['id'] in ('vender','fusionar'):
            matches=[matches[0]]
        if len(matches)!=1:
            priority={'cobrar':0,'forjar':1,'acercarse':3,'examinar_criatura':3,'saludar':4,'hablar':4,'combatir':4,'examinar':5,'mover':6}
            priority.update({a['id']:2 for a in room.get('actions',[])})
            # A creature or a person in the room comes before the scenery; greeting first, then each topic.
            greetings=[] if state['combat'] else [{'id':'saludar','label':'Hablar con '+npc['name']} for npc in self.people(room,state,world,self.ambient(room,world))]
            local=sorted(greetings+[a for a in choices if not a.get('disabled')],key=lambda a:priority.get(a['id'],7))
            suggestions=[a['label'].replace('_', ' ') for a in local[:3]]
            if len(matches)>1:
                options=' · '.join(dict.fromkeys(a.get('label',a['id']) for a in matches))
                raise RuleError('Hay varias opciones. Elige una de estas: '+options+'.',409)
            close=difflib.get_close_matches(typed,list(candidate_map.keys()),n=1,cutoff=0.6)
            if not close and strip_articles(typed)!=typed:
                close=difflib.get_close_matches(strip_articles(typed),list(candidate_map.keys()),n=1,cutoff=0.6)
            if close:
                sugg=candidate_map[close[0]]
                raise RuleError(f"No entiendo esas palabras. ¿Quisiste decir {sugg}? Puedes probar: {'; '.join(suggestions)}.",409)
            raise RuleError('No entiendo esas palabras. Puedes probar: '+'; '.join(suggestions)+'.',409)
        choice=matches[0]
        if choice.get('disabled'):raise RuleError(choice.get('reason') or 'Esa decisión todavía no está disponible.',409)
        result={key:choice[key] for key in ('id','target','topic') if key in choice}
        if intent.get('confirmed'):result['confirmed']=True
        if intent.get('name'):result['name']=intent['name']
        return result

    def advance_levels(self,state,character=None):
        while state['level']<100 and state['xp']>=m.xp_next(state['level']):
            old_max=m.hp_max(state);state['xp']-=m.xp_next(state['level']);state['level']+=1;state['pa']=state.get('pa',0)+2;state['hp']=min(m.hp_max(state),state['hp']+m.hp_max(state)-old_max)
            if state['level']%5==0:state['pp']+=1
            state['events'].append(event('reward',f"Alcanzas nivel {state['level']}. Dispones de puntos de atributo para decidir tu formación."))
            if character and state['level'] % 5 == 0:
                felicitaciones.record(character, f"nivel:{state['level']}", f"Alcanzó el nivel {state['level']}", self.clock())

    def exploration_facts(self,state):
        """Stable personal achievements; shared flags alone never confer credit."""
        facts={}
        def add(source,key,reason):facts[source+':'+key]=(source,reason)
        flags=set(state.get('flags',[]))
        personal=flags|{f.removeprefix('participated:') for f in flags if f.startswith('participated:')}
        for rid in state.get('visited',[]):
            if rid!=state.get('home'):add('room',rid,'nuevo lugar')
        for sid,secret in getattr(self.content,'secrets',{}).items():
            if secret.get('flag') in personal:add('secret',sid,'secreto encontrado')
        for text in state.get('journal',[]):
            add('clue',text,'pista en el diario')
        # The final authored step is the generic story closure contract.
        for sid,story in self.content.stories.items():
            steps=story.get('steps',[])
            if not steps:continue
            last=steps[-1];flag=last.get('flag') if isinstance(last,dict) else last
            if isinstance(flag,str):
                if flag in personal:add('closure',flag,'hilo concluido')
        for flag in personal:
            if re.search(r'(?:hilo|arco).*_(?:completado|concluido|cerrado|resuelto)$',flag):
                add('closure',flag,'hilo concluido')
        for text in state.get('journal',[]):
            if re.match(r'^(?:cierre|conclusión)\b',text,re.I):
                add('closure','journal:'+text,'hilo concluido')
        for qid,instance in state.get('quests',{}).items():
            if instance.get('status') in ('ready','paid'):add('quest',qid,'encargo completado')
        for line in state.get('ledger',[]):
            if line.get('kind')=='errand' and line.get('quest'):add('quest',line['quest'],'encargo completado')
        for cid,entry in state.get('bestiary',{}).items():
            for text in entry.get('behavior',[]):add('behavior',cid+':'+text,'nueva conducta aprendida')
        return facts

    def apply(self,character,world,intent):
        self.sync_dragon_participation(character,world)
        state=character['state']
        before=self.exploration_facts(state)
        region_before=daily_errands.region_for(self,character)
        combat_before=bool(state.get('combat'))
        # Initialize at the first mutation, never on GET or load. Old achievements
        # are receipts, not pending rewards; new achievements still earn XP now.
        self.apply_action(character,world,intent)
        daily_errands.record_action(self,character,intent,region_before,combat_before)
        self.record_social_activity(state,world,intent)
        self.reward_exploration(character,before)
        self.sync_achievements(character,world)

    def record_social_activity(self,state,world,intent):
        """Count successful social actions without storing message text or identities."""
        action=intent.get('id')
        social_actions={'decir','seguir','dejar_seguir','grupo','invitar_grupo','aceptar_grupo',
                        'salir_grupo','dar','susurrar'}
        if action not in social_actions:return
        if action=='decir':
            now=self.clock();room=state.get('location')
            others=[entry for entry in world.get('presence',{}).values()
                    if entry.get('room')==room and now-entry.get('at',0)<30]
            if not others:return
        stats=state.setdefault('social_stats',{})
        stats[action]=stats.get(action,0)+1

    def record_cooperative_activity(self,state):
        stats=state.setdefault('social_stats',{})
        stats['cooperative_battles']=stats.get('cooperative_battles',0)+1

    def sync_achievements(self,character,world):
        state=character['state']
        for achievement in achievement_book.update(state,self.content,world):
            state.setdefault('events',[]).append(event('discovery',
                f"¡Nuevo logro: {achievement['name']}! {achievement['description']}. Medalla cosmética añadida a tu libreta."))

    def reward_exploration(self,character,before):
        state=character['state']
        receipts=state.setdefault('exploration_xp',list(before))
        facts=self.exploration_facts(state)
        new_keys=set(facts)-set(before)-set(receipts)
        flag_closure=any(key.startswith('closure:') and not key.startswith('closure:journal:') for key in new_keys)
        for key,(source,reason) in facts.items():
            if key not in new_keys:continue
            receipts.append(key)
            # A closing journal and its ending flag describe the same transition.
            if flag_closure and key.startswith('closure:journal:'):continue
            gain=m.EXPLORATION_XP[source];state['xp']+=gain
            state['events'].append(event('reward',f'+{gain} experiencia: {reason}'))
            self.advance_levels(state,character)

    def apply_action(self,character,world,intent):
        state=character['state'];room=self.room(character,world);action=intent.get('id');target=intent.get('target')
        now_clock=self.clock();tide_push=None
        if room['region']=='ilmar':
            phase=self.ambient(room,world)['time_of_day'];low=phase in ('Amanecer','Atardecer')
            was_low=state.get('tide_was_low')
            if room.get('tide_low') and was_low is True and not low and room.get('safe_tide_room') in self.content.rooms:
                self.visit(state,room['safe_tide_room']);room=self.room(character,world)
                tide_push='El agua te levanta los pies; nadas tres brazadas hasta la roca segura.'
            state['tide_was_low']=low
        returned_after_hours=(now_clock-state.get('last_active',now_clock))>=4*3600
        if action=='speedwalk':
            self.speedwalk(character,world,intent);return
        if action in ('encargos','estado','diario','mapa'):
            if action=='estado':
                text=(f"Nivel {state['level']} · Vida {state['hp']:.0f}/{m.hp_max(state):.0f} · "
                      f"Fatiga {state['fatigue']:.0f}/100 · {state['seals']} sellos. "+self.FATIGUE_HELP)
            elif action=='diario':
                text='\n'.join(state['journal'][-5:]) or 'Tu diario aún está en blanco.'
            elif action=='mapa':
                text=room['name']+'. '+self.exit_summary(character,state,self.actions(character,world))
            else:
                rows=[]
                for entry in self.quest_entries(state,world):
                    if entry['status']=='paid':continue
                    rows.append(entry['name']+(' · Listo para entregar' if entry['status']=='ready' else ''))
                    rows.extend(('✓ ' if step['done'] else '○ ')+step['label'] for step in entry['steps'])
                text='\n'.join(rows) or 'No tienes encargos pendientes. Pregunta en los pueblos.'
            state['events']=[event('info',text)]
            return
        if action in ('ayuda','inventario'):
            if action=='ayuda':
                if not target:text='\n'.join((
                    '«mirar» describe el lugar. Prueba «examinar cuerdas» en el muelle.',
                    '«buscar» rastrea objetos y huellas a tu alrededor.',
                    '«mapa» muestra las salidas. Usa «ir a Narevia» por rutas conocidas.',
                    '«hablar con Daro» muestra temas de conversación.',
                    '«encargos» muestra los pasos. «diario» recuerda tus últimas pistas.',
                    '«recetas» indica lo que necesitas para «forjar vara» con Sarka.',
                    '«estado» muestra tu fatiga. Prueba «descansar» en casa.',
                    '«evaluar sapo» te prepara. Consulta Rivales para conocer a tus adversarios humanos.'))+('\nBuzón de quejas y mejoras: escribe «buzón» y tu duda, queja o lo que quieras pedir para Vintage Telnet, Senku 2 o Senku VR; Claudi te contesta aquí. «buzón» solo muestra las respuestas.' if social.buzon_open(character) else '')
                else:
                    fichas=list(self.HELP_TOPICS.values()) if target=='*' else [self.HELP_TOPICS[target]]
                    text='\n\n'.join('\n'.join(ficha) for ficha in fichas)
            else:text='Inventario: '+('; '.join(f"{item['name']} ({item.get('quantity',1)})" for item in state['inventory']) or 'vacío')+'.'
            state['events']=[event('info',text)];return
        if action=='recetas':
            if room.get('id')=='cumbres_forja_primer_aliento' and room.get('forge_service') and any(n['id']==room['forge_service'] for n in self.people(room,state,world,self.ambient(room,world))):
                rows=[]
                for recipe in self.content.forge_recipes.values():
                    pieces=[]
                    for material,quantity in recipe['materials'].items():
                        owned=sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])==material)
                        pieces.append(f"{quantity} {self.content.items[material]['name']}"+(f" (faltan {quantity-owned})" if owned<quantity else ''))
                    short=max(0,recipe['seals']-state.get('seals',0))
                    rows.append(f"{self.content.items[recipe['output']]['name']} — {'; '.join(pieces)}; {recipe['seals']} sellos"+(f" (faltan {short})" if short else ''))
                state['events']=[event('info','Recetas de la Forja:\n'+'\n'.join(rows))];return
            station=self.content.crafting_stations.get(room['id'],{}).get('npc')
            present={npc['id'] for npc in self.people(room,state,world,self.ambient(room,world))}
            if not station or station not in present:raise RuleError('Aquí no hay un taller disponible.',409)
            rows=[]
            for recipe in self.content.recipes.values():
                materials=', '.join(f"{quantity} {self.content.items[item]['name']}" for item,quantity in recipe['materials'].items())
                rows.append(f"fabricar {recipe['name']} — {materials} y {recipe['seals']} sellos")
            state['events']=[event('info','Recetas disponibles:\n'+'\n'.join(rows))];return
        if action=='forjar':
            if room.get('id')!='cumbres_forja_primer_aliento' or not (room.get('forge_service') and any(n['id']==room['forge_service'] for n in self.people(room,state,world,self.ambient(room,world)))):
                raise RuleError('La Maestra Sarka debe estar presente en la Forja del Primer Aliento.',409)
            recipe=self.content.forge_recipes.get(target)
            if not recipe:raise RuleError('No existe esa receta de la Forja.',404)
            item=self.content.items[recipe['output']]
            if item.get('class_id') not in (None,character['class_id']):raise RuleError('Esa pieza se forja para otra clase.',409)
            missing=[]
            for material,quantity in recipe.get('materials',{}).items():
                owned=sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])==material)
                if owned<quantity:missing.append(f"{quantity-owned} {self.content.items[material]['name']}")
            if missing:raise RuleError('Te faltan '+', '.join(missing)+'.',409)
            if state.get('seals',0)<recipe['seals']:raise RuleError(f"Te faltan {recipe['seals']-state.get('seals',0)} sellos.",409)
            for material,quantity in recipe.get('materials',{}).items():
                remaining=quantity
                for stack in list(state['inventory']):
                    if stack.get('catalog_id',stack['id'])!=material:continue
                    take=min(remaining,stack.get('quantity',1));stack['quantity']=stack.get('quantity',1)-take;remaining-=take
                    if stack['quantity']<=0:state['inventory'].remove(stack)
                    if not remaining:break
            state['seals']-=recipe['seals']
            crafted=dict(item,id=recipe['output']+':'+uuid.uuid4().hex,catalog_id=recipe['output'],quantity=1,condition='intact')
            state['inventory'].append(crafted)
            if 'forjado_primer_aliento' not in state.setdefault('flags',[]):state['flags'].append('forjado_primer_aliento')
            state['ledger'].append({'kind':'forge','item':recipe['output'],'amount':-recipe['seals'],'at':self.clock()})
            state['events']=[event('reward',f"La Maestra Sarka forja {item['name']} para ti. Pagas {recipe['seals']} sellos y guardas la pieza en tu inventario.")]
            return
        elif action=='examinar_objeto':
            item=(self.content.items.get(target[8:]) if target.startswith('catalog:') and room.get('id')=='cumbres_galeria_primer_aliento'
                  else next((i for i in state['inventory'] if i['id']==target),None))
            if not item or not item.get('chronicle'):raise RuleError('No encuentras esa pieza en tu inventario.',404)
            state['events']=[event('world',item['chronicle'])]
            return
        if action=='pescar':
            fish=[entry for entry in self.content.fishing.get(room['id'],{}).get('fish',[]) if self.allowed({k:entry[k] for k in ('requires_tide','requires_time') if k in entry},state,world)]
            if state.get('combat') or not fish:raise RuleError('Aquí no puedes pescar.',409)
            now=self.clock();last=state.setdefault('fishing',{}).get(room['id'],0)
            stock=world.setdefault('fishing_stock',{}).get(room['id'],0)
            if state.get('fatigue',0)>=70:raise RuleError('El cansancio de tus brazos pide una pausa antes de pescar.',409)
            if last+120>now:raise RuleError('Espera un poco antes de volver a lanzar el sedal.',409)
            if stock>now:raise RuleError('El agua está tranquila; el cardumen volverá más tarde.',409)
            state['fishing'][room['id']]=now
            state['fatigue']=min(100,state['fatigue']+m.fatigue_cost(state,3))
            roll=self.rng.random()
            if roll<0.5:
                weights=[{'comun':3,'poco_comun':1,'raro':0.5}.get(entry.get('rarity','comun'),1) for entry in fish]
                pick=self.rng.random()*sum(weights);choice=fish[-1]
                for entry,weight in zip(fish,weights):
                    pick-=weight
                    if pick<0:choice=entry;break
                self.add_item(state,choice['item']);world['fishing_stock'][room['id']]=now+900
                name=self.content.items[choice['item']]['name']
                state['events']=[event('discovery',choice.get('text') or f"Entre el agua ves un {name}."),event('action',f"Guardas {name} en la mochila.")]
            elif roll<0.85:
                state['events']=[event('world','El sedal se mueve un instante; el pez se suelta y vuelve al agua.')]
            else:
                state['events']=[event('world','Una silueta cruza entre las plantas, lejos de tu alcance. El agua vuelve a quedar quieta.')]
            return
        if action=='fabricar':
            station=self.content.crafting_stations.get(room['id'],{}).get('npc')
            present={npc['id'] for npc in self.people(room,state,world,self.ambient(room,world))}
            recipe=self.content.recipes.get(target)
            if not station or station not in present:raise RuleError('Aquí no hay un taller disponible.',409)
            if not recipe:raise RuleError('Esa receta no existe.',404)
            if state.get('seals',0)<recipe['seals']:raise RuleError(f"Necesitas {recipe['seals']} sellos para fabricar {recipe['name']}.",409)
            missing=[item for item,qty in recipe['materials'].items() if sum(i.get('quantity',1) for i in state['inventory'] if i.get('catalog_id',i['id'])==item)<qty]
            if missing:raise RuleError('Te faltan materiales para esa receta.',409)
            state['seals']-=recipe['seals']
            self.effects(state,world,{'consume_items':recipe['materials']})
            self.add_item(state,recipe['output'])
            state['ledger'].append({'kind':'craft','recipe':target,'amount':-recipe['seals'],'at':now_clock})
            state['events']=[event('action',f"Con ayuda de {self.content.npcs[station]['name']} fabricas {recipe['name']} y guardas el resultado.")]
            return
        if action=='saludar':
            npc=next((n for n in self.people(room,state,world,self.ambient(room,world)) if n['id']==target),None)
            if not npc or state['combat']:raise RuleError('No puedes conversar con ese personaje ahora.',409)
            topics=[a['topic'] for a in self.actions(character,world) if a['id']=='hablar' and a['target']==target]
            state['events']=[event('npc',npc['name']+': Hola. Temas disponibles: '+(', '.join(topics) or 'ninguno por ahora')+'.')]
            active_numen=m.get_active_numen(state)
            if active_numen:state['events'].append(event('info',m.pick_numen_reaction(active_numen,'hablar',now=now_clock,rng=self.rng)))
            state['last_active']=now_clock;m.sync_numenes(state,now_clock);return
        known_before=set(state['bestiary'])
        candidates=self.actions(character,world)
        if action=='decir':
            text=intent.get('text','')
            if not isinstance(text,str) or not 1<=len(text.strip())<=500:raise RuleError('Escribe un mensaje local de 1–500 caracteres.')
            now=self.clock();presence=world.setdefault('presence',{})
            recipients=[int(key) for key,value in presence.items() if value['room']==state['location'] and now-value['at']<30]
            if character['id'] not in recipients:recipients.append(character['id'])
            message={'id':world.get('chat_sequence',0)+1,'sender_id':character['id'],'sender':character['name'],'text':text.strip(),'at':now,'room':state['location'],'recipients':recipients}
            world['chat_sequence']=message['id'];world.setdefault('chat',[]).append(message)
            state['events']=[event('chat','Envías tu mensaje a quienes están aquí.')];return
        if state['combat'] and action=='capacidad':
            action=m.CLASSES[character['class_id']]['signature_id']
        if action=='fusionar':
            if not (room.get('forge_service') and any(n['id']==room['forge_service'] for n in self.people(room,state,world,self.ambient(room,world)))):
                raise RuleError('Solo el herrero puede fusionar piezas en su forja.',409)
            item=next((i for i in state['inventory'] if i['id']==target),None)
            if not item:raise RuleError('No encuentras ese objeto en tu inventario.',404)
            if item.get('kind') not in ('weapon','armor','block'):raise RuleError('Solo se pueden fusionar armas, armaduras o escudos.',409)
            if item.get('fusion',0)>=3:raise RuleError('Esta pieza ya ha alcanzado el nivel máximo de fusión (+3).',409)
            cat=item.get('catalog_id') or item['id'].split(':')[0]
            copies=sum(i.get('quantity',1) for i in state['inventory'] if (i.get('catalog_id') or i['id'].split(':')[0])==cat)
            if copies<2:raise RuleError('Necesitas dos objetos iguales para poder fusionarlos.',409)
        if action=='nombrar_numen':
            try:
                numen=m.rename_numen(state,target,intent.get('name'))
                state['events']=[event('action',f"Ahora tu compañero se llama {numen['name']}.")]
                state['last_active']=now_clock;m.sync_numenes(state,now_clock)
                return
            except ValueError as err:
                raise RuleError(str(err))
        if action=='activar_numen':
            if state.get('combat'):raise RuleError('No puedes cambiar de acompañante en combate.',409)
            # R06: los demás vinculados esperan en el hogar; el cambio de acompañante se hace allí.
            if room.get('kind')!='home':raise RuleError('Solo puedes cambiar de acompañante en tu hogar, donde esperan los demás.',409)
            try:
                target_numen=m.activate_numen(state,target)
                cue=m.pick_numen_reaction(target_numen,'llegar',now=now_clock,rng=self.rng)
                state['events']=[event('action',f"{target_numen['name']} se prepara para acompañarte en tu viaje. {cue}")]
                state['last_active']=now_clock;m.sync_numenes(state,now_clock)
                return
            except ValueError as err:
                raise RuleError(str(err),409)
        if action=='traer_numen':
            if state.get('combat'):raise RuleError('No puedes llamar a un mensajero durante el combate.',409)
            if room.get('kind')=='home':raise RuleError('En tu hogar puedes cambiar de compañero sin costo.',409)
            call_cost=15
            if state.get('seals',0)<call_cost:raise RuleError(f"Te faltan {call_cost-state.get('seals',0)} sellos para pagar al mensajero.",409)
            try:
                numenes=state.setdefault('numenes',{'active':None,'bonded':[],'encounters':{}})
                bonded=numenes.setdefault('bonded',[])
                target_numen=next((n for n in bonded if n['id']==target),None)
                if not target_numen:raise RuleError('No se encontró ese Númen entre tus compañeros vinculados.',404)
                prev_active=m.get_active_numen(state)
                if prev_active and prev_active['id']==target:raise RuleError(f"{target_numen['name']} ya está viajando a tu lado.",409)
                state['seals']-=call_cost
                target_numen=m.activate_numen(state,target)
                cue=m.pick_numen_reaction(target_numen,'llegar',now=now_clock,rng=self.rng)
                if prev_active:
                    msg=f"Un mensajero llega con {target_numen['name']} en un canasto cómodo de viaje. Le pagas {call_cost} sellos, despides con cariño a {prev_active['name']} que vuelve seguro a descansar a casa, y {target_numen['name']} corre a saludarte listo para acompañarte. {cue}"
                else:
                    msg=f"Un mensajero llega con {target_numen['name']} en un canasto cómodo de viaje. Le pagas {call_cost} sellos por el traslado y {target_numen['name']} corre a saludarte feliz listo para acompañarte. {cue}"
                state['events']=[event('action',msg)]
                state['last_active']=now_clock;m.sync_numenes(state,now_clock)
                return
            except ValueError as err:
                raise RuleError(str(err),409)
        if action=='alimentar_lejos':
            if state.get('combat'):raise RuleError('No puedes enviar comida en combate.',409)
            food_price=self.content.items.get('bocado_numen',{}).get('price',2)
            remote_feed_cost=food_price+2
            if state.get('seals',0)<remote_feed_cost:raise RuleError(f"Te faltan {remote_feed_cost-state.get('seals',0)} sellos para enviar comida a casa.",409)
            try:
                state['seals']-=remote_feed_cost
                target_numen,reaction,trust_msg=m.feed_numen_remote(state,target,now_clock)
                msg=f"Pagas {remote_feed_cost} sellos al mensajero (2 del Bocado de Númen y 2 del envío) para que lleve comida fresca a tu casa. {target_numen['name']} recibe su comida con alegría, come con mucho gusto y se acomoda a descansar contento.{trust_msg}"
                state['events']=[event('action',msg)]
                state['last_active']=now_clock;m.sync_numenes(state,now_clock)
                return
            except ValueError as err:
                raise RuleError(str(err),409)
        if action=='descansar_juntos' and not state['combat']:
            active=m.get_active_numen(state)
            if not active:raise RuleError('No tienes un compañero Númen activo a tu lado.',409)
            active.setdefault('care',{})['last_rested']=now_clock
            events_list=[]
            if room.get('safe',room['kind'] in ('home','settlement','interior')):
                before=state['fatigue'];healed=m.rest(state);relief=before-state['fatigue']
                if active.get('model')=='f' and state['fatigue']>0:
                    extra=min(2,state['fatigue']);state['fatigue']=max(0,state['fatigue']-extra);relief+=extra
                changes=([f'recuperas {healed:g} de vida'] if healed>0 else [])+([f'reduces {relief:g} de fatiga'] if relief>0 else [])
                if changes:events_list.append(event('action','Descansas: '+' y '.join(changes)+'.'))
            cue=m.pick_numen_reaction(active,'descansar',now=now_clock,rng=self.rng)
            events_list.append(event('info',cue))
            state['events']=events_list
            state['last_active']=now_clock;m.sync_numenes(state,now_clock)
            return
        candidate=next((a for a in candidates if a['id']==action and (a.get('target')==target or (target is None and action in ('cuidar_numen','alimentar_numen'))) and (a.get('topic') is None or a.get('topic')==intent.get('topic'))),None)
        if not candidate or candidate.get('disabled'):raise RuleError((candidate or {}).get('reason') or 'Esa acción no está disponible en tu situación actual.',409)
        state['events']=[]
        if state['combat'] and action=='cortar_amarras':
            combat=state['combat']
            if not room.get('combat_context',{}).get('in_boat') or not combat.get('boarding'):
                raise RuleError('Solo puedes cortar amarras durante un abordaje en barca.',409)
            self.end_encounter(world,f"{state['location']}:{combat['creature']}")
            state['combat']=None
            state['events']=[event('action','Cortas las amarras del abordaje. El rival vuelve al agua y el combate termina sin botín.')]
            return
        if state['combat']:
            combat=state['combat']
            if combat.get('intervention'):raise RuleError('Ya has decidido tu intervención para esta ronda.',409)
            intervention={'id':action,'target':target}
            if action=='cavar' and room['id'].startswith('ilmar_arch_') and self.ambient(room,world)['time_of_day'] in ('Amanecer','Atardecer') and not combat.get('tide_dig_used'):
                self.add_item(state,'perla_marea');combat['tide_dig_used']=True
            if action=='invocar_eco':
                human_ids={cid for cid,creature in self.content.creatures.items() if creature.get('combatant_kind')=='human'}
                eco=next((e for e in m.ecos(state,human_ids) if e['id']==target),None)
                if not eco:raise RuleError('Ese eco no forma parte de tus victorias.',409)
                intervention['eco']={'id':target,'name':self.content.creatures[target]['name'],'power':eco['power']}
            combat['intervention']=intervention;state['events']=[event('action','Tu decisión queda preparada para la próxima respuesta de tu rival.')]
            return
        if action=='escuchar':
            listen=room.get('listen')
            if 'ilmar_ul_sabe_escuchar' not in state['flags']:
                state['events']=[event('world','Oyes agua. Mucha. Toda revuelta. Hace falta que alguien te enseñe a separar un ruido de otro.')]
            elif listen:
                state['events']=[event('world',listen['text'])];self.effects(state,world,{key:listen[key] for key in ('set_flags','journal') if key in listen})
            else:state['events']=[event('world','Agua, madera y viento. Nada que no conozcas.')]
        elif action=='marea' and room['id'].startswith('ilmar_ojo_'):
            state['events']=[event('world','La vuelta va parejita. Afuera, el agua volvió a la raya de los abuelos.' if 'ilmar_leviatan_despierto' in state['flags'] else 'Aquí la marea no sube ni baja: da la vuelta. Y hoy la da a tirones.')]
        elif action=='marea':
            phase=self.ambient(room,world)['time_of_day'];low=phase in ('Amanecer','Atardecer')
            tide='baja' if low else 'alta'
            next_low='al atardecer' if phase in ('Amanecer','Día') else 'al amanecer' if phase in ('Atardecer','Noche') else 'al amanecer'
            motion='subiendo' if phase in ('Amanecer','Día') else 'bajando'
            accurate='canto_de_marea' in state.get('flags',[])
            suffix=f' La próxima bajamar llegará {next_low}.' if accurate or room['id']=='ilmar_arch_poste_mayor' else ''
            state['events']=[event('world',f'La marea está {tide} y {motion}; el agua respira alrededor de las islas.{suffix}')]
        elif action=='mirar_direccion':
            state['events']=[event('world',room['look'][target])]
        elif action in ('mirar','observar','examinar'):
            if action in ('mirar','observar'):self.observe(state,room,world)
            if action=='observar':
                observations=state.setdefault('observations',{});observations[room['id']]=observations.get(room['id'],0)+1
            if action=='examinar':
                examined=state.setdefault('examined',{}).setdefault(room['id'],[])
                if target not in examined:examined.append(target)
                self.remember_clue(state,room,room.get('examine',{}).get(target))
            state['events']=self.narrative(character,world,action,target)
            if action=='observar':
                state['events'].append(event('action','Observas con atención.'))
                creature_id=next((a['target'] for a in candidates if a['id']=='examinar_criatura' and self.creature_prose(room,a['target']).get('combatant_kind')!='human'),None)
                if creature_id:self.learn_creature_behavior(state,room,creature_id,quiet=True)
        elif action=='buscar':
            self.search(character,world)
        elif action=='examinar_criatura':
            self.observe(state,room,world)
            creature=self.creature_prose(room,target)
            state['events']=[event('world',creature['description'])]
            if creature.get('combatant_kind')!='human':
                state['events'].append(event('discovery',f"{creature['name']} está en tu bestiario."))
                self.learn_creature_behavior(state,room,target)
        elif action=='mover':
            _,region=self.region_for(character['species']);destination=state['home'] if target=='hogar' else room.get('exits',{}).get(target)
            gate=room.get('exit_requirements',{}).get(target,{})
            if gate.get('requires_tide') and not self.allowed(gate,state,world):
                raise RuleError('El agua cubre el banco; vuelve con la marea baja o busca una barca.',409)
            if target=='hogar' and state['location']!=region['settlement']:raise RuleError('Tu hogar no está conectado con este lugar.',409)
            if not destination:raise RuleError('No hay una salida por ahí.')
            crossed=room['id']=='ilmar_arch_banco_largo' and destination=='ilmar_arch_poza_estrellas' and self.ambient(room,world)['time_of_day'] in ('Amanecer','Atardecer')
            self.clear_attention(character,world);self.visit(state,destination);self.encounter(character,world)
            if crossed and 'ilmar_cruzo_banco_largo' not in state.setdefault('flags',[]):state['flags'].append('ilmar_cruzo_banco_largo')
            new_room=self.room(character,world);self.observe(state,new_room,world);state['events']=self.narrative(character,world)
            active=m.get_active_numen(state)
            if active:
                amb=self.ambient(new_room,world)
                cue=m.exploration_cue(active,new_room,now=now_clock,ambient=amb,rng=self.rng)
                if cue and not any(e.get('text')==cue for e in state['events']):
                    state['events'].append(event('info',cue))
        elif action=='descansar':
            before=state['fatigue'];healed=m.rest(state);relief=before-state['fatigue']
            active=m.get_active_numen(state)
            if active:
                active.setdefault('care',{})['last_rested']=self.clock()
                if active.get('model')=='f':
                    extra=2;state['fatigue']=max(0,state['fatigue']-extra);relief+=extra
            changes=([f'recuperas {healed:g} de vida'] if healed>0 else [])+([f'reduces {relief:g} de fatiga'] if relief>0 else [])
            state['events']=[event('action','Descansas: '+' y '.join(changes)+'.')]
            if active:
                state['events'].append(event('info',m.pick_numen_reaction(active,'descansar',now=now_clock,rng=self.rng)))
            if state['hp']<m.hp_max(state) and state['rest_budget'] is not None and state['rest_budget']<=0:state['events'].append(event('info','El descanso ya no recupera más vida. Para recuperarte más puedes usar una provisión o buscar cuidados.'))
        elif action=='hablar':
            npc=next(n for n in self.people(room,state,world,self.ambient(room,world)) if n['id']==target)
            response=npc['topics'][intent['topic']]
            contextual=response!=self.content.npcs[target].get('topics',{}).get(intent['topic'])
            if isinstance(response,dict):
                if not self.allowed(response,state,world):raise RuleError('Esta conversación todavía no está disponible.',409)
                self.effects(state,world,response);response=response['text']
            memories=[('personal:'+flag,v) for flag,v in npc.get('memory',{}).items() if flag in state['flags'] or 'participated:'+flag in state['flags']]
            memories += [('world:'+flag,v) for flag,v in npc.get('world_memory',{}).items() if flag in world['flags']]
            known_residents=state.setdefault('known_residents',[])
            newly_known=target not in known_residents
            if newly_known:known_residents.append(target)
            resident=self.content.npcs[target]
            state['events']=[event('npc',f"{npc['name']}: {response}",**({'portrait':resident['portrait'],'thumbnail':resident['portrait'].replace('.webp','-thumb.webp')} if resident.get('portrait') else {}))]
            if newly_known:state['events'].append(event('info',f"Añades a {npc['name']} a Habitantes."))
            if memories:
                memory,text=memories[-1];recollection={'visit':state['visits'].get(room['id'],0),'memory':memory}
                recalled=state.setdefault('dialogue_memories',{})
                if not contextual and recalled.get(target)!=recollection:state['events'].append(event('discovery',text))
                recalled[target]=recollection
            active=m.get_active_numen(state)
            if active:state['events'].append(event('info',m.pick_numen_reaction(active,'hablar',now=now_clock,rng=self.rng)))
        elif action=='hablar_adversario':
            creature=self.creature_prose(room,target);response=self.adversary_dialogue(creature)[intent['topic']]
            state['events']=[event('npc',f"{creature['name']}: {response}"),event('world','Mantienes la distancia. Hablar no te obliga a combatir; las salidas siguen siendo una opción.')]
            active=m.get_active_numen(state)
            if active:state['events'].append(event('info',m.pick_numen_reaction(active,'hablar',now=now_clock,rng=self.rng)))
        elif action=='evaluar':
            signal=next((i for i in room.get('signals',[]) if i['creature']==target),{})
            profile=m.scaled(m.PROFILES[target],signal.get('level'),state['level']) if target in m.PROFILES else None
            if profile:
                text=f"{self.creature_prose(room,target)['name']}: nivel {profile['level']}. Tu nivel: {state['level']}."
                text+=' '+m.threat_observation(target)
                if state['fatigue']>=70 or state['wound']:text+=' Tu fatiga o herida reduce el margen de seguridad.'
            else:text='Tus observaciones todavía no permiten medir con seguridad este peligro.'
            state['events']=[event('danger',text)]
        elif action=='acercarse':
            key=f"{state['location']}:{target}";state['wildlife_target']=key
            animal=world.setdefault('creature_states',{}).setdefault(key,{})
            animal['stage']='warning';animal.setdefault('attention',[])
            if character['id'] not in animal['attention']:animal['attention'].append(character['id'])
            state['events']=[event('danger',self.creature_prose(room,target).get('warning','El Cornalomo orienta el cuerpo hacia ti y marca su distancia. Todavía puedes apartarte sin entrar en combate.'))]
        elif action=='retirarse':
            self.clear_attention(character,world);state['events']=[event('action',m.peaceful_withdrawal(target))]
        elif action=='calmar':
            if (state.get('attributes') or {}).get('voluntad',10)<11:
                raise RuleError('Necesitas al menos 11 de Voluntad para transmitir calma a una criatura.',409)
            creature=self.creature_prose(room,target)
            self.clear_attention(character,world)
            self.withdraw_animal(character,world,target)
            state['events']=[event('action',f"Mantienes la serenidad y respiras con calma. Tu voluntad templada sosiega a {creature['name']}, que relaja su postura y se aparta pacíficamente.")]
        elif action=='combatir':
            signal=next((i for i in room.get('signals',[]) if i['creature']==target),{})
            if target=='mordelinde' and f"{state['location']}:{target}" not in world.get('encounters',{}) and (world.get('creature_states',{}).get(f"{state['location']}:{target}",{}).get('escape_open') or not (signal.get('cornered') or room.get('combat_context',{}).get('creature_cornered'))):
                self.withdraw_animal(character,world,target);return
            profile=m.scaled(m.PROFILES[target],signal.get('level'),state['level']);creature=self.creature_prose(room,target)
            ckey=f"{state['location']}:{target}"
            # Cumbres: each fall against the same creature softens it 10% (max 30%) until the player wins.
            falls=min(3,state.get('alivio',{}).get(target,0)) if profile.get('escala_jugador') else 0
            if falls:profile=dict(profile,hp=round(profile['hp']*(1-.1*falls)),damage=round(profile['damage']*(1-.1*falls)))
            live=ckey in world.get('encounters',{})   # combate vivo de otra persona: solo entonces se hereda su luz
            world.setdefault('encounters',{}).setdefault(ckey,character['id'])
            saved_hp=world.get('creature_states',{}).get(ckey,{}).get('hp')
            start_hp=min(saved_hp,profile['hp']) if (saved_hp is not None and saved_hp>0) else profile['hp']
            preps=m.due_preparations(profile,start_hp,0)
            prep_action=preps[0] if preps else None if profile.get('prep_every') else profile.get('prepared_action')
            state['combat']={'creature':target,'profile':profile,'hp':start_hp,'round':0,'next_round':self.clock()+4,'prepared':bool(prep_action),'prepared_action':prep_action,'cooldown':0,
                             **({'boarding':True} if room.get('combat_context',{}).get('in_boat') else {}),
                             **({'companion':True} if any(i.get('companion') and i['creature']==target and self.allowed(i,state,world) for i in room.get('signals',[])) else {}),
                             **({'air':m.AIR_MAX,'ritmo':0,'current':room['combat_context'].get('current_every',0)} if room.get('combat_context',{}).get('immersion') else {}),
                             # Eco: en sala oscura la criatura empieza sin ubicar; los rivales suenan solos. Quien llega tarde hereda la luz de la sala.
                             **({'dark':True,**({'fijo':True} if creature.get('combatant_kind')=='human' else {}),**(world.get('creature_states',{}).get(ckey,{}).get('eco',{}) if live else {})} if room.get('combat_context',{}).get('dark') else {}),
                             **({'illustration':creature['illustration']} if creature.get('combatant_kind')=='human' and creature.get('illustration') else {})}
            context=room.get('combat_context',{})
            if context.get('storm'):
                # La barca es una sola: quien llega tarde a un combate vivo hereda su `firme`.
                saved=world.get('creature_states',{}).get(ckey,{}).get('firme') if live else None
                state['combat'].update(storm=True,gust_every=context.get('gust_every',0),firme=m.FIRME_MAX if saved is None else saved,
                                       **({'se_va_ronda':context['leave_round']} if context.get('leave_round') and target not in m.LEGEND_BOSSES and creature.get('combatant_kind')!='human' else {}))
            if target=='gaviota_ladrona':
                common=next((i for i in state['inventory'] if i.get('kind') in ('material','consumable') and i.get('id') not in ('bocado_numen',)),None)
                if common:
                    stolen=dict(common)
                    if common.get('quantity',1)>1:common['quantity']-=1
                    else:state['inventory'].remove(common)
                    state['combat']['stolen_item']=stolen
            if creature.get('combatant_kind')=='human':self.record_rival(state,room,target,creature)
            world.setdefault('creature_states',{}).setdefault(ckey,{})['hp']=start_hp
            self.observe(state,room,world)
            if target in state['bestiary']:state['bestiary'][target]['status']='encontrado'
            state['events']=[event('danger',creature.get('combat_intro',creature.get('warning',f"{creature['name']} responde a tu acercamiento. Puedes intervenir antes de que actúe.")))]
            if state['fatigue']>=70:
                state['events'].append(event('info',f"Fatiga {state['fatigue']:.0f}/100. "+self.FATIGUE_HELP))
            if state['combat'].get('stolen_item'):
                state['events'].append(event('danger','La Gaviota ladrona toma un objeto común de tu mochila. Si la vences, lo dejará caer.'))
            if state['combat'].get('dark') and not state['combat'].get('fijo'):state['events'].append(event('info','Está oscuro: tu farol alumbra tus pies, no a tu rival. Puedes pelear a tientas o escuchar para ubicarlo.'))
            told=m.tell_event(state['combat'],m.preparation(state['combat']),creature)
            if told:state['events'].append(told)
            m.storm_round_end(state['combat'],state['events'],state['flags'])
            if falls:state['events'].append(event('info',f"{creature['name']} aún arrastra las marcas de tus intentos anteriores: pelea con {10*falls}% menos de vida y de fuerza. Observa su preparación y responde a tiempo."))
            active=m.get_active_numen(state)
            if active:state['events'].append(event('info',m.pick_numen_reaction(active,'combate_inicio',now=now_clock,rng=self.rng)))
        elif action=='atributo':
            if target not in (state.get('attributes') or {}):raise RuleError('Atributo no válido.',409)
            if not intent.get('confirmed'):raise RuleError('Confirma el atributo, el nuevo valor y el coste antes de gastar PA.',409)
            old_max=m.hp_max(state);value=state['attributes'][target];cost=1 if value<20 else 2 if value<35 else 3 if value<45 else 4 if value<60 else 5
            if state.get('pa',0)<cost:raise RuleError('No dispones de suficientes puntos de atributo (PA).',409)
            state['pa']-=cost;state['attributes'][target]+=1;state['hp']=min(m.hp_max(state),state['hp']+max(0,m.hp_max(state)-old_max));state['events']=[event('reward',f'Tu formación mejora {target}.')]
        elif action=='equipar':
            item=next(i for i in state['inventory'] if i['id']==target)
            if item.get('condition','intact')!='intact':raise RuleError('La pieza necesita reparación antes de equiparse.',409)
            if not item.get('activated',True):raise RuleError('La pieza requiere validación de Forja.',409)
            if item.get('class_id') and item['class_id']!=character['class_id']:raise RuleError('Esa pieza fue forjada para otra clase.',409)
            category=item.get('slot',item['kind']) if item['kind'] in ('armor','accessory') else item['kind']
            if item['kind']=='armor' and not 0<=item.get('armor_reduction',0)<=.35:raise RuleError('La armadura supera los límites mecánicos.',409)
            if category not in ('weapon','block','armor',*m.ARMOR_SLOTS,*m.ACCESSORY_SLOTS):raise RuleError('La pieza no tiene un lugar donde llevarse.',409)
            if category=='torso' and state['equipment'].get('armor'):state['equipment']['armor']=None
            state['equipment'][category]=target
            state['armor_reduction']=m.armor_total(state);state['hp']=min(state['hp'],m.hp_max(state))
            state['events']=[event('action',f"Te pones {item['name']}." if item['kind'] in ('armor','accessory') else f"Dejas listo {item['name']}.")]
        elif action=='desequipar':
            state['equipment'][target]=None
            state['armor_reduction']=m.armor_total(state);state['hp']=min(state['hp'],m.hp_max(state))
            state['events']=[event('action','Guardas la pieza sin perder su propiedad.')]
        elif action=='aceptar':
            quest=self.content.quests[target]
            payout=quest.get('payout')
            if not isinstance(payout,int) or not 0<=payout<=40:raise RuleError('El encargo no tiene una recompensa válida.',409)
            state['quests'][target]={'status':'accepted','accepted_at':self.clock(),'visited':[],'actions':[]}
            if quest.get('give_items'):self.effects(state,world,{'give_items':quest['give_items']})
            for flag in quest.get('accept_flags',[]):
                if flag not in state.setdefault('flags',[]):state['flags'].append(flag)
            speaker=self.quest_speaker(quest,room,state,world)
            text=quest.get('accept_text',f"Aceptas {quest['name']}.")
            dialogue=quest.get('accept_dialogue')
            state['events']=[event('npc',speaker['name']+': '+dialogue)] if speaker and dialogue else [event('action',text)]
            state['events'].append(event('action',f"Anotas el encargo para volver con lo que te han pedido. El pago de referencia es de {payout} sellos."))
        elif action=='cobrar':
            quest=self.content.quests[target];instance=state['quests'][target];now=self.clock()
            family,amount=self.quest_reward(state,target,now)
            first = not any(row.get('quest') == target and row.get('kind') == 'errand' for row in state['ledger'])
            state['seals']+=amount;state['ledger'].append({'kind':'errand','family':family,'quest':target,'at':now,'amount':amount});instance['status']='paid'
            for flag in quest.get('complete_flags',[]):
                if flag not in state.setdefault('flags',[]):state['flags'].append(flag)
            paid_flag='encargo_pagado:'+target
            if paid_flag not in state['flags']:state['flags'].append(paid_flag)
            self.sync_ranks(state)
            speaker=self.quest_speaker(quest,room,state,world)
            delivery=quest.get('delivery_text')
            state['events']=([event('world',delivery)] if delivery else [])
            if quest.get('payment_dialogue') and speaker:state['events'].append(event('npc',speaker['name']+': '+quest['payment_dialogue']))
            state['events'].append(event('reward',f"Entregas el encargo «{quest['name']}». "+(f"{speaker['name']} te paga {amount} sellos." if speaker else f"Recibes {amount} sellos.")))
            if first:
                bonus=2*state['level']
                state['xp']+=bonus
                state['ledger'][-1]['xp']=bonus
                state['events'].append(event('reward',f"+{bonus} experiencia por tu primera entrega de este encargo."))
                self.advance_levels(state,character)
            if amount<quest['payout']:state['events'].append(event('info','El pago es menor porque has cobrado varios encargos de esta misma clase en la última hora.'))
        elif action=='recuperacion':
            if state['seals']<18:raise RuleError('Necesitas 18 sellos para el servicio.',409)
            if state['hp']>=.9*m.hp_max(state) and state['fatigue']==0 and state['wound'] is None and state['rest_budget'] is None:raise RuleError('El servicio no tendría efecto ahora.',409)
            state['seals']-=18;state['hp']=max(state['hp'],.9*m.hp_max(state));state['fatigue']=0;state['wound']={'grave':'moderada','moderada':'leve','leve':None,None:None}[state['wound']];state['rest_budget']=None
            state['ledger'].append({'kind':'recovery','amount':-18,'at':self.clock()});state['events']=[event('action','La atención del servicio te permite preparar la siguiente salida.')]
        elif action=='comprar':
            item=self.content.items[target];price=self.purchase_price(item,world)
            if not isinstance(price,int) or price<0 or state['seals']<price:raise RuleError('No tienes sellos suficientes para esta compra.',409)
            state['seals']-=price;self.add_item(state,target);state['ledger'].append({'kind':'purchase','item':target,'amount':-price,'at':self.clock()});state['events']=[event('action',f"Pagas {price} sellos por {item['name']} y lo guardas con tus pertenencias. Te quedan {state['seals']} sellos.")]
            if item.get('kind')=='weapon':state['events'].append(event('info','La pieza está en tu inventario; equiparla será una decisión aparte.'))
        elif action=='afinar':
            item=next(i for i in state['inventory'] if i['id']==target)
            if not intent.get('confirmed'):raise RuleError('Confirma el afinado y su coste antes de pagar.',409)
            if state['seals']<12:raise RuleError('Necesitas 12 sellos para afinar esta pieza.',409)
            material=room.get('honing_material')
            if material:self.effects(state,world,{'consume_items':{material:1}})
            state['seals']-=12;item['damage']+=1;item['honed']=True
            state['ledger'].append({'kind':'honing','item':target,'amount':-12,'at':self.clock()})
            state['events']=[event('action',f"Afinas {item['name']}. Su daño base aumenta a {item['damage']}; pagas 12 sellos.")]
        elif action=='reparar':
            item=next(i for i in state['inventory'] if i['id']==target)
            if state['seals']<8:raise RuleError('Necesitas 8 sellos para reparar esta pieza.',409)
            state['seals']-=8;item['condition']='intact'
            state['ledger'].append({'kind':'repair','item':target,'amount':-8,'at':self.clock()})
            smith=self.content.npcs[room['forge_service']]['name']
            state['events']=[event('action',f"{smith} repara {item['name']} por 8 sellos. La pieza queda en tu inventario.")]
        elif action=='vender':
            item=next(i for i in state['inventory'] if i['id']==target)
            if item.get('kind')=='weapon' and not intent.get('confirmed'):raise RuleError('Confirma la venta de esta arma antes de entregarla.',409)
            catalog=self.content.items.get(item.get('catalog_id',target),item)
            price=item.get('sell_price') if isinstance(item.get('sell_price'),int) else catalog['sell_price']
            item['quantity']-=1
            if not item['quantity']:state['inventory'].remove(item)
            state['seals']+=price;state['ledger'].append({'kind':'sale','item':target,'amount':price,'at':self.clock()});buyer_id=room.get('forge_service') if item.get('kind')=='weapon' else room.get('buyer')
            buyer=next((npc for npc in self.people(room,state,world,self.ambient(room,world)) if npc['id']==buyer_id),None)
            state['events']=[event('reward',f"Entregas una unidad de {item['name']}"+(f" a {buyer['name']}" if buyer else '')+f" y recibes {price} sellos. Te quedan {state['seals']} sellos.")]
        elif action=='fusionar':
            if not (room.get('forge_service') and any(n['id']==room['forge_service'] for n in self.people(room,state,world,self.ambient(room,world)))):
                raise RuleError('Solo el herrero puede fusionar piezas en su forja.',409)
            item=next((i for i in state['inventory'] if i['id']==target),None)
            if not item:raise RuleError('No encuentras ese objeto en tu inventario.',404)
            if item.get('kind') not in ('weapon','armor','block'):raise RuleError('Solo se pueden fusionar armas, armaduras o escudos.',409)
            if item.get('condition','intact')!='intact':raise RuleError('La pieza necesita reparación antes de poder fusionarse.',409)
            if not item.get('activated',True):raise RuleError('La pieza requiere validación de Forja.',409)
            if item.get('fusion',0)>=3:raise RuleError('Esta pieza ya ha alcanzado el nivel máximo de fusión (+3).',409)
            cat=item.get('catalog_id') or item['id'].split(':')[0]
            next_lvl=item.get('fusion',0)+1
            req=m.FUSION_REQUIREMENTS.get(next_lvl,{})
            mat_id=item.get('fusion_material') or req.get('material','espina_espinajo')
            qty=item.get('fusion_quantity') or req.get('quantity',5)
            mat_name=self.content.items.get(mat_id,{}).get('name',mat_id)
            where=m.MATERIAL_SOURCES.get(mat_id,'en los caminos y parajes del mundo')
            catalog=self.content.items.get(cat,{})
            base_price=catalog.get('price') or (item.get('price') if isinstance(item.get('price'),int) else 40)
            cost=max(5,round(base_price*req.get('rate',0.25)))
            smith=self.content.npcs.get(room['forge_service'],{}).get('name','Daro')
            if not intent.get('confirmed'):raise RuleError(f"Confirma la fusión a +{next_lvl} ({cost} sellos y {qty} {mat_name}) antes de continuar.",409)
            if state.get('seals',0)<cost:raise RuleError(f"{smith} pide {cost} sellos por la fusión; solo tienes {state.get('seals',0)}.",409)
            owned_mat=sum(i.get('quantity',1) for i in state['inventory'] if (i.get('catalog_id') or i['id'].split(':')[0])==mat_id and i.get('kind') not in ('weapon','armor','block'))
            if owned_mat<qty:raise RuleError(f"{smith} necesita {qty} unidades de {mat_name} ({where}); te faltan {qty-owned_mat}.",409)
            consumed_id=None
            if item.get('quantity',1)>=2:
                if item['quantity']==2:
                    item['quantity']=1
                    item['fusion']=next_lvl
                    base_name=re.sub(r'\s*\+\d+$','',item['name'])
                    item['name']=f"{base_name} +{item['fusion']}"
                    old_id=item['id']
                    if ':' not in old_id:
                        item['id']=cat+':'+uuid.uuid4().hex
                        for slot,eq_id in list(state['equipment'].items()):
                            if eq_id==old_id:state['equipment'][slot]=item['id']
                    item['catalog_id']=cat
                else:
                    item['quantity']-=2
                    base_name=re.sub(r'\s*\+\d+$','',item['name'])
                    new_item=dict(item,id=cat+':'+uuid.uuid4().hex,catalog_id=cat,quantity=1,fusion=next_lvl,name=f"{base_name} +{next_lvl}")
                    state['inventory'].append(new_item)
                    for slot,eq_id in list(state['equipment'].items()):
                        if eq_id==item['id']:state['equipment'][slot]=new_item['id']
                    item=new_item
            else:
                others=[i for i in state['inventory'] if i is not item and (i.get('catalog_id') or i['id'].split(':')[0])==cat and i.get('quantity',1)>0]
                if not others:raise RuleError('Necesitas dos objetos iguales para poder fusionarlos.',409)
                others.sort(key=lambda o:(1 if o['id'] in state['equipment'].values() else 0,o.get('fusion',0)))
                consumed=others[0];consumed_id=consumed['id']
                consumed['quantity']=consumed.get('quantity',1)-1
                if consumed['quantity']<=0:state['inventory'].remove(consumed)
                item['fusion']=next_lvl
                base_name=re.sub(r'\s*\+\d+$','',item['name'])
                item['name']=f"{base_name} +{item['fusion']}"
                old_id=item['id']
                if ':' not in old_id:
                    item['id']=cat+':'+uuid.uuid4().hex
                    for slot,eq_id in list(state['equipment'].items()):
                        if eq_id==old_id:state['equipment'][slot]=item['id']
                if consumed_id:
                    for slot,eq_id in list(state['equipment'].items()):
                        if eq_id==consumed_id:state['equipment'][slot]=item['id']
                item['catalog_id']=cat
            state['seals']-=cost
            self.effects(state,world,{'consume_items':{mat_id:qty}})
            base_sell=catalog.get('sell_price') or item.get('base_sell_price') or item.get('sell_price') or max(1,round(base_price*0.35))
            item.setdefault('base_sell_price',base_sell)
            item['sell_price']=round(item['base_sell_price']*(1+0.5*next_lvl))
            if catalog.get('price') or item.get('price'):
                base_p=catalog.get('price') or item.get('base_price') or item.get('price',base_price)
                item.setdefault('base_price',base_p)
                item['price']=round(item['base_price']*(1+0.5*next_lvl))
            state['armor_reduction']=m.armor_total(state);state['hp']=min(state['hp'],m.hp_max(state))
            state['ledger'].append({'kind':'fusion','item':item['id'],'catalog_id':cat,'amount':-cost,'material':mat_id,'material_quantity':qty,'at':self.clock()})
            kind=item.get('kind')
            if kind=='weapon':
                msg=f"{smith} cobra {cost} sellos, consume {qty} {mat_name} y funde las dos hojas en una sola, más firme (+{next_lvl})."
            elif kind=='armor':
                msg=f"{smith} cobra {cost} sellos, consume {qty} {mat_name} y refuerza las dos piezas en una sola, más resistente (+{next_lvl})."
            else:
                msg=f"{smith} cobra {cost} sellos, consume {qty} {mat_name} y funde las dos defensas en un solo escudo, más sólido (+{next_lvl})."
            state['events']=[event('action',msg)]
        elif action=='usar':
            item=next(i for i in state['inventory'] if i['id']==target)
            # Recovery quantities must be explicitly source-backed by authored mechanical contract.
            if item.get('effect') not in ('basic_provision','potion'):raise RuleError('El objeto no tiene efecto de recuperación validado.',409)
            if state['hp']>=m.hp_max(state) and state['fatigue']==0 and not (item.get('wound_steps') and state.get('wound')):raise RuleError('No tendría efecto ahora.',409)
            text=m.use_consumable(state,item);item['quantity']-=1
            if not item['quantity']:state['inventory'].remove(item)
            state['events']=[event('action',text)]
        elif action=='observar_numen':
            mod=m.NUMENES_MODELS.get(target)
            if not mod:raise RuleError('Númen no encontrado.',404)
            enc=state.setdefault('numenes',{}).setdefault('encounters',{}).setdefault(target,{})
            enc['stage']=1;enc['rejected']=False
            state['events']=[event('world',f"Observas al animal con calma desde una distancia prudente. Notas su anomalía: {mod['anomaly']}"),
                             event('discovery',f"Has comprendido el comportamiento de este {mod['species_name']}.")]
        elif action=='aproximar_numen':
            mod=m.NUMENES_MODELS.get(target)
            if not mod:raise RuleError('Númen no encontrado.',404)
            enc=state.setdefault('numenes',{}).setdefault('encounters',{}).setdefault(target,{})
            enc['stage']=2;enc['rejected']=False
            state['events']=[event('action',mod['step1']['text'])]
        elif action=='confiar_numen':
            mod=m.NUMENES_MODELS.get(target)
            if not mod:raise RuleError('Númen no encontrado.',404)
            enc=state.setdefault('numenes',{}).setdefault('encounters',{}).setdefault(target,{})
            enc['stage']=3;enc['rejected']=False
            state['events']=[event('action',mod['step2']['text']),
                             event('discovery',f"El {mod['species_name']} da un paso hacia ti. Parece dispuesto a aceptar tu compañía si decides vincularlo.")]
        elif action=='forzar_numen':
            mod=m.NUMENES_MODELS.get(target)
            if not mod:raise RuleError('Númen no encontrado.',404)
            enc=state.setdefault('numenes',{}).setdefault('encounters',{}).setdefault(target,{})
            enc['rejected']=True
            state['events']=[event('danger',mod['unfavorable']['text'])]
        elif action=='calmar_numen':
            mod=m.NUMENES_MODELS.get(target)
            if not mod:raise RuleError('Númen no encontrado.',404)
            enc=state.setdefault('numenes',{}).setdefault('encounters',{}).setdefault(target,{})
            enc['rejected']=False;enc['stage']=1
            state['events']=[event('action','Esperas en silencio sin movimientos bruscos. El animal se relaja y vuelve a tolerar tu presencia.')]
        elif action=='vincular_numen':
            mod=m.NUMENES_MODELS.get(target)
            if not mod:raise RuleError('Númen no encontrado.',404)
            name=intent.get('name')
            try:
                numen=m.bond_numen(state,target,name,self.clock())
            except ValueError as err:
                raise RuleError(str(err))
            state['events']=[event('reward',f"¡{numen['name']} ha aceptado tu compañía voluntariamente! Ahora es tu compañero Númen."),
                             event('discovery',f"Has formalizado el vínculo con {numen['name']} ({numen['species_name']}).")]
            state.setdefault('journal',[]).append(f"Vinculaste a {numen['name']} ({mod['species_name']}) tras ganarte su confianza con respeto.")
        elif action=='cuidar_numen':
            try:
                msg=m.care_numen(state,'cuidar',self.clock())
                state['events']=[event('action',msg)]
            except ValueError as err:
                raise RuleError(str(err),409)
        elif action=='alimentar_numen':
            try:
                msg=m.care_numen(state,'alimentar',self.clock())
                state['events']=[event('action',msg)]
            except ValueError as err:
                raise RuleError(str(err),409)
        elif action=='activar_numen':
            try:
                target_numen=m.activate_numen(state,target)
                state['events']=[event('action',f"{target_numen['name']} se prepara para acompañarte en tu viaje.")]
            except ValueError as err:
                raise RuleError(str(err),409)
        elif action=='descansar_numen':
            active=m.get_active_numen(state)
            numen_name=active['name'] if active else 'Tu compañero'
            if active:active.setdefault('care',{})['last_rested']=now_clock
            m.send_numen_home(state,target)
            state['events']=[event('action',f"{numen_name} descansa tranquilamente en tu hogar.")]
        else:
            authored=next(a for a in room.get('actions',[]) if a['id']==action)
            self.effects(state,world,authored)
            effect_events=list(state.get('events',[]))
            if authored.get('next'):
                if authored['next'] not in self.content.rooms:raise RuleError('La escena no tiene un destino válido.',409)
                self.visit(state,authored['next']);self.encounter(character,world);self.observe(state,self.room(character,world),world)
            text=authored['text']
            if authored.get('texts'):
                # Una lectura distinta cada vez, en orden, y vuelta a empezar.
                turns=state.setdefault('rotations',{});text=authored['texts'][turns.get(action,0)%len(authored['texts'])];turns[action]=turns.get(action,0)+1
            check=authored.get('soft_check') or authored.get('check')
            if check and isinstance(check,dict):
                attr=check.get('attribute','fuerza')
                dc=check.get('dc',11)
                val=(state.get('attributes') or {}).get(attr,10)
                roll=self.rng.randint(1,6)
                if val+roll<dc:
                    if check.get('fail_text'):text=check['fail_text']
                    fatigue=check.get('fail_fatigue',4)
                    if fatigue:state['fatigue']=min(100,state['fatigue']+m.fatigue_cost(state,fatigue))
                else:
                    if check.get('success_text'):text=check['success_text']
            state['events']=[event('action',text),*effect_events]
        for cid in state['bestiary']:
            if cid not in known_before and action!='examinar_criatura':
                state['events'].append(event('discovery',f"Añades {state['bestiary'][cid]['name']} al bestiario."))
        if returned_after_hours:
            active_numen=m.get_active_numen(state)
            if active_numen and action not in ('vincular_numen','alimentar_numen','cuidar_numen','descansar'):
                state['events'].insert(0,event('info',m.pick_numen_reaction(active_numen,'saludo_regreso',now=now_clock,rng=self.rng)))
        if tide_push:state['events'].insert(0,event('action',tide_push))
        self.update_quests(state,world,intent,room['id'])
        state['last_active']=now_clock
        m.sync_numenes(state,now_clock)

    def sync_ranks(self,state):
        # Todo Juramentado junta rangos (Arel los pide para jurar); solo el Heroico obtiene bonos en combate.
        if state.get('class_id')!='juramentado':return
        feminine=state.get('gender')=='femenino'
        names={
            'escudero':'Escudera' if feminine else 'Escudero',
            'defensor:valdren':f"Defensor{'a' if feminine else ''} de Valdren",
            'defensor:khariel':f"Defensor{'a' if feminine else ''} de Khariel",
            'defensor:brumak':f"Defensor{'a' if feminine else ''} de Brumak",
            'defensor:narevia':f"Defensor{'a' if feminine else ''} de Narevia",
            'defensor:velmora':f"Defensor{'a' if feminine else ''} de Velmora",
            'defensor:vaisgard':f"Defensor{'a' if feminine else ''} de Vaisgard",
            'campeon:veyra':'Campeona de Veyra' if feminine else 'Campeón de Veyra',
            'campeon:korven':'Campeona de Korven' if feminine else 'Campeón de Korven',
            'heroe':'Heroína de Vaisgard' if feminine else 'Héroe de Vaisgard',
        }
        existing=set(state.setdefault('flags',[]))
        for flag in sorted(m.ranks_from_flags(existing)):
            if flag in existing:continue
            state['flags'].append(flag);existing.add(flag)
            key=flag.removeprefix('rango:')
            if key=='defensor':continue
            state.setdefault('events',[]).append(event('world',f"¡Ahora eres {names[key]}! La gente va a recordar lo que hiciste."))

    def effects(self,state,world,item):
        if 'set_specialization' in item:
            selected=item['set_specialization'];current=m.specialization(state)
            if selected is None:
                if not current or 'reconsideracion_usada' in state.get('flags',[]):raise RuleError('No puedes reconsiderar este juramento.',409)
            elif selected not in m.SPECIALIZATIONS:
                raise RuleError('La especialización no existe.',409)
            elif current:
                raise RuleError('Ya tienes una especialización activa.',409)
            elif m.SPECIALIZATIONS[selected]['base']!=state.get('class_id'):
                raise RuleError('Esa especialización no corresponde a tu clase.',409)
            elif state.get('level',1)<m.SPECIALIZATIONS[selected]['level']:
                raise RuleError('Necesitas alcanzar el nivel requerido para esta especialización.',409)
        for item_id,quantity in item.get('give_items',{}).items():
            if item_id not in self.content.items or not isinstance(quantity,int) or not 1<=quantity<=3:raise RuleError('La entrega no tiene un objeto válido.',409)
        for item_id,quantity in item.get('consume_items',{}).items():
            if not isinstance(quantity,int) or quantity<1:raise RuleError('Cantidad de entrega inválida.',409)
            owned=[i for i in state['inventory'] if i.get('catalog_id',i['id'])==item_id and i.get('kind') not in ('weapon','armor','block')]
            if sum(i.get('quantity',1) for i in owned)<quantity:raise RuleError('No tienes los objetos necesarios para esta entrega.',409)
        for item_id,quantity in item.get('consume_items',{}).items():
            for owned in list(state['inventory']):
                if owned.get('catalog_id',owned['id'])!=item_id:continue
                amount=min(quantity,owned['quantity']);owned['quantity']-=amount;quantity-=amount
                if not owned['quantity']:state['inventory'].remove(owned)
                if not quantity:break
        for item_id,quantity in item.get('give_items',{}).items():
            if item_id not in self.content.items or not isinstance(quantity,int) or not 1<=quantity<=3:raise RuleError('La entrega no tiene un objeto válido.',409)
            for _ in range(quantity):self.add_item(state,item_id)
        destination=world['flags'] if item.get('scope','player')=='world' else state['flags']
        for flag in item.get('set_flags',[]):
            if flag not in destination:destination.append(flag)
            if item.get('scope','player')=='world' and 'participated:'+flag not in state['flags']:state['flags'].append('participated:'+flag)
        for known in item.get('discover_rooms',[]):
            if known not in self.content.rooms:raise RuleError('El descubrimiento no pertenece al mundo.',409)
            if known not in state['known']:state['known'].append(known)
        if item.get('journal') and item['journal'] not in state['journal']:state['journal'].append(item['journal'])
        if 'set_specialization' in item:
            selected=item['set_specialization'];old=m.specialization(state)
            if old:state['flags']=[flag for flag in state['flags'] if flag!=f'especializacion:{old}']
            if selected is None:
                state['especializacion']={'id':None,'desde':self.clock(),'reconsiderada':True}
                state['flags'].append('reconsideracion_usada')
            else:
                state['especializacion']={'id':selected,'desde':self.clock(),'reconsiderada':'reconsideracion_usada' in state.get('flags',[])}
                flag=f'especializacion:{selected}'
                if flag not in state['flags']:state['flags'].append(flag)
            state['hp']=min(state['hp'],m.hp_max(state))
            self.sync_ranks(state)

    @staticmethod
    def compact_quest_action(instance, quest, performed):
        for needed in quest.get('required_actions', []):
            if all(performed.get(k) == v for k, v in needed.items()) and needed not in instance['actions']:
                instance['actions'].append(dict(needed))

    def compact_quest_actions(self, state):
        if state.get('quest_actions_version'):
            return
        for qid, instance in state.get('quests', {}).items():
            quest = self.content.quests.get(qid)
            # Original visits to both crossings count once, only on an old contract.
            if qid == 'valdren_estado_vado' and quest and instance.get('status') == 'accepted':
                if set(quest['required_rooms']).issubset(instance.get('visited', [])):
                    instance['legacy_crossings'] = True
            if quest and instance.get('actions'):
                old, instance['actions'] = instance['actions'], []
                for performed in old:
                    self.compact_quest_action(instance, quest, performed)
        state['quest_actions_version'] = 1

    def quest_steps(self, quest, instance, state, world):
        steps = [{'label': 'Visitar ' + self.content.rooms[rid]['name'],
                  'done': rid in instance.get('visited', [])} for rid in quest.get('required_rooms', [])]
        if not instance.get('legacy_crossings'):
            for needed in quest.get('required_actions', []):
                room = self.content.rooms.get(needed.get('room'), {})
                if needed['id'] == 'examinar':
                    label = 'Examinar ' + needed['target']
                elif needed['id'] == 'hablar':
                    label = f"Hablar con {self.content.npcs[needed['target']]['name']} sobre {needed['topic']}"
                else:
                    label = next((a['label'] for a in room.get('actions', []) if a['id'] == needed['id']),
                                 quest.get('decision_label', 'Completar el encargo'))
                if room:
                    label += ' en ' + room['name']
                done = any(all(action.get(k) == v for k,v in needed.items())
                           for action in instance.get('actions', []))
                steps.append(dict(label=label, done=done))
        if quest.get('required_flags'):
            label = quest.get('decision_label', 'Cumplir la tarea acordada')
            done = set(quest['required_flags']).issubset(flags_for(state, world))
            if steps and steps[-1]['label'] == label:
                steps[-1]['done'] &= done
            else:
                steps.append(dict(label=label, done=done))
        return steps

    def update_quests(self,state,world,intent,room=None):
        for qid,instance in state['quests'].items():
            quest=self.content.quests.get(qid)
            if not quest or instance['status']!='accepted':continue
            if intent:
                performed={k:intent[k] for k in ('id','target','topic') if k in intent}
                performed['room']=room or state['location']
                instance.setdefault('actions',[])
                self.compact_quest_action(instance,quest,performed)
                if state['location'] in quest.get('required_rooms',[]) and state['location'] not in instance['visited']:
                    instance['visited'].append(state['location'])
            if all(step['done'] for step in self.quest_steps(quest,instance,state,world)):
                instance['status']='ready'
                state['events'].append(event('discovery',quest.get('ready_text','El encargo ya puede entregarse.')))
            elif intent and intent['id'] in ('mover','aceptar'):
                for needed in quest.get('required_actions',[]):
                    if needed['id']=='examinar' and needed.get('room')==state['location'] and needed not in instance['actions']:
                        state['events'].append(event('info',f"Para «{quest['name']}» prueba «examinar {needed['target']}»."))

    def quest_entries(self,state,world):
        quests=[]
        for qid,instance in state['quests'].items():
            quest=self.content.quests.get(qid)
            if not quest or instance.get('status') not in ('accepted','ready','paid'):continue
            _,reward_current=self.quest_reward(state,qid,self.clock())
            entry={'id':qid,'name':quest['name'],'status':instance['status'],'reward':quest['payout'],'reward_current':reward_current,
                   'summary':quest.get('ready_text','La tarea está lista para entregar.') if instance['status']=='ready' else quest.get('accept_text','Completa el encargo que aceptaste.')}
            if instance['status']!='paid':
                entry['steps']=self.quest_steps(quest,instance,state,world)
                giver=self.content.npcs.get(quest.get('npc'),{}).get('name')
                place=self.content.rooms[quest['accept_room']]['name']
                entry['steps'].append(dict(label='Entregar'+(' a '+giver if giver else '')+' en '+place,done=False))
            if quest['accept_room'] in state['visited']:entry['return_room_name']=self.content.rooms[quest['accept_room']]['name']
            if instance['status']=='paid':
                payments=[line for line in state['ledger'] if line.get('kind')=='errand' and line.get('quest')==qid]
                if payments:entry['paid_amount']=payments[-1]['amount']
                entry['summary']=quest.get('paid_text','Este encargo ya está completado.')
            quests.append(entry)
        return quests

    def snapshot(self,character,world):
        self.sync_dragon_participation(character,world)
        state=character['state'];room=self.room(character,world);ambient=self.ambient(room,world)
        m.sync_numenes(state,self.clock())
        people=self.people(room,state,world,ambient)
        known=set(state['known']);nodes=[]
        home_room=self.room({**character,'state':{**state,'location':state['home']}},world)
        for key in state['known']:
            r=home_room if key==state['home'] else self.content.rooms.get(key)
            if r:
                node={'id':key,'name':r['name'],'region':r['region'],'kind':r['kind'],'visited':key in state['visited']}
                position=self.content.spatial.get('homes',{}).get(r['region']) if key==state['home'] else self.content.spatial.get('positions',{}).get(key)
                if position is not None:node['position']=list(position)
                buyer=r.get('buyer');forge=r.get('forge_service')
                if buyer or forge:
                    node['commerce']={'buys_materials':bool(buyer and buyer in r.get('npcs',[])),'buys_weapons':bool(forge and forge in r.get('npcs',[]))}
                    if buyer in self.content.npcs:node['commerce']['buyer_name']=self.content.npcs[buyer]['name']
                    if forge in self.content.npcs:node['commerce']['smith_name']=self.content.npcs[forge]['name']
                nodes.append(node)
        # Knowledge comes from traversed pairs. Directions come from actual exits,
        # never from an assumed reverse cardinal direction or global coordinates.
        routes=[];origin_region=self.region_for(character['species'])[1]
        for pair in state['routes']:
            if not set(pair).issubset(known) or len(pair)!=2:continue
            for source,destination in (pair,tuple(reversed(pair))):
                exits={'salir':origin_region['settlement']} if source==state['home'] else dict(self.content.rooms.get(source,{}).get('exits',{}))
                if source==origin_region['settlement']:exits['hogar']=state['home']
                for direction,target in exits.items():
                    if target==destination:
                        route={'from':source,'to':destination,'direction':direction}
                        spatial_source=f"home:{home_room['region']}" if source==state['home'] else source
                        spatial_target=f"home:{home_room['region']}" if destination==state['home'] else destination
                        points=self.content.spatial_roads.get((spatial_source,spatial_target))
                        if points:route['points']=[list(point) for point in points]
                        routes.append(route)
        current_exits=dict(room.get('exits',{}))
        if state['location']==origin_region['settlement']:current_exits['hogar']=state['home']
        frontiers=[{'from':state['location'],'direction':direction} for direction in current_exits
                   if not any(r['from']==state['location'] and r['direction']==direction for r in routes)]
        new_paths=[]
        learned={(r['from'],r['direction']) for r in routes}
        for node in nodes:
            source=node['id']
            if not node['visited']:continue
            exits={'salir':origin_region['settlement']} if source==state['home'] else dict(self.content.rooms.get(source,{}).get('exits',{}))
            if source==origin_region['settlement']:exits['hogar']=state['home']
            node['unexplored_directions']=[direction for direction in exits if (source,direction) not in learned]
            new_paths.extend({'from':source,'direction':d} for d,rid in exits.items() if rid not in known)
        combat=state['combat'];safe_combat=None
        if combat:
            creature=self.creature_prose(self.room(character,world),combat['creature'])
            safe_combat={'creature':combat['creature'],'combatant_kind':creature.get('combatant_kind','animal'),'name':creature['name']+(f" · nivel {combat['profile']['level']}" if combat['profile'].get('category') in m.SCALED_CATEGORIES and combat['profile']['level']>1 else ''),'round':combat['round'],'next_round':combat['next_round'],'prepared':combat['prepared'],'prepared_action':m.visible_preparation(combat),'hp':combat['hp'],'hp_max':combat['profile']['hp'],'cooldown':combat['cooldown'],'intervention_pending':bool(combat.get('intervention')),
                         **({'bell':m.bell(combat),'air':combat['air'],'air_max':m.AIR_MAX,'ritmo':combat.get('ritmo',0)} if 'air' in combat else {}),
                         **({'eco':m.eco_line(combat)} if combat.get('dark') else {}),
                         **({'barca':m.storm_line(combat)} if combat.get('storm') else {})}
            if creature.get('combatant_kind')=='human':
                illustration=combat.get('illustration') or creature.get('illustration')
                if isinstance(illustration,str) and illustration.startswith('/client/art/rivals/'):safe_combat['illustration']=illustration
        char={key:character[key] for key in ('id','name','species','class_id','status')}
        char['gender']=state.get('gender')
        char['especializacion']=state.get('especializacion')
        ranked=sorted((flag for flag in state.get('flags',[]) if flag.startswith('rango:')),key=lambda f:(m.RANK_ORDER.index(f.split(':')[1]) if f.split(':')[1] in m.RANK_ORDER else -1,f))
        feminine=state.get('gender')=='femenino'
        rank_titles=[]
        for flag in ranked:
            key=flag.removeprefix('rango:')
            if key=='escudero':title='Escudera' if feminine else 'Escudero'
            elif key=='defensor':continue
            elif key.startswith('defensor:'):title=f"Defensor{'a' if feminine else ''} de {key.split(':',1)[1].capitalize()}"
            elif key.startswith('campeon:'):title=f"Campeona de {key.split(':',1)[1].capitalize()}" if feminine else f"Campeón de {key.split(':',1)[1].capitalize()}"
            elif key=='heroe':title='Heroína de Vaisgard' if feminine else 'Héroe de Vaisgard'
            else:continue
            rank_titles.append({'id':flag,'name':title})
        high=m.hero_rank(state)
        char['rangos']=rank_titles
        char['titulo']=(rank_titles[-1]['name'] if rank_titles else None) if high else None
        human_ids={cid for cid,creature in self.content.creatures.items() if creature.get('combatant_kind')=='human'}
        char['ecos']=[{'id':eco['id'],'name':self.content.creatures.get(eco['id'],{}).get('name',eco['id']),'power':eco['power']} for eco in m.ecos(state,human_ids)]
        portrait=state.get('portrait')
        if isinstance(portrait,str) and re.fullmatch(r'/client/art/players/[a-z0-9-]+\.webp',portrait):char['portrait']=portrait
        if m.is_vaisork(state):char['vaisork']=True
        char.update({key:state.get(key) for key in ('location','level','xp','hp','fatigue','wound','seals','attributes','equipment','pa','pp')})
        if char.get('pa') is None:char['pa']=0
        char['numenes']=state.get('numenes',{'active':None,'bonded':[],'encounters':{}})
        char['active_numen']=m.get_active_numen(state)
        char['attribute_effects']=dict(m.ATTRIBUTE_EFFECTS)
        char.update(hp_max=m.hp_max(state),xp_next=m.xp_next(state.get('level',1)),combat=safe_combat)
        quests=self.quest_entries(state,world)
        char['fatigue_help']=self.FATIGUE_HELP
        char['goal_book']=achievement_book.book(state,self.content,world)
        char['goals']=achievement_book.goals(state,self.content,world)
        active_event=world.get('active_event')
        scene=self.narrative(character,world)
        if active_event and active_event.get('scene') and room.get('kind') in active_event.get('room_kinds',[]):
            scene.append(event('world',active_event['scene']))
        return {'version':world['version'],'character':char,'attribute_effects':dict(m.ATTRIBUTE_EFFECTS),'numenes':state.get('numenes',{'active':None,'bonded':[],'encounters':{}}),'daily_errands':daily_errands.snapshot(self,character),'room':{'id':room['id'],'name':room['name'],'region':room['region'],'kind':room['kind'],'description':room['description'],
            **({'art_variant':room['art_variant']} if room.get('art_variant') else {}),
            'npcs':[{'id':n['id'],'name':n['name'],'role':n.get('role',''),'description':n.get('description',''),'portrait':n.get('portrait'),'topics':[t for t,v in n.get('topics',{}).items() if not isinstance(v,dict) or self.allowed(v,state,world)]} for n in people],
            'exits':[{'direction':d,'label':d.capitalize()} for d in room.get('exits',{})]},
            'presence':[{k:v[k] for k in ('id','name','species','class_id')} for v in world.get('presence',{}).values() if v['id']!=character['id'] and v['room']==state['location'] and self.clock()-v['at']<30],
            'chat':[{k:v[k] for k in ('id','sender_id','sender','text','at')} for v in world.get('chat',[]) if v['room']==state['location'] and self.clock()-v['at']<600 and character['id'] in v['recipients']][-30:],
            'narrative':state.get('events') or scene,'scene':scene,'world_event':active_event,'actions':self.actions(character,world),
            'map':{'nodes':nodes,'edges':[p for p in state['routes'] if set(p).issubset(known)],'routes':routes,'frontiers':frontiers,'new_paths':new_paths,**({'recovery':state['last_recovery']} if state.get('last_recovery') else {})},
            'inventory':state['inventory'],'residents':[{'id':npc_id,'name':self.content.npcs[npc_id]['name'],'region':self.content.regions.get(self.content.rooms.get(self.content.npcs[npc_id].get('home_room'),{}).get('region'),{}).get('name',self.content.rooms.get(self.content.npcs[npc_id].get('home_room'),{}).get('region','')),'role':self.content.npcs[npc_id].get('role',''),'description':self.content.npcs[npc_id].get('description',''),'portrait':self.content.npcs[npc_id].get('portrait'),'thumbnail':self.content.npcs[npc_id]['portrait'].replace('.webp','-thumb.webp')} for npc_id in state.get('known_residents',[]) if npc_id in self.content.npcs and self.content.npcs[npc_id].get('portrait')],
            'bestiary_total':len(achievement_book.fauna_ids(self.content)),
            'bestiary':[{**entry,'behavior':list(entry.get('behavior',[])),**({'illustration':self.content.creatures[cid]['illustration']} if self.content.creatures.get(cid,{}).get('illustration') else {})} for cid,entry in state['bestiary'].items() if cid in self.content.creatures and self.content.creatures[cid].get('combatant_kind')!='human'],
            'rivals':[{**entry,'illustration':self.content.creatures[cid]['illustration'],'thumbnail':self.content.creatures[cid]['illustration'].replace('.webp','-thumb.webp')} for cid,entry in state.get('rivals',{}).items() if self.content.creatures.get(cid,{}).get('combatant_kind')=='human' and self.content.creatures[cid].get('illustration')],
            'journal':state['journal'],'secrets':{'found':sum(1 for secret in getattr(self.content,'secrets',{}).values() if secret.get('flag') in state['flags'] or 'participated:'+str(secret.get('flag')) in state['flags'])},'quests':quests,'ambient':ambient}
