"""Turn raw OpenStreetMap extracts into src/data/places.json.

Usage: python3 -I tools/build_places.py <folder with one Overpass JSON per station> src/data/places.json [station ...]
With station names given, only those are converted and the rest of the output file stays as it is.

Each station gets a local frame: the real main street runs along z through x = 0, metres are kept,
and everything that would stand on the game's avenue is moved outwards just enough to clear it.
Besides outlines and roads it keeps what makes a yard look lived in: fences, car parks, playgrounds, doors, addresses,
shop names, stops and single trees. Offices of private persons (lawyers, doctors and so on) are left out.
Map data (c) OpenStreetMap contributors, ODbL.
"""
import json
import math
import sys

WALL = 34.0            # buildings start here, measured from the axis of the avenue
FAR = 300              # keep what is this close to the avenue sideways
Z_FROM, Z_TO = -400, 240

# file, latitude, longitude, plan rotation, extra rotation, point on the plan that lands at (0, z), z,
# default kinds: small houses, middle blocks; landmarks as plan points
S = {
    'rechnoy': dict(f='rechnoy', at=(53.3270, 83.8003), rot=37.3, c=(-35, -100), z=-80, small='brick', lm=dict(church=(-150, -170), chapel=(-14, -207), terminal=(-130, 0), hallA=(92, 42), hallB=(208, 0))),
    'demidovskaya': dict(f='demidovskaya', at=(53.32887, 83.78432), rot=30.6, c=(20, 0), z=-70, small='izba', lm=dict(market=(75, 2), hospital=(-79, 15), rotunda=(112, -5), agau=(-30, -115), pharmacy=(-75, 70))),
    'sovetov': dict(f='sovetov', at=(53.3463, 83.7785), rot=32.5, c=(20, -105), z=-80, small='brick', lm=dict(university=(-83, -265), college=(-85, -205))),
    'oktyabrya': dict(f='oktyabrya', at=(53.35423, 83.77092), rot=32.7, c=(-33, -25), z=-87, small='brick', lm=dict(spire=(8, 10), theatre=(70, -108))),
    'transmash': dict(f='transmash', at=(53.37957, 83.74451), rot=32.7, c=(-112, 0), z=-60, small='brick', lm=dict(culture=(8, -5), plant=(150, 250))),
    'kosmonavtov': dict(f='kosmonavtov', at=(53.3874, 83.7353), rot=90.0, c=(-10, 0), z=-60, small='shed', lm=dict(plant=(180, 100), mall=(180, -180))),
    'vokzal': dict(f='vokzal', at=(53.3499, 83.7603), rot=136.1, turn=19.0, c=(95, 0), z=-70, small='brick', lm=dict(station=(245, -35), oldstation=(216, -126), hotel=(-265, -118), buses=(228, 80))),
    'malakhova': dict(f='malakhova', at=(53.3427, 83.6953), rot=81.2, turn=-90.0, c=(130, 14), z=-70, small='shed', lm=dict()),
    'pavlovsky': dict(f='pavlovsky', at=(53.34197, 83.68236), rot=80.7, c=(158, 0), z=-70, small='shed', lm=dict(europe=(0, 0), summer=(70, -160))),
    'vlasikha': dict(f='vlasikha', at=(53.2952, 83.5798), rot=118.6, turn=9.5, c=(38, 130), z=-70, small='izba', lm=dict(school=(12, 165))),
    'izumrudny': dict(f='izumrudny', at=(53.35897, 83.78165), rot=84.5, turn=-90.0, c=(-170, -200), z=-70, small='shed', lm=dict(church=(-100, 28))),
    'potok': dict(f='potok', at=(53.3798, 83.7253), rot=98.5, turn=-7.3, c=(-47, -50), z=-125, small='shed', lm=dict(yunost=(-70, -120), college=(5, -150))),
    'yubileyny': dict(f='yubileyny', at=(53.36386, 83.72081), rot=64.9, c=(10, -140), z=-80, small='izba', lm=dict(stadium=(-126, -176), school=(55, -165))),
    'pokrovskaya': dict(f='pokrovsky', at=(53.33078, 83.77319), rot=122.9, c=(-129, -10), z=-50, small='izba', lm=dict(cathedral=(-165, -8))),
    'kutuzovskaya': dict(f='kutuzovskaya', at=(53.32288, 83.75257), rot=-57.0, c=(0, 0), z=-60, small='izba', lm=dict()),
}
WIDTH = dict(motorway=16, trunk=16, primary=14, secondary=12, tertiary=9, residential=7, unclassified=7, living_street=6, service=4, pedestrian=4, footway=2.2, path=1.6, steps=2.4, cycleway=2)


# How well a street is cleared in winter, 0..100: avenues are salted, yards are packed snow.
CLEAR = dict(motorway=100, trunk=100, primary=95, secondary=85, tertiary=70, trunk_link=90, primary_link=90, secondary_link=80, tertiary_link=70, residential=40, unclassified=45, living_street=22, service=16)
SHOPS = {'shop', 'amenity', 'tourism', 'leisure', 'office'}
AMENITY = {'cafe', 'restaurant', 'fast_food', 'pharmacy', 'bank', 'post_office', 'cinema', 'theatre', 'library', 'clinic', 'hospital', 'school', 'kindergarten', 'college', 'university', 'police', 'arts_centre', 'fuel', 'ice_cream', 'food_court', 'driving_school', 'dentist', 'marketplace', 'community_centre'}
# Left out: trades that do not belong on a sign in a family game.
SKIP = {'erotic', 'e-cigarette', 'tobacco', 'money_lender', 'alcohol', 'pawnbroker', 'gambling', 'nightclub', 'bar', 'pub', 'wine', 'vacant'}
SHORT = [('проспект', 'пр.'), ('улица', 'ул.'), ('переулок', 'пер.'), ('площадь', 'пл.'), ('проезд', 'пр-д'), ('бульвар', 'б-р'), ('шоссе', 'ш.'), ('набережная', 'наб.')]


def rotate(p, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return p[0] * c - p[1] * s, p[0] * s + p[1] * c


def area(g):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(g, g[1:] + g[:1])) / 2


def inside(p, g):
    r = False
    for (x1, y1), (x2, y2) in zip(g, g[1:] + g[:1]):
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1:
            r = not r
    return r


def simplify(g, eps=0.35):
    """Drop points that add almost nothing to the outline."""
    out = list(g)
    again = True
    while again and len(out) > 4:
        again = False
        for i in range(len(out)):
            a, p, b = out[i - 1], out[i], out[(i + 1) % len(out)]
            L = math.dist(a, b)
            d = abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L if L > 1e-6 else 0
            if d < eps or math.dist(a, p) < 0.5:
                out.pop(i)
                again = True
                break
    return out


def kind(t, a, lv, small):
    b = t.get('building')
    if t.get('amenity') == 'place_of_worship' or b in ('church', 'chapel', 'cathedral'):
        return 'church', 2
    if a < 45 or b in ('garage', 'garages', 'shed', 'roof', 'service', 'kiosk'):
        return 'shed', 1
    if b in ('industrial', 'warehouse', 'hangar', 'manufacture'):
        return 'plant', lv or 3
    if b in ('retail', 'commercial', 'supermarket', 'mall') or t.get('shop') in ('mall', 'supermarket'):
        return ('mall' if a > 900 and (lv or 2) < 5 else 'office'), lv or (2 if a > 500 else 1)
    if b in ('office', 'hotel', 'public', 'government', 'civic', 'university', 'hospital', 'college'):
        return ('stalin' if (lv or 4) <= 4 else 'office'), lv or 4
    if b in ('school', 'kindergarten') or t.get('amenity') in ('school', 'kindergarten'):
        return 'brick', lv or (2 if b == 'kindergarten' else 3)
    if lv:
        if lv >= 12:
            return 'tower', lv
        if lv >= 8:
            return 'panel', lv
        if lv == 5:
            return 'block', lv
        if lv >= 3:
            return 'stalin', lv
        return (small if a < 320 else 'brick'), lv
    if b in ('house', 'detached') or a < 330:
        return small, 1 if a < 170 else 2
    if a > 2500:
        return 'mall', 2
    return ('block', 5) if b == 'apartments' or 500 < a < 1600 else ('brick', 2 if a < 500 else 3)


def convert(name, src):
    o = S[name]
    la, lo = o['at']
    k = math.cos(math.radians(la))
    turn = o.get('turn', 0)
    c = rotate(o['c'], turn)

    def W(p):
        x, y = rotate(((p['lon'] - lo) * 111320 * k, -(p['lat'] - la) * 111320), o['rot'] + turn)
        return x - c[0], y - c[1] + o['z']

    def plan(p):
        x, y = rotate(p, turn)
        return x - c[0], y - c[1] + o['z']

    E = json.load(open(f"{src}/{o['f']}.json"))['elements']
    blocks, roads, rails, trees, parks, water, fences, lots, sport, pois, stops, doors = ([] for _ in range(12))

    def ring(e):
        """Outline of a way or of the longest outer part of a relation."""
        if e['type'] == 'relation':
            outer = [m for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]
            return [W(p) for p in max(outer, key=lambda m: len(m['geometry']))['geometry'] if p] if outer else []
        return [W(p) for p in e.get('geometry', []) if p]

    def shop(t):
        """Name and kind of a place that would hang out a sign."""
        n, k = t.get('name', '').strip(), next((q for q in ('shop', 'amenity', 'tourism', 'leisure') if q in t), None)
        if not n or not k or len(n) > 30 or t.get(k) == 'yes' and k != 'shop' or t[k] in SKIP or '_' in n or '@' in n:
            return None
        if k == 'amenity' and t[k] not in AMENITY or k == 'tourism' and t[k] not in ('hotel', 'museum', 'gallery', 'hostel') or k == 'leisure' and t[k] not in ('sports_centre', 'fitness_centre', 'dance', 'bowling_alley'):
            return None
        return n, t[k]

    for e in E:
        t = e.get('tags', {})
        if e['type'] == 'node':
            p = W(e)
            if t.get('natural') == 'tree':
                trees.append(p)
            if 'entrance' in t and t['entrance'] in ('staircase', 'main', 'yes', 'home', 'shop'):
                doors.append((p, 's' if t['entrance'] in ('staircase', 'home') else 'm'))
            if t.get('name') and (t.get('highway') == 'bus_stop' or t.get('railway') == 'tram_stop'):
                stops.append((p, 't' if t.get('railway') else 'b', t['name']))
            if (q := shop(t)):
                pois.append((p, *q))
            continue
        g = ring(e)
        if len(g) < 2:
            continue
        shut = math.dist(g[0], g[-1]) < 0.5 and len(g) > 3
        if 'building' in t and t['building'] != 'no':
            g = simplify(g[:-1] if g[0] == g[-1] else g)
            if len(g) < 3:
                continue
            if area(g) > 0:
                g.reverse()
            try:
                lv = int(float(t.get('building:levels', '')))
            except ValueError:
                lv = 0
            kd, lv = kind(t, abs(area(g)), lv, o['small'])
            street = t.get('addr:street', '')
            for a, b in SHORT:
                street = street.replace(a, b)
            blocks.append(dict(g=g, k=kd, h=lv, c=t.get('building:colour', ''), id=e['id'], a=f"{street}|{t['addr:housenumber']}" if street and t.get('addr:housenumber') else '', q=shop(t), e=[], i=[]))
        elif 'highway' in t:
            h = t['highway']
            # A one-way half of a divided avenue is as wide as its lanes.
            w = WIDTH.get(h, 5)
            if t.get('oneway') == 'yes' and h in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary'):
                w = min(w, max(6, 3.4 * int(t['lanes']) if t.get('lanes', '').isdigit() else 7))
            roads.append((w, h in ('footway', 'path', 'steps', 'pedestrian', 'cycleway'), g, CLEAR.get(h, 0), t.get('name', '') if h not in ('service', 'footway') else ''))
        elif t.get('railway') == 'tram':
            rails.append(('t', g))
        elif t.get('railway') == 'rail':
            rails.append(('r', g))
        elif t.get('natural') == 'tree_row':
            for a, b in zip(g, g[1:]):
                n = max(1, round(math.dist(a, b) / 6.5))
                trees += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
        elif t.get('barrier') in ('fence', 'wall', 'hedge', 'guard_rail', 'retaining_wall'):
            fences.append(({'hedge': 'h', 'wall': 'w', 'retaining_wall': 'w', 'guard_rail': 'g'}.get(t['barrier'], {'concrete': 'w', 'brick': 'w', 'wood': 'd', 'metal_bars': 'b', 'metal': 'b', 'chain_link': 'c', 'wire': 'c', 'railing': 'b'}.get(t.get('fence_type', t.get('material', '')), 'b')), g))
        elif t.get('amenity') == 'parking' and shut and t.get('parking') not in ('underground', 'multi-storey'):
            lots.append(g)
        elif t.get('leisure') in ('playground', 'pitch', 'track', 'ice_rink') and shut:
            sport.append(({'playground': 'p', 'track': 't'}.get(t['leisure'], 's'), g))
        elif t.get('natural') == 'water' or t.get('waterway') == 'riverbank':
            water.append(g)
        elif t.get('leisure') in ('park', 'garden', 'stadium') or t.get('landuse') in ('forest', 'grass', 'flowerbed') or t.get('natural') in ('wood', 'scrub', 'grassland'):
            parks.append(('w' if t.get('natural') == 'wood' or t.get('landuse') == 'forest' else 'p', g))
        if shut and 'building' not in t and (q := shop(t)):
            pois.append(((sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)), *q))

    # Landmarks are found by a point on the plan.
    for key, p in o['lm'].items():
        q = plan(p)
        hit = [b for b in blocks if inside(q, b['g'])] or sorted(blocks, key=lambda b: math.dist(q, (sum(v[0] for v in b['g']) / len(b['g']), sum(v[1] for v in b['g']) / len(b['g']))))[:1]
        hit[0]['n'] = key

    def edge(p, g):
        """Nearest wall of an outline: distance, wall number and place along it, 0..1."""
        best = (1e9, 0, 0)
        for i, (a, b) in enumerate(zip(g, g[1:] + g[:1])):
            l = math.dist(a, b) or 1e-6
            u = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l)))
            best = min(best, (math.dist(p, (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)), i, u))
        return best

    # Doors and shops belong to the wall they are closest to, so they survive when the house is moved.
    box = [(min(p[0] for p in b['g']) - 3, min(p[1] for p in b['g']) - 3, max(p[0] for p in b['g']) + 3, max(p[1] for p in b['g']) + 3) for b in blocks]
    near = lambda p: [b for b, (x0, z0, x1, z1) in zip(blocks, box) if x0 < p[0] < x1 and z0 < p[1] < z1]
    for p, kd in doors:
        for b in near(p):
            d, i, u = edge(p, b['g'])
            if d < 1.2:
                b['e'].append((i, round(u, 3), kd))
                break
    for b in blocks:
        if b['q'] and 'n' not in b:
            b['i'].append((-1, 0, *b['q']))
    for p, n, kd in pois:
        for b in near(p):
            d, i, u = edge(p, b['g'])
            if inside(p, b['g']) or d < 2:
                if all(q[2] != n for q in b['i']):
                    b['i'].append((i, round(u, 3), n, kd))
                break

    # Clear the avenue: a push that depends on the side and on the place along the street.
    need = {}
    for b in blocks:
        cx = sum(p[0] for p in b['g']) / len(b['g'])
        b['s'] = 1 if cx > 0 else -1
        zs = [p[1] for p in b['g']]
        b['z'] = (min(zs), max(zs))
        if b['z'][1] < -330 or b['z'][0] > 150:
            continue
        m = WALL - min(p[0] * b['s'] for p in b['g'])
        if m > 0:
            for i in range(int(b['z'][0] // 5) - 1, int(b['z'][1] // 5) + 2):
                need[b['s'], i] = max(need.get((b['s'], i), 0), min(m, 45))

    def push(s, z0, z1):
        return max([need.get((s, i), 0) for i in range(int(z0 // 5), int(z1 // 5) + 1)] or [0])

    def moved(g):
        """The same shift for things that stand among the houses."""
        cx = sum(p[0] for p in g) / len(g)
        s = 1 if cx > 0 else -1
        k0 = push(s, min(p[1] for p in g), max(p[1] for p in g)) * max(0, 1 - max(0, min(abs(p[0]) for p in g) - WALL) / 110)
        return [(p[0] + s * k0, p[1]) for p in g]

    d = lambda g: [round(v * 10) for p in g for v in p]
    out = dict(a=round((o['rot'] + turn) % 360, 1), b=[], r=[], t=[], w=[], p=[], f=[], q=[], s=[], o=[], trees=[])
    solid = []
    for b in blocks:
        k0 = push(b['s'], *b['z'])
        # The push fades with distance, so big squares keep their size.
        k0 *= max(0, 1 - max(0, min(abs(p[0]) for p in b['g']) - WALL) / 110)
        g = [(p[0] + b['s'] * k0, p[1]) for p in b['g']]
        xs = [abs(p[0]) for p in g]
        if min(xs) > FAR or b['z'][1] < Z_FROM or b['z'][0] > Z_TO:
            continue
        solid.append((min(p[0] for p in g), min(p[1] for p in g), max(p[0] for p in g), max(p[1] for p in g), g))
        row = dict(k=b['k'], h=b['h'], g=d(g))
        for key, v in (('c', b['c']), ('n', b.get('n')), ('a', b['a'])):
            if v:
                row[key] = v
        if min(xs) < 150 and -260 < b['z'][1] and b['z'][0] < 110:
            if b['e']:
                row['e'] = [v for i, u, kd in b['e'] for v in (i, round(u * 1000), int(kd == 'm'))]
            if b['i']:
                row['i'] = [[i, round(u * 1000), n, kd] for i, u, n, kd in b['i'][:8]]
        elif 'a' in row:
            del row['a']
        out['b'].append(row)
    built = lambda p: any(x0 < p[0] < x1 and z0 < p[1] < z1 and inside(p, g) for x0, z0, x1, z1, g in solid)

    def pieces(g, keep, step=6):
        """Split a line into the runs whose segments satisfy keep; long segments are cut first."""
        fine = [g[0]]
        for a, b in zip(g, g[1:]):
            n = max(1, int(math.dist(a, b) // step))
            fine += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
        run, res = [], []
        for a, b in zip(fine, fine[1:]):
            if keep(a, b):
                run = run or [a]
                run.append(b)
            elif run:
                res.append(run)
                run = []
        if run:
            res.append(run)
        return res

    def road_ok(a, b, foot):
        x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if abs(x) > FAR or not Z_FROM < z < Z_TO:
            return False
        along = abs(b[1] - a[1]) > 1.2 * abs(b[0] - a[0])
        if abs(x) < 12.5 or abs(x) < 33 and (along or foot):
            return False
        return not (18 < abs(x) < 30 and -101 < z < -80)

    def line(g, eps=0.6):
        keep, stack = {0, len(g) - 1}, [(0, len(g) - 1)]
        while stack:
            i, j = stack.pop()
            L = math.dist(g[i], g[j]) or 1e-9
            far = max(((abs((g[j][0] - g[i][0]) * (g[m][1] - g[i][1]) - (g[j][1] - g[i][1]) * (g[m][0] - g[i][0])) / L, m) for m in range(i + 1, j)), default=(0, 0))
            if far[0] > eps:
                keep.add(far[1])
                stack += [(i, far[1]), (far[1], j)]
        return [g[i] for i in sorted(keep)]

    laid = []
    for w, foot, g, cl, name in roads:
        for q in pieces(g, lambda a, b, foot=foot: road_ok(a, b, foot)):
            if sum(math.dist(a, b) for a, b in zip(q, q[1:])) > 7:
                row = dict(w=round(w, 1), f=int(foot), g=d(line(q)))
                if cl:
                    row['c'] = cl
                if name and not foot:
                    row['n'] = name
                out['r'].append(row)
                laid += [(a, b, w / 2) for a, b in zip(q, q[1:])]
    for kd, g in rails:
        for q in pieces(g, lambda a, b: abs(a[0]) < FAR and Z_FROM < a[1] < Z_TO):
            out['t'].append(dict(k=kd, g=d(line(q))))
    for g in water:
        out['w'].append(d(simplify(g[:-1], 1.5)))
    for kd, g in parks:
        if len(g) > 3:
            out['p'].append(dict(k=kd, g=d(simplify(g[:-1], 2))))

    # What a walker can reach: off the avenue, not through houses, with gaps where a road passes.
    close = lambda p: 33.5 < abs(p[0]) < 150 and -230 < p[1] < 70
    cell = {}
    for a, b, w in laid:
        for i in range(int(min(a[0], b[0]) // 10) - 1, int(max(a[0], b[0]) // 10) + 2):
            for j in range(int(min(a[1], b[1]) // 10) - 1, int(max(a[1], b[1]) // 10) + 2):
                cell.setdefault((i, j), []).append((a, b, w))
    on_road = lambda p, m=0.6: any(edge(p, [a, b])[0] < w + m for a, b, w in cell.get((int(p[0] // 10), int(p[1] // 10)), []))
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    for kd, g in fences:
        for q in pieces(moved(g), lambda a, b: close(mid(a, b)) and not built(mid(a, b)) and not on_road(mid(a, b)), 1.5):
            if sum(math.dist(a, b) for a, b in zip(q, q[1:])) > 3:
                out['f'].append(dict(k=kd, g=d(line(q, 0.25))))
    for g in lots:
        g = simplify(moved(g[:-1] if math.dist(g[0], g[-1]) < 0.5 else g), 0.8)
        if len(g) > 2 and close((sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g))) and min(abs(p[0]) for p in g) > 31 and abs(area(g)) > 60:
            out['q'].append(d(g))
    for kd, g in sport:
        g = simplify(moved(g[:-1]), 0.8)
        if len(g) > 2 and close((sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g))) and min(abs(p[0]) for p in g) > 33:
            out['s'].append(dict(k=kd, g=d(g)))
    for p, kd, n in stops:
        if abs(p[0]) < 150 and -260 < p[1] < 110:
            out['o'].append([round(p[0]), round(p[1]), kd, n])
    kept = [q for p in trees for q in moved([p]) if 14 < abs(q[0]) < 150 and -260 < q[1] < 110 and not built(q) and not on_road(q, 0.2)]
    out['trees'] = d(kept)
    return out


if __name__ == '__main__':
    src, dst, *only = sys.argv[1:]
    res = json.load(open(dst)) if only else {}
    for name in only or S:
        res[name] = convert(name, src)
        q = res[name]
        lm = [(b['n'], min(b['g'][::2]) // 10, max(b['g'][::2]) // 10, min(b['g'][1::2]) // 10, max(b['g'][1::2]) // 10, b['h']) for b in q['b'] if 'n' in b]
        print(name, 'blocks', len(q['b']), 'roads', len(q['r']), 'rails', len(q['t']), 'trees', len(q['trees']) // 2, 'fences', len(q['f']), 'lots', len(q['q']), 'sport', len(q['s']), 'doors', sum(len(b.get('e', [])) // 3 for b in q['b']), 'signs', sum(len(b.get('i', [])) for b in q['b']), lm)
    json.dump(res, open(dst, 'w'), ensure_ascii=False, separators=(',', ':'))
