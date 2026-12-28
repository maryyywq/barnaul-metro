"""Bake the passengers into src/data/people: bodies, faces and hair from MakeHuman (CC0), clothes made here.

Usage:
    python3 -m venv venv && venv/bin/pip install numpy scipy pillow
    venv/bin/python tools/people/build_people.py <makehuman checkout> <unpacked system assets> src/data/people

The checkout is github.com/makehumancommunity/makehuman, the assets are the official
makehuman_system_assets_cc0.zip from files.makehumancommunity.org. Both sets of assets are CC0.

Afterwards run `node tools/people/tuck_scalp.mjs` once: it pulls the scalp under the hair.
"""
import hashlib
import json
import multiprocessing
import os
import pickle
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor

os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np  # noqa: E402
from PIL import Image
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import garments as G  # noqa: E402
from body import B, BONES, JOINT, Base, normals, reduce_mesh, to_game_bone, triangles, weld  # noqa: E402

SKINS = ['young_caucasian_male', 'young_caucasian_male2', 'middleage_caucasian_male', 'old_caucasian_male', 'young_caucasian_female', 'young_caucasian_female2', 'middleage_caucasian_female', 'old_caucasian_female']
BROWS = ['eyebrow001', 'eyebrow006', 'eyebrow008', 'eyebrow009', 'eyebrow002', 'eyebrow010', 'eyebrow012', 'eyebrow003']
HAIRS = ['short02', 'short04', 'short03', 'short01', 'long01', 'bob01', 'bob02', 'ponytail01']

PUFF = dict(ease=0.034, sleeve=0.026, hang=0.12, belly=0.012, cinch=0.018, fold=0.003)
PARKA = dict(ease=0.03, sleeve=0.024, hang=0.06, belly=0.01, fold=0.005)
WOOL = dict(ease=0.02, sleeve=0.016, hang=0.1, flare=0.02, fold=0.004)
LONG = dict(ease=0.03, sleeve=0.024, hang=0.1, flare=0.01, fold=0.003)
SUIT = dict(ease=0.012, sleeve=0.011, hang=0.25, fold=0.0025)

# male, age, muscle, weight, height; skin and hair by index; what they wear. Options may be left out per person in the game.
CHARS = [
    dict(name='m-student', b=(1, .5, .45, .42, 0.53), skin=0, hair='short02', coat=(PUFF, .02, G.PUFFER), collar=(.062, .012), hood=0, hats=['pompom'], scarf=0, pack=1, boot=.3, face={'nose/nose-scale-vert-incr': .3, 'chin/chin-width-decr': .4, 'head/head-oval': .5}),
    dict(name='m-parka', b=(1, .54, .55, .5, 0.52), skin=1, hair='short04', coat=(PARKA, .32, G.NYLON), collar=(.055, .012), hood=1, hats=['beanie'], scarf=0, pack=1, boot=.4, face={'nose/nose-hump-incr': .4, 'chin/chin-prominent-incr': .4, 'head/head-square': .4}),
    dict(name='m-worker', b=(1, .66, .62, .62, 0.49), skin=2, hair='short01', coat=(PUFF, .06, G.NYLON), collar=(.06, .012), hood=0, hats=['ushanka'], scarf=0, bag=0, boot=.45, face={'nose/nose-scale-horiz-incr': .5, 'head/head-fat-incr': .4, 'cheek/cheek-volume-incr': .3}),
    dict(name='m-office', b=(1, .62, .45, .52, 0.52), skin=2, hair='short02', coat=(WOOL, .55, G.WOOL), collar=(.05, .012), hood=0, hats=['cap'], scarf=1, bag=1, boot=.2, face={'nose/nose-hump-incr': .6, 'head/head-rectangular': .5, 'chin/chin-height-incr': .3}),
    dict(name='m-stout', b=(1, .7, .5, .82, 0.48), skin=2, hair='short04', coat=(PUFF, .05, G.PUFFER), collar=(.055, .014), hood=0, hats=['beanie'], scarf=1, boot=.3, face={'neck/neck-double-incr': .5, 'head/head-round': .7, 'nose/nose-point-width-incr': .4}),
    dict(name='m-old', b=(1, .86, .35, .5, 0.45), skin=3, hair='short04', coat=(WOOL, .5, G.WOOL), collar=(.05, .012), hood=0, hats=['ushanka'], scarf=1, bag=1, boot=.4, stoop=.16, face={'nose/nose-scale-vert-incr': .5, 'ears/ear-scale-incr': .4, 'head/head-oval': .3}),
    dict(name='m-oldcap', b=(1, .93, .35, .62, 0.44), skin=3, hair='short04', coat=(PARKA, .3, G.NYLON), collar=(.05, .012), hood=0, hats=['cap'], scarf=1, bag=1, boot=.4, stoop=.22, face={'nose/nose-hump-incr': .5, 'head/head-square': .4, 'cheek/cheek-volume-decr': .4}),
    dict(name='m-teen', b=(1, .4, .42, .4, 0.52), skin=0, hair='short01', coat=(PUFF, .0, G.PUFFER), collar=(.05, .01), hood=1, hats=['beanie'], scarf=0, pack=1, boot=.25, face={'head/head-round': .3, 'nose/nose-scale-vert-decr': .3}),
    dict(name='w-student', b=(0, .5, .45, .42, 0.52), skin=4, hair='long01', coat=(PUFF, .03, G.PUFFER), collar=(.058, .012), hood=0, hats=['pompom'], scarf=1, pack=1, boot=.45, face={'head/head-oval': .6, 'nose/nose-scale-horiz-decr': .4, 'eyes/eye-scale-incr': .3}),
    dict(name='w-long', b=(0, .53, .45, .46, 0.55), skin=5, hair='bob01', coat=(LONG, .85, G.PUFFER), collar=(.06, .014), hood=1, hats=['beanie'], scarf=0, bag=1, boot=.5, face={'head/head-invertedtriangular': .5, 'chin/chin-triangle': .3, 'nose/nose-point-up': .4}),
    dict(name='w-wool', b=(0, .6, .45, .48, 0.54), skin=5, hair='bob02', coat=(WOOL, .8, G.WOOL), collar=(.05, .012), hood=0, hats=['beret'], scarf=1, bag=1, boot=.6, face={'head/head-diamond': .4, 'nose/nose-hump-incr': .2, 'cheek/cheek-bones-incr': .5}),
    dict(name='w-parka', b=(0, .52, .5, .5, 0.51), skin=4, hair='ponytail01', coat=(PARKA, .4, G.NYLON), collar=(.055, .012), hood=1, hats=['beanie'], scarf=0, pack=1, boot=.4, face={'head/head-round': .5, 'nose/nose-scale-vert-decr': .3, 'mouth/mouth-scale-horiz-incr': .3}),
    dict(name='w-mother', b=(0, .68, .45, .68, 0.51), skin=6, hair='bob02', coat=(LONG, .75, G.PUFFER), collar=(.055, .012), hood=0, hats=['mink'], scarf=1, bag=1, boot=.45, face={'head/head-round': .5, 'cheek/cheek-volume-incr': .4}),
    dict(name='w-stout', b=(0, .76, .45, .82, 0.48), skin=6, hair='short01', coat=(LONG, .7, G.NYLON), collar=(.05, .012), hood=0, hats=['beanie'], scarf=1, bag=1, boot=.4, face={'head/head-fat-incr': .4, 'nose/nose-point-width-incr': .4, 'neck/neck-double-incr': .4}),
    dict(name='w-old', b=(0, .92, .4, .66, 0.46), skin=7, hair='bob02', coat=(WOOL, .75, G.WOOL), collar=(.045, .012), hood=0, hats=['mink'], scarf=1, bag=1, boot=.45, stoop=.24, face={'nose/nose-scale-horiz-incr': .3, 'head/head-round': .3}),
    dict(name='w-shawl', b=(0, .97, .35, .55, 0.44), skin=7, hair=None, coat=(LONG, .7, G.WOOL), collar=(.045, .012), hood=0, hats=[], shawl=1, scarf=0, bag=1, boot=.4, stoop=.32, face={'nose/nose-hump-incr': .4, 'cheek/cheek-volume-decr': .5}),
    dict(name='s-cashier', b=(0, .64, .45, .56, 0.52), skin=6, hair='bob02', coat=(SUIT, .1, G.CLOTH), collar=(.028, .008), hood=0, hats=[], scarf=0, boot=.1, staff=1, face={'head/head-oval': .5, 'mouth/mouth-angles-up': .4}),
    dict(name='s-guard', b=(1, .64, .6, .55, 0.53), skin=2, hair='short04', coat=(PARKA, .12, G.CLOTH), collar=(.05, .012), hood=0, hats=['uniform'], scarf=0, boot=.3, staff=1, face={'head/head-square': .6, 'chin/chin-width-incr': .4, 'nose/nose-hump-incr': .3}),
]

# Head part of the skin texture: a separable warp keeps the face at full density. Breaks are (texture, tile) pairs, 0..1 from the top left.
WARP_U = np.array([[.655, 0], [.80, .23], [.945, .93], [1.0, 1]])
WARP_V = np.array([[.18, 0], [.39, .16], [.63, .84], [.86, 1]])
TILE = (384, 640)


def head_uv(uv, tile):
    x, y = np.interp(uv[:, 0], WARP_U[:, 0], WARP_U[:, 1]), np.interp(1 - uv[:, 1], WARP_V[:, 0], WARP_V[:, 1])
    m = 0.012
    return np.stack([(tile % 4 + m + x * (1 - 2 * m)) / 4, (tile // 4 + m + y * (1 - 2 * m)) / 2], 1)


def read_obj(path):
    v, vt, f = [], [], []
    for l in open(path):
        t = l.split()
        if not t:
            continue
        if t[0] == 'v':
            v.append([float(q) for q in t[1:4]])
        elif t[0] == 'vt':
            vt.append([float(q) for q in t[1:3]])
        elif t[0] == 'f':
            f.append([[int(q) - 1 for q in p.split('/')[:2]] for p in t[1:]])
    return np.array(v), np.array(vt), f


class Proxy:
    """MakeHuman clothes format: every vertex hangs on three vertices of the base mesh."""

    def __init__(self, folder, name):
        self.obj = read_obj(os.path.join(folder, name, name + '.obj'))
        i, w, o, on, self.scale = [], [], [], False, [None] * 3
        for l in open(os.path.join(folder, name, name + '.mhclo')):
            t = l.split()
            if not t:
                continue
            if t[0] in ('x_scale', 'y_scale', 'z_scale'):
                self.scale['xyz'.index(t[0][0])] = (int(t[1]), int(t[2]), float(t[3]))
            elif t[0] == 'verts':
                on = True
            elif on and t[0].lstrip('-').isdigit():
                q = [float(k) for k in t]
                if len(q) >= 9:
                    i.append([int(k) for k in t[:3]]), w.append(q[3:6]), o.append(q[6:9])
                else:
                    i.append([int(t[0])] * 3), w.append([1, 0, 0]), o.append([0, 0, 0])
            elif on and i:
                break
        self.i, self.w, self.o = np.array(i), np.array(w), np.array(o)

    def fit(self, v):
        s = np.array([abs(v[a][k] - v[b][k]) / d if d else 1 for k, (a, b, d) in enumerate(self.scale)])
        return (v[self.i] * self.w[..., None]).sum(1) + self.o * s


def compact(idx, *more):
    u, inv = np.unique(idx, return_inverse=True)
    look = {int(a): k for k, a in enumerate(u)}
    return u, inv.reshape(-1, 3), [np.array([[look[int(c)] for c in t] for t in m]) for m in more]


class Shared:
    """Reduced layouts used by everybody: head, hands, eyes, hair."""

    def __init__(self, base, assets):
        self.base = base
        tri = triangles(base.group['body'])
        idx, src, uv = weld(tri, base.v, base.vt)
        self.tri = tri[:, :, 0]
        gw = base.w @ base.game
        mean = (base.shape(1, .6) + base.shape(0, .6)) / 20
        # Head and neck without the inside of the mouth and other small islands.
        hw = gw[:, B['head']] + gw[:, B['neck']]
        inside = (uv[:, 0] > .64) & (uv[:, 1] > .13) & (uv[:, 1] < .83)
        f = idx[((hw[src] > .35) & inside)[idx].all(1)]
        ring = base.w[:, [base.fine.index(n) for n in base.fine if n.startswith(('orbicularis', 'oris', 'levator', 'oculi'))]].sum(1)
        y = mean[:, 1]
        eye = mean[base.joints['eye.L____head']].mean(0)
        imp = 0.35 + 30 * np.exp(-((mean[:, 0].__abs__() - eye[0]) ** 2 + (y - eye[1]) ** 2) / .022 ** 2) + 14 * np.exp(-(mean[:, 0] ** 2 + (y - eye[1] + .055) ** 2) / .035 ** 2) + 2 * ring
        imp *= np.where(mean[:, 2] > eye[2] - .06, 1, .3)
        u, fi, _ = compact(f)
        a = reduce_mesh(mean[src[u]], fi, src[u], 2300, imp[src[u]])
        b = reduce_mesh(mean[src[u]], a, src[u], 240, (imp[src[u]]) ** .5, None)
        k, self.head_idx, (self.head_lo,) = compact(a, b)
        self.head_src, self.head_uv = src[u][k], uv[u][k]
        # Hands take their colour from the cheek.
        near = np.linalg.norm(mean[self.head_src] - (eye + [.012, -.04, .02]), axis=1)
        self.cheek = self.head_uv[near.argmin()]
        self.hand = {}
        for s in 'LR':
            hw = gw[:, B['hand' + s]]
            f = idx[(hw[src] > .25)[idx].all(1)]
            u, fi, _ = compact(f)
            a = reduce_mesh(mean[src[u]], fi, src[u], 420)
            b = reduce_mesh(mean[src[u]], a, src[u], 70)
            k, i, (lo,) = compact(a, b)
            self.hand[s] = (src[u][k], i, lo)
        self.hair = {n: Proxy(os.path.join(assets, 'hair'), n) for n in HAIRS}
        self.hair_mesh = {}
        for n, p in self.hair.items():
            v = p.fit(base.shape(0.5, .55)) / 10
            hi, hs, huv = weld(triangles(p.obj[2]), v, p.obj[1])
            keep = islands(v[hs], hi, hs, 26 if n != 'short01' else 40)
            u, fi, _ = compact(hi[keep])
            a = reduce_mesh(v[hs[u]], fi, hs[u], min(len(fi), 1050))
            b = reduce_mesh(v[hs[u]], a, hs[u], 150)
            k, i, (lo,) = compact(a, b)
            self.hair_mesh[n] = (hs[u][k], i, lo, huv[u][k])
        self.blink = base.v * 0
        for q in ('eye-left-closure', 'eye-right-closure'):
            base.add(self.blink, 'expression/units/caucasian/' + q, .1)
        self.talk = base.v * 0
        base.add(self.talk, 'expression/units/caucasian/mouth-open', .1)


def islands(v, idx, src, smallest):
    """Drop loose strands with only a few faces."""
    par = np.arange(src.max() + 1)

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    for t in src[idx]:
        a, b, c = find(t[0]), find(t[1]), find(t[2])
        par[b] = a
        par[find(c)] = a
    root = np.array([find(a) for a in src[idx[:, 0]]])
    n = np.bincount(root, minlength=len(par))
    return n[root] >= smallest


SHARED = None  # set before the workers start, so that they inherit it instead of receiving a copy


def build(c):
    sh = SHARED
    base = sh.base
    v0 = base.shape(*c['b'], face={'mouth/mouth-angles-up': .25, **c.get('face', {})})
    o, hem, mat = c['coat']
    # Relaxed pose: arms down, fingers bent, feet together. Clothes are cut on it.
    bulk = {G.PUFFER: .2, G.NYLON: .18, G.WOOL: .15, G.CLOTH: .13}[mat] + .05 * max(0, c['b'][3] - .5) * 2
    mats = base.relax(v0, arm=bulk)
    v = Base.skin(v0, base.w, mats) / 10
    tri = sh.tri
    A = b = G.Body(base, v, tri)
    o = dict(o, hem=hem)
    tuck = c['boot'] >= .4
    parts, P, R, d = G.coat(A, o, mat)
    parts += G.pants(A, 0.012 if c['b'][0] else 0.008, tuck)
    parts += G.boots(A, c['boot'], tuck)
    hh, lean = c['collar']
    parts.append(G.collar(A, d, R, hh, lean, mat, G.C_COAT))
    if c.get('scarf'):
        parts += G.scarf(A, d, R, hh)
    fur = mat in (G.NYLON,) and c['hood']
    if c['hood']:
        parts += G.hood_down(A, d, R, mat, G.C_COAT, fur)
    hair = None
    if c['hair']:
        src, hi, hl, huv = sh.hair_mesh[c['hair']]
        # The relaxed pose leaves the head alone, so the hair is fitted to the posed body as is.
        full = sh.hair[c['hair']].fit(v * 10) / 10
        ft = triangles(sh.hair[c['hair']].obj[2])[:, :, 0]
        eye = A.J('eye.L')
        # A fringe ends above the eyebrows instead of covering the eyes.
        front = full[:, 2] > eye[2] - .03
        edge = eye[1] + .036 - .13 * G.smooth(.054, .084, np.abs(full[:, 0]))
        full[:, 1] = np.where(front & (full[:, 1] < edge), edge + (full[:, 1] - edge) * .08, full[:, 1])
        hair = full[src]
        if c['hair'] == 'long01':
            # Long hair lies on the coat, not in it.
            for p in hair:
                if p[1] < d['top'] + hh:
                    q = G.on_coat(d, R, np.arctan2(p[0] - d['c'][0], p[2] - d['c'][1]), min(p[1], d['top']), 0.014 + 0.02 * G.smooth(d['top'] - .08, d['top'], p[1]))
                    if np.hypot(*(p[[0, 2]] - d['c'])) < np.hypot(*(q[[0, 2]] - d['c'])):
                        p[[0, 2]] = q[[0, 2]]
        t = HAIRS.index(c['hair'])
        huv = np.stack([(t % 4 + .004 + np.clip(huv[:, 0], 0, 1) * .992) / 4, (t // 4 + .004 + (1 - np.clip(huv[:, 1], 0, 1)) * .992) / 2], 1)
        w = np.zeros((len(src), len(base.fine)))
        low = G.smooth(d['top'] + hh + .02, d['top'] - .02, hair[:, 1])
        w[:, base.fine.index('head')] = 1 - low
        w[:, base.fine.index('spine01')] = low
        hn = normals(full, ft)[src]
        # Split the hair in two: what a hat hides and what shows below it.
        covered = np.zeros(len(src), bool)
        if c['hats']:
            q = hair - G.Head(A).c
            covered = np.arctan2(q[:, 1], np.hypot(q[:, 0], q[:, 2])) > G.HAT_EDGE[c['hats'][0]](np.arctan2(q[:, 0], q[:, 2])) + np.radians(3)
        for name, opt, keep in (('hair', G.ALWAYS, lambda t: ~covered[t].all(1)), ('hairtop', G.O_BARE, lambda t: covered[t].all(1))):
            if keep(hi).any():
                u, i, _ = compact(hi[keep(hi)])
                back = np.full(len(src), -1)
                back[u] = np.arange(len(u))
                lo = back[hl[keep(hl)]]
                parts.append(G.Part(name, hair[u], i, lo[(lo >= 0).all(1)], huv[u], w[u], G.C_HAIR, 12, opt, hn[u]))
    H = G.Head(A, None if hair is None else hair[hair[:, 1] > A.J('eye.L')[1] - 0.09])
    for h in c['hats']:
        parts += G.hat(A, H, h)
    if c.get('shawl'):
        H2 = G.Head(A)
        parts += G.hood_up(A, H2, d, R, 'shawl', G.C_HAT, G.WOOL, G.ALWAYS, ease=0.014, open_=52)
        parts += G.scarf(A, d, R, hh, G.WOOL, G.C_HAT, G.ALWAYS)
    elif c['hood']:
        parts += G.hood_up(A, G.Head(A), d, R, 'hood1', G.C_COAT, mat, G.O_HOOD, ease=0.03, open_=70, fur=fur)
    if c.get('pack'):
        parts += G.backpack(A, d, R)
    if c.get('bag'):
        parts += G.tote(b)
    parts += G.phone(b) if not c.get('staff') else []
    # Skin.
    full_n = normals(v[:13380], tri)
    s = sh.head_src
    head = G.Part('head', v[s], sh.head_idx, sh.head_lo, head_uv(sh.head_uv, c['skin']), base.w[s], G.C_SKIN, G.SKIN, G.ALWAYS, full_n[s])
    head.blink, head.talk = sh.blink[s], sh.talk[s]
    parts.append(head)
    for q in 'LR':
        s, i, lo = sh.hand[q]
        parts.append(G.Part('hand' + q, v[s], i, lo, np.repeat(head_uv(sh.cheek[None], c['skin']), len(s), 0), base.w[s], G.C_HAND, G.SKIN, G.ALWAYS, full_n[s]))
        # Eyeball: the front of a sphere fitted to the helper eye.
        e = v[np.unique([k[0] for f in base.group[f"helper-{q.lower()}-eye"] for k in f])]
        ctr = (e.min(0) + e.max(0)) / 2
        r = np.linalg.norm(e - ctr, axis=1).max()
        a, z = np.arange(12) / 12 * 2 * np.pi, np.radians([0, 14, 30, 48, 66, 84])
        D = np.array([[[np.sin(t) * np.sin(k), np.sin(t) * np.cos(k), np.cos(t)] for k in a] for t in z])
        E = G.finish(b, 'eye' + q, ctr + D * r, G.one(b, 72, 'head'), G.C_IRIS, G.EYE, lo=(5, 3), centre=ctr, uv=D.reshape(-1, 3)[:, :2])
        parts.append(E)
    # Something dark behind the lips.
    lip = v[base.joints['oris01____head']].mean(0) if 'oris01____head' in base.joints else b.J('jaw')
    parts.append(G.ball(b, 'mouth', b.J('special04') * [0, 1, 1] + [0, 0.0, -0.012], (0.021, 0.014, 0.012), 'head', G.C_DARK, G.MOUTH, G.ALWAYS, seg=(5, 8)))
    # Ground at zero under the soles.
    y0 = min(p.v[:, 1].min() for p in parts if p.name.startswith('foot'))
    joints = np.array([v[base.joints[JOINT[n]]].mean(0) for n in BONES])
    out = []
    for p in parts:
        gw = p.w @ base.game
        o4 = np.argsort(-gw, 1)[:, :4]
        w4 = np.take_along_axis(gw, o4, 1)
        w4 /= w4.sum(1, keepdims=True)
        q = np.floor(w4 * 255 + .5).astype(int)
        q[:, 0] += 255 - q.sum(1)
        o4 = np.where(q > 0, o4, 0)
        out.append(dict(name=p.name, v=p.v - [0, y0, 0], n=p.n, uv=p.uv, bone=o4, w=q, tag=p.tag, idx=p.idx, lo=p.lo, blink=getattr(p, 'blink', None), talk=getattr(p, 'talk', None)))
    hand = {}
    for q in 'LR':
        wr, mt, al, palm, sd = G.hand_frame(b, q)
        hand[q] = [al.round(4).tolist(), palm.round(4).tolist(), np.linalg.norm(mt - wr).round(4)]
    return dict(name=c['name'], male=int(c['b'][0]), age=c['b'][1], stoop=c.get('stoop', 0), staff=c.get('staff', 0), joints=(joints - [0, y0, 0]).round(4).ravel().tolist(), hand=hand, coat=d['hem'] - y0, parts=out)


class Store:
    """Arrays stored once each, delta coded and split into byte planes so that they compress well."""

    def __init__(self):
        self.at, self.size, self.data = {}, 0, []

    def add(self, a, kind):
        a = np.asarray(a)
        if kind == 'i16':
            q = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1,) + a.shape[1:], np.int64)).astype(np.int16).T.ravel().view(np.uint16)
            raw = np.concatenate([(q & 255).astype(np.uint8), (q >> 8).astype(np.uint8)]).tobytes()
        else:
            q = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1,) + a.shape[1:], np.int64)).T.ravel()
            raw = (q & 255).astype(np.uint8).tobytes()
        key = hashlib.md5(raw + kind.encode()).hexdigest()
        if key not in self.at:
            self.at[key] = self.size
            self.data.append(raw)
            self.size += len(raw)
        return self.at[key]


def pack(chars, path):
    S, out = Store(), []
    for c in chars:
        ps = []
        for p in c['parts']:
            n = len(p['v'])
            e = dict(k=p['name'], n=n, f=len(p['idx']), g=len(p['lo']), v=S.add((p['v'] * 10000).round(), 'i16'), m=S.add((p['n'] * 127).round(), 'i8'), u=S.add((p['uv'] * 8000).round(), 'i16'), b=S.add(p['bone'], 'i8'), w=S.add(p['w'], 'i8'), t=S.add(p['tag'], 'i8'), i=S.add(p['idx'], 'i16'), l=S.add(p['lo'], 'i16') if len(p['lo']) else 0)
            if p['blink'] is not None:
                e['x'], e['y'] = S.add((p['blink'] * 8000).round().clip(-127, 127), 'i8'), S.add((p['talk'] * 5000).round().clip(-127, 127), 'i8')
            ps.append(e)
        out.append({**{k: c[k] for k in ('name', 'male', 'age', 'stoop', 'staff', 'joints', 'hand')}, 'coat': round(c['coat'], 3), 'parts': ps})
    head = json.dumps(out, separators=(',', ':')).encode()
    blob = len(head).to_bytes(4, 'little') + head + b''.join(S.data)
    z = zlib.compressobj(9, zlib.DEFLATED, -15)
    z = z.compress(blob) + z.flush()
    open(path, 'wb').write(z)
    print(f'{len(chars)} people, raw {len(blob) / 1e6:.2f} MB, packed {len(z) / 1e6:.2f} MB')


def paint_skins(assets, path):
    """Head tiles of eight skins with eyebrows and a dark lash line painted in."""
    base = SHARED.base
    W, H = TILE
    sheet = Image.new('RGB', (W * 4, H * 2))
    m = 0.012
    gx, gy = ((np.arange(W) + .5) / W - m) / (1 - 2 * m), ((np.arange(H) + .5) / H - m) / (1 - 2 * m)
    tx, ty = np.interp(gx, WARP_U[:, 1], WARP_U[:, 0]), np.interp(gy, WARP_V[:, 1], WARP_V[:, 0])
    from scipy.ndimage import map_coordinates
    tri = triangles(base.group['body'])
    for t, (skin, brow) in enumerate(zip(SKINS, BROWS)):
        folder = os.path.join(assets, 'skins', skin)
        im = np.asarray(Image.open(os.path.join(folder, [f for f in os.listdir(folder) if f.endswith('.png')][0])).convert('RGB'), float)
        yy, xx = np.meshgrid(ty * im.shape[0] - .5, tx * im.shape[1] - .5, indexing='ij')
        tile = np.stack([map_coordinates(im[..., k], [yy, xx], order=1, mode='nearest') for k in range(3)], 2)
        # Position in space of every texel around the eyes.
        male, age = float('female' not in skin), .5 if 'young' in skin else .68 if 'middle' in skin else .9
        v = base.shape(male, age) / 10
        eye = v[base.joints['eye.L____head']].mean(0)
        f = tri[(np.abs(v[tri[:, :, 0]] - [0, eye[1] + .012, eye[2] + .02]) < [.075, .05, .06]).all((1, 2))]
        pos = np.full((H, W, 3), np.nan)
        uv = base.vt[f[:, :, 1]]
        X = (np.interp(uv[..., 0], WARP_U[:, 0], WARP_U[:, 1]) * (1 - 2 * m) + m) * W - .5
        Y = (np.interp(1 - uv[..., 1], WARP_V[:, 0], WARP_V[:, 1]) * (1 - 2 * m) + m) * H - .5
        for a, x, y in zip(v[f[:, :, 0]], X, Y):
            i0, i1, j0, j1 = int(np.floor(x.min())), int(np.ceil(x.max())), int(np.floor(y.min())), int(np.ceil(y.max()))
            if i1 - i0 > 60 or j1 - j0 > 60 or i0 < 0 or j0 < 0 or i1 >= W or j1 >= H:
                continue
            J, I = np.meshgrid(np.arange(j0, j1 + 1), np.arange(i0, i1 + 1), indexing='ij')
            den = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if abs(den) < 1e-9:
                continue
            l0 = ((y[1] - y[2]) * (I - x[2]) + (x[2] - x[1]) * (J - y[2])) / den
            l1 = ((y[2] - y[0]) * (I - x[2]) + (x[0] - x[2]) * (J - y[2])) / den
            ok = (l0 >= -.02) & (l1 >= -.02) & (l0 + l1 <= 1.02)
            pos[J[ok], I[ok]] = l0[ok, None] * a[0] + l1[ok, None] * a[1] + (1 - l0 - l1)[ok, None] * a[2]
        have = ~np.isnan(pos[..., 0])
        q = pos[have]
        # Eyebrows: nearest point of the fitted eyebrow card.
        p = Proxy(os.path.join(assets, 'eyebrows'), brow)
        bv = p.fit(v * 10) / 10
        bt = triangles(p.obj[2])
        g = np.array([(i / 14, j / 14, 1 - (i + j) / 14) for i in range(15) for j in range(15 - i)])
        bp, bu = np.einsum('gk,tkx->tgx', g, bv[bt[:, :, 0]]).reshape(-1, 3), np.einsum('gk,tkx->tgx', g, p.obj[1][bt[:, :, 1]]).reshape(-1, 2)
        dist, i = cKDTree(bp).query(q)
        bi = np.asarray(Image.open(os.path.join(assets, 'eyebrows', brow, brow + '.png')).convert('RGBA'), float)
        s = bu[i]
        smp = np.stack([map_coordinates(bi[..., k], [(1 - s[:, 1]) * bi.shape[0] - .5, s[:, 0] * bi.shape[1] - .5], order=1, mode='nearest') for k in range(4)], 1)
        al = smp[:, 3] / 255 * (dist < .008) * .85
        col = np.array([74, 56, 42.]) if age < .8 else np.array([138, 126, 114.])
        out = tile[have]
        out = out * (1 - al[:, None]) + (col * .75 + smp[:, :3] * .25) * al[:, None]
        # Lash line along the edge of the upper lid.
        lash = np.unique([k[0] for n in ('l', 'r') for e in (1, 2) for f_ in base.group[f'helper-{n}-eyelashes-{e}'] for k in f_])
        root = v[lash]
        dl, _ = cKDTree(root).query(q)
        k = np.exp(-(dl / (.0016 if male else .0021)) ** 2) * (.45 if male else .75)
        out = out * (1 - k[:, None]) + np.array([46, 32, 26.]) * k[:, None]
        tile[have] = out
        sheet.paste(Image.fromarray(tile.clip(0, 255).astype(np.uint8)), (W * (t % 4), H * (t // 4)))
    sheet.save(path, quality=82, method=6)


def paint_hair(assets, path, size=320):
    """Grey strands with alpha; the game tints them."""
    sheet = Image.new('LA', (size * 4, size * 2), (128, 0))
    for t, n in enumerate(HAIRS):
        im = np.asarray(Image.open(os.path.join(assets, 'hair', n, n + '_diffuse.png')).convert('RGBA').resize((size, size), Image.LANCZOS), float)
        l, a = im[..., :3] @ [.3, .59, .11], im[..., 3]
        on = a > 128
        l = (l - l[on].mean()) / (l[on].std() + 1e-6) * 34 + 150
        # Bleed the colour under the cut-out so that mipmaps do not darken the edges.
        l = np.where(a > 40, l, 135)
        sheet.paste(Image.fromarray(np.stack([l.clip(20, 255), a], 2).astype(np.uint8), 'LA'), (size * (t % 4), size * (t // 4)))
    sheet.convert('RGBA').save(path, quality=78, method=6, alpha_quality=80)


def main():
    src, assets, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    # Reduced meshes and textures do not depend on the list of people: PEOPLE_CACHE keeps them between runs.
    cache = os.environ.get('PEOPLE_CACHE')
    if cache and os.path.exists(cache):
        sh = pickle.load(open(cache, 'rb'))
    else:
        sh = Shared(Base(os.path.join(src, 'makehuman/data')), assets)
        if cache:
            pickle.dump(sh, open(cache, 'wb'))
    paint = {'skins.webp': lambda p: (paint_skins, assets, p), 'hair.webp': lambda p: (paint_hair, assets, p)}
    paint = [q(os.path.join(out, n)) for n, q in paint.items() if not (cache and os.path.exists(os.path.join(out, n)))]
    print('head', len(sh.head_src), len(sh.head_idx), 'hand', len(sh.hand['L'][1]), 'hair', {k: len(m[1]) for k, m in sh.hair_mesh.items()})
    global SHARED
    SHARED = sh
    with ProcessPoolExecutor(6, mp_context=multiprocessing.get_context('fork')) as ex:
        art = [ex.submit(*q) for q in paint]
        done = list(ex.map(build, CHARS))
        for q in art:
            q.result()
    for c in done:
        print(c['name'], 'height', round(max(p['v'][:, 1].max() for p in c['parts'] if p['name'] == 'head'), 3), 'verts', sum(len(p['v']) for p in c['parts']), 'tris', sum(len(p['idx']) for p in c['parts']), 'far', sum(len(p['lo']) for p in c['parts']))
    pack(done, os.path.join(out, 'people.bin'))


if __name__ == '__main__':
    main()
