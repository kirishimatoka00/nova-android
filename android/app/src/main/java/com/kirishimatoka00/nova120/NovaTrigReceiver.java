package com.kirishimatoka00.nova120;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * NovaTrigReceiver — 通知上的按鈕（情境觸發的「交給雲端分身／略過」、等你決定的「允許／拒絕」）。
 *
 * 版本紀錄（本檔）
 *   v2.6.204 2026-12-21  新檔（主動 NOVA 第三階段；搭配 NovaTrig.java）。需重新打包 APK 才生效。
 */
public class NovaTrigReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        final Context app = context.getApplicationContext();
        final String action = intent == null ? null : intent.getAction();
        final String id = intent == null ? null : intent.getStringExtra("id");
        final boolean ok = intent != null && intent.getBooleanExtra("ok", false);
        if (id == null) return;
        try {
            if (NovaTrig.ACT_APPR.equals(action)) NovaTrig.decide(app, id, ok);
            else if (NovaTrig.ACT_NO.equals(action)) {
                NovaTrig.setFire(app, id, "no", null);
                android.app.NotificationManager nm = (android.app.NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(NovaTrig.nid(id));
            } else if (NovaTrig.ACT_GO.equals(action)) {
                final PendingResult pr = goAsync();
                new Thread(new Runnable() {
                    @Override public void run() {
                        try { NovaTrig.goCloud(app, id); } catch (Throwable t) { /* */ } finally { pr.finish(); }
                    }
                }, "nova-trig-go").start();
            }
        } catch (Throwable t) { /* 不能讓廣播卡住 */ }
    }
}
