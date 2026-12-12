package com.kirishimatoka00.nova120;

import android.app.job.JobParameters;
import android.app.job.JobService;

/**
 * NovaAway — 系統排程工作：在背景執行緒做到期的每日提醒／需要你注意，做完排下一次。
 *
 * 版本紀錄（本檔）
 *   v2.6.186 2026-12-12  新檔。需重新打包 APK 才生效。
 */
public class NovaAwayJob extends JobService {
    private volatile Thread worker;

    @Override
    public boolean onStartJob(final JobParameters params) {
        final android.content.Context app = getApplicationContext();
        worker = new Thread(new Runnable() {
            @Override public void run() {
                try { NovaAway.runDue(app, false); }
                catch (Throwable t) { /* 錯誤已記在狀態裡 */ }
                finally {
                    try { NovaAway.schedule(app); } catch (Throwable t) { /* ignore */ }
                    jobFinished(params, false);
                }
            }
        }, "nova-away");
        worker.start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        // 系統要收回時間：不重排這個工作（下一個鬧鐘會照常來）
        try { NovaAway.schedule(getApplicationContext()); } catch (Throwable t) { /* ignore */ }
        return false;
    }
}
