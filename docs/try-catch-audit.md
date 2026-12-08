# try / catch 濫用檢查（2026-12-08）

## 範圍與方法

逐一檢視 `src/`、`integrations/`、`scripts/`、`loader*.js` 共 70 處 `catch` 與 2 處 Promise `.catch`，判斷：

1. 是否吞掉錯誤而不留任何線索（`catch {}`、僅回傳預設值）。
2. 是否把不同種類的錯誤包成同一個訊息（例如把所有例外都當成「輸入無效」）。
3. 是否遺失原始例外（只留 `String(error)`、沒有 stack，或沒有重新拋出）。

結論：整體不算濫用。多數屬於「對遊戲／第三方插件的防禦」或「清理後重新拋出」，意圖合理。需要處理的是少數「合理的 fail-closed，但把真正原因藏起來」的位置。

## 本次已修（低風險：只補診斷、不改行為）

| 位置 | 問題 | 處理 |
| --- | --- | --- |
| `src/core/api.js`（registerConsumer 協商） | consumer 拋錯被 `catch {}` 吞掉，只看到「沒取得所有權」 | 維持 fail-closed，補 `console.warn` 並帶 consumer 名稱與原始錯誤 |
| `src/integrations/bcx.js` | BCX 檢查任何例外都變成 `BCX preflight failed`，原因消失 | 維持封鎖行為，補 `console.warn` 原始錯誤 |
| `src/core/i18n.js` | 語言訂閱者拋錯被靜默吞掉 | 保留隔離，補 `console.warn` |
| `src/ui/dom-settings.js`（測試動畫） | 任何錯誤都顯示「動畫無效」，連程式錯誤也被偽裝成使用者輸入錯誤 | 保留友善訊息，補 `console.warn` |
| `src/ui/dom-settings.js`（更衣室、儲存對話框） | `String(error.message)` 在非 Error 例外時變成 `"undefined"`；沒有 console 紀錄 | 改為 `error?.message ?? error` 並補 `console.warn` |
| `scripts/serve.mjs` | 讀檔任何錯誤都回「請先 build」，權限／I/O 問題被誤導 | 只有 `ENOENT` 才提示 build；其他錯誤印出並回報錯誤碼 |
| `tests/error-visibility.test.js` | — | 新增：驗證 fail-closed 行為不變且原始錯誤被記錄 |

## 待辦（未動，需要判斷或影響行為）

### 優先序高

1. **`src/core/store.js:74` 索引讀取失敗後配置新 key。** 讀不出舊的人格索引時，改為從 `P0` 重新配置，可能覆寫或孤立既有的 `P*` 欄位。建議：先記錄錯誤；再決定是否拒絕保存或保留舊 key。涉及資料保存，需要設計與遷移測試。
2. **`src/core/i18n-engine.js`（`msg_localize`、`msg_send`、行 307/506/512/528 的 `catch {}`）。** 此檔為共用引擎，由 `scripts/sync-i18n.mjs` 同步並以 sha256 鎖定，不能在本倉庫直接修改。需到 `liko-Plugin-Repository` 的 `BC_i18n.js` 修正（至少 `msg_send` 與 `msg_localize` 的失敗應 `console.warn`），再同步回來。
3. **`src/app.js:67` `loadStore`。** 設定檔載入失敗後外掛維持「惰性」，只有一行 `report(\`...${error}\`)`，沒有 stack，使用者也看不到設定頁為何是預設值。建議：保留原始 `error` 物件、並在設定頁顯示「設定讀取失敗，變更將不會保存」。

### 優先序中

4. **`src/main.js`。** 初始化失敗時 `Liko.Responsive_Liko` 命名空間仍被佔住，之後重複載入會顯示 already loaded 而不再重試。建議失敗時釋放命名空間或標記為 failed。
5. **`src/app.js:155` 500ms 監控迴圈。** 持續性錯誤會每 500ms 輸出一次警告。建議加入節流（同一訊息只輸出一次或每 N 秒一次）。
6. **`src/core/engine.js:109`、`src/features/output.js`。** `report(error)` 只保存 `String(error)` 到 `lastDiagnostic`（stack 遺失；`console.warn` 仍有物件）。建議 `lastDiagnostic` 保留 `error.stack` 或結構化資料。
7. **`src/integrations/events.js:51`。** 事件處理例外只 `console.warn` 並回傳 `false`；與 `report`（寫入 `lastDiagnostic`）不一致，建議統一出口。

### 優先序低

8. **`src/integrations/catalog.js`（行 26/63/78/94/212/242）。** 針對「遊戲資源尚未就緒」的靜默 fallback，註解已說明原因；但第 242 處包住第三方 prerequisite 與 `activityLabel` 的整段流程，可能吞掉我們自己的 bug。建議縮小 try 範圍到只包 prerequisite 呼叫。
9. **`src/core/import.js:12`。** 先 `JSON.parse`、失敗後走 LZString。若兩者都失敗，只回報 `Invalid import data`，原始 JSON 錯誤遺失。可在最終錯誤帶 `cause`。
10. **`src/ui/dom-settings.js:1211` 剪貼簿。** 一律顯示 `clipboardUnavailable`，權限被拒與其他錯誤無法區分；目前可接受。
11. **`scripts/bc-compat-issue.mjs:91`。** 建立 label 失敗一律忽略（註解寫「已存在」），但驗證失敗、權限不足也會被吞。建議只忽略「already exists」，其他錯誤輸出。
12. **`scripts/check-bc-compat.mjs:110`。** 兩種 parse 都失敗時只報告 script 模式的錯誤；module 模式的錯誤遺失。

### 確認為合理，不需處理

`src/core/language.js`、`src/core/script-url.js`、`src/integrations/compat.js`、`src/ui/animation-preview.js:28`、`src/core/store.js:124/150`（還原後重新拋出）、`src/features/appearance.js:82`（還原後重新拋出）、`src/ui/activity-picker.js:40`（交給 `failed(error)`）、`scripts/serve.mjs:42/69`、`scripts/dev.mjs`、`scripts/check-bc-compat.mjs:281/290`。
