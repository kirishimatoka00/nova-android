/*
  ════════════════════════════════════════════════════════════════
  nova-notify.js — 「📮 NOVA 通知」專屬對話（手機版）：NOVA 自己發出的訊息與通知都集中在這裡
  ════════════════════════════════════════════════════════════════
  目前版本：v1.5.0-android.1（對標桌面 nova-notify.js v1.5.0）
  最後更新：2026-12-15

  版本紀錄：
  v1.5.0-android.1 - App v2.6.191。修「鎖定期間手機自己產生的通知只放在記憶體，App 被關掉就不見」：鎖定時暫存的通知同時寫進
           localStorage nova_notify_hold（最多 100 則），重開 App 解鎖後照樣寫進「📮 NOVA 通知」並跳一則「🔓 鎖定期間有 N 則通知」，
           寫完就清掉。（手機的對話紀錄本來就存在這支手機上、沒有另外加密，所以暫存區也照同樣方式存；資料保管加密的是跨裝置同步檔。）
  v1.4.0-android.1 - App v2.6.190。noteExternal()：通知對話裡出現 AI 排程任務的結果時交給 NovaDesk.onExternal()——
           是從通知對話交辦、正在跑的排程，就把結果廣播到所有電腦與 Telegram（使用者要求；搭配 nova-desk.js v1.1.0-android.1）。
  v1.3.0-android.1 - App v2.6.188。鎖定時不顯示任何提醒（使用者要求：輸入暗碼之前或鎖定中不要顯示提醒訊息，解鎖後才顯示；對標桌面 v1.4.0）：
           這支手機設定了資料保管、而且還沒解鎖（頂列 ∞ 連點三下輸入暗碼）時，post() 不寫進對話、不跳手機通知、不推 Telegram，先放在記憶體；
           解鎖後依序寫進「📮 NOVA 通知」，只跳一則「🔓 鎖定期間有 N 則通知」。雲端的提醒在鎖定時根本不會取回（nova-digest.js v2.1.0-android.1），
           只有手機自己產生的才暫存在這裡。
  v1.2.0-android.1 - App v2.6.187。統一提醒的項目動作與三台同步（對標桌面 v1.3.0；搭配 nova-digest.js v2.0.0-android.1、原生 NovaAway v2.6.187、
           雲端 nova-cloud v0.6.0）：
           ① post() 收下 o.rem（雲端提醒項目的編號）記在 novaNotify.rem。
           ② 通知對話裡提醒項目底下的連結（✅ 知道了、⏰ 1 小時後、✉️ 擬回覆、📅 接受邀請；#nrem:動作:編號）點了交給
              NovaDigest.cloudAct() 回報雲端，不跳頁。
           ③ 新增 remAck(p)：在 Telegram、電腦或這支手機按過之後，雲端廣播 rem_ack → 把那一項的連結換成結果並存回。
  v1.1.0-android.1 - App v2.6.186。通知對話變成雙向（對標桌面 v1.1.0；搭配新檔 nova-desk.js v1.0.0-android.1、nova-digest.js v1.1.0-android.1、
           telegram.js v2.6.186、nova-app-main.js v1.5.45、nova-experts-glue.js v1.11.3）：
           ① post() 多兩個選項：plain（只放內容，不加粗體標題與「— 來源・時間」，給交辦的一來一回用）、tg（同一則也推到 Telegram，
              只有 Telegram 有設定時才推）。來源名稱多「交辦」「需要你注意」「背景執行」。
           ② 新設定 tgToNotify（預設開）：Telegram 傳來的一般文字改進「📮 NOVA 通知」對話交給 NovaDesk 處理（不再塞進你當下正在看的對話）；
              關掉就照舊。這個設定由 telegram.js 讀取。
           ③ open() 之後通知 NovaDesk 顯示工具列（主程式 loadChatSession 也會通知，這裡是保險）。
  v1.0.0-android.1 - App v2.6.185。新檔，移植桌面 nova-notify.js v1.0.0（搭配 nova-digest.js v1.0.0-android.1、nova-app-main.js v1.5.44、
           nova-proactive-research.js v1.0.1）。
           ① 固定一個對話「📮 NOVA 通知」（第一次用到時建立，只幫你釘選一次，永遠排在對話列表最上面；被刪掉的話下次有通知會自動再建）。
              共用出口 NovaNotify.post({ source, title, body, level, os, osBody, sources })：寫進這個對話（以「📮 NOVA 通知」的身分顯示，
              不經過 addMessage，所以不會順便推 Telegram、不觸發聊天記憶摘要），沒在看這個對話時累計未讀數（對話列表上的紅色數字），
              並依設定跳手機通知。
           ② routeSched()：給主程式判斷「AI 排程任務的結果」要不要改寫到通知對話（預設要）；noteExternal() 給用 addMessage 寫進
              通知對話的呼叫端補上未讀數與手機通知。
           ③ 與桌面的差異：系統通知改用 Capacitor LocalNotifications（通知編號 9100～9399，不跟排程提醒 8000～8998、主動研究 7300～7899 撞號）；
              點通知會打開 NOVA 並切到「📮 NOVA 通知」對話（桌面的 Tauri 通知做不到）。手機沒有常駐大腦，所以沒有「收件匣鏡像」，
              mirrorBrain 設定保留但不使用；主動研究的新進展改由 nova-proactive-research.js 直接 post 進來。
           ④ 設定存 localStorage nova_notify_settings（os 手機通知、routeSched 排程任務結果），對話 id 存 nova_notify_sid、未讀數存 nova_notify_unread。
              設定介面在 nova-digest.js 的卡片裡。
           【限制】只在 NOVA 開著（或還在背景執行）時運作；App 完全關閉時不會產生新通知。
  ════════════════════════════════════════════════════════════════
*/
(function () {
    'use strict';
    if (window.NovaNotify) return;

    var K_SID = 'nova_notify_sid', K_UNREAD = 'nova_notify_unread', K_SET = 'nova_notify_settings', K_PIN = 'nova_notify_pinned_once';
    var TITLE = '📮 NOVA 通知';
    var SRC_LABEL = { digest: '每日提醒', proactive: '主動研究', sched: 'AI 排程任務', goal: '長期目標', mail: '信件提醒', system: 'NOVA', desk: '交辦', attention: '需要你注意', away: '背景執行' };
    var DEF = { os: true, mirrorBrain: true, routeSched: true, tgToNotify: true };
    var NOTIF_BASE = 9100, NOTIF_SPAN = 300;
    var lsGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 空間不足就不存 */ } };

    function settings() {
        var s = {};
        try { s = JSON.parse(lsGet(K_SET) || '{}') || {}; } catch (e) { s = {}; }
        return { os: s.os !== false, mirrorBrain: s.mirrorBrain !== false, routeSched: s.routeSched !== false, tgToNotify: s.tgToNotify !== false };
    }
    function setSetting(k, v) {
        if (!(k in DEF)) return;
        var s = settings(); s[k] = !!v; lsSet(K_SET, JSON.stringify(s));
        if (k === 'os' && v) askPermission();
    }

    function sid() { return lsGet(K_SID) || ''; }
    function isNotifySid(x) { var s = sid(); return !!s && String(x) === s; }

    function ensure() {
        var s = sid();
        if (!s) { s = String(Date.now()) + String(Math.floor(Math.random() * 90 + 10)); lsSet(K_SID, s); }
        try {
            appState.chatTitles = appState.chatTitles || {};
            if (!appState.chatTitles[s]) {
                appState.chatTitles[s] = TITLE;
                lsSet('nova_chat_titles', JSON.stringify(appState.chatTitles));
            }
            if (!appState.pinnedSessions) appState.pinnedSessions = JSON.parse(lsGet('nova_pinned_sessions') || '[]');
            if (lsGet(K_PIN) !== s && appState.pinnedSessions.indexOf(s) < 0) {   // 只幫你釘一次；你自己取消釘選就尊重你的選擇（仍會排在最上面）
                appState.pinnedSessions.push(s);
                lsSet('nova_pinned_sessions', JSON.stringify(appState.pinnedSessions));
            }
            lsSet(K_PIN, s);
        } catch (e) { /* appState 還沒好：下次再補 */ }
        return s;
    }

    function unread() { var n = parseInt(lsGet(K_UNREAD) || '0', 10); return isFinite(n) && n > 0 ? n : 0; }
    function setUnread(n) { lsSet(K_UNREAD, String(Math.max(0, n | 0))); }
    function viewing() {
        try { return isNotifySid(appState.currentSessionId) && !document.hidden; } catch (e) { return false; }
    }
    function bump() { if (!viewing()) setUnread(unread() + 1); }
    function markRead() { if (unread()) { setUnread(0); try { if (typeof window.renderChatHistoryList === 'function') window.renderChatHistoryList(); } catch (e) { /* */ } } }

    function badgeHtml(x) {
        if (!isNotifySid(x)) return '';
        var n = unread();
        return n ? '<span class="nova-notify-badge" title="' + n + ' 則未讀通知">' + (n > 99 ? '99+' : n) + '</span>' : '';
    }

    var plain = function (t) { return String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/[*_`>#|]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim(); };

    function LN() { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; }
    async function askPermission() { try { var ln = LN(); if (ln && ln.requestPermissions) await ln.requestPermissions(); } catch (e) { /* */ } }
    var nSeq = 0;
    async function osNotify(title, body) {
        if (!settings().os) return false;
        try {
            var ln = LN();
            if (ln) {
                var id = NOTIF_BASE + ((Date.now() / 1000 | 0) + (nSeq++)) % NOTIF_SPAN;
                await ln.schedule({ notifications: [{ id: id, title: String(title).slice(0, 120), body: String(body || '點開 NOVA 查看').slice(0, 240),
                    largeBody: String(body || '').slice(0, 1500), schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true }, extra: { novaNotify: 1 } }] });
                return true;
            }
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') { new Notification(String(title).slice(0, 120), { body: String(body || '').slice(0, 240) }); return true; }
        } catch (e) { /* 通知失敗不影響寫進對話 */ }
        return false;
    }

    function fmtNow() {
        var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
        return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }

    // v1.3.0：鎖定時先放著，解鎖後再顯示
    var K_HOLD = 'nova_notify_hold';   // v1.5.0：暫存也寫進 localStorage，App 被關掉不會不見
    var HOLD = (function () { try { var a = JSON.parse(localStorage.getItem(K_HOLD) || '[]'); return Array.isArray(a) ? a.slice(-100) : []; } catch (e) { return []; } })();
    function saveHold() { try { if (HOLD.length) localStorage.setItem(K_HOLD, JSON.stringify(HOLD)); else localStorage.removeItem(K_HOLD); } catch (e) { /* 空間不足就只留記憶體 */ } }
    function vaultLocked() { try { return !!(window.NovaVaultApp && window.NovaVaultApp.blocked && window.NovaVaultApp.blocked()); } catch (e) { return false; } }
    setInterval(function () {
        if (!HOLD.length || vaultLocked()) return;
        var q = HOLD.splice(0, HOLD.length);
        saveHold();
        q.forEach(function (o) { post(Object.assign({}, o, { os: false })); });
        osNotify('🔓 鎖定期間有 ' + q.length + ' 則通知', q.slice(0, 3).map(function (o) { return String(o.title || ''); }).join('；'));
    }, 2000);

    function post(o) {
        o = o || {};
        if (vaultLocked()) { if (HOLD.length < 100) { HOLD.push(o); saveHold(); } return null; }   // v1.3.0；v1.5.0 同時存進 localStorage
        var s = ensure();
        var src = String(o.source || 'system');
        var title = String(o.title || SRC_LABEL[src] || '通知').slice(0, 160);
        var body = String(o.body || '').slice(0, 30000);
        var text = o.plain ? (body || title) : ('**' + title + '**' + (body ? '\n\n' + body : '') + '\n\n*— ' + (SRC_LABEL[src] || src) + '・' + fmtNow() + '*');
        var msg = null;
        try {
            msg = { id: (typeof window.genMsgId === 'function' ? window.genMsgId() : Date.now()), sessionId: s, text: text, sender: 'ai',
                model: (window.appState && appState.currentModel) || 'gemini', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                sources: Array.isArray(o.sources) ? o.sources : [], files: [], actionData: null,
                speaker: { icon: '📮', color: '#0ea5e9', name: 'NOVA 通知', role: SRC_LABEL[src] || '' }, novaNotify: { source: src, level: o.level || 'normal', at: Date.now(), rem: Array.isArray(o.rem) ? o.rem.slice(0, 20) : undefined } };   // v1.2.0 rem
            appState.messages.push(msg);
            if (typeof window.saveToDB === 'function') window.saveToDB('messages', msg);
            if (typeof window.scheduleEmergencyBackup === 'function') window.scheduleEmergencyBackup();
            bump();
            if (String(appState.currentSessionId) === s && typeof window.renderMessages === 'function') window.renderMessages();
            if (typeof window.renderChatHistoryList === 'function') window.renderChatHistoryList();
        } catch (e) { console.warn('[NovaNotify] 寫入通知對話失敗：', e); }
        if (o.os !== false) osNotify(title || TITLE, o.osBody || plain(body).slice(0, 200));
        if (o.tg) { try { if (typeof window.pushToTelegram === 'function' && window.appState && appState.tgToken && appState.tgChatId) window.pushToTelegram(String((o.plain ? '' : title + '\n\n') + body).replace(/\*\*/g, '').replace(/^#{1,6}\s*/gm, '').slice(0, 3800)); } catch (e) { /* */ } }
        return msg;
    }

    function noteExternal(x, text, sender, os) {
        if (!isNotifySid(x)) return;
        try { if (window.NovaDesk && window.NovaDesk.onExternal) window.NovaDesk.onExternal(text, sender); } catch (e) { /* ★ v1.4.0-android.1 */ }
        bump();
        try { if (typeof window.renderChatHistoryList === 'function') window.renderChatHistoryList(); } catch (e) { /* */ }
        if (os) { var t = plain(text); osNotify(t.slice(0, 60) || TITLE, t.slice(60, 260)); }
    }

    function routeSched() { return settings().routeSched; }

    function open() {
        var s = ensure();
        try { if (typeof window.loadChatSession === 'function') window.loadChatSession(s); } catch (e) { /* */ }
        markRead();
        try { if (typeof window.switchTab === 'function') window.switchTab('dashboard'); } catch (e) { /* */ }
        try { if (window.NovaDesk) window.NovaDesk.onSession(s); } catch (e) { /* */ }
    }

    document.addEventListener('visibilitychange', function () { if (viewing()) markRead(); });

    // 點手機通知 → 打開通知對話
    (function hookTap() {
        var n = 0, t = setInterval(function () {
            var ln = LN();
            if (ln && ln.addListener) {
                clearInterval(t);
                try { ln.addListener('localNotificationActionPerformed', function (ev) { try { var ex = ev && ev.notification && ev.notification.extra; if (ex && ex.novaNotify) setTimeout(open, 300); } catch (e) { /* */ } }); } catch (e) { /* */ }
            } else if (++n > 20) clearInterval(t);
        }, 500);
    })();

    try {
        var st = document.createElement('style');
        st.textContent = '.nova-notify-badge{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;margin-left:6px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:700;flex-shrink:0}';
        (document.head || document.documentElement).appendChild(st);
    } catch (e) { /* */ }

    // v1.2.0：提醒項目已處理（雲端廣播 rem_ack）→ 把那一項的動作連結換成結果
    function remAck(p) {
        if (!p || !p.id) return false;
        var id = String(p.id).replace(/[^\w]/g, ''), hit = false;
        var re = new RegExp('\\[[^\\]]*\\]\\(#nrem:[a-z]:' + id + '\\)(　)?', 'g');
        try {
            (appState.messages || []).forEach(function (m) {
                if (!m || !m.novaNotify || !Array.isArray(m.novaNotify.rem) || m.novaNotify.rem.indexOf(id) < 0) return;
                var first = true;
                var t = String(m.text || '').replace(re, function () { if (!first) return ''; first = false; return '**' + String(p.label || '已處理').replace(/[*_\[\]]/g, '') + (p.by ? '（' + String(p.by).slice(0, 20) + '）' : '') + '**'; });
                if (t !== m.text) { m.text = t; hit = true; if (typeof saveToDB === 'function') saveToDB('messages', m); }
            });
            if (hit && String(appState.currentSessionId) === sid() && typeof renderMessages === 'function') renderMessages();
        } catch (e) { console.warn('[NovaNotify] 更新提醒狀態失敗：', e); }
        return hit;
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nrem:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nrem:([a-z]):(\w+)$/);
        if (!m) return;
        if (window.NovaDigest && typeof window.NovaDigest.cloudAct === 'function') window.NovaDigest.cloudAct(m[2], m[1], a);
        else { try { if (typeof window.showToast === 'function') window.showToast('⚠️ 要先在設定連上雲端分身才能處理提醒項目'); } catch (e) { /* */ } }
    }, true);

    window.NovaNotify = {
        VERSION: '1.5.0-android.1', remAck: remAck, vaultLocked: vaultLocked, TITLE: TITLE, sid: sid, ensure: ensure, isNotifySid: isNotifySid, post: post, noteExternal: noteExternal, osNotify: osNotify,
        unread: unread, markRead: markRead, badgeHtml: badgeHtml, open: open, routeSched: routeSched,
        settings: settings, setSetting: setSetting, _t: { plain: plain }
    };
})();
