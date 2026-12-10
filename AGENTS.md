# AGENTS.md — 給接手開發的 AI agent（與人）

這份是入口：先讀完這頁，再依需要讀 `docs/`。使用者以**正體中文**溝通，介面文字、程式註解、commit 訊息、文件也都用正體中文（程式識別字用英文）。

## 這是什麼

**MIMIC 廠務燈號平台**：把廠務（水、電、空調、氣體、化學供應、無塵室…）的狀態收斂成四種燈號，讓值班人員與主管在同一套畫面上看懂全廠，異常時點兩下就找到是哪個 tag。

| 燈號 | 意義 | virtual tag 代碼（暫定） |
|---|---|---|
| 紅 | 異常（有 tag 超出規格 OOS） | 2 |
| 黃 | 部分異常（有 tag 超出管制 OOC） | 1 |
| 綠 | 正常 | 0 |
| 灰 | 無資料 | 其他／沒有值 |

目前是**可操作的前端 Demo**：所有資料是模擬的，存檔在瀏覽器 localStorage，沒有後端與登入。

## 哪個資料夾才是現行版本

| 位置 | 狀態 |
|---|---|
| **`web/`** | **現行版本**（React 18 + TypeScript + Vite）。所有新開發都在這裡 |
| `server/`、`public/`、`scripts/`、`test/`、根目錄 `package.json` | **舊版原型**（零依賴 Node + 原生 JS，燈號用前端規則判斷）。已被 `web/` 取代，架構不同，**不要再擴充**；保留只為參考 |

## 快速開始（都在 `web/` 底下）

```bash
cd web
npm ci
npm run dev          # http://localhost:5173
npm test             # vitest 單元測試（目前 13 個檔、177 個測試）
npm run typecheck    # tsc
npm run build:single # 單檔展示版 → dist/mimic-demo.html（給 claude.ai Artifact）
```

瀏覽器流程測試與展示頁發佈見 [`docs/TESTING.md`](docs/TESTING.md)。

## 先讀哪些文件

| 文件 | 內容 |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 核心概念、資料流、程式結構、資料模型、各模組放哪裡 |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | **使用者確認過的產品決策與理由**。動到這些之前先問使用者 |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | 已完成功能、三期規劃、**未確認事項**、已知限制 |
| [`docs/API.md`](docs/API.md) | 接真實資料要的 23 支 API（上游 FDM／InSQL 與 MIMIC 後端），以及前端要換掉哪幾個函式 |
| [`docs/TESTING.md`](docs/TESTING.md) | 單元測試、瀏覽器 e2e、單檔展示版與沙盒驗證、發佈展示頁 |
| [`web/README.md`](web/README.md) | 使用者角度的功能說明（每個功能怎麼操作、規則） |
| [`web/src/blocks/README.md`](web/src/blocks/README.md) | 積木系統（新增積木種類的方式） |

## 名詞對照

| 中文（介面、與使用者溝通） | 程式 | 說明 |
|---|---|---|
| 值班情境（層） | `layer: 'duty'` | 一頁值班畫面；燈號綁 virtual tag，點了下鑽 |
| 戰情指揮官（層） | `layer: 'command'` | 一顆燈＝一個值班情境頁，取該頁最差；點了進入該頁，不下鑽 |
| 積木 | `PageBlock`、`BlockDefinition` | 畫布上的元件：`lamp` 燈號、`duty` 值班情境燈號、`stats` 燈號統計、`value` 數值、`gauge` 量表、`text` 文字、`frame` 區域框、`link` 連結按鈕。各種積木的樣子見內建頁「元件展示」（`/p/blocks-gallery`） |
| virtual tag | `VirtualTag`、`VTagRef {site, name}` | 上游定義的燈號信號，**值就是燈號代碼**，例如 `F18P2.UPW.POL.LAMP` |
| InSQL tag | `TagInfo`、`TagRef {site, tag}` | 實際量測點，例如 `UPW-POL-02.TOC`；下鑽時讀回、數值積木顯示 |
| OOC／OOS | `isOOC`／`isOOS` | 超出管制（黃）／超出規格（紅），由上游判定 |
| 廠區（Phase） | `site`：`f18p1` `f18p2` `f18p3` `f18p7`；F18A＝全廠 | |
| 系統（System） | `SystemDef.id`：`upw` `bulk` `chem` `power` `mau` `exhaust` `cr` `ww` `hv` | |
| 底圖 | `PageBackground` | 地圖型 MIMIC 的平面圖／流程圖；積木座標以底圖像素為準 |
| 下鑽 | `/p/:slug/b/:blockId` | 燈號 → 讀回組成它的 InSQL tag 清單 |
| 我的最愛／分類 | `FavGroup` | 側欄，用法像專案清單 |

## 動手前的規則

1. **不要推翻已確認的決策**（[`docs/DECISIONS.md`](docs/DECISIONS.md)）。最容易誤改的幾條：
   - 燈號只綁 **virtual tag**，判燈規則在上游；前端不寫條件、不算門檻。
   - 取值只在**開頁**與**按重新整理**時，一次批次；**不做定時輪詢**。
   - 指揮官層的燈號是「值班情境頁」，取最差、點了進入該頁，不下鑽。
   - 數值、量表、燈號統計只顯示，**不影響燈號**；量表的界限由上游提供，前端只畫出來。
2. **改資料格式要相容舊資料**：使用者瀏覽器裡已經存了頁面（`mimic.userpages.v1`）。改欄位就在讀取時轉換（參考 `migrateSizes`、`withMapTitle`、`normalizeBlock`），不要讓舊頁面壞掉。
3. **頁面 JSON 是對外格式**：新增積木種類或欄位時，同步更新 `lib/pageJson.ts`（匯出與匯入檢查）、`lib/copy.ts`（複製換廠區）、`web/README.md` 的格式表。
4. **改完要驗證**：`npm run typecheck && npm test`，介面改動再跑 `npm run e2e`（見 TESTING.md）。回報時誠實說測了什麼、沒測什麼。
5. **用語**：介面文字用正體中文、台灣用語；燈號顏色名稱固定為紅、黃、綠、灰。
6. **commit**：訊息用正體中文，第一行說做了什麼，下面條列重點；不要在 commit、程式或文件裡寫 AI 模型名稱。依使用者或平台規定附上 attribution。

## 新增一種積木的清單

以 `value`（數值積木）為範例，照著做不會漏（`gauge` 量表是最近照這份清單新增的，可以對照）：

1. `src/types.ts`：定義 props 型別（例如 `ValueProps`）。
2. `src/blocks/<type>/index.tsx`：`BlockDefinition`（`Render`、`Editor`、`footprint`、可選 `Explain`、`status`、`layers`）。
3. `src/blocks/index.ts`：註冊（順序即積木庫順序）；更新 `blocks/registry.test.ts` 的清單。
4. 需要資料的話：在 `lib/pages.ts` 收集要取的 key，接到 `state/FdmContext.tsx` 的開頁／重新整理批次取值。
5. `lib/pageJson.ts`：匯入檢查與匯出；`lib/copy.ts`：換廠區時怎麼改綁。
6. 樣式加在 `src/styles.css` 末尾，沿用 `:root` 的色彩變數。
7. 測試：純邏輯放 `lib/*.test.ts`；e2e 加到 `web/e2e/`。
8. 文件：`web/README.md`（積木表、操作說明、JSON 表）、`web/src/blocks/README.md`。

## 常見陷阱

- **React StrictMode**：開發模式下 `setState` 的更新函式會跑兩次。有副作用的事（例如記錄復原歷史）放在更新函式外面（見 `UserPagesContext` 的 `change`）。
- **模擬資料的 tag 順序有意義**：較小的廠區會少掉每個系統**最後**幾個 tag（`SiteDef.dropTags`）。新增 tag 時放在清單**最前面**，才不會改變哪些 tag 被少掉、連帶改變 virtual tag 數量與測試。
- **新增系統會連帶影響**：System 選項、「F18P7 廠區總覽」多一欄、virtual tag 總數。
- **內建頁面的版面**由 `blocks/builtin.ts` 產生，使用者第一次編輯後才存進 localStorage；內建版面改了，已存過的頁面不會自動更新（「重置展示資料」或網址加 `?reset=1` 才會回到預設）。
- **單檔展示版**跑在 claude.ai 的沙盒 iframe：**沒有 localStorage**（存取會丟例外，`storage.ts` 已包起來）、不能連外、不能直接下載檔案（`lib/download.ts` 透過檢視器的 `downloads` 功能）。單檔版用 HashRouter（`VITE_HASH=1`）。
- **地圖頁**畫布會縮放（`transform: scale`）；拖曳、框選要把螢幕距離除以倍率換回底圖座標（見 `components/Canvas.tsx`）。

## 目前交接狀態

- 主線分支：**`main`**（GitHub `KelvinChengj/MIMIC`）。10/14 之前的開發在 PR #1 合併進 `claude/quirky-allen-fs007a`，之後的開發在 PR #2 合併進 `main`。新工作從 `main` 開分支、以 PR 合併回 `main`。
- 另有 `codex/mimic-platform` 分支（較早的原型，非現行版本）。
- 展示頁（單檔版，使用者的 claude.ai Artifact，目前 v45）：https://claude.ai/artifact/17i1fF4HgHEMtvvC5XGqBp 。宣告了 `downloads` 功能；更新時用同一個網址發佈。
- 最近完成：四種新積木（量表、燈號統計、區域框、連結按鈕）與「元件展示」頁；之前是多選與整組移動、復原／重做、數值積木。下一步候選與未確認事項見 [`docs/ROADMAP.md`](docs/ROADMAP.md)。
