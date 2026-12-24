// Presentation contracts; these functions never invent world state or actions.
export const speciesNames={humanos:'Humano',humano:'Humano',felaryn:'Felaryn',dravak:'Dravak',marevyn:'Marevyn',vesperi:'Vesperi'};
export const classNames={juramentado:'Juramentado',arcano:'Arcano',sombra:'Sombra',artifice:'Artífice'};
export const specializationNames={arcano_ecos:'Arcano de los Ecos',juramentado_heroico:'Juramentado Heroico'};
export const specializationConfirmations={
 ecos_unir_cristales:'Al unirlos eliges para siempre ser Arcano de los Ecos. Podrás reconsiderarlo una sola vez mediante otra misión. ¿Quieres elegir esta especialización?',
 juramento_pronunciar:'Al pronunciarlo eliges para siempre ser Juramentado Heroico. Podrás reconsiderarlo una sola vez mediante otra misión. ¿Quieres hacer este juramento?'
};
export function rankStars(power){return '★'.repeat(Math.max(1,Math.min(3,Math.ceil(Number(power||0)/3))))+'☆'.repeat(Math.max(0,3-Math.ceil(Number(power||0)/3)));}
export const regionNames={veyra:'Cuenca de Veyra',edran:'Llanos de Edran',hoshai:'Sierra de Hoshai',korven:'Pedrales de Korven',lethra:'Aguas de Lethra',nhal:'Bosque de Nhal',cumbres:'Cumbres Veladas',fronda:'Fronda Honda',ilmar:'Archipiélago de las Mareas'};
export const kindNames={WORLD:'Entorno',LOOK:'El lugar',LOCATION:'Lugar',ACTION:'Tu decisión',NPC:'Voz',DIALOGUE:'Conversación',TRACE:'Señal',DANGER:'Peligro',COMBAT:'Encuentro',DAMAGE:'Daño',DISCOVERY:'Descubrimiento',REWARD:'Progreso',MEMORY:'Recuerdo',INFO:'Información',ERROR:'Aviso',CHAT:'Conversación local'};
export function events(value){return Array.isArray(value)?value.filter(event=>event&&typeof event.text==='string'&&event.text.trim()).map(event=>({kind:String(event.kind||'WORLD').toUpperCase(),text:event.text,id:event.id??null})):[];}
export function actions(value){return Array.isArray(value)?value.filter(action=>action&&typeof action.id==='string'&&typeof action.label==='string').map(action=>({...action,disabled:Boolean(action.disabled)})):[];}
export function list(value){if(Array.isArray(value))return value;if(value&&Array.isArray(value.items))return value.items;if(value&&Array.isArray(value.entries))return value.entries;return [];}
export function actionPayload(action,requestId,confirmed=false){if(!action||typeof action.id!=='string'||!action.id)throw Error('Acción no disponible');const payload={id:action.id,request_id:requestId};for(const key of ['target','topic','name'])if(typeof action[key]==='string')payload[key]=action[key];if(confirmed)payload.confirmed=true;return payload;}
export function knownMap(value){const nodes=list(value?.nodes).filter(node=>node&&typeof node.id==='string'&&typeof node.name==='string'),ids=new Set(nodes.map(node=>node.id));const edges=list(value?.edges).map(edge=>Array.isArray(edge)?{from:edge[0],to:edge[1]}:{from:edge?.from??edge?.source,to:edge?.to??edge?.target}).filter(edge=>ids.has(edge.from)&&ids.has(edge.to));return{nodes,edges};}
export function textLabel(value){if(typeof value==='string')return value;if(value&&typeof value.label==='string')return value.label;return '';}
export function journalEvents(value){return list(value).flatMap(entry=>typeof entry==='string'&&entry.trim()?[{kind:'MEMORY',text:entry,id:null}]:events([entry]));}

// A snapshot is context, not another copy of the entire travel chronicle.
export class NarrativeJournal {
 constructor(){this.entries=[];this.reset();}
 reset(){this.entries.length=0;this.character=null;this.room=null;this.region=null;this.scene=new Set();this.feedback='';this.sequence=0;this.visit=0;this.inCombat=false;}
 consume(snapshot,explicit=false){
  if(!snapshot?.character||!snapshot?.room)return [];
  if(this.character!==snapshot.character.id){this.reset();this.character=snapshot.character.id;}
  const scene=events(snapshot.scene),reply=events(snapshot.narrative),stamp=e=>(e.id??'')+e.kind+'\n'+e.text;
  if(!scene.length&&snapshot.room.description)scene.push({kind:'WORLD',text:snapshot.room.description});
  const current=new Set(scene.map(stamp)),moved=this.room!==snapshot.room.id,feedbackKey=JSON.stringify(reply.map(stamp));
  const additions=[];
  if(moved){this.visit++;additions.push({kind:'LOCATION',text:(this.room===null?'Estás en ':'Llegas a ')+snapshot.room.name+'.'});if(this.region&&snapshot.room.region&&this.region!==snapshot.room.region)additions.push({kind:'DISCOVERY',text:'Entras en '+(regionNames[snapshot.room.region]||snapshot.room.region)+'.'});additions.push(...scene);/* Exits are shown in the scene's «Salidas» panel. */}
  // Existing scene details are already in the journal, including explicit observations.
  else if(!explicit)additions.push(...scene.filter(e=>!this.scene.has(stamp(e))));
  if(explicit||feedbackKey!==this.feedback)additions.push(...reply.filter(e=>!current.has(stamp(e))));
  if(explicit&&!moved)additions.push(...scene.filter(e=>!this.scene.has(stamp(e))&&!reply.some(r=>stamp(r)===stamp(e))));
  const urgentReply=new Set(reply.filter(e=>['DANGER','COMBAT','DAMAGE','ACTION','REWARD'].includes(e.kind)).map(stamp));
  const combatReply=this.inCombat||Boolean(snapshot.character.combat)||reply.some(e=>['COMBAT','DAMAGE'].includes(e.kind));
  const unique=new Set(),added=[];
  for(const event of additions){const key=stamp(event);if(unique.has(key))continue;unique.add(key);const entry={...event,key:`${this.character}:${++this.sequence}`,place:snapshot.room.name,room:snapshot.room.id,visit:this.visit,urgent:combatReply&&urgentReply.has(key)};this.entries.push(entry);added.push(entry);}
  if(this.entries.length>100)this.entries.splice(0,this.entries.length-100);
  this.room=snapshot.room.id;this.region=snapshot.room.region;this.scene=current;this.feedback=feedbackKey;this.inCombat=Boolean(snapshot.character.combat);return added;
 }
}

// Learned directions only. No coordinates, inferred opposites, or hidden destinations.
export function orientationMap(value,current){
 const map=knownMap(value),ids=new Set(map.nodes.map(n=>n.id)),directions=new Set(['norte','sur','este','oeste','salir','hogar']);
 const legacy=!Array.isArray(value?.routes),routes=[];
 const raw=legacy?map.edges.flatMap(e=>[{from:e.from,to:e.to},{from:e.to,to:e.from}]):value.routes;
 const seen=new Set();
 for(const route of raw){
  if(!route||!ids.has(route.from)||!ids.has(route.to)||route.from===route.to)continue;
  if(!legacy&&!directions.has(route.direction))continue;
  const key=route.from+'\n'+route.to+'\n'+(route.direction||'');if(seen.has(key))continue;seen.add(key);
  routes.push({from:route.from,to:route.to,...(!legacy?{direction:route.direction}:{}),...(Array.isArray(route.points)?{points:route.points}:{})});
 }
 const position=ids.has(current)?current:null,frontiers=[],frontierSeen=new Set();
 for(const exit of list(value?.frontiers)){
  if(!exit||exit.from!==position||!directions.has(exit.direction)||frontierSeen.has(exit.direction))continue;
  if(routes.some(route=>route.from===position&&route.direction===exit.direction))continue;
  frontierSeen.add(exit.direction);frontiers.push({from:position,direction:exit.direction});
 }
 const paths=new Map();
 for(const exit of list(value?.new_paths)){
  if(!ids.has(exit?.from)||!directions.has(exit.direction))continue;
  if(!paths.has(exit.from))paths.set(exit.from,[]);
  paths.get(exit.from).push(exit.direction);
 }
 const nodes=map.nodes.map(n=>paths.has(n.id)?{...n,newDirections:paths.get(n.id)}:n);
 return {...map,nodes,routes,frontiers,current:position,legacy};
}
export function knownRoute(map,from,to){
 const ids=new Set(list(map?.nodes).map(n=>n.id));if(!ids.has(from)||!ids.has(to))return null;
 if(from===to)return [];
 const queue=[{id:from,steps:[]}],seen=new Set([from]);
 for(let index=0;index<queue.length;index++){
  const current=queue[index];
  for(const edge of list(map.routes)){
   if(edge.from!==current.id||!ids.has(edge.to)||seen.has(edge.to))continue;
   const steps=[...current.steps,{...edge}];if(edge.to===to)return steps;
   seen.add(edge.to);queue.push({id:edge.to,steps});
  }
 }
 return null;
}

// Authoritative positions stay fixed as discovery grows. Legacy snapshots use a schematic.
export function discoveredLayout(map){
 const steps={norte:[0,-1],sur:[0,1],este:[1,0],oeste:[-1,0],salir:[1,1],hogar:[-1,-1]},positions=new Map(),taken=new Set();
 const nodes=[...list(map.nodes)].sort((a,b)=>a.id.localeCompare(b.id)),routes=[...list(map.routes)].sort((a,b)=>(a.from+'\n'+a.to+'\n'+a.direction).localeCompare(b.from+'\n'+b.to+'\n'+b.direction));
 for(const node of nodes)if(Array.isArray(node.position)&&node.position.length===2&&node.position.every(Number.isSafeInteger)){positions.set(node.id,[...node.position]);taken.add(node.position.join(','));}
 if(positions.size===nodes.length)return positions;
 let component=0;
 for(const node of nodes){
  if(!positions.has(node.id)){let start=[component*3,0];while(taken.has(start.join(',')))start[0]++;positions.set(node.id,start);taken.add(start.join(','));component++;}
  const queue=[node.id],visited=new Set();
  for(let index=0;index<queue.length;index++){
   const from=queue[index];if(visited.has(from))continue;visited.add(from);const [x,y]=positions.get(from);
   for(const route of routes){if(route.from!==from||!nodes.some(n=>n.id===route.to))continue;if(!positions.has(route.to)){const [dx,dy]=steps[route.direction]||[1,0];let cell=[x+dx,y+dy];while(taken.has(cell.join(',')))cell=[cell[0]+dx,cell[1]+dy];positions.set(route.to,cell);taken.add(cell.join(','));}if(!visited.has(route.to))queue.push(route.to);}
  }
 }
 return positions;
}

let lastDiscoveredPaths=null;
// Half-quarter-tile lanes avoid rooms and shared road segments. Ports use real exits.
export function discoveredPaths(map,positions){
 if(!positions.size)return [];
 const vectors={norte:[0,-1],sur:[0,1],este:[1,0],oeste:[-1,0],salir:[1,0],hogar:[-1,0]},blocked=new Set(),usedEdges=new Set(),links=[],seen=new Set(),ports=new Map();
 const key=p=>p.join(','),edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
 for(const [x,y] of positions.values())for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)blocked.add(key([x*8+dx,y*8+dy]));
 const cells=[...positions.values()],minX=Math.min(...cells.map(p=>p[0]*8))-8,maxX=Math.max(...cells.map(p=>p[0]*8))+8,minY=Math.min(...cells.map(p=>p[1]*8))-8,maxY=Math.max(...cells.map(p=>p[1]*8))+8;
 const routes=[...list(map.routes)].sort((a,b)=>(a.from+'\n'+a.to+'\n'+a.direction).localeCompare(b.from+'\n'+b.to+'\n'+b.direction));
 const cacheKey=JSON.stringify([[...positions].sort((a,b)=>a[0].localeCompare(b[0])),routes.map(r=>[r.from,r.to,r.direction,r.points])]);if(lastDiscoveredPaths?.key===cacheKey)return lastDiscoveredPaths.links;
 function port(id,direction,override){const vector=override||vectors[direction]||[1,0],center=positions.get(id).map(v=>v*8),name=id+'\n'+direction,index=ports.get(name)||0;ports.set(name,index+1);const offset=index===0?0:index%2?Math.ceil(index/2):-index/2;return center.map((v,i)=>v+vector[i]*3+(i===0?-vector[1]:vector[0])*offset);}
 for(const route of routes){
  if(!positions.has(route.from)||!positions.has(route.to)||route.from===route.to)continue;
  const pair=[route.from,route.to].sort().join('\n');if(seen.has(pair))continue;seen.add(pair);
  const reverse=routes.find(r=>r.from===route.to&&r.to===route.from),origin=positions.get(route.from),destination=positions.get(route.to);
  const validPath=points=>Array.isArray(points)&&points.length>=2&&points.length<=10000&&points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Number.isSafeInteger(v*2)))&&points[0].every((v,i)=>v===origin[i]*4)&&points.at(-1).every((v,i)=>v===destination[i]*4);
  const reversed=Array.isArray(reverse?.points)?[...reverse.points].reverse():null,canonical=validPath(route.points)?route.points:validPath(reversed)?reversed:null;
  if(canonical){const points=canonical.map(p=>[...p]);for(let i=2;i<points.length-1;i++)usedEdges.add(edgeKey(points[i-1].map(v=>v*2),points[i].map(v=>v*2)));links.push({from:route.from,to:route.to,direction:route.direction,reverse:reverse?.direction,points,crossings:[]});continue;}
  const dx=destination[0]-origin[0],dy=destination[1]-origin[1],toward=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'este':'oeste'):(dy>=0?'sur':'norte'),opposite={norte:'sur',sur:'norte',este:'oeste',oeste:'este'},out=['norte','sur','este','oeste'].includes(route.direction)?route.direction:toward,back=['norte','sur','este','oeste'].includes(reverse?.direction)?reverse.direction:opposite[toward];
  // Home is an abstract entrance, not another public cardinal street.
  if(['salir','hogar'].includes(route.direction)&&Math.abs(dx)===Math.abs(dy)&&dx!==0){
   const count=Math.abs(dx)*8,points=Array.from({length:count+1},(_,i)=>origin.map((v,axis)=>v*4+(destination[axis]-v)*4*i/count));
   const clear=points.every(point=>[...positions].every(([id,p])=>id===route.from||id===route.to||Math.abs(point[0]-p[0]*4)>1||Math.abs(point[1]-p[1]*4)>1));
   if(clear){links.push({from:route.from,to:route.to,direction:route.direction,reverse:reverse?.direction,points,crossings:[]});continue;}
  }
  const from=positions.get(route.from).map(v=>v*8),to=positions.get(route.to).map(v=>v*8),start=port(route.from,route.direction==='salir'||route.direction==='hogar'?route.direction:out,['salir','hogar'].includes(route.direction)?[Math.sign(dx),Math.sign(dy)]:null),end=port(route.to,['salir','hogar'].includes(reverse?.direction)?reverse.direction:back,['salir','hogar'].includes(reverse?.direction)?[-Math.sign(dx),-Math.sign(dy)]:null),goal=key(end),parent=new Map([[key(start),null]]),cost=new Map([[key(start),0]]),heap=[];
  // Length wins first; among equally short paths prefer few bends, not staircases.
  const stepCost=10000,steps=[[0,-1],[1,0],[0,1],[-1,0]],stateKey=(p,d)=>key(p)+'/'+d;
  const initialDirection=steps.findIndex(v=>v[0]===vectors[out]?.[0]&&v[1]===vectors[out]?.[1]),initial=stateKey(start,initialDirection);
  parent.clear();cost.clear();parent.set(initial,null);cost.set(initial,0);
  const states=new Map([[initial,{p:start,d:initialDirection}]]),score=p=>(Math.abs(p[0]-end[0])+Math.abs(p[1]-end[1]))*stepCost;
  let sequence=0;
  const less=(a,b)=>a.f<b.f||(a.f===b.f&&(a.h<b.h||(a.h===b.h&&a.sequence<b.sequence)));
  function push(p,d,g){const h=score(p),item={p,d,g,h,f:g+h,sequence:sequence++};heap.push(item);let i=heap.length-1;while(i){const j=(i-1)>>1;if(!less(item,heap[j]))break;heap[i]=heap[j];i=j;}heap[i]=item;}
  function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&less(heap[j+1],heap[j]))j++;if(!less(heap[j],last))break;heap[i]=heap[j];i=j;}heap[i]=last;}return first;}
  push(start,initialDirection,0);let finish=null;
  while(heap.length){const {p,d,g}=pop(),current=stateKey(p,d);if(g!==cost.get(current))continue;if(key(p)===goal){finish=current;break;}
   for(let next=0;next<steps.length;next++){const v=steps[next],cell=p.map((n,i)=>n+v[i]),k=key(cell),nextKey=stateKey(cell,next),nextCost=g+stepCost+(d>=0&&d!==next?1:0);if(cell[0]<minX||cell[0]>maxX||cell[1]<minY||cell[1]>maxY||blocked.has(k)||usedEdges.has(edgeKey(p,cell))||nextCost>=(cost.get(nextKey)??Infinity))continue;cost.set(nextKey,nextCost);parent.set(nextKey,current);states.set(nextKey,{p:cell,d:next});push(cell,next,nextCost);}
  }
  if(!finish)continue;
  const path=[];for(let current=finish;current;current=parent.get(current))path.unshift(states.get(current).p);
  for(let i=1;i<path.length;i++)usedEdges.add(edgeKey(path[i-1],path[i]));
  const points=[from,...path,to].map(p=>p.map(v=>v/2));
  links.push({from:route.from,to:route.to,direction:route.direction,reverse:reverse?.direction,points,crossings:[]});
 }
 // Crossings are not junctions. The later road gets a visual gap at each crossing.
 const visiblePoints=new Set();for(const link of links){const own=new Set();for(const point of link.points.slice(1,-1)){const pointKey=key(point);if(visiblePoints.has(pointKey)&&!own.has(pointKey))link.crossings.push([...point]);own.add(pointKey);}for(const pointKey of own)visiblePoints.add(pointKey);}
 lastDiscoveredPaths={key:cacheKey,links};return links;
}

export const speciesPortraits=Object.fromEntries(['humano','felaryn','dravak','marevyn','vesperi'].map(id=>[id,`/client/art/species/${id}-anime-v1.webp`]));

export const placeIllustrations={"valdren_plaza":{"name":"Valdren","illustration":"/client/art/places/valdren-anime-v1.webp","caption":"Representación del pueblo; la hora y el clima se describen en la lectura."},"khariel_centro":{"name":"Khariel","illustration":"/client/art/places/khariel-anime-v1.webp","caption":"Representación del pueblo; la hora y el clima se describen en la lectura."},"brumak_centro":{"name":"Brumak","illustration":"/client/art/places/brumak-anime-v1.webp","caption":"Representación del pueblo; la hora y el clima se describen en la lectura."},"narevia_centro":{"name":"Narevia","illustration":"/client/art/places/narevia-anime-v1.webp","caption":"Representación del pueblo; la hora y el clima se describen en la lectura."},"velmora_centro":{"name":"Velmora","illustration":"/client/art/places/velmora-anime-v1.webp","caption":"Representación del pueblo; la hora y el clima se describen en la lectura."},"vaisgard_mercado":{"name":"Vaisgard","illustration":"/client/art/places/vaisgard-anime-v1.webp","caption":"Representación del pueblo; la hora y el clima se describen en la lectura."}};

Object.assign(placeIllustrations,{
  "veyra_plaza_rutas": {
    "name": "Plaza de las Cinco Rutas",
    "illustration": "/client/art/places/veyra_plaza_rutas-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_plaza_rutas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_barrio_cargas": {
    "name": "Calle de los almacenes",
    "illustration": "/client/art/places/veyra_barrio_cargas-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_barrio_cargas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_calle_toldos": {
    "name": "Calle de los Toldos Remendados",
    "illustration": "/client/art/places/veyra_calle_toldos-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_calle_toldos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_patio_agua": {
    "name": "Patio del agua",
    "illustration": "/client/art/places/veyra_patio_agua-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_patio_agua-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_puerta_alta": {
    "name": "Puerta del Camino Alto",
    "illustration": "/client/art/places/veyra_puerta_alta-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_puerta_alta-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_puerta_piedra": {
    "name": "Puerta del camino de Korven",
    "illustration": "/client/art/places/veyra_puerta_piedra-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_puerta_piedra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_puerta_sombra": {
    "name": "Puerta del bosque",
    "illustration": "/client/art/places/veyra_puerta_sombra-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_puerta_sombra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_puerta_campos": {
    "name": "Puerta de los Campos",
    "illustration": "/client/art/places/veyra_puerta_campos-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_puerta_campos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_patio_porte": {
    "name": "Patio de los animales",
    "illustration": "/client/art/places/veyra_patio_porte-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_patio_porte-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_huertos": {
    "name": "Corredor de los Huertos",
    "illustration": "/client/art/places/valdren_huertos-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_huertos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_patio_senales": {
    "name": "Patio de mensajes",
    "illustration": "/client/art/places/veyra_patio_senales-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_patio_senales-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_puerta_juncos": {
    "name": "Puerta de los canales",
    "illustration": "/client/art/places/veyra_puerta_juncos-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_puerta_juncos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_pozo": {
    "name": "Pozo de las Dos Cuerdas",
    "illustration": "/client/art/places/valdren_pozo-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_pozo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_patio_carros": {
    "name": "Patio de los carros",
    "illustration": "/client/art/places/valdren_patio_carros-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_patio_carros-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_graneros": {
    "name": "Paso entre los Graneros",
    "illustration": "/client/art/places/valdren_graneros-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_graneros-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_calle_alta": {
    "name": "Calle de la fragua",
    "illustration": "/client/art/places/valdren_calle_alta-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_calle_alta-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_patio_ropa": {
    "name": "Patio de ropa",
    "illustration": "/client/art/places/valdren_patio_ropa-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_patio_ropa-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_mercado_cintas": {
    "name": "Mercado de las cintas",
    "illustration": "/client/art/places/hoshai_mercado_cintas-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_mercado_cintas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_patio_hogares": {
    "name": "Patio de las casas",
    "illustration": "/client/art/places/hoshai_patio_hogares-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_patio_hogares-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_calle_fachadas": {
    "name": "Calle de las casas",
    "illustration": "/client/art/places/korven_calle_fachadas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_calle_fachadas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_patio_lavado": {
    "name": "Patio de lavado",
    "illustration": "/client/art/places/korven_patio_lavado-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_patio_lavado-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_mercado_hojas": {
    "name": "Mercado de Narevia",
    "illustration": "/client/art/places/lethra_mercado_hojas-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_mercado_hojas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_muelle_vecinal": {
    "name": "Muelle de las cestas",
    "illustration": "/client/art/places/lethra_muelle_vecinal-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_muelle_vecinal-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_patio_ventanas": {
    "name": "Patio de las ventanas",
    "illustration": "/client/art/places/lethra_patio_ventanas-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_patio_ventanas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_mercado_setas": {
    "name": "Mercado de Velmora",
    "illustration": "/client/art/places/nhal_mercado_setas-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_mercado_setas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_patio_relato": {
    "name": "Patio de reuniones",
    "illustration": "/client/art/places/nhal_patio_relato-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_patio_relato-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_calle_hogares": {
    "name": "Calle de las casas",
    "illustration": "/client/art/places/nhal_calle_hogares-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_calle_hogares-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_umbral_velmora": {
    "name": "Entrada de Velmora",
    "illustration": "/client/art/places/nhal_umbral_velmora-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_umbral_velmora-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_calzada": {
    "name": "Calzada de piedra",
    "illustration": "/client/art/places/edran_calzada-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_calzada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_casa_camino": {
    "name": "Casa del camino",
    "illustration": "/client/art/places/edran_casa_camino-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_casa_camino-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_terraplen": {
    "name": "Terraplén de la Subida",
    "illustration": "/client/art/places/edran_terraplen-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_terraplen-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_era": {
    "name": "Era de los campos",
    "illustration": "/client/art/places/edran_era-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_era-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_hito_campos": {
    "name": "Paso hacia Veyra",
    "illustration": "/client/art/places/edran_hito_campos-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_hito_campos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_zanja_antigua": {
    "name": "Zanja seca",
    "illustration": "/client/art/places/edran_zanja_antigua-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_zanja_antigua-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_surcos": {
    "name": "Campo de surcos",
    "illustration": "/client/art/places/edran_surcos-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_surcos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_acequia": {
    "name": "Curva de la Acequia",
    "illustration": "/client/art/places/edran_acequia-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_acequia-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_salida_huertos": {
    "name": "Salida de las Cercas Bajas",
    "illustration": "/client/art/places/edran_salida_huertos-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_salida_huertos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_rampa_grava": {
    "name": "Subida de grava",
    "illustration": "/client/art/places/veyra_rampa_grava-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_rampa_grava-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_estribacion": {
    "name": "Primera subida",
    "illustration": "/client/art/places/hoshai_estribacion-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_estribacion-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_repecho_raices": {
    "name": "Cuesta de las raíces",
    "illustration": "/client/art/places/hoshai_repecho_raices-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_repecho_raices-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_descanso_tres_piedras": {
    "name": "Descanso de las Tres Piedras",
    "illustration": "/client/art/places/hoshai_descanso_tres_piedras-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_descanso_tres_piedras-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_pared_goteo": {
    "name": "Pared húmeda",
    "illustration": "/client/art/places/hoshai_pared_goteo-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_pared_goteo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_pinar_discontinuo": {
    "name": "Pinar abierto",
    "illustration": "/client/art/places/hoshai_pinar_discontinuo-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_pinar_discontinuo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_agua_fria": {
    "name": "Cruce de agua fría",
    "illustration": "/client/art/places/hoshai_agua_fria-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_agua_fria-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_ladera_hitos": {
    "name": "Ladera de las señales",
    "illustration": "/client/art/places/hoshai_ladera_hitos-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_ladera_hitos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_cuello_roca": {
    "name": "Paso entre paredes",
    "illustration": "/client/art/places/hoshai_cuello_roca-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_cuello_roca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_escalones_sol": {
    "name": "Escalones al sol",
    "illustration": "/client/art/places/hoshai_escalones_sol-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_escalones_sol-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});

const townArtKeys={edran:'valdren_plaza',hoshai:'khariel_centro',korven:'brumak_centro',lethra:'narevia_centro',nhal:'velmora_centro',veyra:'vaisgard_mercado'};
const homeArtNames={edran:'valdren',hoshai:'khariel',korven:'brumak',lethra:'narevia',nhal:'velmora'};
placeIllustrations.valdren_fragua={name:'Fragua de Valdren',illustration:'/client/art/places/valdren-fragua-anime-v1.webp',thumbnail:'/client/art/places/valdren-fragua-anime-v1-thumb.webp',caption:'La fragua compra armas sobrantes y permite mejorar el filo; las acciones disponibles dependen de lo que llevas.'};
// Additional environmental views: agent-reviewed delivery, 2026-10-08; fixed views, no time/weather state.
Object.assign(placeIllustrations,{
  "hoshai_terraza_cargas": {
    "name": "Terraza de las cargas",
    "illustration": "/client/art/places/hoshai_terraza_cargas-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_terraza_cargas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_loma_cascajo": {
    "name": "Loma de las piedras claras",
    "illustration": "/client/art/places/korven_loma_cascajo-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_loma_cascajo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_cauce_duro": {
    "name": "Cauce seco",
    "illustration": "/client/art/places/korven_cauce_duro-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_cauce_duro-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_meseta_baja": {
    "name": "Meseta de las dos piedras",
    "illustration": "/client/art/places/korven_meseta_baja-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_meseta_baja-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_terraplen_roca": {
    "name": "Camino de piedra",
    "illustration": "/client/art/places/veyra_terraplen_roca-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_terraplen_roca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_pared_sotavento": {
    "name": "Pared que corta el viento",
    "illustration": "/client/art/places/korven_pared_sotavento-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_pared_sotavento-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_hitos_paso": {
    "name": "Camino de los mojones",
    "illustration": "/client/art/places/korven_hitos_paso-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_hitos_paso-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_hendidura_transito": {
    "name": "Paso estrecho",
    "illustration": "/client/art/places/korven_hendidura_transito-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_hendidura_transito-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_asiento_revision": {
    "name": "Banco de revisión",
    "illustration": "/client/art/places/korven_asiento_revision-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_asiento_revision-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_hondonada_canales": {
    "name": "Cruce de canales",
    "illustration": "/client/art/places/veyra_hondonada_canales-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_hondonada_canales-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_ribera_seca": {
    "name": "Ribera seca",
    "illustration": "/client/art/places/lethra_ribera_seca-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_ribera_seca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_tierra_esponjosa": {
    "name": "Tierra blanda",
    "illustration": "/client/art/places/lethra_tierra_esponjosa-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_tierra_esponjosa-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_juncal_abierto": {
    "name": "Paso entre los juncos",
    "illustration": "/client/art/places/lethra_juncal_abierto-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_juncal_abierto-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_cruce_canales": {
    "name": "Cruce de canales",
    "illustration": "/client/art/places/lethra_cruce_canales-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_cruce_canales-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_ribera_firme": {
    "name": "Ribera de las cargas",
    "illustration": "/client/art/places/lethra_ribera_firme-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_ribera_firme-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_pasarela_curva": {
    "name": "Pasarela curva",
    "illustration": "/client/art/places/lethra_pasarela_curva-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_pasarela_curva-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_embarcadero_camino": {
    "name": "Embarcadero del camino",
    "illustration": "/client/art/places/lethra_embarcadero_camino-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_embarcadero_camino-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_senda_elevada": {
    "name": "Senda sobre el agua",
    "illustration": "/client/art/places/lethra_senda_elevada-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_senda_elevada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_tablas_primeras": {
    "name": "Primeras tablas",
    "illustration": "/client/art/places/lethra_tablas_primeras-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_tablas_primeras-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_lindero_arboles": {
    "name": "Entrada al bosque",
    "illustration": "/client/art/places/veyra_lindero_arboles-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_lindero_arboles-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_arbol_umbral": {
    "name": "Primer árbol del bosque",
    "illustration": "/client/art/places/nhal_arbol_umbral-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_arbol_umbral-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_suelo_hojas": {
    "name": "Sendero de hojas",
    "illustration": "/client/art/places/nhal_suelo_hojas-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_suelo_hojas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_tronco_acostado": {
    "name": "Tronco caído",
    "illustration": "/client/art/places/nhal_tronco_acostado-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_tronco_acostado-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_corteza_clara": {
    "name": "Árbol de corteza clara",
    "illustration": "/client/art/places/nhal_corteza_clara-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_corteza_clara-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_raices_altas": {
    "name": "Paso de las raíces altas",
    "illustration": "/client/art/places/nhal_raices_altas-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_raices_altas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_piedras_musgo": {
    "name": "Piedras con musgo",
    "illustration": "/client/art/places/nhal_piedras_musgo-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_piedras_musgo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_puente_bajo": {
    "name": "Puente entre árboles",
    "illustration": "/client/art/places/nhal_puente_bajo-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_puente_bajo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_helechos_bajos": {
    "name": "Sendero de helechos",
    "illustration": "/client/art/places/nhal_helechos_bajos-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_helechos_bajos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_almacen_grano": {
    "name": "Almacén de grano",
    "illustration": "/client/art/places/korven_almacen_grano-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_almacen_grano-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_senda_viento": {
    "name": "Senda del viento",
    "illustration": "/client/art/places/korven_senda_viento-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_senda_viento-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_borde_tierra": {
    "name": "Parada de los Cardos",
    "illustration": "/client/art/places/korven_borde_tierra-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_borde_tierra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_linde_piedra": {
    "name": "Paso hacia Korven",
    "illustration": "/client/art/places/edran_linde_piedra-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_linde_piedra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_ladera_piedra": {
    "name": "Ladera de los cestos",
    "illustration": "/client/art/places/edran_ladera_piedra-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_ladera_piedra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_prado": {
    "name": "Prado de las Marcas Anchas",
    "illustration": "/client/art/places/edran_prado-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_prado-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_loma": {
    "name": "Loma del Pasto Cortado",
    "illustration": "/client/art/places/edran_loma-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_loma-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_lindero": {
    "name": "Lindero de la Piedra Hundida",
    "illustration": "/client/art/places/edran_lindero-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_lindero-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_senda_dosel": {
    "name": "Senda de los árboles altos",
    "illustration": "/client/art/places/hoshai_senda_dosel-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_senda_dosel-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_estacion_cuerda": {
    "name": "Parada del cordel",
    "illustration": "/client/art/places/hoshai_estacion_cuerda-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_estacion_cuerda-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_relevo_altura": {
    "name": "Alto de las Raíces",
    "illustration": "/client/art/places/nhal_relevo_altura-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_relevo_altura-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_roca_entre_copas": {
    "name": "Roca entre los árboles",
    "illustration": "/client/art/places/nhal_roca_entre_copas-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_roca_entre_copas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_sendero_altura": {
    "name": "Subida entre árboles",
    "illustration": "/client/art/places/nhal_sendero_altura-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_sendero_altura-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_agua_sombreada": {
    "name": "Cauce bajo los árboles",
    "illustration": "/client/art/places/nhal_agua_sombreada-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_agua_sombreada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_ribera_relevo": {
    "name": "Paso hacia Lethra",
    "illustration": "/client/art/places/nhal_ribera_relevo-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_ribera_relevo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_relevo_raices": {
    "name": "Orilla Velada",
    "illustration": "/client/art/places/lethra_relevo_raices-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_relevo_raices-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_ribera_sombra": {
    "name": "Ribera sombreada",
    "illustration": "/client/art/places/lethra_ribera_sombra-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_ribera_sombra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});

Object.assign(placeIllustrations,{
  "valdren_cobertizo": {
    "name": "Cobertizo de los carros",
    "illustration": "/client/art/places/valdren_cobertizo-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_cobertizo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_comedor": {
    "name": "Comedor de Elva",
    "illustration": "/client/art/places/valdren_comedor-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_comedor-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_canal_entrada": {
    "name": "Entrada del canal cubierto",
    "illustration": "/client/art/places/edran_canal_entrada-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_canal_entrada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_canal_bifurcacion": {
    "name": "Bifurcación del canal",
    "illustration": "/client/art/places/edran_canal_bifurcacion-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_canal_bifurcacion-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_canal_compuerta": {
    "name": "Compuerta abierta",
    "illustration": "/client/art/places/edran_canal_compuerta-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_canal_compuerta-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_canal_herramientas": {
    "name": "Cámara de herramientas",
    "illustration": "/client/art/places/edran_canal_herramientas-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_canal_herramientas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_canal_refugio": {
    "name": "Refugio junto al canal",
    "illustration": "/client/art/places/edran_canal_refugio-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_canal_refugio-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_canal_repisa": {
    "name": "Repisa de las cuñas",
    "illustration": "/client/art/places/edran_canal_repisa-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_canal_repisa-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_archivo_cargas": {
    "name": "Archivo de cargas",
    "illustration": "/client/art/places/veyra_archivo_cargas-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_archivo_cargas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_casa_semillas": {
    "name": "Casa de semillas",
    "illustration": "/client/art/places/valdren_casa_semillas-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_casa_semillas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "valdren_cuidado": {
    "name": "Casa de cuidados",
    "illustration": "/client/art/places/valdren_cuidado-anime-v1.webp",
    "thumbnail": "/client/art/places/valdren_cuidado-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_umbral_elin": {
    "name": "Puerta de Elin",
    "illustration": "/client/art/places/nhal_umbral_elin-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_umbral_elin-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_senda_recipiente": {
    "name": "Senda hacia Elin",
    "illustration": "/client/art/places/nhal_senda_recipiente-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_senda_recipiente-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_taller_cortezas": {
    "name": "Taller de madera",
    "illustration": "/client/art/places/nhal_taller_cortezas-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_taller_cortezas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_secadero_sombra": {
    "name": "Secadero del taller",
    "illustration": "/client/art/places/nhal_secadero_sombra-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_secadero_sombra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_cocina_raices": {
    "name": "Cocina del bosque",
    "illustration": "/client/art/places/nhal_cocina_raices-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_cocina_raices-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});
Object.assign(placeIllustrations,{
  "edran_reparo": {
    "name": "Refugio del camino",
    "illustration": "/client/art/places/edran_reparo-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_reparo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_sendero_juncos": {
    "name": "Sendero del Agua Oculta",
    "illustration": "/client/art/places/edran_sendero_juncos-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_sendero_juncos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_puente_juncos": {
    "name": "Vado de Juncos",
    "illustration": "/client/art/places/edran_puente_juncos-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_puente_juncos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_hito_tierra": {
    "name": "Cruce del puente",
    "illustration": "/client/art/places/lethra_hito_tierra-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_hito_tierra-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_ribera_oeste": {
    "name": "Ribera hacia Edran",
    "illustration": "/client/art/places/lethra_ribera_oeste-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_ribera_oeste-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});
Object.assign(placeIllustrations,{
  "edran_cobertizo_campo": {
    "name": "Cobertizo de las Estacas Numeradas",
    "illustration": "/client/art/places/edran_cobertizo_campo-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_cobertizo_campo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_arboleda": {
    "name": "Arboleda de los tres árboles",
    "illustration": "/client/art/places/edran_arboleda-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_arboleda-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_sendero_regreso": {
    "name": "Senda de regreso",
    "illustration": "/client/art/places/edran_sendero_regreso-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_sendero_regreso-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_camino_carros": {
    "name": "Camino de carros",
    "illustration": "/client/art/places/edran_camino_carros-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_camino_carros-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_sala_cuidados": {
    "name": "Cuarto de cuidados de Velmora",
    "illustration": "/client/art/places/nhal_sala_cuidados-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_sala_cuidados-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_claro_silencio": {
    "name": "Claro tranquilo",
    "illustration": "/client/art/places/nhal_claro_silencio-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_claro_silencio-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_raiz_marcada": {
    "name": "Raíz marcada",
    "illustration": "/client/art/places/nhal_raiz_marcada-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_raiz_marcada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "nhal_rincon_semillas": {
    "name": "Rincón de semillas",
    "illustration": "/client/art/places/nhal_rincon_semillas-anime-v1.webp",
    "thumbnail": "/client/art/places/nhal_rincon_semillas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_sala_cuidados": {
    "name": "Casa de cuidados de Brumak",
    "illustration": "/client/art/places/korven_sala_cuidados-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_sala_cuidados-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_sala_cuidados": {
    "name": "Plataforma de cuidados de Narevia",
    "illustration": "/client/art/places/lethra_sala_cuidados-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_sala_cuidados-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_sala_cuidados": {
    "name": "Cuarto de cuidados de Vaisgard",
    "illustration": "/client/art/places/veyra_sala_cuidados-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_sala_cuidados-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_sala_cuidados": {
    "name": "Asiento de cuidados de Khariel",
    "illustration": "/client/art/places/hoshai_sala_cuidados-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_sala_cuidados-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_taller_apoyos": {
    "name": "Taller de Khariel",
    "illustration": "/client/art/places/hoshai_taller_apoyos-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_taller_apoyos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_lavadero_roca": {
    "name": "Lavadero de roca",
    "illustration": "/client/art/places/hoshai_lavadero_roca-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_lavadero_roca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_deposito_comun": {
    "name": "Depósito de herramientas",
    "illustration": "/client/art/places/hoshai_deposito_comun-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_deposito_comun-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_balcon_valle": {
    "name": "Balcón sobre el valle",
    "illustration": "/client/art/places/hoshai_balcon_valle-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_balcon_valle-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_caseta_revision": {
    "name": "Caseta del camino",
    "illustration": "/client/art/places/hoshai_caseta_revision-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_caseta_revision-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_mirador_nudo": {
    "name": "Mirador de la cuerda",
    "illustration": "/client/art/places/hoshai_mirador_nudo-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_mirador_nudo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_abrigo_pinas": {
    "name": "Refugio de las piñas",
    "illustration": "/client/art/places/hoshai_abrigo_pinas-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_abrigo_pinas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_collado_pino": {
    "name": "Paso del último pino",
    "illustration": "/client/art/places/hoshai_collado_pino-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_collado_pino-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_aprisco_abierto": {
    "name": "Refugio del rebaño",
    "illustration": "/client/art/places/hoshai_aprisco_abierto-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_aprisco_abierto-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_hombro_lajas": {
    "name": "Camino de las lajas",
    "illustration": "/client/art/places/hoshai_hombro_lajas-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_hombro_lajas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_garganta_oeste": {
    "name": "Garganta hacia Korven",
    "illustration": "/client/art/places/hoshai_garganta_oeste-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_garganta_oeste-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_meseta_relevo": {
    "name": "Refugio de Lajas",
    "illustration": "/client/art/places/korven_meseta_relevo-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_meseta_relevo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_campamento_lona": {
    "name": "Campamento de la lona azul",
    "illustration": "/client/art/places/hoshai_campamento_lona-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_campamento_lona-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "hoshai_cajas_camino": {
    "name": "Cajas bajo la terraza",
    "illustration": "/client/art/places/hoshai_cajas_camino-anime-v1.webp",
    "thumbnail": "/client/art/places/hoshai_cajas_camino-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_almacen_entrada": {
    "name": "Puerta del almacén viejo",
    "illustration": "/client/art/places/korven_almacen_entrada-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_almacen_entrada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_taller_juntas": {
    "name": "Taller de Brumak",
    "illustration": "/client/art/places/korven_taller_juntas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_taller_juntas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_deposito_cubiertas": {
    "name": "Depósito de cubiertas",
    "illustration": "/client/art/places/korven_deposito_cubiertas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_deposito_cubiertas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_almacen_cruce": {
    "name": "Cruce de los sacos vacíos",
    "illustration": "/client/art/places/korven_almacen_cruce-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_almacen_cruce-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_almacen_balanzas": {
    "name": "Mesa de pesaje",
    "illustration": "/client/art/places/korven_almacen_balanzas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_almacen_balanzas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_almacen_fondo": {
    "name": "Depósito del fondo",
    "illustration": "/client/art/places/korven_almacen_fondo-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_almacen_fondo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_almacen_lateral": {
    "name": "Pasillo detrás de los sacos",
    "illustration": "/client/art/places/korven_almacen_lateral-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_almacen_lateral-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_cisterna_comun": {
    "name": "Cisterna común",
    "illustration": "/client/art/places/korven_cisterna_comun-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_cisterna_comun-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_mirador_grietas": {
    "name": "Mirador de las grietas",
    "illustration": "/client/art/places/korven_mirador_grietas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_mirador_grietas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_cauce_observacion": {
    "name": "Cauce de piedras movidas",
    "illustration": "/client/art/places/korven_cauce_observacion-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_cauce_observacion-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_plataforma_escucha": {
    "name": "Plataforma de escucha",
    "illustration": "/client/art/places/korven_plataforma_escucha-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_plataforma_escucha-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_registro_cauce": {
    "name": "Registro del cauce",
    "illustration": "/client/art/places/korven_registro_cauce-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_registro_cauce-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_roca_cascaron": {
    "name": "Roca de los líquenes",
    "illustration": "/client/art/places/korven_roca_cascaron-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_roca_cascaron-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});
Object.assign(placeIllustrations,{
  "lethra_taller_fibras": {
    "name": "Taller de fibras",
    "illustration": "/client/art/places/lethra_taller_fibras-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_taller_fibras-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_plataforma_secado": {
    "name": "Plataforma de secado",
    "illustration": "/client/art/places/lethra_plataforma_secado-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_plataforma_secado-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_banco_conversacion": {
    "name": "Banco junto al canal",
    "illustration": "/client/art/places/lethra_banco_conversacion-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_banco_conversacion-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_cocina_reunion": {
    "name": "Cocina vecinal",
    "illustration": "/client/art/places/lethra_cocina_reunion-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_cocina_reunion-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_cuidado_barcas": {
    "name": "Patio de las barcas",
    "illustration": "/client/art/places/lethra_cuidado_barcas-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_cuidado_barcas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_banco_barro": {
    "name": "Banco de barro",
    "illustration": "/client/art/places/lethra_banco_barro-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_banco_barro-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_orilla_silente": {
    "name": "Orilla del canal",
    "illustration": "/client/art/places/lethra_orilla_silente-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_orilla_silente-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_raices_observacion": {
    "name": "Raíces junto al agua",
    "illustration": "/client/art/places/lethra_raices_observacion-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_raices_observacion-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "lethra_escucha_aves": {
    "name": "Orilla de las aves",
    "illustration": "/client/art/places/lethra_escucha_aves-anime-v1.webp",
    "thumbnail": "/client/art/places/lethra_escucha_aves-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_desvio_horno": {
    "name": "Desvío al horno",
    "illustration": "/client/art/places/korven_desvio_horno-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_desvio_horno-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_horno_reposo": {
    "name": "Horno viejo",
    "illustration": "/client/art/places/korven_horno_reposo-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_horno_reposo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_entrante_piezas": {
    "name": "Rincón de las muestras",
    "illustration": "/client/art/places/korven_entrante_piezas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_entrante_piezas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_cantera_callada": {
    "name": "Cantera vieja",
    "illustration": "/client/art/places/veyra_cantera_callada-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_cantera_callada-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_huerta_baja": {
    "name": "Huerta bajo las Escaleras",
    "illustration": "/client/art/places/veyra_huerta_baja-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_huerta_baja-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_colina_vista": {
    "name": "Colina de las Procedencias",
    "illustration": "/client/art/places/veyra_colina_vista-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_colina_vista-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_vega_abierta": {
    "name": "Vega abierta",
    "illustration": "/client/art/places/veyra_vega_abierta-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_vega_abierta-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_pastos_exteriores": {
    "name": "Camino de los pastos",
    "illustration": "/client/art/places/veyra_pastos_exteriores-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_pastos_exteriores-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_acequia_exterior": {
    "name": "Camino sobre la acequia",
    "illustration": "/client/art/places/veyra_acequia_exterior-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_acequia_exterior-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_vista_cuenca": {
    "name": "Mirador de la cuenca",
    "illustration": "/client/art/places/edran_vista_cuenca-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_vista_cuenca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_estanque": {
    "name": "Estanque del Reflejo Partido",
    "illustration": "/client/art/places/edran_estanque-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_estanque-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_sauces": {
    "name": "Borde de los Sauces Bajos",
    "illustration": "/client/art/places/edran_sauces-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_sauces-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_bajo_humedo": {
    "name": "Hondonada húmeda",
    "illustration": "/client/art/places/edran_bajo_humedo-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_bajo_humedo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "edran_parcela_vieja": {
    "name": "Parcela vieja",
    "illustration": "/client/art/places/edran_parcela_vieja-anime-v1.webp",
    "thumbnail": "/client/art/places/edran_parcela_vieja-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});
Object.assign(placeIllustrations,{
  "veyra_mazmorra_umbral": {
    "name": "Umbral del Bastión de las Aguas",
    "illustration": "/client/art/places/veyra_mazmorra_umbral-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_umbral-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_cuencas": {
    "name": "Distribuidor de las Tres Cuencas",
    "illustration": "/client/art/places/veyra_mazmorra_cuencas-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_cuencas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_caudal": {
    "name": "Galería del Caudal Sumergido",
    "illustration": "/client/art/places/veyra_mazmorra_caudal-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_caudal-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_cornisa": {
    "name": "Fractura de la Cornisa Alta",
    "illustration": "/client/art/places/veyra_mazmorra_cornisa-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_cornisa-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_mecanismo": {
    "name": "Cámara del Trinquete Central",
    "illustration": "/client/art/places/veyra_mazmorra_mecanismo-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_mecanismo-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_galeria_ecos": {
    "name": "Galería de las Losas Sonoras",
    "illustration": "/client/art/places/veyra_mazmorra_galeria_ecos-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_galeria_ecos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_boveda_guardian": {
    "name": "Bóveda de las Aguas Antiguas",
    "illustration": "/client/art/places/veyra_mazmorra_boveda_guardian-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_boveda_guardian-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "veyra_mazmorra_recorridos_fin": {
    "name": "Sagrario de los Recorridos",
    "illustration": "/client/art/places/veyra_mazmorra_recorridos_fin-anime-v1.webp",
    "thumbnail": "/client/art/places/veyra_mazmorra_recorridos_fin-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});
Object.assign(placeIllustrations,{
  "korven_grieta_boca": {
    "name": "Boca de la Grieta",
    "illustration": "/client/art/places/korven_grieta_boca-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_boca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_ecos": {
    "name": "Sala de los Ecos Tibios",
    "illustration": "/client/art/places/korven_grieta_ecos-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_ecos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_raices": {
    "name": "Raíces de Piedra",
    "illustration": "/client/art/places/korven_grieta_raices-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_raices-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_charca": {
    "name": "Charca de los Cristales",
    "illustration": "/client/art/places/korven_grieta_charca-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_charca-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_cantos": {
    "name": "Pozo de los Cantos",
    "illustration": "/client/art/places/korven_grieta_cantos-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_cantos-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_descenso": {
    "name": "Escalera de las Vetas",
    "illustration": "/client/art/places/korven_grieta_descenso-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_descenso-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_geodas": {
    "name": "Bosque de Geodas",
    "illustration": "/client/art/places/korven_grieta_geodas-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_geodas-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_telar": {
    "name": "El Telar de Cuarzo",
    "illustration": "/client/art/places/korven_grieta_telar-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_telar-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_mirador": {
    "name": "Mirador de Cristal",
    "illustration": "/client/art/places/korven_grieta_mirador-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_mirador-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_sorda": {
    "name": "Galería Sorda",
    "illustration": "/client/art/places/korven_grieta_sorda-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_sorda-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_vapores": {
    "name": "Grietas de Vapor",
    "illustration": "/client/art/places/korven_grieta_vapores-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_vapores-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_nido": {
    "name": "Nido del Canoso",
    "illustration": "/client/art/places/korven_grieta_nido-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_nido-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_fuente": {
    "name": "Fuente Tibia",
    "illustration": "/client/art/places/korven_grieta_fuente-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_fuente-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_antecamara": {
    "name": "Antecámara de las Tres Vetas",
    "illustration": "/client/art/places/korven_grieta_antecamara-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_antecamara-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_corazon": {
    "name": "Corazón de la Veta Madre",
    "illustration": "/client/art/places/korven_grieta_corazon-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_corazon-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  },
  "korven_grieta_lecho": {
    "name": "Lecho de la Muda",
    "illustration": "/client/art/places/korven_grieta_lecho-anime-v1.webp",
    "thumbnail": "/client/art/places/korven_grieta_lecho-anime-v1-thumb.webp",
    "caption": "Vista representativa del lugar. La hora, el clima y los cambios actuales se describen en la lectura."
  }
});
Object.assign(placeIllustrations,{
  "cumbres_paso_escamas": {
    "name": "Paso de las Escamas Dormidas",
    "illustration": "/client/art/places/cumbres_paso_escamas-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_paso_escamas-thumb-v1.webp",
    "caption": "El paso estrecho entre columnas de basalto y vapor cálido."
  },
  "cumbres_tunel_basalto": {
    "name": "Túnel del Resuello Geotérmico",
    "illustration": "/client/art/places/cumbres_tunel_basalto-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_tunel_basalto-thumb-v1.webp",
    "caption": "La galería volcánica de respiraderos rítmicos."
  },
  "cumbres_desfiladero_ciego": {
    "name": "Desfiladero Ciego",
    "illustration": "/client/art/places/cumbres_desfiladero_ciego-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_desfiladero_ciego-thumb-v1.webp",
    "caption": "La garganta de niebla espesa y veta de cuarzo."
  },
  "cumbres_bosque_fumarolas": {
    "name": "Bosque de las Fumarolas",
    "illustration": "/client/art/places/cumbres_bosque_fumarolas-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_bosque_fumarolas-thumb-v1.webp",
    "caption": "El bosque de sabinas colosales y respiraderos de vapor."
  },
  "cumbres_claros_azufre": {
    "name": "Claros del Azufre y la Ceniza",
    "illustration": "/client/art/places/cumbres_claros_azufre-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_claros_azufre-thumb-v1.webp",
    "caption": "Los claros de azufre dorado y pozas hirvientes."
  },
  "cumbres_manantial_tibio": {
    "name": "Manantial de la Bruma Clara",
    "illustration": "/client/art/places/cumbres_manantial_tibio-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_manantial_tibio-thumb-v1.webp",
    "caption": "El manantial termal cristalino rodeado de lajas planas."
  },
  "cumbres_refugio_ceniza": {
    "name": "Refugio de la Ceniza",
    "illustration": "/client/art/places/cumbres_refugio_ceniza-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_refugio_ceniza-thumb-v1.webp",
    "caption": "La hornacina protegida con la gran losa del Capítulo I."
  },
  "cumbres_pilares_rotos": {
    "name": "Pilares del Vuelo Antiguo",
    "illustration": "/client/art/places/cumbres_pilares_rotos-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_pilares_rotos-thumb-v1.webp",
    "caption": "La terraza de pilares colosales de vuelo."
  },
  "cumbres_grieta_menor": {
    "name": "Grieta de los Nidos Menores",
    "illustration": "/client/art/places/cumbres_grieta_menor-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_grieta_menor-thumb-v1.webp",
    "caption": "La garganta empinada con nidos laterales y la losa del Capítulo II."
  },
  "cumbres_umbral_riscos": {
    "name": "Umbral de los Riscos",
    "illustration": "/client/art/places/cumbres_umbral_riscos-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_umbral_riscos-thumb-v1.webp",
    "caption": "El umbral flanqueado por dos torreones de basalto."
  },
  "cumbres_balcon_vhis": {
    "name": "Balcón de Vhis",
    "illustration": "/client/art/places/cumbres_balcon_vhis-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_balcon_vhis-thumb-v1.webp",
    "caption": "El mirador semicircular labrado en el acantilado basáltico."
  },
  "cumbres_terrazas_vuelo": {
    "name": "Terrazas de Vuelo",
    "illustration": "/client/art/places/cumbres_terrazas_vuelo-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_terrazas_vuelo-thumb-v1.webp",
    "caption": "Las plataformas escalonadas de despegue y aterrizaje."
  },
  "cumbres_galeria_resonadores": {
    "name": "Galería de los Resonadores",
    "illustration": "/client/art/places/cumbres_galeria_resonadores-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_galeria_resonadores-thumb-v1.webp",
    "caption": "La nave abovedada con hornacinas acústicas y resonancia profunda."
  },
  "cumbres_nidos_altos": {
    "name": "Nidos Altos de la Ciudadela",
    "illustration": "/client/art/places/cumbres_nidos_altos-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_nidos_altos-thumb-v1.webp",
    "caption": "La cornisa abrigada de cuencos de descanso dracónico."
  },
  "cumbres_plaza_escamas": {
    "name": "Plaza de las Escamas Forjadas",
    "illustration": "/client/art/places/cumbres_plaza_escamas-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_plaza_escamas-thumb-v1.webp",
    "caption": "El ágora central de la Ciudadela con sus tres graderíos."
  },
  "cumbres_taller_basalto": {
    "name": "Taller de la Forja Basáltica",
    "illustration": "/client/art/places/cumbres_taller_basalto-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_taller_basalto-thumb-v1.webp",
    "caption": "La caverna de fraguas de magma y yunques de roca madre."
  },
  "cumbres_bastion_termico": {
    "name": "Baluarte del Flujo Térmico",
    "illustration": "/client/art/places/cumbres_bastion_termico-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_bastion_termico-thumb-v1.webp",
    "caption": "La sala de válvulas y contrapesos del flujo de vapor."
  },
  "cumbres_residencia_pyrrok": {
    "name": "Residencia del Clan Pyrrok",
    "illustration": "/client/art/places/cumbres_residencia_pyrrok-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_residencia_pyrrok-thumb-v1.webp",
    "caption": "Las estancias severas y monumentales del Clan Pyrrok."
  },
  "cumbres_puerta_clanes": {
    "name": "Puerta de los Tres Clanes",
    "illustration": "/client/art/places/cumbres_puerta_clanes-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_puerta_clanes-thumb-v1.webp",
    "caption": "El portón ciclópeo con los tres emblemas heráldicos."
  },
  "cumbres_salon_ceniza": {
    "name": "Salón de la Ceniza y el Yunque",
    "illustration": "/client/art/places/cumbres_salon_ceniza-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_salon_ceniza-thumb-v1.webp",
    "caption": "La bóveda del yunque colosal de diorita y hogar de Vaelok."
  },
  "cumbres_atrio_edades": {
    "name": "Atrio de las Cinco Edades",
    "illustration": "/client/art/places/cumbres_atrio_edades-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_atrio_edades-thumb-v1.webp",
    "caption": "El vestíbulo monumental con columnas monolíticas y pebeteros azules."
  },
  "cumbres_galeria_primera_edad": {
    "name": "Galería de la Primera Edad",
    "illustration": "/client/art/places/cumbres_galeria_primera_edad-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_galeria_primera_edad-thumb-v1.webp",
    "caption": "La galería de relieves cosmogónicos y la losa del Capítulo III."
  },
  "cumbres_galeria_segunda_edad": {
    "name": "Galería de la Segunda Edad",
    "illustration": "/client/art/places/cumbres_galeria_segunda_edad-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_galeria_segunda_edad-thumb-v1.webp",
    "caption": "El recinto de archivos de convivencia y vitrinas históricas."
  },
  "cumbres_ala_ecos_quellor": {
    "name": "Ala de los Ecos de Quellor",
    "illustration": "/client/art/places/cumbres_ala_ecos_quellor-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_ala_ecos_quellor-thumb-v1.webp",
    "caption": "La cámara de aguas termales cristalinas y la losa del Capítulo IV."
  },
  "cumbres_sala_prismas": {
    "name": "Sala de los Prismas Astronómicos",
    "illustration": "/client/art/places/cumbres_sala_prismas-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_sala_prismas-thumb-v1.webp",
    "caption": "La cámara octogonal con los tres prismas colosales de cuarzo."
  },
  "cumbres_hornacina_tratados": {
    "name": "Hornacina de los Tratados Antiguos",
    "illustration": "/client/art/places/cumbres_hornacina_tratados-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_hornacina_tratados-thumb-v1.webp",
    "caption": "La estancia de cilindros con los tratados de paz históricos."
  },
  "cumbres_terraza_observador": {
    "name": "Terraza del Observador Celeste",
    "illustration": "/client/art/places/cumbres_terraza_observador-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_terraza_observador-thumb-v1.webp",
    "caption": "La cornisa voladiza abierta al domo del cielo norte."
  },
  "cumbres_boveda_dorada": {
    "name": "Bóveda de los Códices Dorados",
    "illustration": "/client/art/places/cumbres_boveda_dorada-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_boveda_dorada-thumb-v1.webp",
    "caption": "La cámara acorazada de paredes de oro batido y códices antiguos."
  },
  "cumbres_cripta_sabios": {
    "name": "Cripta de los Antiguos Cronistas",
    "illustration": "/client/art/places/cumbres_cripta_sabios-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_cripta_sabios-thumb-v1.webp",
    "caption": "El recinto funerario de nichos conmemorativos de los sabios."
  },
  "cumbres_santuario_escriba": {
    "name": "Santuario del Escriba Silente",
    "illustration": "/client/art/places/cumbres_santuario_escriba-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_santuario_escriba-thumb-v1.webp",
    "caption": "La catedral de basalto y estrado sagrado de Oros-Khar."
  },
  "cumbres_ascenso_crestas": {
    "name": "Ascenso de las Crestas Afiladas",
    "illustration": "/client/art/places/cumbres_ascenso_crestas-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_ascenso_crestas-thumb-v1.webp",
    "caption": "El sendero estrecho por el filo de la cresta basáltica."
  },
  "cumbres_paso_torbellinos": {
    "name": "Paso de los Torbellinos",
    "illustration": "/client/art/places/cumbres_paso_torbellinos-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_paso_torbellinos-thumb-v1.webp",
    "caption": "La garganta de corrientes eólicas enfrentadas y torbellinos blancos."
  },
  "cumbres_cornisa_aethelgard": {
    "name": "Cornisa de las Alas Celestes",
    "illustration": "/client/art/places/cumbres_cornisa_aethelgard-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_cornisa_aethelgard-thumb-v1.webp",
    "caption": "La terraza voladiza sobre el mar de nubes y la losa del Capítulo V."
  },
  "cumbres_baluarte_viento": {
    "name": "Baluarte del Contrapeso Eólico",
    "illustration": "/client/art/places/cumbres_baluarte_viento-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_baluarte_viento-thumb-v1.webp",
    "caption": "La fortificación de poleas gigantes y cadenas de contrapeso."
  },
  "cumbres_nido_nubes": {
    "name": "Nido sobre las Nubes",
    "illustration": "/client/art/places/cumbres_nido_nubes-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_nido_nubes-thumb-v1.webp",
    "caption": "La plataforma circular de vigías sobre el mar de nubes."
  },
  "cumbres_espolon_helado": {
    "name": "Espolón Helado",
    "illustration": "/client/art/places/cumbres_espolon_helado-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_espolon_helado-thumb-v1.webp",
    "caption": "El saliente rocoso cubierto de estalactitas de hielo y escarcha."
  },
  "cumbres_aguja_relampago": {
    "name": "Aguja del Relámpago",
    "illustration": "/client/art/places/cumbres_aguja_relampago-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_aguja_relampago-thumb-v1.webp",
    "caption": "El monolito cónico de basalto magnético y punta vitrificada."
  },
  "cumbres_puente_hielo_ceniza": {
    "name": "Puente de Hielo y Ceniza",
    "illustration": "/client/art/places/cumbres_puente_hielo_ceniza-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_puente_hielo_ceniza-thumb-v1.webp",
    "caption": "La pasarela natural de hielo y ceniza sobre la sima insondable."
  },
  "cumbres_mirador_vaisgard": {
    "name": "Mirador de Vaisgard",
    "illustration": "/client/art/places/cumbres_mirador_vaisgard-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_mirador_vaisgard-thumb-v1.webp",
    "caption": "El mirador supremo con vista panorámica de todo Vaisgard."
  },
  "cumbres_puerta_falla": {
    "name": "Puerta de la Falla Ígnea",
    "illustration": "/client/art/places/cumbres_puerta_falla-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_puerta_falla-thumb-v1.webp",
    "caption": "La hendidura colosal en la muralla de la caldera custodiada por Zephyros."
  },
  "cumbres_descenso_crater": {
    "name": "Descenso al Cráter Sagrado",
    "illustration": "/client/art/places/cumbres_descenso_crater-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_descenso_crater-thumb-v1.webp",
    "caption": "La calzada en espiral de terrazas de obsidiana hacia la caldera."
  },
  "cumbres_ribera_lava_fria": {
    "name": "Ribera de Lava Fría",
    "illustration": "/client/art/places/cumbres_ribera_lava_fria-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_ribera_lava_fria-thumb-v1.webp",
    "caption": "La planicie ondulada de lava solidificada y vetas de cuarzo."
  },
  "cumbres_hornos_creacion": {
    "name": "Hornos de la Creación",
    "illustration": "/client/art/places/cumbres_hornos_creacion-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_hornos_creacion-thumb-v1.webp",
    "caption": "Las chimeneas cónicas de fuego blanco y gas magmático."
  },
  "cumbres_lago_basalto": {
    "name": "Lago de Basalto Líquido",
    "illustration": "/client/art/places/cumbres_lago_basalto-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_lago_basalto-thumb-v1.webp",
    "caption": "La superficie circular de roca líquida templada y pulsos lentos."
  },
  "cumbres_fosa_primordial": {
    "name": "Fosa de la Falla Primordial",
    "illustration": "/client/art/places/cumbres_fosa_primordial-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_fosa_primordial-thumb-v1.webp",
    "caption": "La sima lineal tapizada de cristales de nácar mineral."
  },
  "cumbres_altar_termico": {
    "name": "Altar del Aliento Original",
    "illustration": "/client/art/places/cumbres_altar_termico-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_altar_termico-thumb-v1.webp",
    "caption": "La plataforma elevada de diorita blanca y la losa del Capítulo VI."
  },
  "cumbres_paso_dragon_blanco": {
    "name": "Paso del Dragón Blanco",
    "illustration": "/client/art/places/cumbres_paso_dragon_blanco-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_paso_dragon_blanco-thumb-v1.webp",
    "caption": "La calzada ceremonial sobre arcos que conduce al Trono de la Caldera."
  },
  "cumbres_camara_sabiduria": {
    "name": "Cámara de la Sabiduría Olvidada",
    "illustration": "/client/art/places/cumbres_camara_sabiduria-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_camara_sabiduria-thumb-v1.webp",
    "caption": "El recinto apacible de reposo y contemplación de los ancianos."
  },
  "cumbres_santuario_resuello": {
    "name": "Santuario del Resuello Compartido",
    "illustration": "/client/art/places/cumbres_santuario_resuello-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_santuario_resuello-thumb-v1.webp",
    "caption": "La poza hidrotermal de cuarzo rosa en armonía con Veyra."
  },
  "cantera_galeria_vapor": {
    "name": "Galería del Vapor Tibio",
    "illustration": "/client/art/places/cantera_galeria_vapor-anime-v1.webp",
    "thumbnail": "/client/art/places/cantera_galeria_vapor-thumb-v1.webp",
    "caption": "La galería subterránea de caliza y vapor tibio tras la pared de la cantera."
  },
  "cantera_cauce_termico": {
    "name": "Cauce de las Aguas Antiguas",
    "illustration": "/client/art/places/cantera_cauce_termico-anime-v1.webp",
    "thumbnail": "/client/art/places/cantera_cauce_termico-thumb-v1.webp",
    "caption": "El río subterráneo de aguas termales que une Veyra con Las Cumbres."
  },
  "cumbres_trono_caldera": {
    "name": "Trono de la Caldera Sagrada",
    "illustration": "/client/art/places/cumbres_trono_caldera-anime-v1.webp",
    "thumbnail": "/client/art/places/cumbres_trono_caldera-thumb-v1.webp",
    "caption": "El pedestal colosal de obsidiana y morada del Archidragón Ignis-Aethel."
  }
});

Object.assign(placeIllustrations,{
  "ilmar_ojo_faro_sin_luz": {"name": "Peñón del faro sin luz", "illustration": "/client/art/places/ilmar_ojo_faro_sin_luz-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_faro_sin_luz-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_playa_llegan": {"name": "Playa de lo que llega", "illustration": "/client/art/places/ilmar_ojo_playa_llegan-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_playa_llegan-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_granizo": {"name": "Chubasco frío", "illustration": "/client/art/places/ilmar_ojo_rizo_granizo-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_granizo-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_arcoiris": {"name": "Arco de los siete colores", "illustration": "/client/art/places/ilmar_ojo_rizo_arcoiris-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_arcoiris-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_cresta": {"name": "Cresta de las olas largas", "illustration": "/client/art/places/ilmar_ojo_rizo_cresta-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_cresta-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_corriente_norte": {"name": "Corriente del norte", "illustration": "/client/art/places/ilmar_ojo_corriente_norte-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_corriente_norte-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_lluvia": {"name": "Lluvia tibia", "illustration": "/client/art/places/ilmar_ojo_rizo_lluvia-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_lluvia-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_puerta_nubes": {"name": "Puerta de las nubes", "illustration": "/client/art/places/ilmar_ojo_puerta_nubes-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_puerta_nubes-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_bajo_tortuga": {"name": "Bajo de la tortuga boya", "illustration": "/client/art/places/ilmar_ojo_bajo_tortuga-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_bajo_tortuga-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_corriente_giro": {"name": "Corriente de la vuelta", "illustration": "/client/art/places/ilmar_ojo_corriente_giro-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_corriente_giro-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_cosecha": {"name": "Velas de lluvia", "illustration": "/client/art/places/ilmar_ojo_vuelta_cosecha-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_cosecha-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_amarre": {"name": "Amarre de la Vuelta", "illustration": "/client/art/places/ilmar_ojo_vuelta_amarre-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_amarre-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_cocina": {"name": "Fogón de la lluvia", "illustration": "/client/art/places/ilmar_ojo_vuelta_cocina-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_cocina-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_cuidados": {"name": "Toldo de cuidados", "illustration": "/client/art/places/ilmar_ojo_vuelta_cuidados-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_cuidados-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_ventana_calma": {"name": "Ventana de la calma", "illustration": "/client/art/places/ilmar_ojo_ventana_calma-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_ventana_calma-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_truenos": {"name": "Callejón de los truenos", "illustration": "/client/art/places/ilmar_ojo_rizo_truenos-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_truenos-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_espejo": {"name": "Espejo del Ojo", "illustration": "/client/art/places/ilmar_ojo_espejo-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_espejo-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_remanso_cintas": {"name": "Remanso de las cintas", "illustration": "/client/art/places/ilmar_ojo_remanso_cintas-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_remanso_cintas-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_timon": {"name": "Casa del timón grande", "illustration": "/client/art/places/ilmar_ojo_vuelta_timon-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_timon-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_umbral_pupila": {"name": "Umbral de la Pupila", "illustration": "/client/art/places/ilmar_ojo_umbral_pupila-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_umbral_pupila-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_pupila": {"name": "La Pupila", "illustration": "/client/art/places/ilmar_ojo_pupila-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_pupila-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_recados": {"name": "Taller de recados", "illustration": "/client/art/places/ilmar_ojo_vuelta_recados-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_recados-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_balsa_madrugadores": {"name": "Balsa de los Madrugadores", "illustration": "/client/art/places/ilmar_ojo_balsa_madrugadores-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_balsa_madrugadores-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_remolino": {"name": "Remolino chico", "illustration": "/client/art/places/ilmar_ojo_rizo_remolino-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_remolino-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_bajo_petreles": {"name": "Bajo de los petreles", "illustration": "/client/art/places/ilmar_ojo_bajo_petreles-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_bajo_petreles-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vado_boyas": {"name": "Vado de las boyas", "illustration": "/client/art/places/ilmar_ojo_vado_boyas-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vado_boyas-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_escuela": {"name": "Escuela de leer nubes", "illustration": "/client/art/places/ilmar_ojo_vuelta_escuela-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_escuela-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_plaza": {"name": "Plaza del medio giro", "illustration": "/client/art/places/ilmar_ojo_vuelta_plaza-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_plaza-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_mirador": {"name": "Mirador de adentro", "illustration": "/client/art/places/ilmar_ojo_vuelta_mirador-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_mirador-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_vuelta_pesca": {"name": "Borda de las cañas", "illustration": "/client/art/places/ilmar_ojo_vuelta_pesca-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_pesca-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_jardin_velas": {"name": "Campo de las medusas vela", "illustration": "/client/art/places/ilmar_ojo_jardin_velas-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_jardin_velas-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_sombra": {"name": "Bajo la nube negra", "illustration": "/client/art/places/ilmar_ojo_rizo_sombra-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_sombra-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_horizonte": {"name": "Punta del horizonte", "illustration": "/client/art/places/ilmar_ojo_horizonte-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_horizonte-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_boca_salida": {"name": "Boca de salida", "illustration": "/client/art/places/ilmar_ojo_boca_salida-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_boca_salida-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_espuma": {"name": "Campo de espuma", "illustration": "/client/art/places/ilmar_ojo_rizo_espuma-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_espuma-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_aguas_dos_veleta": {"name": "Aguas de dos: la Veleta", "illustration": "/client/art/places/ilmar_ojo_aguas_dos_veleta-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_aguas_dos_veleta-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_muelle_sur": {"name": "Muelle del sur", "illustration": "/client/art/places/ilmar_ojo_muelle_sur-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_muelle_sur-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_aguas_dos_coro": {"name": "Aguas de dos: el Coro", "illustration": "/client/art/places/ilmar_ojo_aguas_dos_coro-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_aguas_dos_coro-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_aguas_dos_regata": {"name": "Aguas de dos: la Regata", "illustration": "/client/art/places/ilmar_ojo_aguas_dos_regata-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_aguas_dos_regata-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."},
  "ilmar_ojo_rizo_sur": {"name": "Cola del Rizo", "illustration": "/client/art/places/ilmar_ojo_rizo_sur-anime-v1.webp", "thumbnail": "/client/art/places/ilmar_ojo_rizo_sur-anime-v1-thumb.webp", "caption": "Vista representativa del lugar; los cambios actuales se describen en la lectura."}
});
const placeVariants=Object.freeze({
  "ilmar_ojo_pupila": {"despierto": {"illustration": "/client/art/places/ilmar_ojo_pupila-anime-v1-despierto.webp", "thumbnail": "/client/art/places/ilmar_ojo_pupila-anime-v1-despierto-thumb.webp"}},
  "ilmar_ojo_vuelta_plaza": {"cielo": {"illustration": "/client/art/places/ilmar_ojo_vuelta_plaza-anime-v1-cielo.webp", "thumbnail": "/client/art/places/ilmar_ojo_vuelta_plaza-anime-v1-cielo-thumb.webp"}},
  "veyra_mazmorra_boveda_guardian": {
    "agua-libre": {
      "illustration": "/client/art/places/veyra_mazmorra_boveda_guardian-anime-v1-agua-libre.webp",
      "thumbnail": "/client/art/places/veyra_mazmorra_boveda_guardian-anime-v1-agua-libre-thumb.webp"
    }
  },
  "veyra_mazmorra_recorridos_fin": {
    "agua-libre": {
      "illustration": "/client/art/places/veyra_mazmorra_recorridos_fin-anime-v1-agua-libre.webp",
      "thumbnail": "/client/art/places/veyra_mazmorra_recorridos_fin-anime-v1-agua-libre-thumb.webp"
    }
  },
  "veyra_acequia_exterior": {
    "agua-libre": {
      "illustration": "/client/art/places/veyra_acequia_exterior-anime-v1-agua-libre.webp",
      "thumbnail": "/client/art/places/veyra_acequia_exterior-anime-v1-agua-libre-thumb.webp"
    }
  },
  "hoshai_cajas_camino": {
    "sin-polea": {
      "illustration": "/client/art/places/hoshai_cajas_camino-anime-v1-sin-polea.webp",
      "thumbnail": "/client/art/places/hoshai_cajas_camino-anime-v1-sin-polea-thumb.webp"
    }
  },
  "korven_almacen_fondo": {
    "sin-placa": {
      "illustration": "/client/art/places/korven_almacen_fondo-anime-v1-sin-placa.webp",
      "thumbnail": "/client/art/places/korven_almacen_fondo-anime-v1-sin-placa-thumb.webp"
    }
  },
  "korven_almacen_balanzas": {
    "placa-devuelta": {
      "illustration": "/client/art/places/korven_almacen_balanzas-anime-v1-placa-devuelta.webp",
      "thumbnail": "/client/art/places/korven_almacen_balanzas-anime-v1-placa-devuelta-thumb.webp"
    }
  }
});
export function placeArt(room){
 if(!room)return null;
 if(room.kind==='home'&&homeArtNames[room.region])return {name:room.name,illustration:`/client/art/places/${homeArtNames[room.region]}-home-anime-v1.webp`,thumbnail:`/client/art/places/${homeArtNames[room.region]}-home-thumb-v1.webp`,caption:'Representación de tu hogar. La hora, el clima y el equipo actual se consultan en el juego.'};
 if(room.id==='korven_peldanos_cortos')return {name:room.name,illustration:'/client/art/places/brumak-escalones-anime-v1.webp',thumbnail:'/client/art/places/brumak-escalones-thumb-v1.webp',caption:'Escalones bajos de Brumak. La hora y el clima actuales se describen en la lectura.'};
 const art=placeIllustrations[room.id]||(room.kind==='settlement'?placeIllustrations[townArtKeys[room.region]]:null);
 const variant=placeVariants[room.id]?.[room.art_variant];
 return art?{...art,...variant,thumbnail:variant?.thumbnail||art.thumbnail||art.illustration.replace('-anime-v1.webp','-thumb-v1.webp')}:null;
}

// Reference descriptions for Personaje; availability always comes from server actions.
export const classActions={
 "juramentado": [
  {
   "id": "guardia_comprometida",
   "label": "Guardia Comprometida",
   "description": "Reduce el 50% del daño del próximo golpe directo frontal y anula empujes."
  },
  {
   "id": "paso_ruptura",
   "label": "Paso de Ruptura",
   "description": "Golpe de hombro y pomo que interrumpe la preparación rival y desestabiliza su guardia."
  }
 ],
 "arcano": [
  {
   "id": "impulso_arcano",
   "label": "Impulso Arcano",
   "description": "Empuje de fuerza pura que cancela preparaciones y aleja al rival."
  },
  {
   "id": "velo_contencion",
   "label": "Velo de Contención",
   "description": "Barrera traslúcida que absorbe el próximo golpe que recibas."
  },
  {
   "id": "destello_frio",
   "label": "Destello Frío",
   "description": "Resplandor repentino que desorienta al rival reduciendo su precisión o facilita la huida."
  }
 ],
 "sombra": [
  {
   "id": "borrar_foco",
   "label": "Borrar el Foco",
   "description": "Rompe la línea visual reduciendo la precisión del rival; si falla, abre tu siguiente ataque."
  },
  {
   "id": "finta_vacio",
   "label": "Finta de Vacío",
   "description": "Provoca una respuesta arriesgada; si el rival falla, deja una apertura para tu siguiente ataque."
  },
  {
   "id": "golpe_apertura",
   "label": "Golpe a la Apertura",
   "description": "Puñalada veloz en ángulo descubierto; demoledora si aprovechas una apertura previa."
  },
  {
   "id": "distraccion",
   "label": "Lanzar Distracción",
   "description": "Ruido con piedras para girar al rival, cancelando cargas y mermando su ataque."
  }
 ],
 "artifice": [
  {
   "id": "tiro_interrupcion",
   "label": "Tiro de Interrupción",
   "description": "Disparo certero a las articulaciones que corta la carga o reduce su precisión."
  },
  {
   "id": "traba_campo",
   "label": "Traba de Campo",
   "description": "Tiende estacas y cuerdas que enredan y ralentizan al rival."
  },
  {
   "id": "balsamo_campo",
   "label": "Bálsamo de Campo",
   "description": "Aplica un ungüento herbal rápido que restaura 15 de vida y alivia la fatiga."
  }
 ]
};

// Presentation only: preserve the resolved result and every combat number.
export function combatReading(event){
 const text=event.text||'',kind=String(event.kind||'').toUpperCase();
 if(!['COMBAT','DAMAGE','REWARD','ACTION','DANGER'].includes(kind))return text;
 let hash=0;for(const ch of String(event.key||event.id||text))hash=(hash*31+ch.charCodeAt(0))>>>0;
 const choose=variants=>variants[hash%variants.length];
 const hit=text.match(/^Tu golpe alcanza a (.+): ([\d.]+) de daño\.$/);if(hit){const [,name,damage]=hit;return choose([`¡Das en el blanco! ${name} recibe ${damage} de daño.`,`Tu golpe conecta con ${name}: ${damage} de daño.`,`Aciertas el ataque: ${damage} de daño a ${name}.`]);}
 const hurt=text.match(/^(.+) te alcanza: ([\d.]+) de daño\.$/);if(hurt){const [,name,damage]=hurt;return choose([`${name} te alcanza. El impacto te sacude: ${damage} de daño.`,`¡${name} conecta su ataque! Recibes ${damage} de daño.`,`${name} te golpea: ${damage} de daño. Toca recuperar el ritmo.`]);}
 const miss=text.match(/^La respuesta de (.+) pasa sin alcanzarte\.$/);if(miss){const name=miss[1];return choose([`¡${name} falla! Su ataque no te alcanza.`,`${name} responde, pero no consigue alcanzarte.`,`El ataque de ${name} pasa de largo. Esta vez no te alcanza.`]);}
 if(text==='Tu ataque no encuentra un ángulo limpio.')return choose(['Buscas el hueco, pero el golpe no conecta. Tu ataque no encuentra un ángulo limpio.','Lanzas el ataque y no logras alcanzarlo. Tu ataque no encuentra un ángulo limpio.']);
 if(/^Vences a .+\. Ganas \d+ XP;/.test(text))return choose(['La tensión afloja: ese enfrentamiento termina. ','¡Lo conseguiste! Has vencido a este rival. ','El intercambio termina con tu victoria. '])+text;
 const effects=[[/^Usas Velo de Contención\./,'Velo preparado'],[/^El velo azulado.*absorbe /,'Velo: golpe absorbido'],[/tienes una apertura clara|Tienes una apertura para/,'Apertura para tu siguiente ataque'],[/^Usas Traba de Campo\./,'Traba desplegada'],[/^Usas Bálsamo de Campo\./,'Curación y alivio']];
 for(const [pattern,label] of effects)if(pattern.test(text))return label+' · '+text;
 const powers={'Guardia Comprometida':'Afirmas los pies y sostienes la guardia. ','Impulso Arcano':'Concentras el impulso y lo sueltas hacia tu rival. ','Borrar el Foco':'Cambias el ritmo y buscas salir de su foco. ','Tiro de Interrupción':'Apuntas, ajustas y sueltas el disparo. '};
 for(const [name,lead] of Object.entries(powers))if(text.startsWith('Usas '+name+'.'))return lead+text;
 return text;
}

// Compact decision cues summarize the server's reason; they never decide eligibility.
export function capabilityReadingHint(action){
 if(Object.values(classActions).some(entries=>entries.some(entry=>entry.id===action.id)))return action.disabled?action.reason||'No disponible':action.description||action.reason||null;
 if(action.id!=='capacidad')return null;
 const reason=action.reason||'';
 if(action.disabled){
  if(reason==='Esta acción preparada no es frontal; la guardia no puede responderla.')return 'No cubre ese ángulo';
  if(reason==='Esta acción preparada no puede interrumpirse.')return 'No interrumpible';
  if(reason==='Tu equipo o posición no permite esa respuesta.')return 'Revisa equipo y posición';
  return null;
 }
 if(reason==='Reduce el daño del próximo golpe que te alcance.')return 'Reduce el daño recibido';
 if(reason==='Rompe la preparación y dificulta que te alcance.')return 'Rompe su preparación';
 if(reason==='Reduce la precisión de la respuesta ordinaria durante esta ronda.')return 'Reduce su precisión';
 if(reason==='Reduce su precisión; si falla, abre tu siguiente ataque.')return 'Rival menos preciso; apertura si falla';
 if(reason.includes('no puede interrumpirse. El disparo sólo hará daño si acierta;'))return 'Sólo daño si aciertas';
 if(reason.startsWith('Si aciertas, interrumpes '))return 'Corta preparación si aciertas';
 if(reason==='Un disparo acertado corta la carga o reduce su precisión.')return 'Menos precisión si aciertas';
 return null;
}

// Lightweight views of illustrations already used by the authored bestiary.
const bestiaryThumbnails=Object.freeze({
  "/client/art/bestiary/cangrejo_castanuela-anime-v1.webp": "/client/art/bestiary/cangrejo_castanuela-anime-v1-thumb.webp",
  "/client/art/bestiary/anguila_jardinera-anime-v1.webp": "/client/art/bestiary/anguila_jardinera-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_linterna_timido-anime-v1.webp": "/client/art/bestiary/pez_linterna_timido-anime-v1-thumb.webp",
  "/client/art/bestiary/camaron_tronador-anime-v1.webp": "/client/art/bestiary/camaron_tronador-anime-v1-thumb.webp",
  "/client/art/bestiary/estrella_canasta-anime-v1.webp": "/client/art/bestiary/estrella_canasta-anime-v1-thumb.webp",
  "/client/art/bestiary/pulpo_imitador-anime-v1.webp": "/client/art/bestiary/pulpo_imitador-anime-v1-thumb.webp",
  "/client/art/bestiary/calamar_capa-anime-v1.webp": "/client/art/bestiary/calamar_capa-anime-v1-thumb.webp",
  "/client/art/bestiary/medusa_farola-anime-v1.webp": "/client/art/bestiary/medusa_farola-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_roncador-anime-v1.webp": "/client/art/bestiary/pez_roncador-anime-v1-thumb.webp",
  "/client/art/bestiary/guardian_escalera_honda-anime-v1.webp": "/client/art/bestiary/guardian_escalera_honda-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_trompeta_pilares-anime-v1.webp": "/client/art/bestiary/pez_trompeta_pilares-anime-v1-thumb.webp",
  "/client/art/bestiary/erizo_rodador-anime-v1.webp": "/client/art/bestiary/erizo_rodador-anime-v1-thumb.webp",
  "/client/art/bestiary/cangrejo_decorador-anime-v1.webp": "/client/art/bestiary/cangrejo_decorador-anime-v1-thumb.webp",
  "/client/art/bestiary/caballito_cabezon-anime-v1.webp": "/client/art/bestiary/caballito_cabezon-anime-v1-thumb.webp",
  "/client/art/bestiary/sepia_tintera-anime-v1.webp": "/client/art/bestiary/sepia_tintera-anime-v1-thumb.webp",
  "/client/art/bestiary/manta_corriente-anime-v1.webp": "/client/art/bestiary/manta_corriente-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_ballesta_grunon-anime-v1.webp": "/client/art/bestiary/pez_ballesta_grunon-anime-v1-thumb.webp",
  "/client/art/bestiary/babosa_farolera-anime-v1.webp": "/client/art/bestiary/babosa_farolera-anime-v1-thumb.webp",
  "/client/art/bestiary/mero_abuelo-anime-v1.webp": "/client/art/bestiary/mero_abuelo-anime-v1-thumb.webp",
  "/client/art/bestiary/senora_anemonas-anime-v1.webp": "/client/art/bestiary/senora_anemonas-anime-v1-thumb.webp",
  "/client/art/bestiary/dragon_aguas_antiguas-anime-v1.webp": "/client/art/bestiary/dragon_aguas_antiguas-anime-v1-thumb.webp",
  "/client/art/bestiary/aguaculebra-anime-v1.webp": "/client/art/bestiary/aguaculebra-anime-v1-thumb.webp",
  "/client/art/bestiary/cienfango-anime-v1.webp": "/client/art/bestiary/cienfango-anime-v1-thumb.webp",
  "/client/art/bestiary/clavaespina-anime-v1.webp": "/client/art/bestiary/clavaespina-anime-v1-thumb.webp",
  "/client/art/bestiary/cortacorriente-anime-v1.webp": "/client/art/bestiary/cortacorriente-anime-v1-thumb.webp",
  "/client/art/bestiary/escarbaraiz-anime-v1.webp": "/client/art/bestiary/escarbaraiz-anime-v1-thumb.webp",
  "/client/art/bestiary/faucecieno-anime-v1.webp": "/client/art/bestiary/faucecieno-anime-v1-thumb.webp",
  "/client/art/bestiary/garfarrama-anime-v1.webp": "/client/art/bestiary/garfarrama-anime-v1-thumb.webp",
  "/client/art/bestiary/mordesombra-anime-v1.webp": "/client/art/bestiary/mordesombra-anime-v1-thumb.webp",
  "/client/art/bestiary/mordijunco-anime-v1.webp": "/client/art/bestiary/mordijunco-anime-v1-thumb.webp",
  "/client/art/bestiary/quebracascara-anime-v1.webp": "/client/art/bestiary/quebracascara-anime-v1-thumb.webp",
  "/client/art/bestiary/raizacapa-anime-v1.webp": "/client/art/bestiary/raizacapa-anime-v1-thumb.webp",
  "/client/art/bestiary/roecorteza-anime-v1.webp": "/client/art/bestiary/roecorteza-anime-v1-thumb.webp",
  "/client/art/bestiary/sombranutria-anime-v1.webp": "/client/art/bestiary/sombranutria-anime-v1-thumb.webp",
  "/client/art/bestiary/tragacharco-anime-v1.webp": "/client/art/bestiary/tragacharco-anime-v1-thumb.webp",
  "/client/art/bestiary/tronchacolmillo-anime-v1.webp": "/client/art/bestiary/tronchacolmillo-anime-v1-thumb.webp",
  "/client/art/bestiary/velomembrana-anime-v1.webp": "/client/art/bestiary/velomembrana-anime-v1-thumb.webp",
  "/client/art/bestiary/brasaluz-anime-v1.webp": "/client/art/bestiary/brasaluz-anime-v1-thumb.webp",
  "/client/art/bestiary/callaecos-anime-v1.webp": "/client/art/bestiary/callaecos-anime-v1-thumb.webp",
  "/client/art/bestiary/cuarzarana-anime-v1.webp": "/client/art/bestiary/cuarzarana-anime-v1-thumb.webp",
  "/client/art/bestiary/espinacuarzo-anime-v1.webp": "/client/art/bestiary/espinacuarzo-anime-v1-thumb.webp",
  "/client/art/bestiary/quebrarrocas_canoso-anime-v1.webp": "/client/art/bestiary/quebrarrocas_canoso-anime-v1-thumb.webp",
  "/client/art/bestiary/rodacanto-anime-v1.webp": "/client/art/bestiary/rodacanto-anime-v1-thumb.webp",
  "/client/art/bestiary/sierpe_veta_madre-anime-v1.webp": "/client/art/bestiary/sierpe_veta_madre-anime-v1-thumb.webp",
  "/client/art/bestiary/tallagrietas-anime-v1.webp": "/client/art/bestiary/tallagrietas-anime-v1-thumb.webp",
  "/client/art/bestiary/tejecristal-anime-v1.webp": "/client/art/bestiary/tejecristal-anime-v1-thumb.webp",
  "/client/art/bestiary/vetasierpe-anime-v1.webp": "/client/art/bestiary/vetasierpe-anime-v1-thumb.webp",
  "/client/art/bestiary/archidragon_ignis_aethel-anime-v1.webp": "/client/art/bestiary/archidragon_ignis_aethel-anime-v1-thumb.webp",
  "/client/art/bestiary/ceniciento_alado-anime-v1.webp": "/client/art/bestiary/ceniciento_alado-anime-v1-thumb.webp",
  "/client/art/bestiary/custodio_basalto-anime-v1.webp": "/client/art/bestiary/custodio_basalto-anime-v1-thumb.webp",
  "/client/art/bestiary/draco_forja-anime-v1.webp": "/client/art/bestiary/draco_forja-anime-v1-thumb.webp",
  "/client/art/bestiary/oros_khar_escriba-anime-v1.webp": "/client/art/bestiary/oros_khar_escriba-anime-v1-thumb.webp",
  "/client/art/bestiary/plumacresta_ceniza-anime-v1.webp": "/client/art/bestiary/plumacresta_ceniza-anime-v1-thumb.webp",
  "/client/art/bestiary/remolino_termico-anime-v1.webp": "/client/art/bestiary/remolino_termico-anime-v1-thumb.webp",
  "/client/art/bestiary/surgencia_primordial-anime-v1.webp": "/client/art/bestiary/surgencia_primordial-anime-v1-thumb.webp",
  "/client/art/bestiary/vaelok_forjador-anime-v1.webp": "/client/art/bestiary/vaelok_forjador-anime-v1-thumb.webp",
  "/client/art/bestiary/zephyros_ventisca-anime-v1.webp": "/client/art/bestiary/zephyros_ventisca-anime-v1-thumb.webp",
  "/client/art/bestiary/anguila_sargazo-anime-v1.webp": "/client/art/bestiary/anguila_sargazo-anime-v1-thumb.webp",
  "/client/art/bestiary/cangrejo_charca_gigante-anime-v1.webp": "/client/art/bestiary/cangrejo_charca_gigante-anime-v1-thumb.webp",
  "/client/art/bestiary/gaviota_ladrona-anime-v1.webp": "/client/art/bestiary/gaviota_ladrona-anime-v1-thumb.webp",
  "/client/art/bestiary/langosta_roca-anime-v1.webp": "/client/art/bestiary/langosta_roca-anime-v1-thumb.webp",
  "/client/art/bestiary/medusa_luz-anime-v1.webp": "/client/art/bestiary/medusa_luz-anime-v1-thumb.webp",
  "/client/art/bestiary/morena_muelle-anime-v1.webp": "/client/art/bestiary/morena_muelle-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_espada_joven-anime-v1.webp": "/client/art/bestiary/pez_espada_joven-anime-v1-thumb.webp",
  "/client/art/bestiary/pulpo_muelles-anime-v1.webp": "/client/art/bestiary/pulpo_muelles-anime-v1-thumb.webp",
  "/client/art/bestiary/raya_arena-anime-v1.webp": "/client/art/bestiary/raya_arena-anime-v1-thumb.webp",
  "/client/art/bestiary/almeja_labios_azules-anime-v1.webp": "/client/art/bestiary/almeja_labios_azules-anime-v1-thumb.webp",
  "/client/art/bestiary/barracuda_plateada-anime-v1.webp": "/client/art/bestiary/barracuda_plateada-anime-v1-thumb.webp",
  "/client/art/bestiary/cangrejera_arena-anime-v1.webp": "/client/art/bestiary/cangrejera_arena-anime-v1-thumb.webp",
  "/client/art/bestiary/cangrejo_cocos-anime-v1.webp": "/client/art/bestiary/cangrejo_cocos-anime-v1-thumb.webp",
  "/client/art/bestiary/cangrejo_ermitaño_colosal-anime-v1.webp": "/client/art/bestiary/cangrejo_ermitaño_colosal-anime-v1-thumb.webp",
  "/client/art/bestiary/gavioton_palmas-anime-v1.webp": "/client/art/bestiary/gavioton_palmas-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_globo_marea-anime-v1.webp": "/client/art/bestiary/pez_globo_marea-anime-v1-thumb.webp",
  "/client/art/bestiary/pulpo_poza-anime-v1.webp": "/client/art/bestiary/pulpo_poza-anime-v1-thumb.webp",
  "/client/art/bestiary/tortuga_mordedora_bajo-anime-v1.webp": "/client/art/bestiary/tortuga_mordedora_bajo-anime-v1-thumb.webp",
  "/client/art/bestiary/fronda_saltahoja-anime-v1.webp": "/client/art/bestiary/fronda_saltahoja-anime-v1-thumb.webp",
  "/client/art/bestiary/fronda_tejedor_musgo-anime-v1.webp": "/client/art/bestiary/fronda_tejedor_musgo-anime-v1-thumb.webp",
  "/client/art/bestiary/fronda_polilla_farol-anime-v1.webp": "/client/art/bestiary/fronda_polilla_farol-anime-v1-thumb.webp",
  "/client/art/bestiary/fronda_sapo_campana-anime-v1.webp": "/client/art/bestiary/fronda_sapo_campana-anime-v1-thumb.webp",
  "/client/art/bestiary/fronda_ardilla_copaazul-anime-v1.webp": "/client/art/bestiary/fronda_ardilla_copaazul-anime-v1-thumb.webp",
  "/client/art/bestiary/fronda_escarabajo_raiz-anime-v1.webp": "/client/art/bestiary/fronda_escarabajo_raiz-anime-v1-thumb.webp",
  "/client/art/bestiary/don_brote-anime-v1.webp": "/client/art/bestiary/don_brote-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_volador_rizo-anime-v1.webp": "/client/art/bestiary/pez_volador_rizo-anime-v1-thumb.webp",
  "/client/art/bestiary/petrel_bailarin-anime-v1.webp": "/client/art/bestiary/petrel_bailarin-anime-v1-thumb.webp",
  "/client/art/bestiary/medusa_vela-anime-v1.webp": "/client/art/bestiary/medusa_vela-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_tambor-anime-v1.webp": "/client/art/bestiary/pez_tambor-anime-v1-thumb.webp",
  "/client/art/bestiary/anguila_chispa-anime-v1.webp": "/client/art/bestiary/anguila_chispa-anime-v1-thumb.webp",
  "/client/art/bestiary/delfin_bromista-anime-v1.webp": "/client/art/bestiary/delfin_bromista-anime-v1-thumb.webp",
  "/client/art/bestiary/tortuga_boya-anime-v1.webp": "/client/art/bestiary/tortuga_boya-anime-v1-thumb.webp",
  "/client/art/bestiary/pez_vela_relampago-anime-v1.webp": "/client/art/bestiary/pez_vela_relampago-anime-v1-thumb.webp",
  "/client/art/bestiary/narval_veleta-anime-v1.webp": "/client/art/bestiary/narval_veleta-anime-v1-thumb.webp",
  "/client/art/bestiary/leviatan_ilmar-anime-v1.webp": "/client/art/bestiary/leviatan_ilmar-anime-v1-thumb.webp",
});
export function bestiaryThumbnail(creature){
 const source=creature?.illustration;
 return typeof source==='string'&&source.startsWith('/client/art/bestiary/')?bestiaryThumbnails[source]||source:null;
}

// Plain-language descriptions of effects implemented by mechanics.py and engine.py.
// Attributes without an implemented effect remain explicitly pending.
export const attributeDescriptions={
 fuerza:'Ayuda a hacer más daño con tu arma.',
 resistencia:'Te da más vitalidad y hace que te canses menos.',
 agilidad:'Ayuda a esquivar golpes y a escapar del combate.',
 percepcion:'Ayuda a acertar, esquivar y escapar del combate.',
 destreza:'Ayuda a acertar, hacer daño y bloquear golpes.',
 voluntad:'Aumenta un poco tu vitalidad máxima.',
 intelecto:'Su efecto en el juego está pendiente de motor.',
 presencia:'Su efecto en el juego está pendiente de motor.'
};

export const trustStageNames={
 'vínculo_naciente':'Vínculo naciente (Etapa 1)',
 'confianza_estable':'Confianza estable (Etapa 2)',
 'armonía_profunda':'Armonía profunda (Etapa 3)'
};

Object.assign(placeIllustrations,{"fronda_umbral_piedra":{"name":"Umbral de piedra","illustration":"/client/art/places/fronda_umbral_piedra-anime-v1.webp","thumbnail":"/client/art/places/fronda_umbral_piedra-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_senda_hebras":{"name":"Senda de hebras","illustration":"/client/art/places/fronda_senda_hebras-anime-v1.webp","thumbnail":"/client/art/places/fronda_senda_hebras-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_orilla_musgo":{"name":"Orilla del río musgoso","illustration":"/client/art/places/fronda_orilla_musgo-anime-v1.webp","thumbnail":"/client/art/places/fronda_orilla_musgo-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_poza_tintineo":{"name":"Poza del tintineo","illustration":"/client/art/places/fronda_poza_tintineo-anime-v1.webp","thumbnail":"/client/art/places/fronda_poza_tintineo-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_claro_flores":{"name":"Claro de flores","illustration":"/client/art/places/fronda_claro_flores-anime-v1.webp","thumbnail":"/client/art/places/fronda_claro_flores-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_cruce_raices":{"name":"Cruce de raíces","illustration":"/client/art/places/fronda_cruce_raices-anime-v1.webp","thumbnail":"/client/art/places/fronda_cruce_raices-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_hondonada_semillas":{"name":"Hondonada de semillas","illustration":"/client/art/places/fronda_hondonada_semillas-anime-v1.webp","thumbnail":"/client/art/places/fronda_hondonada_semillas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_patio_semillas":{"name":"Patio de las semillas","illustration":"/client/art/places/fronda_patio_semillas-anime-v1.webp","thumbnail":"/client/art/places/fronda_patio_semillas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_roble_anillado":{"name":"Roble anillado","illustration":"/client/art/places/fronda_roble_anillado-anime-v1.webp","thumbnail":"/client/art/places/fronda_roble_anillado-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_plaza_cesta_alta":{"name":"Plaza de Cesta Alta","illustration":"/client/art/places/fronda_plaza_cesta_alta-anime-v1.webp","thumbnail":"/client/art/places/fronda_plaza_cesta_alta-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_casa_escaleras":{"name":"Casa de escaleras","illustration":"/client/art/places/fronda_casa_escaleras-anime-v1.webp","thumbnail":"/client/art/places/fronda_casa_escaleras-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_taller_lianas":{"name":"Taller de lianas","illustration":"/client/art/places/fronda_taller_lianas-anime-v1.webp","thumbnail":"/client/art/places/fronda_taller_lianas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_mirador_tres_rutas":{"name":"Mirador de tres rutas","illustration":"/client/art/places/fronda_mirador_tres_rutas-anime-v1.webp","thumbnail":"/client/art/places/fronda_mirador_tres_rutas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_sendero_copas":{"name":"Sendero de copas","illustration":"/client/art/places/fronda_sendero_copas-anime-v1.webp","thumbnail":"/client/art/places/fronda_sendero_copas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_curva_arbol":{"name":"Curva del Árbol Madre","illustration":"/client/art/places/fronda_curva_arbol-anime-v1.webp","thumbnail":"/client/art/places/fronda_curva_arbol-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_rincon_luciernagas":{"name":"Rincón de luciérnagas","illustration":"/client/art/places/fronda_rincon_luciernagas-anime-v1.webp","thumbnail":"/client/art/places/fronda_rincon_luciernagas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_claro_abierto":{"name":"Claro de la visita","illustration":"/client/art/places/fronda_claro_abierto-anime-v1.webp","thumbnail":"/client/art/places/fronda_claro_abierto-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_ramal_alto":{"name":"Ramal de ramas anchas","illustration":"/client/art/places/fronda_ramal_alto-anime-v1.webp","thumbnail":"/client/art/places/fronda_ramal_alto-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_balcon_helechos":{"name":"Balcón de helechos","illustration":"/client/art/places/fronda_balcon_helechos-anime-v1.webp","thumbnail":"/client/art/places/fronda_balcon_helechos-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_mirador_del_mundo":{"name":"Mirador del mundo","illustration":"/client/art/places/fronda_mirador_del_mundo-anime-v1.webp","thumbnail":"/client/art/places/fronda_mirador_del_mundo-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_arbol_madre":{"name":"El Árbol Madre","illustration":"/client/art/places/fronda_arbol_madre-anime-v1.webp","thumbnail":"/client/art/places/fronda_arbol_madre-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_puente_copas":{"name":"Puente de las copas","illustration":"/client/art/places/fronda_puente_copas-anime-v1.webp","thumbnail":"/client/art/places/fronda_puente_copas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_curva_entrada":{"name":"Curva de hojas grandes","illustration":"/client/art/places/fronda_curva_entrada-anime-v1.webp","thumbnail":"/client/art/places/fronda_curva_entrada-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_bifurcacion":{"name":"Bifurcación de helechos","illustration":"/client/art/places/fronda_bifurcacion-anime-v1.webp","thumbnail":"/client/art/places/fronda_bifurcacion-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_taller_cestas":{"name":"Taller de cestas","illustration":"/client/art/places/fronda_taller_cestas-anime-v1.webp","thumbnail":"/client/art/places/fronda_taller_cestas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_comedor_copas":{"name":"Comedor de las copas","illustration":"/client/art/places/fronda_comedor_copas-anime-v1.webp","thumbnail":"/client/art/places/fronda_comedor_copas-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_bosque_profundo":{"name":"Bosque profundo","illustration":"/client/art/places/fronda_bosque_profundo-anime-v1.webp","thumbnail":"/client/art/places/fronda_bosque_profundo-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_claro_helechos":{"name":"Claro de helechos","illustration":"/client/art/places/fronda_claro_helechos-anime-v1.webp","thumbnail":"/client/art/places/fronda_claro_helechos-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_recodo_rio":{"name":"Recodo del río","illustration":"/client/art/places/fronda_recodo_rio-anime-v1.webp","thumbnail":"/client/art/places/fronda_recodo_rio-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_sendero_regreso":{"name":"Sendero de regreso","illustration":"/client/art/places/fronda_sendero_regreso-anime-v1.webp","thumbnail":"/client/art/places/fronda_sendero_regreso-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_senda_regreso":{"name":"Senda del claro de regreso","illustration":"/client/art/places/fronda_senda_regreso-anime-v1.webp","thumbnail":"/client/art/places/fronda_senda_regreso-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."},"fronda_claro_regreso":{"name":"Claro de regreso","illustration":"/client/art/places/fronda_claro_regreso-anime-v1.webp","thumbnail":"/client/art/places/fronda_claro_regreso-anime-v1-thumb.webp","caption":"Vista representativa de Fronda Honda. La hora y el clima se describen en la lectura."}});
