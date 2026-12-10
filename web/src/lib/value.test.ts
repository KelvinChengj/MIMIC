import { describe, expect, it } from 'vitest';
import type { TagValue } from '../types';
import { evaluateValue, formatNumber } from './value';

const v = (value: number | null, over: Partial<TagValue> = {}): TagValue => ({ name: '', desc: '', metric: '', value, isOOS: false, isOOC: false, unit: 'kW', decimals: 0, ...over });
const KW = 'f18p2|HV-MTR1.KW', RUN = 'f18p2|CR3F-FFU.RUN', TOT = 'f18p2|CR3F-FFU.TOTAL';
const kw = { site: 'f18p2', tag: 'HV-MTR1.KW' };
const ffu = { mode: 'ratio' as const, a: { site: 'f18p2', tag: 'CR3F-FFU.RUN' }, b: { site: 'f18p2', tag: 'CR3F-FFU.TOTAL' } };

describe('數值積木', () => {
  it('單一數值：千分位、單位用 tag 的', () => {
    expect(evaluateValue({ mode: 'single', a: kw }, { [KW]: v(46800) })).toMatchObject({ text: '46,800', unit: 'kW', tone: 'normal', reason: 'ok' });
  });

  it('自訂單位與小數位；空字串不顯示單位', () => {
    expect(evaluateValue({ mode: 'single', a: kw, unit: 'MW', decimals: 1 }, { [KW]: v(46.8) })).toMatchObject({ text: '46.8', unit: 'MW' });
    expect(evaluateValue({ mode: 'single', a: kw, unit: '' }, { [KW]: v(46800) }).unit).toBe('');
  });

  it('比值：A / B', () => {
    expect(evaluateValue(ffu, { [RUN]: v(209, { unit: '台' }), [TOT]: v(212, { unit: '台' }) })).toMatchObject({ text: '209 / 212', unit: '台', tone: 'normal' });
  });

  it('OOS 紅、OOC 黃、沒資料灰', () => {
    expect(evaluateValue({ mode: 'single', a: kw }, { [KW]: v(55000, { isOOS: true }) }).tone).toBe('red');
    expect(evaluateValue({ mode: 'single', a: kw }, { [KW]: v(49000, { isOOC: true }) }).tone).toBe('yellow');
    expect(evaluateValue({ mode: 'single', a: kw }, { [KW]: v(null) })).toMatchObject({ text: '—', tone: 'gray', reason: 'nodata' });
    expect(evaluateValue(ffu, { [RUN]: v(209) })).toMatchObject({ text: '209 / —', tone: 'gray', reason: 'nodata' });
  });

  it('沒選 tag、tag 不存在', () => {
    expect(evaluateValue({ mode: 'single' }, {}).reason).toBe('empty');
    expect(evaluateValue({ mode: 'ratio', a: kw }, {}).reason).toBe('empty');
    expect(evaluateValue({ mode: 'single', a: { site: 'f18p2', tag: 'NOPE' } }, {}).reason).toBe('invalid');
  });

  it('formatNumber', () => {
    expect(formatNumber(1234.567, 2)).toBe('1,234.57');
    expect(formatNumber(0.5, 0)).toBe('1');
  });
});
