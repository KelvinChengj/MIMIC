/** 依序跑所有 e2e 流程（需要先開 `npm run dev`）；任何一個失敗結束碼就是 1 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const flows = ['regress-flow', 'multi-flow', 'value-flow', 'blocks-flow'];
let failed = 0;
for (const f of flows) {
  const r = spawnSync(process.execPath, [path.join(dir, `${f}.mjs`)], { encoding: 'utf8', env: process.env });
  const lines = `${r.stdout}${r.stderr}`.split('\n');
  const bad = lines.filter((l) => l.startsWith('FAIL') || /Error/.test(l));
  console.log(`${r.status === 0 ? 'PASS' : 'FAIL'}  ${f}${bad.length ? `\n  ${bad.slice(0, 5).join('\n  ')}` : ''}`);
  if (r.status !== 0) failed++;
}
process.exit(failed ? 1 : 0);
