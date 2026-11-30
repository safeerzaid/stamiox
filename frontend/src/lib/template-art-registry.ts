import { STAMP_TEMPLATES } from '../../../backend/src/data/templates';

/**
 * Frame drawings of the traced templates (customer artwork). A design keeps its own copy of a
 * frame when it is opened; drawing from this registry instead means every saved design, page,
 * A4 sheet and export always shows the latest, corrected drawing.
 * Matched by clipart name, or — for a copy that lost its name — by the start of its drawing.
 */
type Art = { svgPath: string; viewBox?: string };
const BY_NAME = new Map<string, Art>();
const BY_START = new Map<string, Art>();
const startKey = (svg: string) => {
  const d = /\sd="([^"]{0,160})/.exec(svg || '');
  return d && d[1].length >= 120 ? d[1] : null;
};
for (const t of STAMP_TEMPLATES as any[]) {
  if (!t.addedAt) continue;
  for (const e of t.defaultData?.elements || []) {
    if (e.type !== 'clipart' || !e.svgPath) continue;
    const art = { svgPath: e.svgPath, viewBox: e.viewBox };
    if (e.name && !BY_NAME.has(e.name)) BY_NAME.set(e.name, art);
    const k = startKey(e.svgPath);
    if (k && !BY_START.has(k)) BY_START.set(k, art);
  }
}

/** The current drawing for a template frame clipart (or the element's own drawing). */
export function templateArt(el: any): { svgPath?: string; viewBox?: string } {
  let hit = el?.name ? BY_NAME.get(el.name) : undefined;
  if (!hit && el?.svgPath) {
    const k = startKey(el.svgPath);
    if (k) hit = BY_START.get(k);
  }
  return hit ? { svgPath: hit.svgPath, viewBox: hit.viewBox ?? el.viewBox } : { svgPath: el?.svgPath, viewBox: el?.viewBox };
}

/** A traced template frame (one fixed drawing — it cannot be re-drawn in another shape). */
export function isFixedFrame(el: any): boolean {
  if (!el || el.type !== 'clipart') return false;
  if (el.name && BY_NAME.has(el.name)) return true;
  const k = el.svgPath ? startKey(el.svgPath) : null;
  return !!(k && BY_START.has(k));
}

/** Does this design use a fixed frame drawing? (its shape cannot be changed) */
export function hasFixedFrame(elements: any[] | undefined): boolean {
  return Array.isArray(elements) && elements.some(isFixedFrame);
}

/** What to tell the user when they try to change the shape of such a design. */
export const FIXED_FRAME_SHAPE_NOTE =
  "This design's border is a fixed drawing, so its shape can't be changed. Please pick a design in the shape you want.";
