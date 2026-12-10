import { describe, expect, it } from 'vitest';
import { fetchTagValues, FDM_TAG_BY_KEY } from './fdm';
import { autoRange, evaluateGauge, tickText } from './gauge';
import { evaluateValue } from './value';
import { builtinLayoutPage } from '../blocks/builtin';
import { collectTagKeys } from './pages';
import type { GaugeProps, ValueProps } from '../types';

const values = fetchTagValues(['f18p2|UPW-POL-02.TOC', 'f18p3|UPW-POL-03.TOC', 'f18p1|UPW-POL-01.RES', 'f18p2|MAU-03.TMP', 'f18p7|EXH-ACID-01.DP', 'f18p2|CR3F-FFU.RUN'], 0);

describe('量表 evaluateGauge', () => {
  it('tag 主檔帶有上游的管制、規格界限', () => {
    expect(FDM_TAG_BY_KEY.get('f18p2|UPW-POL-02.TOC')!.limits).toEqual({ oocHigh: 1, oosHigh: 3 });
    expect(FDM_TAG_BY_KEY.get('f18p2|MAU-03.TMP')!.limits).toEqual({ oocLow: 20.5, oocHigh: 23.5, oosLow: 19, oosHigh: 25 });
    expect(FDM_TAG_BY_KEY.get('f18p2|CR3F-FFU.RUN')!.limits).toEqual({});
  });
  it('顏色依上游旗標：TOC 3.4 超出規格紅、1.6 超出管制黃', () => {
    const red = evaluateGauge({ style: 'arc', tag: { site: 'f18p2', tag: 'UPW-POL-02.TOC' } }, values);
    expect(red).toMatchObject({ reason: 'ok', tone: 'red', text: '3.4', unit: 'ppb', min: 0 });
    expect(red.pos).toBeGreaterThan(0.5);
    expect(evaluateGauge({ style: 'arc', tag: { site: 'f18p3', tag: 'UPW-POL-03.TOC' } }, values).tone).toBe('yellow');
  });
  it('只有上限：綠、黃、紅三段由左到右；刻線在 1 與 3', () => {
    const r = evaluateGauge({ style: 'bar', tag: { site: 'f18p2', tag: 'UPW-POL-02.TOC' } }, values);
    expect(r.zones.map((z) => z.tone)).toEqual(['green', 'yellow', 'red']);
    expect(r.zones[0].from).toBe(0);
    expect(r.zones[2].to).toBe(1);
    expect(r.marks.map((m) => [m.kind, m.value])).toEqual([['ooc', 1], ['oos', 3]]);
  });
  it('上下限都有：紅黃綠黃紅五段', () => {
    const r = evaluateGauge({ style: 'bar', tag: { site: 'f18p2', tag: 'MAU-03.TMP' } }, values);
    expect(r.zones.map((z) => z.tone)).toEqual(['red', 'yellow', 'green', 'yellow', 'red']);
    expect(r.tone).toBe('yellow');
  });
  it('自訂刻度；最小值不小於最大值時改用自動；超出刻度停在兩端', () => {
    const r = evaluateGauge({ style: 'arc', tag: { site: 'f18p2', tag: 'UPW-POL-02.TOC' }, min: 0, max: 2 }, values);
    expect([r.min, r.max, r.pos, r.outside]).toEqual([0, 2, 1, true]);
    expect(r.marks.map((m) => m.value)).toEqual([1]);
    const bad = evaluateGauge({ style: 'arc', tag: { site: 'f18p2', tag: 'UPW-POL-02.TOC' }, min: 5, max: 1 }, values);
    expect([bad.min, bad.max]).toEqual(autoRange({ oocHigh: 1, oosHigh: 3 }, 3.4));
  });
  it('沒選、無效、沒有資料都是灰', () => {
    expect(evaluateGauge({ style: 'arc' }, values)).toMatchObject({ reason: 'empty', tone: 'gray', pos: null });
    expect(evaluateGauge({ style: 'arc', tag: { site: 'f18p2', tag: 'NOPE.X' } }, values).reason).toBe('invalid');
    expect(evaluateGauge({ style: 'arc', tag: { site: 'f18p7', tag: 'EXH-ACID-01.DP' } }, values)).toMatchObject({ reason: 'nodata', tone: 'gray', text: '—' });
  });
  it('單位、小數位可改', () => {
    expect(evaluateGauge({ style: 'arc', tag: { site: 'f18p2', tag: 'UPW-POL-02.TOC' }, unit: 'μg/L', decimals: 2 }, values)).toMatchObject({ text: '3.40', unit: 'μg/L' });
  });
});

describe('自動刻度 autoRange', () => {
  it('涵蓋界限與目前值、對齊整齊數字；只有上限從 0 開始', () => {
    const [lo, hi] = autoRange({ oocHigh: 1, oosHigh: 3 }, 3.4);
    expect(lo).toBe(0);
    expect(hi).toBeGreaterThanOrEqual(3.4);
    expect(hi).toBeLessThanOrEqual(5);
  });
  it('有下限時兩端都留空間；沒有界限也沒有值為 0～100', () => {
    const [lo, hi] = autoRange({ oocLow: 18, oosLow: 17.5 }, 18.2);
    expect(lo).toBeLessThan(17.5);
    expect(hi).toBeGreaterThan(18.2);
    expect(autoRange({}, null)).toEqual([0, 100]);
  });
  it('負數（排氣負壓）也正常', () => {
    const [lo, hi] = autoRange({}, -320);
    expect(lo).toBeLessThan(-320);
    expect(hi).toBeGreaterThan(-320);
  });
  it('刻度文字去掉多餘小數', () => {
    expect([tickText(5), tickText(17.200000001), tickText(1200)]).toEqual(['5', '17.2', '1,200']);
  });
});

describe('元件展示的數值與量表', () => {
  const page = builtinLayoutPage('blocks-gallery')!;
  const all = fetchTagValues(collectTagKeys([page]), 0);
  const tone = { red: 'red', yellow: 'yellow', green: 'normal', gray: 'gray' } as Record<string, string>;
  it('顏色和 id 標示的一致', () => {
    for (const b of page.blocks) {
      const want = tone[b.id.split('-').pop()!];
      if (!want) continue;
      if (b.type === 'gauge') expect(evaluateGauge(b.props as GaugeProps, all).tone, b.id).toBe(want);
      if (b.type === 'value') expect(evaluateValue(b.props as ValueProps, all).tone, b.id).toBe(want);
    }
  });
  it('量表用到的 InSQL tag 也在開頁的批次取值裡', () => {
    expect(collectTagKeys([page])).toContain('f18p2|MAU-03.TMP');
  });
});
