import { SIZE, idx } from '../path/grid.mjs';

export const OPENING = Object.freeze({ goal: 200, speedTicks: 210 * 30, deadline: 360 * 30,
  raidTicks: 40 * 30, firstRaidTicks: 75 * 30, dustTicks: 240 * 30, recruitCost: 20, harvestTicks: 8 * 30 });
export const MISSIONS = [
  { id: 'la-acequia-seca', number: 1, seed: 1331, title: 'La acequia seca', ready: true,
    brief: 'Ovi llega a Valdren. La ceniza baja sobre los huertos; protege las cargas de los salteadores.',
    objective: 'Deposita 200 Carga antes de 6:00.',
    bonuses: ['2★: termina sin ningún robo.', '3★: además, termina antes de 3:30.'] },
  ...['Dos graneros', 'El camino de los carros', 'El huerto grande', 'La cisterna', 'La campana de Oma',
    'La senda del Viento Bajo', 'Los mojones del paso', 'Marea de tablas', 'El paño de Mira',
    'El Tablero de Rutas', 'El Contrapeso de Viento'].map((title, i) => ({
      id: `capitulo-${i + 2}`, number: i + 2, title
    }))
];

export function openingMap() {
  const terrain = new Uint8Array(SIZE * SIZE);
  const resources = [
    { id: 1, x: 13, z: 24, kind: 'Carga', amount: 60, max: 60, coverAt: 300 * 30 },
    { id: 2, x: 12, z: 28, kind: 'Cuarzo', amount: 55, max: 55 },
    { id: 3, x: 18, z: 27, kind: 'Carga', amount: 80, max: 80, coverAt: 330 * 30 },
    { id: 4, x: 22, z: 21, kind: 'Carga', amount: 220, max: 220, coverAt: OPENING.dustTicks }
  ];
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
    const curve = 17 + Math.round(Math.sin(x / 4) * 1.6);
    const water = (z === curve || z === 33 + Math.round(Math.cos(x / 4))) && (x < 6 || x > 26);
    const ridge = (z < 19 || z > 30 || x < 6 || x > 28) && (x * 13 + z * 7) % 9 < 2;
    terrain[idx(x, z)] = water ? 2 : ridge ? 1 : 0;
  }
  return { size: SIZE, terrain, resources, fog: [new Uint8Array(terrain.length), new Uint8Array(terrain.length)] };
}

export function openingResult({ Carga }, tick, { thefts = 0, penalty = 0, deadline = OPENING.deadline } = {}) {
  if (tick + penalty >= deadline) return { winner: 1, stars: 0, bonuses: [false, false], reason: 'La ceniza cubrió los huertos.', hint: 'Reparte Hortelanos entre huertos y escolta sus cargas con Zanqueros.' };
  if (Carga < OPENING.goal) return null;
  const bonuses = [thefts === 0, thefts === 0 && tick < OPENING.speedTicks];
  return { winner: 0, reason: 'El Granero Mayor está abastecido.', stars: 1 + bonuses.filter(Boolean).length, bonuses };
}

const SAVE_KEY = 'guerra-de-clanes.campana.v3';
function readProgress(storage) {
  const progress = {};
  let future = false;
  for (const key of [`${SAVE_KEY}.backup`, SAVE_KEY]) {
    const raw = storage.getItem(key);
    let value;
    try { value = JSON.parse(raw); } catch { continue; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    {
      if (value.version > 3) future = true;
      if (value.version !== 3) continue;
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
    const data = JSON.stringify({ version: 3, missions: progress });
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
