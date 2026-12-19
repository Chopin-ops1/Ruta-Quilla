package me.rutaquilla.app.ui;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeSystemBars")
public class NativeSystemBarsPlugin extends Plugin {
    private static final int DARK_BG = Color.parseColor("#0D1014");
    private static final int LIGHT_BG = Color.parseColor("#F4F1EA");

    @PluginMethod
    public void setTheme(PluginCall call) {
        boolean dark = call.getBoolean("dark", true);
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                Window window = activity.getWindow();
                if (window == null) {
                    call.resolve();
                    return;
                }

                int bgColor = dark ? DARK_BG : LIGHT_BG;
                View decorView = window.getDecorView();
                View rootView = activity.findViewById(android.R.id.content);

                if (decorView != null) {
                    decorView.setBackgroundColor(bgColor);
                }
                if (rootView != null) {
                    rootView.setBackgroundColor(bgColor);
                }

                if (decorView != null) {
                    WindowInsetsControllerCompat controller =
                        WindowCompat.getInsetsController(window, decorView);
                    if (controller != null) {
                        controller.setAppearanceLightStatusBars(!dark);
                        controller.setAppearanceLightNavigationBars(!dark);
                    }
                }

                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                    window.setStatusBarColor(bgColor);
                    window.setNavigationBarColor(bgColor);
                }
            } catch (Exception ignored) {
                // Keep UI resilient if window is detaching
            }
            call.resolve();
        });
    }
}
