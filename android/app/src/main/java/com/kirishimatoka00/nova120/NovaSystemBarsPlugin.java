package com.kirishimatoka00.nova120;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;

import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * v2.6.67：系統導覽列（畫面最下方的返回／首頁／最近工作列）顏色跟著 App 主題。
 * v2.6.200（分支 feat/theme-light2）：Android 15/16（targetSdk 36）強制邊到邊（Edge-to-Edge）時，
 *   系統會忽略 setStatusBarColor／setNavigationBarColor，上下安全區會直接露出底層 Window／DecorView／
 *   CoordinatorLayout 的啟動深色底（#131a24），或被系統自動加上半透明灰遮罩（ContrastEnforced）。
 *   此處一併同步 Window 背景、DecorView、android.R.id.content 與根容器底色、關閉系統對比遮罩，並同步狀態列與導覽列圖示明暗，
 *   讓手機上下方與 App 畫布（黑夜 #131a24／白晝 #fafbfd／白晝2 #fdfdfe）完全無縫融合。
 */
@CapacitorPlugin(name = "NovaSystemBars")
public class NovaSystemBarsPlugin extends Plugin {
    @SuppressWarnings("deprecation")
    @PluginMethod
    public void setNavBar(final PluginCall call) {
        final String color = call.getString("color", "#131a24");
        final boolean light = Boolean.TRUE.equals(call.getBoolean("light", false));
        getActivity().runOnUiThread(() -> {
            try {
                int parsed = Color.parseColor(color);
                Window w = getActivity().getWindow();
                w.setStatusBarColor(parsed);
                w.setNavigationBarColor(parsed);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    w.setNavigationBarDividerColor(parsed);
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    w.setNavigationBarContrastEnforced(false);
                    w.setStatusBarContrastEnforced(false);
                }
                w.setBackgroundDrawable(new ColorDrawable(parsed));
                View decor = w.getDecorView();
                if (decor != null) {
                    decor.setBackgroundColor(parsed);
                    WindowInsetsControllerCompat ctrl = new WindowInsetsControllerCompat(w, decor);
                    ctrl.setAppearanceLightStatusBars(light);
                    ctrl.setAppearanceLightNavigationBars(light);
                }
                View content = w.findViewById(android.R.id.content);
                if (content != null) {
                    content.setBackgroundColor(parsed);
                    if (content instanceof ViewGroup && ((ViewGroup) content).getChildCount() > 0) {
                        View root = ((ViewGroup) content).getChildAt(0);
                        if (root != null) root.setBackgroundColor(parsed);
                    }
                }
                try {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().setBackgroundColor(parsed);
                    }
                } catch (Exception ignore) { /* ignore */ }
                call.resolve(new JSObject().put("ok", true));
            } catch (Exception e) {
                call.reject("setNavBar 失敗：" + e.getMessage());
            }
        });
    }
}
