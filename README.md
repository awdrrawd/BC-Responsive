# Responsive_Liko

**中文** | [English](README.en.md)

獨立的 BC 插件。設定頁是疊在遊戲 2000×1000 Canvas 上的 DOM 介面（依 Canvas 實際尺寸縮放），離開按鈕固定在 `(1815,75,90,90)`。

倉庫：<https://github.com/awdrrawd/BC-Responsive>。程式、建置指令與 loader 都位於倉庫根目錄；`TEMP/` 是本機參考資料，不參與建置或 Git 追蹤。

`dist/` 是建置產物，**不提交進倉庫**：`main.js`（極小入口，負責防重複載入）與 `app-<hash>.js`（實際程式）由 GitHub Actions 在 `main` 更新時建置並部署到 Pages。本機可隨時 `npm run build`，但產物被 `.gitignore` 排除，不會造成提交差異。

## 安裝

- **正式版**：安裝根目錄的 `loader.user.js`（或 <https://awdrrawd.github.io/BC-Responsive/loader.user.js>，已設定 `@updateURL`）。它從 GitHub Pages 的 `https://awdrrawd.github.io/BC-Responsive/dist/main.js` 載入（加時間戳避免舊快取，失敗會再試一次）。
- **其他插件管理器**：直接載入上述 `main.js`（一般 `<script>` 即可，它會以相對路徑載入同目錄的 `app-<hash>.js`）。`dist/` 不提交進倉庫，所以沒有 jsDelivr 的 `gh/...@main/dist` 可用。
- **本機測試版**：見下方[本地測試](#本地測試)。請勿和正式版同時開啟。

### 書籤安裝

新增一個書籤，把下面整行貼到「網址」欄位；進入 BC 後點一下該書籤即可載入（重新整理後需再點一次）。

```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://awdrrawd.github.io/BC-Responsive/dist/main.js?v='+Date.now();document.head.appendChild(s);})();
```

### 瀏覽器控制台

進入 BC 後按 F12 → Console，貼上下方程式碼。

```javascript
(function () {
  const s = document.createElement('script');
  s.src = 'https://awdrrawd.github.io/BC-Responsive/dist/main.js?v=' + Date.now();
  document.head.appendChild(s);
})();
```

載入後在偏好設定內開啟 **Responsive_Liko**。新安裝預設停用，先匯入／建立人格，再啟用。舊版 Responsive 請先停用，避免兩份回覆引擎重複發送。

ModSDK 不打包在插件內，使用 BC 本身載入的 `Scripts/lib/bcmodsdk.min.js`（`window.bcModSdk`，1.2.0）。插件若比它早執行，會先等待 SDK 出現再啟動。

用 `window.Liko?.Responsive_Liko?.getState()` 可確認初始化。`window.Liko.Responsive_LikoLoader` 提供下載狀態；重複載入會被阻止，載入失敗時在 console 記錄原因。

## 自動化

- **Pages 部署**（`.github/workflows/static.yml`）：推送到 `main` 時執行共用 i18n 副本檢查、格式檢查、測試、建置，並把 `dist/` 放到站台的 `dist/` 路徑（舊版已安裝的 loader 也讀這個路徑）、`loader.user.js`、`licenses/` 與 `assets/` 一併發佈。
- **PR 檢查**（`.github/workflows/checks.yml`）：拒絕提交 `dist/`、共用 i18n 副本檢查、格式檢查、測試、建置，並在 PR 留言比較 bundle 大小（`scripts/bundle-size.mjs`，每次推送更新同一則）。
- **共用 i18n 同步**（`.github/workflows/sync-i18n.yml`、`scripts/sync-i18n.mjs`）：`src/core/i18n-engine.js` 是 liko-Plugin-Repository 共用引擎的副本，來源與 SHA-256 記錄在 `scripts/i18n-source.json`，不可手動修改。只在手動執行（`workflow_dispatch` 或 `npm run sync:i18n`）時才下載；`npm run check:i18n` 驗證副本與記錄一致。手動觸發 workflow 時會比對上游與目前副本：相同就不做任何事，不同才跑完整檢查並開 PR（分支 `sync-i18n/<版本>-<sha>`），由維護者手動審查合併。
- **Dependabot**（`.github/dependabot.yml`）：每週六上午（台北時間）檢查 npm 與 GitHub Actions，小版本與修補版合併成一個 PR；新版本發布滿 7 天才提出（安全性更新不受影響）。
- **BC 函式掛鉤檢查**（`.github/workflows/bc-compat.yml`，步驟在 Bondage-College-Mirror 的共用 workflow；`scripts/check-bc-compat.mjs`，移植自 AEE）：每週一抓 Bondage Club 程式碼鏡像，比對 Responsive 透過 ModSDK 掛鉤的函式（`ServerSend`、`ChatRoomSync`、`CommonDrawAppearanceBuild` 等）：函式是否還存在、內容雜湊是否與 `scripts/bc-compat-baseline.json` 相同。有差異時開一則 `bc-compat` 議題，差異內容改變時更新內文並留言，差異消失後自動關閉（由 `scripts/bc-compat-issue.mjs` 處理），不會擋 PR 或部署。本機執行 `npm run check:bc -- --bc-dir <BC 原始碼>`；確認掛鉤仍正確後，加上 `--update` 重寫基準。檢查器本身由 `tests/bc-compat-check.test.js`、議題維護邏輯由 `tests/bc-compat-issue.test.js` 測試，該測試也確認掛鉤名稱都是字串常值（基準是否過期由每週檢查回報，不擋 PR）。
- **倉庫規則測試**（`tests/repo.test.js`）：workflow 發佈路徑必須與 loader 請求路徑一致、依賴授權全文必須隨站台發佈。

首次改成不提交 `dist/` 時，需要把已追蹤的產物從索引移除（檔案仍留在本機）：`git rm -r --cached dist`，再提交。同時到 GitHub 倉庫 Settings → Pages，把 Source 設為 **GitHub Actions**。

## 功能

- 總開關、反應、口型、中斷、BCX 預先檢查；停用取消排程與暫存動畫。
- 多人格、新增、切換、改名、Base64 匯入／匯出，獨立 `ExtensionSettings.Responsive_Liko` 儲存。
- 互動／高潮／趣味／事件／語癖五類。高潮結果使用「所有結果／高潮／拒絕／忍耐」。
- 動作目錄依遊戲已註冊動作建立，名稱走 BC 字典與原始 ID 回退；設定目錄與執行可用性分開。
- 回應工具列主回應排第一，留間隔後排列文字、動作、特殊動作，刪除靠右；語癖列表的刪除同樣靠右。特殊動畫可同時選耳朵（HairAccessory2）、尾巴（TailStraps）、翅膀（Wings），名稱優先讀取遊戲翻譯，共用次數與 A／B 切換間隔。設定視窗寬 1800，部位卡片一個時置中、兩個時左右排列、三個時並排，並支援拖動捲動；狀態 B 可選「同服裝」，沿用 A 的物件，顏色與屬性仍獨立設定。
- 各部位 A／B 可選物件，或按「更衣室設定」使用角色副本調整顏色與物件支援的座標、屬性；在更衣室確認後返回原設定視窗，取消則不保存。動畫結束停在 A，取消執行則恢復原先外觀。
- 動作名稱參考 QuickInteraction，直接讀取遊戲 `ActivityDictionaryText` 與模組註冊的遊戲字典；英文原文讀取遊戲 CSV 快取。PTT 動作列表只作為搜尋字形對照的參考，不提供翻譯、別名或分類搜尋。
- 動作搜尋參考 AEE 的 `searchText.ts`：NFKC、大小寫與繁簡正規化，忽略空白及分隔符號，先檢查完整包含，再按字元順序做模糊比對；保留原目錄順序。依 PTT 原檔整理的 74 筆繁體 → 簡體對照（`src/integrations/action-variants.json`，由 `scripts/build-action-variants.ps1` 以本機 `TEMP/` 參考檔產生）（例如撥 → 拨；繁簡相同的字直接原樣比對，不列入表內）讓「拨动铃铛」「撥動鈴鐺」「拨動铃铛」皆可匹配遊戲的同一名稱，也可用遊戲英文原文或動作 ID 搜尋。執行時不需 PTT 檔案。
- 匯入的 JSON 可帶限時 expression 與同組多步驟；設定頁編輯多步驟回應時只改第一步，其餘保留。
- 符合條件的一般回應合併後等機率選一組。按工具列「主回應」後點選回應列，每條規則限一個；選中者置頂、加上邊框及左上角向左旋轉 45 度的皇冠，再選同一條可取消。先執行主回應，50 ms 後再執行同規則選中的另一個回應；僅有主回應時只執行一次。延遲中的第二條也會在停用或離房時取消。
- 語癖以按鈕依序選擇全部、僅聊天、僅悄悄話，以及弱、中、強、中毒四級嚴重度；觸發機率使用 0～100% 滑桿，不使用規則白名單。弱僅句尾；中固定句尾並隨機插入句中；強最多三次插入；中毒再替換 1～2 個字。依句長縮減，單字「好」中毒時可變成「喵」。多條適用語癖規則只抽一條，避免反覆堆疊；被遊戲阻擋送出時恢復原草稿。
- 人體互動設定面板依部位列出已註冊動作，全部部位列出完整目錄，文字搜尋即時篩選；每次開啟面板建立一次已正規化的搜尋索引，輸入只更新結果區，不重建整個設定畫面；設定清單不受玩家此刻能否對自己執行動作影響，實際執行時才檢查權限與前置條件。
- 「動作與事件回應」與「回應表情」是兩個獨立開關：前者控制文字、動作與特殊動作，後者只控制 `expression` 步驟。舊設定沒有「回應表情」時，沿用原開關的值，並開啟回應。
- BC 的「显示交互动作&高潮」（`ChatSettings.ShowActivities`）關閉時，遊戲會在插件之前丟掉 Activity 訊息；開啟偏好設定頁時會詢問是否啟用。
- 動作面板會帶入規則既有的勾選，可用「只看已勾選」移除。勾選結果存於 `trigger.pairs`（部位＋動作的精確組合）；舊版插件只讀 `activities`／`groups`，比對範圍會較寬。
- 同一人的互動回應共用 300ms 冷卻（觸發及實際回應時更新），不同人互不阻擋；不再疊加規則去重或五秒動作限制。他人進房的歡迎（`visitor`）另有每人 15 秒冷卻，避免反覆進出被連續歡迎。自動互動附帶標記，支援此標記的新版插件不會再對它自動回應。第三方或舊版插件未必支援；300ms 冷卻本身不保證阻斷慢速迴圈。
- 口型只影響本地繪製，不同步外觀。表情步驟會同步並在期限後有條件復原；重疊效果依疊層管理，各自到期不互相撤銷，HSC 控制期間讓位，LCE／WCE 引擎啟用時改為限時事件交由引擎到期。
- 內建 EN、TW、CN、DE、FR、RU、UA 七種字表（`Translation/`），翻譯測試檢查鍵與插值參數一致。優先註冊到共用 i18n 引擎；引擎不存在時退回相容 Liko I18N v1 的簡易實作。

## 舊人格匯入

主設定 → 匯入 → 貼上 → 儲存，即新增匯入的人格。匯入不會自動切換，也不覆蓋同名人格；同名自動加尾碼。

- 支援 `BCResponsive-master` 的 LZString/Base64 人格（name/responses）及 V2 personalities 容器。
- 支援本版 Base64 匯出包；為了除錯也保留匯入本版原始 JSON 的能力。
- 支援 `Responsive-main` 的 `ResponsesModule`、`{name,data:{ResponsesModule}}` 和 mainResponses JSON。其人格頁只有本地存取，沒有同格式的人格分享碼。
- 保留原始文字及動作 ID；未知動作仍保留，待相應模組載入便可匹配。
- 舊版 action 保留為 Action；`Responsive-main` 的 @/@@ 轉為 Action，* 轉 Emote。
- BCResponsive 的趣味條件保留「讀取發起者狀態」語意；原版未生效的 apply_favorite 留在 legacy metadata。
- 原版沒有匯出的黑名單無法復原；無法識別或損壞的資料會拒絕匯入，不改寫設定。
- 不匯入全域啟用狀態；Responsive-main 原本未使用的 extraResponses 句庫保留但停用。
- 更早 V1 整體設定不在這版匯入範圍。

## 組合回應

一般編輯器每筆回應只有一個步驟。多步驟、限時表情等組合可寫成人格 JSON，再用「匯入」加入（設定頁沒有 JSON 編輯器）。

以下人格包含一條規則：進房後問候並擁抱。`Hug` 與部位需以當前遊戲的動作目錄為準；執行前會重新檢查可用性，無法執行則跳過並記錄原因。

```json
{
  "name": "歡迎人格",
  "rules": [
    {
      "id": "welcome-friend",
      "name": "歡迎朋友",
      "enabled": true,
      "trigger": { "kind": "event", "event": "visitor" },
      "delayMs": 5000,
      "choices": [
        {
          "id": "hello-hug",
          "steps": [
            { "type": "chat", "text": "歡迎，{other}！" },
            { "type": "activity", "activity": "Hug", "group": "ItemArms" }
          ]
        }
      ]
    }
  ]
}
```

限時表情步驟：`{"type":"expression","group":"Mouth","value":"Smile","durationMs":2000}`。只接受裝備支援的表情；若結束時該物品或表情已改變，不寫回舊值。頭頂圖示可用 `Emoticon` 群組，但未提供專用圖示選單。

## 公開 API 與 LCE

`window.Liko.Responsive_Liko`：

- `getState()`：apiVersion、version、ready、enabled、activePersona、desired、capabilities、scope。
- `isActive('mouth' | 'expressions')`：是否實際接管。
- `subscribe(callback)`：立即給快照，狀態改變後通知；返回取消訂閱函式。
- `registerConsumer(name, handler)`：接管協調。handler 收到 desired，須同步停止競爭寫入，再返回 true；不可在 handler 內呼叫 refresh。
- `refresh()`：重新協調。
- `stop()`：本次載入停止；重新整理才能啟動。
- `lastDiagnostic`：最近跳過／錯誤原因。
- 瀏覽器事件 `Responsive_Liko:state` 用於插件晚載入發現。

BC-LCE 已內建並出貨接收端（以 `'LCE'` 名稱呼叫 `registerConsumer`，實作是 LCE 倉庫 `core/responsive-compat.js`，可當作接入範例）。對 `'LCE'` 註冊的 consumer，本插件只要求讓出口型；表情由兩邊各自管理，設定頁在雙方表情功能都開啟時提示衝突。LCE 的 `autoMouthOnTalk` 開啟時，本插件直接讓位。其他插件可用同一個 `registerConsumer` 協定接入；本專案不提供修改外部插件原始碼的補丁腳本，也不再保留接收端範例檔，避免與 LCE 實際出貨的版本分岔。新版只宣告實際具備的能力。

## 邊界與後續

特殊動畫的 A／B 狀態支援獨立 Property／顏色，透過原生更衣室編輯角色副本；播放期間停用模組會取消計時並還原原裝備。LCE 完整自動表情引擎與多步驟的視覺編排器仍是後續項目。

BCX 預先檢查是保守阻擋：發言限制／必用詞／指定聲音等規則生效時跳過 Chat；Emote 和 Action 依敘述規則檢查。它不是完整語句合法性求解器，不修改或關閉 BCX 規則。Activity 仍走遊戲可用性與正常 hooks。

目前不提供 BCX 那種僅雙方可見的定向歡迎，文字回應為房間公開訊息。完整載入房間不會把既有成員當成新訪客。

保留原人格為備份，先在合適的測試房驗證。自動化測試與預覽不等於線上 BC／所有第三方插件版本的相容性驗證。

## 文件

- [架構檢查](docs/architecture-review.md)：分層、已具備的邊界、維護風險與建議；[互動式架構分支圖](docs/responsive-architecture.html)（離線 HTML，以瀏覽器開啟）。
- [程式碼健康檢查](docs/code-health.md)：歷次修正與驗證紀錄（依日期）。
- [try / catch 檢查](docs/try-catch-audit.md)：錯誤處理審查與待辦。

文件中的版本、測試數量與日期是撰寫當時的快照；以 `package.json` 與 `npm run check` 為準。

架構圖的資料夾樹由工具產生：新增、刪除或移動檔案後執行 `npm run docs:map` 更新；`npm run docs:check` 只列出警告（死連結、過期的資料夾樹、未歸入功能分類的 `src/` 檔案、文件提到的不存在路徑），CI 以註解顯示，不會使檢查失敗。

## 授權

本專案採 MIT 授權。建置輸出包含 LZString 1.5.0（Pieroxy，MIT）；ModSDK 由 BC 提供，僅作為測試與離線預覽的開發依賴。授權全文見 `licenses/`（也隨 Pages 發佈），產物開頭另有指引註解。

## 本地測試

需要 Node.js 22 以上（CI 使用 Node 24）。所有指令都在倉庫根目錄執行。

### 1. 安裝與自動測試

```sh
npm ci --ignore-scripts                 # 依 package-lock.json 安裝
npm test                                # 全部測試
node --test tests/engine.test.js        # 只跑單一測試檔
npm run build                           # 產生 dist/（不提交）
npm run check                           # format:check + test + build，推送前跑一次
npm run format                          # 自動排版
```

### 2. 離線預覽（不需開遊戲）

```sh
npm run dev
```

開啟 <http://127.0.0.1:5175>。這是 BC API 的模擬畫面，不連線、不向遊戲發送訊息。`npm run dev` 會監看原始碼並自動重建，存檔後重新整理即可。Windows 也可直接執行 `run_dev.bat`。

同一專案重複執行會沿用既有的預覽服務；若埠被其他程式或舊版預覽占用，請先在原視窗按 Ctrl+C。

### 3. 在遊戲內測試

1. 保持 `npm run dev` 執行。
2. 停用正式版 loader，在腳本管理器安裝 `loader.local.user.js`。
3. 重新整理 BC，插件會從 `http://127.0.0.1:5175/main.js` 載入。瀏覽器若詢問本機網路權限，請允許。
4. 先在合適的測試房驗證，原人格請先匯出備份。

### 4. 其他檢查

```sh
npm run check:i18n     # 共用 i18n 引擎副本是否與記錄一致
npm run docs:check     # 文件連結與架構圖（只列警告）
npm run docs:map       # 新增、刪除或移動檔案後更新架構圖
```

比對 BC 掛鉤函式是否變動（需要 BC 原始碼）：

```sh
git clone --depth 1 --branch bondageclub https://github.com/awdrrawd/Bondage-College-Mirror.git ../bc-source
npm run check:bc -- --bc-dir ../bc-source
```
