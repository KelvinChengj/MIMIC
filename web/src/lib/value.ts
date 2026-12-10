import type { TagRef, TagValue, ValueProps } from '../types';
import { tagKey } from './blocks';
import { FDM_TAG_BY_KEY, type TagInfo } from './fdm';

export type ValueTone = 'normal' | 'yellow' | 'red' | 'gray';

export interface ValuePart {
  ref: TagRef;
  key: string;
  /** InSQL 的 Tag 主檔裡有這個 tag */
  info?: TagInfo;
  reading?: TagValue;
}

export interface ValueResult {
  /** 數字部分，例如「24,600」或「209 / 212」；沒有資料為「—」 */
  text: string;
  /** 數字後面的文字 */
  unit: string;
  /** 顏色：任一 tag OOS → 紅、OOC → 黃；沒有資料 → 灰 */
  tone: ValueTone;
  reason: 'ok' | 'empty' | 'invalid' | 'nodata';
  parts: ValuePart[];
}

/** 千分位、固定小數位 */
export const formatNumber = (n: number, decimals: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** 數值積木要哪些 InSQL tag（比值模式兩個） */
export function valueRefs(p: ValueProps): TagRef[] {
  return (p.mode === 'ratio' ? [p.a, p.b] : [p.a]).filter((r): r is TagRef => !!r);
}

/** 依目前的 FDM 資料算出數值積木要顯示的內容 */
export function evaluateValue(p: ValueProps, values: Record<string, TagValue> | undefined): ValueResult {
  const need = p.mode === 'ratio' ? 2 : 1;
  const parts: ValuePart[] = valueRefs(p).map((ref) => {
    const key = tagKey(ref.site, ref.tag);
    return { ref, key, info: FDM_TAG_BY_KEY.get(key), reading: values?.[key] };
  });
  const unit = p.unit ?? parts[0]?.info?.unit ?? '';
  if (parts.length < need) return { text: '—', unit, tone: 'gray', reason: 'empty', parts };
  if (parts.some((x) => !x.info)) return { text: '—', unit, tone: 'gray', reason: 'invalid', parts };
  const fmt = (x: ValuePart) =>
    x.reading?.value == null ? '—' : formatNumber(x.reading.value, p.decimals ?? x.reading.decimals ?? x.info!.decimals);
  const text = parts.map(fmt).join(' / ');
  if (parts.some((x) => x.reading?.value == null)) return { text, unit, tone: 'gray', reason: 'nodata', parts };
  const tone: ValueTone = parts.some((x) => x.reading!.isOOS) ? 'red' : parts.some((x) => x.reading!.isOOC) ? 'yellow' : 'normal';
  return { text, unit, tone, reason: 'ok', parts };
}
