# 驗證與發佈

每次改動至少跑 **typecheck ＋ 單元測試**；動到畫面再跑 **e2e**；要更新展示頁再做 **單檔版＋沙盒** 檢查。回報時說清楚測了什麼、沒測什麼。

## 1. 單元測試（vitest）

```bash
cd web
npm run typecheck
npm test            # 目前 13 個檔、177 個測試，全部應通過
```

測試在 `src/**/*.test.ts`，只測純邏輯（`lib/`、`blocks/` 的版面與註冊），不渲染 React。重點：

| 檔案 | 涵蓋 |
|---|---|
| `blocks/builtin.test.ts` | 每個內建頁面版面：積木互不重疊、都在底圖範圍內、都綁得到 virtual tag、展示情境的燈號顏色 |
| `lib/pageJson.test.ts` | **所有內建頁面匯出後能原樣匯入**；各種不良輸入的錯誤與提醒 |
| `lib/copy.test.ts` | 複製與換廠區 |
| `lib/arrange.test.ts` | 整組移動、框選 |
| `lib/value.test.ts` | 數值積木的顯示、顏色、格式 |
| `lib/status.test.ts`、`lib/pages.test.ts`、`lib/blocks.test.ts`、`lib/favorites.test.ts`、`blocks/layout.test.ts`、`blocks/registry.test.ts` | 燈號判定、摘要、轉換、側欄、格線、積木庫 |

改了模擬資料（新增 tag、系統）時，`builtin.test.ts` 裡寫死的數量可能要跟著更新；先確認變化是預期的再改測試。

## 2. 瀏覽器流程測試（`web/e2e/`，Playwright）

Playwright 不在 npm 相依裡（避免下載瀏覽器）。用環境變數指向已安裝的 Playwright 與 Chromium：

```bash
cd web
export PLAYWRIGHT_MODULE=/path/to/node_modules/playwright/index.mjs   # 沒設就 import('playwright')
export CHROMIUM_PATH=/path/to/chromium                              # 沒設就用 Playwright 內建
npm run dev -- --host 127.0.0.1 &      # 另開一個終端機也可以
npm run e2e                            # 依序跑下面四個流程
```

Claude Code 雲端環境裡的路徑是 `PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs`、`CHROMIUM_PATH=/opt/pw-browsers/chromium`。其他變數：`BASE_URL`（預設 `http://127.0.0.1:5173`）、`SHOTS_DIR`（截圖，預設系統暫存資料夾）。

| 流程 | 涵蓋 |
|---|---|
| `e2e/regress-flow.mjs` | 新增頁面、積木庫、雙擊編輯、單一工具列、鍵盤聚焦移動、對話框與輸入框裡的快捷鍵、單一複製刪除與復原、檢視模式下鑽 |
| `e2e/multi-flow.mjs` | 框選一整列、整組拖曳、Shift 加減選、方向鍵、復原重做、選取列改尺寸／複製／刪除、地圖頁縮放時框選與拖曳、重新整理後保留 |
| `e2e/value-flow.mjs` | 數值積木：內建範例、點擊說明、單一數值與比值、自訂單位、尺寸、重新整理、指揮官層、JSON 匯出匯入、數字不被截掉 |
| `e2e/blocks-flow.mjs` | 元件展示頁與四種新積木：數量與顏色、點燈號統計列出異常並下鑽、量表說明、連結換頁、區域框內框選、拖曳把手改大小與復原、量表／燈號統計／連結按鈕／區域框的編輯器、JSON 匯入 |

每個流程最後印 `ALL PASS` 或 `n FAIL`，結束碼 0／1。截圖可以用來看畫面。

寫新流程時沿用 `e2e/_env.mjs` 的 `launch()`、`checker()`，並用 `localStorage` 直接放測試頁面（參考 `value-flow.mjs`）或從畫面操作建立。

## 3. 單檔展示版與沙盒檢查

展示頁是單一 HTML（JS、CSS 全部內嵌，HashRouter），放在使用者的 claude.ai Artifact。

```bash
cd web
npm run build:single              # → dist/mimic-demo.html（約 410 KB）
npm run sandbox &                 # 模擬 Artifact 檢視器：沙盒、無 localStorage、嚴格 CSP → http://127.0.0.1:5599/
npm run e2e:sandbox               # 首頁、指揮官→值班→下鑽、數值積木、元件展示、地圖頁多選與復原
```

沙盒裡沒有 localStorage：頁面改了不會保留，這是預期行為。

## 4. 更新展示頁（claude.ai Artifact）

- 展示頁網址：https://claude.ai/artifact/17i1fF4HgHEMtvvC5XGqBp （使用者的 Artifact，目前 v43）。
- 在 Claude Code 裡用 Artifact 工具發佈 `dist/mimic-demo.html` 到**同一個網址**（不要建立新的 Artifact）。它宣告了 `downloads` 功能（JSON 下載用），重新發佈時不帶 `capabilities` 會沿用。
- 使用者會在展示頁上留言要求修改。處理方式：改程式 → 重建單檔 → 沙盒檢查 → 發佈 → commit／push → 在該留言串回覆做了什麼。

## 5. 改動前後的檢查清單

- [ ] `npm run typecheck`、`npm test` 通過
- [ ] 畫面改動：`npm run e2e` 通過，看過截圖
- [ ] 改了資料格式：舊資料讀得進來（加轉換函式），`pageJson` 與 `copy` 同步更新
- [ ] 文件：`web/README.md`（功能與 JSON 格式）、`docs/` 相關檔案
- [ ] 要更新展示頁：`npm run build:single` ＋ `npm run e2e:sandbox` 通過再發佈
