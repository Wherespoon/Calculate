# 計算器

基礎計算＋工程計算＋單位換算＋貨幣換算（臺灣銀行牌告匯率）。無廣告、無追蹤，純 HTML/CSS/JS，沒有外部套件。

- `src/`：原始碼，修改這裡；改完執行 `npm install`（第一次）和 `npm run build`
- `tools/splash.py`：產生 iPhone、iPad 的啟動圖 `docs/splash/`（改了啟動畫面才需要重跑）
- `tools/icons.py`：產生網頁與 Android 的桌面圖示
- `docs/`：網頁應用（PWA），APK 也使用同一份檔案。`index.html`（首頁）、`more.*.js`（其他頁面，首頁顯示後才載入）、`sw.js` 由建置產生，不要直接改；首頁壓縮後請維持在 14 KB 內，第一次開啟才會快
- `android/`：APK 外殼（WebView）
- 匯率：手機每天向 FinMind 開放資料 API 抓一次臺灣銀行牌告匯率，離線時沿用上次資料
- 測試：`node --test test/*.js`

Android 安裝檔：[docs/calculator.apk](docs/calculator.apk)

## 部署
Settings → Pages → Source 選 **Deploy from a branch**，資料夾選 **/docs**。之後推送就會自動更新。

## 打包 APK
需要 Android SDK 34。金鑰不放在 repo：

    cd android
    KEYSTORE=/path/calc.jks KEYSTORE_PASS=密碼 gradle assembleRelease

更新 APK 必須使用同一把金鑰，並調高 `versionCode`，手機才能直接覆蓋安裝。

匯率僅供參考，實際交易以臺灣銀行公告為準。
