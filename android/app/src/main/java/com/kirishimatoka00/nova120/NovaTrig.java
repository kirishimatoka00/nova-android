package com.kirishimatoka00.nova120;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.provider.CalendarContract;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * NovaTrig — 主動 NOVA 第三階段的原生端：情境觸發、App 關掉時推進長期目標、通知上的允許／拒絕按鈕。
 *
 * 版本紀錄（本檔）
 *   v2.6.204 2026-12-21  新檔（使用者要求：三階段都做；第三階段要重新編譯 APK）。搭配 nova-triggers.js v1.0.0-android.1、
 *                        nova-goals.js v1.1.0-android.1、nova-approvals.js v1.1.0-android.1、NovaAway.java／NovaAwayPlugin.java v2.6.204、
 *                        NovaTrigReceiver.java、NovaTrigJob.java、MainActivity.java v2.6.204、AndroidManifest.xml。
 *     ① 情境觸發（規則由 JS 交來，存 SharedPreferences nova_trig）：
 *        ・place：到了某個地點（到家／到公司／自訂）。每次背景醒來（約 15 分鐘）讀系統最後一次的位置（不主動開 GPS，省電），
 *          從「範圍外」變成「範圍內」才算到達。App 關著時要「一律允許」位置權限（背景定位）才讀得到。
 *        ・charging：開始充電；wifi：連上不計費網路（Wi-Fi）。用系統排程工作的條件（充電中／不計費網路）叫醒，每條規則有冷卻時間（預設 12 小時）。
 *        ・cal_soon：手機行事曆的行程快開始（預設 30 分鐘前；同一個行程只提一次；要行事曆權限）。
 *        觸發時：App 在前景 → 放進 fires 給 JS（JS 每 2 分鐘來拿）；App 不在前景 → 跳通知，mode=ask 時有「▶ 執行／✖ 略過」按鈕。
 *          ▶ 執行：規則有勾「交給雲端分身」且雲端有設定 → 這裡直接 POST /sync/task；否則打開 App，由 JS 交給通知對話交辦。
 *        限制：安靜時段不觸發（跳過、不補）；每天最多 maxPerDay 次（預設 6）。
 *     ② 長期目標：JS 交來下一個要推進的目標一步（goal：id、title、at、text、est）。時間到、App 不在前景、有雲端設定 → POST /sync/task，
 *        結果放進 items 給 JS（JS 接手收結果）；之後每次醒來看一次這個雲端任務，完成就跳一則「這一步完成了」通知。每次交接只送一步（token 上限由 JS 先算過）。
 *     ③ 等你決定：JS 在 App 不在前景時呼叫 apprNotify → 跳一則有「✅ 允許／⛔ 拒絕」按鈕的通知；按了記進 decisions，JS 來拿（App 在背景仍在跑時幾秒內就生效）。
 */
public final class NovaTrig {
    static final String PREFS = "nova_trig";
    static final String CHANNEL = "nova_trig";
    static final String ACT_GO = "com.kirishimatoka00.nova120.TRIG_GO";
    static final String ACT_NO = "com.kirishimatoka00.nova120.TRIG_NO";
    static final String ACT_APPR = "com.kirishimatoka00.nova120.APPR";
    static final String EXTRA_GO = "nova_trig_go";
    static final int JOB_CHARGE = 7410, JOB_WIFI = 7411;
    static final long EVERY_MS = 15L * 60000L;
    private static final Object LOCK = new Object();

    private NovaTrig() {}

    static SharedPreferences sp(Context c) { return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static JSONObject obj(Context c, String k) {
        try { String s = sp(c).getString(k, null); if (s != null && s.length() > 0) return new JSONObject(s); } catch (Exception e) { /* */ }
        return new JSONObject();
    }
    static void put(Context c, String k, Object v) { sp(c).edit().putString(k, String.valueOf(v)).apply(); }
    static JSONObject cfg(Context c) { return obj(c, "cfg"); }
    static JSONObject st(Context c) { return obj(c, "state"); }
    static JSONArray arr(JSONObject o, String k) { JSONArray a = o.optJSONArray(k); return a == null ? new JSONArray() : a; }

    /* ───────── 設定 ───────── */
    static void configure(Context c, JSONObject cfg) {
        synchronized (LOCK) {
            JSONObject old = cfg(c);
            put(c, "cfg", cfg);
            try {   // 目標換了（或 JS 已經自己送出）就清掉舊的待送
                JSONObject s = st(c);
                JSONObject g = cfg.optJSONObject("goal");
                if (g == null || !g.optString("id").equals(old.optJSONObject("goal") == null ? "" : old.optJSONObject("goal").optString("id")) || g.optLong("at") != (old.optJSONObject("goal") == null ? 0 : old.optJSONObject("goal").optLong("at"))) s.remove("goalDone");
                put(c, "state", s);
            } catch (Exception e) { /* */ }
        }
        scheduleJobs(c);
        try { NovaAway.schedule(c); } catch (Throwable t) { /* */ }
    }
    static boolean on(JSONObject cfg) { return cfg.optBoolean("on", false); }
    static boolean hasKind(JSONObject cfg, String kind) {
        JSONArray r = arr(cfg, "rules");
        for (int i = 0; i < r.length(); i++) { JSONObject x = r.optJSONObject(i); if (x != null && kind.equals(x.optString("kind")) && x.optBoolean("on", true)) return true; }
        return false;
    }
    static boolean cloudOk(JSONObject cfg) {
        JSONObject cl = cfg.optJSONObject("cloud");
        return cl != null && cl.optString("url").startsWith("http") && cl.optString("key").length() > 0;
    }

    /** 給 NovaAway.nextWake 用：0＝不用醒。 */
    static long nextWake(Context c) {
        JSONObject cfg = cfg(c), s = st(c);
        long now = System.currentTimeMillis(), best = 0;
        if (!on(cfg)) return 0;
        if (hasKind(cfg, "place") || hasKind(cfg, "cal_soon") || s.optJSONObject("goalSent") != null) best = Math.max(s.optLong("lastRun", 0) + EVERY_MS, now + 60000L);
        JSONObject g = cfg.optJSONObject("goal");
        if (g != null && !s.optBoolean("goalDone", false) && cloudOk(cfg) && g.optLong("at", 0) > 0) {
            long w = Math.max(g.optLong("at"), now + 60000L);
            if (best == 0 || w < best) best = w;
        }
        return best;
    }

    static boolean inQuiet(JSONObject cfg, long ms) {
        String q = cfg.optString("quiet", "");
        if (!q.matches("\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}")) return false;
        String[] ab = q.split("-");
        int a = NovaAway.mins(ab[0], 0), b = NovaAway.mins(ab[1], 0);
        Calendar k = Calendar.getInstance(); k.setTimeInMillis(ms);
        int m = k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE);
        return a <= b ? (m >= a && m < b) : (m >= a || m < b);
    }

    /* ───────── 背景醒來時（NovaAway.runDue 先呼叫這裡） ───────── */
    static String runDue(Context c) {
        JSONObject cfg = cfg(c);
        if (!on(cfg)) return "";
        if (NovaWake.appVisible) return "";
        StringBuilder note = new StringBuilder();
        long now = System.currentTimeMillis();
        try { checkPlaces(c, cfg); } catch (Throwable t) { note.append("地點：").append(t.getClass().getSimpleName()).append("；"); }
        try { checkCal(c, cfg); } catch (Throwable t) { note.append("行事曆：").append(t.getClass().getSimpleName()).append("；"); }
        try { note.append(runGoal(c, cfg)); } catch (Throwable t) { note.append("目標：").append(NovaAway.msg(new Exception(t))).append("；"); }
        try { pollGoal(c, cfg); } catch (Throwable t) { /* */ }
        synchronized (LOCK) { try { JSONObject s = st(c); s.put("lastRun", now); s.put("lastNote", note.toString()); put(c, "state", s); } catch (Exception e) { /* */ } }
        return note.toString();
    }

    /* ── 地點 ── */
    @SuppressWarnings("MissingPermission")
    static Location lastLoc(Context c) {
        if (ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return null;
        LocationManager m = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        if (m == null) return null;
        Location best = null;
        for (String p : m.getProviders(false)) {
            try { Location l = m.getLastKnownLocation(p); if (l != null && (best == null || l.getTime() > best.getTime())) best = l; } catch (Exception e) { /* */ }
        }
        if (best != null && System.currentTimeMillis() - best.getTime() > 45L * 60000L) return null;   // 太舊不用
        return best;
    }
    static void checkPlaces(Context c, JSONObject cfg) throws Exception {
        if (!hasKind(cfg, "place")) return;
        Location l = lastLoc(c);
        if (l == null) return;
        JSONObject s = st(c), inside = s.optJSONObject("inside"); if (inside == null) inside = new JSONObject();
        JSONArray r = arr(cfg, "rules");
        for (int i = 0; i < r.length(); i++) {
            JSONObject x = r.optJSONObject(i);
            if (x == null || !"place".equals(x.optString("kind")) || !x.optBoolean("on", true)) continue;
            JSONObject p = x.optJSONObject("place"); if (p == null) continue;
            float[] d = new float[1];
            Location.distanceBetween(l.getLatitude(), l.getLongitude(), p.optDouble("lat"), p.optDouble("lon"), d);
            double rad = Math.max(80, p.optDouble("r", 200)) + Math.min(300, l.hasAccuracy() ? l.getAccuracy() : 0);
            boolean in = d[0] <= rad;
            String id = x.optString("id");
            boolean was = inside.has(id) ? inside.optBoolean(id) : in;   // 第一次看到不算到達
            inside.put(id, in);
            if (in && !was) fire(c, cfg, x, "到了「" + p.optString("name", "地點") + "」");
        }
        synchronized (LOCK) { JSONObject s2 = st(c); s2.put("inside", inside); put(c, "state", s2); }
    }

    /* ── 行程快開始 ── */
    static void checkCal(Context c, JSONObject cfg) throws Exception {
        if (!hasKind(cfg, "cal_soon")) return;
        if (ContextCompat.checkSelfPermission(c, Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) return;
        JSONArray r = arr(cfg, "rules");
        long now = System.currentTimeMillis();
        for (int i = 0; i < r.length(); i++) {
            JSONObject x = r.optJSONObject(i);
            if (x == null || !"cal_soon".equals(x.optString("kind")) || !x.optBoolean("on", true)) continue;
            long lead = Math.max(5, Math.min(240, x.optInt("lead", 30))) * 60000L;
            Uri.Builder b = CalendarContract.Instances.CONTENT_URI.buildUpon();
            ContentUris.appendId(b, now); ContentUris.appendId(b, now + lead + EVERY_MS);
            String[] proj = {CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.BEGIN, CalendarContract.Instances.TITLE, CalendarContract.Instances.ALL_DAY, CalendarContract.Instances.EVENT_LOCATION};
            try (Cursor cur = c.getContentResolver().query(b.build(), proj, null, null, CalendarContract.Instances.BEGIN + " ASC")) {
                if (cur == null) continue;
                while (cur.moveToNext()) {
                    if (cur.getInt(3) == 1) continue;
                    long begin = cur.getLong(1);
                    if (begin < now || begin > now + lead) continue;
                    String key = x.optString("id") + ":" + cur.getLong(0) + ":" + begin;
                    if (seen(c, key)) continue;
                    String title = cur.getString(2) == null ? "（無標題）" : cur.getString(2), loc = cur.getString(4) == null ? "" : cur.getString(4);
                    fire(c, cfg, x, "「" + NovaAway.clip(title, 60) + "」" + NovaAway.md(begin).replaceAll("^\\S+ ", "") + " 開始" + (loc.length() > 0 ? "（" + NovaAway.clip(loc, 40) + "）" : ""));
                }
            }
        }
    }
    static boolean seen(Context c, String key) {
        synchronized (LOCK) {
            try {
                JSONObject s = st(c); JSONArray a = arr(s, "seenEv");
                for (int i = 0; i < a.length(); i++) if (key.equals(a.optString(i))) return true;
                a.put(key); s.put("seenEv", NovaAway.tail(a, 200)); put(c, "state", s);
            } catch (Exception e) { /* */ }
            return false;
        }
    }

    /* ── 充電、Wi-Fi（系統排程工作的條件） ── */
    static void scheduleJobs(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        JSONObject cfg = cfg(c);
        boolean ch = on(cfg) && hasKind(cfg, "charging"), wf = on(cfg) && hasKind(cfg, "wifi");
        if (!ch) js.cancel(JOB_CHARGE); else if (js.getPendingJob(JOB_CHARGE) == null) scheduleJob(c, JOB_CHARGE, 0);
        if (!wf) js.cancel(JOB_WIFI); else if (js.getPendingJob(JOB_WIFI) == null) scheduleJob(c, JOB_WIFI, 0);
    }
    static void scheduleJob(Context c, int id, long latency) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        JobInfo.Builder b = new JobInfo.Builder(id, new ComponentName(c, NovaTrigJob.class)).setPersisted(true);
        if (latency > 0) b.setMinimumLatency(latency);
        if (id == JOB_CHARGE) b.setRequiresCharging(true); else b.setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED);
        try { js.schedule(b.build()); } catch (Exception e) { /* 例如沒有開機權限：下次設定時再排 */ }
    }
    /** NovaTrigJob 叫醒時。回傳下次最早什麼時候再排（毫秒延遲）。 */
    static long onJob(Context c, int id) {
        JSONObject cfg = cfg(c);
        String kind = id == JOB_CHARGE ? "charging" : "wifi";
        long minCool = 0;
        if (!on(cfg)) return -1;
        JSONArray r = arr(cfg, "rules");
        long now = System.currentTimeMillis();
        for (int i = 0; i < r.length(); i++) {
            JSONObject x = r.optJSONObject(i);
            if (x == null || !kind.equals(x.optString("kind")) || !x.optBoolean("on", true)) continue;
            long cool = (long) (Math.max(1, Math.min(72, x.optDouble("cool", 12))) * 3600000L);
            long last = st(c).optJSONObject("lastFire") == null ? 0 : st(c).optJSONObject("lastFire").optLong(x.optString("id"), 0);
            if (now - last >= cool) fire(c, cfg, x, id == JOB_CHARGE ? "開始充電" : "連上 Wi-Fi");
            minCool = minCool == 0 ? cool : Math.min(minCool, cool);
        }
        return minCool == 0 ? -1 : minCool;
    }

    /* ── 觸發 ── */
    static void fire(Context c, JSONObject cfg, JSONObject rule, String why) {
        long now = System.currentTimeMillis();
        String rid = rule.optString("id");
        JSONObject f = new JSONObject();
        synchronized (LOCK) {
            try {
                JSONObject s = st(c);
                JSONObject lf = s.optJSONObject("lastFire"); if (lf == null) lf = new JSONObject();
                lf.put(rid, now); s.put("lastFire", lf);
                if (inQuiet(cfg, now)) { put(c, "state", s); return; }
                String dk = NovaAway.dayKey(Calendar.getInstance());
                int n = dk.equals(s.optString("day")) ? s.optInt("dayN", 0) : 0;
                if (n >= Math.max(1, cfg.optInt("maxPerDay", 6))) { put(c, "state", s); return; }
                s.put("day", dk); s.put("dayN", n + 1);
                f.put("id", "f" + now); f.put("rule", rid); f.put("why", why); f.put("at", now); f.put("bg", !NovaWake.appVisible); f.put("st", "new");
                JSONArray fs = arr(s, "fires"); fs.put(f); s.put("fires", NovaAway.tail(fs, 40));
                put(c, "state", s);
            } catch (Exception e) { return; }
        }
        if (NovaWake.appVisible) return;   // JS 會來拿
        notifyFire(c, cfg, rule, f.optString("id"), why);
    }
    static void ensureChannel(NotificationManager nm) {
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "NOVA 情境觸發與等你決定", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("到家、充電、行程快開始時的主動提醒，以及需要你允許的事");
            nm.createNotificationChannel(ch);
        }
    }
    static PendingIntent openApp(Context c, int req, String goFire) {
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra(NovaAway.EXTRA_OPEN, true);
        if (goFire != null) open.putExtra(EXTRA_GO, goFire);
        return PendingIntent.getActivity(c, req, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static PendingIntent bcast(Context c, int req, String action, String id, boolean ok) {
        Intent i = new Intent(c, NovaTrigReceiver.class).setAction(action).putExtra("id", id).putExtra("ok", ok);
        return PendingIntent.getBroadcast(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static int nid(String id) { return 9500 + Math.abs(id.hashCode() % 400); }
    static void notifyFire(Context c, JSONObject cfg, JSONObject rule, String fid, String why) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        ensureChannel(nm);
        String title = "📍 " + why, action = rule.optString("action", "");
        String text = (rule.optString("title").length() > 0 ? rule.optString("title") + "：" : "") + (action.length() > 0 ? action : "（只是提醒）");
        int id = nid(fid);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(c.getApplicationInfo().icon).setContentTitle(title).setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setAutoCancel(true)
                .setContentIntent(openApp(c, id, null));
        if ("ask".equals(rule.optString("mode")) && action.length() > 0) {
            boolean viaCloud = rule.optBoolean("cloud", false) && cloudOk(cfg);
            PendingIntent go = viaCloud ? bcast(c, id * 2, ACT_GO, fid, true) : openApp(c, id * 2, fid);
            b.addAction(0, viaCloud ? "▶ 交給雲端分身" : "▶ 交給 NOVA", go);
            b.addAction(0, "✖ 略過", bcast(c, id * 2 + 1, ACT_NO, fid, false));
        }
        try { nm.notify(id, b.build()); } catch (SecurityException e) { /* 沒有通知權限 */ }
    }
    static JSONObject findRule(JSONObject cfg, String rid) {
        JSONArray r = arr(cfg, "rules");
        for (int i = 0; i < r.length(); i++) { JSONObject x = r.optJSONObject(i); if (x != null && rid.equals(x.optString("id"))) return x; }
        return null;
    }
    static void setFire(Context c, String fid, String stv, String extra) {
        synchronized (LOCK) {
            try {
                JSONObject s = st(c); JSONArray fs = arr(s, "fires");
                for (int i = 0; i < fs.length(); i++) { JSONObject f = fs.optJSONObject(i); if (f != null && fid.equals(f.optString("id"))) { f.put("st", stv); if (extra != null) f.put("note", extra); } }
                s.put("fires", fs); put(c, "state", s);
            } catch (Exception e) { /* */ }
        }
    }
    static JSONObject getFire(Context c, String fid) {
        JSONArray fs = arr(st(c), "fires");
        for (int i = 0; i < fs.length(); i++) { JSONObject f = fs.optJSONObject(i); if (f != null && fid.equals(f.optString("id"))) return f; }
        return null;
    }
    /** 通知上的「交給雲端分身」：在背景執行緒呼叫。 */
    static void goCloud(Context c, String fid) {
        JSONObject cfg = cfg(c), f = getFire(c, fid);
        if (f == null) return;
        JSONObject rule = findRule(cfg, f.optString("rule"));
        if (rule == null || !cloudOk(cfg)) { setFire(c, fid, "err", "雲端沒有設定"); return; }
        try {
            String tid = sendTask(cfg, "（情境觸發：" + f.optString("why") + "）\n" + rule.optString("action"));
            setFire(c, fid, "cloud", tid);
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(nid(fid));
        } catch (Exception e) { setFire(c, fid, "err", NovaAway.msg(e)); }
    }
    static String sendTask(JSONObject cfg, String text) throws Exception {
        JSONObject cl = cfg.optJSONObject("cloud");
        JSONObject body = new JSONObject();
        body.put("text", text); body.put("device_id", cl.optString("device")); body.put("device_name", cl.optString("name", "手機")); body.put("source", "手機");
        String r = NovaAway.http("POST", cl.optString("url").replaceAll("/+$", "") + "/sync/task", cl.optString("key"), body.toString(), "application/json", 20000);
        JSONObject j = new JSONObject(r);
        String tid = j.optJSONObject("task") == null ? "" : j.optJSONObject("task").optString("id");
        if (tid.length() == 0) throw new Exception("雲端沒有回傳任務編號");
        return tid;
    }

    /* ── 長期目標 ── */
    static String runGoal(Context c, JSONObject cfg) throws Exception {
        JSONObject g = cfg.optJSONObject("goal");
        if (g == null || !cloudOk(cfg)) return "";
        JSONObject s = st(c);
        if (s.optBoolean("goalDone", false) || s.optJSONObject("goalSent") != null) return "";
        long now = System.currentTimeMillis();
        if (g.optLong("at", 0) <= 0 || g.optLong("at") > now) return "";
        if (inQuiet(cfg, now) && g.optBoolean("respectQuiet", false)) return "";
        String tid = sendTask(cfg, g.optString("text"));
        synchronized (LOCK) {
            JSONObject s2 = st(c);
            JSONObject sent = new JSONObject(); sent.put("goal", g.optString("id")); sent.put("task", tid); sent.put("at", now); sent.put("title", g.optString("title")); sent.put("est", g.optInt("est", 0));
            s2.put("goalSent", sent); s2.put("goalDone", true);
            JSONArray q = arr(s2, "goalLog"); q.put(sent); s2.put("goalLog", NovaAway.tail(q, 20));
            put(c, "state", s2);
        }
        return "目標「" + NovaAway.clip(g.optString("title"), 20) + "」交給雲端；";
    }
    static void pollGoal(Context c, JSONObject cfg) throws Exception {
        JSONObject sent = st(c).optJSONObject("goalSent");
        if (sent == null || sent.optBoolean("notified", false) || !cloudOk(cfg)) return;
        JSONObject cl = cfg.optJSONObject("cloud");
        String r = NovaAway.http("GET", cl.optString("url").replaceAll("/+$", "") + "/sync/tasks", cl.optString("key"), null, null, 15000);
        JSONArray ts = new JSONObject(r).optJSONArray("tasks");
        for (int i = 0; ts != null && i < ts.length(); i++) {
            JSONObject t = ts.optJSONObject(i);
            if (t == null || !sent.optString("task").equals(t.optString("id"))) continue;
            String stv = t.optString("status");
            if ("done".equals(stv) || "failed".equals(stv) || "stopped".equals(stv)) {
                NovaAway.notifyUser(c, "goal", "🎯 " + NovaAway.clip(sent.optString("title"), 40) + "：這一步" + ("done".equals(stv) ? "完成了" : "沒有完成"), "打開 NOVA 看進度與下一步。");
                synchronized (LOCK) { JSONObject s2 = st(c); JSONObject x = s2.optJSONObject("goalSent"); if (x != null) { x.put("notified", true); s2.put("goalSent", x); put(c, "state", s2); } }
            }
        }
    }

    /* ── 等你決定（通知按鈕） ── */
    static void apprNotify(Context c, String id, String title, String body) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        ensureChannel(nm);
        int n = nid(id);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(c.getApplicationInfo().icon).setContentTitle("🗳 等你決定：" + NovaAway.clip(title, 60)).setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true)
                .setContentIntent(openApp(c, n, null))
                .addAction(0, "✅ 允許", bcast(c, n * 2, ACT_APPR, id, true))
                .addAction(0, "⛔ 拒絕", bcast(c, n * 2 + 1, ACT_APPR, id, false));
        try { nm.notify(n, b.build()); } catch (SecurityException e) { /* */ }
    }
    static void apprCancel(Context c, String id) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(nid(id));
    }
    static void decide(Context c, String id, boolean ok) {
        synchronized (LOCK) {
            try { JSONObject s = st(c); JSONArray d = arr(s, "decisions"); JSONObject x = new JSONObject(); x.put("id", id); x.put("ok", ok); x.put("at", System.currentTimeMillis()); d.put(x); s.put("decisions", NovaAway.tail(d, 50)); put(c, "state", s); } catch (Exception e) { /* */ }
        }
        apprCancel(c, id);
    }
    static void goFromIntent(Context c, String fid) { if (fid != null && fid.length() > 0) setFire(c, fid, "go", null); }

    /** JS 取回：觸發紀錄、目標交接、允許／拒絕。取走後清掉已交出的部分。 */
    static JSONObject pull(Context c) {
        synchronized (LOCK) {
            JSONObject s = st(c), out = new JSONObject();
            try {
                out.put("fires", arr(s, "fires"));
                out.put("decisions", arr(s, "decisions"));
                out.put("goalLog", arr(s, "goalLog"));
                out.put("lastRun", s.optLong("lastRun", 0)); out.put("lastNote", s.optString("lastNote", ""));
                out.put("dayN", NovaAway.dayKey(Calendar.getInstance()).equals(s.optString("day")) ? s.optInt("dayN", 0) : 0);
                out.put("loc", ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED);
                out.put("bgLoc", Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(c, "android.permission.ACCESS_BACKGROUND_LOCATION") == PackageManager.PERMISSION_GRANTED);
                out.put("cal", ContextCompat.checkSelfPermission(c, Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED);
                s.put("fires", new JSONArray()); s.put("decisions", new JSONArray()); s.put("goalLog", new JSONArray());
                JSONObject sent = s.optJSONObject("goalSent");
                if (sent != null) s.remove("goalSent");   // JS 收到交接就由 JS 接手收結果
                put(c, "state", s);
            } catch (Exception e) { /* */ }
            return out;
        }
    }
    /** App 開著時 JS 每 2 分鐘呼叫：看地點與行程（觸發放進 fires）。 */
    static void checkNow(Context c) {
        JSONObject cfg = cfg(c);
        if (!on(cfg)) return;
        try { checkPlaces(c, cfg); } catch (Throwable t) { /* */ }
        try { checkCal(c, cfg); } catch (Throwable t) { /* */ }
    }
}
