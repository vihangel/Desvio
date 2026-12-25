"""Builds public/maps/mato-grosso.json: the state's outline, the borders of its
municipalities and where each one is, from IBGE's public API.

  python3 tools/map/build.py

Coordinates are integers on a drawing SIZE wide, x to the right and y up.
"""
import json
import math
import os
from collections import Counter
from urllib.request import urlopen

API = "https://servicodados.ibge.gov.br/api"
STATE = 51
SIZE = 1000
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "maps", "mato-grosso.json")


def read(path):
    with urlopen(f"{API}/{path}", timeout=60) as response:
        return json.load(response)


def rings(geometry):
    polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
    return [ring for polygon in polygons for ring in polygon]


names = {str(m["id"]): m["nome"] for m in read(f"v1/localidades/estados/{STATE}/municipios")}
shapes = {
    f["properties"]["codarea"]: rings(f["geometry"])
    for f in read(f"v3/malhas/estados/{STATE}?formato=application/vnd.geo%2Bjson&intrarregiao=municipio&qualidade=minima")["features"]
}
points = [p for shape in shapes.values() for ring in shape for p in ring]
west, east = min(p[0] for p in points), max(p[0] for p in points)
south, north = min(p[1] for p in points), max(p[1] for p in points)
squeeze = math.cos(math.radians((south + north) / 2))
scale = SIZE / ((east - west) * squeeze)
place = lambda p: (round((p[0] - west) * squeeze * scale), round((p[1] - south) * scale))

# A border between two municipalities comes twice; the state's comes once.
edges = Counter()
for shape in shapes.values():
    for ring in shape:
        drawn = [place(p) for p in ring]
        edges.update(tuple(sorted(e)) for e in zip(drawn, drawn[1:]) if e[0] != e[1])


def chains(pairs):
    """Joins the segments into lines as long as possible, as flat lists."""
    ways = {}
    for a, b in pairs:
        ways.setdefault(a, set()).add(b)
        ways.setdefault(b, set()).add(a)
    lines = []
    while ways:
        # From a loose end or a crossing, when there is one.
        at = next((p for p, near in ways.items() if len(near) != 2), next(iter(ways)))
        line = [at]
        while ways.get(at):
            after = ways[at].pop()
            ways[after].discard(at)
            for p in (at, after):
                if not ways[p]:
                    del ways[p]
            line.append(after)
            at = after
            if len(ways.get(at, ())) > 1:
                break
        lines.append([n for p in line for n in p])
    return lines


def middle(shape):
    ring = max(shape, key=len)
    area = x = y = 0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
        cross = x0 * y1 - x1 * y0
        area, x, y = area + cross, x + (x0 + x1) * cross, y + (y0 + y1) * cross
    return place((x / area / 3, y / area / 3))


data = {
    "source": "IBGE, malha municipal",
    "width": SIZE,
    "height": round((north - south) * scale),
    "outline": chains(e for e, n in edges.items() if n == 1),
    "borders": chains(e for e, n in edges.items() if n > 1),
    "cities": {names[code]: middle(shape) for code, shape in sorted(shapes.items()) if code in names},
}
with open(OUT, "w", encoding="utf-8") as file:
    json.dump(data, file, ensure_ascii=False, separators=(",", ":"))
print(os.path.getsize(OUT), "bytes,", len(data["cities"]), "cities,", len(data["outline"]), "+", len(data["borders"]), "lines", data["height"])
