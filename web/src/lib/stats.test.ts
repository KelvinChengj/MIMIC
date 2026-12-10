import { describe, expect, it } from 'vitest';
import { builtinLayoutPage } from '../blocks/builtin';
import { buildTagIndex } from './blocks';
import { fetchLamps, VTAGS } from './fdm';
import { collectStats, statsPages } from './stats';

const index = buildTagIndex(fetchLamps(VTAGS.map((v) => v.key), 0, 0));
const get = (slug: string) => builtinLayoutPage(slug);

describe('燈號統計', () => {
  it('這一頁：值班情境頁數自己的燈號', () => {
    const gallery = get('blocks-gallery')!;
    const s = collectStats(statsPages({ scope: 'self' }, gallery, get), index);
    // 元件展示：大、中、小三排，各有紅、黃、綠、灰一顆
    expect(s.sum).toMatchObject({ total: 12, red: 3, yellow: 3, green: 3, gray: 3 });
    expect(s.items.map((x) => x.status).slice(0, 3)).toEqual(['red', 'red', 'red']);
    expect(s.items[s.items.length - 1].status).toBe('green');
  });
  it('這一頁：指揮官頁數它引用的值班情境頁（同一頁只數一次）', () => {
    const overview = get('overview')!;
    const pages = statsPages({ scope: 'self' }, overview, get);
    const refs = new Set(overview.blocks.filter((b) => b.type === 'duty').map((b) => (b.props as { page: string }).page));
    expect(pages.map((p) => p.slug).sort()).toEqual([...refs].sort());
    expect(pages.every((p) => (p.layer ?? 'duty') === 'duty')).toBe(true);
  });
  it('指定頁面：略過指揮官頁、找不到的頁面與重複', () => {
    const pages = statsPages({ scope: 'pages', pages: ['f18p2-water', 'overview', 'nope', 'f18p2-water'] }, undefined, get);
    expect(pages.map((p) => p.slug)).toEqual(['f18p2-water']);
    expect(collectStats(pages, index).sum.red).toBeGreaterThan(0);
  });
  it('沒有頁面（例如預覽沒有所在頁）時是 0', () => {
    expect(collectStats(statsPages({ scope: 'self' }, undefined, get), index).sum.total).toBe(0);
  });
});
