// Cartas de despliegue (Data Disc deployments.json 67b4011ab183). Medidas en pulgadas, x desde la izquierda, y desde arriba.
// Zonas: [x, y, ancho, alto]. «aprox» = la fuente no da esa medida exacta: se dibuja punteada y se pide medir con la carta.
// Marcadores solo cuando Data Disc da coordenadas; si no, se colocan con las medidas impresas en la carta.
export const DEPLOYMENTS = {
  camp: { nombre: 'Campamento abandonado', name: 'Abandoned Camp', scale: 'skirmish', w: 36, h: 36,
    rojo: [[0, 0, 36, 6]], azul: [[0, 30, 36, 6]], marcadores: [1, 2, 5],
    texto: 'Cada jugador entra por una orilla completa, una frente a la otra.' },
  agria: { nombre: 'Valle de Agria', name: 'Agria Valley', scale: 'skirmish', w: 36, h: 36,
    rojo: [[0, 0, 12, 6], [0, 6, 6, 6]], azul: [[24, 30, 12, 6], [30, 24, 6, 6]], marcadores: [1, 2, 5],
    texto: 'Zonas en forma de L en esquinas opuestas: brazos de 12″ y 6″ de fondo.' },
  dirtside: { nombre: 'Lado de tierra', name: 'Dirt Side', scale: 'skirmish', w: 36, h: 36,
    rojo: [[0, 0, 12, 6], [0, 6, 6, 6]], azul: [[24, 30, 12, 6], [30, 24, 6, 6]], aprox: true, marcadores: [1, 2, 5],
    texto: 'Zonas en L escalonadas en esquinas opuestas, brazos de 12″. El escalón exacto viene en la carta.' },
  frontier: { nombre: 'Frontera', name: 'Frontier', scale: 'skirmish', w: 36, h: 36,
    rojo: [[12, 0, 12, 6], [12, 30, 12, 6]], azul: [[0, 12, 6, 12], [30, 12, 6, 12]], marcadores: [1, 2, 5],
    texto: 'Cada jugador tiene dos zonas de 12″×6″ al centro de orillas opuestas: rojo arriba y abajo, azul a los lados.' },
  charplains: { nombre: 'Llanuras de Char', name: 'Char Plains', scale: 'skirmish', w: 36, h: 36,
    rojo: [[0, 0, 18, 6]], azul: [[0, 30, 18, 6]], marcadores: [1, 2, 5],
    texto: 'Cada jugador tiene una zona de 18″×6″ en el mismo extremo de orillas opuestas.' },
  greenvalleys: { nombre: 'Valles verdes', name: 'Green Valleys', scale: 'skirmish', w: 36, h: 36,
    rojo: [[30, 12, 6, 12], [0, 0, 6, 6, 'aprox']], azul: [[0, 12, 6, 12], [30, 30, 6, 6, 'aprox']],
    marcadores: [[1, 12, 30], [2, 24, 6], [5, 18, 18]],
    texto: 'Zona de 12″×6″ al centro de un lado (azul izquierda, rojo derecha) y una esquina chica de 6″ de fondo.' },
  powerlines: { nombre: 'Líneas de energía', name: 'Power Lines', scale: 'skirmish', w: 36, h: 36,
    rojo: [[18, 0, 18, 6], [30, 6, 6, 30, 'aprox']], azul: [[0, 0, 18, 6], [0, 6, 6, 30, 'aprox']],
    marcadores: [[1, 24, 15], [2, 12, 15], [5, 18, 30]],
    texto: 'Zonas en L de 6″ de fondo: media orilla de arriba y baja por el lado (azul izquierda, rojo derecha); se juntan al centro de arriba.' },
  gauntlet: { nombre: 'Guantelete', name: 'Gauntlet', scale: 'standard', w: 54, h: 36,
    rojo: [[0, 0, 54, 6]], azul: [[0, 30, 54, 6]], marcadores: [1, 2, 3, 4, [5, 27, 18]],
    texto: 'Cada jugador entra por una orilla larga, 6″ de fondo. El 5 va al centro.' },
  typhoon: { nombre: 'Tifón', name: 'Typhoon', scale: 'standard', w: 54, h: 36,
    rojo: [[0, 0, 24, 6], [0, 6, 6, 12]], azul: [[30, 30, 24, 6], [48, 18, 6, 12]], marcadores: [1, 2, 3, 4, 5],
    texto: 'Zonas en L en esquinas opuestas: 24″ por la orilla larga, 18″ por la corta, 6″ de fondo.' },
  acropolis: { nombre: 'Acrópolis', name: 'Acropolis', scale: 'standard', w: 54, h: 36,
    rojo: [[0, 0, 18, 6], [36, 30, 18, 6]], azul: [[36, 0, 18, 6], [0, 30, 18, 6]], marcadores: [1, 2, 3, 4, 5],
    texto: 'Cada jugador tiene dos esquinas de 18″×6″ en diagonal.' },
  proving: { nombre: 'Campo de pruebas', name: 'Proving Grounds', scale: 'standard', w: 54, h: 36,
    rojo: [[0, 0, 6, 36], [48, 0, 6, 36]], azul: [[18, 30, 18, 6, 'aprox']], marcadores: [1, 2, 3, 4, 5],
    texto: 'Rojo en las dos orillas cortas (6″). Azul en una zona al centro de una orilla larga: el ancho viene en la carta.' },
  breach: { nombre: 'Brecha', name: 'Breach', scale: 'standard', w: 54, h: 36,
    rojo: [[48, 0, 6, 36]], azul: [[0, 0, 6, 36]], marcadores: [1, 2, 3, 4, 5],
    texto: 'Azul por una orilla corta y rojo por la otra, 6″ de fondo.' },
  meeting: { nombre: 'Encuentro', name: 'Meeting Engagement', scale: 'standard', w: 54, h: 36,
    rojo: [[18, 30, 18, 6], [48, 12, 6, 12]], azul: [[18, 0, 18, 6], [0, 12, 6, 12]],
    marcadores: [[1, 12, 12], [3, 42, 12], [2, 12, 24], [4, 42, 24], [5, 27, 18]],
    texto: 'Cada jugador: 18″×6″ al centro de una orilla larga y 12″×6″ al centro de una corta (azul izquierda, rojo derecha). Marcadores 1–4 a 12″ de los lados y de las orillas largas.' },
  onebridge: { nombre: 'Un puente demasiado cerca', name: 'One Bridge Too Close', scale: 'standard', w: 54, h: 36,
    rojo: [[27, 0, 27, 6], [48, 6, 6, 30, 'aprox']], azul: [[0, 0, 27, 6], [0, 6, 6, 30, 'aprox']],
    marcadores: [[1, 36, 15], [2, 18, 15], [3, 42, 30], [4, 12, 30], [5, 27, 30]],
    texto: 'Zonas en L de 6″: media orilla larga de arriba y baja por la orilla corta (azul izquierda, rojo derecha).' },
};

const C = { rojo: '#e5484d', azul: '#3b82f6', neutro: '#d4d4d8' };
const markerColor = n => n === 5 ? C.neutro : n % 2 ? C.rojo : C.azul;

export function mapSvg(id) {
  const d = DEPLOYMENTS[id]; if (!d) return '';
  const s = 10, pad = 14, W = d.w * s, H = d.h * s;
  const zone = color => r => { const dashed = d.aprox || r[4] === 'aprox';
    return `<rect x="${r[0] * s}" y="${r[1] * s}" width="${r[2] * s}" height="${r[3] * s}" fill="${color}" fill-opacity=".38" stroke="${color}" stroke-width="2"${dashed ? ' stroke-dasharray="6 4"' : ''}/>`; };
  const grid = [];
  for (let x = 6; x < d.w; x += 6) grid.push(`<line x1="${x * s}" y1="0" x2="${x * s}" y2="${H}"/>`);
  for (let y = 6; y < d.h; y += 6) grid.push(`<line x1="0" y1="${y * s}" x2="${W}" y2="${y * s}"/>`);
  const marks = d.marcadores.filter(Array.isArray).map(([n, x, y]) =>
    `<g><circle cx="${x * s}" cy="${y * s}" r="13" fill="${markerColor(n)}" stroke="#0b0f1a" stroke-width="3"/><text x="${x * s}" y="${y * s + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="#0b0f1a">${n}</text></g>`).join('');
  const ticks = [];
  for (let x = 6; x <= d.w; x += 6) ticks.push(`<text x="${pad + x * s}" y="10" text-anchor="middle">${x}″</text>`);
  for (let y = 6; y <= d.h; y += 6) ticks.push(`<text x="9" y="${pad + y * s + 3}" text-anchor="middle">${y}″</text>`);
  return `<svg class="deploy-map" viewBox="0 0 ${W + pad + 4} ${H + pad + 4}" role="img" aria-label="Mesa ${d.w}×${d.h} pulgadas vista desde arriba: ${d.nombre}">
    <g font-size="9" fill="#9aa4b8">${ticks.join('')}</g>
    <g transform="translate(${pad} ${pad})"><rect width="${W}" height="${H}" rx="6" fill="#1f2a1d" stroke="#5b6b52" stroke-width="2"/>
    <g stroke="#ffffff" stroke-opacity=".12">${grid.join('')}</g>
    ${d.rojo.map(zone(C.rojo)).join('')}${d.azul.map(zone(C.azul)).join('')}${marks}</g></svg>`;
}

// Marcadores que la carta trae pero sin coordenadas en Data Disc.
export const pendingMarkers = id => (DEPLOYMENTS[id]?.marcadores ?? []).filter(m => !Array.isArray(m));
