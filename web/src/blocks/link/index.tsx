import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { allLayoutPages } from '../builtin';
import { layerOf } from '../../lib/pages';
import { useUserPages } from '../../state/UserPagesContext';
import type { BlockSize, LinkProps } from '../../types';
import { LinkIcon } from '../icons';
import type { BlockDefinition, EditorProps, RenderProps } from '../types';

export const LINK_SIZE: Record<BlockSize, { w: number; h: number }> = { S: { w: 120, h: 36 }, M: { w: 184, h: 48 }, L: { w: 272, h: 64 } };

/** 只接受 http／https 網址（不接受 javascript: 等） */
export const isSafeUrl = (url: string | undefined) => !!url && /^https?:\/\/[^\s]+$/i.test(url.trim());

function useLinkTarget(p: LinkProps) {
  const { getPage } = useUserPages();
  if (p.target === 'url') return { ok: isSafeUrl(p.url), label: p.url?.replace(/^https?:\/\//i, '') ?? '', error: p.url ? '網址要以 http:// 或 https:// 開頭' : '尚未填網址' };
  const page = p.page ? getPage(p.page) : undefined;
  return { ok: !!page, label: page?.title ?? '', page, error: p.page ? '找不到頁面' : '尚未選擇頁面' };
}

function LinkRender({ block, host }: RenderProps<LinkProps>) {
  const p = block.props;
  const t = useLinkTarget(p);
  const text = block.title || t.label || '連結';
  const cls = `linkblk linkblk--${block.size} ${t.ok ? '' : 'is-broken'}`;
  const inner = (
    <>
      <span className="linkblk__text">{t.ok ? text : t.error}</span>
      <span className="linkblk__arrow" aria-hidden="true">{p.target === 'url' ? '↗' : '→'}</span>
    </>
  );
  if (!t.ok) return <span className={cls} role="link" aria-disabled="true" title={t.error}>{inner}</span>;
  if (p.target === 'url') {
    return <a className={cls} href={p.url!.trim()} target="_blank" rel="noopener noreferrer" title={`開啟外部網址：${p.url}（新分頁）`}>{inner}</a>;
  }
  const to = host.pageTo?.(p.page!);
  return to
    ? <Link className={cls} to={to} title={`前往「${t.label}」`}>{inner}</Link>
    : <span className={cls} title={`前往「${t.label}」`}>{inner}</span>;
}

function PagePicker({ selected, onPick }: { selected?: string; onPick: (slug: string) => void }) {
  const { pages: stored } = useUserPages();
  const pages = useMemo(() => allLayoutPages(stored), [stored]);
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return pages.filter((p) => words.every((w) => `${p.title} ${p.slug}`.toLowerCase().includes(w)));
  }, [pages, q]);
  return (
    <div className="tp__panel tp__panel--inline">
      <div className="tp__search">
        <input type="search" value={q} placeholder="搜尋頁面名稱或網址，例如 高壓、overview" aria-label="搜尋頁面" onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="tp__list" role="listbox" aria-label="頁面清單">
        {matches.map((p) => {
          const on = p.slug === selected;
          return (
            <li key={p.slug}>
              <button type="button" role="option" aria-selected={on} className={on ? 'is-on' : ''} onClick={() => onPick(p.slug)}>
                <span><b>{p.title}</b>{on && <em className="tp__added">已選取</em>}</span>
                <small>{layerOf(p) === 'command' ? '戰情指揮官' : '值班情境'} · <code>mimic/p/{p.slug}</code></small>
              </button>
            </li>
          );
        })}
        {matches.length === 0 && <li className="tp__none">找不到符合的頁面</li>}
      </ul>
    </div>
  );
}

function LinkEditor({ block, onProps }: EditorProps<LinkProps>) {
  const p = block.props;
  const t = useLinkTarget(p);
  return (
    <>
      <section className="be__sec" aria-labelledby="sec-ltarget">
        <h3 id="sec-ltarget">連到哪裡 <small>積木名稱是按鈕上的文字；留空就用目標頁面的名稱</small></h3>
        <div className="seg" role="group" aria-label="連結目標">
          <button type="button" className={p.target === 'page' ? 'is-on' : ''} aria-pressed={p.target === 'page'} onClick={() => onProps({ target: 'page' })}>MIMIC 頁面</button>
          <button type="button" className={p.target === 'url' ? 'is-on' : ''} aria-pressed={p.target === 'url'} onClick={() => onProps({ target: 'url' })}>外部網址 <em>新分頁</em></button>
        </div>
        {p.target === 'page' ? (
          <>
            <p className="duty-current">目前：<b>{t.ok ? t.label : t.error}</b></p>
            <PagePicker selected={p.page} onPick={(page) => onProps({ page })} />
          </>
        ) : (
          <div className="ef">
            <label htmlFor="l-url">網址</label>
            <input id="l-url" className="ef__input ef__input--plain" inputMode="url" maxLength={500} placeholder="https://…" value={p.url ?? ''} onChange={(e) => onProps({ url: e.target.value })} />
            {p.url && !t.ok && <p className="be__warn" role="alert">{t.error}</p>}
          </div>
        )}
      </section>
      <p className="be__note">連結按鈕只負責切換頁面，不影響燈號。編輯模式下點了不會跳頁，回到檢視模式才會。</p>
    </>
  );
}

export const linkBlock: BlockDefinition<LinkProps> = {
  type: 'link',
  label: '連結按鈕',
  description: '點了前往另一個 MIMIC 頁面或外部網址，方便在值班頁之間切換。',
  category: '版面',
  icon: <LinkIcon />,
  defaultProps: () => ({ target: 'page' }),
  defaultTitle: () => '',
  defaultSize: 'M',
  fixedHeight: true,
  footprint: (b) => LINK_SIZE[b.size],
  Render: LinkRender,
  Editor: LinkEditor,
};
