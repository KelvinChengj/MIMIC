import { describe, expect, it } from 'vitest';
import { builtinLayoutPage } from '../blocks/builtin';
import type { TextProps } from '../blocks/text';
import type { LampProps } from '../types';
import { copyTitle, planCopy, sitesInPage } from './copy';

const water = builtinLayoutPage('f18p2-water')!;
const names = (blocks: { type: string; props: unknown }[]) =>
  blocks.filter((b) => b.type === 'lamp').map((b) => (b.props as LampProps).vtag?.name ?? '（未綁定）');

describe('複製頁面', () => {
  it('不換廠區：內容相同、名稱加「（複本）」，而且是深拷貝', () => {
    const plan = planCopy(water);
    expect(names(plan.blocks)).toEqual(names(water.blocks));
    expect(plan.rebound).toBe(0);
    expect(copyTitle(water.title)).toBe('F18P2 水系統值班（複本）');
    (plan.blocks.find((b) => b.type === 'lamp')!.props as LampProps).vtag!.name = 'X';
    expect(names(water.blocks)[0]).toBe('F18P2.UPW.PRE.LAMP');
  });

  it('換廠區：燈號改綁同名 virtual tag、找不到的清空，名稱與文字跟著換', () => {
    const plan = planCopy(water, { from: 'f18p2', to: 'f18p3' });
    expect(names(plan.blocks)).toEqual([
      '（未綁定）', // F18P3 沒有前處理 Tag：清空，避免 F18P3 的頁面顯示 F18P2 的燈號
      'F18P3.UPW.RO.LAMP', 'F18P3.UPW.EDI.LAMP', 'F18P3.UPW.POL.LAMP', 'F18P3.UPW.LOOP.LAMP',
    ]);
    expect(plan.rebound).toBe(4);
    expect(plan.missing).toEqual(['前處理']);
    expect((plan.blocks.find((b) => b.id === 'title')!.props as TextProps).text).toBe('F18P3 廠區 · 超純水');
    expect(copyTitle(water.title, { from: 'f18p2', to: 'f18p3' })).toBe('F18P3 水系統值班');
    expect(water.blocks.find((b) => b.id === 'title')!.props).toEqual({ text: 'F18P2 廠區 · 超純水' });
  });

  it('地圖頁換廠區：底圖不變，12 顆燈號與 1 個數值積木全部改綁', () => {
    const map = builtinLayoutPage('cleanroom-hvac')!;
    expect(sitesInPage(map)).toEqual(['f18p2']);
    const plan = planCopy(map, { from: 'f18p2', to: 'f18p1' });
    expect(plan.rebound).toBe(13);
    expect(plan.blocks.find((x) => x.id === 'ffu')!.props).toMatchObject({ a: { site: 'f18p1', tag: 'CR3F-FFU.RUN' }, b: { site: 'f18p1', tag: 'CR3F-FFU.TOTAL' } });
    expect(plan.missing).toEqual([]);
    expect(names(plan.blocks).every((n) => n.startsWith('F18P1.'))).toBe(true);
  });

  it('多廠區的頁面只換指定的廠區', () => {
    const upw = builtinLayoutPage('upw')!;
    expect(sitesInPage(upw)).toEqual(['f18p1', 'f18p2', 'f18p3', 'f18p7']);
    const plan = planCopy(upw, { from: 'f18p7', to: 'f18p1' });
    expect(plan.rebound).toBe(1);
    expect(names(plan.blocks)).toEqual(['F18P1.UPW.LAMP', 'F18P2.UPW.LAMP', 'F18P3.UPW.LAMP', 'F18P1.UPW.LAMP']);
  });
});

describe('複製頁面：數值積木', () => {
  it('新廠區沒有那個 InSQL tag：清空並列出', () => {
    const map = builtinLayoutPage('cleanroom-hvac')!;
    // F18P7 少了最後兩個 Tag，但 FFU 台數排在最前面，仍然有
    expect(planCopy(map, { from: 'f18p2', to: 'f18p7' }).missing).not.toContain('FFU 運轉台數');
    const page = { ...map, blocks: [{ id: 'v', type: 'value', title: '不存在', size: 'M' as const, x: 0, y: 0, props: { mode: 'single', a: { site: 'f18p2', tag: 'CR3F-BAYH.PC' } } }] };
    const plan = planCopy(page, { from: 'f18p2', to: 'f18p7' });
    expect(plan.missing).toEqual(['不存在']);
    expect(plan.blocks[0].props).toEqual({ mode: 'single' });
  });
});

describe('複製頁面：量表', () => {
  it('換廠區改綁同名 InSQL tag；新廠區沒有的清空並列出', () => {
    const base = builtinLayoutPage('cleanroom-hvac')!;
    const g = (tag: string) => ({ id: tag, type: 'gauge', title: tag, size: 'M' as const, x: 0, y: 0, props: { style: 'arc', tag: { site: 'f18p2', tag } } });
    const plan = planCopy({ ...base, blocks: [g('MAU-03.TMP'), g('CR3F-BAYH.PC')] }, { from: 'f18p2', to: 'f18p7' });
    expect(plan.blocks[0].props).toEqual({ style: 'arc', tag: { site: 'f18p7', tag: 'MAU-03.TMP' } });
    expect(plan.blocks[1].props).toEqual({ style: 'arc' });
    expect(plan.missing).toEqual(['CR3F-BAYH.PC']);
  });
});
