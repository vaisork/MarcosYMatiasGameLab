export function parseBalance(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const keys = header.split(',');
  return lines.filter(Boolean).map(line => {
    const values = line.split(',');
    const row = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    for (const key of ['vida', 'danio', 'alcance', 'velocidad', 'costo_carga', 'costo_cuarzo', 'tiempo_s']) row[key] = Number(row[key]);
    return row;
  });
}

export const FARO = { tipo: 'edificio', clan: 'Valdren', nombre: 'Contrapeso de Viento', vida: 1200, danio: 0, alcance: 0, velocidad: 0, costo_carga: 420, costo_cuarzo: 260, tiempo_s: 90, rol: 'victoria' };

export function roster(catalog, clan) {
  return catalog.filter(item => item.clan === clan);
}
