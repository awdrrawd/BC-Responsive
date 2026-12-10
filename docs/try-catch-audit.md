# try / catch 濫用檢查（2026-12-08）

## 範圍與方法

逐一檢視 `src/`、`integrations/`、`scripts/`、`loader*.js`（撰寫當時統計）共 70 處 `catch` 與 2 處 Promise `.catch`，判斷：

1. 是否吞掉錯誤而不留任何線索（`catch {}`、僅回傳預設值）。
2. 是否把不同種類的錯誤包成同一個訊息（例如把所有例外都當成「輸入無效」）。
3. 是否遺失原始例外（只留 `String(error)`、沒有 stack，或沒有重新拋出）。

結論：整體不算濫用。多數屬於「對遊戲／第三方插件的防禦」或「清理後重新拋出」，意圖合理。需要處理的是少數「合理的 fail-closed，但把真正原因藏起來」的位置。

## 本次已修（低風險：只補診斷、不改行為）

| 位置                                           | 問題                                                                           | 處理                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `src/core/api.js`（registerConsumer 協商）     | consumer 拋錯被 `catch {}` 吞掉，只看到「沒取得所有權」                        | 維持 fail-closed，補 `console.warn` 並帶 consumer 名稱與原始錯誤 |
| `src/integrations/bcx.js`                      | BCX 檢查任何例外都變成 `BCX preflight failed`，原因消失                        | 維持封鎖行為，補 `console.warn` 原始錯誤                         |
| `src/core/i18n.js`                             | 語言訂閱者拋錯被靜默吞掉                                                       | 保留隔離，補 `console.warn`                                      |
| `src/ui/dom-settings.js`（測試動畫）           | 任何錯誤都顯示「動畫無效」，連程式錯誤也被偽裝成使用者輸入錯誤                 | 保留友善訊息，補 `console.warn`                                  |
| `src/ui/dom-settings.js`（更衣室、儲存對話框） | `String(error.message)` 在非 Error 例外時變成 `"undefined"`；沒有 console 紀錄 | 改為 `error?.message ?? error` 並補 `console.warn`               |
| `scripts/serve.mjs`                            | 讀檔任何錯誤都回「請先 build」，權限／I/O 問題被誤導                           | 只有 `ENOENT` 才提示 build；其他錯誤印出並回報錯誤碼             |
| `tests/error-visibility.test.js`               | —                                                                              | 新增：驗證 fail-closed 行為不變且原始錯誤被記錄                  |

## 第二批已修（縮小 catch 範圍、保留原始錯誤）

| 位置                                                  | 問題                                                                      | 處理                                                                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/store.js`（`plan`）                         | 索引讀不出時改從 `P0` 重新配置 key，可能覆寫或孤立既有人格資料            | 改為拒絕保存：記錄原始錯誤並拋出（帶 `cause`），已存資料與伺服器皆不動；與 `load` 的「不覆寫無法讀取的設定」一致                                        |
| `src/app.js`（`loadStore`）                           | 只留 `${error}`，沒有 stack                                               | 保留原始 `error` 物件交給 `report`；設定頁在未載入時本來就會顯示 `loadError`                                                                            |
| `src/app.js`（`report`）                              | `lastDiagnostic` 只存 `String(error)`，stack 遺失                         | `lastDiagnostic` 改存 `error.stack`；可帶 context；`console.warn` 仍收到原始物件                                                                        |
| `src/app.js`（500ms 監控）                            | 持續性錯誤每 500ms 輸出一次                                               | 同一訊息 30 秒內只輸出一次，之後的警告帶上重複次數                                                                                                      |
| `src/main.js`                                         | 初始化失敗後命名空間仍被佔住，重複載入只顯示 already loaded               | 模組載入失敗（尚無副作用）釋放命名空間以便重試；`start()` 中途失敗（可能已註冊 mod／hook）保留命名空間並標記 `failed`，再次載入時明確提示需重新整理頁面 |
| `src/integrations/events.js`                          | 例外只 `console.warn`，與 `report` 不一致                                 | 新增 `report` 參數（預設仍為 `console.warn`），app 傳入同一個 `report`，統一寫入 `lastDiagnostic`                                                       |
| `src/integrations/catalog.js`（`activitiesForGroup`） | try 同時包住第三方 prerequisite 與我們自己的 label 建立，可能吞掉自身 bug | try 只包第三方呼叫（`allowedActivities`）；失敗時同一群組與訊息只警告一次；label 建立錯誤會正常拋出                                                     |
| `src/core/import.js`                                  | 兩種解析都失敗時只剩 `Invalid import data`，原始錯誤遺失                  | 最終錯誤帶 `cause`（JSON 錯誤，或 JSON 與解壓後解析錯誤的 `AggregateError`）                                                                            |
| `scripts/bc-compat-issue.mjs`                         | 建立 label 失敗一律忽略                                                   | 只忽略 already exists，其他錯誤輸出警告（仍不中斷流程）                                                                                                 |
| `scripts/check-bc-compat.mjs`                         | 兩種 parse 都失敗時只報告 script 模式錯誤                                 | 同時報告 script 與 module 兩種錯誤                                                                                                                      |
| `tests/catch-scope.test.js`                           | —                                                                         | 新增：拒絕覆寫、`cause`、prerequisite 只警告一次、自身錯誤不被吞                                                                                        |

## 待辦（未動）

1. **`src/ui/dom-settings.js` 的剪貼簿按鈕處理（`data-clipboard`）。** 一律顯示 `clipboardUnavailable`，權限被拒與其他錯誤無法區分；目前可接受。

### 確認為合理，不需處理

`src/core/language.js`、`src/integrations/compat.js`、`src/ui/animation-preview.js`、`src/core/store.js`（還原後重新拋出）、`src/features/appearance.js`（還原後重新拋出）、`src/ui/activity-picker.js`（交給 `failed(error)`）、`scripts/serve.mjs`、`scripts/dev.mjs`、`scripts/check-bc-compat.mjs`。行號會隨修改位移，因此只列檔案；原列的 `script-url.js` 已於 2026-12-10 移除（見下節）。

## 2026-12-10：移除未被使用的重複信任檢查

`script-url.js`（已刪除） 只被測試引用，正式程式實際使用的是共用 i18n 引擎（`src/core/i18n-engine.js`）內建的 `isTrustedScriptUrl`，且後者更嚴格（`raw.githubusercontent.com` 限 `/awdrrawd/`、`cdn.jsdelivr.net` 限 `/gh/awdrrawd/`）。舊檔放行整個主機，測試通過卻沒有驗證實際生效的檢查。已刪除舊檔，`tests/security.test.js` 改為從引擎原始碼取出實際函式測試，並補上其他使用者路徑被拒絕的案例。
