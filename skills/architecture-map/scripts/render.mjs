#!/usr/bin/env node
// architecture-map renderer: architecture.json -> one self-contained HTML page.
// No dependencies. The script itself never touches the network. Usage: node render.mjs <spec.json> <out.html> [--check]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const [specPath, outPath] = args.filter(a => !a.startsWith('--'));
if (!specPath || (!outPath && !checkOnly)) {
  console.error('Usage: node render.mjs <architecture.json> <out.html> [--check]');
  process.exit(2);
}

let raw, spec;
try { raw = readFileSync(specPath, 'utf8'); spec = JSON.parse(raw); }
catch (e) { console.error(`Cannot read ${specPath}: ${e.message}`); process.exit(2); }

const errors = [], warnings = [];
const STATUS = { live: 'live', code: 'in code', pending: 'needs setup', planned: 'planned' };
const arr = v => Array.isArray(v) ? v : v == null ? [] : [v];

/* ---------- 1. Validate ---------- */

// Values that look like credentials. The page lists names only, so any hit stops the build.
const SECRET_PATTERNS = [
  [/\b[srp]k_(live|test)_[A-Za-z0-9]{10,}/, 'Stripe key'], [/\bwhsec_[A-Za-z0-9+/=]{16,}/, 'Stripe webhook secret'],
  [/\b(AKIA|ASIA)[A-Z0-9]{16}\b/, 'AWS access key ID'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{30,}/, 'GitHub token'], [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/\bsk-[A-Za-z0-9_-]{20,}/, 'AI provider key'], [/\bAIza[A-Za-z0-9_-]{30,}/, 'Google API key'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./, 'JWT'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"]+:[^\s@/"]+@/i, 'URL containing a password'],
];
for (const [re, what] of SECRET_PATTERNS) {
  const m = raw.match(re);
  if (m) errors.push(`Possible ${what} in the spec (starts "${m[0].slice(0, 6)}…"). List the setting's name only, never its value.`);
}

if (!spec.title) errors.push('"title" is missing.');
if (!arr(spec.columns).length) errors.push('"columns" is empty: the map needs at least one column.');

const boxes = new Map();
const columns = arr(spec.columns).map((c, ci) => ({
  label: c.label || '',
  items: arr(c.items).map(it => it.zone
    ? { zone: it.zone, boxes: arr(it.boxes).map(b => reg(b, ci)) }
    : { boxes: [reg(it, ci)] }),
}));
function reg(b, col) {
  const box = { ...b, col };
  if (!b.id) errors.push(`A box ("${b.title || '?'}") has no "id".`);
  else if (boxes.has(b.id)) errors.push(`Duplicate box id "${b.id}".`);
  if (!b.title) errors.push(`Box "${b.id}" has no "title".`);
  checkStatus(b.status, `box "${b.id}"`);
  boxes.set(b.id, box);
  return box;
}
function checkStatus(s, where) {
  if (s && !STATUS[s]) errors.push(`Unknown status "${s}" on ${where}. Use: ${Object.keys(STATUS).join(', ')}.`);
}
const edges = arr(spec.edges).map((e, i) => ({ ...e, i }));
for (const e of edges) {
  for (const k of ['from', 'to']) if (!boxes.has(e[k])) errors.push(`Arrow ${e.i + 1} ("${e.label || ''}"): "${k}" is "${e[k]}", which is not a box id.`);
  if (e.from === e.to) errors.push(`Arrow ${e.i + 1} goes from "${e.from}" to itself.`);
  checkStatus(e.status, `arrow ${e.i + 1}`);
  if (!e.label) warnings.push(`Arrow ${e.from} → ${e.to} has no label.`);
  else if (e.label.length > 42) warnings.push(`Arrow label "${e.label}" is long; aim for 2 to 5 words.`);
}
arr(spec.inventory).forEach(r => checkStatus(r.status, `inventory row "${r.role}"`));
arr(spec.config).forEach(g => arr(g.items).forEach(s => {
  if (s.state && !['set', 'needed', 'optional', 'unknown'].includes(s.state)) errors.push(`Unknown state "${s.state}" on setting "${s.name}". Use: set, needed, optional, unknown.`);
}));

// Flows: a step's "via" lists the arrows it travels along ("from>to"); "at" lists boxes it happens inside.
const flows = arr(spec.flows).map((f, fi) => {
  if (!f.title) errors.push(`Flow ${fi + 1} has no "title".`);
  const fl = { ...f, key: 'flow-' + (String(f.pill || f.title || fi).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fi), arrows: new Map(), boxes: new Set() };
  fl.steps = arr(f.steps).map((st, si) => {
    const step = typeof st === 'string' ? { detail: st } : st;
    for (const v of arr(step.via)) {
      const [a, b] = String(v).split('>').map(t => t.trim());
      const e = edges.find(q => q.from === a && q.to === b) || edges.find(q => q.from === b && q.to === a);
      if (!e) { errors.push(`Flow "${f.title}", step ${si + 1}: no arrow between "${a}" and "${b}".`); continue; }
      fl.arrows.set(e.i, [...(fl.arrows.get(e.i) || []), si + 1]); fl.boxes.add(e.from).add(e.to);
    }
    for (const b of arr(step.at)) boxes.has(b) ? fl.boxes.add(b) : errors.push(`Flow "${f.title}", step ${si + 1}: "at" names "${b}", which is not a box id.`);
    return step;
  });
  return fl;
});
const lit = flows.filter(f => f.boxes.size);
if (new Set(flows.map(f => f.key)).size !== flows.length) errors.push('Two flows share the same name. Give each its own "pill" or "title".');
if (errors.length) fail();
if (flows.length && !lit.length) warnings.push('No flow step has "via", so the map gets no flow buttons.');
for (const f of lit) if (lit.length !== flows.length || f.arrows.size === 0) { if (!f.arrows.size) warnings.push(`Flow "${f.title}" lights up no arrows.`); }
if (lit.length > 7) warnings.push(`${lit.length} flows is a lot of buttons; keep the 3 to 6 that matter most.`);
for (const b of boxes.values()) if (!edges.some(e => e.from === b.id || e.to === b.id)) warnings.push(`Box "${b.id}" has no arrows. Connect it or move it to the inventory only.`);
if (boxes.size > 18) warnings.push(`${boxes.size} boxes is a lot for one map. Fold minor ones into "lines" of a parent box.`);
if (columns.length > 5) warnings.push(`${columns.length} columns makes a very wide map; 3 to 5 reads best.`);

function fail() { errors.forEach(e => console.error('ERROR  ' + e)); process.exit(1); }

/* ---------- 2. Measure boxes (everything snaps to a 10px grid) ---------- */

const G = 10, up = n => Math.ceil(n / G) * G;
const W = { t: 13.5 * 0.585, d: 11.5 * 0.535, m: 11.5 * 0.605, lbl: 11 * 0.55, z: 11 * 0.675 };
const plain = s => String(s ?? '').replace(/`|\*\*/g, '');
const tw = (s, k) => [...plain(s)].reduce((n, ch) => n + (ch.codePointAt(0) > 0x2e80 ? 1.8 : 1), 0) * W[k];
function wrap(s, k, max) {
  const out = []; let cur = '';
  for (let word of plain(s).split(/\s+/)) {
    while (tw(word, k) > max) {           // one unbreakable word: split it
      if (cur) { out.push(cur); cur = ''; }
      const n = Math.max(1, Math.floor(max / W[k])); out.push(word.slice(0, n)); word = word.slice(n);
    }
    const next = cur ? cur + ' ' + word : word;
    if (tw(next, k) > max && cur) { out.push(cur); cur = word; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}
const MAXW = 340, PAD = 16;
const routesOf = b => arr(b.routes);
function wish(b) {
  const inner = arr(b.inner);
  const pathW = Math.max(0, ...routesOf(b).map(r => tw(r.path, 'm')));
  return Math.max(150, tw(b.title, 't'), tw(b.address, 'm'), ...arr(b.lines).map(l => tw(l, 'd')),
    ...routesOf(b).map(r => pathW + 16 + tw(r.does, 'd')),
    inner.length ? Math.min(2, inner.length) * Math.max(...inner.map(n => Math.min(150, Math.max(tw(n.title, 'd'), tw(n.address, 'm'), ...arr(n.lines).map(l => tw(l, 'd'))) + 24))) + 10 : 0) + PAD * 2;
}
function layoutBox(b, w) {
  const t = [], inside = w - PAD * 2; let y = 8;
  const put = (s, cls, k, lh, x = PAD, max = inside) => { for (const l of wrap(s, k, max)) { y += lh; t.push({ x, y, cls, s: l }); } };
  put(b.title, 't' + (b.main ? ' accent' : '') + (b.status === 'planned' ? ' planned-text' : ''), 't', 18);
  if (b.address) { y += 2; put(b.address, 'm', 'm', 17); }
  if (arr(b.lines).length) { y += 2; arr(b.lines).forEach(l => put(l, 'd', 'd', 17)); }
  if (routesOf(b).length) {
    y += 6;
    const pw = Math.min(inside * 0.55, Math.max(...routesOf(b).map(r => tw(r.path, 'm'))));
    for (const r of routesOf(b)) {
      const L = wrap(r.path, 'm', pw), R = wrap(r.does || '', 'd', inside - pw - 14);
      for (let i = 0; i < Math.max(L.length, R.length); i++) {
        y += i ? 15 : 20;
        if (L[i]) t.push({ x: PAD, y, cls: 'm', s: L[i] });
        if (R[i]) t.push({ x: PAD + pw + 14, y, cls: 'd', s: R[i] });
      }
    }
  }
  const inn = []; const inner = arr(b.inner);
  if (inner.length) {
    y += 14;
    for (let i = 0; i < inner.length; i += 2) {
      const pair = inner.slice(i, i + 2), iw = (inside - (pair.length - 1) * 10) / pair.length;
      let h = 0;
      const made = pair.map((n, j) => {
        const x = PAD + j * (iw + 10); let yy = 5; const tt = [];
        const p = (s, cls, k) => { for (const l of wrap(s, k, iw - 24)) { yy += 17; tt.push({ x: x + 12, y: y + yy, cls, s: l }); } };
        p(n.title, 'd strong', 'd'); if (n.address) p(n.address, 'm', 'm'); arr(n.lines).forEach(l => p(l, 'd', 'd'));
        h = Math.max(h, yy + 12); return { x, y, w: iw, tt };
      });
      made.forEach(m => { inn.push({ ...m, h }); t.push(...m.tt); });
      y += h + 10;
    }
    y -= 4;
  }
  return { texts: t, inners: inn, w, h: up(y + 14) };
}

const GAP = 40, ZT = 40, ZP = 20;
for (const c of columns) {
  const hasZone = c.items.some(i => i.zone);
  let inner = up(Math.min(MAXW, Math.max(...c.items.flatMap(i => i.boxes.map(wish)))));
  for (const i of c.items) if (i.zone) inner = Math.max(inner, up(Math.min(MAXW, tw(i.zone, 'z') - 8)));
  c.w = inner + (hasZone ? ZP * 2 : 0);
  for (const it of c.items) {
    const w = it.zone ? c.w - ZP * 2 : c.w;
    let y = it.zone ? ZT : 0;
    it.boxes.forEach((b, i) => { Object.assign(b, layoutBox(b, w)); if (i) y += GAP; b.dy = y; y += b.h; });
    it.h = it.zone ? y + ZP : y;
    it.w = c.w;
  }
  c.h = c.items.reduce((s, i) => s + i.h, 0) + GAP * (c.items.length - 1);
}

/* ---------- 3. Place columns; pull items level with what they connect to ---------- */

const M = 60, TOP = 80;
const linesFor = (s, max) => wrap(s, 'lbl', max);
let x = M;
columns.forEach((c, i) => {
  c.x = x;
  const across = edges.filter(e => { const a = boxes.get(e.from).col, b = boxes.get(e.to).col; return Math.min(a, b) <= i && Math.max(a, b) > i; });
  const lw = Math.max(0, ...across.map(e => Math.max(0, ...linesFor(e.label || '', 105).map(l => tw(l, 'lbl')))));
  x += c.w + (i < columns.length - 1 ? up(Math.min(190, Math.max(100, lw + 40 + across.length * 4))) : 0);
});
const H = Math.max(...columns.map(c => c.h));
for (const c of columns) { let y = TOP + (H - c.h) / 2; for (const it of c.items) { it.y = y; y += it.h + GAP; } }
const setBoxY = () => columns.forEach(c => c.items.forEach(it => it.boxes.forEach(b => { b.x = c.x + (it.zone ? ZP : 0); b.y = it.y + b.dy; })));
setBoxY();
for (let pass = 0; pass < 40; pass++) {
  for (const c of columns) {
    const want = c.items.map(it => {
      const d = [];
      for (const e of edges) for (const b of it.boxes) {
        const o = e.from === b.id ? boxes.get(e.to) : e.to === b.id ? boxes.get(e.from) : null;
        if (o && o.col !== b.col) d.push((o.y + o.h / 2) - (b.y + b.h / 2));
      }
      return it.y + (d.length ? d.reduce((a, v) => a + v, 0) / d.length : 0);
    });
    const f = [], n = c.items.length; let lo = TOP;
    for (let i = 0; i < n; i++) { f[i] = Math.max(want[i], lo); lo = f[i] + c.items[i].h + GAP; }
    let hi = TOP + H;
    for (let i = n - 1; i >= 0; i--) { f[i] = Math.min(f[i], hi - c.items[i].h); hi = f[i] - GAP; }
    c.items.forEach((it, i) => { it.y = (it.y + f[i]) / 2; });
  }
  setBoxY();
}
for (const c of columns) { let lo = TOP; for (const it of c.items) { it.y = Math.max(lo, Math.round(it.y / G) * G); lo = it.y + it.h + GAP; } }
setBoxY();

const zones = columns.flatMap(c => c.items.filter(i => i.zone).map(i => ({ x: c.x, y: i.y, w: i.w, h: i.h, label: i.zone })));
const soft = [];          // text that lines should avoid
for (const z of zones) soft.push({ x: z.x + 10, y: z.y + 6, w: Math.min(z.w - 20, tw(z.label, 'z') + 10), h: 20 });
const colLabels = columns.filter(c => c.label && c.items[0] && !c.items[0].zone).map(c => ({ x: c.x, y: c.items[0].y - 12, s: c.label }));
for (const l of colLabels) soft.push({ x: l.x, y: l.y - 12, w: tw(l.s, 'z') + 6, h: 18 });

/* ---------- 4. Route arrows: A* on the grid, avoiding boxes, bends and shared lanes ---------- */

const NX = Math.round((x + M) / G) + 1, NY = Math.round((TOP + H + 100) / G) + 1;
const id = (i, j) => j * NX + i;
const blocked = new Uint8Array(NX * NY), softCost = new Uint8Array(NX * NY);
const each = (r, pad, fn) => {
  for (let j = Math.max(0, Math.ceil((r.y - pad) / G)); j <= Math.min(NY - 1, Math.floor((r.y + r.h + pad) / G)); j++)
    for (let i = Math.max(0, Math.ceil((r.x - pad) / G)); i <= Math.min(NX - 1, Math.floor((r.x + r.w + pad) / G)); i++) fn(id(i, j));
};
const all = [...boxes.values()];
all.forEach(b => each(b, 10, n => { blocked[n] = 1; }));
soft.forEach(r => each(r, 2, n => { softCost[n] = 60; }));
const zoneV = new Set(), zoneH = new Set();
for (const z of zones) {
  for (let j = z.y / G; j <= (z.y + z.h) / G; j++) { zoneV.add(id(z.x / G, j)); zoneV.add(id((z.x + z.w) / G, j)); }
  for (let i = z.x / G; i <= (z.x + z.w) / G; i++) { zoneH.add(id(i, z.y / G)); zoneH.add(id(i, (z.y + z.h) / G)); }
}
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function ports(b) {
  const out = [], cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let y = b.y + 20; y <= b.y + b.h - 20; y += G) { const p = Math.abs(y - cy) * 0.12; out.push({ x: b.x + b.w, y, d: 0, p }, { x: b.x, y, d: 2, p }); }
  for (let xx = b.x + 30; xx <= b.x + b.w - 30; xx += G) { const p = Math.abs(xx - cx) * 0.12 + 14; out.push({ x: xx, y: b.y + b.h, d: 1, p }, { x: xx, y: b.y, d: 3, p }); }
  return out.map(o => ({ ...o, ni: Math.round(o.x / G) + DIR[o.d][0] * 2, nj: Math.round(o.y / G) + DIR[o.d][1] * 2 }))
    .filter(o => o.ni >= 0 && o.nj >= 0 && o.ni < NX && o.nj < NY && !blocked[id(o.ni, o.nj)]);
}
let useH, useV;
function occupy(skip) {
  useH = new Uint8Array(NX * NY); useV = new Uint8Array(NX * NY);
  for (const e of edges) if (e !== skip && e.pts) segs(e.pts).forEach(([a, b]) => {
    const di = Math.sign(b.x - a.x), dj = Math.sign(b.y - a.y); let i = a.x / G, j = a.y / G;
    for (;;) { (di ? useH : useV)[id(i, j)] = 1; if (i === b.x / G && j === b.y / G) break; i += di; j += dj; }
  });
}
const segs = p => p.slice(1).map((q, i) => [p[i], q]);
function stepCost(n, horiz) {
  const same = horiz ? useH : useV, cross = horiz ? useV : useH, s = horiz ? NX : 1;
  let c = 10 + softCost[n];
  if (same[n]) c += 400;
  if (same[n - s] || same[n + s]) c += 25;
  if (cross[n]) c += 45;
  if ((horiz ? zoneH : zoneV).has(n)) c += 40;
  return c;
}
function portCost(p, b) {
  let c = p.p; const horiz = p.d % 2 === 0;
  for (const e of edges) if (e.pts) for (const q of [e.pts[0], e.pts.at(-1)]) {
    const d = horiz ? (q.x === p.x ? Math.abs(q.y - p.y) : 99) : (q.y === p.y ? Math.abs(q.x - p.x) : 99);
    if (d < 10) c += 600; else if (d < 20) c += 120; else if (d < 30) c += 20;
  }
  return c;
}
function route(e) {
  const A = boxes.get(e.from), B = boxes.get(e.to);
  e.pts = null; occupy(e);
  const N = NX * NY, dist = new Float64Array(N * 4).fill(Infinity), prev = new Int32Array(N * 4).fill(-1);
  const goal = new Map(), startAt = new Map();
  for (const p of ports(B)) { const c = portCost(p, B), k = id(p.ni, p.nj) * 4 + ((p.d + 2) % 4); if (!goal.has(k) || goal.get(k).c > c) goal.set(k, { p, c }); }
  const heap = []; // binary heap of [f, state]
  const push = (f, s) => { let i = heap.push([f, s]) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a = 2 * i + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  for (const p of ports(A)) { const c = portCost(p, A), k = id(p.ni, p.nj) * 4 + p.d; if (c < dist[k]) { dist[k] = c; startAt.set(k, p); push(c, k); } }
  let best = null;
  while (heap.length) {
    const [f, s] = pop();
    if (best && f >= best.c) break;
    if (f > dist[s]) continue;
    if (goal.has(s) && (!best || f + goal.get(s).c < best.c)) best = { s, c: f + goal.get(s).c };
    const n = s >> 2, d = s & 3, i = n % NX, j = (n / NX) | 0;
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (d + 2) % 4) continue;
      const a = i + DIR[nd][0], b = j + DIR[nd][1];
      if (a < 1 || b < 1 || a >= NX - 1 || b >= NY - 1) continue;
      const m = id(a, b); if (blocked[m]) continue;
      const c = f + stepCost(m, nd % 2 === 0) + (nd !== d ? 55 : 0), k = m * 4 + nd;
      if (c < dist[k]) { dist[k] = c; prev[k] = s; push(c, k); }
    }
  }
  if (!best) return;
  const nodes = []; let s = best.s;
  for (; s >= 0; s = prev[s]) { nodes.unshift(s); if (prev[s] < 0) break; }
  const a = startAt.get(nodes[0]), z = goal.get(best.s).p;
  const p = [{ x: a.x, y: a.y }, ...nodes.map(k => ({ x: ((k >> 2) % NX) * G, y: (((k >> 2) / NX) | 0) * G })), { x: z.x, y: z.y }];
  e.pts = p.filter((q, i) => !i || i === p.length - 1 || !((p[i - 1].x === q.x && q.x === p[i + 1].x) || (p[i - 1].y === q.y && q.y === p[i + 1].y)));
}
const reach = e => Math.abs(boxes.get(e.from).col - boxes.get(e.to).col);
const order = [...edges].sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0) || reach(a) - reach(b));
for (let pass = 0; pass < 3; pass++) order.forEach(route);
for (const e of edges) if (!e.pts) warnings.push(`Could not route ${e.from} → ${e.to}. Move one of the boxes to another column.`);

/* ---------- 5. Place arrow labels in clear space ---------- */

const hit = (a, b, p = 0) => a.x < b.x + b.w + p && a.x + a.w > b.x - p && a.y < b.y + b.h + p && a.y + a.h > b.y - p;
const segRect = ([a, b]) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
const placed = [];
for (const e of [...edges].filter(e => e.pts && e.label).sort((a, b) => b.label.length - a.label.length)) {
  let best = null; const badged = lit.some(f => f.arrows.has(e.i));   // leave room for its number
  const S = segs(e.pts), total = S.reduce((n, [a, b]) => n + Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 0);
  for (const max of [105, 150, 400]) {
    const lines = linesFor(e.label, max), w = Math.max(...lines.map(l => tw(l, 'lbl'))), h = lines.length * 14;
    let run = 0;
    for (const sg of S) {
      const [a, b] = sg, len = Math.abs(a.x - b.x) + Math.abs(a.y - b.y), hz = a.y === b.y;
      for (let t = 5; t < len; t += 5) {
        const px = a.x + Math.sign(b.x - a.x) * t, py = a.y + Math.sign(b.y - a.y) * t;
        const spots = hz ? [[px - w / 2, py - h - (badged ? 9 : 5), 'middle'], [px - w / 2, py + (badged ? 9 : 5), 'middle']] : [[px + (badged ? 14 : 7), py - h / 2, 'start'], [px - (badged ? 14 : 7) - w, py - h / 2, 'end']];
        spots.forEach(([lx, ly, anchor], side) => {
          const r = { x: lx, y: ly, w, h };
          let c = side * 3 + Math.abs(run + t - total / 2) * 0.04 + (lines.length - 1) * 4 + (hz ? 0 : 6);
          if (hz && w > len + 30) c += 15;
          if (r.x < 4 || r.y < 4) c += 1e5;
          if (all.some(q => hit(r, q, 3))) c += 1e5;
          if (placed.some(q => hit(r, q, 3))) c += 1e5;
          if (soft.some(q => hit(r, q, 2))) c += 2000;
          for (const o of edges) if (o.pts) for (const s2 of segs(o.pts)) if (hit(r, segRect(s2), 2)) c += o === e ? 300 : 500;
          for (const z of zones) for (const zx of [z.x, z.x + z.w]) if (r.x < zx && r.x + w > zx && r.y < z.y + z.h && r.y + h > z.y) c += 40;
          for (const z of zones) for (const zy of [z.y, z.y + z.h]) if (r.y < zy && r.y + h > zy && r.x < z.x + z.w && r.x + w > z.x) c += 40;
          if (!best || c < best.c) best = { c, ...r, lines, anchor, e };
        });
      }
      run += len;
    }
  }
  if (best.c >= 1e5) warnings.push(`No clear space for the label "${e.label}". Shorten it, or merge arrows.`);
  else if (best.c >= 300) warnings.push(`Label "${e.label}" sits on a line. Check the picture; shortening it usually helps.`);
  placed.push(best); e.lab = best;
}

// One number badge per arrow, used when a flow is highlighted. Same clear-space test.
const badges = [];
for (const e of edges) if (e.pts && lit.some(f => f.arrows.has(e.i))) {
  const n = Math.max(...lit.map(f => (f.arrows.get(e.i) || []).join(', ').length)), w = Math.max(20, n * 6.5 + 10), h = 20;
  let best = null, run = 0; const S = segs(e.pts), total = S.reduce((q, [a, b]) => q + Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 0);
  for (const [a, b] of S) {
    const len = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    for (let t = 0; t <= len; t += 5) {
      const px = a.x + Math.sign(b.x - a.x) * t, py = a.y + Math.sign(b.y - a.y) * t, r = { x: px - w / 2, y: py - h / 2, w, h };
      let c = Math.abs(run + t - total * 0.4) * 0.1;
      if (total - run - t < 22) c += 60;                       // keep the arrowhead visible
      if (all.some(q => hit(r, q, 1))) c += 400;
      if (badges.some(q => hit(r, q, 2))) c += 900;
      if (placed.some(q => hit(r, q))) c += 200;
      for (const o of edges) if (o !== e && o.pts && segs(o.pts).some(q => hit(r, segRect(q)))) c += 80;
      if (!best || c < best.c) best = { c, ...r, cx: px, cy: py };
    }
    run += len;
  }
  badges.push({ ...best, e });
}

/* ---------- 6. Write HTML ---------- */

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
const kind = o => o.status === 'pending' ? 'pending' : o.status === 'planned' ? 'planned' : o.main ? 'main' : '';
const text = (t, dx, dy) => `<text class="${t.cls}" x="${+(dx + t.x).toFixed(1)}" y="${dy + t.y}">${esc(t.s)}</text>`;

const pathD = pts => pts.map((p, i) => {      // rounded corners
  if (!i) return `M${p.x},${p.y}`;
  const n = pts[i + 1]; if (!n) return `L${p.x},${p.y}`;
  const q = pts[i - 1], r = Math.min(8, Math.hypot(p.x - q.x, p.y - q.y) / 2, Math.hypot(n.x - p.x, n.y - p.y) / 2);
  const u = (a) => `${p.x + Math.sign(a.x - p.x) * r},${p.y + Math.sign(a.y - p.y) * r}`;
  return `L${u(q)} Q${p.x},${p.y} ${u(n)}`;
}).join(' ');

const ex = [...all, ...zones, ...soft, ...placed, ...edges.filter(e => e.pts).flatMap(e => segs(e.pts).map(segRect))];
const vx = Math.floor(Math.min(...ex.map(r => r.x)) - 14), vy = Math.floor(Math.min(...ex.map(r => r.y)) - 14);
const vw = Math.ceil(Math.max(...ex.map(r => r.x + r.w)) + 14 - vx), vh = Math.ceil(Math.max(...ex.map(r => r.y + r.h)) + 14 - vy);

const alt = spec.alt || `Architecture map of ${spec.title}. ` + edges.map(e => `${boxes.get(e.from).title} to ${boxes.get(e.to).title}${e.label ? ': ' + e.label : ''}`).join('; ') + '.';
const svg = `<svg class="map" viewBox="${vx} ${vy} ${vw} ${vh}" style="min-width:${Math.round(vw * 0.78)}px" role="img" aria-label="${esc(alt)}">
<defs>${['', 'main', 'pending', 'planned'].map(k => `<marker id="ah${k && '-' + k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ah ${k}" d="M0,0 L10,5 L0,10 z"/></marker>`).join('')}</defs>
${zones.map(z => `<rect class="zone" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="12"/><text class="zone-label" x="${z.x + 16}" y="${z.y + 22}">${esc(z.label)}</text>`).join('\n')}
${colLabels.map(l => `<text class="zone-label" x="${l.x}" y="${l.y}">${esc(l.s)}</text>`).join('\n')}
${edges.filter(e => e.pts).map(e => `<path class="arrow ${kind(e)}" data-e="${e.i}" d="${pathD(e.pts)}" marker-end="url(#ah${kind(e) && '-' + kind(e)})"${e.both ? ` marker-start="url(#ah${kind(e) && '-' + kind(e)})"` : ''}/>`).join('\n')}
${all.map(b => `<g class="node" data-b="${esc(b.id)}"><rect class="box ${kind(b)}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10"/>${b.inners.map(n => `<rect class="inner" x="${b.x + n.x}" y="${b.y + n.y}" width="${n.w}" height="${n.h}" rx="8"/>`).join('')}${b.texts.map(t => text(t, b.x, b.y)).join('')}</g>`).join('\n')}
${placed.map(l => l.lines.map((s, i) => `<text data-e="${l.e.i}" class="lbl ${kind(l.e)}" text-anchor="${l.anchor}" x="${+(l.anchor === 'middle' ? l.x + l.w / 2 : l.anchor === 'end' ? l.x + l.w : l.x).toFixed(1)}" y="${+(l.y + 11 + i * 14).toFixed(1)}">${esc(s)}</text>`).join('')).join('\n')}
${badges.map(b => `<g class="badge" data-e="${b.e.i}" hidden><rect x="${b.x}" y="${b.y}" width="${b.w}" height="20" rx="10"/><text x="${b.cx}" y="${b.cy + 4}" text-anchor="middle"></text></g>`).join('\n')}
</svg>`;

const things = [...all, ...edges];
const L = spec.legend || {};
const legend = [
  things.some(o => kind(o) === 'main') && ['main', L.main || 'main path'],
  things.some(o => kind(o) === '') && ['', L.normal || 'supporting'],
  things.some(o => kind(o) === 'pending') && ['pending', L.pending || 'built, needs setup'],
  things.some(o => kind(o) === 'planned') && ['planned', L.planned || 'planned, not built yet'],
].filter(Boolean).map(([k, s]) => `<span><i class="sw ${k}"></i>${esc(s)}</span>`).join('');

const chip = (s, label) => `<span class="chip ${s}">${esc(label)}</span>`;
const section = (key, title, intro, body) => `
  <section aria-labelledby="${key}"><h2 id="${key}">${esc(title)}</h2>${intro ? `<p class="lede">${rich(intro)}</p>` : ''}${body}</section>`;
const T = { flows: 'How requests travel', inventory: 'Platform inventory', config: 'Settings and secrets', checks: 'Worth checking', ...spec.headings };
const inv = arr(spec.inventory), hasStatus = inv.some(r => r.status);
const cfgState = { set: ['live', 'set'], needed: ['pending', 'needed'], optional: ['code', 'optional'], unknown: ['planned', 'not checked'] };

let body = `<main>
  <header>
    <span class="eyebrow">${esc(spec.eyebrow || 'System map')}${spec.date ? ' · ' + esc(spec.date) : ''}</span>
    <h1>${esc(spec.title)}</h1>
    ${spec.lede ? `<p class="lede">${rich(spec.lede)}</p>` : ''}
  </header>
  <figure>
    ${lit.length ? `<div class="pills" role="group" aria-label="Highlight a flow on the map" hidden><button type="button" data-f="" aria-pressed="true">${esc(spec.overviewPill || 'Whole system')}</button>${lit.map(f => `<button type="button" data-f="${f.key}" aria-pressed="false">${esc(f.pill || f.title)}</button>`).join('')}</div>` : ''}
    <div class="scroll" tabindex="0" role="region" aria-label="Architecture map, scrolls sideways on small screens">${svg}</div>
    <div class="legend">${legend}</div>
    ${spec.caption ? `<figcaption>${rich(spec.caption)}</figcaption>` : ''}
  </figure>`;
const stepHtml = (st, i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><div>${st.title ? `<strong>${rich(st.title)}</strong>` : ''}${st.detail ? `<span>${rich(st.detail)}</span>` : ''}</div></li>`;
if (flows.length) body += section('flows', T.flows, spec.flowsIntro, `<div class="cards flowcards" aria-live="polite">${flows.map(f => `<article class="card" data-flow="${f.key}"><h3>${rich(f.title)}</h3>${f.summary ? `<p>${rich(f.summary)}</p>` : ''}<ol role="list">${f.steps.map(stepHtml).join('')}</ol></article>`).join('')}</div>`);
arr(spec.sections).forEach((x, i) => {
  const cards = arr(x.cards).length ? `<div class="cards">${x.cards.map(c => `<article class="card">${c.tag ? `<span class="tag">${esc(c.tag)}</span>` : ''}<h3>${rich(c.title)}</h3><p>${rich(c.detail)}</p></article>`).join('')}</div>` : '';
  const table = x.table ? `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(x.title)}"><table><thead><tr>${arr(x.table.head).map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${arr(x.table.rows).map(w => `<tr>${arr(w).map(c => `<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  body += section('section-' + (i + 1), x.title, x.intro, table + cards);
});
if (inv.length) body += section('inventory', T.inventory, spec.inventoryIntro, `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(T.inventory)}"><table><thead><tr><th>Role</th><th>Name / address</th><th>Where it lives</th>${hasStatus ? '<th>Status</th>' : ''}</tr></thead><tbody>${inv.map(r => `<tr><td>${rich(r.role)}</td><td>${rich(r.name)}${r.detail ? `<span class="sub">${rich(r.detail)}</span>` : ''}${arr(r.source).length ? `<span class="src">${arr(r.source).map(esc).join(' · ')}</span>` : ''}</td><td>${rich(r.where)}</td>${hasStatus ? `<td>${r.status ? chip(r.status, STATUS[r.status]) : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`);
if (arr(spec.config).length) body += section('config', T.config, spec.configIntro, `<div class="cards wide">${spec.config.map(g => `<article class="card"><h3>${rich(g.title)}</h3><ul class="keys">${arr(g.items).map(s => { const [c, l] = cfgState[s.state || 'unknown']; return `<li><span><code>${esc(s.name)}</code>${s.use ? `<span class="sub">${rich(s.use)}</span>` : ''}</span>${chip(c, l)}</li>`; }).join('')}</ul></article>`).join('')}</div><p class="foot">Names only. Values are never read into this page.</p>`);
if (arr(spec.checks).length) body += section('checks', T.checks, spec.checksIntro, `<div class="cards wide">${spec.checks.map(c => `<article class="card"><h3>${rich(c.title)}</h3><p>${rich(c.detail)}</p>${arr(c.source).length ? `<span class="src">${arr(c.source).map(esc).join(' · ')}</span>` : ''}</article>`).join('')}</div>`);
if (spec.footer) body += `\n  <p class="foot">${rich(spec.footer)}</p>`;
body += '\n</main>';
if (lit.length) body += `
<script>
{
const FLOWS=${JSON.stringify(Object.fromEntries(lit.map(f => [f.key, { boxes: [...f.boxes], arrows: Object.fromEntries([...f.arrows].map(([k, v]) => [k, v.join(', ')])) }]))).replace(/</g, '\\u003c')};
const $=q=>[...document.querySelectorAll(q)],svg=document.querySelector('svg.map'),box=document.querySelector('.scroll');
document.querySelector('.pills').hidden=false;
const show=(key,move)=>{
  const f=FLOWS[key];
  svg.classList.toggle('focus',!!f);
  $('.pills button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===(f?key:'')));
  $('.node').forEach(n=>n.classList.toggle('on',!!f&&f.boxes.includes(n.dataset.b)));
  $('svg.map [data-e]').forEach(n=>{
    const no=f&&f.arrows[n.dataset.e];
    n.classList.toggle('on',!!no);
    if(n.classList.contains('badge')){n.toggleAttribute('hidden',!no);n.querySelector('text').textContent=no||''}
    if(n.classList.contains('arrow'))for(const m of['marker-end','marker-start'])if(n.hasAttribute(m)){const k='was'+m[7];n.dataset[k]??=n.getAttribute(m);n.setAttribute(m,no?'url(#ah-main)':n.dataset[k])}
  });
  $('[data-flow]').forEach(c=>{c.hidden=!!f&&c.dataset.flow!==key});
  document.querySelector('.flowcards').classList.toggle('one',!!f);
  if(move){ // on a narrow screen, bring the start of the flow into view
    const on=$('.node.on').map(n=>n.getBoundingClientRect().left),L=box.getBoundingClientRect().left;
    box.scrollTo({left:on.length?box.scrollLeft+Math.min(...on)-L-16:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
  }
};
$('.pills button').forEach(b=>b.addEventListener('click',()=>{show(b.dataset.f,true);try{history.replaceState(null,'','#'+(b.dataset.f||'whole-system'))}catch(_){}}));
addEventListener('hashchange',()=>show(location.hash.slice(1),true));
show(location.hash.slice(1),true);
}
</script>`;

const hex = c => /^#[0-9a-f]{6}$/i.test(c || '');
const accent = hex(spec.accent?.light) ? spec.accent.light : '#7a2e4a', accentDark = hex(spec.accent?.dark) ? spec.accent.dark : '#e48bab';
const dark = `--bg:#11151b;--fg:#e5e9ef;--muted:#9aa4b2;--line:#364150;--panel:#19202a;--zone:#151b23;--accent:${accentDark};--pending:#f0b35a;--planned:#929cab;--ok:#6fd3a0;color-scheme:dark`;
const css = `:root{--bg:#f5f6f8;--fg:#1a2230;--muted:#5b6676;--line:#c7cfda;--panel:#fff;--zone:#ebeff4;--accent:${accent};--pending:#a45f00;--planned:#687384;--ok:#1e7a4c;color-scheme:light;
--sans:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}
:root[data-theme="dark"]{${dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 var(--sans);padding:28px max(16px,env(safe-area-inset-right,0px)) 56px max(16px,env(safe-area-inset-left,0px))}
main{max-width:${Math.max(1240, Math.min(1560, vw + 34))}px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:32px}
header{display:grid;gap:8px;max-width:70ch}
.eyebrow{font:500 12px/1.3 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
h1{font-size:clamp(26px,4vw,36px);line-height:1.15;margin:0;font-weight:700;text-wrap:balance}
h2{font-size:19px;margin:0;font-weight:600}h3{margin:0;font-size:15px;font-weight:600}p{margin:0}
.lede{color:var(--muted);max-width:75ch}
code{font:.88em var(--mono);overflow-wrap:anywhere}
figure{margin:0;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.scroll,.table-wrap{overflow-x:auto}
svg.map{display:block;width:100%;height:auto;font-family:var(--sans)}
.pills{display:flex;flex-wrap:wrap;gap:8px}.pills button{font:600 14px var(--sans);min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid var(--line);background:var(--panel);color:var(--fg);cursor:pointer}
.pills button:hover{border-color:var(--fg)}.pills button[aria-pressed=true]{background:var(--fg);border-color:var(--fg);color:var(--panel)}
.focus .node:not(.on),.focus .arrow:not(.on),.focus .lbl:not(.on){opacity:.22}
.focus .node.on .box{stroke:var(--accent);stroke-width:2.2}.focus .arrow.on{stroke:var(--accent);stroke-width:2.4}.focus .lbl.on{fill:var(--accent);font-weight:600}
.badge rect{fill:var(--accent)}.badge text{font-size:11px;font-weight:700;fill:var(--panel)}
@media (prefers-reduced-motion:no-preference){.node,.arrow,.lbl{transition:opacity .2s}}
[hidden]{display:none!important}
figcaption{color:var(--muted);font-size:14px;max-width:80ch}
.zone{fill:var(--zone);stroke:var(--line)}.zone-label{font:500 11px var(--mono);letter-spacing:.07em;fill:var(--muted);text-transform:uppercase}
.box{fill:var(--panel);stroke:var(--fg);stroke-width:1.3}.box.main{stroke:var(--accent);stroke-width:2.2}
.box.pending{stroke:var(--pending);stroke-dasharray:6 4}.box.planned{stroke:var(--planned);stroke-dasharray:2 4}
.inner{fill:var(--zone);stroke:var(--line)}
.t{font-size:13.5px;font-weight:600;fill:var(--fg)}.t.accent{fill:var(--accent)}.t.planned-text{fill:var(--planned)}
.d{font-size:11.5px;fill:var(--muted)}.d.strong{fill:var(--fg);font-weight:500}.m{font:11.5px var(--mono);fill:var(--fg)}
.arrow{fill:none;stroke:var(--muted);stroke-width:1.4}.arrow.main{stroke:var(--accent);stroke-width:2}
.arrow.pending{stroke:var(--pending);stroke-dasharray:6 4}.arrow.planned{stroke:var(--planned);stroke-dasharray:2 4}
.ah{fill:var(--muted)}.ah.main{fill:var(--accent)}.ah.pending{fill:var(--pending)}.ah.planned{fill:var(--planned)}
.lbl{font-size:11px;fill:var(--muted)}.lbl.main{fill:var(--accent);font-weight:600}.lbl.pending{fill:var(--pending)}
.legend{display:flex;flex-wrap:wrap;gap:8px 22px;font-size:13px;color:var(--muted)}.legend span{display:inline-flex;align-items:center;gap:8px}
.sw{width:28px;border-top:2px solid var(--muted)}.sw.main{border-top:3px solid var(--accent)}.sw.pending{border-top:2px dashed var(--pending)}.sw.planned{border-top:2px dotted var(--planned)}
section{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:12px}.cards.wide{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px;display:grid;gap:8px;align-content:start;min-width:0;overflow-wrap:anywhere}
.card p{color:var(--muted);font-size:14px}.card ol{margin:0;padding:0;list-style:none;font-size:14px;display:grid;gap:9px;align-content:start}
.card li{display:grid;grid-template-columns:22px minmax(0,1fr);gap:10px}.card .n{width:22px;height:22px;border-radius:50%;background:var(--zone);color:var(--fg);font-size:12px;font-weight:600;display:grid;place-items:center}
.card li div{display:grid;gap:1px;align-content:start;color:var(--muted)}.card li strong{color:var(--fg);font-weight:600}.card .keys li{display:flex}
.flowcards.one .card{grid-column:1/-1}.flowcards.one ol{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px 22px}.flowcards.one .n{background:var(--accent);color:var(--panel)}
.tag{font:500 11.5px var(--mono);color:var(--accent)}
.keys{margin:0;padding:0;list-style:none;display:grid;gap:7px;font-size:13.5px}.keys li{display:flex;justify-content:space-between;align-items:start;gap:10px}
.table-wrap{background:var(--panel);border:1px solid var(--line);border-radius:12px}
table{width:100%;border-collapse:collapse;font-size:14px;min-width:760px}th,td{text-align:left;padding:10px 14px;border-bottom:1px solid var(--line);vertical-align:top}
th{font:500 11.5px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);background:var(--zone)}tr:last-child td{border-bottom:0}
.sub{color:var(--muted);font-size:13px;display:block}.src{color:var(--muted);font:11.5px/1.5 var(--mono);display:block;margin-top:2px;overflow-wrap:anywhere}
.chip{display:inline-block;font:500 11.5px var(--mono);padding:2px 8px;border-radius:999px;white-space:nowrap;border:1px solid currentColor}
.chip.live{color:var(--ok)}.chip.code{color:var(--muted)}.chip.pending{color:var(--pending)}.chip.planned{color:var(--planned)}
.foot{color:var(--muted);font-size:13px}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media print{body{background:#fff}.card,figure,tr{break-inside:avoid}}`;

// No <html>/<head>/<body> tags: they are optional in HTML, and artifact hosts add their own.
const html = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.title)}</title>
<meta name="claude:search" content="${esc(plain(`Architecture map: a system diagram with ${lit.length ? 'buttons that highlight each flow, ' : ''}request flows, platform inventory and settings. ${spec.lede || ''}`).slice(0, 560))}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap">
<style>
${css}
</style>
${body}
`;
warnings.forEach(w => console.log('WARN   ' + w));
if (!checkOnly) { mkdirSync(dirname(outPath), { recursive: true }); writeFileSync(outPath, html); }
console.log(`${checkOnly ? 'Checked' : 'Wrote ' + outPath}: ${boxes.size} boxes, ${edges.length} arrows, map ${vw}×${vh}, ${warnings.length} warning(s).`);
