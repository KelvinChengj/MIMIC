# 架構

現行程式在 `web/`（React 18、TypeScript、Vite、react-router 6、vitest）。沒有後端：資料由 `src/lib/fdm.ts` 模擬，頁面存在瀏覽器 localStorage。

## 1. 核心概念

```
                 上游（FDM／InSQL，負責判燈）                 MIMIC（只負責顯示）
┌──────────────┐    ┌───────────────────────┐    ┌─────────────────┐    ┌──────────────────┐
│ InSQL tag     │ →  │ virtual tag            │ →  │ 值班情境層        │ →  │ 戰情指揮官層       │
│ 數值、OOC、OOS │    │ 判燈規則；值＝燈號 0/1/2 │    │ 燈號積木綁 VT     │    │ 一顆燈＝一個值班頁   │
└──────────────┘    └───────────────────────┘    │ 可放在平面圖上     │    │ 取該頁最差         │
        ▲                                         └─────────────────┘    └──────────────────┘
        └──────────────── 下鑽：點值班燈號，讀回組成它的 InSQL tag ───────────────┘
```

- **燈號 = virtual tag 的值**：0 綠、1 黃、2 紅、其他或沒有值＝灰（`lib/status.ts` 的 `LAMP_CODE`）。前端不寫判燈條件。
- **值班情境頁**（`layer: 'duty'`）：燈號積木綁一個 virtual tag；點燈號下鑽（讀回 InSQL tag 清單、數值、OOC／OOS）。
- **戰情指揮官頁**（`layer: 'command'`）：值班情境燈號積木指向一個值班情境頁，顏色取該頁所有燈號最差；點了**進入該頁**，不下鑽。
- **數值積木**顯示 InSQL tag 的數字（或兩個 tag 的比值），**量表**用儀表或橫條顯示，並畫出上游給的管制／規格界限；兩者只顯示，不影響燈號。
- **燈號統計**數一頁或一組值班情境頁的紅黃綠灰各幾顆；**區域框**、**連結按鈕**是排版與導覽用。這四種都不影響燈號。
- **頁面就是一份 JSON**：積木清單（種類、位置、尺寸、props）＋層級、System／Phase、可選底圖。內建頁面與自建頁面同一種格式、同一套編輯器。

## 2. 程式結構（`web/src/`）

```
main.tsx              進入點；網址帶 ?reset=1 先清 localStorage
App.tsx               路由（VITE_HASH=1 時用 HashRouter，給單檔展示版）
types.ts              所有共用型別（UserPage、PageBlock、各積木 props、Snapshot…）
styles.css            全部樣式；色彩變數在 :root（深藍主色、暖灰底、紅黃綠灰燈號色）

catalog/catalog.ts    模擬的主檔：廠區 SITES、系統 SYSTEMS（量測項、tag、子系統分組）、內建頁面 PAGES、
                      南科總覽設定 STSP、System／Phase 選項

lib/                  純函式（都有單元測試）
  fdm.ts              ★ 模擬 FDM／InSQL：tag 主檔、virtual tag 主檔、展示情境 SCENARIOS、
                        fetchLamps／fetchVTagDetail／fetchTagValues（接真實 API 時換掉這些）
  status.ts           燈號代碼對照、最差、摘要
  blocks.ts           燈號積木判定（evaluateLamp）、virtual tag 查找
  pages.ts            層級、值班頁摘要、要取哪些 key（collectVTagKeys／collectTagKeys）、舊資料轉換
  value.ts            數值積木判定（evaluateValue）、千分位
  gauge.ts            量表：自動刻度、界限色段與刻線、指針位置（evaluateGauge）
  stats.ts            燈號統計：要數哪些頁（statsPages）、各色數量與異常清單（collectStats）
  pageJson.ts         頁面 JSON 匯出（exportPage）與匯入檢查（parsePageJson）
  copy.ts             複製頁面與換廠區（planCopy）
  arrange.ts          多選整組移動（groupMoves）、框選（blocksInRect）
  favorites.ts        側欄分類的純操作
  download.ts         存檔（一般網頁用連結下載；Artifact 檢視器用 downloads 功能）

blocks/               積木系統（見 blocks/README.md）
  registry.ts         註冊、取得定義、積木庫分組、建立新積木
  index.ts            註冊內建積木：lamp、duty、stats、value、gauge、text、frame、link
  types.ts            BlockDefinition 介面
  layout.ts           尺寸倍率 SCALE、格線 GRID=10、找空位、畫布範圍
  builtin.ts          ★ 內建頁面的預設版面（系統燈號牆、指揮官、南科、子系統、無塵室、水平衡、高壓單線圖）
  backgrounds.ts      內建底圖（程式畫的 SVG）、地圖大標題、燈號位置幾何
  HostPage.tsx        積木所在頁面的 Context（燈號統計的「這一頁」）
  lamp/ duty/ stats/ value/ gauge/ text/ frame/ link/   各積木的呈現與編輯器

state/                React Context
  FdmContext.tsx      ★ 取值時機：開頁一次、按重新整理一次、編輯時補查剛選的；下鑽讀回
  UserPagesContext.tsx ★ 頁面 CRUD、批次操作、復原／重做歷史
  FavoritesContext.tsx 側欄分類（含「★ 主管簡報」一次性加入的 seed）
  UiContext.tsx       側欄收合、全螢幕看板、新增／匯入對話框、toast
  derived.ts          useBlockEnv、useResolvePage、useDutyPages、pageMetaOf
  storage.ts          localStorage 包裝（失敗不丟錯）、重置展示資料

components/           畫面元件
  Canvas.tsx          ★ 積木畫布：一般／地圖（底圖縮放）模式、選取、多選、框選、拖曳、鍵盤
  BlockDialog.tsx     積木編輯對話框（左表單、右即時預覽）
  Sidebar.tsx Topbar.tsx Layout.tsx  外框
  NewPageDialog / CopyPageDialog / ExportPageDialog / ImportPageDialog / BackgroundPanel
  DrillParts.tsx      下鑽頁的摘要卡與 tag 表

pages/                路由頁
  PageRoute / EditRoute → UserPageView（檢視與編輯同一個元件）
  LampDrillPage       下鑽頁（/p/:slug/b/:blockId）
  ExplorePage         搜尋他人頁面（AG Grid 風格表頭篩選）
  VTagsPage           virtual tag 清單（/vtags，側欄已隱藏）
```

## 3. 網址

| 網址 | 內容 |
|---|---|
| `/` | 轉到 `/p/overview` |
| `/p/:slug` | 檢視頁面 |
| `/p/:slug/edit` | 編輯頁面 |
| `/p/:slug/b/:blockId` | 燈號下鑽（積木 id 會出現在網址，所以改 id 要小心） |
| `/explore?q=&page=&author=&system=&site=&sort=&dir=` | Explore，條件都在網址 |
| `/vtags`、`/vtags/:site/:name` | virtual tag 清單與下鑽（側欄隱藏，網址可進） |
| `/p/:slug/:site/:system`、`/systems/*`、`/scenarios/*` | 舊網址，自動轉址 |

任何網址加 `?reset=1`（單檔版為 `#/p/overview?reset=1`）會清掉瀏覽器裡的 `mimic.*` 設定。

## 4. 資料模型

```ts
UserPage {
  slug, title, blocks: PageBlock[], createdAt,
  layer?: 'duty' | 'command',        // 沒寫視為 duty
  builtin?: true,                     // 內建頁面被編輯後存下來的版面
  sizes?: 2,                          // 尺寸定義版本（舊資料讀取時換算）
  system?, phase?,                    // System／Phase（自建頁必填）
  background?: { src, width, height, name?, opacity?, v?: 2 },  // src: data URL 或 builtin:<id>
  copiedFrom?: { slug, title, at },
}
PageBlock<P> { id, type, title, size: 'S'|'M'|'L', x, y, props: P }
```

| 積木 `type` | props | 層級 | 對頁面燈號 |
|---|---|---|---|
| `lamp` 燈號 | `{ vtag?: { site, name } }`（`source` 為舊版欄位，讀取時轉換） | 值班 | 該燈 |
| `duty` 值班情境燈號 | `{ page: slug }` | 指揮官 | 該頁最差 |
| `value` 數值 | `{ mode: 'single'｜'ratio', a?: {site, tag}, b?, unit?, decimals? }` | 兩層 | 無 |
| `gauge` 量表 | `{ style: 'arc'｜'bar', tag?: {site, tag}, min?, max?, unit?, decimals? }` | 兩層 | 無 |
| `stats` 燈號統計 | `{ scope: 'self'｜'pages', pages?: slug[] }` | 兩層 | 無 |
| `frame` 區域框 | `{ w, h, tone: 'neutral'｜'blue'｜'green'｜'amber'｜'red', line: 'dashed'｜'solid' }` | 兩層 | 無 |
| `link` 連結按鈕 | `{ target: 'page'｜'url', page?: slug, url?: 'https://…' }` | 兩層 | 無 |
| `text` 文字 | `{ text }` | 兩層 | 無 |

尺寸：燈號類 `S/M/L` = 96×88 的 0.5／1／2 倍（小只有燈）；數值積木 128×40／184×72／272×112；量表 128×64／184×128／272×184；燈號統計 168×40／240×88／320×144；連結按鈕 120×36／184×48／272×64；文字依內容；區域框由 `w／h` 決定（小中大只改標籤字級）。

### localStorage

| key | 內容 |
|---|---|
| `mimic.userpages.v1` | 自建頁面＋編輯過的內建頁面 |
| `mimic.favorites.v1` | 側欄分類 |
| `mimic.favorites.seeded` | 已加入過的 seed（主管簡報分類），避免使用者刪掉後又加回 |
| `mimic.sidebar.collapsed` | 側欄收合 |

讀取時的轉換（舊資料相容）：`normalizeBlock`（沒有 type 的舊燈號）、`migrateSizes`（尺寸改定義）、`withMapTitle`（地圖大標題改成文字積木）、`fresh`（內建頁層級改了就丟掉舊版面）。

## 5. 取值流程（`state/FdmContext.tsx`）

1. **開頁**：收集所有頁面燈號用到的 virtual tag（去重），呼叫一次 `fetchLamps`；收集數值、量表積木用到的 InSQL tag，呼叫一次 `fetchTagValues`。結果放在 `snapshot`（`readings`、`tags`）。
2. **按重新整理**（頂欄或下鑽頁）：重做一次，下鑽暫存一併清掉。
3. **編輯時剛選的 tag**：`lookup`／`lookupTags` 只補查沒有的那幾個。
4. **下鑽**：進入下鑽頁時 `fetchVTagDetail` 一次，暫存到下次重新整理。
5. **不做定時輪詢**。

`/vtags` 頁會顯示「最近一次請求」的原因與筆數，方便確認請求次數。正式版建議只取「目前頁＋它引用的值班頁」，見 API.md。

## 6. 畫布（`components/Canvas.tsx`）

- **一般模式**：積木絕對定位，畫布大小依積木範圍。
- **地圖模式**（頁面有 `background`）：畫布大小＝底圖大小，整個內層 `transform: scale(倍率)` 縮放到可用寬度（0.3～1.6 倍）。拖曳、框選的螢幕距離要除以倍率。
- **選取**：`picked: string[]`。點選、Shift／Ctrl／⌘ 加減選、空白處框選、Ctrl／⌘+A、Esc。拖曳由 Canvas 用 window 事件統一處理；多個積木時位移量對齊格線、相對位置不變（`groupMoves`）。
- **工具列**：編輯模式畫布上方固定一列；多選時換成選取列（改尺寸、複製、刪除）。單選時積木下方有自己的工具列。
- **復原**：`UserPagesContext` 記錄版面操作前的積木（每頁 30 步，只在記憶體）；`UserPageView` 處理 Ctrl／⌘+Z。

## 7. 模擬資料（`lib/fdm.ts`、`catalog/catalog.ts`）

- **InSQL tag 主檔**：每個廠區 × 系統的 `tags`（較小的廠區少掉最後 `dropTags` 個）。量測界限在 `metrics[].defaults`，用來模擬上游的 OOC／OOS 判定；`steady: true` 的計數類 tag 不加亂數。
- **virtual tag 主檔**：每個廠區 × 系統一個整體燈號（`F18P2.UPW.LAMP`），再依 `groups`（tag 前綴）每個子系統一個（`F18P2.UPW.POL.LAMP`）。整體＝所有子系統的最差。
- **展示情境 `SCENARIOS`**：指定某些 tag 的值，讓 Demo 有紅黃灰燈。每個展示頁背後的故事寫在 `web/README.md`（例如 MAU 03 偏高 → Bay C 紅）。
- 目前規模：4 個廠區、9 個系統、529 個 InSQL tag、263 個 virtual tag、40 個內建頁面（38 值班、2 指揮官）。

## 8. 內建頁面

由 `catalog.ts` 的 `PAGES`（有 `scope` 的才是積木畫布）加上 `blocks/builtin.ts` 產生版面：

| 頁面 | 產生方式 |
|---|---|
| `overview` F18A 全廠總覽（指揮官） | `defaultCommandLayout` |
| `stsp` 南科戰情官總覽（指揮官） | `stspCommandLayout`，引用 15 個 `{廠區}-{water/power/hvac/gas/chem}` 子系統值班頁 |
| 各系統頁、Explore 頁 | `defaultWallLayout`（廠區 × 系統燈號牆） |
| 子系統值班頁 | `subsystemLayout`（每個子系統一顆大燈） |
| `cleanroom-hvac`、`water-balance`、`hv-supply` | 地圖／拓樸範本：`cleanroomLayout`、`waterBalanceLayout`、`powerLayout`，底圖在 `backgrounds.ts` |
