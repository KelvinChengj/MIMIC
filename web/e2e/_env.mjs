/**
 * e2e 共用設定（不放進 npm 相依，避免安裝 Playwright 的瀏覽器）：
 * - PLAYWRIGHT_MODULE：playwright 的進入點；沒設就用 `import('playwright')`
 * - CHROMIUM_PATH：Chromium 執行檔；沒設就用 Playwright 內建的
 * - BASE_URL：開發伺服器網址（預設 http://127.0.0.1:5173）
 * - SHOTS_DIR：截圖輸出資料夾（預設系統暫存）
 */
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const mod = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
export const chromium = mod.chromium ?? mod.default.chromium;
export const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
export const SHOTS = process.env.SHOTS_DIR || path.join(os.tmpdir(), 'mimic-e2e');
fs.mkdirSync(SHOTS, { recursive: true });

export const launch = () =>
  chromium.launch({ ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }), args: ['--no-sandbox'] });

/** 每個流程共用：PASS／FAIL 計數與 console 錯誤收集；最後呼叫 done() 以結束碼回報 */
export function checker(page) {
  let fails = 0;
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  return {
    ok: (c, m) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', m); },
    errs,
    done: async (browser) => {
      await browser.close();
      console.log(fails ? `${fails} FAIL` : 'ALL PASS');
      process.exit(fails ? 1 : 0);
    },
  };
}
