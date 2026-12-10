import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SITES } from '../../catalog/catalog';
import { tagKey } from '../../lib/blocks';
import { FDM_TAG_BY_KEY, FDM_TAGS, type TagInfo } from '../../lib/fdm';
import { evaluateValue, valueRefs, type ValueResult } from '../../lib/value';
import { useFdm } from '../../state/FdmContext';
import type { BlockSize, PageBlock, TagRef, TagValue, ValueProps } from '../../types';
import { ValueIcon } from '../icons';
import type { BlockDefinition, EditorProps, RenderProps } from '../types';

/** 各尺寸的大小：小只有一行數字，中、大在上方加名稱 */
export const VALUE_SIZE: Record<BlockSize, { w: number; h: number }> = { S: { w: 128, h: 40 }, M: { w: 184, h: 72 }, L: { w: 272, h: 112 } };

function useValue(p: ValueProps): ValueResult {
  const { snapshot } = useFdm();
  return useMemo(() => evaluateValue(p, snapshot.tags), [p, snapshot.tags]);
}

const MESSAGE: Record<ValueResult['reason'], string> = {
  ok: '',
  empty: '尚未選擇 InSQL tag',
  invalid: 'InSQL tag 無效',
  nodata: '沒有收到資料',
};

/** 各尺寸的數字字級；數字太長時自動縮小，積木大小不變、數字也不會被截掉 */
const NUM_FONT: Record<BlockSize, number> = { S: 17, M: 26, L: 42 };
const MIN_FONT = 11;
const SEP = ' / ';
/** 估計放得下的字級：等寬數字約 0.62 em（留餘裕算 0.68）、比值的「/」約 1 em；單位字級是數字的一半 */
function fitFont(size: BlockSize, text: string, unit: string) {
  const avail = VALUE_SIZE[size].w - (size === 'S' ? 20 : 24);
  const seps = text.split(SEP).length - 1;
  const unitEm = unit ? 0.3 + [...unit].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 0.5 : 0.3), 0) : 0;
  const em = (text.length - seps * SEP.length) * 0.68 + seps + unitEm;
  return Math.max(MIN_FONT, Math.min(NUM_FONT[size], Math.floor(avail / em)));
}

function ValueRender({ block }: RenderProps<ValueProps>) {
  const r = useValue(block.props);
  const name = block.title || '數值';
  const full = `${r.text}${r.unit ? ` ${r.unit}` : ''}`;
  const shown = r.reason !== 'empty' && r.reason !== 'invalid';
  // 中、大尺寸：單位放在數字旁會讓數字縮得太小時，改放到名稱那一行，數字用滿整個寬度
  const unitUp = shown && !!r.unit && block.size !== 'S' && fitFont(block.size, r.text, r.unit) < NUM_FONT[block.size] * 0.85;
  const inlineUnit = shown && !unitUp ? r.unit : '';
  // 先用估計的字級，再實際量一次：還放不下就逐步縮小（不同字型、全形字都準）
  const num = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = num.current;
    if (!el || !shown) return;
    let px = fitFont(block.size, r.text, inlineUnit);
    el.style.fontSize = `${px}px`;
    while (el.scrollWidth > el.clientWidth && px > MIN_FONT) el.style.fontSize = `${--px}px`;
  }, [block.size, r.text, inlineUnit, shown]);
  return (
    <div
      className={`valblk valblk--${block.size} valblk--${r.tone}`}
      role="img"
      aria-label={`${name}：${r.reason === 'ok' || r.reason === 'nodata' ? full : MESSAGE[r.reason]}`}
      title={`${name}：${full}${r.reason === 'ok' ? '' : `（${MESSAGE[r.reason]}）`}`}
    >
      {block.size !== 'S' && (
        <span className="valblk__cap">
          <span className="valblk__name">{name}</span>
          {unitUp && <span className="valblk__capunit">{r.unit}</span>}
        </span>
      )}
      <span ref={num} className="valblk__num">
        {shown
          ? r.text.split(SEP).map((t, i) => (i ? [<span key={`s${i}`} className="valblk__sep">{SEP}</span>, t] : t))
          : <span className="valblk__msg">{MESSAGE[r.reason]}</span>}
        {inlineUnit && <>{' '}<small className="valblk__unit">{inlineUnit}</small></>}
      </span>
    </div>
  );
}

/** 從 InSQL 的 Tag 主檔搜尋並選取 */
export function TagBrowser({ selected, onPick }: { selected?: string; onPick: (t: TagInfo) => void }) {
  const [q, setQ] = useState('');
  const [site, setSite] = useState('');
  const matches = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return FDM_TAGS.filter((t) => {
      if (site && t.siteId !== site) return false;
      const hay = `${t.siteName} ${t.systemName} ${t.name} ${t.desc} ${t.unit}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [q, site]);
  return (
    <div className="tp__panel tp__panel--inline">
      <div className="tp__search">
        <input type="search" value={q} placeholder="搜尋 tag 名稱、說明或單位，例如 kW、FFU、TOC" aria-label="搜尋 InSQL tag" onChange={(e) => setQ(e.target.value)} />
        <select value={site} onChange={(e) => setSite(e.target.value)} aria-label="篩選廠區">
          <option value="">全部廠區</option>
          {SITES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <ul className="tp__list" role="listbox" aria-label="InSQL tag 清單">
        {matches.slice(0, 60).map((t) => {
          const on = t.key === selected;
          return (
            <li key={t.key}>
              <button type="button" role="option" aria-selected={on} className={on ? 'is-on' : ''} onClick={() => onPick(t)}>
                <span><b>{t.siteName}</b> · <code>{t.name}</code>{on && <em className="tp__added">已選取</em>}</span>
                <small>{t.desc}{t.unit ? ` · ${t.unit}` : ''} · {t.systemName}</small>
              </button>
            </li>
          );
        })}
        {matches.length === 0 && <li className="tp__none">找不到符合的 InSQL tag</li>}
        {matches.length > 60 && <li className="tp__none">還有 {matches.length - 60} 個，請輸入關鍵字縮小範圍</li>}
      </ul>
    </div>
  );
}

const SLOT_LABEL = { a: '分子', b: '分母' } as const;

function ValueEditor({ block, onProps }: EditorProps<ValueProps>) {
  const { lookupTags } = useFdm();
  const p = block.props;
  const r = useValue(p);
  const [slot, setSlot] = useState<'a' | 'b'>('a');
  const target = p.mode === 'ratio' ? slot : 'a';
  const pick = (t: TagInfo) => {
    onProps({ [target]: { site: t.siteId, tag: t.name } satisfies TagRef });
    lookupTags([t.key]);
    if (p.mode === 'ratio' && target === 'a' && !p.b) setSlot('b');
  };
  const show = (key: 'a' | 'b') => {
    const ref = p[key];
    const part = r.parts.find((x) => ref && x.ref === ref);
    if (!ref) return <span>還沒有選擇</span>;
    return (
      <>
        <code>{ref.tag}</code>
        <span>{part?.info ? `${part.info.siteName} · ${part.info.desc}` : 'InSQL 找不到這個 tag，請重新選擇'}</span>
        {part?.info && <span className="vtpick__val">目前值 <b className="mono">{part.reading?.value == null ? '—' : part.reading.value.toLocaleString('en-US', { maximumFractionDigits: part.info.decimals })}</b> {part.info.unit}</span>}
      </>
    );
  };
  const tagUnit = r.parts[0]?.info?.unit ?? '';

  return (
    <>
      <section className="be__sec" aria-labelledby="sec-vmode">
        <h3 id="sec-vmode">顯示方式</h3>
        <div className="seg" role="group" aria-label="顯示方式">
          <button type="button" className={p.mode === 'single' ? 'is-on' : ''} aria-pressed={p.mode === 'single'} onClick={() => onProps({ mode: 'single' })}>單一數值 <em>1,234 kW</em></button>
          <button type="button" className={p.mode === 'ratio' ? 'is-on' : ''} aria-pressed={p.mode === 'ratio'} onClick={() => onProps({ mode: 'ratio' })}>比值 <em>212 / 212</em></button>
        </div>
      </section>

      <section className="be__sec" aria-labelledby="sec-vsrc">
        <h3 id="sec-vsrc">InSQL tag <small>數字來自 InSQL tag 的最新值；tag 超出規格（OOS）顯示紅色、超出管制（OOC）顯示黃色</small></h3>
        {p.mode === 'ratio' ? (
          <div className="valpick">
            {(['a', 'b'] as const).map((k) => (
              <button key={k} type="button" className={`vtpick valpick__slot ${slot === k ? 'is-on' : ''}`} aria-pressed={slot === k} onClick={() => setSlot(k)}>
                <b className="valpick__label">{SLOT_LABEL[k]}</b>
                {show(k)}
              </button>
            ))}
          </div>
        ) : (
          <div className={`vtpick ${r.reason === 'invalid' ? 'is-bad' : ''}`} aria-live="polite">{show('a')}</div>
        )}
        {p.mode === 'ratio' && <p className="valpick__hint">正在選：<b>{SLOT_LABEL[slot]}</b>（點上方切換）</p>}
        <TagBrowser selected={p[target] ? tagKey(p[target]!.site, p[target]!.tag) : undefined} onPick={pick} />
      </section>

      <section className="be__sec" aria-labelledby="sec-vtext">
        <h3 id="sec-vtext">文字 <small>數字後面的文字；沒填就用 tag 的單位</small></h3>
        <div className="be__pair">
          <div className="ef">
            <label htmlFor="val-unit">單位／後綴</label>
            <input
              id="val-unit" className="ef__input ef__input--plain" maxLength={20} placeholder={tagUnit || '例：kW、台'}
              value={p.unit ?? ''} onChange={(e) => onProps({ unit: e.target.value === '' ? undefined : e.target.value })}
            />
          </div>
          <div className="ef">
            <label htmlFor="val-dec">小數位</label>
            <select id="val-dec" className="ef__input ef__input--plain" value={p.decimals ?? ''} onChange={(e) => onProps({ decimals: e.target.value === '' ? undefined : Number(e.target.value) })}>
              <option value="">自動（依 tag 設定）</option>
              {[0, 1, 2, 3].map((d) => <option key={d} value={d}>{d} 位</option>)}
            </select>
          </div>
        </div>
      </section>

      <p className="be__note">數值積木只負責顯示，不影響燈號；燈號仍由上游的 virtual tag 判定。數值和燈號一樣，只在開頁與按重新整理時取值。</p>
    </>
  );
}

/** 來源 InSQL tag 清單：數值、OOC／OOS（數值積木、量表的說明共用） */
export function TagSourceList({ refs, values, note }: { refs: TagRef[]; values: Record<string, TagValue> | undefined; note: string }) {
  return (
    <section className="valsrc" aria-label="來源 InSQL tag">
      <h3>來源 InSQL tag</h3>
      <ul>
        {refs.map((ref, i) => {
          const key = tagKey(ref.site, ref.tag);
          const info = FDM_TAG_BY_KEY.get(key);
          const reading = values?.[key];
          const v = reading?.value;
          const flag = !info || v == null ? null : reading!.isOOS ? 'OOS' : reading!.isOOC ? 'OOC' : null;
          return (
            <li key={`${key}-${i}`}>
              <code>{ref.tag}</code>
              <span className="valsrc__desc">{info ? `${info.siteName} · ${info.desc}` : 'InSQL 找不到這個 tag'}</span>
              <b className="valsrc__val mono">{v == null ? '—' : `${v.toLocaleString('en-US', { maximumFractionDigits: info?.decimals ?? 0 })}${info?.unit ? ` ${info.unit}` : ''}`}</b>
              {flag && <span className={`valsrc__flag valsrc__flag--${flag.toLowerCase()}`}>{flag === 'OOS' ? '超出規格 OOS' : '超出管制 OOC'}</span>}
            </li>
          );
        })}
      </ul>
      <p className="valsrc__note">{note}</p>
    </section>
  );
}

/** 檢視頁點數值積木（以及編輯預覽下方）：列出來源 tag 的數值與 OOC／OOS */
function ValueExplain({ block }: { block: PageBlock<ValueProps> }) {
  const { snapshot } = useFdm();
  const refs = valueRefs(block.props);
  if (refs.length === 0) return <p className="be__note">尚未選擇 InSQL tag。</p>;
  return <TagSourceList refs={refs} values={snapshot.tags} note="數值積木只顯示，不影響燈號。" />;
}

export const valueBlock: BlockDefinition<ValueProps> = {
  type: 'value',
  label: '數值',
  description: '顯示 InSQL tag 的數字＋文字，例如 1,234 kW；或兩個 tag 的比值，例如 212 / 212。',
  category: '數值',
  icon: <ValueIcon />,
  defaultProps: () => ({ mode: 'single' }),
  defaultTitle: (n) => `數值 ${n}`,
  defaultSize: 'M',
  fixedHeight: true,
  footprint: (b) => VALUE_SIZE[b.size],
  Render: ValueRender,
  Editor: ValueEditor,
  Explain: ValueExplain,
};
