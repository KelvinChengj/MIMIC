# MIMIC 廠務燈號平台

把廠務（水、電、空調、氣體、化學供應、無塵室、廢水…）的運轉狀態收斂成四種燈號，讓值班人員與主管在同一套畫面上看懂全廠；異常時點兩下，就能找到是哪一個量測點出問題。

| 燈號 | 意義 | 上游 virtual tag 的值 |
|---|---|---|
| 🔴 紅 | 異常：有量測點超出規格（OOS） | 2 |
| 🟡 黃 | 部分異常：有量測點超出管制（OOC） | 1 |
| 🟢 綠 | 正常 | 0 |
| ⚪ 灰 | 無資料 | 沒有值，或不在上表 |

- **線上展示**：https://claude.ai/artifact/17i1fF4HgHEMtvvC5XGqBp （單檔版，開瀏覽器就能操作）
- **目前狀態**：可操作的**前端 Demo**。資料全部是模擬的，頁面存在瀏覽器 localStorage，沒有後端與登入。
- **現行程式**：[`web/`](web/)（React 18 + TypeScript + Vite）。根目錄的 `server/`、`public/`、`scripts/`、`test/` 是舊版原型，見文末。
- **接手開發**（人或 AI agent）：先讀 [`AGENTS.md`](AGENTS.md)。

## 目錄

- [核心概念](#核心概念)
- [功能總覽](#功能總覽)
- [內建展示頁面](#內建展示頁面)
- [快速開始](#快速開始)
- [專案結構](#專案結構)
- [文件導覽](#文件導覽)
- [接上真實資料](#接上真實資料)
- [已知限制](#已知限制)
- [舊版原型](#舊版原型已停止開發)

## 核心概念

```
        上游（FDM／InSQL，負責判燈）                      MIMIC（只負責顯示）
┌──────────────┐   ┌────────────────────────┐   ┌──────────────────┐   ┌──────────────────┐
│ InSQL tag     │ → │ virtual tag             │ → │ 值班情境層         │ → │ 戰情指揮官層       │
│ 數值、OOC、OOS │   │ 判燈規則；值＝燈號 0/1/2  │   │ 一顆燈＝一個 VT     │   │ 一顆燈＝一個值班頁   │
└──────────────┘   └────────────────────────┘   │ 可畫在平面圖上      │   │ 取該頁最差         │
        ▲                                        └──────────────────┘   └──────────────────┘
        └───────────── 下鑽：點值班燈號，讀回組成它的 InSQL tag ─────────────┘
```

| 名詞 | 說明 |
|---|---|
| **InSQL tag** | 實際量測點，例如 `UPW-POL-02.TOC`。有數值、單位，以及上游判定的 OOC（超出管制）／OOS（超出規格） |
| **virtual tag** | 上游定義的燈號信號，例如 `F18P2.UPW.POL.LAMP`。**值就是燈號代碼**，判燈規則都在上游，MIMIC 不寫條件、不算門檻 |
| **值班情境頁** | 給值班人員看的 MIMIC 畫面。燈號綁 virtual tag，點燈號**下鑽**，列出組成它的 InSQL tag 與數值、OOC、OOS |
| **戰情指揮官頁** | 給主管與指揮值班看的總覽。一顆燈代表一個值班情境頁，取該頁所有燈號**最差**（紅 > 黃 > 灰 > 綠，缺資料不報平安），點了進入該頁 |
| **積木** | 畫布上的元件：燈號、值班情境燈號、數值、文字。內建頁面與自建頁面都用同一套積木與編輯器 |
| **底圖** | 地圖型 MIMIC 用的平面圖、流程圖或單線圖，燈號直接放在設備位置上 |
| **廠區（Phase）** | F18P1、F18P2、F18P3、F18P7；F18A 代表全廠 |

**取值時機**：只在**開啟網頁**與**按重新整理**時取一次，所有頁面用到的 tag 去除重複後合成一次批次請求；**不做定時輪詢**。下鑽時才讀回那顆燈的 InSQL tag 清單。

## 功能總覽

### 看

- **全廠總覽**：首頁就是戰情指揮官頁，一眼看出哪個值班情境有異常，點燈號進入該頁。
- **下鑽**：點值班燈號，列出組成它的 InSQL tag（Tag name、說明、數值、OOC、OOS），可切換「僅顯示異常／全部 Tag」，按 Refresh Values 重新取值。
- **地圖型 MIMIC**：無塵室平面圖、水平衡拓樸圖、高壓單線圖當底圖，燈號放在設備位置上；畫面依視窗寬度等比縮放，換螢幕燈號不會跑位。
- **數值顯示**：數值積木顯示 InSQL tag 的數字與文字（例如 `46,800 kW`），或兩個 tag 的比值（例如 FFU 運轉 `209 / 212 台`）。超出規格紅、超出管制黃、沒有資料灰，但只是提示，不影響燈號。
- **看板模式**：Full screen 隱藏頂欄與側欄，適合掛在值班室大螢幕（Esc 離開）。
- **Explore**：搜尋別人建的頁面，依名稱、System、Phase、作者篩選與排序，條件都在網址上可以分享；☆ 加入自己的側欄。

### 編

- **積木畫布**：左側積木庫點一下加入，拖曳擺位（對齊 10 px 格線）；每個積木有小／中／大三種尺寸。雙擊開啟編輯器，右側即時預覽實際大小。
- **燈號積木不用設定條件**：選廠區、輸入或搜尋 virtual tag 名稱即可，選好立刻顯示目前燈號。
- **多選與整組移動**：Shift／Ctrl＋點選、在空白處拖出方框框選、Ctrl＋A 全選；拖曳或方向鍵整組移動，選取列可一次改尺寸、複製、刪除。
- **復原／重做**：Ctrl＋Z、Ctrl＋Shift＋Z，涵蓋移動、尺寸、新增、刪除、複製（每頁 30 步）。
- **底圖**：上傳 PNG／JPG／SVG／WebP，或套用內建範本，可調透明度。
- **改名稱**：頁面名稱、畫布上的標題都能直接改，內建頁面也可以，並可恢復預設。

### 管理頁面

- **新增頁面**：選層級（值班情境／戰情指揮官），填 System 與 Phase。每頁有獨立網址（`/p/<代稱>`）。
- **複製頁面＋換廠區**：例如把 F18P2 的頁面複製成 F18P3，燈號自動改綁 F18P3 的同名 virtual tag，名稱與文字裡的廠區一併替換；新廠區沒有的 tag 會清空並列出，不會誤顯示別廠的燈號。
- **頁面 JSON 匯出／匯入**：把頁面匯出成 JSON 當範本，修改（或請 AI 依格式產生）後匯入成新頁面；匯入時逐欄檢查，錯誤會指出是哪一個積木的哪一個欄位。
- **側欄我的最愛**：自訂分類（像專案清單），頁面與分類都能拖曳排序。

> 每個功能的詳細操作與規則見 [`web/README.md`](web/README.md)。

## 內建展示頁面

| 頁面 | 網址 | 層級 | 展示什麼 |
|---|---|---|---|
| F18A 全廠總覽（首頁） | `/p/overview` | 指揮官 | 每個值班情境一顆燈，大、中、小三種尺寸並列 |
| 南科戰情官總覽 | `/p/stsp` | 指揮官 | F18P1～P3 × 水、電、空調、氣體、化學供應，15 顆大燈，主管簡報用 |
| 南科子系統值班情境 | `/p/f18p2-water` 等 15 頁 | 值班 | 每個子系統一顆燈（例如超純水的前處理、RO、EDI、拋光、供水迴路），點了下鑽 |
| 無塵室空調品質管理 | `/p/cleanroom-hvac` | 值班（地圖型） | F18P2 3F 平面圖上各 Bay 與 MAU 的燈號，右上角 FFU 運轉台數比值 |
| 純水廢水水平衡圖 | `/p/water-balance` | 值班（拓樸型） | F18P1 純水製造與四股廢水的流程，13 個處理單元與水平衡燈號 |
| 台電入口至高壓迴路供應圖 | `/p/hv-supply` | 值班（單線圖型） | F18P2 161 kV 受電到 22.8 kV 高壓迴路，15 個設備燈號與主變壓器即時負載 |
| Power、UPW、HVAC… 系統頁 | 側欄 | 值班 | 每個廠區 × 系統一顆燈 |

模擬資料刻意安排了紅、黃、灰的情境（例如 F18P2 超純水拋光 TOC 超規、MAU 03 送風溫度偏高連帶 Bay C 超規、含氟廢水 F⁻ 超標、SS-3 變壓器過溫），方便展示下鑽。目前共 40 頁（38 頁值班情境、2 頁指揮官）、263 個 virtual tag、529 個 InSQL tag。

想回到原始展示畫面：頂欄「?」→「重置展示資料」，或網址加 `?reset=1`。

## 快速開始

需要 Node.js 18 以上。所有指令都在 `web/` 底下執行：

```bash
cd web
npm ci
npm run dev          # 開發伺服器 http://localhost:5173
```

| 指令 | 用途 |
|---|---|
| `npm run dev` | 開發伺服器，存檔自動重新載入 |
| `npm run typecheck` | TypeScript 型別檢查 |
| `npm test` | 單元測試（vitest，11 個檔、148 個測試） |
| `npm run build` | 型別檢查＋正式建置到 `dist/`（靜態檔，伺服器需把所有路徑 fallback 到 `index.html`） |
| `npm run e2e` | 瀏覽器流程測試（Playwright，需先開 `npm run dev`） |
| `npm run build:single` | 單檔展示版 `dist/mimic-demo.html`（約 370 KB，所有程式與樣式內嵌） |
| `npm run sandbox`、`npm run e2e:sandbox` | 在模擬 claude.ai 檢視器的沙盒環境測單檔版 |

Playwright 與 Chromium 的路徑設定、發佈展示頁的步驟見 [`docs/TESTING.md`](docs/TESTING.md)。

## 專案結構

```
AGENTS.md               接手開發入口：規則、名詞對照、常見陷阱、交接狀態（CLAUDE.md 引用它）
docs/                   架構、決策、規劃、API、驗證文件（見下節）
web/                    ★ 現行版本
  src/
    catalog/            模擬主檔：廠區、系統、InSQL tag、內建頁面目錄
    lib/                純函式（都有單元測試）：模擬 FDM、燈號判定、頁面 JSON、複製換廠區、多選…
    blocks/             積木系統：燈號、值班情境燈號、數值、文字，內建頁面版面與底圖
    state/              React Context：取值時機、頁面與復原歷史、側欄、介面狀態
    components/         畫布、對話框、側欄、頂欄
    pages/              路由頁：頁面檢視／編輯、下鑽、Explore、virtual tag 清單
  e2e/                  瀏覽器流程測試
  scripts/              單檔展示版打包、沙盒伺服器
server/ public/ scripts/ test/   舊版原型（已停止開發）
```

詳細的模組說明與資料模型見 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)。

## 文件導覽

| 文件 | 給誰 | 內容 |
|---|---|---|
| [`web/README.md`](web/README.md) | 使用者、開發者 | 每個功能怎麼操作、規則、頁面 JSON 格式 |
| [`AGENTS.md`](AGENTS.md) | 接手開發者、AI agent | 入口：規則、名詞對照、新增積木清單、常見陷阱 |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 開發者 | 資料流、程式結構、資料模型、localStorage |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | 開發者、產品 | 已確認的產品決策與理由（改之前先確認） |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | 產品、開發者 | 已完成功能、三期規劃、未確認事項、已知限制 |
| [`docs/API.md`](docs/API.md) | 後端、上游系統 | 接真實資料需要的 23 支 API |
| [`docs/TESTING.md`](docs/TESTING.md) | 開發者 | 單元測試、瀏覽器測試、單檔展示版、發佈流程、檢查清單 |
| [`web/src/blocks/README.md`](web/src/blocks/README.md) | 開發者 | 積木系統與新增積木種類的方式 |

## 接上真實資料

前端已把資料來源集中在 `web/src/lib/fdm.ts`，接真實資料時主要換掉這幾個函式，畫面不用改：

| 函式 | 用途 | 對應 API |
|---|---|---|
| `fetchLamps` | 批次取 virtual tag 燈號 | U1 |
| `fetchVTagDetail` | 下鑽讀回 InSQL tag 清單 | U2 |
| `fetchTagValues` | 批次取數值積木用的 InSQL tag | U5 |

完整規劃共 23 支 API，依期別分：

| 來源 | 第一期 | 第二期 | 第三期 | 合計 |
|---|---|---|---|---|
| 上游 FDM／InSQL | 6 | – | – | 6 |
| MIMIC 後端 | 8（使用者、頁面存取、側欄） | 7（底圖、權限、版本、範本、點閱） | 2（AI 產生頁面、Teams 通知） | 17 |

各支的路徑、參數、呼叫時機與設計提醒見 [`docs/API.md`](docs/API.md)。

## 已知限制

- 資料都是模擬的；頁面與側欄只存在各自的瀏覽器，換電腦或清快取就不見，別人也看不到你的修改。
- 沒有登入與權限，任何人都能編輯任何頁面。對外開放前需接上公司 SSO 與後端權限（第一、二期 API）。
- 復原只在記憶體，重新整理後清空。
- 上傳底圖限 1.5 MB、匯入 JSON 限 3 MB（受 localStorage 容量限制）。
- 觸控裝置上框選不便，主要以滑鼠操作。

完整清單與下一步見 [`docs/ROADMAP.md`](docs/ROADMAP.md)。

---

## 舊版原型（已停止開發）

<details>
<summary>根目錄的 <code>server/</code>、<code>public/</code>、<code>scripts/</code>、<code>test/</code>：零依賴 Node ＋原生 JS 的早期原型，僅供參考</summary>

> 已被 `web/` 取代，架構不同：舊版在**前端用規則判燈**（「如果…就亮…」），現行版燈號由**上游 virtual tag** 決定。不要再擴充。

### 快速開始

```bash
npm start            # http://localhost:3000，零依賴（Node 18+）
npm test
```

### 功能

- **自訂頁面、獨立網址**：`/p/<代稱>` 檢視、`/p/<代稱>/edit` 編輯；首頁 `/` 管理所有頁面。
- **積木編輯器**：積木庫 →「燈號」積木拖到畫布；點擊畫布上的燈號會**彈出編輯視窗**，在視窗內用「如果…就亮…」積木堆疊判斷邏輯。
  - 規則由上而下，**第一個成立**的規則決定顏色；皆不成立則用「否則亮…」。
  - 每條規則可有多個條件，並選「符合任一／符合全部」。
  - 運算子：`> >= < <= == !=`、介於（含）、超出範圍。
  - 任一被引用的資料點無資料 → 內建亮灰燈。
  - 編輯時以即時 FDM 數值預覽結果；`Ctrl/⌘+S` 儲存。
- **看板模式**：檢視頁的「看板模式」隱藏頂欄（Esc 離開），每 5 秒自動更新。

### 純前端試玩版（免後端）

```bash
node scripts/build-demo.mjs   # 輸出 dist-demo/，用任何靜態伺服器開啟 index.html
```

試玩版以 `public/static-backend.js` 在瀏覽器內模擬 API，資料存在 localStorage，與伺服器版共用 `public/shared/`。

### 接上真實 FDM

預設使用內建模擬資料。設定環境變數即切換為真實資料源：

```bash
FDM_API_URL=https://fdm.example.com/api FDM_API_TOKEN=xxx npm start
```

預期介面（若實際格式不同，只需修改 `server/fdm.js`）：

- `GET {FDM_API_URL}/tags` → `[{ "tag", "name", "unit", "area" }]`
- `GET {FDM_API_URL}/values?tags=a,b` → `{ "a": { "value": 1.2, "ts": 1712345678000 }, "b": null }`（`null` = 無資料）

### 結構

```
server/index.js    HTTP 伺服器 + REST API（頁面 CRUD、FDM 代理）
server/fdm.js      FDM 資料源轉接層（模擬 / 真實）
server/store.js    頁面設定儲存（data/pages.json；可換成資料庫）
public/shared/     範例資料、頁面驗證、模擬 FDM（伺服器與試玩版共用）
public/logic.js    燈號判斷邏輯（純函式，已單元測試）
public/app.js      SPA：頁面清單 / 檢視 / 積木編輯器
```

頁面資料格式：`{ title, lights: [{ id, label, fallback, rules: [{ color, mode, conds: [{ tag, op, value, value2 }] }] }] }`。

</details>
