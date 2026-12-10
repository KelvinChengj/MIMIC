import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { newId } from '../lib/blocks';
import * as fav from '../lib/favorites';
import type { FavGroup } from '../lib/favorites';
import { readStorage, usePersistentState, writeStorage } from './storage';

export type { FavGroup };

const EXPLORE_GROUP = 'explore';

/**
 * 預設的側欄：展示「我的最愛當專案清單」的用法，分類即專案、編號即優先順位。
 * 使用者改過之後以自己的設定為準；「重置展示資料」會回到這裡。
 */
/**
 * 主管簡報用的分類與頁面：新加入的展示頁，已有側欄設定的人也會加入一次（刪掉後不再加回）。
 * 每個 seed 只套用一次；分類還在就加到分類尾端，不在就在最上方建立。
 */
const EXEC_GROUP = { id: 'exec', name: '★ 主管簡報' };
/** 元件展示頁：新功能的範例，放在自己的分類 */
const GALLERY_GROUP = { id: 'gallery', name: '◎ 元件展示' };
const SEEDS: { id: string; slug: string; group?: { id: string; name: string } }[] = [
  { id: 'exec', slug: 'stsp' },
  { id: 'exec-cleanroom', slug: 'cleanroom-hvac' },
  { id: 'exec-water', slug: 'water-balance' },
  { id: 'exec-power', slug: 'hv-supply' },
  { id: 'gallery', slug: 'blocks-gallery', group: GALLERY_GROUP },
];
const SEED_KEY = 'mimic.favorites.seeded';

const DEFAULT_GROUPS: FavGroup[] = [
  { ...EXEC_GROUP, slugs: SEEDS.filter((x) => !x.group).map((x) => x.slug) },
  { ...GALLERY_GROUP, slugs: ['blocks-gallery'] },
  { id: 'proj-upw', name: '① UPW 擴充專案', slugs: ['upw', 'f18p2-upw-duty', 'upw-toc-daily'] },
  { id: 'proj-mau', name: '② MAU 節能專案', slugs: ['hvac', 'mau-humidity'] },
  { id: 'duty', name: '③ 日常值班', slugs: ['overview', 'power', 'exhaust', 'gas', 'chemical'] },
];

/** 已移除的示意頁（沒有任何功能）與只放這些頁面的預設分類；讀取舊的側欄設定時一併清掉 */
const REMOVED_SLUGS = new Set(['cda', 'pcw', 'daily-open10', 'abnormal-track', 'equipment-maint', 'energy-saving']);
const REMOVED_GROUPS = new Set(['daily', 'project']);
function cleanup(groups: FavGroup[]): FavGroup[] {
  if (!groups.some((g) => g.slugs.some((s) => REMOVED_SLUGS.has(s)))) return groups;
  const out = groups.flatMap((g) => {
    if (!g.slugs.some((s) => REMOVED_SLUGS.has(s))) return [g];
    const slugs = g.slugs.filter((s) => !REMOVED_SLUGS.has(s));
    // 只有「清掉示意頁後才變空」的預設分類才移除；使用者自己清空的分類保留
    return REMOVED_GROUPS.has(g.id) && slugs.length === 0 ? [] : [{ ...g, slugs }];
  });
  return out.length ? out : DEFAULT_GROUPS;
}

interface FavValue {
  groups: FavGroup[];
  isFavorite: (slug: string) => boolean;
  /** Explore 的 ☆：加入「我的收藏」或從任何分類移除 */
  toggleFavorite: (slug: string) => void;
  addGroup: (name: string) => string;
  renameGroup: (id: string, name: string) => void;
  deleteGroup: (id: string) => void;
  moveGroup: (id: string, beforeId: string | null) => void;
  nudgeGroup: (id: string, dir: -1 | 1) => void;
  movePage: (slug: string, toGroupId: string, beforeSlug: string | null) => void;
  nudgePage: (slug: string, dir: -1 | 1) => void;
  addSlug: (groupId: string, slug: string) => void;
  removeSlug: (slug: string) => void;
}
const Ctx = createContext<FavValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [stored, setGroups] = usePersistentState<FavGroup[]>('mimic.favorites.v1', DEFAULT_GROUPS);
  const groups = useMemo(() => cleanup(stored), [stored]);

  useEffect(() => {
    const done = readStorage<string[]>(SEED_KEY, []);
    const todo = SEEDS.filter((x) => !done.includes(x.id));
    if (todo.length === 0) return;
    writeStorage(SEED_KEY, [...done, ...todo.map((x) => x.id)]);
    setGroups((prev) =>
      todo.reduce((g, seed) => {
        if (g.some((x) => x.slugs.includes(seed.slug))) return g;
        const group = seed.group ?? EXEC_GROUP;
        if (g.some((x) => x.id === group.id)) return g.map((x) => (x.id === group.id ? { ...x, slugs: [...x.slugs, seed.slug] } : x));
        // 新分類放在「主管簡報」後面（沒有就放最上方）
        const at = group.id === EXEC_GROUP.id ? 0 : g.findIndex((x) => x.id === EXEC_GROUP.id) + 1;
        return [...g.slice(0, at), { ...group, slugs: [seed.slug] }, ...g.slice(at)];
      }, cleanup(prev)),
    );
  }, [setGroups]);

  const value = useMemo<FavValue>(() => {
    const apply = (fn: (g: FavGroup[]) => FavGroup[]) => setGroups((prev) => fn(cleanup(prev)));
    return {
      groups,
      isFavorite: (slug) => groups.some((g) => g.slugs.includes(slug)),
      toggleFavorite: (slug) =>
        apply((prev) => {
          if (prev.some((g) => g.slugs.includes(slug)))
            return fav.removeSlug(prev, slug).filter((g) => g.slugs.length > 0 || g.id !== EXPLORE_GROUP);
          const base = prev.some((g) => g.id === EXPLORE_GROUP) ? prev : fav.addGroup(prev, EXPLORE_GROUP, '我的收藏');
          return fav.addSlug(base, EXPLORE_GROUP, slug);
        }),
      addGroup: (name) => {
        const id = newId('g');
        apply((prev) => fav.addGroup(prev, id, name));
        return id;
      },
      renameGroup: (id, name) => apply((p) => fav.renameGroup(p, id, name)),
      deleteGroup: (id) => apply((p) => fav.deleteGroup(p, id)),
      moveGroup: (id, before) => apply((p) => fav.moveGroup(p, id, before)),
      nudgeGroup: (id, dir) => apply((p) => fav.nudgeGroup(p, id, dir)),
      movePage: (slug, to, before) => apply((p) => fav.movePage(p, slug, to, before)),
      nudgePage: (slug, dir) => apply((p) => fav.nudgePage(p, slug, dir)),
      addSlug: (gid, slug) => apply((p) => fav.addSlug(p, gid, slug)),
      removeSlug: (slug) => apply((p) => fav.removeSlug(p, slug)),
    };
  }, [groups, setGroups]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFavorites() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFavorites 必須在 FavoritesProvider 內使用');
  return v;
}

