package com.kirishimatoka00.nova120;

import android.app.job.JobParameters;
import android.app.job.JobService;

/**
 * NovaTrigJob — 情境觸發的「開始充電」「連上 Wi-Fi」：系統在條件成立時叫醒這裡（JobScheduler 的充電中／不計費網路條件）。
 * 觸發後依規則的冷卻時間（預設 12 小時）延後再排下一次。
 *
 * 版本紀錄（本檔）
 *   v2.6.204 2026-12-21  新檔（主動 NOVA 第三階段；搭配 NovaTrig.java）。需重新打包 APK 才生效。
 */
public class NovaTrigJob extends JobService {
    @Override
    public boolean onStartJob(final JobParameters params) {
        final android.content.Context app = getApplicationContext();
        final int id = params.getJobId();
        new Thread(new Runnable() {
            @Override public void run() {
                long next = -1;
                try { next = NovaTrig.onJob(app, id); } catch (Throwable t) { /* */ }
                finally {
                    try { if (next > 0) NovaTrig.scheduleJob(app, id, next); } catch (Throwable t) { /* */ }
                    jobFinished(params, false);
                }
            }
        }, "nova-trig-job").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return false; }
}
