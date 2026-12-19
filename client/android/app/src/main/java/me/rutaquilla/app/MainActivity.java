package me.rutaquilla.app;

import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import me.rutaquilla.app.auth.NativeGoogleAuthPlugin;
import me.rutaquilla.app.location.NativeLocationPlugin;
import me.rutaquilla.app.ui.NativeSystemBarsPlugin;
import me.rutaquilla.app.updater.NativeUpdaterPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeLocationPlugin.class);
        registerPlugin(NativeUpdaterPlugin.class);
        registerPlugin(NativeGoogleAuthPlugin.class);
        registerPlugin(NativeSystemBarsPlugin.class);
        super.onCreate(savedInstanceState);

        int initialBg = Color.parseColor("#0D1014");
        View decorView = getWindow().getDecorView();
        View rootView = findViewById(android.R.id.content);
        if (decorView != null) {
            decorView.setBackgroundColor(initialBg);
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), decorView);
            if (controller != null) {
                controller.setAppearanceLightStatusBars(false);
                controller.setAppearanceLightNavigationBars(false);
            }
        }
        if (rootView != null) {
            rootView.setBackgroundColor(initialBg);
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (view, windowInsets) -> {
                Insets sys = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                view.setPadding(sys.left, sys.top, sys.right, Math.max(sys.bottom, ime.bottom));
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootView);
        }

        boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(isDebuggable);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(initialBg);
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setGeolocationEnabled(true);
        }
    }
}
