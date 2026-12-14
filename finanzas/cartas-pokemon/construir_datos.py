"""historial.json + cartas.json -> datos.js de la página de Marcos. Uso: python3 construir_datos.py <carpeta-destino>"""
import json, sys
h = {c['id']: c for c in json.load(open(sys.argv[2] if len(sys.argv)>2 else 'historial.json'))}
base = json.load(open('cartas.json'))
CONFIRMAR = {
  'victini-ir': 'Le pusimos el precio de la Victini de Black Bolt #171, que vale muchísimo. <strong>Revisa el número abajo a la izquierda de tu carta:</strong> si dice 171/086 o 172/086, ¡es la cara! Si dice otra cosa, es otra versión que vale mucho menos. Por eso no la sumamos al total.',
  'calyrex-vmax': 'Hay dos versiones doradas: la de Chilling Reign #205 (la de esta gráfica, unos US$51) y la de la Trainer Gallery (unos US$5). <strong>Revisa el número abajo a la izquierda:</strong> si empieza con «TG», es la barata. Por eso no la sumamos al total.',
}
out = []
for b in base:
    c = h[b['id']]
    out.append({'id': b['id'], 'nombre': b['nombre'], 'idioma': b['idioma'], 'grupo': b['grupo'],
                'set': c.get('set'), 'numero': c.get('numero'), 'url': c.get('url'), 'lanzamiento': c.get('lanzamiento'),
                'historial': c['historial'], 'hoy_usd': c.get('hoy_usd'), 'psa10_usd': c.get('psa10_usd'),
                'confirmar': b['id'] in CONFIRMAR, 'nota_marcos': CONFIRMAR.get(b['id'])})
datos = {'tc': 19.9, 'resto_usd': 30, 'resto_n': 60, 'actualizado': '2026-12-13', 'cartas': out}
open(sys.argv[1] + '/datos.js', 'w').write('// Generado por entregas/equipo/pokemon-marcos/construir_datos.py · precios PriceCharting dic 2026\nwindow.DATOS = ' + json.dumps(datos, ensure_ascii=False) + ';\n')
print(len(out), 'cartas')
