# watermark-shield 接手紀錄

## 目標與使用情境
- **目標**：80/20 純淨離線證件照／護照／合約防盜浮水印神器（`v001 · Beta` 試作首發）。
- **主要裝置**：全裝置（行動裝置優先拍照匯入與單手調參數，桌面支援拖曳、貼上截圖 `Ctrl+V / ⌘V` 與批次處理）。
- **核心流程**：開箱即顯示合成範例證件卡可即時調整範本／文字／字級／密度／角度／透明度／顏色 → 匯入單張或多張照片（自動替換範例卡）→ 一鍵下載高清 PNG／JPG（多張自動打包 ZIP32 STORE，免遭手機瀏覽器擋多檔下載）。

## 使用者已確認的偏好、專案例外及原因
- **當次全權授權（2026-12-25）**：使用者明確授權本對話一條龍完成實作、自動化測試驗收、本機 Git 提交、建立與推送公開儲存庫 `peterkuo/watermark-shield`、啟用 GitHub Pages（`main` 根目錄）、同步 Local 清單與公開清單 `webApps`，並以 `v001 · Beta` 標記試作首發，待上線後親自試玩微調。
- **Beta 標記**：`version.js` 維持 `const RELEASE = 'v001';`，頁首顯示低調的 `v001 · Beta by TaiOne`（不可點擊純文字）。
- **R053 分享歸類**：純個人即時工具（敏感證件場景），分享按鈕置於「？」說明頁頂端顯眼處，僅分享正式網址，絕不包含照片或浮水印文字。
- **隱私加強**：不把自訂浮水印文字與照片寫入 `localStorage`，僅保存樣式與格式設定（`watermark-shield.settings`，含 `schemaVersion: 1`）與語言偏好（`watermark-shield.language`）。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：主版面、語意標記、Open Graph 與 canonical（`https://peterkuo.github.io/watermark-shield/`）、`<!-- web:head -->`／`<!-- web:install -->` 打包區。
- `style.css`：無印低彩度設計 Token（`--bg`/`--surface`/`--accent`）、安全區 `--top-gap`、RWD 桌機雙欄／手機單欄、`prefers-reduced-motion`。
- `app.js`：Canvas 滿版斜紋浮水印引擎（相對對角線比例縮放，確保預覽與原尺寸匯出完全一致）、合成範例證件卡產生器、拖曳／選檔／拍照／貼上匯入、批次佇列、清除＋Undo、EXIF 自動剝除匯出、`localStorage` 安全包裝、全域錯誤逃生橫幅。
- `zip.js`：零依賴純 JS ZIP32 STORE（含 CRC32、UTF-8 檔名旗標）打包工具。
- `locales.js`：完整 18 語系（含 `zh-TW`、`en` 與阿拉伯文 RTL）。
- `site.js`：Service Worker 更新保護（`hasActiveUserWork()` 防止使用者照片載入途中強制重載）、R037 `from=webApps` 清單來源辨識、限定正式站 `/watermark-shield/` 的 GoatCounter 計數。
- `sw.js`、`download.js`、`versions.js`、`history/index.json`：快取隔離（`browser` / `manual`）、`Ctrl+S`/`⌘S` 離線單檔快照、按需歷史版本。
- `icons/app-180.png`、`app-192.png`、`app-512.png`：由 `tools/icons.mjs` 以 2×2 超採樣自製的護盾斜紋圖示。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/prepare-preview.mjs` 準備版號並建置 `offline.html`（內嵌 `style.css`、`version.js`、`locales.js`、`zip.js`、`app.js` 與 MIT 全文，零外部連結與零統計）。
- 授權與素材詳見 [RIGHTS.md](RIGHTS.md) 與根目錄 `LICENSE`（MIT © 2026 TaiOne）。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25：自 `webapp-kit` 最新範本建立（`new.mjs`），18 語系、`tools/directory-names.json`、R042 署名與說明頁底部公開清單連結、R053 分享鍵、GoatCounter、R037 `from=webApps` 皆已於 `v001` 首版到位。

## 預覽編號與 GitHub／Pages／清單狀態
- **版本號**：`v001`（畫面顯示 `v001 · Beta`）
- **GitHub 儲存庫**：`https://github.com/peterkuo/watermark-shield`（公開，`main`，首版程式提交 `2e45044`）
- **GitHub Pages**：`https://peterkuo.github.io/watermark-shield/`（`main` 根目錄；部署 ID `8835706983`，`state: success`，直接對 GitHub Pages IP `185.199.108.153` 查核首頁／`version.js`／`offline.html`／`history/index.json` 皆 HTTP 200；本機 DNS 解析回 `202.39.62.156` 逾時屬環境網路路由現象，建議以手機或一般瀏覽器另行核對）
- **CI Workflow 備註**：目前本機 `gh` token 權限為 `gist, read:org, repo`（不含 `workflow`），因此首次推送時未納入範本 `.github/workflows/verify.yml`；靜態與無頭 Chrome CDP 驗證已於本機全數通過，日後若欲啟用 Actions 可執行 `gh auth refresh -s workflow` 後補回。
- **Local 清單（`webApps.html`）**：`@catalog` 鎖（ID `930`）於本次執行期間長期被其他既有程序（`node 40676`）持有，依規定未強行刪鎖或覆寫；待該鎖釋放後執行 `node tools/catalog.mjs --add watermark-shield 證件浮水印` 與 `--refresh`。
- **GitHub 公開清單（`webApps`）**：已同步登記為第 68 款工具（`app67` / `summary67`，標記 `data-beta`、`writingTools` 分類，並建立中英介紹頁與卡片），提交 `8a3c215`、發布 `v129`（`12fcfa1`），`webApps` 36/36 測試全過（R044 Sitemap 核對視 `github.io` 連線環境狀態另行確認）。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## 已測項目與結果、實機待測項目
- **靜態與離線驗證**：`node --test tools/verify.mjs` **18/18 PASS**（含 18 語系、`directory-names.json`、離線單檔、歷史隔離、`sw.js` 快取隔離、GoatCounter 隱私隔離、安全區間距、`preview.mjs` 白名單）。
- **語法與靜態快篩**：全部 `.js` 通過 `node --check`；無重複 `id`；無寫死根路徑；`ZipStore` ZIP32 binary 結構驗證通過（2 檔含中文檔名）。
- **無頭 Chrome CDP 煙霧測試**：
  - 桌面 `1280×800`：0 `console.error` / `pageerror` / HTTP≥400，0 水平溢位，範例卡非空白，範本／日期／滑桿／顏色／格式／批次上傳（2 張→ZIP）／全部清除＋復原／`localStorage` 不存自訂文字／阿拉伯文 RTL／`?` 說明頁分享按鈕全部通過。
  - 手機 `390×844`：0 錯誤、0 水平溢位、主要按鍵 ≥44px、語言選單寬度 159px、無標籤遮擋證件角落。
  - 離線單檔 `file://.../offline.html`：0 錯誤，正常渲染 `v001` 範例卡。
- **視覺截圖覆核**：已檢視桌面與手機截圖，修正初版 `Betaby` 缺空格、浮動標籤遮擋證件角與 `#customColor` 外觀。
- **實機待測項目**：iPhone Safari 拍照匯入（含 HEIC 與 EXIF 旋轉）、主畫面獨立安裝與頂部安全區模糊檢查、Android Chrome 下載 ZIP 與開啟、實體軟鍵盤編輯浮水印文字時的捲動與遮擋。

## 已知限制與下一步
- **已知限制**：匯出最長邊上限 `4096px` 保護手機 Canvas 記憶體；HEIC 依各瀏覽器解碼能力而定；尚未提供拖曳調整浮水印單一區塊／手動遮蔽敏感欄位功能（依 80/20 刻意省略）。
- **下一步**：使用者試玩線上 `v001 · Beta` 後，依實際回饋決定是否微調預設透明度／字距／常用範本、補強手機實機測試、增加「輸出解析度品質」或轉正移除 `Beta` 標記。
