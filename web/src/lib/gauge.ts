import type { GaugeProps, TagLimits, TagValue } from '../types';
import { tagKey } from './blocks';
import { FDM_TAG_BY_KEY, type TagInfo } from './fdm';
import { formatNumber, type ValueTone } from './value';

/** 刻度上的一段顏色：界限之間正常、管制到規格之間黃、超出規格紅（只是把上游給的界限畫出來，不做判定） */
export interface GaugeZone {
  /** 0～1，刻度上的位置 */
  from: number;
  to: number;
  tone: 'green' | 'yellow' | 'red';
}

export interface GaugeMark {
  at: number;
  value: number;
  kind: 'ooc' | 'oos';
}

export interface GaugeResult {
  reason: 'ok' | 'empty' | 'invalid' | 'nodata';
  /** 數字的顏色：依上游的 OOS／OOC 旗標；沒有資料灰 */
  tone: ValueTone;
  text: string;
  unit: string;
  min: number;
  max: number;
  /** 指針位置 0～1；沒有資料為 null。超出刻度時停在兩端 */
  pos: number | null;
  /** 目前值超出刻度範圍 */
  outside: boolean;
  zones: GaugeZone[];
  marks: GaugeMark[];
  key?: string;
  info?: TagInfo;
  reading?: TagValue;
}

const limitValues = (l: TagLimits) => [l.oosLow, l.oocLow, l.oocHigh, l.oosHigh].filter((x): x is number => x != null);

/** 1、2、5 × 10ⁿ 的刻度間距 */
function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

/**
 * 自動刻度範圍：涵蓋所有界限與目前值，兩端各留一些空間，再對齊到整齊的數字。
 * 只有上限（例如 TOC）且都是正數時從 0 開始。
 */
export function autoRange(limits: TagLimits, value: number | null): [number, number] {
  const pts = [...limitValues(limits), ...(value != null ? [value] : [])];
  if (pts.length === 0) return [0, 100];
  const lo0 = Math.min(...pts), hi0 = Math.max(...pts);
  const span = hi0 - lo0 || Math.abs(hi0) || 1;
  const hasLow = limits.oocLow != null || limits.oosLow != null;
  let lo = hasLow || lo0 < 0 ? lo0 - span * 0.3 : 0;
  if (lo0 >= 0 && lo < 0) lo = 0;
  const hi = hi0 + span * 0.3;
  const step = niceStep((hi - lo) / 5);
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}

/** 在刻度上的位置 0～1 */
const at = (v: number, min: number, max: number) => Math.min(1, Math.max(0, (v - min) / (max - min)));

function zonesOf(l: TagLimits, min: number, max: number): GaugeZone[] {
  if (limitValues(l).length === 0) return [];
  const toneAt = (v: number): GaugeZone['tone'] =>
    (l.oosLow != null && v < l.oosLow) || (l.oosHigh != null && v > l.oosHigh) ? 'red'
    : (l.oocLow != null && v < l.oocLow) || (l.oocHigh != null && v > l.oocHigh) ? 'yellow' : 'green';
  const cuts = [...new Set([min, ...limitValues(l).filter((v) => v > min && v < max), max])].sort((a, b) => a - b);
  const out: GaugeZone[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const tone = toneAt((cuts[i] + cuts[i + 1]) / 2);
    const from = at(cuts[i], min, max), to = at(cuts[i + 1], min, max);
    const last = out[out.length - 1];
    if (last && last.tone === tone) last.to = to;
    else out.push({ from, to, tone });
  }
  return out;
}

/** 依目前的 FDM 資料算出量表要畫的內容 */
export function evaluateGauge(p: GaugeProps, values: Record<string, TagValue> | undefined): GaugeResult {
  const key = p.tag ? tagKey(p.tag.site, p.tag.tag) : undefined;
  const info = key ? FDM_TAG_BY_KEY.get(key) : undefined;
  const reading = key ? values?.[key] : undefined;
  const value = reading?.value ?? null;
  const limits = info?.limits ?? {};
  const unit = p.unit ?? info?.unit ?? '';
  const custom = p.min != null && p.max != null && p.min < p.max;
  const [min, max] = custom ? [p.min!, p.max!] : autoRange(limits, value);
  const base = {
    unit, min, max, key, info, reading,
    zones: zonesOf(limits, min, max),
    marks: ([['oocLow', 'ooc'], ['oocHigh', 'ooc'], ['oosLow', 'oos'], ['oosHigh', 'oos']] as const)
      .flatMap(([k, kind]) => (limits[k] != null && limits[k]! >= min && limits[k]! <= max ? [{ at: at(limits[k]!, min, max), value: limits[k]!, kind }] : [])),
  };
  if (!p.tag) return { ...base, reason: 'empty', tone: 'gray', text: '—', pos: null, outside: false };
  if (!info) return { ...base, reason: 'invalid', tone: 'gray', text: '—', pos: null, outside: false };
  if (value == null) return { ...base, reason: 'nodata', tone: 'gray', text: '—', pos: null, outside: false };
  const tone: ValueTone = reading!.isOOS ? 'red' : reading!.isOOC ? 'yellow' : 'normal';
  return {
    ...base, reason: 'ok', tone,
    text: formatNumber(value, p.decimals ?? reading!.decimals ?? info.decimals),
    pos: at(value, min, max),
    outside: value < min || value > max,
  };
}

/** 刻度兩端的數字：去掉多餘的小數 */
export const tickText = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(Number(n.toPrecision(4))));
