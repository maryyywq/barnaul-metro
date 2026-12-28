"""Clothes built from cross-sections of a body. Everything is a grid with a fixed layout, so one index fits every shape."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import ConvexHull, cKDTree

# Material ids understood by the shader.
SKIN, EYE, PUFFER, WOOL, CLOTH, LEATHER, KNIT, FUR, NYLON, PLASTIC, SCREEN, MOUTH = range(12)
# Colour slots of the palette row.
C_SKIN, C_COAT, C_PANTS, C_SHOES, C_HAT, C_ACCENT, C_HAIR, C_TRIM, C_HAND, C_DARK, C_SHIRT, C_IRIS, C_BAG = range(13)
# Optional pieces: shown when the bit is set for a person.
ALWAYS, O_HAT, O_SCARF, O_BAG, O_PACK, O_PHONE, O_HOOD, O_HOOD_DOWN, O_BARE = range(9)


class Part:
    def __init__(self, name, v, idx, lo, uv, w, slot, mat, opt=ALWAYS, n=None):
        self.name, self.v, self.idx, self.lo, self.uv, self.w = name, np.asarray(v, float), np.asarray(idx, int), np.asarray(lo, int).reshape(-1, 3), np.asarray(uv, float), w
        m = len(self.v)
        self.tag = np.stack([np.broadcast_to(q, m) for q in (slot, mat, opt)], 1).astype(int)
        self.n = n


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid_index(rows, cols, width):
    """Triangles between the chosen rows and columns of a grid."""
    rows, cols, out = list(rows), list(cols), []
    for i, k in zip(rows, rows[1:]):
        for a, b in zip(cols, cols[1:]):
            p, q, r, s = i * width + a, i * width + b, k * width + a, k * width + b
            out += [(p, r, q), (q, r, s)]
    return np.array(out)


def grid(R, C, lo=(2, 2), keep_rows=()):
    """Two index lists for an R by C grid. keep_rows stay in the far version."""
    lr = sorted(set(list(range(0, R, lo[0])) + [R - 1] + list(keep_rows)))
    lc = sorted(set(list(range(0, C, lo[1])) + [C - 1]))
    return grid_index(range(R), range(C), C), grid_index(lr, lc, C)


def close(a, u=False):
    """Repeat the first column at the end; texture coordinates run on instead of jumping back."""
    return np.concatenate([a, 2 * a[:, -1:] - a[:, -2:-1] if u else a[:, :1]], 1)


def grid_normals(P, wrap=True):
    """Normals of a grid from central differences."""
    if wrap:
        dc = np.roll(P, -1, 1) - np.roll(P, 1, 1)
    else:
        dc = np.gradient(P, axis=1)
    dr = np.gradient(P, axis=0)
    n = np.cross(dr, dc)
    # Collapsed poles take the direction of the neighbouring row.
    l = np.linalg.norm(n, axis=2, keepdims=True)
    n = n / np.maximum(l, 1e-12)
    for r, q in ((0, 1), (-1, -2)):
        if l[r].max() < 1e-9:
            m = n[q].mean(0)
            n[r] = m / max(np.linalg.norm(m), 1e-9)
    return n


class Body:
    """Dense samples of a posed body with the weights of the fine skeleton."""

    def __init__(self, base, v, tri=None):
        self.v = v
        self.base = base
        self.J = lambda n: v[base.joints[n + '____head']].mean(0)
        if tri is None:
            return  # only the joints are needed
        a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
        pts, w = [v[:13380]], [base.w[:13380]]
        for p, q in ((a, b), (b, c), (c, a)):
            pts.append((v[p] + v[q]) / 2)
            w.append((base.w[p] + base.w[q]) / 2)
        pts.append((v[a] + v[b] + v[c]) / 3)
        w.append((base.w[a] + base.w[b] + base.w[c]) / 3)
        self.p, self.w = np.concatenate(pts), np.concatenate(w).astype(np.float32)
        f = base.fine
        S = lambda *k: self.w[:, [i for i, n in enumerate(f) if n.startswith(k)]].sum(1)
        arm = ('upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger')
        side = lambda k, s: self.w[:, [i for i, n in enumerate(f) if n.startswith(k) and n.endswith('.' + s)]].sum(1)
        self.arm = {s: side(arm, s) for s in 'LR'}
        self.leg = {s: side(('upperleg', 'lowerleg', 'foot', 'toe'), s) for s in 'LR'}
        self.foot = {s: side(('foot', 'toe'), s) for s in 'LR'}
        self.trunk = S('root', 'pelvis', 'spine', 'clavicle', 'breast', 'shoulder01')
        self.neck = S('neck')
        self.head = 1 - self.trunk - self.neck - sum(self.arm.values()) - sum(self.leg.values())

    def near(self, q, mask, k=14, remap=None, power=2.0):
        """Weights of the nearest body samples, blended."""
        at = np.flatnonzero(mask)
        d, i = cKDTree(self.p[at]).query(q, k=k)
        g = 1 / np.maximum(d, 1e-4) ** power
        g /= g.sum(1, keepdims=True)
        w = np.einsum('nk,nkb->nb', g, self.w[at[i]])
        for a, b in (remap or {}).items():
            for x, n in enumerate(self.base.fine):
                if n.startswith(a):
                    y = self.base.fine.index(b + (n[-2:] if n.endswith(('.L', '.R')) else ''))
                    if y != x:
                        w[:, y] += w[:, x]
                        w[:, x] = 0
        return w


def hull_radius(pts, th):
    """Distance from the origin to the convex hull of 2D points along each angle."""
    h = pts[ConvexHull(pts).vertices]
    d = np.stack([np.sin(th), np.cos(th)], 1)
    r = np.zeros(len(th))
    for a, b in zip(h, np.roll(h, -1, 0)):
        e = b - a
        den = d[:, 0] * e[1] - d[:, 1] * e[0]
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (a[0] * e[1] - a[1] * e[0]) / den
            s = (a[0] * d[:, 1] - a[1] * d[:, 0]) / den
        ok = (np.abs(den) > 1e-12) & (t > 0) & (s >= -1e-6) & (s <= 1 + 1e-6)
        r[ok] = np.maximum(r[ok], t[ok])
    return r


COLS = 32


def torso(b, o):
    """Coat body from the neck to the hem. o: hem height as a share of the leg, ease, hang, cinch, flare."""
    J = b.J
    neck, sh, crotch, knee = J('neck01'), J('upperarm01.L'), b.p[(b.leg['L'] > 0.4) & (b.leg['R'] > 0.05)][:, 1].min() if ((b.leg['L'] > 0.4) & (b.leg['R'] > 0.05)).any() else J('upperleg01.L')[1] - 0.08, J('lowerleg01.L')[1]
    crotch = min(crotch, J('upperleg01.L')[1] - 0.05)
    hem = crotch + (knee - crotch) * o['hem']
    top = neck[1] + 0.028
    pit = sh[1] - 0.075
    ys = np.concatenate([top - (top - pit) * np.array([0, .1, .2, .3, .4, .52, .66, .82]), np.linspace(pit, hem, 17)])
    th = np.arange(COLS) / COLS * 2 * np.pi - np.pi  # the seam is at the back
    body = (sum(b.arm.values()) < 0.42) & (b.head < 0.3)
    p = b.p[body]
    c = np.array([0, (J('spine02')[2] + J('spine05')[2]) / 2 + 0.005])
    R = np.zeros((len(ys), COLS))
    for i, y in enumerate(ys):
        q = p[np.abs(p[:, 1] - y) < 0.013][:, [0, 2]] - c
        R[i] = hull_radius(q, th)
    R = (R + R[:, (-np.arange(COLS)) % COLS]) / 2
    R = gaussian_filter1d(gaussian_filter1d(R, 0.8, axis=1, mode='wrap'), 0.7, axis=0, mode='nearest')
    bare = R.copy()
    k = np.clip((top - ys) / (top - pit), 0, 1)
    down = np.clip((pit - ys) / (pit - hem), 0, 1)
    ease = 0.007 + (o['ease'] - 0.007) * smooth(0, 1, k)
    ease = ease + o.get('belly', 0) * smooth(0.1, 0.5, down)
    R = R + ease[:, None] + 0.009 * np.abs(np.sin(th))[None] ** 2 * (smooth(0.1, 0.4, k) * (1 - 0.5 * down))[:, None]
    for i in range(8, len(ys)):
        R[i] = np.maximum(R[i], R[i - 1] - o['hang'] * (ys[i - 1] - ys[i]))
    R += o.get('flare', 0) * down[:, None] ** 2
    if o.get('cinch'):
        R -= (o['cinch'] * smooth(0.88, 0.97, down))[:, None]
        R = np.maximum(R, bare + 0.006)
    # Soft folds that differ from place to place.
    fold = o.get('fold', 0.004)
    R += fold * (np.sin(th * 3 + 1.3)[None] * np.sin(ys * 21)[:, None] + 0.6 * np.sin(th * 5 + ys[:, None] * 17)) * smooth(0.0, 0.35, down)[:, None]
    R += o.get('fold', 0.004) * 1.4 * np.cos(th * 6)[None] * smooth(0.5, 1, down)[:, None] * (0 if o.get('cinch') else 1)
    P = np.stack([c[0] + np.sin(th)[None] * R, np.repeat(ys[:, None], COLS, 1), c[1] + np.cos(th)[None] * R], 2)
    # Turned-in hem and a cap that closes the inside.
    last, up = P[-1], np.array([0, 0.05, 0])
    mid = np.array([c[0], hem, c[1]])
    inner = [last + (mid - last) * 0.05 + [0, -0.004, 0], last + (mid - last) * 0.12 + up * 0.3, last * 0 + mid + up * 1.6]
    P = np.concatenate([P, np.array(inner)])
    v = P.reshape(-1, 3)
    # Cloth coordinates: metres around from the front line and metres down from the neck.
    q = P[:, :, [0, 2]]
    arc = np.cumsum(np.concatenate([np.zeros((len(P), 1)), np.linalg.norm(np.diff(q, axis=1), axis=2)], 1), 1)
    arc = arc - arc[:, COLS // 2][:, None]
    arc[-2:] = arc[-3]
    uv = np.stack([arc, np.repeat(np.concatenate([top - ys, [top - hem] * 3])[:, None], COLS, 1)], 2)
    arms = sum(b.arm.values())
    w = b.near(v, (arms < 0.03) & (b.head + b.neck < 0.98), 16)
    high = smooth(pit - 0.03, pit + 0.05, v[:, 1])[:, None]
    w = w * (1 - high) + b.near(v, body & (b.head + b.neck < 0.98), 16) * high
    f = b.base.fine
    # Below the hips the cloth follows both thighs, blended across the middle.
    # The crease of a sitting person is at the hip joint in front and lower at the back.
    crease = J('upperleg01.L')[1] - 0.035 + 0.045 * (v[:, 2] - c[1]) / 0.15
    s = smooth(0.075, -0.075, v[:, 1] - crease)
    left = smooth(-0.085, 0.085, v[:, 0])
    leg = np.zeros_like(w)
    leg[:, f.index('upperleg01.L')] = left * 0.98
    leg[:, f.index('upperleg01.R')] = (1 - left) * 0.98
    leg[:, f.index('root')] = 0.02
    w = w * (1 - s[:, None]) + leg * s[:, None]
    return P, R, dict(uv=uv, w=w, c=c, ys=ys, th=th, top=top, hem=hem)


def frame(d):
    d = d / np.linalg.norm(d)
    s = np.cross([0, 0, 1.0], d)
    s /= np.linalg.norm(s)
    return s, np.cross(d, s), d


def tube(b, path, at, ease, mask, cols, start=None, fold=0.0, seed=0, squash=0.0):
    """Rings around a limb. path: joints; at: ring positions in metres along it; ease per ring."""
    path = np.array(path)
    seg = np.linalg.norm(np.diff(path, axis=0), axis=1)
    acc = np.concatenate([[0], np.cumsum(seg)])
    p = b.p[mask]
    th = np.arange(cols) / cols * 2 * np.pi
    P, cs = [], []
    for i, s in enumerate(at):
        k = int(np.clip(np.searchsorted(acc, s, 'right') - 1, 0, len(seg) - 1))
        c = path[k] + (path[k + 1] - path[k]) * ((s - acc[k]) / seg[k])
        d = path[k + 1] - path[k]
        for q in (k - 1, k + 1):
            if 0 <= q < len(seg):
                e = abs(s - acc[max(k, q)])
                d = d + (path[q + 1] - path[q]) * max(0, 0.5 - e / 0.12)
        x, y, z = frame(d)
        rel = p - c
        near = (np.abs(rel @ z) < 0.014) & (np.linalg.norm(rel, axis=1) < 0.2)
        r = hull_radius(np.stack([rel[near] @ x, rel[near] @ y], 1), th) if near.sum() > 6 else P[-1][1]
        P.append((c, r, x, y))
        cs.append(c)
    R = np.array([q[1] for q in P])
    R = gaussian_filter1d(gaussian_filter1d(R, 0.7, axis=1, mode='wrap'), 0.6, axis=0, mode='nearest') + np.asarray(ease)[:, None]
    g = np.random.default_rng(seed)
    if fold:
        R += fold * (np.sin(np.array(at)[:, None] * 95 + th[None] * 1 + g.random() * 6) * 0.7 + np.sin(np.array(at)[:, None] * 57 - th[None] * 2 + g.random() * 6) * 0.6)
    out = np.array([c + np.outer(np.sin(th) * r, x) + np.outer(np.cos(th) * r, y) for (c, _, x, y), r in zip(P, R)])
    return out, th, R


def finish(b, name, P, w, slot, mat, opt=ALWAYS, lo=(2, 2), wrap=True, uv=None, keep=(), centre=None):
    """Grid of points to a part: normals away from the centre line, both index lists, texture coordinates in metres."""
    R, C = P.shape[:2]
    n = grid_normals(P, wrap)
    c = P.mean(1, keepdims=True) if centre is None else centre
    if (n * (P - c)).sum() < 0:
        n = -n
    if uv is None:
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P.mean(1), axis=0), axis=1))])
        uv = np.stack([np.repeat((np.arange(C) / C - 0.5)[None] * 0.4, R, 0), np.repeat(l[:, None], C, 1)], 2)
    uv, w = uv.reshape(R, C, 2), w.reshape(R, C, -1)
    if wrap:
        P, n, w, uv = close(P), close(n), close(w), close(uv, True)
        C += 1
    idx, li = grid(R, C, lo, keep)
    v, n = P.reshape(-1, 3), n.reshape(-1, 3)
    a, q, r = v[idx[:, 0]], v[idx[:, 1]], v[idx[:, 2]]
    if (np.cross(q - a, r - a) * n[idx[:, 0]]).sum() < 0:
        idx, li = idx[:, ::-1], li[:, ::-1]
    return Part(name, v, idx, li, uv.reshape(-1, 2), w.reshape(R * C, -1), slot, mat, opt, n)


def one(b, m, bone):
    w = np.zeros((m, len(b.base.fine)))
    w[:, b.base.fine.index(bone)] = 1
    return w


def coat(b, o, mat, slot=C_COAT):
    P, R, d = torso(b, o)
    out = [finish(b, 'coat', P, d['w'], slot, mat, lo=(3, 2), uv=d['uv'], keep=(7, len(d['ys']) - 1), centre=np.stack([np.zeros(len(P)), P[..., 1].mean(1), np.full(len(P), d['c'][1])], 1)[:, None])]
    for s, k in (('L', 1), ('R', -1)):
        sh, el, wr = b.J(f'upperarm01.{s}'), b.J(f'lowerarm01.{s}'), b.J(f'wrist.{s}')
        cap = 0.036
        inn = sh + (sh - el) / np.linalg.norm(sh - el) * cap
        L1, L2 = np.linalg.norm(sh - el) + cap, np.linalg.norm(el - wr)
        end = L1 + L2 + 0.012
        at = np.concatenate([[0.0, 0.016, 0.04, 0.08, 0.125], np.linspace(0.18, L1 - 0.045, 4), [L1 - 0.012, L1 + 0.02, L1 + 0.055], np.linspace(L1 + 0.1, end - 0.03, 4), [end - 0.008, end]])
        t = at / end
        ease = 0.001 + (o['sleeve'] - 0.001) * smooth(0, 0.3, t) * (1 - 0.35 * smooth(0.35, 0.95, t))
        ease[-2:] = o['sleeve'] * (0.25 if o.get('cinch') else 0.6)
        mask = b.arm[s] + b.trunk * (b.p[:, 0] * k > abs(sh[0]) - 0.022) > 0.5
        T, th, _ = tube(b, [inn, el, wr], at, ease, mask, 14, fold=o.get('fold', 0.003) * 0.9, seed=ord(s))
        # Sink the head of the sleeve so that the shoulder line runs on without a step.
        T[:, :, 1] -= (0.016 * smooth(0.14, 0.0, at))[:, None]
        mid = T[-1].mean(0)
        # A rounded cap on the shoulder and a cuff that closes around the wrist.
        crown = T[0].mean(0)
        T = np.concatenate([[crown + (T[0] - crown) * 0.05 + (sh - el) / np.linalg.norm(sh - el) * 0.012, crown + (T[0] - crown) * 0.62 + (sh - el) / np.linalg.norm(sh - el) * 0.008], T, [T[-1] + (mid - T[-1]) * 0.25, mid + (T[-4].mean(0) - mid) * 0.4 + (T[-1] - mid) * 0.35]])
        at = np.concatenate([[-0.03, -0.012], at])
        # Only the cap follows the shoulder; lower down the hip is close but must not pull the sleeve.
        w = b.near(T.reshape(-1, 3), b.arm[s] > 0.5, 12, {'wrist': 'lowerarm02', 'metacarpal': 'lowerarm02', 'finger': 'lowerarm02'})
        up = np.repeat(smooth(0.11, 0.0, np.append(at, [end, end])), 14)[:, None]
        w = w * (1 - up * 0.6) + b.near(T.reshape(-1, 3), (b.arm[s] > 0.02) & (b.trunk > 0.2), 12) * up * 0.6
        # Sleeve coordinates continue the pattern of the body.
        v = np.concatenate([at, [end, end]])
        uv = np.stack([np.repeat((np.arange(14) / 14 * 0.42 + 2)[None], len(T), 0), np.repeat(v[:, None], 14, 1)], 2).reshape(-1, 2)
        out.append(finish(b, 'sleeve' + s, T, w, slot, mat, lo=(3, 2), uv=uv, keep=(2, 5, 12, 18)))
    return out, P, R, d


def pants(b, ease=0.012, tuck=False, mat=CLOTH, slot=C_PANTS):
    out = []
    for s, k in (('L', 1), ('R', -1)):
        hp, kn, an = b.J(f'upperleg01.{s}'), b.J(f'lowerleg01.{s}'), b.J(f'foot.{s}')
        a, c = np.linalg.norm(hp - kn), np.linalg.norm(kn - an)
        at = np.concatenate([np.linspace(0.02, a - 0.06, 5), [a - 0.02, a + 0.03], np.linspace(a + 0.08, a + c - 0.02, 6)])
        t = at / (a + c)
        e = ease * (1 - 0.6 * smooth(0.5, 0.7, t)) if tuck else ease + 0.012 * smooth(0.45, 0.95, t)
        T, th, _ = tube(b, [hp, kn, an], at, e, b.leg[s] > 0.45, 14, fold=0.0035, seed=7 + ord(s))
        # Keep the two legs apart at the top.
        T[..., 0] = k * np.maximum(T[..., 0] * k, 0.004)
        w = b.near(T.reshape(-1, 3), (b.leg[s] > 0.3), 12, {'foot': 'lowerleg02', 'toe': 'lowerleg02'})
        out.append(finish(b, 'leg' + s, T, w, slot, mat, lo=(3, 2), keep=(6,)))
    return out


def boots(b, high, tuck, mat=LEATHER, slot=C_SHOES, sole=0.022):
    """A shaft and a foot with a flat sole; the two cross at the ankle."""
    out = []
    for s, k in (('L', 1), ('R', -1)):
        kn, an, toe = b.J(f'lowerleg01.{s}'), b.J(f'foot.{s}'), b.J(f'toe2-1.{s}')
        f = b.p[(b.foot[s] > 0.5)]
        bottom = f[:, 1].min()
        d = (toe - an) * [1, 0, 1]
        d /= np.linalg.norm(d)
        x = np.array([d[2], 0, -d[0]])
        rel = f - an
        z, sx = rel @ d, rel @ x
        z0, z1 = z.min() - 0.012, z.max() + 0.014
        rows = []
        n = 12
        for i in range(n):
            q = i / (n - 1)
            t = z0 + (z1 - z0) * (0.5 - 0.5 * np.cos(np.pi * (0.06 + 0.88 * q)))
            near = np.abs(z - t) < 0.016
            lo_, hi_ = sx[near].min() - 0.007, sx[near].max() + 0.007
            h = min(f[near][:, 1].max() - bottom + 0.012, 0.115 - 0.02 * q)
            h = max(h, 0.05)
            m, hw = (lo_ + hi_) / 2, (hi_ - lo_) / 2
            y0 = -sole
            prof = [(-0.96, y0), (0, y0), (0.96, y0), (1.05, y0 + 0.006), (1.05, y0 + sole + 0.004), (1.0, y0 + sole + 0.008), (0.99, h * 0.45), (0.78, h * 0.86), (0.3, h), (-0.3, h), (-0.78, h * 0.86), (-0.99, h * 0.45), (-1.0, y0 + sole + 0.008), (-1.05, y0 + sole + 0.004), (-1.05, y0 + 0.006)]
            rows.append([an * [1, 0, 1] + d * t + x * (m + hw * u) + np.array([0, bottom + y, 0]) for u, y in prof])
        P = np.array(rows)
        cap = lambda q, e: [q * 0 + q.mean(0) + d * e, q * 0.55 + q.mean(0) * 0.45 + d * e * 0.8]
        P = np.concatenate([cap(P[0], -0.007), P, cap(P[-1], 0.009)[::-1]])
        w = one(b, P.shape[0] * P.shape[1], f'foot.{s}')
        ft = finish(b, 'foot' + s, P, w, slot, mat, lo=(4, 2))
        # The sole is always dark.
        c = np.tile(np.arange(16) % 15, len(P))
        ft.tag[(c <= 4) | (c >= 13), 0] = C_DARK
        out.append(ft)
        ln = np.linalg.norm(kn - an)
        high = high if tuck else 0.12
        at = np.concatenate([[ln * (1 - high) - 0.004], np.linspace(ln * (1 - high), ln + 0.03, 6)])
        e = np.array([-0.012, 0.017, 0.016, 0.014, 0.013, 0.014, 0.012]) if tuck else np.array([-0.012, 0.004, 0.004, 0.005, 0.006, 0.01, 0.012])
        T, th, _ = tube(b, [kn, an, an + (an - kn) / ln * 0.1], at, e, b.leg[s] > 0.45, 14, fold=0.001)
        w = b.near(T.reshape(-1, 3), b.leg[s] > 0.45, 10, {'toe': 'foot'})
        out.append(finish(b, 'shaft' + s, T, w, slot, mat, lo=(3, 2)))
    return out


def collar(b, d, R, height, lean, mat, slot, name='collar', thick=0.012):
    """Standing collar on the first ring of the coat."""
    th, c, C = d['th'], d['c'], COLS
    nk, hd = b.J('neck01'), b.J('head')
    ax = (hd - nk) / np.linalg.norm(hd - nk)
    base = np.stack([c[0] + np.sin(th) * R[0], np.full(C, d['top']), c[1] + np.cos(th) * R[0]], 1)
    ctr = np.array([c[0], d['top'], c[1]])
    out = (base - ctr) / np.linalg.norm(base - ctr, axis=1, keepdims=True)
    front = np.cos(th / 2) ** 24
    rows = [base - [0, 0.012, 0] + out * 0.006]
    for t in (0.25, 0.65, 0.95):
        rows.append(base + ax * height * t * (1 - 0.18 * front[:, None]) + out * (lean * t + 0.004 + thick * 0.5 * np.sin(np.pi * min(1, t * 1.1))))
    rows.append(rows[-1] - out * thick + ax * 0.004)
    rows.append(base + ax * height * 0.35 - out * (thick * 0.6 - lean * 0.3))
    P = np.array(rows)
    w = b.near(P.reshape(-1, 3), (b.trunk + b.neck > 0.6), 12)
    f = b.base.fine
    t = np.repeat(np.array([0, .25, .65, .95, .95, .35]), C)[:, None]
    nw = np.zeros_like(w)
    nw[:, f.index('spine01')] = 0.55
    nw[:, f.index('neck01')] = 0.45
    w = w * (1 - t) + nw * t
    uv = np.stack([np.repeat((th * 0.12)[None], len(P), 0), np.repeat(np.array([0, .25, .65, .95, 1.05, 1.4])[:, None] * height - height, C, 1)], 2).reshape(-1, 2)
    return finish(b, name, P, w, slot, mat, lo=(3, 4), uv=uv, keep=(3,), centre=ctr + ax * height * 0.45)


def scarf(b, d, R, collar_h, mat=KNIT, slot=C_ACCENT, opt=O_SCARF):
    """A wrapped scarf: a thick uneven roll around the neck and one hanging end."""
    th = np.arange(24) / 24 * 2 * np.pi
    nk, hd = b.J('neck01'), b.J('head')
    ax = (hd - nk) / np.linalg.norm(hd - nk)
    r0 = np.interp(th, d['th'], R[0], period=2 * np.pi)
    ctr = np.array([d['c'][0], d['top'], d['c'][1]])
    dirs = np.stack([np.sin(th), np.zeros(24), np.cos(th)], 1)
    line = ctr + dirs * (r0 + 0.016)[:, None] + ax * (collar_h * 0.62) + np.stack([np.zeros(24), -0.022 * np.cos(th / 2) ** 6, 0.01 * np.cos(th / 2) ** 4], 1)
    ph = np.arange(8) / 8 * 2 * np.pi
    P = np.array([[line[i] + dirs[i] * np.cos(p) * (0.024 + 0.004 * np.sin(3 * th[i] + 1)) + ax * np.sin(p) * (0.042 + 0.006 * np.sin(2 * th[i])) for p in ph] for i in list(range(24)) + [0]])
    w = b.near(P.reshape(-1, 3), (b.trunk + b.neck > 0.6), 10)
    w[:, b.base.fine.index('neck01')] += 0.6
    w /= w.sum(1, keepdims=True)
    uv = np.stack([np.repeat((ph / 6.28 * 0.2)[None], 25, 0), np.repeat(np.linspace(0, 0.6, 25)[:, None], 8, 1)], 2).reshape(-1, 2)
    out = [finish(b, 'scarf', P, w, slot, mat, opt, lo=(4, 2), uv=uv, centre=np.append(line, line[:1], 0)[:, None])]
    if True:
        # The end lies on the chest.
        ys = d['top'] - np.array([-0.005, 0.03, 0.08, 0.14, 0.2, 0.26, 0.3, 0.302])
        a = 0.24
        rr = np.array([np.interp(y, d['ys'][::-1], R[::-1, COLS // 2 + 1]) for y in ys]) + np.array([0.03, 0.026, 0.017, 0.014, 0.013, 0.013, 0.012, 0.004])
        hw = np.array([0.03, 0.045, 0.052, 0.054, 0.055, 0.056, 0.057, 0.054])
        Q = []
        for y, r, h in zip(ys, rr, hw):
            m = np.array([d['c'][0] + np.sin(a) * r, y, d['c'][1] + np.cos(a) * r])
            t, n = np.array([np.cos(a), 0, -np.sin(a)]), np.array([np.sin(a), 0, np.cos(a)])
            Q.append([m + t * h * u + n * q for u, q in ((-1, 0.003), (-0.5, 0.012), (0, 0.009), (0.5, 0.012), (1, 0.003), (1, -0.012), (-1, -0.012))])
        Q = np.array(Q)
        out.append(finish(b, 'scarfend', Q, b.near(Q.reshape(-1, 3), b.trunk > 0.6, 10), slot, mat, opt, lo=(3, 2), keep=(6,)))
    return out


def hood_down(b, d, R, mat, slot, fur):
    """Hood lying on the back."""
    th = np.radians(np.linspace(62, 298, 15))
    r0 = np.interp(th, d['th'], R[0], period=2 * np.pi)
    ctr = np.array([d['c'][0], d['top'], d['c'][1]])
    back = np.clip(-np.cos(th), 0, 1)
    dirs = np.stack([np.sin(th), np.zeros(15), np.cos(th)], 1)
    ph = np.arange(10) / 10 * 2 * np.pi
    P = []
    for i in range(15):
        e = np.sin(np.pi * i / 14) ** 0.45
        c = ctr + dirs[i] * (r0[i] + 0.022 + 0.026 * back[i]) + np.array([0, 0.018 - 0.05 * back[i] ** 1.5, 0])
        P.append([c + dirs[i] * np.cos(p) * (0.012 + 0.03 * back[i]) * e + np.array([0, 1, 0]) * np.sin(p) * (0.02 + 0.062 * back[i] ** 1.3) * e for p in ph])
    P = np.array(P)
    out = [finish(b, 'hood0', P, b.near(P.reshape(-1, 3), b.trunk > 0.6, 10), slot, mat, O_HOOD_DOWN, lo=(3, 2))]
    if fur:
        Q = []
        for i in range(15):
            e = np.sin(np.pi * i / 14) ** 0.4
            c = ctr + dirs[i] * (r0[i] + 0.03 + 0.05 * back[i]) + np.array([0, 0.045 - 0.012 * back[i], 0])
            Q.append([c + dirs[i] * np.cos(p) * 0.021 * e + np.array([0, 1, 0]) * np.sin(p) * 0.021 * e for p in ph[:: 2]])
        Q = np.array(Q)
        out.append(finish(b, 'fur0', Q, b.near(Q.reshape(-1, 3), b.trunk > 0.6, 10), C_TRIM, FUR, O_HOOD_DOWN, lo=(3, 2)))
    return out


class Head:
    """Radius of the head, with hair if any, in every direction from its centre."""

    def __init__(self, b, hair=None):
        p = b.p[b.head > 0.6]
        eye = b.J('eye.L')
        self.eye = eye
        up = p[p[:, 1] > eye[1]]
        self.c = np.array([0, eye[1] + 0.02, (up[:, 2].min() + up[:, 2].max()) / 2])
        self.face = p[:, 2].max()
        if hair is not None:
            p = np.concatenate([p, hair])
        q = p - self.c
        l = np.linalg.norm(q, axis=1)
        self.d, self.l = q / l[:, None], l
        self.t = cKDTree(self.d)

    def radius(self, d, spread=0.13):
        r = np.zeros(len(d))
        for i, n in enumerate(self.t.query_ball_point(d, spread)):
            r[i] = self.l[n].max() if n else 0.1
        return r


def shell(b, h, rows, cols, el, ease, name, slot, mat, opt, shape=None, lift=0.0, lo=(2, 2), tilt=0.0, spread=0.13):
    """Cap over the head. el(az): elevation of the brim; shape(t, az, r): final radius, t = 0 crown .. 1 brim."""
    az = np.arange(cols) / cols * 2 * np.pi - np.pi
    P = np.zeros((rows, cols, 3))
    e1 = el(az)
    t = np.linspace(0, 1, rows)
    D = np.zeros((rows, cols, 3))
    for i in range(rows):
        e = np.pi / 2 + (e1 - np.pi / 2) * t[i]
        D[i] = np.stack([np.sin(az) * np.cos(e), np.sin(e), np.cos(az) * np.cos(e)], 1)
    R = h.radius(D.reshape(-1, 3), spread).reshape(rows, cols)
    R = (R + R[:, (-np.arange(cols)) % cols]) / 2
    for _ in range(2):
        R = gaussian_filter1d(R, 0.9, axis=1, mode='wrap')
        R = gaussian_filter1d(R, 0.6, axis=0, mode='nearest')
    R[0] = R[0].mean()
    R = R + ease
    if shape:
        R = np.array([shape(t[i], az, R[i]) for i in range(rows)])
    P = h.c + D * R[..., None]
    P[..., 1] += lift * (1 - t[:, None]) ** 1.5
    if tilt:
        a = np.array([[np.cos(tilt), -np.sin(tilt), 0], [np.sin(tilt), np.cos(tilt), 0], [0, 0, 1]])
        P = h.c + (P - h.c) @ a.T
    # Turn the edge inwards.
    P = np.concatenate([P, [h.c + (P[-1] - h.c) * 0.93 + [0, 0.004, 0]]])
    uv = np.stack([np.repeat((az * 0.0085 * 72 / 6.28318)[None], rows + 1, 0), np.repeat((np.append(t, 1.05) * 0.2)[:, None], cols, 1)], 2).reshape(-1, 2)
    keep = (rows - 1,)
    return finish(b, name, P, one(b, (rows + 1) * cols, 'head'), slot, mat, opt, lo=lo, uv=uv, keep=keep, centre=h.c)


deg = np.radians


def brim(front, side, back):
    """Elevation of the brim: smooth between front, sides and back."""
    return lambda az: deg(front) * np.clip(np.cos(az), 0, 1) ** 1.5 + deg(back) * np.clip(-np.cos(az), 0, 1) ** 1.5 + deg(side) * (1 - np.abs(np.cos(az)) ** 1.5)


def ball(b, name, c, r, bone, slot, mat, opt, seg=(6, 8), lo=(2, 2)):
    t, p = np.linspace(0, np.pi, seg[0]), np.arange(seg[1]) / seg[1] * 2 * np.pi
    r = np.broadcast_to(r, 3)
    P = np.array([[c + r * [np.sin(a) * np.sin(q), np.cos(a), np.sin(a) * np.cos(q)] for q in p] for a in t])
    return finish(b, name, P, one(b, seg[0] * seg[1], bone), slot, mat, opt, lo=lo, centre=np.asarray(c))


# Lower edge of each hat; hair well above it is hidden while the hat is on.
HAT_EDGE = dict(beanie=brim(24, -8, -20), pompom=brim(24, -8, -20), ushanka=brim(26, -10, -20), mink=brim(24, -2, -14), beret=brim(30, 14, 4), cap=brim(27, 13, 0), uniform=brim(27, 13, 0))


def hat(b, h, kind):
    if kind in ('beanie', 'pompom'):
        def shape(t, az, r):
            return r + 0.007 * smooth(0.66, 0.72, t) + 0.002 * np.sin(az * 24) * 0
        out = [shell(b, h, 12, 24, brim(24, -8, -20), 0.008, 'beanie', C_HAT, KNIT, O_HAT, shape, 0.018)]
        if kind == 'pompom':
            top = out[0].v[0]
            out.append(ball(b, 'pompom', top + [0, 0.026, 0], 0.034, 'head', C_TRIM, FUR, O_HAT))
        return out
    if kind == 'ushanka':
        fur = lambda t, az, r: r + 0.024 * smooth(0.0, 0.16, t) * smooth(1.05, 0.88, t)
        # The fur band is a separate ring: high at the front, over the ears at the sides.
        cap = shell(b, h, 8, 20, brim(28, 0, -14), 0.014, 'ucap', C_HAT, LEATHER, O_HAT, lambda t, az, r: r + 0.01 * (1 - t), 0.012)
        return [cap, band(b, h, 'uband', brim(52, 34, 22), brim(23, -20, -26), 0.012, 0.024, C_TRIM, FUR)]
    if kind == 'mink':
        def shape(t, az, r):
            return r + 0.022 + 0.012 * np.sin(np.pi * np.clip(t, 0, 1)) - 0.012 * smooth(0.9, 1, t)
        return [shell(b, h, 9, 24, brim(24, -2, -14), 0.004, 'mink', C_TRIM, FUR, O_HAT, shape, 0.01)]
    if kind == 'beret':
        def shape(t, az, r):
            return r + 0.03 * np.sin(np.pi * np.clip(t * 0.95, 0, 1)) ** 1.4 * (1 + 0.55 * np.sin(az - 0.4)) - 0.012 * (1 - t)
        return [shell(b, h, 9, 24, brim(30, 14, 4), 0.007, 'beret', C_HAT, WOOL, O_HAT, shape, -0.006, tilt=-0.1)]
    if kind in ('cap', 'uniform'):
        u = kind == 'uniform'
        def shape(t, az, r):
            if u:
                return r + 0.03 * np.sin(np.pi * np.clip(t * 1.05, 0, 1)) ** 0.8 * smooth(0.95, 0.6, t) + 0.004
            return r + (0.016 + 0.012 * np.cos(az)) * np.sin(np.pi * np.clip(t, 0, 1)) ** 0.8
        crown = shell(b, h, 10, 24, brim(27, 13, 0), 0.008, 'cap', C_HAT, CLOTH, O_HAT, shape, 0.016 if u else -0.004)
        a = np.radians(np.linspace(-62, 62, 11))
        C = 24
        edge = crown.v.reshape(11, C + 1, 3)[9]
        az = np.arange(C + 1) / C * 2 * np.pi - np.pi
        e = np.stack([np.interp(a, az, edge[:, k]) for k in range(3)], 1)
        o = np.stack([np.sin(a) * 0.55, np.full(11, -0.34 if u else -0.22), np.cos(a)], 1)
        ln = 0.052 * np.cos(a * 1.35) ** 0.6
        P = np.array([e - o * 0.01 + [0, 0.006, 0], e + o * ln[:, None] * 0.55 + [0, 0.007, 0], e + o * ln[:, None], e + o * ln[:, None] * 0.55 + [0, -0.001, 0], e - o * 0.01 - [0, 0.002, 0]])
        vis = finish(b, 'visor', P, one(b, 55, 'head'), C_DARK if u else C_HAT, LEATHER if u else CLOTH, O_HAT, lo=(2, 2), wrap=False, centre=P[[0, 4]].mean(0)[None])
        out = [crown, vis]
        if u:
            lift = lambda f: lambda q: brim(27, 13, 0)(q) + f
            out.append(band(b, h, 'capband', lift(0.3), lift(0.02), 0.013, 0.004, C_ACCENT, CLOTH))
        return out
    if kind == 'shawl':
        return []
    raise ValueError(kind)


def band(b, h, name, top, bottom, ease, thick, slot, mat, cols=24):
    """Band around a hat between two elevation curves."""
    az = np.arange(cols) / cols * 2 * np.pi - np.pi
    t = np.array([0, 0.03, 0.25, 0.5, 0.75, 0.97, 1.0])
    k = np.array([0.0, 0.6, 1.0, 1.08, 1.0, 0.6, 0.0])
    P = []
    for q, m in zip(t, k):
        e = top(az) + (bottom(az) - top(az)) * q
        D = np.stack([np.sin(az) * np.cos(e), np.sin(e), np.cos(az) * np.cos(e)], 1)
        r = gaussian_filter1d(h.radius(D, 0.16), 1.0, mode='wrap')
        r = (r + r[(-np.arange(cols)) % cols]) / 2
        P.append(h.c + D * (r + ease + thick * m)[:, None])
    P = np.array(P)
    uv = np.stack([np.repeat((az * 0.1)[None], 7, 0), np.repeat(t[:, None] * 0.09, cols, 1)], 2).reshape(-1, 2)
    return finish(b, name, P, one(b, 7 * cols, 'head'), slot, mat, O_HAT, lo=(3, 2), uv=uv, centre=h.c)


def hood_up(b, h, d, R, name, slot, mat, opt, ease=0.02, open_=66, fur=False, soft=0.0):
    """Hood or headscarf: loops around the axis of the face, from the opening to the back, with a skirt to the shoulders."""
    cols, rows = 22, 9
    ph = np.radians(np.linspace(-146, 146, cols))
    ax = np.array([0, 0.12, 1.0])
    ax /= np.linalg.norm(ax)
    upv = np.cross([1.0, 0, 0], ax) * -1
    P = np.zeros((rows, cols, 3))
    for i in range(rows):
        front = open_ - 25 * np.cos(ph / 2) ** 4
        psi = np.radians(front + (176 - front) * (i / (rows - 1)) ** 0.9)[:, None]
        D = np.cos(psi) * ax + np.sin(psi) * (np.sin(ph)[:, None] * [1, 0, 0] + np.cos(ph)[:, None] * upv)
        r = h.radius(D, 0.2)
        r = gaussian_filter1d((r + r[::-1]) / 2, 1.2, mode='nearest')
        low = smooth(105, 146, np.abs(np.degrees(ph)))
        rr = r + ease + soft * np.sin(ph * 5 + i) * 0.5
        P[i] = h.c + D * rr[:, None]
        # Lower corners run down to the collar.
        P[i, :, 1] = P[i, :, 1] * (1 - low) + (d['top'] + 0.035 - 0.02 * i / rows) * low
    P = np.concatenate([[h.c + (P[0] - h.c) * 0.93], P])
    w = one(b, (rows + 1) * cols, 'head')
    low = np.clip((h.c[1] - 0.07 - P.reshape(-1, 3)[:, 1]) / 0.09, 0, 1)
    w *= (1 - low * 0.8)[:, None]
    w[:, b.base.fine.index('spine01')] = low * 0.8
    out = [finish(b, name, P, w, slot, mat, opt, lo=(3, 3), wrap=False, centre=h.c)]
    if fur:
        q = P[1]
        n = q - h.c
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        t = np.arange(6) / 6 * 2 * np.pi
        F = np.array([[q[j] + (n[j] * np.cos(a) + ax * np.sin(a)) * 0.022 for a in t] for j in range(cols)])
        fw = np.repeat(w.reshape(rows + 1, cols, -1)[1], 6, 0)
        out.append(finish(b, name + 'fur', F, fw, C_TRIM, FUR, opt, lo=(3, 2)))
    return out


def box(b, name, c, size, R, w, slot, mat, opt, r=0.25, uvk=1.0, rows=5):
    """Rounded box: superellipse sections along its height."""
    t = np.arange(12) / 12 * 2 * np.pi
    s = lambda q, p: np.sign(q) * np.abs(q) ** p
    hs = np.concatenate([[-1, -0.96], np.linspace(-0.85, 0.85, rows - 2), [0.96, 1]])
    k = np.concatenate([[0.0, 0.88], np.ones(rows - 2), [0.88, 0.0]])
    P = np.array([[np.array([s(np.sin(a), r * 2) * size[0] / 2 * m, h * size[1] / 2, s(np.cos(a), r * 2) * size[2] / 2 * m]) for a in t] for h, m in zip(hs, k)])
    P = P @ np.asarray(R).T + c
    if callable(w):
        w = w(P.reshape(-1, 3))
    return finish(b, name, P, w, slot, mat, opt, lo=(2, 3), centre=np.asarray(c))


def strap(b, name, line, side, width, thick, w, slot, mat, opt):
    line, side = np.array(line), np.array(side)
    tang = np.gradient(line, axis=0)
    nrm = np.cross(tang, side)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    P = np.array([[line[i] + side[i] * u * width / 2 + nrm[i] * q for u, q in ((-1, thick / 2), (1, thick / 2), (1, -thick / 2), (-1, -thick / 2))] for i in range(len(line))])
    if callable(w):
        w = w(P.reshape(-1, 3))
    return finish(b, name, P, w, slot, mat, opt, lo=(3, 1), keep=(len(line) // 2,))


def on_coat(d, R, th, y, off):
    """Point on the surface of the coat."""
    ys = d['ys']
    r = [np.interp(y, ys[::-1], R[::-1, j]) for j in range(COLS)]
    q = np.interp(th, d['th'], r, period=2 * np.pi) + off
    return np.array([d['c'][0] + np.sin(th) * q, y, d['c'][1] + np.cos(th) * q])


def backpack(b, d, R):
    # The straps start 0.13 below the shoulders and go 0.03 into the pack, which is 0.42 high.
    y = d['top'] - 0.13 + 0.03 - 0.21
    back = on_coat(d, R, np.pi, y, 0)
    out = [box(b, 'pack', back - [0, 0, 0.055], (0.29, 0.42, 0.15), np.eye(3), lambda p: np.repeat(b.near(np.array([back]), b.trunk > 0.7, 20), len(p), 0), C_BAG, NYLON, O_PACK, r=0.32, rows=6),
           box(b, 'pocket', back - [0, 0.085, 0.135], (0.23, 0.2, 0.05), np.eye(3), lambda p: np.repeat(b.near(np.array([back]), b.trunk > 0.7, 20), len(p), 0), C_BAG, NYLON, O_PACK, r=0.3, rows=4)]
    top = d['top']
    for s, k in (('L', 1), ('R', -1)):
        # Over the shoulder, down the chest and back under the arm.
        a = [(np.pi - 0.42, top - 0.13), (np.pi - 0.62, top - 0.07), (np.pi - 0.95, top - 0.036), (np.pi / 2, top - 0.028), (0.95, top - 0.05), (0.7, top - 0.1), (0.62, top - 0.17), (0.66, top - 0.24), (0.85, top - 0.31), (1.25, top - 0.355), (1.9, top - 0.38), (2.5, top - 0.39)]
        ln = [on_coat(d, R, k * t, q, 0.007) for t, q in a]
        sd = []
        for i, (t, q) in enumerate(a):
            tan = np.array(ln[min(i + 1, len(a) - 1)]) - ln[max(i - 1, 0)]
            m = on_coat(d, R, k * t, q, 0.05) - on_coat(d, R, k * t, q, 0) + np.array([0, 0.05 * smooth(top - 0.12, top - 0.03, q), 0])
            x = np.cross(tan, m)
            sd.append(x / np.linalg.norm(x))
        out.append(strap(b, 'strap' + s, ln, sd, 0.05, 0.009, lambda p: b.near(p, (b.trunk > 0.5) & (sum(b.arm.values()) < 0.3), 14), C_BAG, NYLON, O_PACK))
    return out


def hand_frame(b, s):
    wr, i1, p1, mt = b.J(f'wrist.{s}'), b.J(f'finger2-1.{s}'), b.J(f'finger5-1.{s}'), b.J(f'finger3-1.{s}')
    along = (mt - wr) / np.linalg.norm(mt - wr)
    palm = np.cross(p1 - wr, i1 - wr) * (1 if s == 'L' else -1)
    palm /= np.linalg.norm(palm)
    return wr, mt, along, palm, np.cross(along, palm)


def phone(b):
    wr, mt, al, palm, sd = hand_frame(b, 'R')
    c = mt + al * 0.03 + palm * 0.026
    M = np.stack([sd, al, palm], 1)
    w = one(b, 12 * 7, 'wrist.R')
    p = box(b, 'phone', c, (0.074, 0.155, 0.009), M, w, C_DARK, PLASTIC, O_PHONE, r=0.12, rows=5)
    face = ((p.v - c) @ palm) > 0.003
    p.tag[face, 1] = SCREEN
    q = (p.v - c)
    p.uv = np.stack([q @ sd / 0.074 + 0.5, q @ al / 0.155 + 0.5], 1)
    return [p]


def tote(b, size=(0.12, 0.27, 0.33)):
    """Bag carried in the left hand; the game keeps it upright."""
    wr, mt, al, palm, sd = hand_frame(b, 'L')
    g = mt + palm * 0.022 + al * 0.012
    drop = 0.13
    c = g - [0, drop + size[1] / 2, 0]
    n = 12 * 7
    out = [box(b, 'tote', c, size, np.eye(3), one(b, n, 'wrist.L'), C_BAG, LEATHER, O_BAG, r=0.22, rows=5)]
    t = np.linspace(0, np.pi, 9)
    line = [g + [0, -drop * (1 - np.sin(a) ** 0.7), -np.cos(a) * size[2] * 0.3 * (1 - 0.75 * np.sin(a) ** 2)] for a in t]
    out.append(strap(b, 'handle', line, [[1, 0, 0]] * 9, 0.016, 0.01, one(b, 36, 'wrist.L'), C_BAG, LEATHER, O_BAG))
    return out
