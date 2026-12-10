import { BASE, SHOTS, checker, launch } from './_env.mjs';
const out = SHOTS;
const b = await launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const { ok, errs, done } = checker(p);
const base = BASE;
const pos = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.canvas .cb[data-id]')].map((e) => [e.dataset.id, [parseFloat(e.style.left), parseFloat(e.style.top)]])));
const selIds = () => p.evaluate(() => [...document.querySelectorAll('.cb.is-selected')].map((e) => e.dataset.id));
const box = (id) => p.locator(`.cb[data-id="${id}"]`).boundingBox();
const drag = async (from, dx, dy, steps = 12) => {
  await p.mouse.move(from.x, from.y); await p.mouse.down();
  for (let i = 1; i <= steps; i++) await p.mouse.move(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
  await p.mouse.up();
};
const ROW1 = ['row-f18p1', ...['water', 'power', 'hvac', 'gas', 'chem'].map((k) => `duty-f18p1-${k}`)];

// ── 1. 框選一整列（一般畫布）
await p.goto(base + '/p/stsp/edit');
await p.waitForSelector('.cb');
const p0 = await pos();
const inner = await p.locator('.canvas__inner').boundingBox();
const last = await box('duty-f18p1-chem');
await drag({ x: inner.x + 6, y: inner.y + 6 }, last.x + last.width + 4 - (inner.x + 6), last.y + last.height + 4 - (inner.y + 6));
const s1 = await selIds();
ok(s1.length === 6 && ROW1.every((id) => s1.includes(id)), `框選 F18P1 整列：${s1.length} 個`);
ok((await p.locator('.sel-bar').innerText()).includes('已選取 6 個'), '出現選取列');
ok(await p.locator('.cb__tools:visible').count() === 0, '多選時不顯示單一積木工具列');
await p.screenshot({ path: `${out}/multi-select.png` });

// ── 2. 拖曳其中一個 → 整組移動，其他不動
const t = await box('duty-f18p1-gas');
await drag({ x: t.x + t.width / 2, y: t.y + t.height / 2 }, 0, 47);
const p1 = await pos();
const dy = p1['duty-f18p1-water'][1] - p0['duty-f18p1-water'][1];
ok(dy === 50 && ROW1.every((id) => p1[id][1] - p0[id][1] === 50 && p1[id][0] === p0[id][0]), `整組下移 ${dy}px，相對位置不變`);
ok(p1['duty-f18p2-water'][1] === p0['duty-f18p2-water'][1], '沒選到的積木不動');
ok((await selIds()).length === 6, '拖曳後仍保持選取');

// ── 3. Shift 加點／減點
const f2 = await box('duty-f18p2-water');
await p.keyboard.down('Shift'); await p.mouse.click(f2.x + 20, f2.y + 20); await p.keyboard.up('Shift');
ok((await selIds()).length === 7, 'Shift 加點：7 個');
await p.keyboard.down('Shift'); await p.mouse.click(f2.x + 20, f2.y + 20); await p.keyboard.up('Shift');
ok((await selIds()).length === 6 && !(await selIds()).includes('duty-f18p2-water'), 'Shift 再點：移出選取');

// ── 4. 方向鍵整組移動
await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
const p2 = await pos();
ok(ROW1.every((id) => p2[id][0] - p1[id][0] === 20), '方向鍵 → 兩次：整組右移 20px');
await p.keyboard.press('Shift+ArrowUp');
const p3 = await pos();
ok(ROW1.every((id) => p3[id][1] - p2[id][1] === -50), 'Shift+↑：整組上移 50px');

// ── 5. 復原／重做
await p.keyboard.press('Control+z');
ok(JSON.stringify(await pos()) === JSON.stringify(p2), 'Ctrl+Z：復原上一步');
await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z');
ok(JSON.stringify(await pos()) === JSON.stringify(p0), '連按復原：回到最初位置');
await p.keyboard.press('Control+Shift+z');
ok(JSON.stringify(await pos()) === JSON.stringify(p1), 'Ctrl+Shift+Z：重做');
await p.getByRole('button', { name: '↶ 復原' }).click();
ok(JSON.stringify(await pos()) === JSON.stringify(p0) && await p.getByRole('button', { name: '↶ 復原' }).isDisabled(), '頁首「復原」按鈕；沒有可復原時停用');

// ── 6. 選取列：一次改尺寸、複製、刪除（可復原）
await p.keyboard.press('Control+a');
const total = (await pos()) && Object.keys(await pos()).length;
ok((await selIds()).length === total, `Ctrl+A 全選：${total} 個`);
await p.keyboard.press('Escape');
ok((await selIds()).length === 0, 'Esc 取消選取');
await drag({ x: inner.x + 6, y: inner.y + 6 }, last.x + last.width + 4 - (inner.x + 6), last.y + last.height + 4 - (inner.y + 6));
await p.locator('.sel-bar').getByRole('button', { name: '尺寸：中' }).click();
ok(await p.locator('.cb[data-type="duty"][data-size="M"]').count() === 5, '一次改成中尺寸（5 顆燈）');
await p.locator('.sel-bar').getByRole('button', { name: /複製/ }).click();
const afterDup = await pos();
ok(Object.keys(afterDup).length === total + 6 && (await selIds()).length === 6 && (await selIds()).every((id) => !ROW1.includes(id)), '複製整組：多 6 個，選取改成複本');
await p.locator('.sel-bar').getByRole('button', { name: /刪除/ }).click();
await p.locator('.sel-bar').getByRole('button', { name: /確定刪除 6 個/ }).click();
ok(Object.keys(await pos()).length === total && await p.locator('.sel-bar').count() === 0, '刪除整組（需再按一次確認）');
await p.keyboard.press('Control+z');
ok(Object.keys(await pos()).length === total + 6, '刪除也能復原');
await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z');
ok(Object.keys(await pos()).length === total && await p.locator('.cb[data-type="duty"][data-size="L"]').count() === 15, '再復原兩步：回到原本的尺寸與數量');

// ── 7. 點多選中的一個（不拖曳）→ 只留那一個，出現它的工具列
await drag({ x: inner.x + 6, y: inner.y + 6 }, last.x + last.width + 4 - (inner.x + 6), last.y + last.height + 4 - (inner.y + 6));
const w = await box('duty-f18p1-water');
await p.mouse.click(w.x + 30, w.y + 30);
ok(JSON.stringify(await selIds()) === '["duty-f18p1-water"]' && await p.locator('.cb__tools:visible').count() === 1, '點一下：只留這一個，顯示工具列');
// 單一積木拖曳照舊
await drag({ x: w.x + 30, y: w.y + 30 }, 33, 0);
const p4 = await pos();
ok(p4['duty-f18p1-water'][0] === Math.round((p0['duty-f18p1-water'][0] + 33) / 10) * 10 && p4['duty-f18p1-power'][0] === p0['duty-f18p1-power'][0], `單一積木拖曳照舊（吸格線：${p0['duty-f18p1-water'][0]} → ${p4['duty-f18p1-water'][0]}）`);
// 點空白處取消選取
await p.mouse.click(inner.x + inner.width - 20, inner.y + inner.height - 20);
ok((await selIds()).length === 0, '點空白處取消選取');

// ── 8. 地圖頁（縮放中）框選與整組拖曳
await p.goto(base + '/p/cleanroom-hvac/edit');
await p.waitForSelector('.canvas__bg');
const scale = await p.locator('.canvas__inner--map').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
const m0 = await pos();
const bays = ['bay-a', 'bay-b', 'bay-c', 'bay-d'];
const a = await box('bay-a'), d = await box('bay-d');
await drag({ x: a.x - 25, y: a.y - 20 }, d.x + d.width + 10 - (a.x - 25), d.y + d.height + 10 - (a.y - 20));
const ms = await selIds();
ok(ms.length === 4 && bays.every((id) => ms.includes(id)), `地圖頁框選上排 4 個 Bay（縮放 ${scale.toFixed(2)}）：${ms.join(',')}`);
const c = await box('bay-c');
await drag({ x: c.x + c.width / 2, y: c.y + c.height / 2 }, 100, 0);
const m1 = await pos();
const mdx = m1['bay-a'][0] - m0['bay-a'][0];
ok(Math.abs(mdx - 100 / scale) <= 10 && bays.every((id) => m1[id][0] - m0[id][0] === mdx && m1[id][1] === m0[id][1]), `地圖頁整組移動 ${mdx}px（螢幕 100px ÷ ${scale.toFixed(2)}），相對位置不變`);
ok(m1['bay-e'][0] === m0['bay-e'][0] && m1['mau-1'][0] === m0['mau-1'][0], '地圖頁沒選到的不動');
await p.screenshot({ path: `${out}/multi-map.png` });

// ── 9. 重新整理後保留；檢視模式不受影響
await p.reload(); await p.waitForSelector('.canvas__bg');
ok((await pos())['bay-a'][0] === m1['bay-a'][0], '重新整理後位置保留');
ok((await p.getByRole('button', { name: '↶ 復原' }).isDisabled()), '重新整理後復原紀錄清空');
await p.goto(base + '/p/stsp');
await p.waitForSelector('.cb a.tile');
await p.locator('.cb a.tile[href$="/p/f18p2-water"]').click();
await p.waitForURL(/\/p\/f18p2-water$/);
ok(true, '檢視模式：點燈號照常進入值班頁');
ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
await done(b);
