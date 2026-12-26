import { OPENING } from '../content/campaign.mjs';

// The attack clip reaches full extension on frame four. Delay only the visual impact.
const windup = 3;
const notes = {
  'order-confirmed':[391,523], 'order-rejected':[207,147], attacked:[154,62],
  deposit:[523,659,784], ability:[492,987], defeated:[659,988,1318],
  theft:[311,233], victory:[392,523,659,784,1046], defeat:[392,330,294,196]
};
let audio;
function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume();
}
window.addEventListener('pointerdown', unlock, {once:true});
window.addEventListener('keydown', unlock, {once:true});
function sound(key) {
  if (!audio || !notes[key]) return;
  const impact=key==='attacked';
  notes[key].forEach((frequency,i)=>{
    const osc=audio.createOscillator(), volume=audio.createGain();
    const start=audio.currentTime+i*(impact?.034:.081), length=impact?.1:.21;
    osc.type=impact?'triangle':'sine';
    osc.frequency.setValueAtTime(frequency,start);
    osc.frequency.exponentialRampToValueAtTime(frequency*(impact?.24:.975),start+length);
    volume.gain.setValueAtTime(.001,start);
    volume.gain.linearRampToValueAtTime(.072,start+.008);
    volume.gain.exponentialRampToValueAtTime(.001,start+length);
    osc.connect(volume).connect(audio.destination);osc.start(start);osc.stop(start+length);
  });
}

function ring(ctx,x,y,r,color,width=2) {
  ctx.beginPath();ctx.ellipse(x,y,r,r*.77,0,0,Math.PI*2);
  ctx.strokeStyle='#2F2A3A';ctx.lineWidth=width+2;ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function label(ctx,text,x,y,color='#ffdc61') {
  ctx.lineJoin='round';ctx.font='900 14px system-ui';ctx.textAlign='center';
  ctx.lineWidth=3.5;ctx.strokeStyle='#361d2e';ctx.strokeText(text,x,y);
  ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function meter(ctx,x,y,fraction,color) {
  x=Math.round(x);y=Math.round(y);
  ctx.fillStyle='#2F2A3A';ctx.fillRect(x-14,y,28,4);
  ctx.fillStyle=color;ctx.fillRect(x-13,y+1,Math.round(26*Math.min(1,fraction)),2);
}
function spark(ctx,x,y,size,angle,star) {
  const tips=star?5:4;
  ctx.beginPath();
  for(let i=0;i<tips*2;i++) {
    const theta=i*Math.PI/tips+angle,r=size*(i%2?(star?.54:.33):1);
    ctx.lineTo(x+Math.cos(theta)*r,y+Math.sin(theta)*r);
  }
  ctx.closePath();ctx.strokeStyle=star?'#cf6c24':'#ffbb18';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=star?'#ffdb37':'#ffffff';ctx.fill();
}

export class Feedback {
  constructor() {
    this.last=0;
    // Reuse slots across strikes, deliveries and orders.
    this.effects=Array.from({length:128},()=>({}));
    this.count=0;
    const sprites=document.createElement('canvas');
    sprites.width=96;sprites.height=48;
    const ctx=sprites.getContext('2d',{willReadFrequently:true});
    spark(ctx,24,24,20,0,false);
    spark(ctx,72,24,20,0,true);
    this.sprites=sprites;
    this.reaction=new Map();
  }
  spark(ctx,x,y,size,angle,star) {
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);
    const r=size*1.2;
    ctx.drawImage(this.sprites,star?48:0,0,48,48,-r,-r,2*r,2*r);
    ctx.restore();
  }
  events(game,offsets) {
    if(this.last===game.eventId && !this.reaction.size && !this.count) return;
    for(let i=0;i<game.events.length;i++) {
      const event=game.events[i];
      if(event.id<=this.last) continue;
      const {type,unitId,attackerId,tick,x,z}=event;
      if (game.tick-tick>30) continue;
      if (type==='attacked' || type==='defeated') {
        if(game.map.fog[0][Math.floor(z)*48+Math.floor(x)]!==2) continue;
        if(type==='attacked') {
          this.reaction.set(attackerId,{tick,clip:'atacar',x,z});
        }
      }
      sound(event.action==='ability' && type==='order-confirmed'?'ability':type);
      if (['attacked','defeated','deposit','theft','order-confirmed','dust'].includes(type) && Number.isFinite(x)) {
        if(this.count<this.effects.length) {
          const slot=this.effects[this.count++];
          const attacker=type==='attacked' && game.entities.find(e=>e.id===attackerId);
          slot.attacker=attacker;
          slot.target=attacker && game.entities.find(e=>e.id===unitId);
          slot.impacted=false;
          slot.sling=attacker?.name==='Hondero de Surcos';
          slot.delay=slot.sling ? 8 : windup;
          if(slot.sling){slot.fromX=attacker.x;slot.fromZ=attacker.z;}
          slot.type=type;slot.tick=tick;slot.x=x;slot.z=z;
          slot.action=event.action;slot.id=event.id;slot.amount=event.amount;
        }
      }
    }
    this.last=game.eventId;
    for(let i=0;i<this.count;i++) {
      const hit=this.effects[i];
      if(!hit.target) continue;
      const age=game.tick-hit.tick;
      if(age>=hit.delay && !hit.impacted){
        hit.impacted=true;
        this.reaction.set(hit.target.id,{tick:hit.tick+hit.delay,clip:'golpe'});
      }
      // Leave room for both silhouettes as the two models lean into the blow.
      // Hit testing, shadows, health and sparks all follow the same offsets.
      const a=hit.attacker,b=hit.target;
      if(hit.sling || b.type!=='unit' || age>=10) continue;
      const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
      if(d>0 && d<1.48) {
        const shift=(1.48-d)*.5/d*Math.min(1,(age+1)/3,(10-age)/4);
        if(!offsets.has(a.id)) offsets.set(a.id,[a.x+.5-dx*shift,a.z+.5-dz*shift]);
        if(!offsets.has(b.id)) offsets.set(b.id,[b.x+.5+dx*shift,b.z+.5+dz*shift]);
      }
    }
    for(const [id,event] of this.reaction) {
      const age=game.tick-event.tick;
      if(age>(event.clip==='atacar'?14:11)) this.reaction.delete(id);
      else event.elapsed=event.clip==='atacar'?(age+1)/24:age/30;
    }
  }
  unit(view,e,selected,moving) {
    const ctx=view.ink, tick=view.game.tick, [x,z]=view.position(e);
    const [u,v]=view.project(x,z,0);
    const building=e.type==='building', scale=view.h/(view.camera.top*2);
    if(e.hp<=0) return;
    if (moving && scale>24) {
      const t=((tick+e.id*5)%9)/9;
      ctx.fillStyle='rgba(255,215,146,'+(.6*(1-t))+')';
      ctx.beginPath();ctx.ellipse(u+Math.cos(e.id)*t*9,v-t*6,2+5*t,1+3*t,0,0,6.29);ctx.fill();
    }
    if (selected.has(e.id)) {
      if(building || scale<23) ring(ctx,u,v,(building?1.55:.42)*scale+Math.sin(tick*.18), '#F2C14E',2.4);
      if (view.range?.unit===e) ring(ctx,u,v,view.range.radius*scale,'#ffdf62');
    }
  }
  status(view,e,selected) {
    const ctx=view.ink, [x,z]=view.position(e);
    const ratio=e.hp/e.maxHp;
    const height=e.type==='building'?3.8:e.name==='Zanquero'?2.44:1.67;
    let [u,y]=view.project(x,z,height);
    y-=16;
    if (ratio<1 || selected.has(e.id)) {
      meter(ctx,u,y,ratio,e.owner?'#C94A3B':'#5FB236');y-=10;
    }
    if (e.workTicks && e.order?.action==='gather') meter(ctx,u,y,e.workTicks/(view.game.opening?OPENING.harvestTicks:54),'#ffcf48');
    if(e.cargo) label(ctx,(e.cargoKind==='Carga'?'◈ ':'◆ ')+e.cargo,u,y+4,e.cargoKind==='Carga'?'#ffdf74':'#72f6ff');
  }
  paint(view) {
    const ctx=view.ink,game=view.game;
    if(view.dawn && view.visible(9.13,19.93,4)) {
      const [x,y]=view.project(9.72,19.2,2.68);
      const scale=view.h/(view.camera.top*2);
      for(let j=0;j<4;j++){
        const t=((game.tick+j*18)%72)/72;
        const r=scale*(.07+.14*t), u=x+t*t*scale*.53, v=y-t*scale*.87;
        const smoke=ctx.createRadialGradient(u,v,0,u,v,r);
        smoke.addColorStop(0,'rgba(255,243,220,'+(.59*(1-t))+')');
        smoke.addColorStop(1,'rgba(255,243,220,0)');
        ctx.fillStyle=smoke;ctx.fillRect(u-r,v-r,r*2,r*2);
      }
    }
    for(let i=0;i<this.count;) {
      const event=this.effects[i];
      const {type,action}=event;
      const age=game.tick-event.tick;
      if(type==='attacked' && !event.sling && age<windup) {i++;continue;}
      const t=(age-(type==='attacked'?event.delay:0))/(type==='attacked'?7:type==='defeated'?26:30);
      if(t>=1) {
        this.effects[i]=this.effects[--this.count];
        this.effects[this.count]=event;
        continue;
      }
      i++;
      const [px,pz]=event.target ? view.position(event.target) : [event.x+.5,event.z+.5];
      const height=event.target ? (event.target.name==='Zanquero'?1.69:.92) : .68;
      const [x,y]=view.project(px,pz,type==='order-confirmed'?0:height);
      ctx.globalAlpha=Math.min(1,(1-t)*2.5);
      if(t<0) {
        const [a,b]=view.project(event.fromX+.5,event.fromZ+.5,1.68);
        const progress=age/event.delay;
        const arc=f=>b+(y-b)*f-124*f*(1-f);
        ctx.beginPath();
        for(let j=0;j<=6;j++){
          const f=Math.max(0,progress-(6-j)*.05);
          ctx.lineTo(a+(x-a)*f,arc(f));
        }
        ctx.strokeStyle='#fff3dccc';ctx.lineWidth=1.7;ctx.stroke();
        ctx.beginPath();ctx.arc(a+(x-a)*progress,arc(progress),2,0,2*Math.PI);
        ctx.fillStyle='#2f2a3a';ctx.fill();
      } else if(type==='order-confirmed') {
        const jump=action==='ability';
        const color=jump?'#97ffff':action==='attack'?'#ff7052':'#fff776';
        ring(ctx,x,y,10+24*t,color,3);
        ring(ctx,x,y,6+10*(1-t),'#fffbdf',1);
        if (jump) for(const side of [-1,1]){
          ctx.fillStyle='#B08048';
          ctx.beginPath();ctx.ellipse(x+side*7,y+side*4+t*8,3+t*4,6+t*3,.4,0,6.29);ctx.fill();
          ctx.strokeStyle='#ffd9a0';ctx.beginPath();ctx.moveTo(x+side*7,y+side*4);ctx.lineTo(x+side*7-13*(1-t),y+18*(1-t));ctx.stroke();
        }
      } else if(type==='deposit'||type==='theft'||type==='dust') {
        label(ctx,type==='dust'?'Ceniza':type==='deposit'?'+'+event.amount:'−'+event.amount,x,y-27-t*34,type==='theft'?'#ff8f61':'#ffe767');
      } else if(type==='attacked') {
        if(!event.sling){
          const radius=Math.min(8.3,.22*view.h/(2*view.camera.top))*(1-.14*t);
          this.spark(ctx,x,y,radius,.09,false);
          this.spark(ctx,x,y,radius*.8,.88,false);
        }
        const [u,v]=view.project(px,pz,0);
        const r=14+14*t;
        ctx.beginPath();ctx.ellipse(u,v,r,r*.48,0,0,6.29);
        ctx.lineWidth=6;ctx.strokeStyle='#f1d2a2';ctx.stroke();
        ctx.lineWidth=3;ctx.strokeStyle='#59381fa6';ctx.stroke();
        ctx.lineWidth=3;ctx.strokeStyle='#B08048';ctx.stroke();
        for(let j=0;j<7;j++){
          const a=j*2.4+event.id, dx=u+r*Math.cos(a), dy=v+r*.48*Math.sin(a);
          ctx.beginPath();ctx.arc(dx,dy,2.8-t,0,6.29);
          ctx.fillStyle='#B08048';ctx.fill();
          ctx.strokeStyle='#ffdc96';ctx.lineWidth=1.3;
          ctx.beginPath();ctx.arc(dx,dy,2.8-t,3.2,5.1);ctx.stroke();
        }
      } else {
        for(let i=0;i<9;i++) {
          const a=i*2.4+event.id,r=58*Math.sqrt(t)*(i%2?.62:1);
          this.spark(ctx,x+r*Math.cos(a),y+r*Math.sin(a)-t*58,9,a+t*3,true);
        }
      }
      ctx.globalAlpha=1;
    }
  }
}
