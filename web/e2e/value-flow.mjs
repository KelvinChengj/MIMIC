import { BASE, SHOTS, checker, launch } from './_env.mjs';
const out = SHOTS;
const b = await launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const { ok, errs, done } = checker(p);
const base = BASE;
const dlg = p.getByRole('dialog');
const val = (id) => p.locator(`.canvas .cb[data-id="${id}"] .valblk`);
const txt = async (id) => (await val(id).innerText()).replace(/\s+/g, ' ').trim();

// ── 1. 內建頁面的範例
await p.goto(base + '/p/hv-supply'); await p.waitForSelector('.canvas__bg');
const k1 = await txt('kw-mtr1'), k2 = await txt('kw-mtr2');
ok(k1 === 'MTR-1 即時負載 46,800 kW', `高壓單線圖：${k1}`);
ok(/^MTR-2 即時負載 3[23],\d{3} kW$/.test(k2), `高壓單線圖：${k2}`);
await p.locator('.canvas--map').screenshot({ path: `${out}/value-power.png` });
await p.goto(base + '/p/cleanroom-hvac'); await p.waitForSelector('.canvas__bg');
ok(await txt('ffu') === 'FFU 運轉台數 209 / 212 台', `無塵室：${await txt('ffu')}`);
await p.locator('.canvas--map').screenshot({ path: `${out}/value-cleanroom.png` });

// ── 2. 檢視頁點數值 → 來源 tag 說明
await p.locator('.canvas .cb[data-id="ffu"]').click();
ok(await dlg.count() === 1 && (await dlg.innerText()).includes('CR3F-FFU.RUN') && (await dlg.innerText()).includes('CR3F-FFU.TOTAL') && (await dlg.innerText()).includes('209 台'), '點數值積木：列出來源 InSQL tag');
await p.keyboard.press('Escape');

// ── 3. 新頁面：從積木庫加入、單一數值
await p.goto(base + '/');
await p.getByRole('button', { name: '新增頁面', exact: true }).click();
await dlg.getByLabel('頁面名稱').fill('數值測試');
await dlg.getByLabel('System').selectOption({ index: 1 });
await dlg.getByLabel('Phase').selectOption({ index: 2 });
await dlg.getByRole('button', { name: '建立頁面' }).click();
await p.waitForURL(/\/edit$/);
const lib = p.getByRole('complementary', { name: '積木庫' });
ok((await lib.locator('.lib-item__text b').allTextContents()).join() === '燈號,燈號統計,數值,量表,文字,區域框,連結按鈕', '值班頁積木庫：燈號、燈號統計、數值、量表、文字、區域框、連結按鈕');
await lib.getByRole('button', { name: /新增數值積木/ }).click();
ok((await dlg.locator('.be__stage .valblk').innerText()).includes('尚未選擇 InSQL tag'), '新的數值積木：提示尚未選擇');
await dlg.getByRole('searchbox', { name: '搜尋 InSQL tag' }).fill('kW F18P2');
await dlg.getByRole('option', { name: /HV-MTR1\.KW/ }).click();
ok((await dlg.locator('.be__stage .valblk').innerText()).replace(/\s+/g, ' ').includes('46,800 kW'), '選 HV-MTR1.KW：預覽 46,800 kW');
await dlg.getByLabel('單位／後綴').fill('kW（MTR-1）');
ok((await dlg.locator('.be__stage .valblk').innerText()).includes('kW（MTR-1）') && await dlg.locator('.be__stage .valblk__capunit').count() === 1, '自訂單位文字（較長：改放在名稱那一行）');
await dlg.getByLabel('積木名稱').fill('MTR-1 負載');
await p.screenshot({ path: `${out}/value-editor.png` });
await dlg.getByRole('button', { name: '完成' }).click();

// ── 4. 比值：分子、分母
await lib.getByRole('button', { name: /新增數值積木/ }).click();
await dlg.getByRole('button', { name: /比值/ }).click();
await dlg.getByRole('searchbox', { name: '搜尋 InSQL tag' }).fill('FFU F18P2');
await dlg.getByRole('option', { name: /CR3F-FFU\.RUN/ }).click();
ok((await dlg.locator('.valpick__hint').innerText()).includes('分母'), '選完分子自動切到分母');
await dlg.getByRole('option', { name: /CR3F-FFU\.TOTAL/ }).click();
ok((await dlg.locator('.be__stage .valblk').innerText()).replace(/\s+/g, ' ').includes('209 / 212 台'), '比值預覽：209 / 212 台');
await p.screenshot({ path: `${out}/value-ratio-editor.png` });
await dlg.getByRole('button', { name: '完成' }).click();
const ids = await p.evaluate(() => [...document.querySelectorAll('.canvas .cb[data-type="value"]')].map((e) => e.dataset.id));
ok(ids.length === 2, '畫布上兩個數值積木');

// ── 5. 尺寸：小只有數字、大有名稱
const first = p.locator(`.canvas .cb[data-id="${ids[0]}"]`);
await first.click();
await first.getByRole('button', { name: '尺寸：小' }).click();
ok(await first.locator('.valblk__cap').count() === 0 && (await first.boundingBox()).height < 50, '小尺寸：只有一行數字');
await first.getByRole('button', { name: '尺寸：大' }).click();
ok(await first.locator('.valblk__cap').count() === 1 && (await first.boundingBox()).width > 250, '大尺寸：名稱＋大數字');
ok(await first.locator('.valblk__num').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), '大尺寸＋長單位：數字與單位完整顯示');
await p.getByRole('link', { name: '完成' }).click();
await p.screenshot({ path: `${out}/value-page.png` });

// ── 6. 重新整理：重新取值（MTR-1 固定、其他會變動）
const beforeT = await p.locator('.topbar__updated time').innerText();
await p.getByRole('button', { name: '重新向 FDM 取值' }).click();
await p.waitForTimeout(1100);
await p.getByRole('button', { name: '重新向 FDM 取值' }).click();
ok((await p.locator('.canvas .valblk').first().innerText()).includes('46,800'), '重新整理後仍正常顯示');

// ── 7. 指揮官層也能用；JSON 匯出包含數值積木
await p.goto(base + '/p/stsp/edit');
ok((await p.getByRole('complementary', { name: '積木庫' }).locator('.lib-item__text b').allTextContents()).join() === '值班情境燈號,燈號統計,數值,量表,文字,區域框,連結按鈕', '指揮官頁積木庫：值班情境燈號取代燈號，其他相同');
await p.goto(base + '/p/cleanroom-hvac');
await p.getByRole('button', { name: /Export/ }).click();
const json = JSON.parse(await dlg.getByLabel('頁面 JSON').inputValue());
ok(json.page.blocks.some((x) => x.type === 'value' && x.props.mode === 'ratio'), '匯出 JSON 含數值積木');
await dlg.getByRole('button', { name: '關閉' }).first().click();
await p.getByRole('button', { name: '匯入 JSON' }).click();
await dlg.getByLabel('頁面 JSON').fill(JSON.stringify(json));
ok((await dlg.locator('.json-result--ok').innerText()).includes('1 數值'), `匯入檢查通過：${(await dlg.locator('.json-result--ok').innerText()).split('\n')[1]}`);
await p.keyboard.press('Escape');

// ── 8. 地圖頁編輯：數值積木可多選、整組拖曳
await p.goto(base + '/p/cleanroom-hvac/edit'); await p.waitForSelector('.canvas__bg');
const v0 = await p.locator('.canvas .cb[data-id="ffu"]').boundingBox();
await p.locator('.canvas .cb[data-id="ffu"]').click();
ok(await p.locator('.canvas .cb[data-id="ffu"].is-selected').count() === 1, '地圖頁可選取數值積木');
// 數字不會被截掉：每個數值積木的數字寬度都不超出積木
await p.goto(base + '/p/cleanroom-hvac'); await p.waitForSelector('.canvas__bg');
const clip = await p.evaluate(() => [...document.querySelectorAll('.valblk__num')].map((e) => e.scrollWidth - e.clientWidth));
ok(clip.every((d) => d <= 1), `數字完整顯示（溢出 ${clip.join(',')} px）`);
ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
await done(b);
