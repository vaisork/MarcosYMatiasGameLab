import unittest
from pathlib import Path
from server.content import Content
from server.engine import Engine

ROOT = Path(__file__).resolve().parents[1]


class IlmarNoEsHogarDeEspecies(unittest.TestCase):
    def test_cada_especie_vuelve_a_su_region(self):
        engine = Engine(Content(ROOT / 'content'), lambda: 0, None)
        esperado = {'humano': 'edran', 'felaryn': 'hoshai', 'dravak': 'korven', 'marevyn': 'lethra', 'vesperi': 'nhal'}
        for especie, region in esperado.items():
            self.assertEqual(engine.region_for(especie)[0], region, especie)


if __name__ == '__main__':
    unittest.main()
