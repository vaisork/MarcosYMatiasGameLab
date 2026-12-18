import { OPENING } from '../content/campaign.mjs';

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
  ctx.beginPath();ctx.ellipse(x,y,r,r*.64,0,0,Math.PI*2);
  ctx.strokeStyle='#352537a8';ctx.lineWidth=width+2;ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function label(ctx,text,x,y,color='#ffdc61') {
  ctx.lineJoin='round';ctx.font='900 14px system-ui';ctx.textAlign='center';
  ctx.lineWidth=3.5;ctx.strokeStyle='#361d2e';ctx.strokeText(text,x,y);
  ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function meter(ctx,x,y,fraction,color) {
  ctx.fillStyle='#291e30';ctx.beginPath();ctx.roundRect(x-18,y,36,7,3);ctx.fill();
  ctx.fillStyle=color;ctx.fillRect(x-16,y+2,32*Math.min(1,fraction),3);
}
function spark(ctx,x,y,size,angle,star) {
  const tips=star?5:4;
  ctx.beginPath();
  for(let i=0;i<tips*2;i++) {
    const theta=i*Math.PI/tips+angle,r=size*(i%2?(star?.54:.22):1);
    ctx.lineTo(x+Math.cos(theta)*r,y+Math.sin(theta)*r);
  }
  ctx.closePath();ctx.strokeStyle=star?'#cf6c24':'#f58527';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=star?'#ffdb37':'#fff8cd';ctx.fill();
}

export class Feedback {
  constructor() {
    this.last=0;
    // A burst needs one slot per event. Its nine sparks share a painted sprite.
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
  events(game) {
    if(this.last===game.eventId && !this.reaction.size) return;
    for(let i=0;i<game.events.length;i++) {
      const event=game.events[i];
      if(event.id<=this.last) continue;
      const {type,unitId,attackerId,tick,x,z}=event;
      if (game.tick-tick>30) continue;
      if (type==='attacked' || type==='defeated') {
        if(game.map.fog[0][Math.floor(z)*48+Math.floor(x)]!==2) continue;
        if(type==='attacked') {
          this.reaction.set(attackerId,{tick,clip:'atacar',x,z});
          this.reaction.set(unitId,{tick,clip:'golpe'});
        }
      }
      sound(event.action==='ability' && type==='order-confirmed'?'ability':type);
      if (['attacked','defeated','deposit','theft','order-confirmed','dust'].includes(type) && Number.isFinite(x)) {
        if(this.count<this.effects.length) {
          const slot=this.effects[this.count++];
          slot.type=type;slot.tick=tick;slot.x=x;slot.z=z;
          slot.action=event.action;slot.id=event.id;slot.amount=event.amount;
        }
      }
    }
    this.last=game.eventId;
    for(const [id,event] of this.reaction) if(game.tick-event.tick>16) this.reaction.delete(id);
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
      ring(ctx,u,v,(building?1.55:.48)*scale+Math.sin(tick*.18), '#baff6d',2.4);
      if (view.range?.unit===e) ring(ctx,u,v,view.range.radius*scale,'#ffdf62');
    }
    const ratio=e.hp/e.maxHp;
    let y=v-(building?2.64:e.name==='Zanquero'?1.27:1.07)*scale;
    if (ratio<1 || selected.has(e.id) || e.owner) {
      meter(ctx,u,y,ratio,e.owner?'#ff6652':ratio<.25?'#ffb233':'#85ea4a');y-=10;
    }
    if (e.workTicks && e.order?.action==='gather') meter(ctx,u,y,e.workTicks/(view.game.opening?OPENING.harvestTicks:54),'#ffcf48');
    if(e.cargo) label(ctx,(e.cargoKind==='Carga'?'◈ ':'◆ ')+e.cargo,u,y+4,e.cargoKind==='Carga'?'#ffdf74':'#72f6ff');
  }
  paint(view) {
    const ctx=view.ink,game=view.game;
    for(let i=0;i<this.count;) {
      const event=this.effects[i];
      const {type,action}=event;
      const t=(game.tick-event.tick)/(type==='attacked'?13:type==='defeated'?26:30);
      if(t>=1) {
        this.effects[i]=this.effects[--this.count];
        this.effects[this.count]=event;
        continue;
      }
      i++;
      const [x,y]=view.project(event.x+.5,event.z+.5,type==='order-confirmed'?0:.68);
      ctx.globalAlpha=Math.min(1,(1-t)*2.5);
      if(type==='order-confirmed') {
        const jump=action==='ability';
        const color=jump?'#97ffff':action==='attack'?'#ff7052':'#fff776';
        ring(ctx,x,y,10+24*t,color,3);
        ring(ctx,x,y,6+10*(1-t),'#fffbdf',1);
        if (jump) for(let i=0;i<9;i++) this.spark(ctx,x+Math.cos(i*2.4)*34*t,y-78*t+Math.sin(i)*21,6,t,false);
      } else if(type==='deposit'||type==='theft'||type==='dust') {
        label(ctx,type==='dust'?'Ceniza':type==='deposit'?'+'+event.amount:'−'+event.amount,x,y-27-t*34,type==='theft'?'#ff8f61':'#ffe767');
      } else {
        const star=type==='defeated';
        for(let i=0;i<9;i++) {
          const a=i*2.4+event.id,r=(star?58:39)*Math.sqrt(t)*(i%2?.62:1);
          this.spark(ctx,x+r*Math.cos(a),y+r*Math.sin(a)-(star?t*58:0),star?9:6*(1-t),a+t*3,star);
        }
        if(!star) this.spark(ctx,x,y,18*(1-t),.27+t,false);
      }
      ctx.globalAlpha=1;
    }
  }
}
