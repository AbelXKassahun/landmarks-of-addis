"""Street names for the print: the straightest long runs of the big named roads.

Reads the raw OSM tiles (see README) and writes data/streets.json:
  [[label, x0, z0, x1, z1, rank], ...]   x/z in km, same projection as src/geo.js
rank 0 = Ring Road, 1 = trunk, 2 = primary, 3 = secondary.
"""
import glob, json, math, os, re, sys

LAT0, LON0, KM_LAT = 9.0, 38.76, 110.6
KM_LON = 111.32 * math.cos(math.radians(LAT0))
proj = lambda lat, lon: ((lon - LON0) * KM_LON, -(lat - LAT0) * KM_LAT)
RANK = {'trunk': 1, 'primary': 2, 'secondary': 3}
SHORT = [(r'\bAvenue\b|\bAv\b\.?', 'Av.'), (r'\bStreet\b|\bSt\b\.?', 'St.'), (r'\bRoad\b|\bRd\b\.?', 'Rd.'), (r'^Dej(ezamach)?\b\.? ', 'Dej. '), (r'Hundesa', 'Hundessa')]


def label(name):
    name = re.split(r'\s+-\s*[^\x00-\x7f]', name)[0].strip()  # drop the Amharic half
    if re.search(r'[A-Z]{2}_\d|\d|\bto\b', name) or not re.search('[a-z]', name):
        return None  # code names like KK_07_2302
    if '/' in name:
        name = name.split('/')[-1].strip()
    name = name.upper()
    for a, b in SHORT:
        name = re.sub(a, b, name, flags=re.I)
    return re.sub(r'\s+', ' ', name).upper()


def chains(ways):
    """Join the short OSM pieces of one road end to end. ways = [(node ids, points)]"""
    ends = {}
    for k, (ids, _) in enumerate(ways):
        for n in (ids[0], ids[-1]):
            ends.setdefault(n, []).append(k)
    used, out = set(), []
    for k in range(len(ways)):
        if k in used:
            continue
        used.add(k)
        ids, pts = list(ways[k][0]), list(ways[k][1])
        for back in (False, True):
            while True:
                n = ids[0] if back else ids[-1]
                nxt = next((q for q in ends.get(n, []) if q not in used), None)
                if nxt is None:
                    break
                used.add(nxt)
                qi, qp = list(ways[nxt][0]), list(ways[nxt][1])
                if (qi[-1] == n) != back:
                    qi.reverse(); qp.reverse()
                if back:
                    ids, pts = qi[:-1] + ids, qp[:-1] + pts
                else:
                    ids, pts = ids + qi[1:], pts + qp[1:]
        out.append(pts)
    return out


def runs(pts, bend=0.04, least=0.6):
    """Straight pieces: every point between the two ends stays within `bend` km of the line."""
    out, i = [], 0
    while i < len(pts) - 1:
        j = i + 1
        while j + 1 < len(pts):
            (ax, az), (bx, bz) = pts[i], pts[j + 1]
            L = math.hypot(bx - ax, bz - az) or 1e-9
            if any(abs((bx - ax) * (az - z) - (ax - x) * (bz - az)) / L > bend for x, z in pts[i + 1:j + 1]):
                break
            j += 1
        (ax, az), (bx, bz) = pts[i], pts[j]
        if math.hypot(bx - ax, bz - az) >= least:
            out.append((ax, az, bx, bz))
        i = j
    return out


def main(raw):
    seen, by = set(), {}
    for f in glob.glob(os.path.join(raw, 'tiles', '*.json')):
        for e in json.load(open(f))['elements']:
            t = e.get('tags', {})
            h = t.get('highway', '').replace('_link', '')
            if e['type'] != 'way' or e['id'] in seen or h not in RANK or 'geometry' not in e:
                continue
            seen.add(e['id'])
            name = label(t.get('name:en') or t.get('name') or '')
            if not name:
                continue
            rank = 0 if name == 'RING RD.' else RANK[h]
            name = 'RING ROAD' if rank == 0 else name
            ok = [(n, proj(g['lat'], g['lon'])) for n, g in zip(e['nodes'], e['geometry']) if g]
            w = by.setdefault(name, [rank, []])
            w[0] = min(w[0], rank)
            w[1].append(([n for n, _ in ok], [p for _, p in ok]))
    out = []
    for name, (rank, ways) in by.items():
        rs = [(rank, r) for pts in chains(ways) for r in runs(pts)]
        rs.sort(key=lambda q: -math.hypot(q[1][2] - q[1][0], q[1][3] - q[1][1]))
        keep = []
        for rank, (ax, az, bx, bz) in rs:  # the longest runs, at least 3.5 km apart
            cx, cz = (ax + bx) / 2, (az + bz) / 2
            if all(math.hypot(cx - k[0], cz - k[1]) > 3.5 for k in keep):
                keep.append((cx, cz))
                out.append([name, round(ax, 3), round(az, 3), round(bx, 3), round(bz, 3), rank])
            if len(keep) >= (6 if rank == 0 else 2):
                break
    out.sort(key=lambda q: (q[5], -math.hypot(q[3] - q[1], q[4] - q[2])))
    json.dump(out, open('data/streets.json', 'w'), separators=(',', ':'))
    print(len(out), 'runs,', len(by), 'names')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'raw')
