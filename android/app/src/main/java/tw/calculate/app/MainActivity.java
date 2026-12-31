package tw.calculate.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        // 先套用上次的主題底色，網頁載入前就不會閃白
        SharedPreferences p = getPreferences(MODE_PRIVATE);
        paint(p.getInt("bg", 0xfff9f9fb), p.getBoolean("light", true));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        // 只允許內建頁面，其他網址一律不載入
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    // 狀態列、導覽列與底色跟著主題；light 表示底色是淺色，圖示要用深色
    private void paint(int bg, boolean light) {
        Window w = getWindow();
        w.setBackgroundDrawable(new ColorDrawable(bg));
        w.setStatusBarColor(bg);
        w.setNavigationBarColor(bg);
        // 0x2000 = SYSTEM_UI_FLAG_LIGHT_STATUS_BAR，0x10 = SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        w.getDecorView().setSystemUiVisibility(light ? 0x2010 : 0);
        web.setBackgroundColor(bg);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.onBack&&onBack())", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); }
        });
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private class Bridge {
        @JavascriptInterface
        public void copy(final String t) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() { ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("result", t)); }
            });
        }

        @JavascriptInterface
        public void theme(String color, final boolean light) {
            final int bg = Color.parseColor(color);
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    getPreferences(MODE_PRIVATE).edit().putInt("bg", bg).putBoolean("light", light).apply();
                    paint(bg, light);
                }
            });
        }
    }
}
