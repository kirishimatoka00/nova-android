package com.kirishimatoka00.nova120;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * NovaAway — 鬧鐘到點／開機後的接收器。
 *
 * 版本紀錄（本檔）
 *   v2.6.186 2026-12-12  新檔：到點就排一個要有網路的 JobScheduler 工作（NovaAwayJob；讀信＋呼叫 Gemini 可能要一兩分鐘，
 *                        廣播只有約 10 秒，所以不在這裡做）；開機／App 更新後只重新排鬧鐘。需重新打包 APK 才生效。
 */
public class NovaAwayReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Context app = context.getApplicationContext();
        String action = intent == null ? null : intent.getAction();
        try {
            if (NovaAway.ACTION_FIRE.equals(action)) NovaAway.enqueueJob(app);
            else NovaAway.schedule(app);   // BOOT_COMPLETED／MY_PACKAGE_REPLACED
        } catch (Throwable t) { /* 不能讓廣播卡住 */ }
    }
}
