import { dutyBlock } from './duty';
import { frameBlock } from './frame';
import { gaugeBlock } from './gauge';
import { lampBlock } from './lamp';
import { linkBlock } from './link';
import { registerBlock } from './registry';
import { statsBlock } from './stats';
import type { BlockDefinition } from './types';
import { textBlock } from './text';
import { valueBlock } from './value';

let done = false;

/**
 * 註冊內建積木（順序即積木庫的顯示順序）。
 * 要新增積木種類：在 blocks/<名稱>/ 寫好 BlockDefinition，加到這裡即可。
 */
export function registerBuiltinBlocks() {
  if (done) return;
  done = true;
  const builtin: BlockDefinition<any>[] = [lampBlock, dutyBlock, statsBlock, valueBlock, gaugeBlock, textBlock, frameBlock, linkBlock];
  builtin.forEach((d) => registerBlock(d));
}
