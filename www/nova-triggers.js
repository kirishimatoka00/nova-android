/* ═══════════════════════════════════════════════════════════
   nova-triggers.js（Android）— 📍 情境觸發（到家／到公司、開始充電、連上 Wi-Fi、行程快開始）＋與原生 NovaTrig 的交接
   目前版本：v1.0.2-android.1（概念對標 Meta Muse 的「在對的時候主動出現」）
   最後更新：2026-12-21

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.2-android.1 (2026-12-21) App v2.6.207。更正 v1.0.1-android.1 的說法：--nv-input 在 nova-ui.css（黑夜 #0f141c、白晝 #ffffff）與 nova-ag-theme.css（#ffffff）都有定義，
            當時改成 --nv-card 不必要。輸入框改回 --nv-input，底部小視窗維持 --nv-card。
            設定頁卡片裡的輸入框本來就被 nova-ui.css 的 #settings-modal .ns-sec-body 規則統一成 --nv-card（!important），兩種寫法畫面上一樣；這個檔只有設定卡片裡的輸入框，改回 --nv-input 只是讓寫法與其他檔一致，畫面不變。
   v1.0.1-android.1 (2026-12-21) App v2.6.205。合併「☀️ 白晝2」主題時把輸入框與底部小視窗的顏色變數 --nv-input／--nv-elev 改成 --nv-card。
            （更正：當時說兩個都「全站沒有定義」有誤——--nv-elev 確實沒定義，小視窗的修正有效；--nv-input 其實有定義，見 v1.0.2-android.1。）
   v1.0.0-android.1 (2026-12-21) App v2.6.204。新檔（主動 NOVA 第三階段，要新 APK：NovaTrig.java、NovaTrigReceiver.java、NovaTrigJob.java）。
            【規則】設定 › 主動與提醒 › 📍 情境觸發（#nova-triggers-box），存 localStorage nova_trig_rules：
              kind：place（到了某地點；「用目前位置」設定座標，半徑預設 200 公尺）、charging（開始充電）、wifi（連上 Wi-Fi）、cal_soon（手機行事曆行程快開始，預設 30 分鐘前）；
              要做的事（例如「請整理今天剩下的待辦」）、方式（只提醒／問我要不要做）、「交給雲端分身」（勾了且雲端有設定，按執行就由雲端做）、
              冷卻時間（充電／Wi-Fi，預設 12 小時）。每天最多觸發 nova_trig_max 次（預設 6）。安靜時段（🪙 卡片）不觸發。
            【交接】trigConfigure 把規則、安靜時段、雲端連線、長期目標下一步（NovaGoals.handoff，只在雲端代跑開著、用量沒超過時）交給原生端；
              App 進背景、規則改了、目標狀態改了都會重新交接。
              trigPull／trigCheck 取回：觸發紀錄（App 開著時觸發的放進「📮 NOVA 通知」附「▶ 交給 NOVA／✖ 略過」；在背景觸發、你按了通知按鈕的照結果處理）、
              長期目標交接（原生端已送出的一步 → NovaGoals.onNativeSent）、通知上的允許／拒絕（→ NovaApprovals.decide）。
              App 開著時每 2 分鐘看一次地點與行程；有等你決定的事時每 5 秒取一次通知按鈕的結果。
            【用量】交給雲端分身做的觸發，用字數估算記進「情境觸發」的 token 用量；送出前檢查上限。
            【舊 APK】沒有 trigConfigure 時卡片顯示「要新版 APK」，規則照樣可以先設好。
            【對外】NovaTriggers = { VERSION, rules, sync, pull, native, summary, renderSettings, mount }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaTriggers) return;
    var VERSION = '1.0.2-android.1';
    var K_R = 'nova_trig_rules', K_F = 'nova_trig_fires';
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var md = function (ms) { var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var KIND = { place: '📍 到了某地點', charging: '🔌 開始充電', wifi: '📶 連上 Wi-Fi', cal_soon: '📅 行程快開始' };

    function NA() { try { var p = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NovaAway; return p && typeof p.trigConfigure === 'function' ? p : null; } catch (e) { return null; } }
    function LOC() { try { return W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NovaLoc; } catch (e) { return null; } }
    function on() { return ls('nova_trig_on', '1') !== '0'; }
    function maxDay() { var v = parseInt(ls('nova_trig_max', '6'), 10); return isFinite(v) ? Math.min(30, Math.max(1, v)) : 6; }
    function rules() { var a = lsJ(K_R, []); return Array.isArray(a) ? a : []; }
    function saveRules(a) { lsSet(K_R, a.slice(0, 30)); sync(); renderSettings(); }
    function findRule(id) { return rules().filter(function (r) { return r.id === id; })[0]; }
    function cloudCfg() {
        try {
            var D = W.NovaDigest; if (!D || !D.cloudApi || !D.cloudApi.ready()) return null;
            var c = lsJ('nova_cloud_phone_v1', {}) || {};
            return { url: String(c.url || '').trim().replace(/\/+$/, ''), key: String(c.key || '').trim(), device: c.device || '', name: c.name || '手機' };
        } catch (e) { return null; }
    }
    function A() { return W.NovaApprovals; }
    function P() { return W.NovaProactiveBudget; }
    function logA(what, result, detail) { try { if (A()) A().log({ source: 'triggers', what: what, result: result, detail: detail || '' }); } catch (e) { /* */ } }

    /* ── 交接給原生端 ── */
    var LAST_SYNC = '';
    async function sync(force) {
        var na = NA(); if (!na) return false;
        var p = P();
        var goal = null;
        try { if (W.NovaGoals && W.NovaGoals.handoff) goal = W.NovaGoals.handoff(); } catch (e) { goal = null; }
        var cfg = { on: (!p || p.on()) && (on() || !!goal), trigOn: on(), quiet: p ? p.quiet() : '', maxPerDay: maxDay(), cloud: cloudCfg(),
            rules: on() ? rules().filter(function (r) { return r.on !== false; }) : [], goal: goal };
        var sig = JSON.stringify(cfg);
        if (!force && sig === LAST_SYNC) return true;
        try { await na.trigConfigure({ config: cfg }); LAST_SYNC = sig; return true; } catch (e) { console.warn('[NovaTriggers] trigConfigure', e); return false; }
    }

    /* ── 取回 ── */
    var PERM = null, PULLING = false;
    function fires() { var a = lsJ(K_F, []); return Array.isArray(a) ? a : []; }
    function saveFires(a) { lsSet(K_F, a.slice(-60)); }
    async function pull(check) {
        var na = NA(); if (!na || PULLING) return null;
        PULLING = true;
        try {
            var r = check && typeof na.trigCheck === 'function' ? await na.trigCheck() : await na.trigPull();
            if (!r) return null;
            PERM = { loc: !!r.loc, bgLoc: !!r.bgLoc, cal: !!r.cal, lastRun: r.lastRun || 0, lastNote: r.lastNote || '', dayN: r.dayN || 0 };
            (r.decisions || []).forEach(function (d) { try { if (A()) A().decide(d.id, !!d.ok, false); } catch (e) { /* */ } });
            (r.goalLog || []).forEach(function (g) { try { if (W.NovaGoals && W.NovaGoals.onNativeSent) W.NovaGoals.onNativeSent(g); } catch (e) { /* */ } });
            (r.fires || []).forEach(handleFire);
            if ((r.goalLog || []).length) sync(true);
            renderSettings();
            return r;
        } catch (e) { return null; } finally { PULLING = false; }
    }
    function handleFire(f) {
        var rule = findRule(f.rule);
        var L = fires(); if (L.some(function (x) { return x.id === f.id; })) return;
        var rec = { id: f.id, at: f.at, rule: f.rule, why: f.why, st: f.st, title: rule ? (rule.title || KIND[rule.kind]) : '（規則已刪除）', action: rule ? rule.action : '', cloud: !!(rule && rule.cloud) };
        L.push(rec); saveFires(L);
        if (f.st === 'go') { logA(f.why, '你在通知上按了交給 NOVA'); run(rec); return; }
        if (f.st === 'cloud') {
            var e = Math.ceil(String(rec.action).length / 1.6) + 3000;
            if (P()) P().add('triggers', e, true);
            logA(f.why, '你在通知上按了交給雲端分身', '任務 ' + (f.note || '')); post(rec, '已交給雲端分身（任務 ' + (f.note || '') + '），結果會在雲端任務清單與 Telegram。'); return;
        }
        if (f.st === 'no') { logA(f.why, '你在通知上按了略過'); return; }
        if (f.st === 'err') { logA(f.why, '交給雲端分身失敗', f.note || ''); post(rec, '⚠️ 交給雲端分身失敗：' + (f.note || '')); return; }
        logA(f.why, '觸發了「' + rec.title + '」');
        post(rec, null);
    }
    function post(rec, extra) {
        try {
            var N = W.NovaNotify; if (!N || !N.post) return;
            var links = rec.action && !extra ? '\n\n[▶ 交給 NOVA](#ntrig:go:' + rec.id + ')　[✖ 略過](#ntrig:no:' + rec.id + ')' : '';
            N.post({ source: 'system', title: '📍 ' + rec.why, body: (rec.title ? rec.title + (rec.action ? '：' : '') : '') + (rec.action || '') + (extra ? '\n\n' + extra : '') + links,
                os: !(P() && P().inQuiet()), threadTitle: '📍 ' + rec.why });
        } catch (e) { /* */ }
    }
    function setFireSt(id, st) { var L = fires(); L.forEach(function (x) { if (x.id === id) x.st = st; }); saveFires(L); }
    async function run(rec) {
        if (!rec.action) return;
        var text = '（情境：' + rec.why + '）' + rec.action;
        setFireSt(rec.id, 'done');
        var cl = rec.cloud ? cloudCfg() : null;
        if (cl && W.NovaDigest) {
            var e = Math.ceil(text.length / 1.6) + 3000, p = P(), al = p ? p.allow('triggers', e, { manual: true }) : { ok: true };
            if (!al.ok) { toast('📍 ' + al.reason); logA(rec.why, '沒有送出：' + al.reason); return; }
            try {
                var r = await W.NovaDigest.cloudApi.post('/sync/task', { text: text, device_id: cl.device, device_name: cl.name, source: '手機' }, 20000);
                if (p) p.add('triggers', e, true);
                logA(rec.why, '交給雲端分身', '任務 ' + (r && r.task && r.task.id));
                toast('☁️ 已交給雲端分身');
            } catch (er) { toast('⚠️ 雲端：' + clip(er.message, 60)); logA(rec.why, '交給雲端分身失敗', er.message); }
            return;
        }
        if (W.NovaDesk && W.NovaDesk.handle) { logA(rec.why, '交給 NOVA（通知對話交辦）', rec.action); W.NovaDesk.handle(text, { from: 'desk' }); }
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#ntrig:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#ntrig:(go|no):(\w+)$/); if (!m) return;
        var rec = fires().filter(function (x) { return x.id === m[2]; })[0];
        if (!rec) { toast('找不到這次觸發'); return; }
        if (rec.st === 'done' || rec.st === 'no') { toast('這次觸發已經處理過了'); return; }
        if (m[1] === 'no') { setFireSt(rec.id, 'no'); logA(rec.why, '你略過了'); toast('好，略過'); return; }
        run(rec);
    }, true);

    function summary() {
        var n = rules().filter(function (r) { return r.on !== false; }).length;
        if (!NA()) return n ? n + ' 條規則（要新版 APK 才會生效）' : '沒有規則（要新版 APK）';
        if (!on()) return '關閉';
        return n + ' 條規則' + (PERM ? '｜今天觸發 ' + PERM.dayN + '／' + maxDay() + (PERM.lastRun ? '｜背景上次看 ' + md(PERM.lastRun) : '') + (!PERM.bgLoc && rules().some(function (r) { return r.kind === 'place'; }) ? '｜⚠️ 背景定位沒開' : '') : '');
    }

    /* ── 設定卡片 ── */
    var DRAFT = null;
    function renderSettings() {
        var box = document.getElementById('nova-triggers-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) return;
        var IN = 'background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:5px 7px;font-size:12px;color:inherit';
        var B = 'padding:4px 9px;border-radius:8px;border:none;font-size:11px;';
        var R = rules(), na = !!NA(), hasPlace = R.some(function (r) { return r.kind === 'place'; });
        var h = '<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" id="nt-on"' + (on() ? ' checked' : '') + ' style="width:18px;height:18px"> 開啟情境觸發</label>'
            + (na ? '' : '<div style="font-size:11px;color:#fbbf24;margin-top:4px">⚠️ 這個功能要新版 APK（v2.6.204 以後編譯的）。規則可以先設好，裝新 APK 後就會生效。</div>')
            + '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:6px">每天最多觸發 <input id="nt-max" type="number" min="1" max="30" value="' + maxDay() + '" style="' + IN + ';width:60px"> 次（安靜時段不觸發）</div>';
        if (PERM && hasPlace && (!PERM.loc || !PERM.bgLoc)) h += '<div style="font-size:11px;color:#fbbf24;margin-top:6px">⚠️ ' + (!PERM.loc ? '還沒有位置權限。' : 'App 關著時讀不到位置：請到系統設定 › 權限 › 位置，選「一律允許」。') + ' <button type="button" id="nt-locset" style="' + B + 'background:#334155;color:#fff">打開系統設定</button></div>';
        if (PERM && R.some(function (r) { return r.kind === 'cal_soon'; }) && !PERM.cal) h += '<div style="font-size:11px;color:#fbbf24;margin-top:6px">⚠️ 沒有行事曆權限（讀手機行事曆用）；到 設定 › 主動與提醒 › 雲端分身 選 Outlook 行事曆時會要求權限，或到系統設定開。</div>';
        h += R.map(function (r) {
            return '<div style="border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;margin-top:8px;' + (r.on === false ? 'opacity:.55' : '') + '"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1;font-size:13px">' + esc(KIND[r.kind] || r.kind) + (r.kind === 'place' && r.place ? '「' + esc(r.place.name) + '」' : '') + '</b>'
                + '<label style="font-size:11px"><input type="checkbox" data-nt="tog" data-id="' + r.id + '"' + (r.on === false ? '' : ' checked') + '> 開</label></div>'
                + '<div style="font-size:12px;margin-top:3px">' + esc(r.title ? r.title + '：' : '') + esc(r.action || '（只提醒）') + '</div>'
                + '<div style="font-size:11px;opacity:.7;margin-top:2px">' + (r.mode === 'ask' ? '問我要不要做' : '只提醒') + (r.cloud ? '｜交給雲端分身' : '') + (r.kind === 'charging' || r.kind === 'wifi' ? '｜冷卻 ' + (r.cool || 12) + ' 小時' : '') + (r.kind === 'cal_soon' ? '｜' + (r.lead || 30) + ' 分鐘前' : '') + (r.kind === 'place' && r.place ? '｜半徑 ' + (r.place.r || 200) + ' 公尺' : '') + '</div>'
                + '<div style="margin-top:5px"><button type="button" data-nt="del" data-id="' + r.id + '" style="' + B + 'background:transparent;color:#f87171;border:1px solid #7f1d1d">刪除</button></div></div>';
        }).join('');
        if (DRAFT) {
            var d = DRAFT;
            h += '<div style="border:1px dashed #0284c7;border-radius:10px;padding:8px;margin-top:8px;font-size:12px">'
                + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">什麼時候 <select id="nt-kind" style="' + IN + '">' + Object.keys(KIND).map(function (k) { return '<option value="' + k + '"' + (k === d.kind ? ' selected' : '') + '>' + KIND[k] + '</option>'; }).join('') + '</select></div>'
                + (d.kind === 'place' ? '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px">地點名稱 <input id="nt-pname" value="' + esc(d.pname || '家') + '" style="' + IN + ';width:80px"> 半徑 <input id="nt-pr" type="number" min="80" max="2000" value="' + (d.pr || 200) + '" style="' + IN + ';width:70px"> 公尺 <button type="button" id="nt-here" style="' + B + 'background:#334155;color:#fff">📍 用目前位置</button></div>'
                    + '<div style="font-size:11px;opacity:.75;margin-top:3px">' + (d.lat != null ? '座標 ' + d.lat.toFixed(5) + ', ' + d.lon.toFixed(5) : '還沒設定座標（請在那個地點按「用目前位置」）') + '</div>' : '')
                + (d.kind === 'cal_soon' ? '<div style="margin-top:6px">提前 <input id="nt-lead" type="number" min="5" max="240" value="' + (d.lead || 30) + '" style="' + IN + ';width:60px"> 分鐘（讀手機行事曆）</div>' : '')
                + (d.kind === 'charging' || d.kind === 'wifi' ? '<div style="margin-top:6px">觸發後 <input id="nt-cool" type="number" min="1" max="72" value="' + (d.cool || 12) + '" style="' + IN + ';width:60px"> 小時內不再觸發</div>' : '')
                + '<div style="margin-top:6px"><input id="nt-title" value="' + esc(d.title || '') + '" placeholder="標題（可空白，例如：回家模式）" style="' + IN + ';width:100%"></div>'
                + '<div style="margin-top:6px"><textarea id="nt-act" rows="2" placeholder="要 NOVA 做的事，例如：請整理今天還沒完成的事，排出今晚的優先順序（空白＝只提醒）" style="' + IN + ';width:100%">' + esc(d.action || '') + '</textarea></div>'
                + '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px"><label><input type="radio" name="nt-mode" value="ask"' + (d.mode !== 'notify' ? ' checked' : '') + '> 問我要不要做</label><label><input type="radio" name="nt-mode" value="notify"' + (d.mode === 'notify' ? ' checked' : '') + '> 只提醒</label>'
                + '<label><input type="checkbox" id="nt-cloud"' + (d.cloud ? ' checked' : '') + '> 交給雲端分身</label></div>'
                + '<div style="display:flex;gap:6px;margin-top:8px"><button type="button" id="nt-save" style="' + B + 'background:#0284c7;color:#fff">儲存</button><button type="button" id="nt-cancel" style="' + B + 'background:#334155;color:#fff">取消</button></div></div>';
        } else h += '<button type="button" id="nt-add" style="margin-top:8px;' + B + 'background:#0284c7;color:#fff;font-size:12px;padding:6px 12px">＋ 新增情境</button>';
        h += '<p style="font-size:10px;opacity:.7;margin-top:8px">到家／到公司用系統最後一次的位置判斷（約 15 分鐘看一次，不另外開 GPS）；充電、Wi-Fi 由系統在條件成立時叫醒；行程快開始讀手機行事曆。'
            + 'App 開著時觸發會放進「📮 NOVA 通知」；關著時跳通知，可直接按「交給 NOVA／交給雲端分身／略過」。</p>';
        box.innerHTML = h;
        var q = function (id) { return box.querySelector('#' + id); };
        q('nt-on').onchange = function () { lsSet('nova_trig_on', this.checked ? '1' : '0'); sync(); };
        q('nt-max').onchange = function () { lsSet('nova_trig_max', Math.min(30, Math.max(1, parseInt(this.value, 10) || 6))); this.blur(); sync(); };
        if (q('nt-locset')) q('nt-locset').onclick = function () { try { var L = LOC(); if (L && L.openSettings) L.openSettings(); } catch (e) { /* */ } };
        if (q('nt-add')) q('nt-add').onclick = function () { DRAFT = { kind: 'place', mode: 'ask' }; renderSettings(); };
        Array.prototype.forEach.call(box.querySelectorAll('[data-nt]'), function (b) {
            var id = b.getAttribute('data-id');
            if (b.getAttribute('data-nt') === 'tog') b.onchange = function () { var a = rules(); a.forEach(function (r) { if (r.id === id) r.on = b.checked; }); saveRules(a); };
            else b.onclick = function () { saveRules(rules().filter(function (r) { return r.id !== id; })); };
        });
        if (DRAFT) {
            var keep = function () { var d = DRAFT; ['pname', 'pr', 'lead', 'cool', 'title', 'act'].forEach(function (k) { var e = q('nt-' + k); if (e) d[k === 'act' ? 'action' : k] = e.value; }); var m = box.querySelector('input[name="nt-mode"]:checked'); d.mode = m ? m.value : 'ask'; d.cloud = q('nt-cloud') ? q('nt-cloud').checked : false; };
            q('nt-kind').onchange = function () { keep(); DRAFT.kind = this.value; this.blur(); renderSettings(); };
            if (q('nt-here')) q('nt-here').onclick = async function () {
                keep(); var b = this; b.disabled = true; b.textContent = '⏳ 定位中…';
                try { var L = LOC(); if (!L || !L.get) throw new Error('這個 APK 沒有原生定位'); var r = await L.get({ timeoutMs: 15000, maxAgeMs: 60000 }); DRAFT.lat = +r.lat; DRAFT.lon = +r.lon; toast('📍 已取得目前位置' + (r.acc ? '（誤差約 ' + r.acc + ' 公尺）' : '')); }
                catch (e) { toast('⚠️ 定位失敗：' + clip((e && e.message) || e, 60)); }
                renderSettings();
            };
            q('nt-cancel').onclick = function () { DRAFT = null; renderSettings(); };
            q('nt-save').onclick = function () {
                keep(); var d = DRAFT;
                if (d.kind === 'place' && (d.lat == null || d.lon == null)) { toast('請先在那個地點按「📍 用目前位置」'); return; }
                if (d.cloud && !cloudCfg()) toast('雲端分身還沒設定，先改成交給手機上的 NOVA');
                var r = { id: 'r' + Date.now().toString(36), kind: d.kind, on: true, title: clip(String(d.title || '').trim(), 40), action: clip(String(d.action || '').trim(), 500), mode: d.mode === 'notify' ? 'notify' : 'ask', cloud: !!d.cloud };
                if (d.kind === 'place') r.place = { name: clip(String(d.pname || '地點').trim() || '地點', 20), lat: d.lat, lon: d.lon, r: Math.min(2000, Math.max(80, parseInt(d.pr, 10) || 200)) };
                if (d.kind === 'cal_soon') r.lead = Math.min(240, Math.max(5, parseInt(d.lead, 10) || 30));
                if (d.kind === 'charging' || d.kind === 'wifi') r.cool = Math.min(72, Math.max(1, parseInt(d.cool, 10) || 12));
                DRAFT = null; var a = rules(); a.push(r); saveRules(a);
                logA(KIND[r.kind], '新增情境觸發', r.action);
            };
        }
    }
    function mount() {
        if (document.getElementById('nova-triggers-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-triggers'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-triggers-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }
    W.NovaTriggers = { VERSION: VERSION, rules: rules, sync: sync, pull: pull, native: function () { return !!NA(); }, summary: summary, renderSettings: renderSettings, mount: mount, KIND: KIND, _t: { handleFire: handleFire, run: run } };
    var n = 0; (function boot() { if (mount() || ++n > 60) return; setTimeout(boot, 500); })();
    // 開 App 先取回、再交接；之後 App 開著時每 2 分鐘看地點與行程，有等你決定的事時每 5 秒取一次通知按鈕結果
    setTimeout(function () { pull(false).then(function () { sync(true); }); }, 6000);
    var tk = 0;
    setInterval(function () {
        tk++;
        var pend = 0; try { pend = A() ? A().pending().length : 0; } catch (e) { /* */ }
        if (pend) pull(false);
        if (!document.hidden && tk % 24 === 0) pull(true);
        if (tk % 12 === 0) sync();
    }, 5000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) sync(true); else setTimeout(function () { pull(false); }, 1500); });
})(window);
