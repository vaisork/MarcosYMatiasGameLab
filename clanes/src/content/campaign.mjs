import { SIZE, idx } from '../path/grid.mjs';

export const OPENING = Object.freeze({ goal: 80, prismGoal: 10, speedTicks: 45 * 30, choiceAt: 20, recruitCost: 20, upgradeCost: 5 });

export const MISSIONS = [
  {
    id: 'semillas-al-alba', number: 1, seed: 1331, title: 'Semillas al alba',
    brief: 'La corriente movió los huertos durante la noche. Ayuda a Nara a volver a llenar el Nido de Raíces.',
    objective: 'Deposita 80 Brotes en el Nido.',
    bonuses: ['Deposita 10 Prismas (aunque los gastes).', 'Termina en menos de 45 segundos desde tu primera orden.'],
    ready: true
  },
  { id: 'puente-para-todos', number: 2, title: 'Un puente para todos' },
  { id: 'sendero-cubierto', number: 3, title: 'El sendero cubierto' },
  { id: 'copa-tranquila', number: 4, title: 'La copa tranquila' },
  { id: 'ruedas-que-escuchan', number: 5, title: 'Ruedas que escuchan' },
  { id: 'eco-de-la-campana', number: 6, title: 'El eco de la campana' },
  { id: 'pasarela-de-ida-y-vuelta', number: 7, title: 'Pasarela de ida y vuelta' },
  { id: 'mapa-incompleto', number: 8, title: 'El mapa incompleto' },
  { id: 'agua-entre-islas', number: 9, title: 'Agua entre islas' },
  { id: 'corriente-amable', number: 10, title: 'Una corriente amable' },
  { id: 'faro-compartido', number: 11, title: 'El faro compartido' },
  { id: 'concordia-de-nimbora', number: 12, title: 'Concordia de Nimbora' }
];

export function openingMap() {
  const terrain = new Uint8Array(SIZE * SIZE);
  const resources = [
    { id: 1, x: 13, z: 24, kind: 'Brote', amount: 210, max: 210 },
    { id: 2, x: 12, z: 26, kind: 'Prisma', amount: 55, max: 55 },
    { id: 3, x: 15, z: 27, kind: 'Brote', amount: 160, max: 160 }
  ];
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
    const curve = 19 + Math.round(Math.sin(x / 4) * 1.6);
    const water = (z === curve || z === 32 + Math.round(Math.cos(x / 4))) && (x < 6 || x > 16);
    const ridge = (z < 22 || z > 29 || x < 6 || x > 16) && (x * 13 + z * 7) % 9 < 2;
    terrain[idx(x, z)] = water ? 2 : ridge ? 1 : 0;
  }
  return { size: SIZE, terrain, resources, fog: [new Uint8Array(terrain.length), new Uint8Array(terrain.length)] };
}

export function openingResult({ Brote, Prisma }, tick) {
  if (Brote < OPENING.goal) return null;
  const bonuses = [Prisma >= OPENING.prismGoal, tick < OPENING.speedTicks];
  return { winner: 0, reason: 'El Nido ya tiene sus Brotes', stars: 1 + bonuses.filter(Boolean).length, bonuses };
}

const SAVE_KEY = 'guerra-de-clanes.campana.v2';
const LEGACY_KEY = 'guerra-de-clanes.campana.v1';
function readProgress(storage) {
  const progress = {};
  let future = false;
  for (const key of [LEGACY_KEY, `${SAVE_KEY}.backup`, SAVE_KEY]) {
    const raw = storage.getItem(key);
    let value;
    try { value = JSON.parse(raw); } catch { continue; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    if (key !== LEGACY_KEY) {
      if (value.version > 2) future = true;
      if (value.version !== 2) continue;
      value = value.missions;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    for (const { id, ready } of MISSIONS) {
      const stars = value[id];
      if (ready && Number.isInteger(stars) && stars >= 1 && stars <= 3) progress[id] = Math.max(progress[id] || 0, stars);
    }
  }
  return { progress, future };
}
export function loadProgress(storage) {
  try { return readProgress(storage).progress; } catch { return {}; }
}
export function saveMission(storage, id, stars) {
  if (!MISSIONS.some(m => m.ready && m.id === id) || !Number.isInteger(stars) || stars < 1 || stars > 3) return false;
  try {
    const { progress, future } = readProgress(storage);
    if (future) return false;
    progress[id] = Math.max(progress[id] || 0, stars);
    const data = JSON.stringify({ version: 2, missions: progress });
    storage.setItem(`${SAVE_KEY}.backup`, data);
    storage.setItem(SAVE_KEY, data);
    return true;
  } catch {
    return false;
  }
}
export function isUnlocked(mission, progress) {
  return mission.ready === true && (mission.number === 1 || Boolean(progress[MISSIONS[mission.number - 2]?.id]));
}
