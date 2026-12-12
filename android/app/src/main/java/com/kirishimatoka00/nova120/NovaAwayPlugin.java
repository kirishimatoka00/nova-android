package com.kirishimatoka00.nova120;

import android.content.Context;
import android.os.PowerManager;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

/**
 * NovaAway — JS 橋接（nova-digest.js v1.1.0-android.1 使用）。
 * JS：Capacitor.Plugins.NovaAway.configure({ config })／pull()／status()／runNow()
 *
 * 版本紀錄（本檔）
 *   v2.6.186 2026-12-12  新檔。需重新打包 APK 才生效。
 */
@CapacitorPlugin(name = "NovaAway")
public class NovaAwayPlugin extends Plugin {

    /** 同步設定與狀態（App 進背景、設定改變、跑完一次時），並重新排鬧鐘。config.on=false 會清掉連線資料並取消鬧鐘。 */
    @PluginMethod
    public void configure(PluginCall call) {
        try {
            JSObject cfg = call.getObject("config");
            if (cfg == null) { call.reject("缺少 config"); return; }
            NovaAway.configure(getContext(), cfg);
            JSObject r = new JSObject();
            r.put("ok", true);
            r.put("next", NovaAway.nextWake(getContext()));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("configure 失敗：" + e.getMessage());
        }
    }

    /** 取回 App 關著時做的事（取走即清空）＋合併用的狀態＋是否從通知點開。 */
    @PluginMethod
    public void pull(PluginCall call) {
        try {
            JSONObject o = NovaAway.pull(getContext());
            JSObject r = JSObject.fromJSONObject(o);
            r.put("status", JSObject.fromJSONObject(statusObj()));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("pull 失敗：" + e.getMessage());
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        try { call.resolve(JSObject.fromJSONObject(statusObj())); }
        catch (Exception e) { call.reject("status 失敗：" + e.getMessage()); }
    }

    /** 測試用：不管時間與前景，立刻在背景執行一次（每日提醒＋需要你注意），結果在 pull() 取回。 */
    @PluginMethod
    public void runNow(final PluginCall call) {
        final Context c = getContext();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    String note = NovaAway.runDue(c, true);
                    NovaAway.schedule(c);
                    JSObject r = new JSObject(); r.put("ok", true); r.put("note", note);
                    call.resolve(r);
                } catch (Exception e) { call.reject(e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()); }
            }
        }, "nova-away-test").start();
    }

    private JSONObject statusObj() throws Exception {
        Context c = getContext();
        JSONObject r = NovaAway.status(c);
        r.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        r.put("exactAlarm", NovaProactive.canExact(c));
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        r.put("batteryUnrestricted", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        return r;
    }
}
