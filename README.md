# 每日法文小課 / Petit Français

給初學者的 30 天法文微課程。每天 2–3 分鐘，用繁體中文慢慢從 A0 走到 A1。

線上版本（GitHub Pages）：[https://chpaul910-cmd.github.io/petit-francais/](https://chpaul910-cmd.github.io/petit-francais/)

## 功能

- 30 堂日常／旅行主題課程，每堂 3–4 句實用短語
- 每句包含法文、繁中意思、IPA、慢讀提示與發音小提醒
- 預先產生的法文 MP3（正常速度與 0.7x 慢速），並以 Web Speech API 作為備援
- 課程結束有 3 題小測驗
- 以 localStorage 記錄完成次數、完成課數、連續打卡與各課狀態
- 複習中心：單字卡、聽力小測、已學詞彙
- JSON 匯出／匯入，方便在手機與電腦之間轉移進度

## 本機開發

```bash
npm ci
npm run dev
```

建置與預覽：

```bash
npm run build
npm run preview
```

預覽網址會在 `/petit-francais/` 路徑下，與 GitHub Pages 子路徑一致。

## 重新產生語音

語音檔已放在 `public/audio/`。若要重產：

```bash
pip install edge-tts
npm run generate-audio
```

## GitHub Pages

此專案使用 Vite，`base` 設為 `/petit-francais/`。推送到 `main` 後，GitHub Actions 會建置並部署。

若尚未啟用 Pages：到 repository **Settings → Pages**，將 **Source** 設為 **GitHub Actions**。
