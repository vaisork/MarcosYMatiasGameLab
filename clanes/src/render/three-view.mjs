import * as THREE from '../../vendor/three/three.module.js';
import { colors } from './nimbora.mjs';
import { distantAtlas, mapMist } from './distance.mjs';
import { Feedback } from './feedback.mjs';
import { fields } from './fields.mjs';
import { model, batches, finish } from './edran.mjs';
import { visibleTo } from '../sim/engine.mjs';

const clamp = THREE.MathUtils.clamp;
const scratch = new THREE.Vector3(), shadow = new THREE.Object3D();
export class ThreeView {
  constructor(host, game) {
    this.game = game;
    this.offsets = new Map();
    this.cells = new Map();
    this.clusters = [];
    this.units = [];
    this.actors = [];
    this.fx = new Feedback();
    this.dawn = !!game.opening;
    this.center = new THREE.Vector3(10.29,0,23.47);
    this.zoom = 1;
    this.velocity = new THREE.Vector2();
    this.time = { value: 0 };
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9bcbd4');
    this.camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
    this.renderer = new THREE.WebGLRenderer({ alpha:true, powerPreference:'high-performance' });
    this.renderer.info.autoReset = false;
    this.renderer.setPixelRatio(clamp(devicePixelRatio,1.5,1.75));
    host.append(this.renderer.domElement);
    const overlay=document.createElement('canvas');
    overlay.style.cssText='position:absolute;inset:0;pointer-events:none';
    const mist=overlay.cloneNode();
    host.append(mist,overlay);
    mist.width=mist.height=48;
    mist.style.cssText+=';width:48px;height:48px;transform-origin:0 0;will-change:transform';
    this.mist=mist.getContext('2d');
    this.sight=this.mist.createImageData(48,48);
    this.sightColors=new Uint32Array(this.sight.data.buffer);
    this.ink=overlay.getContext('2d',{willReadFrequently:true});
    this.composer = finish(this.renderer,this.scene,this.camera);
    this.land = fields(this.scene,game,this.time);
    this.buildMinimap();
    this.buildShadows();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.ready = this.prepare();
  }
  async prepare() {
    this.models=await batches(this.scene,this.time);
    // Include instanceColor in every shader variant, even for future reinforcements.
    for(const batch of Object.values(this.models)) batch.add(0,0,1);
    this.shadows.count=0;
    await this.renderer.compileAsync(this.scene,this.camera);
    this.impostor=await distantAtlas(this);
    // Upload the remaining geometries and warm the depth/grade pass before the clock starts.
    this.render(0);
  }
  buildShadows() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d'), gradient=ctx.createRadialGradient(48,48,0,48,48,48);
    gradient.addColorStop(0,'#271333ae');
    gradient.addColorStop(.56,'#35233e89');
    gradient.addColorStop(1,'#38214b00');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
    const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false});
    this.shadows=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),mat,2300);
    this.shadows.frustumCulled=false;
    this.scene.add(this.shadows);
  }
  shade(x,z,r) {
    if (this.shadows.count >= 2300) return;
    shadow.position.set(x+.2*r,.015,z-.11*r);
    shadow.rotation.set(-Math.PI/2,0,.38);
    shadow.scale.set(1.54*r,.91*r,1);
    shadow.updateMatrix();
    this.shadows.setMatrixAt(this.shadows.count++,shadow.matrix);
  }
  buildMinimap() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = this.game.map.size * 3;
    canvas.className = 'minimap-map';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Minimapa táctil: aliados verdes y salteadores rojos');
    this.minimap = canvas.getContext('2d');
    const layer = document.createElement('canvas');
    layer.width = layer.height = canvas.width;
    this.mapTerrain = layer.getContext('2d');
    this.mapPixels = this.mapTerrain.createImageData(48,48);
    this.mapImage = new Uint32Array(this.mapPixels.data.buffer);
    this.mapTerrain.canvas.width=this.mapTerrain.canvas.height=48;
    this.minimap.imageSmoothingEnabled=false;
    this.mapTerrainTick = -1;
    this.mapDirty = true;
    document.querySelector('#minimap').replaceChildren(canvas);
  }
  drawMinimap(fog) {
    const { size, terrain, resources } = this.game.map, ctx = this.minimap;
    if (this.mapTerrainTick !== this.lastFogTick || this.mapTerrainTick < 0) {
      // The miniature is one RGBA pixel per cell, expanded only when compositing.
      const palette=this.dawn
        ? [[0xff484934,0xff555247,0xff806632],[0xff93b1b8,0xff9ab8c6,0xffbec19b]]
        : [[0xff1e2414,0xff1e2414,0xff1e2414],[0xff364f39,0xff414452,0xff55542d]];
      palette.push([0xff5a9078,0xff759ca5,0xff989a40]);
      for (let i=0;i<fog.length;i++) this.mapImage[i]=palette[fog[i]][terrain[i]];
      this.mapTerrain.putImageData(this.mapPixels,0,0);
      this.mapTerrainTick=this.lastFogTick;
    }
    ctx.drawImage(this.mapTerrain.canvas,0,0,144,144);
    for (const r of resources) if (r.amount && (this.dawn || fog[r.z * size + r.x])) {
      ctx.fillStyle = r.kind === 'Carga' ? '#ffd253' : colors.prisma;
      ctx.beginPath();ctx.arc(r.x*3+1.5,r.z*3+1.5,3.8,0,Math.PI*2);ctx.fill();
    }
    for (const e of this.game.entities) {
      if (e.hp <= 0 || e.owner && fog[Math.floor(e.z) * size + Math.floor(e.x)] !== 2) continue;
      ctx.fillStyle = e.owner ? '#c94a3b' : colors.friendly;
      const width = e.type === 'building' ? 5 : 3;
      ctx.fillRect(e.x * 3, e.z * 3, width, width);
    }
    ctx.beginPath();
    [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].forEach(([x, y], i) => {
      const p = this.world(x, y).map(value => value * 3);
      if (i) ctx.lineTo(...p); else ctx.moveTo(...p);
    });
    ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffeabc'; ctx.stroke();
    if (this.dawn) {
      ctx.fillStyle='#ec7456';ctx.beginPath();
      ctx.moveTo(82,68);ctx.lineTo(88,78);ctx.lineTo(76,78);ctx.fill();
    }
    if (this.alert) {
      ctx.beginPath(); ctx.arc(this.alert.x * 3, this.alert.z * 3, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#c94a3b'; ctx.fill(); ctx.strokeStyle = '#fff3dc'; ctx.stroke();
    }
    this.mapDirty = false;
  }
  resize() {
    if (this.w!==innerWidth || this.h!==innerHeight) {
      this.w=innerWidth;this.h=innerHeight;
      this.ink.canvas.width=this.w;
      this.ink.canvas.height=this.h;
      this.composer.setSize(this.w,this.h);
    }
    this.velocity.set(0,0);
    this.targetZoom=this.zoom;
    this.align();
  }
  align() {
    this.dirty=true;
    const {w,h,camera:c,center} = this;
    const span = (w<h ? 4.26*h/w : 3.84)/this.zoom;
    c.left=-span*w/h;c.right=-c.left;c.top=span;c.bottom=-span;
    center.x=clamp(center.x,0,48);center.z=clamp(center.z,0,48);
    c.position.set(center.x+17,34,center.z+38);
    c.lookAt(center);c.updateProjectionMatrix();c.updateMatrixWorld();
    this.mapDirty=true;
  }
  world(x,y) {
    const p=scratch.set(x/this.w*2-1,1-y/this.h*2,0).unproject(this.camera);
    const scale=p.y/this.camera.position.y;
    return [clamp(p.x-17*scale,0,47.99),clamp(p.z-38*scale,0,47.99)];
  }
  project(x,z,y=.5) {
    const p=scratch.set(x,y,z).project(this.camera);
    return [(p.x+1)*this.w/2,(1-p.y)*this.h/2];
  }
  visible(x,z,pad) {
    const p=scratch.set(x,0,z).project(this.camera);
    return Math.abs(p.x)<1+pad/this.camera.right && Math.abs(p.y)<1+pad/this.camera.top;
  }
  home() {this.center.set(10.29,0,23.47);this.zoom=1;this.resize();}
  shift(dx,dy) {
    const s=2*this.camera.top/this.h;
    this.center.x+=(-.913*dx+.647*dy)*s;
    this.center.z+=(.408*dx+1.445*dy)*s;
    this.align();
  }
  pan(dx,dy) {
    this.shift(dx,dy);
    this.velocity.set(dx,dy).clampLength(0,13);
    this.dragAt=performance.now();
  }
  zoomBy(factor,x=this.w/2,y=this.h/2) {
    this.anchor=[x,y];
    this.targetZoom=clamp(this.targetZoom*factor,Math.min(8.52/68,7.68/68),2.65);
  }
  glide(dt) {
    if (performance.now()-this.dragAt>38 && this.velocity.lengthSq()>.03) {
      this.velocity.multiplyScalar(Math.exp(-dt*15));
      this.shift(this.velocity.x*dt*60,this.velocity.y*dt*60);
    }
    if (Math.abs(this.targetZoom-this.zoom)>.0001) {
      const [x,z]=this.world(...this.anchor);
      this.zoom+=(this.targetZoom-this.zoom)*(1-Math.exp(-dt*16));this.align();
      const [a,b]=this.world(...this.anchor);
      this.center.x+=x-a;this.center.z+=z-b;this.align();
    }
  }
  setGhost(name,x,z,valid) {this.dirty=true; this.ghost=name?{name,x,z,valid}:null;}
  setRange(unit,radius) {this.range=unit?{unit,radius}:null;}
  // Keep collision-free tap centres and rings aligned without changing simulation positions.
  position(e) {
    return this.offsets.get(e.id) ?? [e.x+.5,e.z+.5];
  }
  spread() {
    this.offsets.clear();
    const groups=this.cells;
    groups.clear();
    for(const e of this.game.entities) {
      if(e.type!=='unit' || !visibleTo(this.game,0,e)) continue;
      const key=Math.round(2*e.x)+128*Math.round(2*e.z);
      if(!groups.has(key)) {
        const list=this.clusters[groups.size] ??= [];
        list.length=0;
        groups.set(key,list);
      }
      groups.get(key).push(e);
    }
    for(const list of groups.values()) if(list.length>1) {
      const radius=Math.min(.87,.43+.12*(list.length-2));
      list.forEach((e,i)=>{
        const angle=i*2*Math.PI/list.length-.42;
        this.offsets.set(e.id,[e.x+.5+radius*Math.cos(angle),e.z+.5+radius*Math.sin(angle)]);
      });
    }
  }
  draw(selected) {
    const now=performance.now(), dt=Math.min(.08,(now-(this.last??now))/1000);
    this.last=now;this.glide(dt);
    const {game,models}=this, tick=game.tick, fog=game.map.fog[0];
    this.time.value=tick/30;
    const distant=this.h/this.camera.top<46;
    // Poses, water and VFX are sampled at simulation ticks. Still respond to
    // camera movement and commands between ticks, including tactical pause.
    if (this.drawnTick===tick && !this.dirty && !this.mapDirty && !this.overlayDirty && this.fx.last===game.eventId) return;
    this.drawnTick=tick;
    this.overlayDirty=false;
    if(this.painted) this.ink.clearRect(0,0,this.w,this.h);
    if (this.lastFogTick!==Math.floor(tick/15) || this.dirty) {
      this.lastFogTick=Math.floor(tick/15);
      this.mist.canvas.hidden=!distant;
      this.mapDirty=true;
      if(!distant) this.land.update(false);
      if (distant) {
        mapMist(this,fog);
        const resources=game.map.resources.map(r=>r.covered?2:r.amount && fog[r.z*48+r.x]?1:0);
        const buildings=game.entities.filter(e=>e.type==='building' && visibleTo(game,0,e)).map(e=>[e.id,e.complete]);
        const state=JSON.stringify([resources,buildings]);
        this.dirty ||= this.backdrop!==state;
        this.backdrop=state;
      }
    }
    if(this.mapDirty) this.drawMinimap(fog);
    const refresh=!distant || this.dirty || this.ghost;
    if(refresh) {
      if(distant) this.land.update(true);
      this.environment(fog);
    }
    this.fx.events(game);
    this.spread();
    const {units,actors}=this;
    actors.length=0;
    let count=0;
    for (const e of game.entities) {
      const unit=e.type==='unit';
      const offset=this.offsets.get(e.id);
      const x=offset?.[0] ?? e.x+.5, z=offset?.[1] ?? e.z+.5;
      if (!unit && !refresh) continue;
      if ((!visibleTo(game,0,e) && !(e.stars>0 && fog[Math.floor(z-.5)*48+Math.floor(x-.5)]===2)) || !this.visible(x,z,unit?1.6:4)) continue;
      const moving=e.path.length>0;
      const reaction=this.fx.reaction.get(e.id);
      const bar=distant && unit && e.owner && !e.cargo && e.hp>0;
      if(!bar && (!distant || selected.has(e.id) || e.hp<e.maxHp || e.cargo || e.workTicks || e.owner)) actors.push(e);
      const angle=reaction?.clip==='atacar'?Math.atan2(reaction.x-e.x,reaction.z-e.z):moving?Math.atan2(e.path[0][0]-e.x,e.path[0][1]-e.z):e.owner?-1:unit ? .67 : .11;
      const work=e.workTicks || e.order?.action==='build' || !e.complete;
      const clip=e.stars?'casa':reaction?.clip ?? (moving?'caminar':work?'trabajar':'idle');
      const elapsed=e.stars?(20-e.stars)/30:reaction?(tick-reaction.tick)/30:this.time.value+e.id*.31;
      const key=model(e)+(unit && this.h/this.camera.top<66?'-lod':'');
      if (unit && distant) {
        const item=units[count++] ??= {};
        item.key=key;item.angle=angle;item.clip=clip;item.elapsed=elapsed;
        item.hp=bar?e.hp/e.maxHp:0;
        scratch.set(x,0,z).project(this.camera);
        item.x=(scratch.x+1)*this.w/2;item.y=(1-scratch.y)*this.h/2;
        continue;
      }
      models[key].add(x,z,unit ? .45 : e.complete ? .94 : .62,angle,clip,elapsed,0xffffff);
      this.shade(x,z,unit ? .84 : 2.85);
    }
    if(refresh) this.render(dt);
    this.dirty=false;
    if (distant) {
      units.length=count;
      units.sort((a,b)=>a.y-b.y);
    }
    this.impostor(distant?units:null);
    this.painted=actors.length>0 || this.fx.count>0;
    for (const e of actors) this.fx.unit(this,e,selected,e.path.length>0);
    this.fx.paint(this);
  }
  environment(fog) {
    const {models,shadows,game}=this;
    for(const batch of Object.values(models)) batch.mesh.count=0;
    shadows.count=0;
    const far=this.h/this.camera.top<46;
    for (const {key,x,z,size,angle} of this.land.props) {
      if(!this.visible(x,z,2.5) || (far && key!=='arbol' && key!=='cerca')) continue;
      const sight=far?2:fog[Math.floor(z)*48+Math.floor(x)];
      models[key].add(x,z,size,angle,'idle',0,sight===2?0xffffff:0xabb0c2);
      if(key==='arbol') this.shade(x,z,2*size);
    }
    for (const r of game.map.resources) {
      const x=r.x+.5,z=r.z+.5;
      if (!fog[r.z*48+r.x] || !this.visible(x,z,2)) continue;
      if (r.covered) {
        for(let j=-1;j<=1;j++) models.roca.add(x+j*.6,z,1.12,j);
      } else if(r.amount>0) {
        if(r.kind==='Carga') {
          for(let j=0;j<12;j++) models.huerto.add(x+(j%4-1.5)*.49,z+(Math.floor(j/4)-1)*.56,1.18,j*1.6);
        } else models.cuarzo.add(x,z,1.24);
        this.shade(x,z,1.98);
      }
    }
    if(this.ghost) {
      const {name,x,z,valid}=this.ghost;
      models[model({type:'building',name})].add(x,z,.9,0,'idle',0,valid?0x5affaa:0xff5050);
    }
  }
  render(dt) {
    const {models,shadows}=this;
    for (const {mesh,frames} of Object.values(models)) {
      mesh.visible=mesh.count>0;
      if(mesh.visible) {
        for(const attr of [mesh.instanceMatrix,mesh.instanceColor,frames]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0,mesh.count*attr.itemSize);
          attr.needsUpdate=true;
        }
      }
    }
    shadows.instanceMatrix.clearUpdateRanges();
    if(shadows.count) shadows.instanceMatrix.addUpdateRange(0,shadows.count*16);
    shadows.instanceMatrix.needsUpdate=true;
    this.renderer.info.reset();
    this.composer.render(dt);
  }
}
