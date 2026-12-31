# 計算器

基礎計算＋工程計算＋單位換算＋貨幣換算（臺灣銀行牌告匯率）。無廣告、無追蹤，純 HTML/CSS/JS，沒有外部套件。

- `docs/`：網頁應用（PWA），APK 也使用同一份檔案
- `android/`：APK 外殼（WebView）
- 匯率：手機每天向 FinMind 開放資料 API 抓一次臺灣銀行牌告匯率，離線時沿用上次資料
- 測試：`node --test test/*.js`

Android 安裝檔：[docs/calculator.apk](docs/calculator.apk)

## 部署
Settings → Pages → Source 選 **Deploy from a branch**，資料夾選 **/docs**。之後推送就會自動更新。

## 打包 APK
GitHub → Actions →「打包 APK」→ Run workflow，會更新 `docs/calculator.apk`。需先在 Settings → Secrets and variables → Actions 設定 `KEYSTORE_B64`（calc.jks 的 base64）和 `KEYSTORE_PASS`。

自己在電腦上打包：

需要 Android SDK 34。金鑰不放在 repo：

    cd android
    KEYSTORE=/path/calc.jks KEYSTORE_PASS=密碼 gradle assembleRelease

更新 APK 必須使用同一把金鑰，並調高 `versionCode`，手機才能直接覆蓋安裝。

匯率僅供參考，實際交易以臺灣銀行公告為準。
