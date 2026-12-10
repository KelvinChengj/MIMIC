import type { BlockSize, FrameProps } from '../../types';
import { FrameIcon } from '../icons';
import type { BlockDefinition, EditorProps, RenderProps } from '../types';

export const FRAME_TONES: { id: FrameProps['tone']; label: string }[] = [
  { id: 'neutral', label: '灰' },
  { id: 'blue', label: '藍' },
  { id: 'green', label: '綠' },
  { id: 'amber', label: '橙' },
  { id: 'red', label: '紅' },
];
export const FRAME_MIN = { w: 80, h: 60 };
export const FRAME_MAX = { w: 5000, h: 5000 };
/** 小、中、大只改標籤字級，框的大小由寬高決定 */
const LABEL_FONT: Record<BlockSize, number> = { S: 12, M: 14, L: 18 };

function FrameRender({ block }: RenderProps<FrameProps>) {
  const p = block.props;
  return (
    <div className={`frameblk frameblk--${p.tone} frameblk--${p.line}`} role="group" aria-label={block.title ? `區域：${block.title}` : '區域框'}>
      {block.title && <span className="frameblk__label" style={{ fontSize: LABEL_FONT[block.size] }}>{block.title}</span>}
      {/* 編輯時只有邊框可以點選、拖曳；框內空白處仍可框選或點框裡的積木 */}
      <span className="frameblk__edge frameblk__edge--t" />
      <span className="frameblk__edge frameblk__edge--r" />
      <span className="frameblk__edge frameblk__edge--b" />
      <span className="frameblk__edge frameblk__edge--l" />
    </div>
  );
}

const clampInt = (v: string, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && v.trim() !== '' ? Math.min(max, Math.max(min, n)) : fallback;
};

function FrameEditor({ block, onProps }: EditorProps<FrameProps>) {
  const p = block.props;
  return (
    <>
      <section className="be__sec" aria-labelledby="sec-fstyle">
        <h3 id="sec-fstyle">外觀 <small>積木名稱就是框上的標籤（可留空）；小、中、大調整標籤字級</small></h3>
        <div className="frame-tones" role="group" aria-label="顏色">
          {FRAME_TONES.map((t) => (
            <button key={t.id} type="button" className={`frame-tone frameblk--${t.id} ${p.tone === t.id ? 'is-on' : ''}`} aria-pressed={p.tone === t.id} onClick={() => onProps({ tone: t.id })}>
              <i aria-hidden="true" />{t.label}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="框線">
          <button type="button" className={p.line === 'dashed' ? 'is-on' : ''} aria-pressed={p.line === 'dashed'} onClick={() => onProps({ line: 'dashed' })}>虛線框</button>
          <button type="button" className={p.line === 'solid' ? 'is-on' : ''} aria-pressed={p.line === 'solid'} onClick={() => onProps({ line: 'solid' })}>實線淡底</button>
        </div>
      </section>
      <section className="be__sec" aria-labelledby="sec-fsize">
        <h3 id="sec-fsize">大小 <small>也可以在畫布上選取後拖曳右下角調整；有底圖時是底圖像素</small></h3>
        <div className="be__pair">
          <div className="ef">
            <label htmlFor="f-w">寬</label>
            <input id="f-w" type="number" className="ef__input ef__input--plain" min={FRAME_MIN.w} max={FRAME_MAX.w} step={10} value={p.w} onChange={(e) => onProps({ w: clampInt(e.target.value, FRAME_MIN.w, FRAME_MAX.w, p.w) })} />
          </div>
          <div className="ef">
            <label htmlFor="f-h">高</label>
            <input id="f-h" type="number" className="ef__input ef__input--plain" min={FRAME_MIN.h} max={FRAME_MAX.h} step={10} value={p.h} onChange={(e) => onProps({ h: clampInt(e.target.value, FRAME_MIN.h, FRAME_MAX.h, p.h) })} />
          </div>
        </div>
      </section>
      <p className="be__note">區域框畫在其他積木下面，只是排版用：不影響燈號，移動框時框裡的積木不會跟著動（要一起移動請框選）。</p>
    </>
  );
}

export const frameBlock: BlockDefinition<FrameProps> = {
  type: 'frame',
  label: '區域框',
  description: '在畫布或底圖上畫一個有標題的框，把相關積木圈成一區。',
  category: '版面',
  icon: <FrameIcon />,
  defaultProps: () => ({ w: 320, h: 200, tone: 'blue', line: 'dashed' }),
  defaultTitle: (n) => `區域 ${n}`,
  defaultSize: 'M',
  backdrop: true,
  reshape: { min: FRAME_MIN, max: FRAME_MAX },
  fixedHeight: true,
  footprint: (b) => ({ w: b.props.w, h: b.props.h }),
  Render: FrameRender,
  Editor: FrameEditor,
};
