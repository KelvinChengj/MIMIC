/**
 * 單檔展示頁在「模擬 Artifact 檢視器」裡的冒煙測試（先執行 scripts/sandbox-server.mjs）。
 * SANDBOX_URL 預設 http://127.0.0.1:5599/
 */
import { checker, launch } from './_env.mjs';
const URL = process.env.SANDBOX_URL || 'http://127.0.0.1:5599/';
const b = await launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const { ok, errs, done } = checker(p);
const go = async (hash, sel) => { await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForSelector(sel); };
const pos = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.canvas .cb[data-id]')].map((e) => [e.dataset.id, [parseFloat(e.style.left), parseFloat(e.style.top)]])));

await p.goto(URL); await p.waitForSelector('.cb');
ok((await p.locator('.page-head h1').innerText()).length > 0, '首頁載入（沒有 localStorage 也能用）');
await go('#/p/stsp', '.cb a.tile');
ok(await p.locator('.cb a.tile').count() === 15, '南科戰情官總覽 15 顆燈');
await p.locator('.cb a.tile[href$="/p/f18p2-water"]').click();
await p.locator('.cb a.tile', { hasText: '拋光' }).click();
await p.waitForSelector('.tag-table');
ok(/#\/p\/f18p2-water\/b\/sub-pol$/.test(p.url()), '指揮官 → 值班情境 → 下鑽');
await go('#/p/hv-supply', '.canvas__bg');
ok((await p.locator('.cb[data-id="kw-mtr1"] .valblk').innerText()).replace(/\s+/g, ' ').includes('46,800 kW'), '數值積木：46,800 kW');
await go('#/p/cleanroom-hvac', '.cb[data-id="ffu"]');
ok((await p.locator('.cb[data-id="ffu"] .valblk').innerText()).replace(/\s+/g, ' ').includes('209 / 212 台'), '數值積木：209 / 212 台');
// 元件展示：新積木在沙盒裡也正常（量表、燈號統計、連結按鈕走 HashRouter）
await go('#/p/blocks-gallery', '.cb[data-id="stats-self"] .stats');
ok((await p.locator('.cb[data-id="stats-self"]').innerText()).replace(/\s+/g, ' ').includes('3 紅 3 黃 3 綠 3 灰'), '元件展示：燈號統計 3 紅 3 黃 3 綠 3 灰');
ok(await p.locator('.cb[data-id="g-arc-red"] .gauge--red').count() === 1, '元件展示：量表紅');
await p.locator('.cb[data-id="link-m"] a').click();
await p.waitForSelector('.canvas__bg');
ok(/#\/p\/cleanroom-hvac$/.test(p.url()), '連結按鈕：前往無塵室空調');
// 地圖頁多選整組移動與復原
await go('#/p/hv-supply/edit', '.canvas__bg');
const p0 = await pos();
const s1 = await p.locator('.cb[data-id="node-ss1"]').boundingBox(), s4 = await p.locator('.cb[data-id="node-ss4"]').boundingBox();
await p.mouse.move(s1.x - 30, s1.y - 10); await p.mouse.down();
for (let i = 1; i <= 10; i++) await p.mouse.move(s1.x - 30 + ((s4.x + s4.width + 10 - (s1.x - 30)) * i) / 10, s1.y - 10 + ((s4.y + s4.height + 10 - (s1.y - 10)) * i) / 10);
await p.mouse.up();
const c = await p.locator('.cb[data-id="node-ss2"]').boundingBox();
await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await p.mouse.down();
for (let i = 1; i <= 10; i++) await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2 - 6 * i);
await p.mouse.up();
const p1 = await pos();
const dy = p1['node-ss1'][1] - p0['node-ss1'][1];
ok(dy < 0 && ['node-ss2', 'node-ss3', 'node-ss4'].every((id) => p1[id][1] - p0[id][1] === dy), `框選 SS-1～SS-4 整組上移 ${dy}px`);
await p.keyboard.press('Control+z');
ok(JSON.stringify(await pos()) === JSON.stringify(p0), '復原');
ok(errs.length === 0, '沒有錯誤 ' + errs.join(' | '));
await done(b);
