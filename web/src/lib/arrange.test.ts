import { describe, expect, it } from 'vitest';
import type { PageBlock } from '../types';
import { blocksInRect, groupMoves, normalizeRect } from './arrange';

const blk = (id: string, x: number, y: number): PageBlock => ({ id, type: 'lamp', title: id, size: 'M', x, y, props: {} });
const fp = () => ({ w: 96, h: 88 });
// 內建版面的座標不一定在格線上（例如 59、24）
const blocks = [blk('a', 24, 30), blk('b', 140, 59), blk('c', 400, 300)];

describe('整組移動', () => {
  it('多個積木：位移量對齊格線，相對位置不變', () => {
    const m = groupMoves(blocks, ['a', 'b'], 23, 41);
    expect(m).toEqual([{ id: 'a', x: 44, y: 70 }, { id: 'b', x: 160, y: 99 }]);
    expect(m[1].x - m[0].x).toBe(140 - 24);
    expect(m[1].y - m[0].y).toBe(59 - 30);
  });

  it('單一積木：和原本一樣吸到格線', () => {
    expect(groupMoves(blocks, ['b'], 23, 41)).toEqual([{ id: 'b', x: 160, y: 100 }]);
  });

  it('碰到畫布左上邊緣時整組一起停住，不會被擠歪', () => {
    const m = groupMoves(blocks, ['a', 'b'], -200, -200);
    expect(m).toEqual([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 116, y: 29 }]);
  });

  it('只移動選取的積木；沒選取就不動', () => {
    expect(groupMoves(blocks, ['c', 'nope'], 10, 0)).toEqual([{ id: 'c', x: 410, y: 300 }]);
    expect(groupMoves(blocks, [], 10, 0)).toEqual([]);
  });
});

describe('框選', () => {
  it('碰到方框就算選到', () => {
    expect(blocksInRect(blocks, { x: 130, y: 125, w: 40, h: 40 }, fp)).toEqual(['b']);
    expect(blocksInRect(blocks, { x: 0, y: 0, w: 1000, h: 1000 }, fp)).toEqual(['a', 'b', 'c']);
    expect(blocksInRect(blocks, { x: 250, y: 200, w: 40, h: 40 }, fp)).toEqual([]);
  });

  it('往左上拖的方框也正確', () => {
    expect(normalizeRect({ x: 170, y: 165, w: -40, h: -40 })).toEqual({ x: 130, y: 125, w: 40, h: 40 });
    expect(blocksInRect(blocks, { x: 170, y: 165, w: -40, h: -40 }, fp)).toEqual(['b']);
  });
});

describe('框選背景積木', () => {
  it('區域框要整個框進去才選到，其他積木碰到就算', () => {
    const frame: PageBlock = { id: 'f', type: 'frame', title: '', size: 'M', x: 0, y: 0, props: {} };
    const all = [frame, blk('a', 24, 30)];
    const size = (b: PageBlock) => (b.type === 'frame' ? { w: 300, h: 200 } : { w: 96, h: 88 });
    const whole = (b: PageBlock) => b.type === 'frame';
    expect(blocksInRect(all, { x: 10, y: 10, w: 50, h: 50 }, size, whole)).toEqual(['a']);
    expect(blocksInRect(all, { x: -5, y: -5, w: 320, h: 220 }, size, whole)).toEqual(['f', 'a']);
  });
});
