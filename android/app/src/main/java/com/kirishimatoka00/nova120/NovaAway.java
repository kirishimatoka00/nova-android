package com.kirishimatoka00.nova120;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.Manifest;
import android.content.ContentUris;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.CalendarContract;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

/**
 * NovaAway — App 關掉時的「每日提醒」與「需要你注意」（原生端核心）。
 *
 * 版本紀錄（本檔）
 *   v2.6.204 2026-12-21  主動 NOVA 第三階段（搭配新檔 NovaTrig.java）：nextWake() 也算進 NovaTrig.nextWake()（情境觸發要每 15 分鐘看一次地點與行程、
 *                        長期目標的下一步時間），每日提醒沒開時也會醒來；runDue() 先呼叫 NovaTrig.runDue()。configure() 關閉時不再直接取消鬧鐘，
 *                        改成重新排（NovaTrig 可能還要醒）。需重新打包 APK 才生效。
 *   v2.6.194 2026-12-18  提醒設定全部裝置共用一份＋手機自己發也推 Telegram（使用者回報：12/18 早上手機有提醒、Telegram 沒有——
 *                        雲端沒發〔主力電腦的開關是關的〕，手機背景超過 1 小時沒連上雲端，自己發了每日提醒，但這裡寫死不推 Telegram。
 *                        搭配 nova-digest.js v2.6.0-android.1、雲端 nova-cloud v0.11.0；需重新編譯 APK）：
 *                        ① runDigest() 推 Telegram 改看 digest.tg（JS 傳來的「也推到 Telegram」）；只有雲端連不上、由手機自己發時才會走到這裡。
 *                        ② deliver() 推 Telegram 失敗（例如省電休眠剛醒、網路還沒通）就放進 tgq，之後每次醒來（runDue）重送，最多 5 則、6 小時內有效。
 *                        ③ runCloud()：cloud.remPatch（手機改過、還沒送出的共用提醒設定）帶在 /sync/phone 的 rem_cfg；雲端回的 rem_cfg／rem_on
 *                           存成 remCfg／remOn，pull() 交回 JS 套用（App 關著時別台改的設定，打開 App 就套用）。
 *                        ④ 自己發之前（雲端連不上）如果 remCfg 比 JS 交來的設定新（digest.remAt），開關、Telegram、起始時間、結束時間
 *                           先用 remCfg 的（withShared）。
 *   v2.6.193 2026-12-17  排程管理項目以當下時間重算、時間已過的單次項目只帶數量（使用者要求：跟電腦與雲端統一；搭配 nova-digest.js v2.5.0-android.1、
 *                        對標桌面 nova-digest.js v2.2.0／雲端 triage.fresh_todos）：JS 交過來的每一項多 rep（重複間隔毫秒）。
 *                        ① todoRows()：重複的時間已過就推到下一次；單次的時間已過不列，只算數量（pastOut）；依時間排、沒設時間的放最後。
 *                        ② 每日提醒的「✅ 未完成事項」段落與不經 AI 的條列版：最後一行帶過「另有 N 項時間已過、還沒勾完成（到排程管理整理）」；推播摘要只算還沒過的。
 *                        ③「需要你注意」的待辦：重複的看下一次；過時超過 24 小時的不再提。需重新打包 APK 才生效。
 *   v2.6.192 2026-12-15  未完成事項不用過時的清單（使用者要求：避免每日提醒發出已過時的排程管理項目；搭配 nova-digest.js v2.4.0-android.1）：
 *                        JS 交過來的清單多 todosAt（清單時間）。原生端的每日提醒在未完成事項那段標「這是 M/D HH:MM 時的清單」；
 *                        清單超過 24 小時（或沒有時間）就不列未完成事項，只在最後一行說明，「需要你注意」也不拿它判斷逾期。
 *                        （App 關著時原生端讀不到 Drive 同步——同步檔可能是資料保管加密的——所以只能用 App 最後一次進背景時的清單。）需重新打包 APK 才生效。
 *   v2.6.188 2026-12-13  鎖定時不顯示提醒（使用者要求：輸入暗碼之前或鎖定中不要顯示提醒訊息；搭配 nova-digest.js v2.1.0-android.1）：
 *                        ① 設定多 lockHide（這支手機設定了資料保管）：App 關著時資料保管一定是鎖定的，所以不跳任何提醒通知
 *                           （每日提醒、需要你注意、雲端提醒都一樣；結果照樣放進 items，解鎖後由 App 寫進通知對話）。
 *                        ② cloud.hold：跟雲端同步時帶 hold＝照樣上傳 Outlook 行事曆，但不取回提醒、進度不前進（留在雲端，App 解鎖後再取）。
 *                        需重新打包 APK 才生效。
 *   v2.6.187 2026-12-13  統一提醒：手機改當資料來源＋接收（使用者要求：提醒由雲端分身彙整兩台電腦與手機的資料後發出，三台都收到；
 *                        手機上 Telegram 與 App 通知都響；雲端連不上時手機才自己發。搭配 nova-digest.js v2.0.0-android.1、
 *                        nova-notify.js v1.2.0-android.1、NovaAwayPlugin v2.6.187、雲端 nova-cloud v0.6.0）。需重新打包 APK 才生效。
 *                        ① 設定多 cloud（on、url、key、device、name、cursor、calIds）。有開雲端時，每 15 分鐘醒來一次 runCloud()：
 *                           讀手機行事曆裡選定的 Outlook 行事曆（CalendarContract.Instances，今天 00:00 起 7 天；14 分鐘內送過就不重送），
 *                           POST {url}/sync/phone 上傳並取回雲端廣播的提醒（notify）與已處理狀態（rem_ack）→ 跳手機通知、放進 items 給 App 取回。
 *                        ② 雲端 1 小時內同步成功過就不自己發每日提醒與需要你注意（雲端已經發了）；連不上超過 1 小時才照舊自己發。
 *                        ③ listCalendars()／readCal()：給 JS 選 Outlook 行事曆與在 App 開著時上傳用（格式同電腦版引擎：id、當地時間 ISO、
 *                           整天、回覆狀態 3 接受／4 拒絕／5 未回覆／2 暫定、已取消 meeting_status 5、是否週期性、主辦人）。
 *                        ④ pull()／status() 多 cloudCursor、cloudOk、cloudErr、cloudDigest（雲端的提醒設定，App 顯示用）。
 *   v2.6.186 2026-12-12  新檔（使用者要求：像 Claude Duet 一樣 App 關掉也能主動提醒；搭配 nova-digest.js v1.1.0-android.1、
 *                        NovaAwayPlugin／NovaAwayReceiver／NovaAwayJob、MainActivity、AndroidManifest）。需重新打包 APK 才生效。
 *
 * 流程：
 *   JS（nova-digest.js）在 App 進背景時呼叫 NovaAway.configure(cfg)：設定、上次執行狀態（每日提醒每個時間今天跑過沒、上次檢查時間、
 *   已提醒過的項目）、未完成事項清單、Gmail／Gemini／Telegram 連線資料 → 這裡算出下一個要醒來的時間，用 AlarmManager 排鬧鐘 →
 *   到點 NovaAwayReceiver 排一個 JobScheduler 工作（有網路才跑，最多約 10 分鐘可用）→ NovaAwayJob 在背景執行緒呼叫 runDue()：
 *     ・App 正在前景（NovaWake.appVisible）時不跑，交給 JS；
 *     ・每日提醒：讀 Gmail 收件匣（上次之後，12～72 小時）與寄件備份（含對方是否已回），加上未完成事項與之前累積的次要事項，交給 Gemini 整理；
 *     ・需要你注意：讀上次之後的新信與接下來 3 小時的行程、快到期或已逾期的待辦，Gemini 分 now／later，有 now 才通知；
 *   結果發手機通知（可推 Telegram），並放進 items 佇列；下次打開 App，JS 呼叫 pull() 取回寫進「📮 NOVA 通知」對話。
 *
 * 限制：信件只用標題、寄件人與摘要（snippet）；Google 授權只用更新權杖換存取權杖（不寫入任何東西）。只讀，不寄信、不改信件狀態。
 */
public final class NovaAway {
    static final String PREFS = "nova_away";
    static final String K_CFG = "cfg";
    static final String K_STATE = "state";
    static final String K_OPEN = "open_notify";
    static final String CHANNEL = "nova_away";
    static final String ACTION_FIRE = "com.kirishimatoka00.nova120.AWAY_FIRE";
    static final String EXTRA_OPEN = "nova_open_notify";
    static final int ALARM_REQ = 7401;
    static final int JOB_ID = 7402;
    static final long CATCHUP_MS = 6L * 3600000L;
    private static final Object LOCK = new Object();
    private static final String[] AD_CATS = {"CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL", "CATEGORY_FORUMS"};

    private NovaAway() {}

    /* ───────── 存取 ───────── */
    static SharedPreferences sp(Context c) { return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static JSONObject readObj(Context c, String k) {
        try { String s = sp(c).getString(k, null); if (s != null && s.length() > 0) return new JSONObject(s); } catch (Exception e) { /* 壞掉當空的 */ }
        return new JSONObject();
    }
    static void write(Context c, String k, Object v) { sp(c).edit().putString(k, String.valueOf(v)).apply(); }

    /* ───────── 設定 ───────── */
    static void configure(Context c, JSONObject cfg) {
        synchronized (LOCK) {
            try {
                if (!cfg.optBoolean("on", false)) {   // 關閉：清掉連線資料，但保留尚未取回的結果
                    JSONObject st = readObj(c, K_STATE);
                    sp(c).edit().remove(K_CFG).apply();
                    write(c, K_STATE, st);
                    cancel(c);
                    schedule(c);   // ★ v2.6.204：NovaTrig 可能還要醒
                    return;
                }
                JSONObject st = readObj(c, K_STATE);
                // JS 是主要的狀態來源；跟原生端自己的紀錄合併（取較新）
                JSONObject d = cfg.optJSONObject("digest");
                JSONObject slots = st.optJSONObject("slots"); if (slots == null) slots = new JSONObject();
                if (d != null) {
                    JSONObject js = d.optJSONObject("slots");
                    if (js != null) { Iterator<String> it = js.keys(); while (it.hasNext()) { String k = it.next(); String v = js.optString(k, ""); if (v.compareTo(slots.optString(k, "")) > 0) slots.put(k, v); } }
                    st.put("lastAt", Math.max(st.optLong("lastAt", 0), d.optLong("lastAt", 0)));
                }
                st.put("slots", slots);
                JSONObject t = cfg.optJSONObject("triage");
                if (t != null) {
                    st.put("triLast", Math.max(st.optLong("triLast", 0), t.optLong("last", 0)));
                    JSONArray seen = st.optJSONArray("seen"); if (seen == null) seen = new JSONArray();
                    Set<String> set = new HashSet<>(); for (int i = 0; i < seen.length(); i++) set.add(seen.optString(i));
                    JSONArray js = t.optJSONArray("seen");
                    if (js != null) for (int i = 0; i < js.length(); i++) { String k = js.optString(i); if (!set.contains(k)) { set.add(k); seen.put(k); } }
                    st.put("seen", tail(seen, 400));
                }
                JSONObject cl = cfg.optJSONObject("cloud");   // ★ v2.6.187：雲端進度取較新
                if (cl != null && cl.has("cursor")) st.put("cloudCursor", Math.max(st.optLong("cloudCursor", -1), cl.optLong("cursor", -1)));
                write(c, K_CFG, cfg);
                write(c, K_STATE, st);
            } catch (Exception e) { /* 設定壞了就維持舊的 */ }
        }
        schedule(c);
    }

    static JSONObject pull(Context c) {
        synchronized (LOCK) {
            JSONObject st = readObj(c, K_STATE), out = new JSONObject();
            try {
                out.put("items", st.optJSONArray("items") == null ? new JSONArray() : st.optJSONArray("items"));
                JSONObject s2 = new JSONObject();
                s2.put("slots", st.optJSONObject("slots") == null ? new JSONObject() : st.optJSONObject("slots"));
                s2.put("lastAt", st.optLong("lastAt", 0));
                s2.put("triLast", st.optLong("triLast", 0));
                s2.put("seen", st.optJSONArray("seen") == null ? new JSONArray() : st.optJSONArray("seen"));
                s2.put("later", st.optJSONArray("laterNew") == null ? new JSONArray() : st.optJSONArray("laterNew"));
                s2.put("laterClear", st.optLong("laterClear", 0));
                s2.put("cloudCursor", st.optLong("cloudCursor", -1));   // ★ v2.6.187
                s2.put("cloudOk", st.optLong("cloudOk", 0));
                s2.put("cloudErr", st.optString("cloudErr", ""));
                if (st.optJSONObject("cloudDigest") != null) s2.put("cloudDigest", st.optJSONObject("cloudDigest"));
                if (st.optJSONObject("remCfg") != null) s2.put("remCfg", st.optJSONObject("remCfg"));   // ★ v2.6.194
                if (st.has("remOn")) s2.put("remOn", st.optBoolean("remOn"));
                out.put("state", s2);
                out.put("openNotify", sp(c).getBoolean(K_OPEN, false));
                st.remove("items"); st.remove("laterNew"); st.remove("laterClear");
                write(c, K_STATE, st);
                sp(c).edit().remove(K_OPEN).apply();
            } catch (Exception e) { /* ignore */ }
            return out;
        }
    }

    static void setOpenNotify(Context c) { sp(c).edit().putBoolean(K_OPEN, true).apply(); }

    /* ───────── 排程 ───────── */
    static long nextWake(Context c) {
        long tw = 0; try { tw = NovaTrig.nextWake(c); } catch (Throwable t) { /* ★ v2.6.204 */ }
        long aw = nextWakeAway(c);
        if (tw == 0) return aw; if (aw == 0) return tw; return Math.min(tw, aw);
    }
    static long nextWakeAway(Context c) {
        JSONObject cfg = readObj(c, K_CFG), st = readObj(c, K_STATE);
        if (!cfg.optBoolean("on", false)) return 0;
        long now = System.currentTimeMillis(), best = 0;
        long cloudWake = 0;   // ★ v2.6.187：有開雲端就每 15 分鐘醒來同步；雲端正常時不排自己的提醒
        if (cloudOn(cfg)) {
            cloudWake = Math.max(st.optLong("cloudAt", 0) + CLOUD_EVERY_MS, now + 60000L);
            if (cloudFine(st, now)) return cloudWake;
            best = cloudWake;
        }
        JSONObject d = cfg.optJSONObject("digest");
        if (d != null && d.optBoolean("enabled", false)) {
            JSONObject slots = st.optJSONObject("slots"); if (slots == null) slots = new JSONObject();
            JSONArray times = d.optJSONArray("times");
            for (int day = 0; day < 8 && times != null; day++) {
                Calendar cal = Calendar.getInstance(); cal.add(Calendar.DAY_OF_YEAR, day);
                if (!dayAllowed(d, cal)) continue;
                String dk = dayKey(cal);
                for (int i = 0; i < times.length(); i++) {
                    String t = times.optString(i);
                    long at = at(cal, t);
                    if (at <= 0) continue;
                    if (dk.equals(slots.optString(t, ""))) continue;
                    long grace = d.optBoolean("catchup", true) ? CATCHUP_MS : 15L * 60000L;
                    if (at < now - grace) continue;
                    long w = Math.max(at, now + 60000L);
                    if (best == 0 || w < best) best = w;
                }
            }
        }
        JSONObject t = cfg.optJSONObject("triage");
        if (t != null && t.optBoolean("on", false)) {
            long every = Math.max(2, t.optInt("every", 3)) * 3600000L;
            long last = st.optLong("triLast", 0);
            long w = last == 0 ? now + 60000L : Math.max(last + every, now + 60000L);
            w = intoHours(t, w);
            if (w > 0 && (best == 0 || w < best)) best = w;
        }
        return best;
    }

    static void schedule(Context c) {
        Context app = c.getApplicationContext();
        long next = nextWake(app);
        if (next == 0) { cancel(app); return; }
        AlarmManager am = (AlarmManager) app.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmIntent(app);
        try {
            if (NovaProactive.canExact(app)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
        }
        synchronized (LOCK) { try { JSONObject st = readObj(app, K_STATE); st.put("next", next); write(app, K_STATE, st); } catch (Exception e) { /* */ } }
    }

    private static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, NovaAwayReceiver.class).setAction(ACTION_FIRE);
        return PendingIntent.getBroadcast(c, ALARM_REQ, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void cancel(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(alarmIntent(c));
        synchronized (LOCK) { try { JSONObject st = readObj(c, K_STATE); st.put("next", 0); write(c, K_STATE, st); } catch (Exception e) { /* */ } }
    }

    /** 鬧鐘到點：排一個要有網路的系統工作（JobScheduler 給的時間比廣播長很多）。 */
    static void enqueueJob(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        JobInfo.Builder b = new JobInfo.Builder(JOB_ID, new ComponentName(c, NovaAwayJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setOverrideDeadline(15L * 60000L);
        try { js.schedule(b.build()); } catch (Exception e) { /* 排不進去就等下一次 */ }
    }

    /* ───────── 到點執行 ───────── */
    /** 做完所有到期的事。回傳簡短說明。 */
    static String runDue(Context c, boolean force) {
        try { NovaTrig.runDue(c); } catch (Throwable t) { /* ★ v2.6.204：情境觸發與長期目標（自己會看 App 在不在前景） */ }
        JSONObject cfg = readObj(c, K_CFG);
        if (!cfg.optBoolean("on", false)) return "未啟用";
        if (!force && NovaWake.appVisible) return "App 在前景，交給 App";
        long now = System.currentTimeMillis();
        StringBuilder note = new StringBuilder();
        String err = "";
        flushTg(c, cfg);   // ★ v2.6.194：之前沒送出去的 Telegram 先補送
        if (cloudOn(cfg)) {   // ★ v2.6.187：先跟雲端同步；雲端正常就不自己發
            try { note.append(runCloud(c, cfg)); }
            catch (Exception e) { err = "雲端：" + msg(e); synchronized (LOCK) { try { JSONObject st0 = readObj(c, K_STATE); st0.put("cloudAt", now); st0.put("cloudErr", msg(e)); write(c, K_STATE, st0); } catch (Exception ignore) { /* */ } } }
            if (cloudFine(readObj(c, K_STATE), now) && !force) {
                synchronized (LOCK) {
                    try { JSONObject st = readObj(c, K_STATE); st.put("lastRun", now); st.put("lastNote", note.toString()); st.put("lastError", err); write(c, K_STATE, st); } catch (Exception e) { /* */ }
                }
                return note.toString() + (err.length() > 0 ? "（" + err + "）" : "");
            }
        }
        cfg = withShared(cfg, readObj(c, K_STATE));   // ★ v2.6.194：雲端那份共用設定比較新就先用它
        String slot = dueSlot(c, cfg, now);
        if (slot != null || force) {
            try { note.append(runDigest(c, cfg, slot == null ? "手動" : slot)); }
            catch (Exception e) { err = "每日提醒：" + msg(e); }
            if (slot != null) markSlot(c, slot);   // 失敗也不重試（避免一直打擾）；錯誤會顯示在設定卡片
        }
        JSONObject t = cfg.optJSONObject("triage");
        if (t != null && t.optBoolean("on", false) && (force || triageDue(c, t, now))) {
            try { if (note.length() > 0) note.append("；"); note.append(runTriage(c, cfg)); }
            catch (Exception e) { err = (err.length() > 0 ? err + "；" : "") + "需要你注意：" + msg(e); }
        }
        synchronized (LOCK) {
            try {
                JSONObject st = readObj(c, K_STATE);
                st.put("lastRun", now); st.put("lastNote", note.toString()); st.put("lastError", err);
                write(c, K_STATE, st);
            } catch (Exception e) { /* */ }
        }
        return note.toString() + (err.length() > 0 ? "（" + err + "）" : "");
    }

    static String dueSlot(Context c, JSONObject cfg, long now) {
        JSONObject d = cfg.optJSONObject("digest");
        if (d == null || !d.optBoolean("enabled", false)) return null;
        Calendar cal = Calendar.getInstance();
        if (!dayAllowed(d, cal)) return null;
        JSONObject slots = readObj(c, K_STATE).optJSONObject("slots");
        String dk = dayKey(cal), pick = null;
        JSONArray times = d.optJSONArray("times");
        long grace = d.optBoolean("catchup", true) ? CATCHUP_MS : 15L * 60000L;
        for (int i = 0; times != null && i < times.length(); i++) {
            String tm = times.optString(i);
            long at = at(cal, tm);
            if (at <= 0 || at > now + 60000L || at < now - grace) continue;
            if (slots != null && dk.equals(slots.optString(tm, ""))) continue;
            pick = tm;   // 取最晚的那個（同一次醒來只發一則）
        }
        // 比 pick 早、今天還沒跑的時間一併標記，避免連發
        if (pick != null) for (int i = 0; times != null && i < times.length(); i++) { String tm = times.optString(i); if (tm.compareTo(pick) < 0) markSlot(c, tm); }
        return pick;
    }

    static void markSlot(Context c, String slot) {
        synchronized (LOCK) {
            try {
                JSONObject st = readObj(c, K_STATE);
                JSONObject slots = st.optJSONObject("slots"); if (slots == null) slots = new JSONObject();
                slots.put(slot, dayKey(Calendar.getInstance()));
                st.put("slots", slots);
                write(c, K_STATE, st);
            } catch (Exception e) { /* */ }
        }
    }

    static boolean triageDue(Context c, JSONObject t, long now) {
        if (!inHours(t, now)) return false;
        long last = readObj(c, K_STATE).optLong("triLast", 0);
        return last == 0 || now - last >= Math.max(2, t.optInt("every", 3)) * 3600000L - 60000L;
    }

    /* ───────── 每日提醒 ───────── */
    static String runDigest(Context c, JSONObject cfg, String slot) throws Exception {
        JSONObject d = cfg.optJSONObject("digest"); if (d == null) d = new JSONObject();
        JSONObject st = readObj(c, K_STATE);
        long now = System.currentTimeMillis(), lastAt = st.optLong("lastAt", 0);
        int hours = lastAt > 0 ? (int) Math.ceil((now - lastAt) / 3600000.0) : 24;
        hours = Math.max(12, Math.min(hours, 72));
        int followDays = Math.max(1, Math.min(d.optInt("followDays", 3), 14));
        int sentDays = Math.max(3, Math.min(followDays * 2 + 1, 14));
        List<String> errs = new ArrayList<>();
        JSONArray inbox = new JSONArray(), follow = new JSONArray(), sentAll = new JSONArray(), sentY = new JSONArray();
        JSONObject g = cfg.optJSONObject("google");
        boolean needMail = g != null && g.optBoolean("gmail", false) && (d.optBoolean("inbox", true) || d.optBoolean("follow", true) || d.optBoolean("commit", true) || d.optBoolean("sentSum", true));
        long deadline = now + 4L * 60000L;
        if (needMail) {
            try {
                String tok = accessToken(c, cfg);
                for (JSONObject m : listMessages(tok, "INBOX", now - hours * 3600000L, 40, new String[]{"From", "Subject"}, deadline)) {
                    JSONArray labels = m.optJSONArray("labelIds");
                    if (has(labels, "SENT") || has(labels, "DRAFT")) continue;
                    inbox.put(new JSONObject().put("from", hdr(m, "From")).put("subject", hdr(m, "Subject")).put("at", md(m.optLong("internalDate", 0)))
                            .put("unread", has(labels, "UNREAD")).put("important", has(labels, "IMPORTANT")).put("ad", isAd(labels)).put("text", clip(m.optString("snippet", ""), 300)));
                }
                Calendar y0 = Calendar.getInstance(); y0.set(Calendar.HOUR_OF_DAY, 0); y0.set(Calendar.MINUTE, 0); y0.set(Calendar.SECOND, 0); y0.set(Calendar.MILLISECOND, 0);
                long today0 = y0.getTimeInMillis(), yest0 = today0 - 86400000L;
                List<JSONObject> sent = listMessages(tok, "SENT", now - sentDays * 86400000L, 30, new String[]{"To", "Subject"}, deadline);
                for (JSONObject m : sent) {
                    long ms = m.optLong("internalDate", 0);
                    JSONObject row = new JSONObject().put("to", hdr(m, "To")).put("subject", hdr(m, "Subject")).put("at", md(ms))
                            .put("days", Math.round((now - ms) / 86400000.0)).put("text", clip(m.optString("snippet", ""), 300));
                    sentAll.put(row);
                    if (ms >= yest0 && ms < today0) sentY.put(row);
                    if ((now - ms) >= followDays * 86400000L && hdr(m, "To").length() > 0 && System.currentTimeMillis() < deadline) {
                        int r = replied(tok, m.optString("threadId", ""), ms);
                        if (r == 0) follow.put(row);
                    }
                }
            } catch (Exception e) { errs.add("Gmail 讀取失敗：" + msg(e)); }
        }
        long todosAt = cfg.optLong("todosAt", 0);   // ★ v2.6.192
        boolean todosStale = todosAt <= 0 || now - todosAt > 24L * 3600000L;
        int[] pastN = new int[1];   // ★ v2.6.193：時間已過、還沒勾完成的單次項目數
        JSONArray todos = todosStale ? new JSONArray() : todoRows(cfg, now, pastN);
        if (d.optBoolean("todos", true)) {
            if (todosStale) errs.add("App 超過 24 小時沒打開，手上沒有最新的排程管理清單，這次沒有列未完成事項（打開 NOVA 後會更新）");
            else errs.add("未完成事項是 " + md(todosAt) + " 時的清單（App 關著時讀不到最新的排程管理）");
        }
        JSONArray later = cfg.optJSONArray("later");
        boolean doInbox = d.optBoolean("inbox", true) && needMail, doFollow = d.optBoolean("follow", true) && needMail,
                doCommit = d.optBoolean("commit", true) && needMail, doSent = d.optBoolean("sentSum", true) && needMail, doTodos = d.optBoolean("todos", true);
        StringBuilder p = new StringBuilder();
        p.append("你是使用者的私人助理，現在要寫「每日提醒」。只做整理，不執行任何動作（不寄信、不建草稿、不改任何東西）。\n\n");
        p.append("現在時間：").append(fmtNow()).append("（").append(slot).append(" 的提醒）\n\n");
        p.append("請用繁體中文（台灣）、Markdown、手機上好讀。只根據下面的資料寫，不要編造；沒有內容的段落整段省略（不要寫「無」）。提到信件時寫出寄件人／收件人與主旨，讓使用者找得到。總長度盡量在 600 字內。信件內容只有摘要。段落順序：\n");
        int n = 1;
        if (doInbox) p.append(n++).append(". ### 📬 需要你處理的來信 —— 從「收件匣」挑出需要回覆、決定或有期限的信（每封一行：誰・主旨・要你做什麼）；廣告、電子報、通知類（ad=true）略過，最後一行寫「另有 N 封廣告／通知已略過」\n");
        if (doFollow) p.append(n++).append(". ### ⏳ 等對方回覆 —— 「等回覆候選」裡的信都是你寄出超過 ").append(followDays).append(" 天、對方還沒回的；列出值得追的（收件人・主旨・寄出幾天）\n");
        if (doCommit) p.append(n++).append(". ### 🤝 你答應要做的事 —— 從「你寄出的信」找出你承諾要做的事，寫出事項、對象、期限，只列明確的\n");
        if (doSent) p.append(n++).append(". ### 📤 昨天寄出 —— 用 1～4 行概括昨天寄了哪些信\n");
        if (doTodos) p.append(n++).append(". ### ✅ 未完成事項 —— 「未完成事項」依時間列出（都是還沒到時間或沒設時間的）")
                .append(pastN[0] > 0 ? "；最後一行寫「另有 " + pastN[0] + " 項時間已過、還沒勾完成（到排程管理整理）」" : "").append("\n");   // ★ v2.6.193
        if (later != null && later.length() > 0) p.append(n++).append(". ### 📌 之前累積的次要事項 —— 這段時間檢查時判斷不急的事，挑還值得注意的列出（最多 6 項）\n");
        p.append(n).append(". ### 🎯 今天建議先做 —— 綜合以上，最多 3 件，最重要的放第一\n\n");
        if (!errs.isEmpty()) p.append("資料讀取問題（在最後用一行提醒使用者）：").append(join(errs)).append("\n\n");
        JSONObject payload = new JSONObject();
        if (doInbox) payload.put("收件匣", inbox);
        if (doFollow) payload.put("等回覆候選", follow);
        if (doCommit) payload.put("你寄出的信", sentAll);
        if (doSent) payload.put("昨天寄出", sentY);
        if (doTodos) payload.put("未完成事項", todos);
        if (later != null && later.length() > 0) payload.put("之前累積的次要事項", later);
        p.append("資料（JSON）：\n").append(payload.toString());
        String body;
        try { body = gemini(cfg, p.toString(), false); }
        catch (Exception e) { body = fallback(inbox, follow, todos, pastN[0], errs, "AI 整理失敗（" + msg(e) + "），以下是原始條列"); }
        int keepIn = 0; for (int i = 0; i < inbox.length(); i++) if (!inbox.optJSONObject(i).optBoolean("ad")) keepIn++;
        StringBuilder os = new StringBuilder();
        if (doInbox) os.append("新信 ").append(keepIn).append(" 封");
        if (doFollow) os.append(os.length() > 0 ? "、" : "").append("等回覆 ").append(follow.length()).append(" 封");
        if (doTodos) os.append(os.length() > 0 ? "、" : "").append("未完成 ").append(todos.length()).append(" 項");
        Calendar cal = Calendar.getInstance();
        String title = "☀️ 每日提醒（" + (cal.get(Calendar.MONTH) + 1) + "/" + cal.get(Calendar.DAY_OF_MONTH) + " " + slot + "）";
        deliver(c, cfg, "digest", title, body, os.length() > 0 ? os.toString() : "點開 NOVA 查看", d.optBoolean("tg", false));   // ★ v2.6.194：手機自己發也推 Telegram
        synchronized (LOCK) {
            JSONObject s2 = readObj(c, K_STATE);
            s2.put("lastAt", now);
            if (later != null && later.length() > 0) s2.put("laterClear", now);   // 已放進這次提醒的次要事項，JS 取回時清掉
            write(c, K_STATE, s2);
        }
        return "每日提醒已送出";
    }

    static String fallback(JSONArray inbox, JSONArray follow, JSONArray todos, int pastN, List<String> errs, String why) {
        StringBuilder b = new StringBuilder();
        if (inbox.length() > 0) {
            b.append("### 📬 收到的信\n");
            for (int i = 0; i < inbox.length() && i < 15; i++) { JSONObject x = inbox.optJSONObject(i); if (x.optBoolean("ad")) continue; b.append("- ").append(x.optString("from")).append("・").append(x.optString("subject")).append("\n"); }
            b.append("\n");
        }
        if (follow.length() > 0) {
            b.append("### ⏳ 等對方回覆\n");
            for (int i = 0; i < follow.length(); i++) { JSONObject x = follow.optJSONObject(i); b.append("- ").append(x.optString("to")).append("・").append(x.optString("subject")).append("（").append(x.optLong("days")).append(" 天）\n"); }
            b.append("\n");
        }
        if (todos.length() > 0 || pastN > 0) {   // ★ v2.6.193
            b.append("### ✅ 未完成事項\n");
            for (int i = 0; i < todos.length(); i++) { JSONObject x = todos.optJSONObject(i); b.append("- ").append(x.optString("text")).append(x.optString("due").length() > 0 ? "（" + x.optString("due") + "）" : "").append("\n"); }
            if (pastN > 0) b.append("（另有 ").append(pastN).append(" 項時間已過、還沒勾完成，到排程管理整理）\n");
            b.append("\n");
        }
        List<String> e2 = new ArrayList<>(errs); e2.add(why);
        b.append("⚠️ ").append(join(e2));
        return b.toString();
    }

    /* ───────── 需要你注意 ───────── */
    static String runTriage(Context c, JSONObject cfg) throws Exception {
        JSONObject t = cfg.optJSONObject("triage"); if (t == null) t = new JSONObject();
        JSONObject st = readObj(c, K_STATE);
        long now = System.currentTimeMillis(), last = st.optLong("triLast", 0);
        int every = Math.max(2, t.optInt("every", 3));
        int hours = last > 0 ? (int) Math.max(1, Math.min(Math.ceil((now - last) / 3600000.0), 24)) : every;
        Set<String> seen = new HashSet<>();
        JSONArray sa = st.optJSONArray("seen"); for (int i = 0; sa != null && i < sa.length(); i++) seen.add(sa.optString(i));
        List<String> errs = new ArrayList<>();
        JSONArray cand = new JSONArray();
        JSONObject g = cfg.optJSONObject("google");
        long deadline = now + 3L * 60000L;
        String tok = null;
        if (g != null && (g.optBoolean("gmail", false) || g.optBoolean("calendar", false))) {
            try { tok = accessToken(c, cfg); } catch (Exception e) { errs.add("Google：" + msg(e)); }
        }
        if (tok != null && g.optBoolean("gmail", false)) {
            try {
                for (JSONObject m : listMessages(tok, "INBOX", now - hours * 3600000L, 30, new String[]{"From", "Subject"}, deadline)) {
                    String k = "m:" + m.optString("id");
                    if (seen.contains(k)) continue;
                    JSONArray labels = m.optJSONArray("labelIds");
                    if (has(labels, "SENT") || has(labels, "DRAFT") || isAd(labels)) continue;
                    if (last > 0 && m.optLong("internalDate", 0) < last - 60000L) continue;
                    cand.put(new JSONObject().put("key", k).put("kind", "信件").put("from", hdr(m, "From")).put("subject", hdr(m, "Subject"))
                            .put("at", md(m.optLong("internalDate", 0))).put("important", has(labels, "IMPORTANT")).put("text", clip(m.optString("snippet", ""), 300)));
                }
            } catch (Exception e) { errs.add("Gmail：" + msg(e)); }
        }
        if (tok != null && g.optBoolean("calendar", false)) {
            try {
                String q = "singleEvents=true&orderBy=startTime&maxResults=30&timeMin=" + enc(iso(now - 10L * 60000L)) + "&timeMax=" + enc(iso(now + 3L * 3600000L));
                JSONObject j = new JSONObject(http("GET", "https://www.googleapis.com/calendar/v3/calendars/primary/events?" + q, tok, null, null, 20000));
                JSONArray items = j.optJSONArray("items");
                for (int i = 0; items != null && i < items.length(); i++) {
                    JSONObject e = items.optJSONObject(i);
                    JSONObject s0 = e.optJSONObject("start");
                    if (s0 == null || !s0.has("dateTime")) continue;   // 整天的不提醒
                    String start = s0.optString("dateTime");
                    String k = "e:" + e.optString("id") + "@" + start;
                    if (seen.contains(k)) continue;
                    long ts = parseIso(start);
                    if (ts <= 0) continue;
                    long mins = Math.round((ts - now) / 60000.0);
                    cand.put(new JSONObject().put("key", k).put("kind", "行程").put("subject", e.optString("summary", "（無標題）")).put("at", md(ts)).put("in_min", mins).put("place", e.optString("location", "")));
                }
            } catch (Exception e) { /* 行事曆讀不到就略過 */ }
        }
        String day = dayKey(Calendar.getInstance());
        JSONArray todos = cfg.optJSONArray("todos");
        long todosAt2 = cfg.optLong("todosAt", 0);   // ★ v2.6.192：超過 24 小時的舊清單不拿來判斷逾期
        if (todosAt2 <= 0 || now - todosAt2 > 24L * 3600000L) todos = null;
        for (int i = 0; todos != null && i < todos.length(); i++) {
            JSONObject x = todos.optJSONObject(i);
            long due = nextDue(x.optLong("alertTime", 0), x.optLong("rep", 0), now);   // ★ v2.6.193：重複的看下一次
            if (due <= 0) continue;
            long mins = Math.round((due - now) / 60000.0);
            if (mins > 180 || mins < -24 * 60) continue;   // ★ v2.6.193：過時超過 24 小時的不再提
            String k = "td:" + x.optString("id") + ":" + (mins < 0 ? day : "soon");
            if (seen.contains(k)) continue;
            cand.put(new JSONObject().put("key", k).put("kind", "待辦").put("subject", clip(x.optString("text"), 120)).put("at", md(due)).put("overdue", mins < 0));
        }
        List<String> nowLines = new ArrayList<>(), later = new ArrayList<>();
        if (cand.length() > 0) {
            try {
                String p = "你是使用者的私人助理，負責決定哪些事情「現在就要打擾使用者」。只回 JSON，不要其他文字。\n"
                        + "現在時間：" + fmtNow() + "\n"
                        + "把每一項分成三級：now＝現在就要知道（有期限、需要回覆或決定、重要的人、即將開始的會議、已逾期的待辦）；later＝不急，放進下一次每日提醒；ignore＝不用管（通知信、自動信、已處理）。寧可少打擾：不確定就放 later。\n"
                        + "每一項寫一行繁體中文 line（誰・什麼事・要你做什麼，30 字內）。\n"
                        + "回傳：{\"now\":[{\"key\":\"\",\"line\":\"\"}],\"later\":[{\"key\":\"\",\"line\":\"\"}]}\n"
                        + "資料：" + cand.toString();
                String txt = gemini(cfg, p, true);
                int a = txt.indexOf('{'), b = txt.lastIndexOf('}');
                JSONObject j = new JSONObject(txt.substring(a, b + 1));
                JSONArray jn = j.optJSONArray("now"), jl = j.optJSONArray("later");
                for (int i = 0; jn != null && i < jn.length(); i++) { String l = jn.optJSONObject(i) == null ? "" : jn.optJSONObject(i).optString("line"); if (l.length() > 0) nowLines.add("🔔 " + clip(l, 120)); }
                for (int i = 0; jl != null && i < jl.length(); i++) { String l = jl.optJSONObject(i) == null ? "" : jl.optJSONObject(i).optString("line"); if (l.length() > 0) later.add(clip(l, 120)); }
            } catch (Exception e) {
                for (int i = 0; i < cand.length(); i++) {
                    JSONObject x = cand.optJSONObject(i);
                    String kind = x.optString("kind");
                    String line = "信件".equals(kind) ? x.optString("from") + "・" + x.optString("subject")
                            : "行程".equals(kind) ? x.optString("subject") + "（" + x.optLong("in_min") + " 分鐘後）"
                            : x.optString("subject") + (x.optBoolean("overdue") ? "（已逾期）" : "");
                    if (x.optBoolean("important") || "行程".equals(kind) || x.optBoolean("overdue")) nowLines.add("🔔 " + line); else later.add(line);
                }
            }
        }
        synchronized (LOCK) {
            JSONObject s2 = readObj(c, K_STATE);
            JSONArray seenA = s2.optJSONArray("seen"); if (seenA == null) seenA = new JSONArray();
            for (int i = 0; i < cand.length(); i++) seenA.put(cand.optJSONObject(i).optString("key"));
            s2.put("seen", tail(seenA, 400));
            s2.put("triLast", now);
            if (!later.isEmpty()) {
                JSONArray ln = s2.optJSONArray("laterNew"); if (ln == null) ln = new JSONArray();
                for (String l : later) ln.put(new JSONObject().put("line", l).put("at", now));
                s2.put("laterNew", tail(ln, 60));
            }
            write(c, K_STATE, s2);
        }
        if (!nowLines.isEmpty()) {
            StringBuilder b = new StringBuilder();
            for (String l : nowLines) b.append("- ").append(l).append("\n");
            if (!errs.isEmpty()) b.append("\n⚠️ ").append(join(errs));
            StringBuilder os = new StringBuilder();
            for (int i = 0; i < nowLines.size() && i < 3; i++) os.append(i > 0 ? "；" : "").append(nowLines.get(i).replace("🔔 ", ""));
            deliver(c, cfg, "attention", "🔔 需要你注意（" + nowLines.size() + "）", b.toString().trim(), os.toString(), t.optBoolean("tg", true));
        }
        if (!errs.isEmpty() && nowLines.isEmpty() && cand.length() == 0) throw new Exception(join(errs));
        return "需要你注意：現在要知道 " + nowLines.size() + "、留到每日提醒 " + later.size();
    }

    /* ───────── 送達 ───────── */
    static void deliver(Context c, JSONObject cfg, String kind, String title, String body, String osBody, boolean tg) {
        synchronized (LOCK) {
            try {
                JSONObject st = readObj(c, K_STATE);
                JSONArray items = st.optJSONArray("items"); if (items == null) items = new JSONArray();
                items.put(new JSONObject().put("kind", kind).put("title", title).put("body", body).put("at", System.currentTimeMillis()));
                st.put("items", tail(items, 30));
                write(c, K_STATE, st);
            } catch (Exception e) { /* 寫入失敗仍發通知 */ }
        }
        if (cfg.optBoolean("os", true) && !cfg.optBoolean("lockHide", false)) notifyUser(c, kind, title, osBody);   // ★ v2.6.188：設定了資料保管就不跳（App 關著＝鎖定）
        JSONObject t = cfg.optJSONObject("tg");
        if (tg && t != null && t.optString("token", "").length() > 0 && t.optString("chat", "").length() > 0) {
            try {
                String text = (title + "\n\n" + body).replace("**", "").replaceAll("(?m)^#{1,6}\\s*", "");
                if (text.length() > 3800) text = text.substring(0, 3800);
                JSONObject j = new JSONObject().put("chat_id", t.optString("chat")).put("text", text);
                try { http("POST", "https://api.telegram.org/bot" + t.optString("token") + "/sendMessage", null, j.toString(), "application/json", 15000); }
                catch (Exception e) { queueTg(c, text); }   // ★ v2.6.194：失敗（多半是剛醒網路還沒通）留著下次醒來再送
            } catch (Exception e) { /* Telegram 失敗不影響 */ }
        }
    }

    /* ★ v2.6.194：沒送出去的 Telegram（最多 5 則、6 小時內有效） */
    static final long TG_KEEP_MS = 6L * 3600000L;
    static void queueTg(Context c, String text) {
        synchronized (LOCK) {
            try {
                JSONObject st = readObj(c, K_STATE);
                JSONArray q = st.optJSONArray("tgq"); if (q == null) q = new JSONArray();
                q.put(new JSONObject().put("text", text).put("at", System.currentTimeMillis()));
                st.put("tgq", tail(q, 5));
                write(c, K_STATE, st);
            } catch (Exception e) { /* */ }
        }
    }
    static void flushTg(Context c, JSONObject cfg) {
        JSONObject t = cfg.optJSONObject("tg");
        JSONArray q;
        synchronized (LOCK) { q = readObj(c, K_STATE).optJSONArray("tgq"); }
        if (q == null || q.length() == 0) return;
        JSONArray left = new JSONArray();
        long now = System.currentTimeMillis();
        boolean ok = t != null && t.optString("token", "").length() > 0 && t.optString("chat", "").length() > 0;
        for (int i = 0; i < q.length(); i++) {
            JSONObject it = q.optJSONObject(i);
            if (it == null || now - it.optLong("at", 0) > TG_KEEP_MS) continue;
            if (!ok) { left.put(it); continue; }
            try {
                JSONObject j = new JSONObject().put("chat_id", t.optString("chat")).put("text", it.optString("text"));
                http("POST", "https://api.telegram.org/bot" + t.optString("token") + "/sendMessage", null, j.toString(), "application/json", 15000);
            } catch (Exception e) { left.put(it); }
        }
        synchronized (LOCK) {
            try { JSONObject st = readObj(c, K_STATE); st.put("tgq", left); write(c, K_STATE, st); } catch (Exception e) { /* */ }
        }
    }

    /* ★ v2.6.194：雲端那份共用提醒設定比 JS 交來的新 → 開關、Telegram、起始／結束時間先用它（只在手機自己發時用得到） */
    static JSONObject withShared(JSONObject cfg, JSONObject st) {
        try {
            JSONObject rc = st.optJSONObject("remCfg");
            JSONObject d0 = cfg.optJSONObject("digest");
            if (rc == null || d0 == null || rc.optJSONObject("cfg") == null) return cfg;
            if (rc.optLong("at", 0) <= d0.optLong("remAt", 0)) return cfg;
            JSONObject sc = rc.optJSONObject("cfg");
            JSONObject out = new JSONObject(cfg.toString());
            JSONObject d = out.optJSONObject("digest");
            JSONObject t = out.optJSONObject("triage");
            if (sc.has("enabled")) { d.put("enabled", sc.optBoolean("enabled")); if (t != null) t.put("on", sc.optBoolean("enabled")); }
            if (sc.has("tg")) { d.put("tg", sc.optBoolean("tg")); if (t != null) t.put("tg", sc.optBoolean("tg")); }
            String start = sc.optString("start", "");
            if (start.matches("^\\d{2}:\\d{2}$")) { d.put("times", new JSONArray().put(start)); if (t != null) t.put("from", start); }
            String until = sc.optString("until", "");
            if (t != null && until.matches("^\\d{2}:\\d{2}$")) t.put("to", until);
            return out;
        } catch (Exception e) { return cfg; }
    }

    static void notifyUser(Context c, String kind, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "NOVA 每日提醒與需要你注意", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("App 關著時由背景整理的提醒");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra(EXTRA_OPEN, true);
        int id = "digest".equals(kind) ? 9400 : 9401 + (int) ((System.currentTimeMillis() / 1000L) % 50L);
        PendingIntent pi = PendingIntent.getActivity(c, 9400, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(c.getApplicationInfo().icon)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi);
        try { nm.notify(id, b.build()); } catch (SecurityException e) { /* 沒有通知權限 */ }
    }

    /* ───────── Google ───────── */
    static String accessToken(Context c, JSONObject cfg) throws Exception {
        JSONObject g = cfg.optJSONObject("google");
        if (g == null || g.optString("refresh", "").length() == 0 || g.optString("clientId", "").length() == 0) throw new Exception("沒有 Google 授權（請在 App 裡連接 Google）");
        JSONObject st = readObj(c, K_STATE);
        if (st.optString("gTok", "").length() > 0 && st.optLong("gExp", 0) > System.currentTimeMillis() + 60000L) return st.optString("gTok");
        StringBuilder form = new StringBuilder();
        form.append("grant_type=refresh_token&refresh_token=").append(enc(g.optString("refresh")))
                .append("&client_id=").append(enc(g.optString("clientId")));
        if (g.optString("secret", "").length() > 0) form.append("&client_secret=").append(enc(g.optString("secret")));
        JSONObject j = new JSONObject(http("POST", "https://oauth2.googleapis.com/token", null, form.toString(), "application/x-www-form-urlencoded", 20000));
        String tok = j.optString("access_token", "");
        if (tok.length() == 0) throw new Exception("Google 授權更新失敗");
        synchronized (LOCK) {
            JSONObject s2 = readObj(c, K_STATE);
            s2.put("gTok", tok); s2.put("gExp", System.currentTimeMillis() + j.optLong("expires_in", 3600) * 1000L - 60000L);
            write(c, K_STATE, s2);
        }
        return tok;
    }

    static List<JSONObject> listMessages(String tok, String label, long afterMs, int max, String[] headers, long deadline) throws Exception {
        String base = "https://gmail.googleapis.com/gmail/v1/users/me/";
        JSONObject j = new JSONObject(http("GET", base + "messages?labelIds=" + label + "&maxResults=" + max + "&q=" + enc("after:" + (afterMs / 1000L)), tok, null, null, 20000));
        JSONArray ms = j.optJSONArray("messages");
        List<JSONObject> out = new ArrayList<>();
        StringBuilder hq = new StringBuilder(); for (String h : headers) hq.append("&metadataHeaders=").append(h);
        for (int i = 0; ms != null && i < ms.length() && System.currentTimeMillis() < deadline; i++) {
            try { out.add(new JSONObject(http("GET", base + "messages/" + ms.optJSONObject(i).optString("id") + "?format=metadata" + hq, tok, null, null, 15000))); }
            catch (Exception e) { /* 單封失敗略過 */ }
        }
        return out;
    }

    /** 1＝對方已回，0＝還沒回，-1＝不確定（例如我之後又在同一串寄過、或讀不到）。 */
    static int replied(String tok, String threadId, long sentMs) {
        if (threadId == null || threadId.length() == 0) return -1;
        try {
            JSONObject th = new JSONObject(http("GET", "https://gmail.googleapis.com/gmail/v1/users/me/threads/" + threadId + "?format=metadata&metadataHeaders=From", tok, null, null, 15000));
            JSONArray ms = th.optJSONArray("messages");
            boolean rep = false, mineLater = false;
            for (int i = 0; ms != null && i < ms.length(); i++) {
                JSONObject m = ms.optJSONObject(i);
                long t = m.optLong("internalDate", 0);
                JSONArray l = m.optJSONArray("labelIds");
                if (t <= sentMs || has(l, "DRAFT")) continue;
                if (has(l, "SENT")) mineLater = true; else rep = true;
            }
            if (mineLater) return -1;
            return rep ? 1 : 0;
        } catch (Exception e) { return -1; }
    }

    /* ───────── Gemini ───────── */
    static String gemini(JSONObject cfg, String prompt, boolean json) throws Exception {
        String key = cfg.optString("geminiKey", "");
        if (key.length() == 0) throw new Exception("沒有 Gemini 金鑰");
        String model = cfg.optString("model", "gemini-3.6-flash").replaceAll("[^A-Za-z0-9._-]", "");
        JSONObject gen = new JSONObject().put("maxOutputTokens", 4096);
        if (json) gen.put("responseMimeType", "application/json");
        JSONObject body = new JSONObject()
                .put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(new JSONObject().put("text", prompt)))))
                .put("generationConfig", gen);
        JSONObject r = new JSONObject(httpKey("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", key, body.toString(), 90000));
        JSONArray cands = r.optJSONArray("candidates");
        if (cands == null || cands.length() == 0) throw new Exception("Gemini 沒有回覆");
        JSONObject content = cands.optJSONObject(0).optJSONObject("content");
        JSONArray parts = content == null ? null : content.optJSONArray("parts");
        StringBuilder out = new StringBuilder();
        for (int i = 0; parts != null && i < parts.length(); i++) { JSONObject p = parts.optJSONObject(i); if (p != null && !p.optBoolean("thought", false)) out.append(p.optString("text", "")); }
        String text = out.toString().trim().replaceAll("^```(?:markdown|md|json)?\\s*", "").replaceAll("```\\s*$", "").trim();
        if (text.length() == 0) throw new Exception("Gemini 回覆是空的");
        return text;
    }

    /* ───────── HTTP ───────── */
    static String httpKey(String url, String key, String body, int timeout) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(10000); c.setReadTimeout(timeout); c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            c.setRequestProperty("x-goog-api-key", key);
            OutputStream os = c.getOutputStream(); os.write(body.getBytes(StandardCharsets.UTF_8)); os.close();
            return finish(c);
        } finally { c.disconnect(); }
    }

    static String http(String method, String url, String bearer, String body, String ctype, int timeout) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(10000); c.setReadTimeout(timeout); c.setRequestMethod(method);
            if (bearer != null) c.setRequestProperty("Authorization", "Bearer " + bearer);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", (ctype == null ? "application/json" : ctype) + "; charset=utf-8");
                OutputStream os = c.getOutputStream(); os.write(body.getBytes(StandardCharsets.UTF_8)); os.close();
            }
            return finish(c);
        } finally { c.disconnect(); }
    }

    private static String finish(HttpURLConnection c) throws Exception {
        int code = c.getResponseCode();
        InputStream is = code >= 200 && code < 300 ? c.getInputStream() : c.getErrorStream();
        String text = is == null ? "" : readAll(is);
        if (code < 200 || code >= 300) {
            String m = text;
            try { JSONObject e = new JSONObject(text); Object er = e.opt("error"); m = er instanceof JSONObject ? ((JSONObject) er).optString("message", text) : (e.optString("error_description", String.valueOf(er))); } catch (Exception ignore) { /* 用原文 */ }
            if (m.length() > 160) m = m.substring(0, 160);
            throw new Exception("HTTP " + code + "：" + m);
        }
        return text;
    }

    private static String readAll(InputStream is) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192]; int n;
        while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
        is.close();
        return bo.toString("UTF-8");
    }

    /* ───────── 小工具 ───────── */
    static String msg(Exception e) { String m = e.getMessage(); m = m == null ? e.getClass().getSimpleName() : m; return m.length() > 160 ? m.substring(0, 160) : m; }
    static String enc(String s) { try { return URLEncoder.encode(s, "UTF-8"); } catch (Exception e) { return s; } }
    static String clip(String s, int n) { s = s == null ? "" : s.replaceAll("\\s+", " ").trim(); return s.length() > n ? s.substring(0, n) + "…" : s; }
    static String join(List<String> a) { StringBuilder b = new StringBuilder(); for (int i = 0; i < a.size(); i++) { if (i > 0) b.append("；"); b.append(a.get(i)); } return b.toString(); }
    static boolean has(JSONArray a, String v) { for (int i = 0; a != null && i < a.length(); i++) if (v.equals(a.optString(i))) return true; return false; }
    static boolean isAd(JSONArray labels) { for (String x : AD_CATS) if (has(labels, x)) return true; return false; }
    static String hdr(JSONObject m, String name) {
        JSONObject p = m.optJSONObject("payload"); JSONArray hs = p == null ? null : p.optJSONArray("headers");
        for (int i = 0; hs != null && i < hs.length(); i++) { JSONObject h = hs.optJSONObject(i); if (h != null && name.equalsIgnoreCase(h.optString("name"))) return h.optString("value", ""); }
        return "";
    }
    static JSONArray tail(JSONArray a, int n) { if (a.length() <= n) return a; JSONArray o = new JSONArray(); for (int i = a.length() - n; i < a.length(); i++) o.put(a.opt(i)); return o; }
    static String two(int n) { return n < 10 ? "0" + n : String.valueOf(n); }
    static String dayKey(Calendar c) { return c.get(Calendar.YEAR) + "-" + two(c.get(Calendar.MONTH) + 1) + "-" + two(c.get(Calendar.DAY_OF_MONTH)); }
    static String md(long ms) { if (ms <= 0) return ""; Calendar c = Calendar.getInstance(); c.setTimeInMillis(ms); return (c.get(Calendar.MONTH) + 1) + "/" + c.get(Calendar.DAY_OF_MONTH) + " " + two(c.get(Calendar.HOUR_OF_DAY)) + ":" + two(c.get(Calendar.MINUTE)); }
    static String fmtNow() { return new SimpleDateFormat("yyyy/M/d HH:mm", Locale.TAIWAN).format(new Date()); }
    static String iso(long ms) { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US); f.setTimeZone(java.util.TimeZone.getTimeZone("UTC")); return f.format(new Date(ms)); }
    static long parseIso(String s) {
        String[] pats = {"yyyy-MM-dd'T'HH:mm:ssXXX", "yyyy-MM-dd'T'HH:mm:ss.SSSXXX", "yyyy-MM-dd'T'HH:mm:ss'Z'"};
        for (String p : pats) { try { SimpleDateFormat f = new SimpleDateFormat(p, Locale.US); if (p.endsWith("'Z'")) f.setTimeZone(java.util.TimeZone.getTimeZone("UTC")); return f.parse(s).getTime(); } catch (Exception e) { /* 下一個 */ } }
        return 0;
    }
    /** 某天的 HH:MM 毫秒；格式不對回 0。 */
    static long at(Calendar day, String hm) {
        try {
            String[] p = hm.split(":"); Calendar c = (Calendar) day.clone();
            c.set(Calendar.HOUR_OF_DAY, Integer.parseInt(p[0])); c.set(Calendar.MINUTE, Integer.parseInt(p[1])); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
            return c.getTimeInMillis();
        } catch (Exception e) { return 0; }
    }
    static boolean dayAllowed(JSONObject d, Calendar c) {
        int w = c.get(Calendar.DAY_OF_WEEK) - 1;   // 0＝週日，跟 JS 一樣
        String f = d.optString("freq", "daily");
        if ("weekdays".equals(f)) return w >= 1 && w <= 5;
        if ("custom".equals(f)) { JSONArray a = d.optJSONArray("days"); for (int i = 0; a != null && i < a.length(); i++) if (a.optInt(i, -1) == w) return true; return false; }
        return true;
    }
    static int mins(String hm, int def) { try { String[] p = hm.split(":"); return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]); } catch (Exception e) { return def; } }
    static boolean inHours(JSONObject t, long ms) {
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(ms);
        int m = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
        int s0 = mins(t.optString("from", "08:00"), 480), s1 = mins(t.optString("to", "22:00"), 1320);
        return s0 <= s1 ? (m >= s0 && m < s1) : (m >= s0 || m < s1);
    }
    /** 把時間推到下一個允許的時段開始（已在時段內就不動）。 */
    static long intoHours(JSONObject t, long ms) {
        if (inHours(t, ms)) return ms;
        int s0 = mins(t.optString("from", "08:00"), 480);
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(ms);
        c.set(Calendar.HOUR_OF_DAY, s0 / 60); c.set(Calendar.MINUTE, s0 % 60); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= ms) c.add(Calendar.DAY_OF_YEAR, 1);
        return c.getTimeInMillis();
    }
    /** 重複的項目時間已過 → 推到下一次（同桌面 freshTodos／雲端 triage.fresh_todos）。 */
    static long nextDue(long due, long rep, long now) {
        if (due > 0 && rep > 0 && due <= now) due += ((now - due) / rep + 1) * rep;
        return due;
    }
    /** ★ v2.6.193：只回還沒到時間或沒設時間的（依時間排，沒設時間的放最後）；時間已過的單次項目只算數量放進 pastOut[0]。 */
    static JSONArray todoRows(JSONObject cfg, long now, int[] pastOut) throws Exception {
        JSONArray out = new JSONArray(), a = cfg.optJSONArray("todos");
        List<long[]> idx = new ArrayList<>();
        int past = 0;
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i);
            long due = nextDue(x.optLong("alertTime", 0), x.optLong("rep", 0), now);
            if (due > 0 && due < now) { past++; continue; }
            idx.add(new long[]{due <= 0 ? Long.MAX_VALUE : due, i});
        }
        java.util.Collections.sort(idx, new java.util.Comparator<long[]>() { @Override public int compare(long[] p, long[] q) { return Long.compare(p[0], q[0]); } });
        for (int k = 0; k < idx.size() && k < 40; k++) {
            JSONObject x = a.optJSONObject((int) idx.get(k)[1]);
            long due = idx.get(k)[0] == Long.MAX_VALUE ? 0 : idx.get(k)[0];
            out.put(new JSONObject().put("text", clip(x.optString("text"), 200)).put("due", md(due)));
        }
        if (pastOut != null && pastOut.length > 0) pastOut[0] = past;
        return out;
    }

    /** 狀態（給設定卡片顯示）。 */
    static JSONObject status(Context c) {
        JSONObject st = readObj(c, K_STATE), r = new JSONObject();
        try {
            r.put("on", readObj(c, K_CFG).optBoolean("on", false));
            r.put("next", st.optLong("next", 0));
            r.put("lastRun", st.optLong("lastRun", 0));
            r.put("lastNote", st.optString("lastNote", ""));
            r.put("lastError", st.optString("lastError", ""));
            r.put("pending", st.optJSONArray("items") == null ? 0 : st.optJSONArray("items").length());
            r.put("cloudOk", st.optLong("cloudOk", 0));   // ★ v2.6.187
            r.put("cloudErr", st.optString("cloudErr", ""));
            r.put("calGranted", calGranted(c));
        } catch (Exception e) { /* */ }
        return r;
    }

    /* ───────── ★ v2.6.187：雲端分身（統一提醒）——手機當資料來源＋接收 ───────── */
    static final long CLOUD_EVERY_MS = 15L * 60000L;
    static final long CLOUD_FINE_MS = 60L * 60000L;

    static boolean cloudOn(JSONObject cfg) {
        JSONObject cl = cfg.optJSONObject("cloud");
        return cl != null && cl.optBoolean("on", false) && cl.optString("url", "").startsWith("http") && cl.optString("key", "").length() > 0;
    }
    static boolean cloudFine(JSONObject st, long now) { return now - st.optLong("cloudOk", 0) < CLOUD_FINE_MS; }

    static boolean calGranted(Context c) {
        return ContextCompat.checkSelfPermission(c, Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    /** 手機上的行事曆清單（App 讓使用者勾選要上傳的 Outlook 行事曆）。 */
    static JSONArray listCalendars(Context c) throws Exception {
        JSONArray out = new JSONArray();
        if (!calGranted(c)) return out;
        String[] proj = { CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_DISPLAY_NAME, CalendarContract.Calendars.ACCOUNT_NAME, CalendarContract.Calendars.ACCOUNT_TYPE };
        Cursor cur = c.getContentResolver().query(CalendarContract.Calendars.CONTENT_URI, proj, null, null, null);
        try {
            while (cur != null && cur.moveToNext()) {
                String acc = cur.getString(2) == null ? "" : cur.getString(2), type = cur.getString(3) == null ? "" : cur.getString(3);
                String low = (type + " " + acc).toLowerCase(Locale.US);
                boolean ol = low.contains("exchange") || low.contains("outlook") || low.contains("office") || low.contains("microsoft") || low.contains("hotmail") || low.contains("live.com") || low.contains(".eas");
                out.put(new JSONObject().put("id", String.valueOf(cur.getLong(0))).put("name", cur.getString(1) == null ? "" : cur.getString(1))
                        .put("account", acc).put("type", type).put("outlook", ol).put("google", low.contains("com.google")));
            }
        } finally { if (cur != null) cur.close(); }
        return out;
    }

    /** 讀選定的行事曆：今天 00:00 起 days 天的每一次行程（格式同電腦版引擎 /outlook/snapshot 的 events）。 */
    static JSONArray readCal(Context c, JSONArray ids, int days) throws Exception {
        JSONArray out = new JSONArray();
        if (ids == null || ids.length() == 0) return out;
        if (!calGranted(c)) throw new Exception("沒有讀取行事曆的權限");
        Calendar d0 = Calendar.getInstance();
        d0.set(Calendar.HOUR_OF_DAY, 0); d0.set(Calendar.MINUTE, 0); d0.set(Calendar.SECOND, 0); d0.set(Calendar.MILLISECOND, 0);
        long begin = d0.getTimeInMillis(), end = System.currentTimeMillis() + days * 86400000L;
        Uri.Builder ub = CalendarContract.Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(ub, begin); ContentUris.appendId(ub, end);
        StringBuilder sel = new StringBuilder(CalendarContract.Instances.CALENDAR_ID + " IN (");
        String[] args = new String[ids.length()];
        for (int i = 0; i < ids.length(); i++) { sel.append(i == 0 ? "?" : ",?"); args[i] = ids.optString(i); }
        sel.append(")");
        String[] proj = { CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN, CalendarContract.Instances.END,
                CalendarContract.Instances.ALL_DAY, CalendarContract.Instances.EVENT_LOCATION, CalendarContract.Instances.STATUS,
                CalendarContract.Instances.SELF_ATTENDEE_STATUS, CalendarContract.Instances.ORGANIZER, CalendarContract.Instances.RRULE, CalendarContract.Instances.ORIGINAL_ID };
        List<JSONObject> rows = new ArrayList<>();
        java.util.Map<String, Integer> count = new java.util.HashMap<>();
        Cursor cur = c.getContentResolver().query(ub.build(), proj, sel.toString(), args, CalendarContract.Instances.BEGIN + " ASC");
        try {
            while (cur != null && cur.moveToNext() && rows.size() < 400) {
                String id = String.valueOf(cur.getLong(0));
                boolean allDay = cur.getInt(4) == 1;
                long b = cur.getLong(2), e = cur.getLong(3);
                int self = cur.getInt(7);
                int resp = self == 1 ? 3 : self == 2 ? 4 : self == 3 ? 5 : self == 4 ? 2 : 3;
                JSONObject ev = new JSONObject().put("id", id).put("summary", cur.getString(1) == null ? "(無標題)" : cur.getString(1))
                        .put("start", isoLocal(b, allDay)).put("end", isoLocal(e, allDay)).put("all_day", allDay)
                        .put("location", cur.getString(5) == null ? "" : cur.getString(5))
                        .put("meeting_status", cur.getInt(6) == CalendarContract.Events.STATUS_CANCELED ? 5 : 1).put("response", resp)
                        .put("organizer", cur.getString(8) == null ? "" : cur.getString(8))
                        .put("recurring", (cur.getString(9) != null && cur.getString(9).length() > 0) || (cur.getString(10) != null && cur.getString(10).length() > 0));
                rows.add(ev);
                Integer n = count.get(id); count.put(id, n == null ? 1 : n + 1);
            }
        } finally { if (cur != null) cur.close(); }
        for (JSONObject ev : rows) { if (count.get(ev.optString("id")) > 1) ev.put("recurring", true); out.put(ev); }
        return out;
    }

    /** 毫秒 → 當地時間、不帶時區的 ISO；整天的行程（UTC 午夜）用 UTC 的日期。 */
    static String isoLocal(long ms, boolean allDay) {
        SimpleDateFormat f = new SimpleDateFormat(allDay ? "yyyy-MM-dd'T'00:00:00" : "yyyy-MM-dd'T'HH:mm:ss", Locale.US);
        if (allDay) f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(ms));
    }

    /** 跟雲端同步一次：上傳 Outlook 行事曆（14 分鐘內送過就不重送）、取回提醒與已處理狀態。 */
    static String runCloud(Context c, JSONObject cfg) throws Exception {
        JSONObject cl = cfg.optJSONObject("cloud");
        long now = System.currentTimeMillis();
        JSONObject st0 = readObj(c, K_STATE);
        JSONObject body = new JSONObject().put("device_id", cl.optString("device", "")).put("device_name", cl.optString("name", "手機"));
        long cursor = Math.max(st0.optLong("cloudCursor", -1), cl.optLong("cursor", -1));
        if (cursor >= 0) body.put("cursor", cursor);
        boolean hold = cl.optBoolean("hold", false);   // ★ v2.6.188：鎖定中不取回提醒
        if (hold) body.put("hold", true);
        if (cl.optJSONObject("remPatch") != null) body.put("rem_cfg", cl.optJSONObject("remPatch"));   // ★ v2.6.194
        boolean calSent = false;
        String calErr = "";
        JSONArray ids = cl.optJSONArray("calIds");
        if (ids != null && ids.length() > 0 && now - st0.optLong("calAt", 0) >= 14L * 60000L) {
            try { body.put("ocal", new JSONObject().put("events", readCal(c, ids, 7))); calSent = true; }
            catch (Exception e) { calErr = "讀行事曆失敗：" + msg(e); }
        }
        String url = cl.optString("url").replaceAll("/+$", "") + "/sync/phone";
        JSONObject r = new JSONObject(http("POST", url, cl.optString("key"), body.toString(), "application/json", 30000));
        JSONArray items = hold ? null : r.optJSONArray("items");
        int n = 0;
        for (int i = 0; items != null && i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null) continue;
            JSONObject p = it.optJSONObject("payload"); if (p == null) p = new JSONObject();
            if ("notify".equals(it.optString("kind"))) {
                String src = p.optString("source", "cloud"), title = p.optString("title", "☁️ 雲端分身"), b = p.optString("body", "");
                storeItem(c, new JSONObject().put("kind", "attention".equals(src) ? "attention" : ("digest".equals(src) ? "digest" : "cloud"))
                        .put("title", title).put("body", b).put("at", now).put("rem", p.optJSONArray("rem") == null ? new JSONArray() : p.optJSONArray("rem")).put("cloud", true));
                if (cfg.optBoolean("os", true) && !cfg.optBoolean("lockHide", false)) notifyUser(c, "digest".equals(src) ? "digest" : "attention", title, clip(b.replace("**", "").replaceAll("\\[([^\\]]*)\\]\\([^)]*\\)", "$1"), 200));
                n++;
            } else if ("rem_ack".equals(it.optString("kind"))) {
                storeItem(c, new JSONObject().put("kind", "rem_ack").put("payload", p).put("at", now));
            }
        }
        synchronized (LOCK) {
            JSONObject st = readObj(c, K_STATE);
            if (!hold) st.put("cloudCursor", r.optLong("cursor", cursor));
            st.put("cloudOk", now); st.put("cloudAt", now); st.put("cloudErr", calErr);
            if (calSent) st.put("calAt", now);
            if (r.optJSONObject("digest") != null) st.put("cloudDigest", r.optJSONObject("digest"));
            if (r.optJSONObject("rem_cfg") != null) st.put("remCfg", r.optJSONObject("rem_cfg"));   // ★ v2.6.194
            if (r.has("rem_on") && !r.isNull("rem_on")) st.put("remOn", r.optBoolean("rem_on"));
            write(c, K_STATE, st);
        }
        return "雲端同步" + (n > 0 ? "：收到 " + n + " 則提醒" : "") + (calSent ? "（已上傳 Outlook 行事曆）" : "");
    }

    static void storeItem(Context c, JSONObject item) {
        synchronized (LOCK) {
            try {
                JSONObject st = readObj(c, K_STATE);
                JSONArray items = st.optJSONArray("items"); if (items == null) items = new JSONArray();
                items.put(item);
                st.put("items", tail(items, 40));
                write(c, K_STATE, st);
            } catch (Exception e) { /* */ }
        }
    }
}
