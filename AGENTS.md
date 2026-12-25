# watermark-shield 專案規則

此為獨立的 GitHub Pages Web App（`https://peterkuo.github.io/watermark-shield/`）。開工先核對相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文（台灣）溝通。

- 每次施工前依共用流程檢查規範更新，並依序查閱本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（先讀第一、二層，不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 狀態；預設隔離不讀其他專案。
- 編輯交付內容後先執行 `node tools/prepare-preview.mjs` 準備版號並重建 `offline.html`，再跑 `node --test tools/verify.mjs` 與無頭瀏覽器煙霧測試；預覽用 `node tools/preview.mjs`。
- 公開工具發布前核對 `tools/directory-names.json` 18 語系當地名稱、MIT 授權與 `by TaiOne` 署名；首次公開發布完成後同步 Local 清單（`catalog.mjs`）與 GitHub 公開清單 `webApps`。後續純版號更新依 R023 透過 `../webapp-kit/tools/publish-app.mjs watermark-shield --publish`。
- 本機修改、提交、推送與發布仍須遵守使用者當次明確授權（不得沿用跨次授權）。

## 本專案特有需求與定位

- **核心定位**：80/20 純淨離線證件照／護照／合約防盜浮水印工具（`v001 · Beta`）。所有影像處理 100% 在瀏覽器本機 Canvas 完成，零上傳、自動清除原始 EXIF／GPS 資訊。
- **隱私底線**：不得將使用者上傳的圖片或自訂浮水印文字寫入 `localStorage`、統計、網址參數或任何外部請求；僅保存非敏感樣式偏好（`watermark-shield.settings`，含 `schemaVersion: 1`）與語言選擇（`watermark-shield.language`）。
- **R053 分享歸類**：純個人即時工具，分享按鈕置於「？」說明頁頂端顯眼處，僅分享工具正式連結，絕不包含照片或浮水印文字。
- **多張批次下載**：`zip.js` 採零依賴純 JS ZIP32 STORE 格式將多張輸出打包為單一 `watermark-shield-batch.zip`，避免手機瀏覽器攔截連續多檔下載。
- **離線單檔相容**：`app.js` 須避免直接寫出 `.src =`、`.href =`、`location.reload` 或註解內裸寫 `localStorage`，以通過 `tools/history.mjs` 與 `tools/verify.mjs` 的靜態隔離檢查（改用 `setAttribute` 與 `window.location.replace`）。
