import { OPENING } from '../content/campaign.mjs';

// Semillas al alba only: an order without selection never interrupts a worker.
export const workersOf = entities => entities.filter(e => e.owner === 0 && e.hp > 0 && e.stats?.rol === 'trabajador');
export function workersForOrder(workers, selected, all = false) {
  const explicit = workers.filter(e => selected.has(e.id));
  if (explicit.length) return explicit;
  const idle = workers.filter(e => !e.order || e.order.action === 'move' && !e.path?.length);
  return all ? idle : idle.slice(0, 1);
}

export function openingOrders(game, selected) {
  const workers = workersOf(game.entities);
  const n = workers.filter(e => e.order && (e.order.action !== 'move' || e.path?.length)).length;
  return { workers, n, picked: workers.filter(e => selected.has(e.id)).length };
}

export function workerStatus(unit) {
  if (!unit.order || unit.order.action === 'move' && !unit.path?.length) return unit.cargo ? `Carga ${unit.cargo} ${unit.cargoKind}` : 'Libre';
  if (unit.order.action === 'move') return 'Caminando';
  if (unit.cargo) return `Trae ${unit.cargo} ${unit.cargoKind}`;
  return unit.workTicks ? 'Cosechando' : 'Hacia el huerto';
}

export function openingGuide(game) {
  const s = game.opening;
  if (s.phase === 'intro') return 'Toca «Empezar: Brote». Un Semillero irá por la primera cosecha.';
  if (s.phase === 'won') return '¡El Nido está lleno! Puedes repetir para conseguir más estrellas.';
  if (s.phase === 'finale') return `¡Última cosecha! Faltan ${Math.max(0, OPENING.goal - s.deposited.Brote)} Brotes. ${s.prismEarned ? '¡La estrella de Prisma ya es tuya!' : 'Trae 10 Prismas antes del final para otra estrella.'}`;
  if (s.deposited.Brote >= OPENING.choiceAt && !s.choice) return 'Elige una ayuda: otro Semillero (20 Brotes) o cestas de 10 Brotes o 5 Prismas (5 Prismas). Lo depositado sigue contando.';
  if (game.entities.some(e => e.owner === 0 && e.type === 'unit' && !e.order)) return 'Toca Brote para enviar otro Semillero libre, o Prisma para buscar la estrella extra.';
  return s.choice ? 'Tu ayuda ya está activa. Toca una tarjeta de Semillero para cambiar su tarea.' : 'Todos están en marcha. Toca una tarjeta de Semillero para cambiar entre Brote y Prisma.';
}

export function openingAudio() {
  let context, enabled = false;
  return {
    async toggle() {
      if (enabled) { enabled = false; return false; }
      try {
        const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Audio) return false;
        context ||= new Audio();
        await context.resume();
        return enabled = context.state === 'running';
      } catch {
        return false;
      }
    },
    play(kind) {
      if (!enabled || context?.state !== 'running') return;
      const notes = { order: [440], brote: [523, 659], prisma: [659, 880], win: [523, 659, 784, 1047] }[kind];
      if (!notes) return;
      notes.forEach((frequency, i) => {
        const t = context.currentTime + i * .085;
        const osc = context.createOscillator(), volume = context.createGain();
        osc.type = 'sine'; osc.frequency.value = frequency;
        volume.gain.setValueAtTime(.001, t);
        volume.gain.exponentialRampToValueAtTime(.09, t + .025);
        volume.gain.exponentialRampToValueAtTime(.001, t + .15);
        osc.connect(volume).connect(context.destination); osc.start(t); osc.stop(t + .16);
      });
    }
  };
}
