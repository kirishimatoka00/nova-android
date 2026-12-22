/* ═══════════════════════════════════════════════════════════
   nova-approvals.js（Android）— 🗳 等你決定（批准清單）與 NOVA 行動紀錄
   目前版本：v1.2.1-android.1（概念對標桌面「等你決定」與 Muse 的完整稽核紀錄）
   最後更新：2026-12-22

   版本紀錄（只記這個檔案自己的變更）：
   v1.2.1-android.1 (2026-12-22) App v2.6.218。來源名稱多「⚡ 主動觸發」（source 'watch'，nova-watch.js 送來的等你決定與行動紀錄）。
   v1.2.0-android.1 (2026-12-21) App v2.6.208。跨裝置同步（搭配新檔 nova-pro-sync.js v1.0.0；電腦版 nova-approvals.js v1.0.0 同步更新）：
            每筆「等你決定」與行動紀錄多記 id、dev／devName（哪一台）；「事後也能執行」的那類與行動紀錄經 Google Drive 跟電腦版同步，
            在任一台允許／拒絕，另一台顯示結果（並收掉這支手機的系統通知）；另一台建立的事在這台允許時由這台執行，這台沒有那種執行方式就提示到原本那台處理。
            「當下這一輪在等」的那類（執行安全的確認）只留在這支手機。畫面上另一台的項目標出裝置名稱。
   v1.1.2-android.1 (2026-12-21) App v2.6.207。更正 v1.1.1-android.1 的說法：--nv-input 在 nova-ui.css（黑夜 #0f141c、白晝 #ffffff）與 nova-ag-theme.css（#ffffff）都有定義，
            當時改成 --nv-card 不必要。這個檔沒有輸入框，只有底部小視窗（維持 --nv-card），程式不變。
   v1.1.1-android.1 (2026-12-21) App v2.6.205。合併「☀️ 白晝2」主題時把輸入框與底部小視窗的顏色變數 --nv-input／--nv-elev 改成 --nv-card。
            （更正：當時說兩個都「全站沒有定義」有誤——--nv-elev 確實沒定義，小視窗的修正有效；--nv-input 其實有定義，見 v1.1.2-android.1。）
   v1.1.0-android.1 (2026-12-21) App v2.6.204。通知上的允許／拒絕按鈕（要新 APK，原生 NovaTrig.java）：
            App 不在前景時新增的「等你決定」，另外跳一則有「✅ 允許／⛔ 拒絕」按鈕的系統通知（NovaAway.apprNotify）；按了之後由 nova-triggers.js 取回交給 decide()。
            在 App 裡處理掉的，順手把那則系統通知收掉（apprCancel）。舊 APK 沒有這些方法就略過。
   v1.0.0-android.1 (2026-12-21) App v2.6.202。新檔（主動 NOVA 第一階段）。
            【等你決定】需要你批准的事集中成一張清單，不再只有當下跳出、按掉就沒了的確認框：
              ・request({source, title, detail, risk, kind, payload, expiresMin, notify}) → Promise<true/false>。
                kind 'payload'＝事後也能執行（由 handlers[payload.type] 執行，例如 desk：交給通知對話交辦、goal_answer：回覆長期目標）；
                kind 'live'＝當下這一輪在等（例如執行安全沒人在場時的確認），由呼叫端在 entry.settle 收到答案；逾時呼叫端自己處理。
              ・預設 24 小時沒處理＝過期（不執行）。批准、拒絕、過期都寫進行動紀錄。
              ・新增時在「📮 NOVA 通知」放一則，含「✅ 允許／⛔ 拒絕／🗳 全部」連結（#nappr:ok:ID 等），notify:false 就不發。
              ・執行安全「沒人在場時」的確認（螢幕確認框與 NOVA 功能確認框）也會自動放進來（kind 'live'），從通知按允許／拒絕＝幫你按畫面上的按鈕；
                在畫面上已經按掉的會自動標成「已在畫面上處理」。
              ・清單畫面：設定 › 主動與提醒 › 🗳 等你決定與行動紀錄（#nova-approvals-box），以及 openList() 底部面板。
            【行動紀錄】log({source, what, result, detail}) 寫進 localStorage nova_action_log（最近 400 筆）：
              NOVA 主動做過、或幫你做的事（主動建議被採用、長期目標推進、情境觸發、批准結果、執行安全、NOVA 功能），
              另外合併顯示 nova_safety_log 與 nova_caps_log 既有的紀錄。所有文字用 textContent／esc 放進畫面。
            【對外】NovaApprovals = { VERSION, request, list, pending, decide, log, logs, handlers, openList, renderSettings, mount }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaApprovals) return;
    var VERSION = '1.2.1-android.1';
    var PS = function () { return W.NovaProSync || null; };
    var me = function () { try { return PS() ? PS().dev() : { id: '', name: '' }; } catch (e) { return { id: '', name: '' }; } };
    var psTouch = function () { try { if (PS()) PS().touch(); } catch (e) { /* */ } };
    var lvLocked = function () { try { var lv = W.NovaLocalVault; return !!(lv && lv.active && lv.active() && !lv.isReady()); } catch (e) { return false; } };
    var K_Q = 'nova_approvals', K_LOG = 'nova_action_log';
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var fmt = function (ms) { var d = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); }; return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var LIVE = {};   // id → settle 函式（只在這次開 App 有效）
    var ALIVE = {};  // id → 還在等嗎（live 類：畫面上已經按掉就回 false）
    var handlers = {};
    var SRC = { safety: '🛡️ 執行安全', caps: '🧩 NOVA 功能', ideas: '💡 主動建議', goals: '🎯 長期目標', triggers: '📍 情境觸發', watch: '⚡ 主動觸發', desk: '📮 交辦', approvals: '🗳 等你決定', system: '⚙️ 系統' };

    function load() { var a = lsJ(K_Q, []); return Array.isArray(a) ? a : []; }
    function save(a) { lsSet(K_Q, a.slice(-200)); psTouch(); }
    function expireSweep() {
        var a = load(), now = Date.now(), ch = false;
        a.forEach(function (x) {
            if (x.status === 'pending' && x.kind === 'live' && (!LIVE[x.id] || (ALIVE[x.id] && !ALIVE[x.id]()))) { x.status = 'answered'; x.decided = now; ch = true; delete LIVE[x.id]; delete ALIVE[x.id]; log({ source: x.source, what: x.title, result: '已在畫面上處理（或 App 重開，那一輪已結束）' }); }
        });
        a.forEach(function (x) { if (x.status === 'pending' && x.expires && now > x.expires) { x.status = 'expired'; x.decided = now; ch = true; log({ source: x.source, what: x.title, result: '過期（沒有處理，沒有執行）' }); if (LIVE[x.id]) { try { LIVE[x.id](false); } catch (e) { /* */ } delete LIVE[x.id]; } delete ALIVE[x.id]; } });
        if (ch) save(a);
        return a;
    }
    function pending() { return expireSweep().filter(function (x) { return x.status === 'pending'; }); }
    function log(o) {
        var a = lsJ(K_LOG, []); if (!Array.isArray(a)) a = [];
        a.push({ id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), source: String(o.source || 'system'), what: clip(o.what || '', 200), result: clip(o.result || '', 200), detail: clip(o.detail || '', 600), dev: me().id, devName: me().name });
        lsSet(K_LOG, a.slice(-400));
        psTouch();
        try { renderSettings(); } catch (e) { /* */ }
    }
    function logs(n) {
        var out = (lsJ(K_LOG, []) || []).slice();
        var R = { asked: '等確認', approved: '允許', denied: '拒絕', timeout: '逾時未確認' };
        (lsJ('nova_safety_log', []) || []).forEach(function (x) { if (x && x.result !== 'asked') out.push({ at: x.at, source: 'safety', what: '（' + x.who + '）' + x.what, result: R[x.result] || x.result }); });
        (lsJ('nova_caps_log', []) || []).forEach(function (x) { if (x && x.at) out.push({ at: x.at, source: 'caps', what: (x.feature || '') + ' ' + (x.action || ''), result: x.ok === false ? '失敗' + (x.err ? '：' + x.err : '') : (x.denied ? '你拒絕了' : '完成') }); });
        out.sort(function (a, b) { return b.at - a.at; });
        return out.slice(0, n || 100);
    }
    function request(o) {
        o = o || {};
        var id = 'ap' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        var e = { id: id, at: Date.now(), source: String(o.source || 'system'), title: clip(o.title || '需要你決定', 160), detail: clip(o.detail || '', 2000), risk: o.risk || 'high',
            kind: o.kind === 'live' ? 'live' : 'payload', payload: o.payload || null, status: 'pending', dev: me().id, devName: me().name, expires: Date.now() + Math.max(1, +o.expiresMin || 24 * 60) * 60000 };
        if (typeof o.alive === 'function') ALIVE[id] = o.alive;
        var prom = new Promise(function (resolve) {
            LIVE[id] = function (v) { resolve(!!v); if (typeof o.settle === 'function') { try { o.settle(!!v); } catch (er) { /* */ } } };
        });
        var a = load(); a.push(e); save(a);
        log({ source: e.source, what: e.title, result: '等你決定' });
        if (o.notify !== false) {
            try {
                if (W.NovaNotify && W.NovaNotify.post) W.NovaNotify.post({ source: 'system', title: '🗳 等你決定：' + e.title, body: (e.detail ? clip(e.detail, 600) + '\n\n' : '') + '來源：' + (SRC[e.source] || e.source)
                    + '\n\n[✅ 允許](#nappr:ok:' + id + ')　[⛔ 拒絕](#nappr:no:' + id + ')　[🗳 全部](#nappr:ls:x)', os: o.os !== false, tg: false, threadTitle: '🗳 ' + e.title });
            } catch (er) { /* */ }
        }
        try {   // v1.1.0：App 不在前景 → 系統通知上直接按允許／拒絕
            var na = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NovaAway;
            if (document.hidden && na && typeof na.apprNotify === 'function') na.apprNotify({ id: id, title: e.title, body: clip(e.detail || ('來源：' + (SRC[e.source] || e.source)), 300) });
        } catch (er) { /* */ }
        try { renderSettings(); } catch (er) { /* */ }
        return prom;
    }
    async function decide(id, ok, silent) {
        var a = load(), e = a.filter(function (x) { return x.id === id; })[0];
        if (!e) { if (!silent) toast('找不到這件事（可能已經處理或過期）'); return false; }
        if (e.status !== 'pending') { if (!silent) toast('這件事已經' + ({ approved: '允許', denied: '拒絕', expired: '過期', answered: '在畫面上處理' }[e.status] || e.status) + '了'); return false; }
        if (ok && e.kind === 'payload' && e.dev && e.dev !== me().id && !(e.payload && handlers[e.payload.type])) {   // 跨裝置：這台沒有這種執行方式
            if (!silent) toast('這件事要到「' + (e.devName || '原本那台') + '」允許（這台不能執行）；拒絕可以在這裡按');
            return false;
        }
        e.status = ok ? 'approved' : 'denied'; e.decided = Date.now(); e.by = me().name; save(a);
        try { var na = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NovaAway; if (na && typeof na.apprCancel === 'function') na.apprCancel({ id: id }); } catch (er) { /* */ }
        var res = ok ? '你允許了' : '你拒絕了', err = '';
        var hadLive = !!LIVE[id];
        if (hadLive) { try { LIVE[id](!!ok); } catch (er) { /* */ } delete LIVE[id]; delete ALIVE[id]; }
        if (ok && e.kind === 'payload' && e.payload && handlers[e.payload.type]) {
            try { await handlers[e.payload.type](e.payload, e); res = '你允許了，已執行'; } catch (er) { err = String((er && er.message) || er); res = '你允許了，但執行失敗：' + clip(err, 120); }
        } else if (ok && e.kind === 'live' && !hadLive) res = '你允許了（但那一輪已經結束，沒有執行）';
        log({ source: e.source, what: e.title, result: res });
        if (!silent) toast(ok ? (err ? '⚠️ ' + clip(res, 60) : '✅ 已允許') : '⛔ 已拒絕');
        try { renderSettings(); } catch (er) { /* */ }
        return true;
    }

    /* ── 畫面 ── */
    function rowsHtml(list) {
        if (!list.length) return '<p style="font-size:12px;opacity:.7">目前沒有等你決定的事。</p>';
        var B = 'padding:5px 10px;border-radius:8px;font-size:12px;border:none;';
        return list.map(function (x) {
            return '<div style="border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;margin:6px 0"><div style="font-size:13px;font-weight:600">' + esc(x.title) + '</div>'
                + (x.detail ? '<div style="font-size:11px;opacity:.8;white-space:pre-wrap;margin-top:2px">' + esc(clip(x.detail, 400)) + '</div>' : '')
                + '<div style="font-size:10px;opacity:.65;margin-top:3px">' + (x.dev && x.dev !== me().id && x.devName ? esc(x.devName) + '・' : '') + esc(SRC[x.source] || x.source) + '｜' + fmt(x.at) + '｜' + fmt(x.expires) + ' 前沒處理就不做</div>'
                + '<div style="display:flex;gap:6px;margin-top:6px"><button type="button" data-ap="ok" data-id="' + esc(x.id) + '" style="' + B + 'background:#0284c7;color:#fff">✅ 允許</button>'
                + '<button type="button" data-ap="no" data-id="' + esc(x.id) + '" style="' + B + 'background:#475569;color:#fff">⛔ 拒絕</button></div></div>';
        }).join('');
    }
    function logHtml(n) {
        var L = logs(n);
        if (!L.length) return '<p style="font-size:12px;opacity:.7">還沒有紀錄。</p>';
        return '<div style="font-size:11px;line-height:1.55">' + L.map(function (x) { return '<div>' + fmt(x.at) + '　' + (x.dev && x.dev !== me().id && x.devName ? esc(x.devName) + '・' : '') + esc(SRC[x.source] || x.source) + '　' + esc(x.what) + ' → ' + esc(x.result) + '</div>'; }).join('') + '</div>';
    }
    function bind(root) {
        Array.prototype.forEach.call(root.querySelectorAll('[data-ap]'), function (b) { b.onclick = function () { decide(b.getAttribute('data-id'), b.getAttribute('data-ap') === 'ok').then(function () { if (SHEET) openList(); }); }; });
    }
    function renderSettings() {
        var box = document.getElementById('nova-approvals-box'); if (!box) return;
        var p = pending();
        box.innerHTML = '<div style="font-size:13px;font-weight:600">等你決定（' + p.length + '）</div>' + rowsHtml(p)
            + '<div style="font-size:13px;font-weight:600;margin-top:10px">NOVA 最近做了什麼</div>' + logHtml(30)
            + '<p style="font-size:10px;opacity:.7;margin-top:6px">寄信、刪除、購物、對外發佈這類動作一律先放進「等你決定」。沒處理的 24 小時後過期、不會執行。紀錄與「等你決定」會經 Google Drive 跟電腦版同步（最近 400 筆）。</p>';
        bind(box);
    }
    var SHEET = null;
    function openList() {
        try { if (SHEET) SHEET.remove(); } catch (e) { /* */ }
        var ov = document.createElement('div'); ov.id = 'nova-approvals-sheet';
        ov.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483330;display:flex;justify-content:center;pointer-events:none';
        var c = document.createElement('div');
        c.style.cssText = 'pointer-events:auto;width:100%;max-width:560px;max-height:75vh;overflow:auto;background:var(--nv-card,#0f172a);color:inherit;border:1px solid var(--nv-line,#334155);border-bottom:none;border-radius:16px 16px 0 0;padding:14px;box-shadow:0 -6px 24px rgba(0,0,0,.4)';
        c.innerHTML = '<div style="display:flex;align-items:center"><b style="flex:1">🗳 等你決定（' + pending().length + '）</b><button type="button" data-x="1" style="background:none;border:none;font-size:20px;color:inherit">×</button></div>'
            + rowsHtml(pending()) + '<div style="font-size:13px;font-weight:600;margin-top:10px">NOVA 最近做了什麼</div>' + logHtml(20);
        ov.appendChild(c); document.body.appendChild(ov); SHEET = ov;
        c.querySelector('[data-x]').onclick = function () { ov.remove(); SHEET = null; };
        bind(c);
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nappr:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nappr:(ok|no|ls):([\w]+)$/); if (!m) return;
        if (m[1] === 'ls') openList(); else decide(m[2], m[1] === 'ok');
    }, true);
    function mount() {
        if (document.getElementById('nova-approvals-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-approvals') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-approvals-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }
    // 執行安全：沒人在場時的確認（showConfirm 與 NOVA 功能確認框）也放進「等你決定」，可從通知直接按允許／拒絕
    function hookSafety() {
        var S = W.NovaSafety; if (!S || typeof S.notifyAsk !== 'function') return false;
        if (S.notifyAsk._novaAppr) return true;
        var orig = S.notifyAsk;
        var f = function (who, what) {
            orig.apply(this, arguments);
            setTimeout(function () {
                var ovs = document.querySelectorAll('#nova-caps-confirm'), cov = ovs.length ? ovs[ovs.length - 1] : null, mine = W._customConfirmResolve, settle = null, alive = null;
                if (cov) { settle = function (v) { if (!cov.isConnected) return; var bs = cov.querySelectorAll('button'); var b = bs[v ? bs.length - 1 : bs.length - 2]; if (b) b.click(); }; alive = function () { return cov.isConnected; }; }
                else if (mine) { settle = function (v) { if (W._customConfirmResolve !== mine) return; try { (v ? W._confirmOK : W._confirmCancel)(); } catch (e) { /* */ } }; alive = function () { return W._customConfirmResolve === mine; }; }
                if (!settle) return;
                request({ source: 'safety', kind: 'live', title: '（' + who + '）' + String(what || '').replace(/<[^>]+>/g, '').slice(0, 80), detail: String(what || '').replace(/<[^>]+>/g, ''),
                    expiresMin: (S.waitMin && S.waitMin()) || 30, settle: settle, alive: alive, os: false });
            }, 0);
        };
        f._novaAppr = true; S.notifyAsk = f; return true;
    }
    // 內建的事後執行：交給通知對話交辦
    handlers.desk = async function (p) {
        if (W.NovaDesk && W.NovaDesk.handle) return W.NovaDesk.handle(String(p.text || ''), { from: 'desk', thread: p.thread || null });
        throw new Error('通知對話交辦沒有載入');
    };
    W.NovaApprovals = { VERSION: VERSION, request: request, list: load, pending: pending, decide: decide, log: log, logs: logs, handlers: handlers, openList: openList, renderSettings: renderSettings, mount: mount, SRC: SRC };
    var n = 0, hs = false; (function boot() { hs = hs || hookSafety(); if ((mount() && hs) || ++n > 60) return; setTimeout(boot, 500); })();
    setInterval(function () { try { expireSweep(); } catch (e) { /* */ } }, 60000);
})(window);
