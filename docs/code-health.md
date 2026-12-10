# 程式碼健康檢查（2026-09-07）

## 範圍

檢查啟動、資料驗證／匯入與保存、插件協調、遊戲事件、回應排程、語癖、動畫／更衣室、動作清單／搜尋、設定頁、載入器與建置／預覽腳本。離線測試與預覽不等同於真實遊戲及所有第三方插件組合的完整驗證。

## 2026-09-07 修正

- 抽離設定頁 CSS、搜尋載入控制器；事件綁定按功能拆分。加入 Prettier 與格式檢查，保留可讀原始碼。
- 搜尋卡片使用 `hidden` 與專屬 CSS，移除 inline `!important` 覆蓋。選定部位才讀翻譯，同次面板載入沿用已完成索引。
- 非同步載入採用請求序號，取消關閉面板、語系變更及快速 A→B→A 切換的過期結果。
- 移除未使用的舊 Canvas 設定頁、無作用的訪客離開攔截，以及為無 DOM 測試環境存在的替代頁面。測試改用 DOM stub 驗證實際設定頁註冊，互動另外在瀏覽器驗證。
- 移除改寫外部 LCE 原始碼的連接腳本。保留 ModSDK 正式 hooks 與公開接管 API，未改寫使用者的 LCE 倉庫。
- 停止模組時清除初始化與監控計時器、取消資料訂閱；通知計時器隨面板卸載清理。共享 I18N 服務仍供其他插件使用。
- 初始化時記錄當前畫面，避免第一次監控誤取消剛啟動的回應。房間同步失敗不再送出進房事件。
- 舊 consumer 的取消訂閱不再移除同名的新註冊。
- 新舊動畫輸入共用同一執行流程；每幀只重建人物一次，取消後晚到的回呼不再改動裝備。單一還原失敗不阻止其他動畫清理。
- 驗證設定不再為取得欄位名稱生成整套預設人格與隨機 ID。版本號以 package.json 為單一來源。

## 呼叫流程

遊戲事件 → 建立事件資料 → 有效性與規則篩選 → 回應抽選 → 延遲／主回應排程 → 執行前再次檢查 → BCX 檢查 → 遊戲原生發言、動作或外觀 API。

部位選取 → 載入控制器／快取 → 分批讀取遊戲翻譯 → 建立繁簡搜尋索引 → 建立卡片一次 → 輸入時比對並切換可見性。

## 驗證與維護

`npm run build`、`npm test`、`npm run format:check`。測試涵蓋載入／取消競態、房間同步失敗、訂閱替換、停止監控、動畫共用畫格／取消、搜尋與既有規則功能。瀏覽器預覽確認繁簡混合、英文、篩選後全選及特殊動作面板。

設定頁的 HTML 模板仍集中於 dom-settings.js，檔案偏大；目前按函式分責，後續新增大型頁面宜再獨立模組。CSS 的既有元件優先級仍有 `!important`，本次移除的是搜尋顯示補救，不宣稱全站樣式已完全重寫。遊戲權限、第三方 hooks 與更衣室完整操作仍需遊戲內驗證。

## 表情疊層與 HSC／LCE 協調（2026-10-06）

對應 LCE 倉庫 `docs/compatibility.md` 所列、由本倉庫追蹤的 Responsive 端問題（原 `responsive-ownership-review` 文件已不在 LCE 倉庫），邏輯集中在 `src/features/expression-layers.js`。

- 每個表情效果有獨立識別碼，依實際部位（Eyes／Eyes2／其他）疊層；到期只撤銷自己。顯示最新的有效效果，全部結束才回到基底；已結束或已取消的效果不會復活，重複回呼無作用。
- 雙眼效果以單次 `Eyes` 別名寫入與還原，避免送出大小眼中間態；單眼效果（`Eyes1`／`Eyes2`）可與雙眼效果重疊。
- 結束時若該部位已被他人修改（手動、其他插件、物品被換掉、帳號切換），放棄該部位疊層且不寫回舊值。`clear()` 與停用、離房、人格更新共用同一流程。
- 讀取 `Liko.HSC.expressions.getState()`（`apiVersion: 1`）：受控部位不寫入也不排程；效果在催眠期間到期則直接遺忘，催眠結束後不補播。雙眼效果只要任一眼受控就整個略過。口型繪圖對玩家自己的 `Mouth` 讓位，其他玩家的口型不受影響。
- LCE／WCE 動畫引擎攔截 `CharacterSetFacialExpression` 時（`lceAnimationEngineEnabled`／`bceAnimationEngineEnabled`），改以 Timer 秒數送出，引擎視為限時事件並自行到期；Responsive 不再另設還原計時器，也不再寫回「永久手動覆寫」。這不改變 `registerConsumer` 的接管協議（LCE 仍收到 `expressions: false`）。

限制：引擎模式下取消（停用、離房）無法撤回已送出的限時事件，最長影響至該步驟的 `durationMs`。以上為離線測試（`tests/expression-layers.test.js`）驗證，尚待遊戲內與 HSC／LCE／WCE 同用實測。

## 2026-10-19：遊戲原碼與 LCE 對照修正

- `ChatRoomAttemptLeave`：遊戲在 `ChatRoomCanLeave()` 為 false 時直接返回，緩速離房事件現在同樣不觸發。
- `ChatRoomSync`：遊戲會丟棄格式錯誤的資料，或對無效／重複房間再度離房。現在格式錯誤的資料不重置工作，只有 `ChatRoomData` 確實成為該筆資料才算 `join`。
- 語癖：略過 MuStylePoses 的 `:` 表情語法，並不在 `SpeechGetOOCRanges` 回報的 OOC 區段插入語癖。
- 口型：繪圖 hook 先檢查是否有進行中的動畫，再讀取 LCE 設定。
- 訪客歡迎：同一個人在 15 秒內再次進房不會重複歡迎，不同人互不影響；只作用於 `visitor` 事件。
- 表情（對齊 LCE）：事件優先權與同級後來者優先沿用 LCE `pushEvent` 的規則。引擎接管期間若取消（停用、離房、人格更新），改送一個 0.25 秒、帶先前表情的限時事件取代仍在跑的效果，到期後由引擎回到自己的自動表情；不寫入永久手動覆寫，HSC 控制的部位不寫入。此行為由離線測試驗證，尚待與實際 LCE 同用實測。
- 驗證：`npm test` 90 通過、1 略過；`format:check` 通過；`dist/main.js` 已重新建置（此後 `dist/` 不再提交，見下節）。

## 2026-10-19：建置產物改由倉庫合成

- **發現的問題**：倉庫提交的 `dist/main.js` 比原始碼舊（缺少訪客 15 秒冷卻），使 `bundle.test.js` 在沒重建時失敗；本機重建後提交也容易與他人／CI 的版本衝突。
- **改法（對照 LCE）**：`dist/` 加入 `.gitignore`，由 GitHub Actions 建置並部署到 Pages；建置輸出改為 `main.js`（約 0.6 KB，同步佔住命名空間作重複載入防護，沒有靜態 import/export，舊 loader 的一般 `<script>` 仍可載入）加 `app-<hash>.js`。loader 加時間戳並改為只讀 Pages（沒有已提交的 `dist/`，jsDelivr 後備不再可用）。
- 測試不再讀 `dist/`：`bundle.test.js` 在記憶體內以同一份原始碼打單檔 IIFE；新增 `build.test.js`（輸出形態、舊檔清除）、`repo.test.js`（`dist/` 不得提交、發佈路徑與 loader 一致、README 版本）。
- 補上 README 已提到但不存在的 `licenses/`（ModSDK、LZString），並在產物開頭加授權指引。
- `integrations/lce-responsive-compat.js` 同步為 LCE 實際使用的版本（世代計數、監聽器錯誤隔離），新增對應測試。（2026-12-10 已移除：LCE 自行出貨相同程式，兩份沒有同步機制，見文末。）
- 新增 PR 檢查（含 bundle 大小留言）、Dependabot、`npm run dev` 監看建置、`npm run check`。
- 驗證：`npm test` 102 項中 101 通過、1 略過（缺本機 PTT 參考檔）；`format:check` 通過。未在真實 BC 頁面驗證跨網域動態 import；Pages 部署需在 GitHub 上實際跑一次確認。

## 2026-12-10：架構整理

- **移除 `integrations/lce-responsive-compat.js` 與其測試**：BC-LCE 在 `src/core/responsive-compat.js` 出貨完全相同的接收端（兩份去除註解與格式後逐字相同），本倉庫不載入、不打包、不發佈這份檔案。兩邊沒有同步腳本也沒有一致性檢查，且雙方文件對誰是來源說法相反，因此改以 LCE 的版本為準；協定本身仍由 README 的「公開 API 與 LCE」說明，`registerConsumer` 行為由 `tests/runtime.test.js`、`tests/compat.test.js` 覆蓋。
- `package.json` 的 `engines.node` 由 `>=20` 改為 `>=22`（Node 20 已結束維護；CI 使用 24，本機以 22.x 驗證測試通過），並移除已不存在的 `integrations` 格式化路徑。
- `dev/preview.js` 移除舊 Canvas 設定頁遺留的滑鼠與按鈕模擬（`src/` 已不使用），語言下拉補齊 DE／FR／RU／UA。
- 架構頁的資料夾樹改由 `npm run docs:map` 依實際檔案產生；`npm run docs:check` 只輸出警告，不阻擋合併。
