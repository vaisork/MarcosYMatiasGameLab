// CSS pixels, independent of zoom and devicePixelRatio. Closest visible center wins.
export function hitTest(point, candidates) {
  let best = null, gap = Infinity;
  for (const item of candidates) {
    if (item.visible === false) continue;
    const radius = Math.max(item.kind === 'unit' ? 22 : 24, item.radius || 0);
    const d = Math.hypot(item.x - point.x, item.y - point.y);
    if (d <= radius && d < gap) { best = item; gap = d; }
  }
  return best;
}
export function boxSelection(start, end, candidates) {
  return candidates.filter(e => e.visible !== false && e.owner === 0 && e.kind === 'unit' &&
    e.x >= Math.min(start.x, end.x) && e.x <= Math.max(start.x, end.x) &&
    e.y >= Math.min(start.y, end.y) && e.y <= Math.max(start.y, end.y)).map(e => e.id);
}
export function smartOrder(selection, target, point) {
  if (!selection.length) return null;
  const workers = selection.filter(e => e.stats?.rol === 'trabajador');
  if (target?.kind === 'resource') return workers.length ? { action: 'gather', ids: workers.map(e => e.id), targetId: target.id } : { action: 'attackMove', x: point.x, z: point.z };
  if (target?.owner === 1) return { action: 'attack', targetId: target.id };
  if (target?.owner === 0) {
    if (target.kind === 'building' && workers.length && (!target.entity.complete || target.entity.hp < target.entity.maxHp)) return { action: target.entity.complete ? 'repair' : 'build', ids: workers.map(e => e.id), targetId: target.id };
    return { action: 'escort', targetId: target.id };
  }
  if (selection.every(e => e.type === 'building')) return { action: 'rally', x: point.x, z: point.z };
  return { action: workers.length === selection.length ? 'move' : 'attackMove', x: point.x, z: point.z };
}

export class Gestures {
  constructor(emit, { invert = false } = {}) { this.emit = emit; this.invert = invert; this.points = new Map(); this.state = 'idle'; this.lastTap = null; }
  down(id, x, y, time, { bottom = false, placement = false } = {}) {
    this.points.set(id, { x, y, startX: x, startY: y, time });
    if (this.points.size > 2 || this.state === 'blocked') { this.state = 'blocked'; this.lastTap = null; this.emit({ type: 'boxCancel' }); return; }
    if (this.points.size === 1) { this.state = placement ? 'placement' : 'pending'; this.start = { x, y }; this.bottom = bottom; }
    else {
      this.emit({ type: 'boxCancel' }); this.pair = this.metrics();
      this.state = ['pending', 'held'].includes(this.state) ? 'chord' : 'camera'; this.lastTap = null;
    }
  }
  metrics() { const [a, b] = [...this.points.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }; }
  move(id, x, y, time) {
    const p = this.points.get(id); if (!p) return;
    const dx = x - p.x, dy = y - p.y; Object.assign(p, { x, y });
    if (this.state === 'blocked') return;
    if (this.points.size === 2) {
      const m = this.metrics();
      if (this.state === 'chord' && Math.max(Math.hypot(m.x - this.pair.x, m.y - this.pair.y), Math.abs(m.distance - this.pair.distance)) < 8) return;
      this.state = 'camera'; this.emit({ type: 'camera', dx: m.x - this.pair.x, dy: m.y - this.pair.y, factor: this.pair.distance > 0 ? m.distance / this.pair.distance : 1, x: m.x, y: m.y }); this.pair = m; return;
    }
    const moved = Math.hypot(x - p.startX, y - p.startY);
    if (this.state === 'placement') { this.emit({ type: 'placement', x, y }); return; }
    if (this.state === 'pending' && moved >= 8) {
      this.state = this.bottom && y < p.startY - 8 ? 'swipe' : this.invert ? 'pan' : 'box'; this.lastTap = null;
    } else if (this.state === 'held' && moved >= 8 && this.invert) this.state = 'box';
    if (this.state === 'box') this.emit({ type: 'box', start: this.start, end: { x, y } });
    if (this.state === 'pan') this.emit({ type: 'camera', dx, dy, factor: 1, x, y });
  }
  tick(time) {
    if (this.state !== 'pending' || this.points.size !== 1) return;
    const p = [...this.points.values()][0];
    if (time - p.time >= 400) { this.state = 'held'; this.lastTap = null; this.emit({ type: 'hold', x: p.x, y: p.y }); }
  }
  up(id, time) {
    const p = this.points.get(id); if (!p) return;
    const state = this.state;
    if (state === 'pending' && time - p.time < 200 || state === 'chord' && time - p.time < 200) {
      const double = state !== 'chord' && this.lastTap && time - this.lastTap.time < 300 && Math.hypot(p.x - this.lastTap.x, p.y - this.lastTap.y) < 24;
      this.emit({ type: double ? 'double' : 'tap', x: p.x, y: p.y, additive: state === 'chord' });
      this.lastTap = double || state === 'chord' ? null : { x: p.x, y: p.y, time };
    } else if (state === 'box') this.emit({ type: 'boxEnd', start: this.start, end: { x: p.x, y: p.y } });
    else if (state === 'placement') this.emit({ type: 'placement', x: p.x, y: p.y });
    else if (state === 'swipe' && p.startY - p.y >= 48) this.emit({ type: 'sheet' });
    this.points.delete(id); this.state = this.points.size ? 'blocked' : 'idle';
  }
  cancel() { this.points.clear(); this.state = 'idle'; this.lastTap = null; this.emit({ type: 'boxCancel' }); }
}
