import { useMemo } from 'react';
import { tagKey } from '../../lib/blocks';
import type { TagInfo } from '../../lib/fdm';
import { evaluateGauge, tickText, type GaugeResult } from '../../lib/gauge';
import { useFdm } from '../../state/FdmContext';
import type { BlockSize, GaugeProps, PageBlock, TagRef } from '../../types';
import { GaugeIcon } from '../icons';
import { TagBrowser, TagSourceList } from '../value';
import type { BlockDefinition, EditorProps, RenderProps } from '../types';

/** 各尺寸的大小：寬度和數值積木一致，方便並排 */
export const GAUGE_SIZE: Record<BlockSize, { w: number; h: number }> = { S: { w: 128, h: 64 }, M: { w: 184, h: 128 }, L: { w: 272, h: 184 } };

const MESSAGE: Record<GaugeResult['reason'], string> = { ok: '', empty: '尚未選擇 InSQL tag', invalid: 'InSQL tag 無效', nodata: '沒有收到資料' };
const NUM_FONT: Record<BlockSize, number> = { S: 14, M: 22, L: 34 };

function useGauge(p: GaugeProps): GaugeResult {
  const { snapshot } = useFdm();
  return useMemo(() => evaluateGauge(p, snapshot.tags), [p, snapshot.tags]);
}

/** 半圓儀表：0～1 的位置換成半圓上的角度（左 180° → 右 0°） */
const R = 40, CX = 50, CY = 48;
const point = (t: number, r = R) => {
  const a = Math.PI * (1 - t);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const;
};
const arcPath = (from: number, to: number) => {
  const [x1, y1] = point(from), [x2, y2] = point(to);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

function Arc({ r }: { r: GaugeResult }) {
  const needle = r.pos != null && point(r.pos, R - 4);
  return (
    <svg className="gauge__svg" viewBox="0 0 100 54" aria-hidden="true">
      <path d={arcPath(0, 1)} className="gauge__track" />
      {r.zones.map((z, i) => <path key={i} d={arcPath(z.from, z.to)} className={`gauge__zone gauge__zone--${z.tone}`} />)}
      {r.marks.map((m, i) => {
        const [x1, y1] = point(m.at, R - 7), [x2, y2] = point(m.at, R + 5);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={`gauge__mark gauge__mark--${m.kind}`} />;
      })}
      {needle && <line x1={CX} y1={CY} x2={needle[0]} y2={needle[1]} className="gauge__needle" />}
      <circle cx={CX} cy={CY} r={3.2} className="gauge__hub" />
    </svg>
  );
}

function Bar({ r }: { r: GaugeResult }) {
  return (
    <span className="gauge__bar" aria-hidden="true">
      <span className="gauge__track-bar">
        {r.zones.map((z, i) => <span key={i} className={`gauge__seg gauge__zone--${z.tone}`} style={{ left: `${z.from * 100}%`, width: `${(z.to - z.from) * 100}%` }} />)}
      </span>
      {r.marks.map((m, i) => <span key={i} className={`gauge__tick gauge__mark--${m.kind}`} style={{ left: `${m.at * 100}%` }} />)}
      {r.pos != null && <span className="gauge__pin" style={{ left: `${r.pos * 100}%` }} />}
    </span>
  );
}

function GaugeRender({ block }: RenderProps<GaugeProps>) {
  const p = block.props;
  const r = useGauge(p);
  const name = block.title || '量表';
  const shown = r.reason === 'ok' || r.reason === 'nodata';
  // 小尺寸空間有限：一律用橫條
  const style = block.size === 'S' ? 'bar' : p.style;
  const limits = r.marks.map((m) => `${m.kind === 'oos' ? '規格' : '管制'} ${tickText(m.value)}`).join('、');
  return (
    <div
      className={`gauge gauge--${block.size} gauge--${style} gauge--${r.tone}`}
      role="img"
      aria-label={`${name}：${shown ? `${r.text} ${r.unit}` : MESSAGE[r.reason]}${limits ? `（${limits}）` : ''}`}
      title={`${name}：${shown ? `${r.text} ${r.unit}` : MESSAGE[r.reason]}${r.outside ? '（超出刻度範圍）' : ''}${limits ? `\n界限：${limits}` : ''}`}
    >
      {block.size !== 'S' && <span className="gauge__cap">{name}</span>}
      {style === 'arc' ? <Arc r={r} /> : <Bar r={r} />}
      <span className="gauge__read">
        {style === 'arc' && block.size !== 'S' && <small className="gauge__end">{tickText(r.min)}</small>}
        <span className="gauge__num" style={{ fontSize: NUM_FONT[block.size] }}>
          {shown ? <>{r.text}{r.unit && <small className="gauge__unit"> {r.unit}</small>}</> : <span className="gauge__msg">{MESSAGE[r.reason]}</span>}
        </span>
        {style === 'arc' && block.size !== 'S' && <small className="gauge__end">{tickText(r.max)}</small>}
      </span>
      {style === 'bar' && block.size !== 'S' && (
        <span className="gauge__ends" aria-hidden="true"><small>{tickText(r.min)}</small><small>{tickText(r.max)}</small></span>
      )}
    </div>
  );
}

const numOrUndef = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));

function GaugeEditor({ block, onProps }: EditorProps<GaugeProps>) {
  const { lookupTags } = useFdm();
  const p = block.props;
  const r = useGauge(p);
  const auto = evaluateGauge({ ...p, min: undefined, max: undefined }, undefined);
  const rangeBad = p.min != null && p.max != null && p.min >= p.max;
  const pick = (t: TagInfo) => {
    onProps({ tag: { site: t.siteId, tag: t.name } satisfies TagRef });
    lookupTags([t.key]);
  };
  const l = r.info?.limits;
  return (
    <>
      <section className="be__sec" aria-labelledby="sec-gstyle">
        <h3 id="sec-gstyle">樣式 <small>小尺寸一律顯示橫條</small></h3>
        <div className="seg" role="group" aria-label="樣式">
          <button type="button" className={p.style === 'arc' ? 'is-on' : ''} aria-pressed={p.style === 'arc'} onClick={() => onProps({ style: 'arc' })}>半圓儀表</button>
          <button type="button" className={p.style === 'bar' ? 'is-on' : ''} aria-pressed={p.style === 'bar'} onClick={() => onProps({ style: 'bar' })}>橫條</button>
        </div>
      </section>

      <section className="be__sec" aria-labelledby="sec-gsrc">
        <h3 id="sec-gsrc">InSQL tag <small>指針是最新值；刻度上的黃、紅區段與刻線是上游 tag 主檔的管制（OOC）、規格（OOS）界限</small></h3>
        <div className={`vtpick ${r.reason === 'invalid' ? 'is-bad' : ''}`} aria-live="polite">
          {p.tag ? (
            <>
              <code>{p.tag.tag}</code>
              <span>{r.info ? `${r.info.siteName} · ${r.info.desc}` : 'InSQL 找不到這個 tag，請重新選擇'}</span>
              {r.info && <span className="vtpick__val">目前值 <b className="mono">{r.text}</b> {r.info.unit}</span>}
            </>
          ) : <span>還沒有選擇</span>}
        </div>
        {l && (
          <p className="gauge-limits">
            界限：{[['管制下限', l.oocLow], ['管制上限', l.oocHigh], ['規格下限', l.oosLow], ['規格上限', l.oosHigh]].filter(([, v]) => v != null).map(([k, v]) => `${k} ${v}`).join('、') || '這個 tag 沒有界限（只顯示數值）'}
          </p>
        )}
        <TagBrowser selected={p.tag ? tagKey(p.tag.site, p.tag.tag) : undefined} onPick={pick} />
      </section>

      <section className="be__sec" aria-labelledby="sec-grange">
        <h3 id="sec-grange">刻度與文字 <small>刻度沒填時依界限與目前值自動決定（目前自動為 {tickText(auto.min)}～{tickText(auto.max)}）</small></h3>
        <div className="be__pair be__pair--4">
          <div className="ef">
            <label htmlFor="g-min">最小值</label>
            <input id="g-min" className="ef__input ef__input--plain" inputMode="decimal" placeholder="自動" defaultValue={p.min ?? ''} onChange={(e) => onProps({ min: numOrUndef(e.target.value) })} />
          </div>
          <div className="ef">
            <label htmlFor="g-max">最大值</label>
            <input id="g-max" className="ef__input ef__input--plain" inputMode="decimal" placeholder="自動" defaultValue={p.max ?? ''} onChange={(e) => onProps({ max: numOrUndef(e.target.value) })} />
          </div>
          <div className="ef">
            <label htmlFor="g-unit">單位</label>
            <input id="g-unit" className="ef__input ef__input--plain" maxLength={20} placeholder={r.info?.unit || '例：ppb'} value={p.unit ?? ''} onChange={(e) => onProps({ unit: e.target.value === '' ? undefined : e.target.value })} />
          </div>
          <div className="ef">
            <label htmlFor="g-dec">小數位</label>
            <select id="g-dec" className="ef__input ef__input--plain" value={p.decimals ?? ''} onChange={(e) => onProps({ decimals: e.target.value === '' ? undefined : Number(e.target.value) })}>
              <option value="">自動</option>
              {[0, 1, 2, 3].map((d) => <option key={d} value={d}>{d} 位</option>)}
            </select>
          </div>
        </div>
        {rangeBad && <p className="be__warn" role="alert">最小值要小於最大值，目前改用自動刻度。</p>}
      </section>

      <p className="be__note">量表只負責顯示，不影響燈號；界限由上游提供，前端不判定。和燈號一樣只在開頁與按重新整理時取值。</p>
    </>
  );
}

function GaugeExplain({ block }: { block: PageBlock<GaugeProps> }) {
  const { snapshot } = useFdm();
  const r = useGauge(block.props);
  if (!block.props.tag) return <p className="be__note">尚未選擇 InSQL tag。</p>;
  return <TagSourceList refs={[block.props.tag]} values={snapshot.tags} note={`刻度 ${tickText(r.min)}～${tickText(r.max)}${r.outside ? '，目前值超出刻度範圍' : ''}。量表只顯示，不影響燈號。`} />;
}

export const gaugeBlock: BlockDefinition<GaugeProps> = {
  type: 'gauge',
  label: '量表',
  description: '用半圓儀表或橫條顯示 InSQL tag 的值，並標出管制、規格界限。',
  category: '數值',
  icon: <GaugeIcon />,
  defaultProps: () => ({ style: 'arc' }),
  defaultTitle: (n) => `量表 ${n}`,
  defaultSize: 'M',
  fixedHeight: true,
  footprint: (b) => GAUGE_SIZE[b.size],
  Render: GaugeRender,
  Editor: GaugeEditor,
  Explain: GaugeExplain,
};
