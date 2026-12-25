package com.isaac.naijaweather;
import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Build;
import android.app.PictureInPictureParams;
import android.os.Bundle;
import android.util.Rational;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.GeolocationPermissions;
public class MainActivity extends Activity {
    private WebView web;
    private String geoOrigin;
    private GeolocationPermissions.Callback geoCallback;
    public class Bridge {
        @JavascriptInterface public void setSettings(String json) {
            AlertEngine.saveSettings(MainActivity.this, json);
        }
        @JavascriptInterface public void setWidget(String json) {
            WeatherWidgetProvider.saveSummary(MainActivity.this, json);
        }
        @JavascriptInterface public void enterFloating() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 26) {
                    try {
                        enterPictureInPictureMode(new PictureInPictureParams.Builder()
                            .setAspectRatio(new Rational(3, 4)).build());
                    } catch (Exception ignored) { /* device without PiP: stays full screen */ }
                }
            });
        }
        @JavascriptInterface public void requestPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                           != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
                }
            });
        }
    }
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // offline forecast cache
        s.setAllowFileAccess(true);
        s.setGeolocationEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(
                    String origin, GeolocationPermissions.Callback callback) {
                if (Build.VERSION.SDK_INT >= 23
                        && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                           != PackageManager.PERMISSION_GRANTED
                        && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                           != PackageManager.PERMISSION_GRANTED) {
                    geoOrigin = origin; geoCallback = callback;
                    requestPermissions(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION}, 11);
                } else {
                    callback.invoke(origin, true, true);
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "OchagwuNative");
        web.addJavascriptInterface(new Bridge(), "NaijaNative");
        web.setWebViewClient(new WebViewClient());
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        AlertEngine.scheduleAll(this);
    }
    @Override public void onRequestPermissionsResult(int requestCode,
            String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 11 && geoCallback != null) {
            boolean granted = false;
            for (int r : grantResults) if (r == PackageManager.PERMISSION_GRANTED) granted = true;
            geoCallback.invoke(geoOrigin, granted, true);
            geoCallback = null; geoOrigin = null;
        }
    }
    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
