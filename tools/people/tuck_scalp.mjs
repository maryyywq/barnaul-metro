/**
 * Pull the scalp under the hair in src/data/people/people.bin, so that no skin shows between the strands, and the straps of
 * backpacks under long hair; hang the backpacks on their straps.
 * Run it once after build_people.py:  node tools/people/tuck_scalp.mjs [file]
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

const file = process.argv[2] ?? new URL('../../src/data/people/people.bin', import.meta.url).pathname;
/** Metres: how far under the hair the skin has to lie, how thick a wrong layer of skin may be (near the ears and above them) and how deep a point may go in all. */
const GAP = 0.0028, DEEP = 0.0072, CROWN = 0.024, MOST = 0.03, UNIT = 1e-4;
/** Metres that a strap may lie over the hair, and that it goes into the backpack. */
const STRAP = 0.03;
/** How far a strap may be raised to lie on the coat. */
const LIFT = 0.02;
/** The colour slot of the hair, see Col in src/people/Crowd.ts. */
const HAIR = 6, PASSES = 3;

const raw = Buffer.from(zlib.inflateRawSync(fs.readFileSync(file))), size = raw.readUInt32LE(0), list = JSON.parse(raw.subarray(4, 4 + size).toString()), data = raw.subarray(4 + size);
/** Numbers are stored as differences along the vertices, component by component, low bytes before high bytes. */
function read16(at, n, c, unsigned = false) {
  const out = new Int32Array(n * c), len = n * c;
  for (let j = 0; j < c; j++) for (let i = 0, v = 0; i < n; i++) { const q = at + j * n + i; v = (v + (data[q] | (data[q + len] << 8))) & 0xffff; out[i * c + j] = unsigned || v < 0x8000 ? v : v - 0x10000; }
  return out;
}
function write16(at, n, c, values) {
  const len = n * c;
  for (let j = 0; j < c; j++) for (let i = 0, last = 0; i < n; i++) { const v = values[i * c + j] & 0xffff, d = (v - last) & 0xffff, q = at + j * n + i; data[q] = d & 255; data[q + len] = d >> 8; last = v; }
}
function read8(at, n, c) {
  const out = new Int8Array(n * c); for (let j = 0; j < c; j++) for (let i = 0, v = 0; i < n; i++) { v = (v + data[at + j * n + i]) & 255; out[i * c + j] = v; } return out;
}
function write8(at, n, c, values) {
  for (let j = 0; j < c; j++) for (let i = 0, last = 0; i < n; i++) { const v = values[i * c + j] & 255; data[at + j * n + i] = (v - last) & 255; last = v; }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Distance along a ray to the nearest triangle, or max. */
function hit(o, d, tris, max) {
  for (const [a, e1, e2] of tris) {
    const p = cross(d, e2), det = dot(e1, p); if (Math.abs(det) < 1e-13) continue;
    const t = sub(o, a), u = dot(t, p) / det; if (u < 0 || u > 1) continue; const q = cross(t, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) continue;
    const r = dot(e2, q) / det; if (r >= 0 && r < max) max = r;
  }
  return max;
}

for (const person of list) {
  const tris = []; let floor = Infinity;
  for (const p of person.parts) if (p.k.startsWith('hair')) { const v = read16(p.v, p.n, 3), ix = read16(p.i, p.f, 3, true), at = (i) => [v[i * 3] * UNIT, v[i * 3 + 1] * UNIT, v[i * 3 + 2] * UNIT]; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [at(ix[i]), at(ix[i + 1]), at(ix[i + 2])]; tris.push([a, sub(b, a), sub(c, a)]); floor = Math.min(floor, a[1], b[1], c[1]); } }
  const head = person.parts.find((p) => p.k === 'head'); if (!tris.length || !head) continue;
  // The tops of the ears end below this height; higher up any skin over the hair is wrong.
  const eye = person.parts.find((p) => p.k === 'eyeL'), ey = read16(eye.v, eye.n, 3); let crown = 0; for (let i = 0; i < eye.n; i++) crown += (ey[i * 3 + 1] * UNIT) / eye.n; crown += 0.028;
  const v = read16(head.v, head.n, 3), m = read8(head.m, head.n, 3), tag = read8(head.t, head.n, 3), ix = read16(head.i, head.f, 3, true), moved = new Set(); let under = new Set();
  // A point only goes inwards along its own normal, counted from where it was: it can never come out of the head.
  const first = v.slice(), depth = new Float64Array(head.n), N = (i) => { const l = Math.hypot(m[i * 3], m[i * 3 + 1], m[i * 3 + 2]) || 1; return [m[i * 3] / l, m[i * 3 + 1] / l, m[i * 3 + 2] / l]; };
  const sink = (i, d) => { const n = N(i); depth[i] = Math.min(MOST, depth[i] + d); for (let k = 0; k < 3; k++) v[i * 3 + k] = Math.round(first[i * 3 + k] - (n[k] * depth[i]) / UNIT); moved.add(i); };
  for (let pass = 0; pass < PASSES; pass++) for (let i = 0; i < head.n; i++) {
    const o = [v[i * 3] * UNIT, v[i * 3 + 1] * UNIT, v[i * 3 + 2] * UNIT], n = N(i); if (o[1] < floor) continue;
    const high = o[1] > crown, deep = high ? CROWN : DEEP, below = hit(o, [-n[0], -n[1], -n[2]], tris, deep), over = hit(o, n, tris, 0.05), push = below < deep && below < over ? below + GAP : over < GAP ? GAP - over : 0; if (high && (below < deep || over < 0.012)) under.add(i); if (push < UNIT) continue;
    sink(i, push);
  }
  // The points are fine now, but a flat piece of skin may still cut through a flat piece of hair: look at its middle and its edges too.
  const P = (q) => [v[q * 3] * UNIT, v[q * 3 + 1] * UNIT, v[q * 3 + 2] * UNIT];
  for (let pass = 0; pass < PASSES; pass++) for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!t.every((q) => under.has(q))) continue; const a = P(t[0]), b = P(t[1]), c = P(t[2]), f = cross(sub(b, a), sub(c, a)), l = Math.hypot(...f); if (l < 1e-12) continue; const side = t.map(N).reduce((q, w) => q + dot(f, w), 0) < 0 ? -1 : 1, n = f.map((q) => (q * side) / l); let push = 0;
    for (const [x, y, z] of [[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) { const o = [0, 1, 2].map((k) => (a[k] * x + b[k] * y + c[k] * z) / (x + y + z)), below = hit(o, n.map((q) => -q), tris, CROWN); if (below < CROWN && below < hit(o, n, tris, 0.05)) push = Math.max(push, below + GAP / 2); }
    if (push > 0) for (const q of t) sink(q, push);
  }
  // What may still show between two flat pieces of hair takes the colour of the hair, but not near the hairline, where the hair is see-through.
  for (let ring = 0; ring < 3; ring++) { const edge = new Set(); for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!t.every((q) => under.has(q))) for (const q of t) edge.add(q); } under = new Set([...under].filter((q) => !edge.has(q))); }
  for (const i of under) tag[i * 3] = HAIR;
  write16(head.v, head.n, 3, v); write8(head.t, head.n, 3, tag); console.log(person.name, moved.size, 'points,', (Math.max(...depth) * 1000).toFixed(1), 'mm at most,', under.size, 'coloured');
  // A backpack hangs from its straps: lift it until they reach it, and keep it against the back.
  const strap = person.parts.find((p) => p.k === 'strapL'), sack = person.parts.find((p) => p.k === 'pack'), coat = person.parts.find((p) => p.k === 'coat');
  if (strap && sack && coat) {
    const b = read16(sack.v, sack.n, 3), cv = read16(coat.v, coat.n, 3), ci = read16(coat.i, coat.f, 3, true), C = (i) => [cv[i * 3] * UNIT, cv[i * 3 + 1] * UNIT, cv[i * 3 + 2] * UNIT], cloth = [];
    for (let i = 0; i < ci.length; i += 3) { const [q, e, f] = [C(ci[i]), C(ci[i + 1]), C(ci[i + 2])]; cloth.push([q, sub(e, q), sub(f, q)]); }
    // The straps lie on the cloth and never cut into it: every ring of five points rises as far as the coat needs, in between the rings too.
    for (const p of person.parts) if (p.k.startsWith('strap')) {
      const w = read16(p.v, p.n, 3), W = (i) => [w[i * 3] * UNIT, w[i * 3 + 1] * UNIT, w[i * 3 + 2] * UNIT], rings = p.n / 5, up = [], out = [], mix = (a, b, k) => a.map((q, j) => q + (b[j] - q) * k);
      for (let r = 0; r < rings; r++) { const [a, b, c, d] = [0, 1, 2, 3].map((k) => W(r * 5 + k)), o = [0, 1, 2].map((k) => c[k] - b[k] + d[k] - a[k]), l = Math.hypot(...o); out.push(o.map((q) => q / l)); up.push(0); }
      for (let r = 0; r < rings; r++) for (const k of r < rings - 1 ? [0, 0.25, 0.5, 0.75] : [0]) for (const across of [0, 0.25, 0.5, 0.75, 1]) {
        const e = Math.min(r + 1, rings - 1), o = mix(out[r], out[e], k), q = mix(mix(W(r * 5), W(r * 5 + 1), across), mix(W(e * 5), W(e * 5 + 1), across), k), t = hit(q.map((x, j) => x + o[j] * 0.05), o.map((x) => -x), cloth, 0.08), need = Math.min(LIFT, 0.05 - t + 0.001);
        if (t < 0.08 && need > 0) { up[r] = Math.max(up[r], need); if (k) up[e] = Math.max(up[e], need); }
      }
      for (let r = 0; r < rings; r++) for (let i = r * 5; i < r * 5 + 5; i++) for (let k = 0; k < 3; k++) w[i * 3 + k] += Math.round((out[r][k] * up[r]) / UNIT);
      write16(p.v, p.n, 3, w); console.log(person.name, p.k, 'raised by', up.map((q) => (q * 1000).toFixed(0)).join(' '), 'mm');
    }
    const w = read16(strap.v, strap.n, 3); let end = 0, top = -Infinity, low = Infinity; for (let i = 0; i < 4; i++) end += (w[i * 3 + 1] * UNIT) / 4; for (let i = 0; i < sack.n; i++) { top = Math.max(top, b[i * 3 + 1] * UNIT); low = Math.min(low, b[i * 3 + 1] * UNIT); }
    const lift = end + STRAP - top, mid = (top + low) / 2, back = (y) => hit([0, y, -1], [0, 0, 1], cloth, 2) - 1, dy = Math.round(lift / UNIT), dz = Math.round((back(mid + lift) - back(mid)) / UNIT);
    if (dy > 0) { for (const p of person.parts) if (p.k === 'pack' || p.k === 'pocket') { const q = read16(p.v, p.n, 3); for (let i = 0; i < p.n; i++) { q[i * 3 + 1] += dy; q[i * 3 + 2] += dz; } write16(p.v, p.n, 3, q); } console.log(person.name, 'backpack', dy / 10, 'mm up,', dz / 10, 'mm forward'); }
  }
  // Behind the back the straps of a backpack go under long hair, towards the body.
  for (const p of person.parts) if (p.k.startsWith('strap')) {
    const w = read16(p.v, p.n, 3); let n = 0;
    for (let i = 0; i < p.n; i++) { const o = [w[i * 3] * UNIT, w[i * 3 + 1] * UNIT, w[i * 3 + 2] * UNIT], d = o[2] < 0 ? hit(o, [0, 0, 1], tris, STRAP) : STRAP; if (d < STRAP) { w[i * 3 + 2] += Math.round((d + GAP * 2) / UNIT); n++; } }
    if (n) { write16(p.v, p.n, 3, w); console.log(person.name, p.k, n, 'points under the hair'); }
  }
}
fs.writeFileSync(file, zlib.deflateRawSync(raw, { level: 9 }));
