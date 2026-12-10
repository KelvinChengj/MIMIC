# 接真實資料需要的 API

試玩版的畫面與互動都是真的，但資料與存檔是假的。上線需要 **23 支 API**：上游 FDM／InSQL 6 支、MIMIC 自己的後端 17 支。路徑與欄位是**建議**，實際命名請和上游、後端團隊一起定。

| 歸屬 | 第一期 | 第二期 | 第三期 | 小計 |
|---|---|---|---|---|
| 上游 FDM／InSQL | 6 | — | — | 6 |
| MIMIC 後端 | 8 | 7 | 2 | 17 |
| **合計** | **14** | **7** | **2** | **23** |

## 前端要換掉的地方

資料存取已經集中，接 API 時主要換這幾處，畫面元件不用動：

| 現在（模擬） | 檔案 | 換成 |
|---|---|---|
| `fetchLamps(keys)` | `src/lib/fdm.ts` | U1 |
| `fetchVTagDetail(key)` | `src/lib/fdm.ts` | U2 |
| `fetchTagValues(keys)` | `src/lib/fdm.ts` | U5 |
| `VTAGS`／`VTAG_BY_KEY`（virtual tag 主檔） | `src/lib/fdm.ts` | U3（可快取） |
| `FDM_TAGS`／`FDM_TAG_BY_KEY`（InSQL tag 主檔） | `src/lib/fdm.ts` | U6（可快取） |
| `SITES`、`SYSTEMS`、`SYSTEM_OPTIONS`、`PHASE_OPTIONS` | `src/catalog/catalog.ts` | U4 |
| `mimic.userpages.v1`（`usePersistentState`） | `src/state/UserPagesContext.tsx` | M2～M6 |
| `mimic.favorites.v1` | `src/state/FavoritesContext.tsx` | M7、M8 |
| 頭像「KC」寫死 | `src/components/Topbar.tsx` | M1 |
| Explore 的作者、點擊數、收藏數、更新時間（`PAGES` 裡的示範值） | `src/catalog/catalog.ts`、`src/pages/ExplorePage.tsx` | M2、M14 |
| 內建頁面與範本（`PAGES`、`builtin.ts`、`backgrounds.ts`） | `src/catalog/`、`src/blocks/` | M15（可選） |

注意：模擬函式是同步的，真實 API 是非同步的。`FdmContext` 要改成有「載入中／失敗」狀態，失敗時燈號顯示灰並提示。

## 一、上游 FDM／InSQL（6 支，第一期）

| # | API | 用途 | 誰會呼叫 |
|---|---|---|---|
| U1 | `POST /fdm/lamps:batch` | 批次取燈號：多顆 virtual tag 的燈號代碼與資料時間 | 開頁、按重新整理、編輯時選了新的 virtual tag |
| U2 | `GET /fdm/vtags/{site}/{name}/detail` | 下鑽：這顆燈由哪些 InSQL tag 組成，各自的值、單位、OOC、OOS | 下鑽頁、Refresh Values |
| U3 | `GET /fdm/vtags?site=&q=&cursor=` | virtual tag 主檔與搜尋 | 燈號編輯器、複製換廠區、JSON 匯入檢查、/vtags |
| U4 | `GET /fdm/master` | 廠區與系統主檔 | System／Phase 選單、Explore 篩選 |
| U5 | `POST /insql/tags:values` | 批次取 InSQL tag 最新值與 OOC／OOS | 數值、量表積木（開頁、重新整理） |
| U6 | `GET /insql/tags?site=&q=&cursor=` | InSQL tag 主檔與搜尋（名稱、說明、單位、小數位、**管制與規格界限**） | 數值、量表積木編輯器、JSON 匯入檢查；量表用界限畫刻度 |

U5 可以和 U2 合併成「依 tag 名稱查最新值」，看上游方便。

```json
// U1 請求
{ "keys": [{ "site": "f18p2", "name": "F18P2.UPW.POL.LAMP" }] }
// U1 回應（沒有的 virtual tag 不回傳）
{ "updatedAt": "2026-12-10T13:50:24+08:00",
  "readings": { "f18p2|F18P2.UPW.POL.LAMP": { "value": 2, "at": "2026-12-10T13:50:10+08:00" } } }

// U2 回應
{ "at": "2026-12-10T13:50:24+08:00",
  "tags": [{ "name": "UPW-POL-02.TOC", "desc": "拋光 02 出水 TOC", "value": 3.4, "unit": "ppb",
             "decimals": 1, "isOOC": false, "isOOS": true, "at": "2026-12-10T13:50:10+08:00" }] }

// U6 回應的一筆（量表需要界限；沒有界限的 tag 給空物件）
{ "site": "f18p2", "name": "UPW-POL-02.TOC", "desc": "拋光 02 出水 TOC", "unit": "ppb", "decimals": 1,
  "limits": { "oocHigh": 1.0, "oosHigh": 3.0 } }

// U5 請求／回應
{ "keys": [{ "site": "f18p2", "tag": "HV-MTR1.KW" }] }
{ "updatedAt": "…", "tags": { "f18p2|HV-MTR1.KW": { "value": 46800, "unit": "kW", "decimals": 0, "isOOC": false, "isOOS": false, "at": "…" } } }
```

和上游要談定的規則（不是 API 本身）：燈號代碼 0／1／2 的定義與 virtual tag 命名；多久沒資料算灰燈（上游判定，或回傳時間戳讓前端判斷）；一次批次查詢的上限。

## 二、MIMIC 後端：第一期（8 支）

| # | API | 用途 | 備註 |
|---|---|---|---|
| M1 | `GET /me` | 目前使用者：工號、姓名、縮寫、部門、角色 | 登入走公司 SSO（閘道處理） |
| M2 | `GET /pages` | 頁面清單與搜尋（名稱、代號、層級、System／Phase、作者、更新時間、統計） | 支援篩選排序分頁；也要能一次取多頁完整內容（指揮官頁要算引用的值班頁最差燈號） |
| M3 | `GET /pages/{slug}` | 單一頁面完整內容 | 格式＝頁面 JSON（見 `web/README.md`） |
| M4 | `POST /pages` | 建立頁面：新增、Duplicate、JSON 匯入 | **後端用和 `lib/pageJson.ts` 相同的規則再檢查一次** |
| M5 | `PUT /pages/{slug}` | 儲存版面、名稱、System／Phase、底圖設定 | 帶版本號，兩人同時編輯時回 409；整組移動只送一次 |
| M6 | `DELETE /pages/{slug}` | 刪除自建頁面 | 內建頁不可刪；建議軟刪除 |
| M7 | `GET /me/favorites` | 自己的側欄分類 | |
| M8 | `PUT /me/favorites` | 儲存側欄分類 | 資料小，整份覆寫 |

## 三、MIMIC 後端：第二期（7 支）

| # | API | 用途 | 備註 |
|---|---|---|---|
| M9 | `POST /assets` | 上傳底圖（PNG、JPG、SVG） | 回傳圖檔編號與寬高；後端清理 SVG 內的程式碼 |
| M10 | `GET /assets/{id}` | 依權限讀取底圖 | 頁面只存圖檔編號；平面圖屬機密 |
| M11 | `GET／PUT /pages/{slug}/permissions` | 頁面擁有者、可編輯的人或群組 | 沒權限的人看不到 Edit |
| M12 | `GET /pages/{slug}/versions` | 版本歷史 | 試玩版的復原只在記憶體 |
| M13 | `POST /pages/{slug}/versions/{v}:restore` | 還原到某版本 | 還原本身記成新版本 |
| M14 | `POST /pages/{slug}/views` | 記錄點閱 | Explore 的 Clicks；收藏數由 M8 統計 |
| M15 | `GET /templates` | 範本清單：內建底圖與預設版面 | 新增範本不用改程式 |

## 四、MIMIC 後端：第三期（2 支）

| # | API | 用途 | 備註 |
|---|---|---|---|
| M16 | `POST /ai/page-draft` | 依需求文字產生頁面 JSON 草稿 | 頂欄 AI 助理按鈕（目前停用）；產出一樣走 M4 檢查 |
| M17 | `POST /notifications/subscriptions` | 訂閱某頁或某顆燈變紅時推到 Teams | 後端定時用 U1 檢查，不讓前端輪詢 |

## 設計提醒

1. **縮小取值範圍**：試玩版開頁時會取「所有頁面」用到的 virtual tag（目前約 124 個）。正式版建議只取目前頁＋它引用的值班頁。只要改 `FdmContext` 的 `collectVTagKeys` 呼叫範圍。
2. **檢查規則共用**：`lib/pageJson.ts` 的 `parsePageJson` 是純函式。後端若用 Node.js 可以直接共用。
3. **不輪詢**：通知（M17）由後端排程，不改前端的取值時機（決策 D5）。
