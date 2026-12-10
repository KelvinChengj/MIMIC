import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { builtinLayer, builtinLayoutPage, withMapTitle } from '../blocks/builtin';
import { pageBySlug } from '../catalog/catalog';
import { GRID, nextFreePosition } from '../blocks/layout';
import { createBlock, footprintOf, normalizeBlock } from '../blocks/registry';
import type { Move } from '../lib/arrange';
import { newId } from '../lib/blocks';
import { migrateSizes } from '../lib/pages';
import type { BlockSize, Layer, PageBackground, PageBlock, PageMeta, UserPage } from '../types';
import { usePersistentState } from './storage';

interface UserPagesValue {
  pages: UserPage[];
  getPage: (slug: string) => UserPage | undefined;
  createPage: (title: string, layer: Layer, meta?: PageMeta) => string;
  /** 以既有頁面為底建立新頁面（內容由呼叫端準備好），回傳新 slug */
  createCopy: (page: Omit<UserPage, 'slug' | 'createdAt' | 'builtin'>) => string;
  setPageMeta: (slug: string, meta: PageMeta) => void;
  /** 設定或移除（undefined）頁面底圖 */
  setBackground: (slug: string, background: PageBackground | undefined) => void;
  renamePage: (slug: string, title: string) => void;
  deletePage: (slug: string) => void;
  addBlock: (slug: string, type: string) => string;
  updateBlock: (slug: string, id: string, patch: Partial<PageBlock>) => void;
  removeBlock: (slug: string, id: string) => void;
  duplicateBlock: (slug: string, id: string) => string | undefined;
  /** 多選：整組移動、刪除、複製（回傳複本的 id）、改尺寸；各自只存一次 */
  moveBlocks: (slug: string, moves: Move[]) => void;
  removeBlocks: (slug: string, ids: string[]) => void;
  duplicateBlocks: (slug: string, ids: string[]) => string[];
  resizeBlocks: (slug: string, ids: string[], size: BlockSize) => void;
  /** 復原／重做：移動、尺寸、新增、刪除、複製（積木內容的文字編輯不列入） */
  undo: (slug: string) => void;
  redo: (slug: string) => void;
  canUndo: (slug: string) => boolean;
  /** 改區域框等積木的寬高（列入復原） */
  reshapeBlock: (slug: string, id: string, w: number, h: number) => void;
  canRedo: (slug: string) => boolean;
}

/** 每頁保留的復原步數（只在記憶體，重新整理後清空） */
const HISTORY_LIMIT = 30;
/** 只改這些欄位的更新算「版面操作」，列入復原 */
const LAYOUT_KEYS = new Set(['x', 'y', 'size']);
const Ctx = createContext<UserPagesValue | null>(null);

/** 存下來的內建頁面版面，層級仍和目前的內建定義一致才使用 */
function fresh(p: UserPage) {
  const def = p.builtin ? pageBySlug(p.slug) : undefined;
  return !def || (p.layer ?? 'duty') === builtinLayer(def);
}

export function UserPagesProvider({ children }: { children: ReactNode }) {
  const [stored, setPages] = usePersistentState<UserPage[]>('mimic.userpages.v1', []);
  // 舊版只有燈號積木、沒有 type / size 欄位；讀進來時統一轉成新格式。
  // 內建頁面的層級改過（例如全廠總覽改為戰情指揮官）時，舊的版面不再適用，改用新的預設版面
  const pages = useMemo(
    () =>
      stored
        .filter(fresh)
        .map((p) => withMapTitle(migrateSizes({ ...p, blocks: p.blocks.map(normalizeBlock) }))),
    [stored],
  );

  const history = useRef(new Map<string, { past: PageBlock[][]; future: PageBlock[][] }>());
  const [historyTick, setHistoryTick] = useState(0);

  const value = useMemo<UserPagesValue>(() => {
    // 內建頁面（燈號牆）第一次被修改時，才把預設版面存進來
    const patchPage = (slug: string, fn: (p: UserPage) => UserPage) =>
      setPages((prev) => {
        const list = prev.filter(fresh).map((p) => withMapTitle(migrateSizes({ ...p, blocks: p.blocks.map(normalizeBlock) })));
        if (list.some((p) => p.slug === slug)) return list.map((p) => (p.slug === slug ? fn(p) : p));
        const seed = builtinLayoutPage(slug);
        return seed ? [...list, fn(seed)] : list;
      });
    const find = (slug: string) => pages.find((p) => p.slug === slug) ?? builtinLayoutPage(slug);
    const stackOf = (slug: string) => {
      let h = history.current.get(slug);
      if (!h) history.current.set(slug, (h = { past: [], future: [] }));
      return h;
    };
    // 版面操作：先記下目前的積木（在 setState 之外，避免開發模式重複執行時記兩次），再套用
    const change = (slug: string, fn: (p: UserPage) => UserPage) => {
      const cur = find(slug)?.blocks;
      if (cur) {
        const h = stackOf(slug);
        h.past = [...h.past, cur].slice(-HISTORY_LIMIT);
        h.future = [];
        setHistoryTick((t) => t + 1);
      }
      patchPage(slug, fn);
    };
    const travel = (slug: string, from: 'past' | 'future') => {
      const h = stackOf(slug);
      const cur = find(slug)?.blocks;
      const target = h[from][h[from].length - 1];
      if (!cur || !target) return;
      h[from] = h[from].slice(0, -1);
      const to = from === 'past' ? 'future' : 'past';
      h[to] = [...h[to], cur].slice(-HISTORY_LIMIT);
      setHistoryTick((t) => t + 1);
      patchPage(slug, (p) => ({ ...p, blocks: target }));
    };
    return {
      pages,
      getPage: find,
      createPage: (title, layer, meta = {}) => {
        const slug = newId('u');
        setPages((prev) => [...prev, { slug, title: title.trim() || '未命名頁面', blocks: [], createdAt: Date.now(), layer, sizes: 2, ...meta }]);
        return slug;
      },
      createCopy: (page) => {
        const slug = newId('u');
        setPages((prev) => [...prev, { ...page, slug, createdAt: Date.now(), sizes: 2 }]);
        return slug;
      },
      renamePage: (slug, title) => patchPage(slug, (p) => ({ ...p, title })),
      setPageMeta: (slug, meta) => patchPage(slug, (p) => ({ ...p, ...meta })),
      setBackground: (slug, background) =>
        patchPage(slug, (p) => {
          const { background: _old, ...rest } = p;
          return background ? { ...rest, background } : rest;
        }),
      deletePage: (slug) => {
        history.current.delete(slug);
        setPages((prev) => prev.filter((p) => p.slug !== slug || p.builtin));
      },
      addBlock: (slug, type) => {
        const block = createBlock(type, find(slug)?.blocks ?? []);
        change(slug, (p) => ({ ...p, blocks: [...p.blocks, block] }));
        return block.id;
      },
      updateBlock: (slug, id, patch) =>
        (Object.keys(patch).every((k) => LAYOUT_KEYS.has(k)) ? change : patchPage)(slug, (p) => ({ ...p, blocks: p.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      reshapeBlock: (slug, id, w, h) =>
        change(slug, (p) => ({ ...p, blocks: p.blocks.map((b) => (b.id === id ? { ...b, props: { ...(b.props as object), w, h } } : b)) })),
      removeBlock: (slug, id) => change(slug, (p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== id) })),
      duplicateBlock: (slug, id) => {
        const all = find(slug)?.blocks ?? [];
        const src = all.find((b) => b.id === id);
        if (!src) return undefined;
        const copyId = newId('b');
        // 複本放在畫布上第一個空位，不疊在原件上
        const at = nextFreePosition(all, footprintOf, footprintOf(src));
        change(slug, (p) => ({
          ...p,
          blocks: [...p.blocks, { ...src, id: copyId, title: src.title ? `${src.title}（複製）` : '', ...at, props: structuredClone(src.props) }],
        }));
        return copyId;
      },
      moveBlocks: (slug, moves) => {
        if (moves.length === 0) return;
        const at = new Map(moves.map((m) => [m.id, m]));
        change(slug, (p) => ({ ...p, blocks: p.blocks.map((b) => (at.has(b.id) ? { ...b, x: at.get(b.id)!.x, y: at.get(b.id)!.y } : b)) }));
      },
      removeBlocks: (slug, ids) => {
        const set = new Set(ids);
        change(slug, (p) => ({ ...p, blocks: p.blocks.filter((b) => !set.has(b.id)) }));
      },
      duplicateBlocks: (slug, ids) => {
        const set = new Set(ids);
        const src = (find(slug)?.blocks ?? []).filter((b) => set.has(b.id));
        // 整組往右下偏移兩格，相對位置不變
        const copies = src.map((b) => ({ ...b, id: newId('b'), title: b.title ? `${b.title}（複製）` : '', x: b.x + GRID * 2, y: b.y + GRID * 2, props: structuredClone(b.props) }));
        if (copies.length) change(slug, (p) => ({ ...p, blocks: [...p.blocks, ...copies] }));
        return copies.map((b) => b.id);
      },
      resizeBlocks: (slug, ids, size) => {
        const set = new Set(ids);
        change(slug, (p) => ({ ...p, blocks: p.blocks.map((b) => (set.has(b.id) ? { ...b, size } : b)) }));
      },
      undo: (slug) => travel(slug, 'past'),
      redo: (slug) => travel(slug, 'future'),
      canUndo: (slug) => (history.current.get(slug)?.past.length ?? 0) > 0,
      canRedo: (slug) => (history.current.get(slug)?.future.length ?? 0) > 0,
    };
    // historyTick：復原堆疊改變時重新產生，讓「復原／重做」按鈕更新
  }, [pages, setPages, historyTick]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUserPages() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUserPages 必須在 UserPagesProvider 內使用');
  return v;
}
