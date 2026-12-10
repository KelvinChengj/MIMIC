import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collectStats, statsPages } from '../../lib/stats';
import { STATUS_META } from '../../lib/status';
import { useDutyPages, useTagIndex } from '../../state/derived';
import { useUserPages } from '../../state/UserPagesContext';
import type { BlockSize, PageBlock, StatsProps, Status } from '../../types';
import { useHostPage } from '../HostPage';
import { StatsIcon } from '../icons';
import type { BlockDefinition, EditorProps, RenderProps } from '../types';

export const STATS_SIZE: Record<BlockSize, { w: number; h: number }> = { S: { w: 168, h: 40 }, M: { w: 240, h: 88 }, L: { w: 320, h: 144 } };
/** 顯示順序和燈號說明一致：紅、黃、綠、灰 */
const ORDER: Status[] = ['red', 'yellow', 'green', 'gray'];

function useStats(p: StatsProps) {
  const host = useHostPage();
  const { getPage } = useUserPages();
  const index = useTagIndex();
  return useMemo(() => {
    const pages = statsPages(p, host, getPage);
    return { pages, ...collectStats(pages, index) };
  }, [p, host, getPage, index]);
}

const scopeText = (p: StatsProps, n: number, hostLayer?: string) =>
  p.scope === 'self' ? (hostLayer === 'command' ? `這頁引用的 ${n} 個值班情境` : '這一頁') : `${n} 個值班情境頁`;

function StatsRender({ block }: RenderProps<StatsProps>) {
  const host = useHostPage();
  const s = useStats(block.props);
  const name = block.title || '燈號統計';
  const counts = ORDER.map((st) => `${STATUS_META[st].label} ${s.sum[st]}`).join('、');
  const where = scopeText(block.props, s.pages.length, host?.layer);
  return (
    <div
      className={`stats stats--${block.size} stats--${s.sum.total ? s.sum.status : 'none'}`}
      role="img"
      aria-label={`${name}（${where}）：${s.sum.total ? counts : '沒有燈號'}`}
      title={`${name}（${where}，共 ${s.sum.total} 顆燈號）：${counts}`}
    >
      {block.size !== 'S' && (
        <span className="stats__cap">
          <span className="stats__name">{name}</span>
          {block.size === 'L' && <span className="stats__scope">{where} · {s.sum.total} 顆</span>}
        </span>
      )}
      <span className="stats__row">
        {ORDER.map((st) => (
          <span key={st} className={`stats__n stats__n--${st} ${s.sum[st] ? '' : 'is-zero'}`}>
            <i className="stats__dot" aria-hidden="true" />
            <b>{s.sum[st]}</b>
            {block.size === 'L' && <small>{STATUS_META[st].label}</small>}
          </span>
        ))}
      </span>
    </div>
  );
}

/** 選要統計的值班情境頁（可複選） */
function PagesPicker({ selected, onChange }: { selected: string[]; onChange: (pages: string[]) => void }) {
  const pages = useDutyPages();
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return pages.filter((p) => words.every((w) => `${p.title} ${p.slug} ${p.system} ${p.phase}`.toLowerCase().includes(w)));
  }, [pages, q]);
  const toggle = (slug: string) => onChange(selected.includes(slug) ? selected.filter((x) => x !== slug) : [...selected, slug]);
  return (
    <div className="tp__panel tp__panel--inline">
      <div className="tp__search">
        <input type="search" value={q} placeholder="搜尋頁面名稱，例如 F18P2、UPW" aria-label="搜尋值班情境頁" onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="tp__count" aria-live="polite">已選 {selected.length} 頁 · 共 {matches.length} / {pages.length} 個值班情境頁</p>
      <ul className="tp__list" role="listbox" aria-multiselectable="true" aria-label="值班情境頁清單">
        {matches.map((p) => {
          const on = selected.includes(p.slug);
          return (
            <li key={p.slug}>
              <button type="button" role="option" aria-selected={on} className={on ? 'is-on' : ''} onClick={() => toggle(p.slug)}>
                <span><b>{p.title}</b>{on && <em className="tp__added">已選取</em>}</span>
                <small>{[p.system, p.phase].filter(Boolean).join(' · ') || '—'} · <code>mimic/p/{p.slug}</code></small>
              </button>
            </li>
          );
        })}
        {matches.length === 0 && <li className="tp__none">找不到符合的值班情境頁</li>}
      </ul>
    </div>
  );
}

function StatsEditor({ block, onProps }: EditorProps<StatsProps>) {
  const host = useHostPage();
  const p = block.props;
  const s = useStats(p);
  return (
    <>
      <section className="be__sec" aria-labelledby="sec-sscope">
        <h3 id="sec-sscope">統計範圍 <small>數這些頁面裡每顆燈號；只看值班情境頁，不會重複計算指揮官燈號</small></h3>
        <div className="seg" role="group" aria-label="統計範圍">
          <button type="button" className={p.scope === 'self' ? 'is-on' : ''} aria-pressed={p.scope === 'self'} onClick={() => onProps({ scope: 'self' })}>
            這一頁 <em>{host?.layer === 'command' ? '引用的值班情境' : '本頁燈號'}</em>
          </button>
          <button type="button" className={p.scope === 'pages' ? 'is-on' : ''} aria-pressed={p.scope === 'pages'} onClick={() => onProps({ scope: 'pages', pages: p.pages ?? [] })}>
            指定頁面 <em>可複選</em>
          </button>
        </div>
        {p.scope === 'pages' && <PagesPicker selected={p.pages ?? []} onChange={(pages) => onProps({ pages })} />}
        <p className="be__note">目前統計 {s.pages.length} 頁、{s.sum.total} 顆燈號：紅 {s.sum.red}、黃 {s.sum.yellow}、綠 {s.sum.green}、灰 {s.sum.gray}。</p>
      </section>
      <p className="be__note">燈號統計只數燈號，不影響頁面燈號。檢視時點它會列出紅、黃、灰的燈，可直接下鑽。</p>
    </>
  );
}

/** 檢視頁點燈號統計：列出異常與無資料的燈，點了下鑽 */
function StatsExplain({ block }: { block: PageBlock<StatsProps> }) {
  const s = useStats(block.props);
  const bad = s.items.filter((x) => x.status !== 'green');
  if (s.sum.total === 0) return <p className="be__note">統計範圍裡沒有燈號。</p>;
  return (
    <section className="statlist" aria-label="需要注意的燈號">
      <h3>需要注意的燈號 <small>{bad.length} / {s.sum.total} 顆</small></h3>
      {bad.length === 0 ? <p className="be__note">全部正常。</p> : (
        <ul>
          {bad.map((x) => (
            <li key={`${x.page.slug}/${x.block.id}`}>
              <Link to={`/p/${x.page.slug}/b/${x.block.id}`} className={`statlist__item statlist__item--${x.status}`}>
                <i className="stats__dot" aria-hidden="true" />
                <b>{x.block.title || '燈號'}</b>
                <span>{x.page.title}</span>
                <em>{STATUS_META[x.status].badge}</em>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export const statsBlock: BlockDefinition<StatsProps> = {
  type: 'stats',
  label: '燈號統計',
  description: '數一頁或一組值班情境頁的紅、黃、綠、灰燈號各有幾顆，點了列出異常的燈。',
  category: '燈號',
  icon: <StatsIcon />,
  defaultProps: () => ({ scope: 'self' }),
  defaultTitle: () => '燈號統計',
  defaultSize: 'M',
  fixedHeight: true,
  footprint: (b) => STATS_SIZE[b.size],
  Render: StatsRender,
  Editor: StatsEditor,
  Explain: StatsExplain,
};
