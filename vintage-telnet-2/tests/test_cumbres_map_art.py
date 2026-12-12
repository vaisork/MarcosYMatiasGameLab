import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def webp_size(path):
    data = path.read_bytes()[:30]
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("not a WebP file")
    chunk = data[12:16]
    if chunk == b"VP8X":
        return (1 + int.from_bytes(data[24:27], "little"),
                1 + int.from_bytes(data[27:30], "little"))
    if chunk == b"VP8 " and data[23:26] == b"\x9d\x01\x2a":
        return (int.from_bytes(data[26:28], "little") & 0x3fff,
                int.from_bytes(data[28:30], "little") & 0x3fff)
    if chunk == b"VP8L" and data[20] == 0x2f:
        b1, b2, b3, b4 = data[21:25]
        return (1 + b1 + ((b2 & 0x3f) << 8),
                1 + ((b2 & 0xc0) >> 6) + (b3 << 2) + ((b4 & 0x0f) << 10))
    raise ValueError("unsupported WebP header")


class CumbresMapArtTest(unittest.TestCase):
    def test_map_art_exists_at_world_grid_dimensions(self):
        image = ROOT / "client/art/map/mundo-cumbres-v1.webp"
        self.assertTrue(image.is_file(), f"missing {image}")
        self.assertEqual(webp_size(image), (2400, 1646))


if __name__ == "__main__":
    unittest.main()
