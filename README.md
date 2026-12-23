# 每日法文小課 / Petit Français

給初學者的 42 天秋山燿平核心字課程。每天 2–3 分鐘，用繁體中文慢慢累積自己一定用得到的字，再自己組句。

線上版本（GitHub Pages）：[https://chpaul910-cmd.github.io/petit-francais/](https://chpaul910-cmd.github.io/petit-francais/)

## 功能

- 42 天課程：複習、當天新字、組句任務、打卡
- 每個新字與參考句包含法文、繁中意思、IPA、慢讀提示
- 單字表依分類列出核心字，並收錄表達法與例句
- 預先產生的法文 MP3（正常速度與 0.7x 慢速），並以 Web Speech API 作為備援
- 以 localStorage 記錄完成次數、完成天數、連續打卡與各天狀態
- 複習中心：單字卡、聽力小測、已學詞彙
- JSON 匯出／匯入。舊的 30 天情境課進度不會讓新課程當掉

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

## 重新產生課程與語音

```bash
python3 scripts/build_course.py
pip install edge-tts
npm run generate-audio
```

## GitHub Pages

此專案使用 Vite，`base` 設為 `/petit-francais/`。推送到 `main` 後，GitHub Actions 會建置並部署。

若尚未啟用 Pages：到 repository **Settings → Pages**，將 **Source** 設為 **GitHub Actions**。
