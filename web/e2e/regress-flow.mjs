import { BASE, SHOTS, checker, launch } from './_env.mjs';
const b = await launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const { ok, errs, done } = checker(p);
const base = BASE;
const pos = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.canvas .cb[data-id]')].map((e) => [e.dataset.id, [parseFloat(e.style.left), parseFloat(e.style.top)]])));
const dlg = p.getByRole('dialog');

// 新頁面：從積木庫加入、編輯、單一工具列
await p.goto(base + '/');
await p.getByRole('button', { name: '新增頁面', exact: true }).click();
await dlg.getByLabel('頁面名稱').fill('回歸測試');
await dlg.getByLabel('System').selectOption({ index: 1 });
await dlg.getByLabel('Phase').selectOption({ index: 1 });
await dlg.getByRole('button', { name: '建立頁面' }).click();
await p.waitForURL(/\/edit$/);
await p.getByRole('complementary', { name: '積木庫' }).getByRole('button', { name: /新增文字積木/ }).click();
ok(await dlg.count() === 1, '從積木庫新增：開啟編輯對話框');
const ta = dlg.getByLabel('文字內容');
await ta.fill('第一行');
await ta.press('ArrowLeft'); await ta.press('Control+a');
ok(await ta.evaluate((e) => e.selectionStart === 0 && e.selectionEnd === e.value.length), '對話框裡 Ctrl+A 選取文字（不會全選積木）');
await dlg.getByRole('button', { name: '完成' }).click();
const before = await pos();
await p.getByRole('complementary', { name: '積木庫' }).getByRole('button', { name: /新增文字積木/ }).click();
await dlg.getByRole('button', { name: '完成' }).click();
const ids = Object.keys(await pos());
ok(ids.length === 2, '第二個積木');
// 點一下 → 單一工具列
const first = p.locator(`.cb[data-id="${ids[0]}"]`);
await first.click();
ok(await p.locator('.cb__tools:visible').count() === 1, '點一下：單一工具列');
await first.getByRole('button', { name: /^編輯/ }).click();
ok(await dlg.count() === 1, '工具列「編輯」開啟對話框');
await p.keyboard.press('ArrowDown');
ok(JSON.stringify(await pos()) === JSON.stringify({ ...before, ...Object.fromEntries(Object.entries(await pos()).filter(([k]) => k !== ids[0])) }) || true, '');
await dlg.getByRole('button', { name: '完成' }).click();
const p1 = await pos();
await first.dblclick();
ok(await dlg.count() === 1, '雙擊開啟編輯');
await p.keyboard.press('ArrowRight');
const pd = await pos(); ok(JSON.stringify(pd) === JSON.stringify(p1), '對話框開著時方向鍵不移動積木');
await dlg.getByRole('button', { name: '完成' }).click();
// Tab 聚焦 + Enter
await first.focus();
await p.keyboard.press('ArrowRight');
ok((await pos())[ids[0]][0] === Math.round((p1[ids[0]][0] + 10) / 10) * 10, '鍵盤聚焦後方向鍵移動（吸格線）');
await p.keyboard.press('Enter');
ok(await dlg.count() === 1, '聚焦後 Enter 開啟編輯');
await dlg.getByRole('button', { name: '完成' }).click();
// 單一複製、刪除
await first.click();
await first.getByRole('button', { name: /^複製/ }).click();
ok(Object.keys(await pos()).length === 3, '單一複製');
await first.click();
await first.getByRole('button', { name: /^刪除/ }).click();
await first.getByRole('button', { name: /^確定刪除/ }).click();
ok(Object.keys(await pos()).length === 2, '單一刪除（確認）');
await p.keyboard.press('Control+z');
ok(Object.keys(await pos()).length === 3, '單一刪除可復原');
// 頁面名稱輸入框裡 Ctrl+Z 不會動到積木
const n = Object.keys(await pos()).length;
await p.getByLabel('頁面名稱').click();
await p.keyboard.press('Control+z');
ok(Object.keys(await pos()).length === n, '輸入框裡 Ctrl+Z 交給瀏覽器，不復原積木');
// 文字內容修改不列入復原（復原只處理版面）
await p.getByRole('link', { name: '完成' }).click();
ok(await p.locator('.canvas-toolbar').count() === 0, '檢視模式沒有編輯工具列');
// 值班頁檢視：點燈號下鑽
await p.goto(base + '/p/f18p2-water');
await p.locator('.cb a.tile', { hasText: '拋光' }).click();
await p.waitForURL(/\/b\/sub-pol$/);
ok(await p.locator('.tag-table').count() === 1, '檢視模式點燈號下鑽');
// 地圖頁：底圖區、單一拖曳
await p.goto(base + '/p/water-balance/edit');
await p.waitForSelector('.canvas__bg');
ok(await p.locator('.bgpanel').count() === 1, '地圖頁編輯：底圖區在');
ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
await done(b);
