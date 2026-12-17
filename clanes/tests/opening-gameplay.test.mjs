import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OPENING, MISSIONS, openingResult } from '../src/content/campaign.mjs';
import { parseBalance } from '../src/content/catalog.mjs';
import { createGame, issue, step, stateHash, enqueue, placeBuilding, canPlace, cancelQueue, spawnUnit } from '../src/sim/engine.mjs';
const catalog = parseBalance(readFileSync(new URL('../docs/balance.csv', import.meta.url), 'utf8'));
const fresh = difficulty => createGame({ catalog, mission: MISSIONS[0], seed: 1331, difficulty });
const workers = g => g.entities.filter(e => e.owner === 0 && e.stats.rol === 'trabajador');
const gather = (g, e, targetId = 1) => issue(g, { action: 'gather', ids: [e.id], targetId });
function until(g, condition, limit = 12000) { for (let i = 0; i < limit && !condition() && !g.result; i++) step(g); assert.ok(condition(), 'expected condition reachable'); }
function raider(g, x, z) { const e = spawnUnit(g, 1, 'Salteador desesperado', x, z); e.raid = { phase: 'seek', stolen: 0, home: { x: 27, z: 24 }, patrol: 0 }; return e; }

test('mission starts with four Hortelanos, two Zanqueros and a live six-minute deadline', () => {
  const g = fresh(); assert.equal(workers(g).length, 4); assert.equal(g.entities.filter(e => e.name === 'Zanquero').length, 2);
  assert.equal(g.players[0].resources.Carga, 0); step(g, 30); assert.equal(g.opening.elapsed, 30);
  assert.equal(g.opening.deadline, 10800); assert.equal(fresh('Brisa').opening.deadline, 12600); assert.equal(fresh('Brisa').opening.raidTicks, 1800);
});
test('star boundaries: one advances, two requires no theft, three also requires <3:30; deadline loses', () => {
  assert.equal(openingResult({ Carga: OPENING.goal - 1 }, 100), null);
  assert.equal(openingResult({ Carga: OPENING.goal }, 6299).stars, 3);
  assert.equal(openingResult({ Carga: OPENING.goal }, 6300).stars, 2);
  assert.equal(openingResult({ Carga: OPENING.goal }, 100, { thefts: 1 }).stars, 1);
  assert.equal(openingResult({ Carga: OPENING.goal - 1 }, 10800).winner, 1);
  assert.equal(openingResult({ Carga: OPENING.goal }, 10800).winner, 1);
  assert.equal(openingResult({ Carga: OPENING.goal }, 10500, { penalty: 300 }).winner, 1);
});
test('first raid arrives in a paid pair at 0:40; finite stock and no replenishment', () => {
  const g = fresh(); step(g, OPENING.firstRaidTicks - 1); assert.equal(g.entities.filter(e => e.raid).length, 0);
  step(g); assert.equal(g.entities.filter(e => e.raid).length, 2); assert.equal(g.players[1].resources.Carga, 16 * 70); assert.equal(g.opening.reserve, 16);
  assert.equal(g.events.filter(e => e.type === 'raid-warning').length, 1);
  step(g, g.opening.raidTicks); assert.equal(g.opening.waves, 2); assert.equal(g.opening.reserve, 14);
});
test('AI cannot choose hidden workers; prefers visible workers, retreats wounded without healing', () => {
  const g = fresh(), w = workers(g)[0], e = raider(g, 20, 24);
  g.map.fog[1].fill(0); w.x = 20.5; w.z = 24; step(g); assert.notEqual(e.order?.targetId, w.id);
  g.map.fog[1].fill(2); e.order = null; step(g); assert.equal(e.order?.targetId, w.id);
  e.hp = 55; const hp = e.hp; step(g); assert.equal(e.raid.phase, 'retreat'); step(g, 120); assert.equal(e.hp, hp);
});
test('theft transfers at most 5 carried Carga; escaping applies exactly 10 s once', () => {
  const g = fresh(), w = workers(g)[0]; w.x = 25; w.z = 24; w.cargo = 7; w.cargoKind = 'Carga';
  const e = raider(g, 25.5, 24); g.map.fog[1].fill(2); step(g);
  assert.equal(w.cargo, 2); assert.equal(e.raid.stolen, 5); assert.equal(g.opening.thefts, 1);
  until(g, () => e.escaped); assert.equal(g.opening.penalty, 300); step(g, 60); assert.equal(g.opening.penalty, 300); assert.equal(g.entities.includes(e), false);
});
test('intercepting a thief prevents time penalty; defeated troops become stars and never return', () => {
  const g = fresh(), e = raider(g, 12, 24), soldier = g.entities.find(e => e.name === 'Zanquero');
  e.raid.stolen = 5; e.raid.phase = 'retreat'; g.opening.thefts = 1; e.hp = 1;
  soldier.x = e.x; soldier.z = e.z; g.map.fog[0].fill(2);
  issue(g, { action: 'attack', ids: [soldier.id], targetId: e.id }); step(g);
  assert.ok(e.hp <= 0 && e.stars > 0); step(g, 20); assert.equal(g.entities.includes(e), false);
  step(g, 300); assert.equal(g.opening.penalty, 0); assert.equal(g.entities.some(t => t.id === e.id), false);
});
test('dust covers far orchard at 4:00 and keeps it empty; remaining cargo is delivered', () => {
  const g = fresh(), w = workers(g)[0], node = g.map.resources.find(r => r.id === 4);
  g.opening.reserve = 0; gather(g, w, 4); w.cargo = 2; w.cargoKind = 'Carga'; w.path = [];
  g.tick = OPENING.dustTicks - 1; step(g); assert.equal(node.covered, true); assert.equal(node.amount, 0);
  until(g, () => g.opening.deposited.Carga === 2); assert.equal(g.opening.deposited.Carga, 2); step(g, 600); assert.equal(node.amount, 0);
  assert.notEqual(w.order?.targetId, 4);   // moves on to a parcel that still has Carga
});
test('gather reassign/stop/move preserve cargo without duplication; empty nodes leave workers idle', () => {
  const g = fresh(), w = workers(g)[0]; g.opening.reserve = 0; g.map.resources[0].amount = 2;
  gather(g,w); until(g, () => w.cargo > 0); issue(g,{action:'stop',ids:[w.id]}); step(g,30); assert.equal(w.cargo,2);
  issue(g,{action:'move',ids:[w.id],x:10,z:26}); step(g,30); assert.equal(w.cargo,2);
  gather(g,w,2); until(g, () => g.opening.deposited.Cuarzo > 0); assert.equal(g.opening.deposited.Carga,2);
  assert.equal(g.events.filter(e => e.type === 'deposit' && e.kind === 'Carga').length,1);
});
test('invalid, invisible and unreachable orders preserve existing tasks atomically', () => {
  const g = fresh(), units = workers(g); gather(g,units[0]); const before = units[0].order;
  for(const cmd of [{action:'move',x:NaN,z:2},{action:'move',x:-1,z:24},{action:'gather',targetId:999},{action:'attack',targetId:1}]) assert.equal(issue(g,{...cmd,ids:units.map(e=>e.id)}).accepted,false);
  for(const [x,z] of [[19,20],[21,20],[20,19],[20,21]]) g.map.terrain[z*48+x]=2;
  assert.equal(issue(g,{action:'move',ids:units.map(e=>e.id),x:20,z:20}).reason,'unreachable'); assert.equal(units[0].order,before);
});
test('fifth Hortelano costs 20 once and spending does not reduce deposits', () => {
  const g = fresh(); assert.equal(issue(g,{action:'recruit'}).accepted,false);
  g.players[0].resources.Carga = g.opening.deposited.Carga = 20;
  assert.equal(issue(g,{action:'recruit'}).accepted,true); assert.equal(workers(g).length,5); assert.equal(g.players[0].resources.Carga,0); assert.equal(g.opening.deposited.Carga,20);
  assert.equal(issue(g,{action:'recruit'}).reason,'choice-made');
});
test('build validation is shared; construction waits for workers; queue refunds and rally work', () => {
  const g = fresh(); g.players[0].resources = { Carga: 1000, Cuarzo: 100 }; const w=workers(g)[0];
  assert.equal(canPlace(g,0,'Era',-1,24),false); assert.equal(placeBuilding(g,0,'Era',NaN,24),null);
  const site=placeBuilding(g,0,'Cobertizo de Campo',12,26); assert.ok(site); step(g,30); assert.equal(site.progress,0);
  issue(g,{action:'build',ids:[w.id],targetId:site.id}); step(g,40*30); assert.equal(site.complete,true);
  const home=g.entities[0]; assert.equal(issue(g,{action:'rally',ids:[home.id],x:12,z:24}).accepted,true);
  const before=g.players[0].resources.Carga; assert.equal(enqueue(g,0,'Zanquero',home.id),true); assert.equal(cancelQueue(g,0,0),true); assert.equal(g.players[0].resources.Carga,before);
  enqueue(g,0,'Hondero de Surcos',home.id); step(g,20*30); const unit=g.entities.find(e=>e.name==='Hondero de Surcos'); assert.equal(unit.order.action,'attackMove');
});
test('attack-move engages and resumes; hold suppresses auto combat; repair consumes Carga', () => {
  const g=fresh(), soldier=g.entities.find(e=>e.name==='Zanquero'), enemy=raider(g,12,25); g.map.fog[0].fill(2); g.opening.reserve=0;
  soldier.x=12; soldier.z=25; issue(g,{action:'hold',ids:g.entities.filter(e=>e.name==='Zanquero').map(e=>e.id)}); step(g,20); assert.equal(enemy.hp,90);
  issue(g,{action:'attackMove',ids:[soldier.id],x:15,z:25}); step(g,20); assert.ok(enemy.hp<90);
  enemy.hp=0; enemy.stars=20; step(g,120); assert.ok(soldier.x>12);
  const home=g.entities[0], w=workers(g)[0]; home.hp-=20; g.players[0].resources.Carga=2; w.x=home.x+1;w.z=home.z;
  issue(g,{action:'repair',ids:[w.id],targetId:home.id}); step(g,40); assert.equal(home.hp,home.maxHp); assert.equal(g.players[0].resources.Carga,0);
});
test('replays have identical AI, thefts, dust and state with grouped ticks', () => {
  const a=fresh(), b=fresh();
  for(const g of [a,b]) { const w=workers(g); gather(g,w[0]);gather(g,w[1],3);gather(g,w[2],4); }
  for(let i=0;i<500;i++) step(a,15); step(b,7500); assert.equal(stateHash(a),stateHash(b)); assert.deepEqual(a.events,b.events);
});
test('no-input run loses with a concrete hint and freezes; events remain bounded', () => {
  const g=fresh(); step(g,10800); assert.equal(g.result.winner,1); assert.ok(g.result.hint.length>15);
  const hash=stateHash(g); step(g,300); assert.equal(stateHash(g),hash);
  const h=fresh(), ids=[workers(h)[0].id]; for(let i=0;i<200;i++) issue(h,{action:'stop',ids}); ids.length=0;
  assert.equal(h.events.length,128); assert.equal(h.commands[0].ids.length,1);
});

test('normal orders: unattended opening loses; defended harvests win; only the theft-free far route earns 3 stars', () => {
  for (const strategy of ['unattended', 'near', 'far']) {
    const defend = strategy !== 'unattended';
    const g = fresh(), w = workers(g), scouts = g.entities.filter(e => e.name === 'Zanquero');
    [1, 3, 4, 4].forEach((node, i) => gather(g, w[i], node));
    if (defend) issue(g, { action: 'attackMove', ids: scouts.map(e => e.id), x: 22, z: 24 });
    for (let t = 0; t < OPENING.deadline && !g.result; t++) {
      step(g);
      if (defend && t % 30 === 0) for (const e of w) if (e.hp > 0 && (!e.order || e.order.action === 'move')) {
        // Reassign fleeing/idle workers; prioritizing the far orchard before dust saves time.
        const node = g.map.resources.filter(n => n.kind === 'Carga' && n.amount && !n.covered)
          .sort((a, b) => strategy === 'far' ? b.x - a.x : a.x - b.x)[0];
        if (node) gather(g, e, node.id);
      }
    }
    assert.equal(g.result.winner, defend ? 0 : 1);
    if (defend) {
      assert.equal(g.result.stars, strategy === 'far' ? 3 : 1);
      assert.equal(g.opening.thefts === 0, strategy === 'far');
      assert.ok(g.opening.deposited.Carga >= OPENING.goal);
      assert.ok(g.tick < OPENING.speedTicks);
      assert.ok(g.opening.waves >= 3);
    }
  }
});

test('attacked workers return to their job; nearby idle soldiers answer the attacker', () => {
  const g = fresh(), [w] = workers(g), scout = g.entities.find(e => e.name === 'Zanquero');
  gather(g, w, 1);
  const r = raider(g, w.x + .5, w.z); r.cooldown = 0; scout.x = w.x + 2; scout.z = w.z; scout.order = null;
  step(g, 30);
  assert.equal(w.order?.action === 'gather' || w.order?.resume?.action === 'gather', true);
  assert.ok(scout.order?.action === 'attack' || scout.fighting === r.id);
  until(g, () => w.order?.action === 'gather');
});

test('workers sent to a busy parcel move to a free one instead of waiting', () => {
  const g = fresh(), w = workers(g);
  w.forEach(e => gather(g, e, 1));
  step(g, 900);
  assert.ok(new Set(w.filter(e => e.order?.action === 'gather').map(e => e.order.targetId)).size > 1);
});

test('§6.5: 80 carga, paid waves every 40 seconds or 60 in Brisa, including the first', () => {
  assert.equal(OPENING.goal, 80);
  for (const [difficulty,seconds] of [['Viento',40],['Brisa',60]]) {
    const g=fresh(difficulty);
    // Keep the crew out of the patrol route so a defeat does not stop the clock.
    issue(g,{action:'move',ids:workers(g).map(e=>e.id),x:8,z:10});
    for(let i=1;i<=3;i++) {
      step(g,seconds*30-1);
      assert.equal(g.opening.waves,i-1);
      step(g);
      assert.equal(g.opening.waves,i);
      assert.equal(g.opening.reserve,18-2*i);
    }
  }
});
test('ash at 4:00 stops the far harvest until the player reassigns it', () => {
  const g=fresh(), w=workers(g)[0], r=g.map.resources.find(n=>n.id===4);
  g.opening.reserve=0;
  step(g,240*30-1);
  assert.equal(r.covered,undefined);
  w.x=r.x; w.z=r.z;
  assert.ok(gather(g,w,r.id).accepted);
  step(g);
  assert.ok(r.covered);
  assert.equal(w.order,null);
  assert.equal(gather(g,w,r.id).accepted,false);
  assert.ok(gather(g,w,1).accepted);
});
test('sending everyone to the closest orchard once cannot earn three stars', () => {
  const g=fresh();
  workers(g).forEach(e=>gather(g,e));
  step(g,OPENING.deadline);
  assert.ok(g.result.stars<3);
  assert.ok(g.opening.waves>=3);
});

test('Zancada uses the ground destination even when a parcel and a building share an ID', () => {
  const g=fresh(), scout=g.entities.find(e=>e.name==='Zanquero'), r=g.map.resources[0];
  const cmd=issue(g,{action:'ability',ids:[scout.id],targetId:r.id,x:r.x,z:r.z+1.2});
  assert.ok(cmd.accepted);
  assert.equal(scout.x,13);
  assert.equal(scout.z,25.2);
});
test('harvest animation starts on arrival without a stale walking route', () => {
  const g=fresh(), w=workers(g)[0];
  gather(g,w);
  until(g,()=>w.workTicks>0);
  assert.equal(w.path.length,0);
});
