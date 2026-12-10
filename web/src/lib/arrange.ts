import { GRID, snap, type Footprint } from '../blocks/layout';
import type { PageBlock } from '../types';

export interface Move {
  id: string;
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 整組移動的位置。
 * - 只有一個積木：對齊格線（和原本的單一拖曳一樣）。
 * - 多個積木：位移量對齊格線，各自的相對位置不變（不把每個積木各自吸到格線，避免整組被拉歪）。
 * 最靠左／上的積木碰到畫布邊緣（0）時整組一起停住。
 */
export function groupMoves(blocks: PageBlock[], ids: Iterable<string>, dx: number, dy: number): Move[] {
  const set = new Set(ids);
  const sel = blocks.filter((b) => set.has(b.id));
  if (sel.length === 0) return [];
  if (sel.length === 1) {
    const b = sel[0];
    return [{ id: b.id, x: snap(b.x + dx), y: snap(b.y + dy) }];
  }
  const minX = Math.min(...sel.map((b) => b.x));
  const minY = Math.min(...sel.map((b) => b.y));
  const sx = Math.max(-minX, Math.round(dx / GRID) * GRID);
  const sy = Math.max(-minY, Math.round(dy / GRID) * GRID);
  return sel.map((b) => ({ id: b.id, x: Math.round(b.x + sx), y: Math.round(b.y + sy) }));
}

/** 框選：和矩形有重疊（碰到就算）的積木 */
export function blocksInRect(blocks: PageBlock[], rect: Rect, footprintOf: (b: PageBlock) => Footprint, whole?: (b: PageBlock) => boolean): string[] {
  const r = normalizeRect(rect);
  return blocks
    .filter((b) => {
      const f = footprintOf(b);
      // 大面積的背景積木（區域框）要整個框進去才算，否則在框裡框選積木時總會連框一起選到
      if (whole?.(b)) return b.x >= r.x && b.y >= r.y && b.x + f.w <= r.x + r.w && b.y + f.h <= r.y + r.h;
      return b.x < r.x + r.w && b.x + f.w > r.x && b.y < r.y + r.h && b.y + f.h > r.y;
    })
    .map((b) => b.id);
}

/** 拖曳方向可能往左上，換成寬高為正的矩形 */
export function normalizeRect(r: Rect): Rect {
  return { x: Math.min(r.x, r.x + r.w), y: Math.min(r.y, r.y + r.h), w: Math.abs(r.w), h: Math.abs(r.h) };
}
