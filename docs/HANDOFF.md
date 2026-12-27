# watermark-shield 接手紀錄

## 目標與使用情境
- **目標**：80/20 純淨離線證件照／護照／合約防盜浮水印神器（已於 `v002` 畢業移除 Beta，現為 `v004`）。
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
- **版本號**：`v004`（`v002` 已畢業移除 Beta；`v003` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕；`v004` 補齊 R105 與手機水平溢位修正）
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
- **`v004` 修繕摘要（2026-12-27，wave3-final-2）**：
  1. **R105 防外露底線**：`style.css` 補齊全域 `[hidden] { display: none !important; }`。
  2. **手機水平溢位修正**：`style.css` 於 `@media (max-width: 860px) { .workspace { ... } }` 補上 `align-items: stretch;`，消除手機寬度溢位。
  3. **升版與封存**：`v003` → `v004`，重建 `offline.html` 並封存 `history/v003.html`（自 `a5113a9c1c5337e6267488c36b752d84e2ecddb4`）。
- **自動化測試驗證（`v004`）**：
  - `node tools/prepare-preview.mjs`：`Preview v004` 建置 `offline.html` 成功。
  - `node --test tools/verify.mjs`：**18/18 PASS**。
  - `stability-lint.mjs watermark-shield`：**0 error(s), 1 warn(s)**（既有 `header-language-select` 提醒）。
  - `stability-smoke.mjs watermark-shield`：**8/8 gates PASS**（套用 R183；2 筆 `SCROLL_UNDER_TOP_STICKY` 低風險提示）。
- **`v003` 修繕摘要（2026-12-26，依 `docs/REVIEW.md`）**：
  1. **手機所見即所得佈局**：`<= 860px` 將 `.stage-col` 改為 `display: contents` 讓 `#dropZone`（`.canvas-stage`）在整個工作區捲動期間 `position: sticky` 置頂、預覽高度壓縮至 `28svh`；`.preset-list` 改橫滑膠囊（`min-height: 44px`）；`<= 560px` `.sliders-grid` 維持 2×2 雙欄不折成 4 列，徹底消除捲動盲調。
  2. **實戰交件與防盜升級**：`DEFAULTS.format` 改為 `'jpg'`（品質 `0.90`）防手機高畫素 PNG 暴肥被表單拒收；`drawWatermarked()` 新增長文字智慧自動斷行（支援中英斷詞）與自動反差微描邊（深字配微白邊、淺字配微黑邊）；批次打包顯示 `1/N` 進度；桌機匯入 `.heic/.heif` 失敗補專屬轉檔提示（18 語系）。
  3. **減法、防誤觸與 R098/R099/R100**：移除冗餘 `#sampleBtn`、桌機隱藏無作用的 `#takePhotoBtn`；縮圖刪除鈕 `.thumb-remove` 擴增為 `44×44px` 透明點擊熱區並全線接上 5 秒 Toast Undo；`#resetStyleBtn` 移離匯出區、僅重設樣式不洗掉手寫文字且支援 5 秒 Undo；`#toast` 升級 `popover="manual"` Top Layer；收斂 `#customColor` 為低調無印樣式並加選取外框；`.drop-hint` 去工程師腔（18 語系同步）。
- **自動化測試驗證（`v003`）**：
  - `node tools/prepare-preview.mjs`：`Preview v003` 建置 `offline.html` 成功。
  - `node --test tools/verify.mjs`：**18/18 PASS**。
  - `stability-lint.mjs watermark-shield`：**0 error(s), 0 warn(s)**。
  - `stability-smoke.mjs watermark-shield`：**5/5 gates PASS**。
- **實機待測項目**：iPhone Safari 拍照匯入（含 HEIC 與 EXIF 旋轉）、主畫面獨立安裝與頂部安全區模糊檢查、Android Chrome 下載 ZIP 與開啟、實體軟鍵盤編輯浮水印文字時的捲動與遮擋。

## 已知限制與下一步
- **已知限制**：匯出最長邊上限 `4096px` 保護手機 Canvas 記憶體；HEIC 依各瀏覽器解碼能力而定；尚未提供拖曳調整浮水印單一區塊／手動遮蔽敏感欄位功能（依 80/20 刻意省略）。
- **下一步**：使用者試玩線上 `v001 · Beta` 後，依實際回饋決定是否微調預設透明度／字距／常用範本、補強手機實機測試、增加「輸出解析度品質」或轉正移除 `Beta` 標記。
