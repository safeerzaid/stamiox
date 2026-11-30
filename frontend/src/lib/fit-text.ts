/**
 * Final alignment pass on a design, measured with the real fonts.
 *
 * Every letter's ink shape is measured (canvas text metrics) and placed exactly where the editor
 * draws it — curved letters rotated on their curve, straight letters along their line — then
 * the design is corrected until:
 *  - curved text sits in the middle of its band, clear of the frame lines on both sides,
 *  - letters of a curved line don't touch each other,
 *  - no text touches other text, a frame line or a side star,
 *  - nothing runs off the stamp,
 * shrinking text only as a last resort (never below 2 mm).
 *
 * Used after a design changes shape (templates panel shape tabs, shape buttons, AI shape change).
 * Runs in the browser only; on the server it returns the design unchanged.
 */
import { calculateArcGlyphs } from './arc-text';

type El = any;
type Pt = [number, number];
type Quad = [Pt, Pt, Pt, Pt];

const GAP_FRAME = 0.3; // mm clear between ink and a frame line
const GAP_TEXT = 0.25; // mm between two different text items
/** Space between two lines of straight text: about a quarter of the smaller letter size. */
const lineGap = (a: El, b: El) =>
  a.type === 'text' && b.type === 'text' ? Math.max(0.45, 0.25 * Math.min(Number(a.fontSize) || 3, Number(b.fontSize) || 3)) : GAP_TEXT;
const GAP_GLYPH = -0.04; // letter boxes of one curved line may only just meet
const MIN_FS = 2.0;

let ctx: CanvasRenderingContext2D | null = null;
const metricCache = new Map<string, { l: number; r: number; t: number; b: number; w: number }>();

function canvas(): CanvasRenderingContext2D | null {
  if (ctx) return ctx;
  if (typeof document === 'undefined') return null;
  ctx = document.createElement('canvas').getContext('2d');
  return ctx;
}

/** Ink box of a string at font size 1 (left/right from the anchor, top/bottom from the middle). */
function ink(text: string, e: El, align: CanvasTextAlign) {
  const c = canvas()!;
  const fam = e.fontFamily || (e.type === 'arc-text' ? 'Montserrat, Arial, sans-serif' : 'Arial, sans-serif');
  const key = [text, fam, e.fontWeight || 'bold', e.fontStyle || 'normal', align].join('|');
  let m = metricCache.get(key);
  if (!m) {
    c.font = `${e.fontStyle || 'normal'} ${e.fontWeight || 'bold'} 100px ${fam}`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    const r = c.measureText(text);
    m = { l: -r.actualBoundingBoxLeft / 100, r: r.actualBoundingBoxRight / 100, t: -r.actualBoundingBoxAscent / 100, b: r.actualBoundingBoxDescent / 100, w: r.width / 100 };
    if (metricCache.size > 4000) metricCache.clear();
    metricCache.set(key, m);
  }
  return m;
}

function quad(x: number, y: number, rotDeg: number, m: { l: number; r: number; t: number; b: number }, fs: number): Quad {
  const a = (rotDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return ([[m.l, m.t], [m.r, m.t], [m.r, m.b], [m.l, m.b]] as Pt[]).map(([u, v]) => [x + u * fs * c - v * fs * s, y + u * fs * s + v * fs * c]) as Quad;
}

/** Do two convex quads come closer than `gap` (separating-axis test)? */
function touch(A: Quad, B: Quad, gap: number): boolean {
  for (const P of [A, B]) {
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 4];
      let nx = y2 - y1, ny = x1 - x2;
      const L = Math.hypot(nx, ny) || 1;
      nx /= L; ny /= L;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const [x, y] of A) { const d = x * nx + y * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const [x, y] of B) { const d = x * nx + y * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 + gap <= b0 || b1 + gap <= a0) return false;
    }
  }
  return true;
}

function samples(Q: Quad): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = Q[i], [x2, y2] = Q[(i + 1) % 4];
    for (let k = 0; k < 5; k++) out.push([x1 + ((x2 - x1) * k) / 5, y1 + ((y2 - y1) * k) / 5]);
  }
  out.push([(Q[0][0] + Q[2][0]) / 2, (Q[0][1] + Q[2][1]) / 2]);
  return out;
}

/** A frame line: signed distance from its centre line (+ = outside) and half its ink width. */
function frameOf(f: El): { half: number; sd: (x: number, y: number) => number } | null {
  const sw = Number(f.strokeWidth) || 0.5;
  if (f.type === 'ring') return { half: sw / 2, sd: (x, y) => Math.hypot(x - f.cx, y - f.cy) - f.radius };
  if (f.type === 'serrated-ring')
    return { half: (f.outerRadius - f.innerRadius) / 2 + sw / 2, sd: (x, y) => Math.hypot(x - f.cx, y - f.cy) - (f.outerRadius + f.innerRadius) / 2 };
  const band = f.pattern ? Math.max(0.6, (f.pattern.outerRadius || 0) - (f.pattern.innerRadius || 0)) : 0;
  if (f.type === 'oval' && f.rx > 0 && f.ry > 0)
    return {
      half: band / 2 + sw / 2,
      sd: (x, y) => {
        const dx = x - f.cx, dy = y - f.cy, d = Math.hypot(dx, dy) || 1e-6;
        const R = 1 / Math.hypot(dx / d / f.rx, dy / d / f.ry);
        const k = Math.min(f.rx, f.ry) / Math.max(f.rx, f.ry);
        return (d - R) * (0.5 + 0.5 * k); // ray distance → about the normal distance
      },
    };
  if (f.type === 'rect' && f.width > 0 && f.height > 0) {
    const r = Math.min(Number(f.rx) || 0, f.width / 2, f.height / 2);
    const cx = f.x + f.width / 2, cy = f.y + f.height / 2, hx = f.width / 2 - r, hy = f.height / 2 - r;
    return {
      half: band / 2 + sw / 2,
      sd: (x, y) => {
        const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      },
    };
  }
  return null;
}

interface Item { e: El; kind: 'arc' | 'text' | 'clip'; quads: Quad[]; seq?: (Quad | null)[] }

function measure(els: El[], shape: string, W: number, H: number): Item[] {
  const items: Item[] = [];
  for (const e of els) {
    if (e.visible === false) continue;
    if (e.type === 'arc-text') {
      if (!String(e.text || '').trim()) continue;
      const fs = Number(e.fontSize) || 3;
      // exactly as the editor / export draw curved text
      const maxDim = Math.max(W || 40, H || 40);
      const rx = e.rx || (shape === 'OVAL' ? e.radius * ((W || 40) / maxDim) : e.radius);
      const ry = e.ry || (shape === 'OVAL' ? e.radius * ((H || 40) / maxDim) : e.radius);
      const glyphs = calculateArcGlyphs(e, e.cx, e.cy, e.radius, undefined, undefined, e.isReversed, e.letterSpacing, rx, ry);
      const seq = glyphs.map((g: any) => (String(g.char).trim() ? quad(g.x, g.y, g.rotation, ink(g.char, e, 'center'), fs) : null));
      items.push({ e, kind: 'arc', quads: seq.filter(Boolean) as Quad[], seq });
    } else if (e.type === 'text') {
      if (!String(e.text || '').trim()) continue;
      const fs = Number(e.fontSize) || 3;
      const ls = Number(e.letterSpacing) || 0;
      const lines = String(e.text).split('\n');
      const lh = (Number(e.lineHeight) || 1.25) * fs;
      const startY = e.y - ((lines.length - 1) * lh) / 2;
      const quads: Quad[] = [];
      lines.forEach((raw, li) => {
        const line = raw.replace(/\s+/g, ' ').trim();
        if (!line) return;
        const y = lines.length === 1 ? e.y : startY + li * lh;
        const total = ink(line, e, 'left').w * fs + ls * line.length; // as drawn: spacing after every letter
        const anchor = e.align === 'left' ? 'start' : e.align === 'right' ? 'end' : 'middle';
        const drawX = e.x + (anchor === 'middle' ? ls / 2 : anchor === 'end' ? ls : 0);
        let x = anchor === 'start' ? drawX : anchor === 'end' ? drawX - total : drawX - total / 2;
        if (/^[\x20-\x7e -ɏ]*$/.test(line)) {
          for (const ch of line) {
            if (ch.trim()) quads.push(quad(x, y, 0, ink(ch, e, 'left'), fs));
            x += ink(ch, e, 'left').w * fs + ls;
          }
        } else {
          // joined scripts (Malayalam, Hindi…): one box for the whole line
          const m = ink(line, e, 'left');
          quads.push(quad(x, y, 0, { l: m.l, r: total / fs - ls / fs, t: m.t, b: m.b }, fs));
        }
      });
      items.push({ e, kind: 'text', quads });
    } else if (e.type === 'line') {
      // a divider / signature line: text must not run through it
      const hw = (Number(e.strokeWidth) || 0.5) / 2;
      const L = Math.hypot(e.x2 - e.x1, e.y2 - e.y1) || 1;
      const nx = (-(e.y2 - e.y1) / L) * hw, ny = ((e.x2 - e.x1) / L) * hw;
      items.push({ e, kind: 'clip', quads: [[[e.x1 + nx, e.y1 + ny], [e.x2 + nx, e.y2 + ny], [e.x2 - nx, e.y2 - ny], [e.x1 - nx, e.y1 - ny]]] });
    } else if (e.type === 'clipart' || e.type === 'qrcode') {
      const w = e.width || e.size || 8, h = e.height || e.size || 8;
      if (w >= W * 0.9) continue; // a full-size frame drawing
      const k = e.type === 'clipart' ? 0.42 : 0.5; // icon art stays inside ~85 % of its box
      items.push({ e, kind: 'clip', quads: [[[e.cx - w * k, e.cy - h * k], [e.cx + w * k, e.cy - h * k], [e.cx + w * k, e.cy + h * k], [e.cx - w * k, e.cy + h * k]]] });
    }
  }
  return items;
}

interface Issue { k: 'glyphs' | 'overlap' | 'frame' | 'outside'; a: string; b?: string }

function check(els: El[], shape: string, W: number, H: number) {
  const items = measure(els, shape, W, H);
  const frames = els
    .filter((f) => f.visible !== false && !f.fillMode && ['ring', 'serrated-ring', 'oval', 'rect'].includes(f.type))
    .map((f) => ({ f, ...(frameOf(f) || { half: 0, sd: null as any }) }))
    .filter((x) => x.sd);
  const issues: Issue[] = [];
  for (const it of items) {
    if (it.kind !== 'arc' || !it.seq) continue;
    for (let i = 0; i + 1 < it.seq.length; i++) {
      const A = it.seq[i], B = it.seq[i + 1];
      if (A && B && touch(A, B, GAP_GLYPH)) { issues.push({ k: 'glyphs', a: it.e.id }); break; }
    }
  }
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const A = items[i], B = items[j];
      if (A.kind === 'clip' && B.kind === 'clip') continue;
      let hit = false;
      for (const qa of A.quads) { for (const qb of B.quads) if (touch(qa, qb, lineGap(A.e, B.e))) { hit = true; break; } if (hit) break; }
      if (hit) issues.push({ k: 'overlap', a: A.e.id, b: B.e.id });
    }
  }
  for (const it of items) {
    if (it.kind === 'clip') continue;
    for (const fr of frames) {
      let mn = 1e9, mx = -1e9;
      for (const q of it.quads) for (const [x, y] of samples(q)) { const d = fr.sd(x, y); mn = Math.min(mn, d); mx = Math.max(mx, d); }
      const clr = mx < 0 ? -mx - fr.half : mn > 0 ? mn - fr.half : -1;
      if (clr < GAP_FRAME - 0.02) { issues.push({ k: 'frame', a: it.e.id, b: fr.f.id }); }
    }
    if (it.quads.some((q) => q.some(([x, y]) => x < 0.15 || y < 0.15 || x > W - 0.15 || y > H - 0.15))) issues.push({ k: 'outside', a: it.e.id });
  }
  return { items, frames, issues };
}

/** Is every font this design uses loaded? (measuring a fallback font would mislead the fit) */
function fontsReady(els: El[]): boolean {
  if (typeof document === 'undefined' || !(document as any).fonts) return false;
  let ready = true;
  for (const e of els) {
    if (!(e.type === 'text' || e.type === 'arc-text')) continue;
    const spec = `${e.fontWeight || 'bold'} 10px ${e.fontFamily || 'Montserrat, Arial, sans-serif'}`;
    try {
      if (!(document as any).fonts.check(spec)) {
        ready = false;
        (document as any).fonts.load(spec).catch(() => {}); // start the download: ready next time
      }
    } catch {
      /* unknown font spec: measure with what the browser has */
    }
  }
  return ready;
}

/**
 * Returns the design with its text fitted (new element objects for changed elements only).
 * `els` is not modified.
 */
export function fitTextToDesign(elements: El[], shape: string, W: number, H: number): El[] {
  return fitTextReport(elements, shape, W, H).elements;
}

/** Same as fitTextToDesign, also telling whether it could measure and how many problems are left. */
export function fitTextReport(elements: El[], shape: string, W: number, H: number): { elements: El[]; measured: boolean; issues: number } {
  if (!canvas() || !elements.length || !fontsReady(elements)) return { elements, measured: false, issues: 0 };
  const els: El[] = elements.map((e) => ({ ...e }));
  const byId = (id: string) => els.find((e) => e.id === id);
  const shrink = (e: El, k: number, fontOnly = false) => {
    const fs = Number(e.fontSize) || 3;
    if (!fontOnly && e.letterSpacing && e.letterSpacing > 0.05) { e.letterSpacing = +(e.letterSpacing * 0.7).toFixed(3); return true; }
    if (fs * k < MIN_FS) { if (fs > MIN_FS) { e.fontSize = MIN_FS; return true; } return false; }
    e.fontSize = +(fs * k).toFixed(3);
    return true;
  };
  // a straight line too long for the stamp even at the smallest size: two lines, split at a
  // separator ( • | - , ) or the space nearest the middle
  const wrap = (e: El) => {
    if (e.type !== 'text') return false;
    const text = String(e.text || '');
    if (text.includes('\n')) return false;
    const mid = text.length / 2;
    let at = -1, best = 1e9;
    const sep = /\s+[•|·\-–]\s+|,\s*/g;
    for (let m; (m = sep.exec(text)); ) { const d = Math.abs(m.index - mid); if (d < best) { best = d; at = m.index; } }
    let a: string, b: string;
    if (at > 0 && best < text.length * 0.3) {
      const m = /^\s*[•|·\-–,]?\s*/.exec(text.slice(at))!;
      a = text.slice(0, at).trim();
      b = text.slice(at + m[0].length).trim();
    } else {
      at = -1; best = 1e9;
      for (let i = 0; i < text.length; i++) if (text[i] === ' ' && Math.abs(i - mid) < best) { best = Math.abs(i - mid); at = i; }
      if (at <= 0) return false;
      a = text.slice(0, at).trim();
      b = text.slice(at + 1).trim();
    }
    if (!a || !b) return false;
    e.text = a + '\n' + b;
    e.lineHeight = 1.2;
    return true;
  };
  // two lines of straight text one above the other that touch (or text sitting on a divider line):
  // move them apart vertically instead of shrinking — the frame check catches it if there is no room
  const moved = new Map<string, number>(); // how far each element has been moved (mm), to stop runaways
  const moveApart = (ida: string, idb: string, items: Item[]): boolean => {
    const A = items.find((i) => i.e.id === ida), B = items.find((i) => i.e.id === idb);
    if (!A || !B) return false;
    const ext = (it: Item) => {
      let y0 = 1e9, y1 = -1e9;
      for (const q of it.quads) for (const [, y] of q) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { y0, y1, c: (y0 + y1) / 2 };
    };
    const movable = (it: Item) => it.e.type === 'text';
    const isRule = (it: Item) => it.e.type === 'line' && Math.abs(it.e.y1 - it.e.y2) < 0.3;
    if (!(movable(A) || movable(B)) || !((movable(A) || isRule(A)) && (movable(B) || isRule(B)))) return false;
    const a = ext(A), b = ext(B);
    if (Math.abs(a.c - b.c) < 0.3 && !(isRule(A) || isRule(B))) return false; // side by side on one row
    const [up, down] = a.c <= b.c ? [A, B] : [B, A];
    const need = ext(up).y1 + lineGap(up.e, down.e) + 0.06 - ext(down).y0;
    if (need <= 0) return false;
    const shift = (it: Item, dy: number) => {
      const tot = (moved.get(it.e.id) || 0) + Math.abs(dy);
      if (tot > 6) return false; // moved enough: let shrinking take over
      moved.set(it.e.id, tot);
      const e = byId(it.e.id);
      if (e.type === 'text') e.y = +(e.y + dy).toFixed(3);
      else { e.y1 = +(e.y1 + dy).toFixed(3); e.y2 = +(e.y2 + dy).toFixed(3); }
      return true;
    };
    // a divider stays put; the text moves off it. Two text lines share the move.
    if (isRule(up)) return shift(down, need);
    if (isRule(down)) return shift(up, -need);
    const ok1 = shift(up, -need / 2), ok2 = shift(down, need / 2);
    return ok1 || ok2;
  };
  for (let iter = 0; iter < 80; iter++) {
    const { items, frames, issues } = check(els, shape, W, H);
    if (!issues.length) break;
    let changed = false;
    const done = new Set<string>();
    for (const is of issues) {
      const e = byId(is.a);
      if (!e || done.has(e.id + is.k)) continue;
      if (is.k === 'frame' && e.type === 'arc-text') {
        // centre the curved line in its band and make it fit the band
        const it = items.find((i) => i.e === e);
        if (!it) continue;
        const anchors = it.quads.map((q) => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2] as Pt);
        let co = 1e9, ci = 1e9;
        for (const fr of frames) {
          const side = anchors.reduce((s, [x, y]) => s + Math.sign(fr.sd(x, y)), 0);
          let mn = 1e9, mx = -1e9;
          for (const q of it.quads) for (const [x, y] of samples(q)) { const d = fr.sd(x, y); mn = Math.min(mn, d); mx = Math.max(mx, d); }
          if (side < 0) co = Math.min(co, -mx - fr.half);
          else ci = Math.min(ci, mn - fr.half);
        }
        done.add(e.id + is.k);
        if (co > 1e8 || ci > 1e8) { changed = shrink(e, 0.95) || changed; continue; }
        const fs = Number(e.fontSize) || 3;
        let inkH = 0;
        for (const q of it.quads) inkH = Math.max(inkH, Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]));
        if (co + ci < 2 * GAP_FRAME + 0.02 && inkH > 0) {
          const k = Math.max(0.7, (inkH - (2 * GAP_FRAME + 0.04 - co - ci)) / inkH);
          e.fontSize = +Math.max(MIN_FS, fs * k).toFixed(3);
        }
        const delta = (co - ci) / 2; // + = move outward
        if (Math.abs(delta) > 0.01) {
          e.radius = +((Number(e.radius) || 0) + delta).toFixed(3);
          if (e.rx) e.rx = +(e.rx + delta).toFixed(3);
          if (e.ry) e.ry = +(e.ry + delta).toFixed(3);
        }
        changed = true;
      } else if (is.k === 'glyphs') {
        e.letterSpacing = +((Number(e.letterSpacing) || 0) + 0.12).toFixed(3);
        changed = true;
        done.add(e.id + is.k);
      } else if (is.k === 'overlap' && moveApart(is.a, is.b!, items)) {
        changed = true;
      } else if (is.k === 'overlap') {
        const b = is.b ? byId(is.b) : null;
        const targets = [e, b].filter((x) => x && (x.type === 'text' || x.type === 'arc-text'));
        const straight = targets.filter((x) => x.type === 'text');
        for (const x of straight.length ? straight : targets) {
          if (done.has(x.id + 'ov')) continue;
          changed = shrink(x, x.type === 'arc-text' ? 0.97 : 0.95, x.type === 'arc-text') || changed;
          done.add(x.id + 'ov');
        }
      } else {
        // too wide for its frame / the stamp: smaller first, then onto two lines
        changed = shrink(e, 0.95) || wrap(e) || changed;
        done.add(e.id + is.k);
      }
    }
    if (!changed) break;
  }
  // lines that were moved apart: centre the block of straight text in the frame around it again
  if (moved.size) {
    const { items } = check(els, shape, W, H);
    const block = items.filter((i) => i.e.type === 'text' || (i.e.type === 'line' && Math.abs(i.e.y1 - i.e.y2) < 0.3 && moved.size));
    const texts = block.filter((i) => i.e.type === 'text');
    if (texts.length >= 2) {
      let y0 = 1e9, y1 = -1e9;
      for (const it of block) for (const q of it.quads) for (const [, y] of q) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      // the frame right around the block: the innermost frame containing its middle
      const mid = (y0 + y1) / 2, xc = W / 2;
      let top = 0, bottom = H, best = 1e9;
      for (const f of els) {
        let a = NaN, b = NaN, size = 0;
        if (f.type === 'rect') { a = f.y; b = f.y + f.height; size = f.width * f.height; if (xc < f.x || xc > f.x + f.width) continue; }
        else if (f.type === 'ring') { a = f.cy - f.radius; b = f.cy + f.radius; size = f.radius * f.radius * 4; }
        else if (f.type === 'oval') { a = f.cy - f.ry; b = f.cy + f.ry; size = f.rx * f.ry * 4; }
        else continue;
        if (a < y0 && b > y1 && size < best) { best = size; top = a; bottom = b; }
      }
      const dy = +((top + bottom) / 2 - mid).toFixed(3);
      if (Math.abs(dy) > 0.15) {
        const before = check(els, shape, W, H).issues.length;
        const keep = block.map((it) => ({ e: byId(it.e.id), y: it.e.y, y1: it.e.y1, y2: it.e.y2 }));
        for (const { e } of keep) { if (e.type === 'text') e.y = +(e.y + dy).toFixed(3); else { e.y1 = +(e.y1 + dy).toFixed(3); e.y2 = +(e.y2 + dy).toFixed(3); } }
        if (check(els, shape, W, H).issues.length > before) for (const k of keep) { k.e.y = k.y; if (k.e.type === 'line') { k.e.y1 = k.y1; k.e.y2 = k.y2; } }
      }
    }
  }
  // keep the original objects for elements that did not change
  const out = els.map((e, i) => {
    const o = elements[i];
    return ['fontSize', 'letterSpacing', 'radius', 'rx', 'ry', 'text', 'lineHeight', 'y', 'y1', 'y2'].some((k) => e[k] !== o[k]) ? e : o;
  });
  return { elements: out, measured: true, issues: check(out, shape, W, H).issues.length };
}
