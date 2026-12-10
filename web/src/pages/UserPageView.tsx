import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { pageHost } from '../blocks/host';
import { HostPageContext } from '../blocks/HostPage';
import { BlockDetail, BlockDialog } from '../components/BlockDialog';
import { BackgroundPanel } from '../components/BackgroundPanel';
import { BlockLibrary } from '../components/BlockLibrary';
import { CopyPageDialog } from '../components/CopyPageDialog';
import { ExportPageDialog } from '../components/ExportPageDialog';
import { Canvas } from '../components/Canvas';
import { CopyIcon, ExternalIcon, PlusIcon } from '../components/Icons';
import { Legend } from '../components/Lamp';
import { BackButton, FullscreenButton, PageHeader } from '../components/PageParts';
import { useFavorites } from '../state/FavoritesContext';
import { useUi } from '../state/UiContext';
import { useUserPages } from '../state/UserPagesContext';
import { pageBySlug, PHASE_OPTIONS, SYSTEM_OPTIONS } from '../catalog/catalog';
import { layerOf } from '../lib/pages';
import type { UserPage } from '../types';
import { LAYER_META, LayerChip } from '../components/LayerChip';

/**
 * 積木畫布頁面：檢視 /p/:slug；編輯 /p/:slug/edit（左側積木庫 + 畫布）。
 * 自建頁面與內建燈號牆頁面（page.builtin）共用；內建頁面可以改名（可恢復預設名稱），但不能刪除。
 */
export function UserPageView({ page, edit }: { page: UserPage; edit: boolean }) {
  const { addBlock, updateBlock, reshapeBlock, removeBlock, duplicateBlock, moveBlocks, removeBlocks, duplicateBlocks, resizeBlocks, undo, redo, canUndo, canRedo, renamePage, deletePage, setPageMeta, setBackground } = useUserPages();
  const { removeSlug } = useFavorites();
  const { showToast } = useUi();
  const navigate = useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [copying, setCopying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const host = useMemo(() => pageHost(page.slug), [page.slug]);
  const layer = layerOf(page);
  const meta = LAYER_META[layer];
  // 內建頁面也能改名；記住預設名稱，清空或按「恢復預設名稱」時用
  const defaultTitle = page.builtin ? pageBySlug(page.slug)?.title : undefined;

  // 編輯模式：Ctrl／⌘+Z 復原、Ctrl／⌘+Shift+Z 或 Ctrl+Y 重做（輸入框與對話框裡交給瀏覽器）
  useEffect(() => {
    if (!edit) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!(e.ctrlKey || e.metaKey) || document.querySelector('[role="dialog"]')) return;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(page.slug); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(page.slug); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [edit, page.slug, undo, redo]);

  const open = page.blocks.find((b) => b.id === openId);
  const add = (type: string) => setOpenId(addBlock(page.slug, type));
  const remove = () => {
    if (!confirm) return setConfirm(true);
    deletePage(page.slug);
    removeSlug(page.slug);
    showToast(`已刪除頁面「${page.title}」`);
    navigate('/');
  };

  const canvas = (
    <Canvas
      blocks={page.blocks}
      background={page.background}
      edit={edit}
      host={host}
      onOpen={setOpenId}
      onResize={(id, size) => updateBlock(page.slug, id, { size })}
      onDuplicate={(id) => duplicateBlock(page.slug, id)}
      onDelete={(id) => removeBlock(page.slug, id)}
      onMoveMany={(moves) => moveBlocks(page.slug, moves)}
      onResizeMany={(ids, size) => resizeBlocks(page.slug, ids, size)}
      onDuplicateMany={(ids) => duplicateBlocks(page.slug, ids)}
      onDeleteMany={(ids) => removeBlocks(page.slug, ids)}
      onReshape={(id, w, h) => reshapeBlock(page.slug, id, w, h)}
      empty={
        edit ? (
          <>
            <h2>這是一張空白的{meta.label}畫布</h2>
            <p>從左邊的積木庫挑積木。{meta.hint}。</p>
            <button className="btn btn--primary btn--lg" onClick={() => add(meta.first)}><PlusIcon size={18} /> {meta.firstLabel}</button>
          </>
        ) : (
          <>
            <h2>這個頁面還沒有積木</h2>
            <p>按右上角 Edit 進入編輯模式，開始新增。</p>
            <Link className="btn btn--primary" to={`/p/${page.slug}/edit`}>Edit</Link>
          </>
        )
      }
    />
  );

  // 內建頁面不能刪除；自建頁面才有「刪除頁面」
  const dangerBtn = page.builtin ? null : (
    <button className={`btn ${confirm ? 'btn--danger' : ''}`} onClick={remove} onBlur={() => setConfirm(false)}>
      {confirm ? '確定刪除整個頁面？' : '刪除頁面'}
    </button>
  );

  return (
    <HostPageContext.Provider value={page}>
      {edit ? (
        <PageHeader
          title={
            <>
              <input
                className="title-input" aria-label="頁面名稱" value={page.title} maxLength={40}
                style={{ width: `${Math.max(6, [...page.title].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 1.05 : 0.62), 1.6))}em` }}
                onChange={(e) => renamePage(page.slug, e.target.value)}
                onBlur={(e) => !e.target.value.trim() && renamePage(page.slug, defaultTitle ?? '未命名頁面')}
              />
              {defaultTitle && page.title !== defaultTitle && (
                <button type="button" className="btn btn--xs" onClick={() => renamePage(page.slug, defaultTitle)} title={`恢復為「${defaultTitle}」`}>恢復預設名稱</button>
              )}
              <LayerChip layer={layer} />
              {!page.builtin && (
                <span className="page-meta-edit">
                  <select aria-label="System" value={page.system ?? ''} onChange={(e) => setPageMeta(page.slug, { system: e.target.value })}>
                    <option value="" disabled>System</option>
                    {SYSTEM_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select aria-label="Phase" value={page.phase ?? ''} onChange={(e) => setPageMeta(page.slug, { phase: e.target.value })}>
                    <option value="" disabled>Phase</option>
                    {PHASE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </span>
              )}
              <span className="mode-pill">編輯模式</span>
            </>
          }
          sub={`${meta.label}：${meta.hint}。從積木庫加入積木，拖曳擺放；Shift 加點或在空白處框選可多選、整組拖曳；點兩下編輯。變更自動儲存`}
          actions={
            <>
              <button className="btn" onClick={() => undo(page.slug)} disabled={!canUndo(page.slug)} title="復原（Ctrl／⌘+Z）">↶ 復原</button>
              <button className="btn" onClick={() => redo(page.slug)} disabled={!canRedo(page.slug)} title="重做（Ctrl／⌘+Shift+Z）">↷ 重做</button>
              {dangerBtn}
              <Link className="btn btn--primary" to={`/p/${page.slug}`}>完成</Link>
            </>
          }
        />
      ) : (
        <PageHeader
          title={<>{page.title} <LayerChip layer={layer} /></>}
          sub={
            <>
              {(page.system || page.phase) && <span className="page-meta">{[page.system, page.phase].filter(Boolean).join(' · ')}</span>}
              {page.copiedFrom && <span className="page-origin">複製自 <Link to={`/p/${page.copiedFrom.slug}`}>{page.copiedFrom.title}</Link></span>}
              {meta.hint}
            </>
          }
          actions={
            <>
              <BackButton />
              <FullscreenButton />
              <button className="btn" onClick={() => setCopying(true)} title="複製成自己的新頁面，可順便換廠區"><CopyIcon size={16} /> Duplicate</button>
              <button className="btn" onClick={() => setExporting(true)} aria-label="Export JSON" title="匯出這個頁面的 JSON（複製或下載）"><ExternalIcon size={16} /> Export</button>
              <Link className="btn btn--primary" to={`/p/${page.slug}/edit`}>Edit</Link>
            </>
          }
        />
      )}

      {edit ? (
        <div className="editor-layout">
          <BlockLibrary layer={layer} onAdd={add}>
            <BackgroundPanel background={page.background} onChange={(bg) => setBackground(page.slug, bg)} />
          </BlockLibrary>
          <div className="editor-layout__canvas">{canvas}</div>
        </div>
      ) : (
        canvas
      )}
      <Legend />

      {open && edit && (
        <BlockDialog block={open} onChange={(patch) => updateBlock(page.slug, open.id, patch)} onClose={() => setOpenId(null)} />
      )}
      {open && !edit && <BlockDetail block={open} onClose={() => setOpenId(null)} />}
      {copying && <CopyPageDialog page={page} onClose={() => setCopying(false)} />}
      {exporting && <ExportPageDialog page={page} onClose={() => setExporting(false)} />}
    </HostPageContext.Provider>
  );
}
