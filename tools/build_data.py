"""Turn raw OpenStreetMap downloads into small files the page loads.

usage: python3 -I tools/build_data.py <raw_dir> <out_dir>
  raw_dir/rel/<id>.json    OSM API relation/full.json for the city and each sub-city
  raw_dir/tiles/*.json     Overpass "out geom" tiles (roads, rail, water, parks)
out:
  boundaries.json          city + sub-city rings in km (x = east, z = south)
  map.bin                  street lines, int16 metres, grouped by class
"""
import glob
import json
import math
import os
import struct
import sys

LAT0, LON0 = 9.0, 38.76
KM_LAT = 110.6
KM_LON = 111.32 * math.cos(math.radians(LAT0))


def proj(lat, lon):
    return ((lon - LON0) * KM_LON, -(lat - LAT0) * KM_LAT)


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, az = pts[a]
        bx, bz = pts[b]
        dx, dz = bx - ax, bz - az
        L = math.hypot(dx, dz) or 1e-12
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, pz = pts[i]
            d = abs(dx * (az - pz) - (ax - px) * dz) / L
            if d > best:
                best, bi = d, i
        if best > eps:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def rdp_ring(r, eps):
    m = len(r) // 2
    return rdp(r[:m + 1], eps) + rdp(r[m:], eps)[1:]


def rings_from_relation(path):
    data = json.load(open(path))
    nodes, ways, rel = {}, {}, None
    for e in data['elements']:
        if e['type'] == 'node':
            nodes[e['id']] = (e['lat'], e['lon'])
        elif e['type'] == 'way':
            ways[e['id']] = e['nodes']
        elif e['type'] == 'relation' and e['id'] == int(os.path.basename(path)[:-5]):
            rel = e
    segs = [list(ways[m['ref']]) for m in rel['members']
            if m['type'] == 'way' and m.get('role', 'outer') in ('outer', '') and m['ref'] in ways]
    rings = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]
                elif s[-1] == ring[-1]:
                    ring += s[::-1][1:]
                elif s[-1] == ring[0]:
                    ring = s[:-1] + ring
                elif s[0] == ring[0]:
                    ring = s[::-1][:-1] + ring
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        pts = [proj(*nodes[n]) for n in ring if n in nodes]
        if len(pts) > 3:
            rings.append(pts)
    rings.sort(key=lambda r: -abs(area(r)))
    return rel['tags'], rings


def area(r):
    return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2


def r3(r):
    return [[round(x, 3), round(z, 3)] for x, z in r]


CLASSES = ['minor', 'tertiary', 'secondary', 'primary', 'trunk', 'stream', 'river',
           'rail', 'light_rail', 'park', 'forest']


def classify(t):
    h = t.get('highway', '').replace('_link', '')
    if h in ('motorway', 'trunk'):
        return 'trunk'
    if h in ('primary', 'secondary', 'tertiary'):
        return h
    if h:
        return 'minor'
    if t.get('railway') in ('rail', 'light_rail'):
        return t['railway']
    if t.get('waterway') in ('river', 'stream'):
        return t['waterway']
    if t.get('leisure') == 'park':
        return 'park'
    if t.get('landuse') == 'forest':
        return 'forest'
    return None


def main(raw, out):
    os.makedirs(out, exist_ok=True)
    # --- borders ---
    subs = []
    city = None
    for p in sorted(glob.glob(os.path.join(raw, 'rel', '*.json'))):
        tags, rings = rings_from_relation(p)
        rings = [r3(rdp_ring(r, 0.008)) for r in rings]
        if tags.get('admin_level') == '4':
            city = rings
        else:
            subs.append({'name': tags.get('name:en') or tags['name'], 'osm': int(os.path.basename(p)[:-5]), 'rings': rings})
    json.dump({'city': city, 'subcities': subs}, open(os.path.join(out, 'boundaries.json'), 'w'), separators=(',', ':'))
    for s in subs:
        print(f"{s['name']:15} rings={len(s['rings'])} pts={sum(map(len, s['rings']))} area={abs(area(s['rings'][0])):.1f} km2")

    # --- lines ---
    seen = set()
    groups = {c: [] for c in CLASSES}
    for p in sorted(glob.glob(os.path.join(raw, 'tiles', '*.json'))):
        for e in json.load(open(p)).get('elements', []):
            if e['type'] != 'way' or e['id'] in seen or 'geometry' not in e:
                continue
            seen.add(e['id'])
            c = classify(e.get('tags', {}))
            if not c:
                continue
            pts = [proj(g['lat'], g['lon']) for g in e['geometry'] if g]
            pts = rdp(pts, 0.004 if c == 'minor' else 0.002)
            pts = [(round(x * 1000), round(z * 1000)) for x, z in pts]
            if len(pts) >= 2 and all(abs(v) < 32000 for q in pts for v in q):
                groups[c].append(pts)
    buf = bytearray()
    buf += struct.pack('<H', len(CLASSES))
    for c in CLASSES:
        name = c.encode()
        buf += struct.pack('<B', len(name)) + name
        buf += struct.pack('<I', len(groups[c]))
        for line in groups[c]:
            n = min(len(line), 65535)
            buf += struct.pack('<H', n)
            buf += struct.pack(f'<{2 * n}h', *[v for q in line[:n] for v in q])
    open(os.path.join(out, 'map.bin'), 'wb').write(buf)
    print({c: len(v) for c, v in groups.items()}, f'{len(buf) / 1e6:.2f} MB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
