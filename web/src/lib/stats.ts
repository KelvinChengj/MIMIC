import type { PageBlock, StatsProps, Status, UserPage } from '../types';
import { evaluateLamp, lampVTag, type TagIndex } from './blocks';
import { layerOf } from './pages';
import { summarize, type Summary } from './status';

export interface StatsItem {
  page: UserPage;
  block: PageBlock;
  status: Status;
}

/**
 * 燈號統計要數哪些頁面：
 * - self：放在值班情境頁就數這一頁；放在指揮官頁就數它引用的值班情境頁
 * - pages：使用者指定的值班情境頁
 * 只數值班情境頁（燈號＝virtual tag），不會一層套一層；同一頁只數一次。
 */
export function statsPages(p: StatsProps, host: UserPage | undefined, getPage: (slug: string) => UserPage | undefined): UserPage[] {
  let slugs: string[];
  if (p.scope === 'pages') slugs = p.pages ?? [];
  else if (!host) slugs = [];
  else if (layerOf(host) === 'duty') return [host];
  else slugs = host.blocks.filter((b) => b.type === 'duty').map((b) => (b.props as { page: string }).page);
  const seen = new Set<string>();
  return slugs.flatMap((slug) => {
    const page = seen.has(slug) ? undefined : getPage(slug);
    seen.add(slug);
    return page && layerOf(page) === 'duty' ? [page] : [];
  });
}

/** 數這些頁面裡每顆燈號積木的燈號；items 依紅、黃、灰、綠排序 */
export function collectStats(pages: UserPage[], index: TagIndex): { sum: Summary; items: StatsItem[] } {
  const items = pages.flatMap((page) =>
    page.blocks.filter((b) => b.type === 'lamp').map((block) => ({ page, block, status: evaluateLamp(lampVTag(block.props as object), index).status })),
  );
  const rank: Record<Status, number> = { red: 0, yellow: 1, gray: 2, green: 3 };
  return { sum: summarize(items.map((x) => x.status)), items: [...items].sort((a, b) => rank[a.status] - rank[b.status]) };
}
