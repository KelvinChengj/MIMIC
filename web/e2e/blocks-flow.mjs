/** 元件展示頁與四種新積木：量表、燈號統計、區域框、連結按鈕 */
import { BASE, SHOTS, checker, launch } from './_env.mjs';
const b = await launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const { ok, errs, done } = checker(p);
const dlg = p.getByRole('dialog');
const cb = (id) => p.locator(`.canvas .cb[data-id="${id}"]`);
const count = (type) => p.locator(`.canvas .cb[data-type="${type}"]`).count();
const flat = async (loc) => (await loc.innerText()).replace(/\s+/g, ' ').trim();

// ── 1. 元件展示頁：側欄有、每種積木都在
await p.goto(BASE + '/p/blocks-gallery?reset=1'); await p.waitForSelector('.canvas .cb');
ok(await p.getByRole('link', { name: /元件展示/ }).count() > 0, '側欄有「元件展示」');
const n = { lamp: await count('lamp'), stats: await count('stats'), value: await count('value'), gauge: await count('gauge'), frame: await count('frame'), link: await count('link') };
ok(n.lamp === 12 && n.stats === 3 && n.value === 7 && n.gauge === 7 && n.frame === 6 && n.link === 4, `積木數量 ${JSON.stringify(n)}`);
ok(await flat(cb('stats-self')) === '這一頁的燈號 這一頁 · 12 顆 3 紅 3 黃 3 綠 3 灰', `燈號統計（這一頁）：${await flat(cb('stats-self'))}`);
ok((await cb('g-arc-red').getAttribute('class', { timeout: 1000 })) !== null && await cb('g-arc-red').locator('.gauge--red').count() === 1, '量表 TOC 3.4：紅');
ok(await cb('g-bar-yellow').locator('.gauge--yellow .gauge__pin').count() === 1, '橫條量表 MAU 03：黃、有指針');
ok(await cb('g-s-gray').locator('.gauge--gray').count() === 1 && (await flat(cb('g-s-gray'))).includes('—'), '沒有資料的量表：灰、顯示「—」');
await p.locator('.canvas').screenshot({ path: `${SHOTS}/gallery.png` });

// ── 2. 檢視：點燈號統計列出異常、點了下鑽；點連結換頁
await cb('stats-self').click();
ok(await dlg.locator('.statlist__item').count() === 9, `點燈號統計：列出 9 顆紅黃灰（${await dlg.locator('.statlist__item').count()}）`);
await p.screenshot({ path: `${SHOTS}/stats-detail.png` });
await dlg.locator('.statlist__item--red').first().click();
await p.waitForURL(/\/p\/blocks-gallery\/b\/lamp-/);
ok(true, '點異常的燈：進入下鑽頁');
await p.goto(BASE + '/p/blocks-gallery'); await p.waitForSelector('.canvas .cb');
await cb('g-arc-red').click();
ok((await dlg.innerText()).includes('UPW-POL-02.TOC') && (await dlg.innerText()).includes('超出規格 OOS'), '點量表：列出來源 tag 與 OOS');
await p.keyboard.press('Escape');
await cb('link-l').locator('a').click();
await p.waitForURL(/\/p\/hv-supply$/);
ok(true, '點連結按鈕：前往高壓單線圖');

// ── 3. 編輯：區域框只有邊框可選，框內可以框選；拖曳右下角改大小、可復原
await p.goto(BASE + '/p/blocks-gallery/edit'); await p.waitForSelector('.canvas .cb');
const fr = await cb('f-lamp').boundingBox();
const l1 = await cb('lamp-s-red').boundingBox();
// 從框裡空白處（「小」那一排右邊）往左上拖，框住小尺寸的四顆燈
await p.mouse.move(l1.x + 300, l1.y + l1.height + 6);
await p.mouse.down();
await p.mouse.move(l1.x - 2, l1.y - 6, { steps: 8 });
await p.mouse.up();
const picked = await p.evaluate(() => [...document.querySelectorAll('.canvas .cb.is-selected')].map((e) => e.dataset.id).sort());
ok(picked.join() === 'lamp-s-gray,lamp-s-green,lamp-s-red,lamp-s-yellow', `在框裡框選：只選到框內積木（${picked.join()}）`);
await p.keyboard.press('Escape');
await cb('lamp-m-red').click();
ok(await cb('lamp-m-red').evaluate((e) => e.classList.contains('is-selected')) && !(await cb('f-lamp').evaluate((e) => e.classList.contains('is-selected'))), '點框裡的燈號：選到燈號，不是框');
await cb('f-lamp').locator('.frameblk__label').click();
ok(await cb('f-lamp').evaluate((e) => e.classList.contains('is-selected')), '點框的標籤：選取區域框');
const grip = cb('f-lamp').locator('.cb__grip');
ok(await grip.count() === 1, '選取的區域框有右下角把手');
await grip.scrollIntoViewIfNeeded();
const g = await grip.boundingBox();
await p.mouse.move(g.x + 7, g.y + 7); await p.mouse.down();
await p.mouse.move(g.x + 57, g.y + 37, { steps: 6 });
ok((await cb('f-lamp').locator('.cb__dim').innerText()) === '970 × 440', `拖曳中顯示尺寸（${await cb('f-lamp').locator('.cb__dim').innerText()}）`);
await p.mouse.up();
const fr2 = await cb('f-lamp').boundingBox();
ok(Math.round(fr2.width - fr.width) === 50 && Math.round(fr2.height - fr.height) === 30, `拖曳把手改大小 +${Math.round(fr2.width - fr.width)} × +${Math.round(fr2.height - fr.height)}`);
await p.keyboard.press('Control+z');
const fr3 = await cb('f-lamp').boundingBox();
ok(Math.round(fr3.width) === Math.round(fr.width), 'Ctrl+Z 復原區域框大小');
await p.screenshot({ path: `${SHOTS}/frame-edit.png` });

// ── 4. 新頁面：從積木庫加入四種新積木
await p.goto(BASE + '/');
await p.getByRole('button', { name: '新增頁面', exact: true }).click();
await dlg.getByLabel('頁面名稱').fill('新積木測試');
await dlg.getByLabel('System').selectOption({ index: 1 });
await dlg.getByLabel('Phase').selectOption({ index: 2 });
await dlg.getByRole('button', { name: '建立頁面' }).click();
await p.waitForURL(/\/edit$/);
const lib = p.getByRole('complementary', { name: '積木庫' });

await lib.getByRole('button', { name: /新增量表積木/ }).click();
await dlg.getByRole('searchbox', { name: '搜尋 InSQL tag' }).fill('TOC F18P2 拋光 02');
await dlg.getByRole('option', { name: /UPW-POL-02\.TOC/ }).click();
ok((await flat(dlg.locator('.be__stage .gauge'))).includes('3.4 ppb') && await dlg.locator('.be__stage .gauge--red').count() === 1, '量表編輯：選 tag 後預覽 3.4 ppb、紅');
ok((await dlg.locator('.gauge-limits').innerText()).includes('管制上限 1') && (await dlg.locator('.gauge-limits').innerText()).includes('規格上限 3'), '量表編輯：顯示上游界限');
await dlg.getByLabel('最小值').fill('0'); await dlg.getByLabel('最大值').fill('10');
ok((await flat(dlg.locator('.be__stage .gauge'))).includes('10'), '自訂刻度 0～10');
await dlg.getByRole('button', { name: '橫條' }).click();
ok(await dlg.locator('.be__stage .gauge--bar').count() === 1, '切換成橫條');
await p.screenshot({ path: `${SHOTS}/gauge-editor.png` });
await dlg.getByRole('button', { name: '完成' }).click();

await lib.getByRole('button', { name: /新增燈號統計積木/ }).click();
await dlg.getByRole('button', { name: /指定頁面/ }).click();
await dlg.getByRole('searchbox', { name: '搜尋值班情境頁' }).fill('F18P2 水系統');
await dlg.getByRole('option', { name: /F18P2 水系統值班/ }).click();
ok((await dlg.locator('.be__note').first().innerText()).startsWith('目前統計 1 頁'), `燈號統計：指定 1 頁（${(await dlg.locator('.be__note').first().innerText())}）`);
await p.screenshot({ path: `${SHOTS}/stats-editor.png` });
await dlg.getByRole('button', { name: '完成' }).click();

await lib.getByRole('button', { name: /新增連結按鈕積木/ }).click();
ok((await flat(dlg.locator('.be__stage .linkblk'))).includes('尚未選擇頁面'), '新的連結按鈕：提示尚未選擇頁面');
await dlg.getByRole('button', { name: /外部網址/ }).click();
await dlg.getByLabel('網址').fill('javascript:alert(1)');
ok(await dlg.getByRole('alert').count() === 1 && await dlg.locator('.be__stage a').count() === 0, '連結按鈕：不接受 javascript: 網址');
await dlg.getByLabel('網址').fill('https://example.com/');
ok(await dlg.getByRole('alert').count() === 0, '連結按鈕：https 網址可用');
await dlg.getByRole('button', { name: 'MIMIC 頁面' }).click();
await dlg.getByRole('searchbox', { name: '搜尋頁面' }).fill('元件');
await dlg.getByRole('option', { name: /元件展示/ }).click();
ok((await flat(dlg.locator('.be__stage .linkblk'))).includes('元件展示'), '連結按鈕：選頁面後按鈕顯示頁面名稱');
await dlg.getByRole('button', { name: '完成' }).click();

await lib.getByRole('button', { name: /新增區域框積木/ }).click();
await dlg.getByRole('button', { name: '橙' }).click();
await dlg.getByLabel('寬').fill('400');
ok(await dlg.locator('.be__stage .frameblk--amber').count() === 1, '區域框：改顏色');
await dlg.getByRole('button', { name: '完成' }).click();
ok(await count('frame') === 1 && Math.round((await p.locator('.canvas .cb[data-type="frame"]').boundingBox()).width) === 400, '區域框寬 400');
await p.getByRole('link', { name: '完成' }).click();
await p.screenshot({ path: `${SHOTS}/new-blocks-page.png` });

// ── 5. JSON 匯出再匯入：四種新積木都通過檢查
await p.goto(BASE + '/p/blocks-gallery');
await p.getByRole('button', { name: /Export/ }).click();
const json = JSON.parse(await dlg.getByLabel('頁面 JSON').inputValue());
await dlg.getByRole('button', { name: '關閉' }).first().click();
await p.getByRole('button', { name: '匯入 JSON' }).click();
await dlg.getByLabel('頁面 JSON').fill(JSON.stringify(json));
ok(await dlg.locator('.json-result--ok').count() === 1, `元件展示頁 JSON 匯入檢查通過：${(await dlg.locator('.json-result').innerText()).split('\n')[1] ?? ''}`);
await p.keyboard.press('Escape');

ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
await done(b);
