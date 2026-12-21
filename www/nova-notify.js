/*
  ════════════════════════════════════════════════════════════════
  nova-notify.js — 「📮 NOVA 通知」專屬對話（手機版）：NOVA 自己發出的訊息與通知都集中在這裡
  ════════════════════════════════════════════════════════════════
  目前版本：v1.6.3-android.1（對標桌面 nova-notify.js v1.6.0）
  最後更新：2026-12-21

  版本紀錄：
  v1.6.3-android.1 - App v2.6.212。拿掉紅色 📮（使用者要求「消除 NOVA 通知的紅色標誌（也同時修手機版本）」；對標桌面 nova-notify.js v1.6.1）：
           對話標題「📮 NOVA 通知」改成「NOVA 通知」，通知訊息的頭像改成 🔔；之前存下來的標題與舊通知訊息的頭像，訊息載入後自動改掉一次。其他功能沒有改。
  v1.6.2-android.1 - App v2.6.211。修正「更新後檢查」誤報「可能還在用舊檔：nova-notify.js（載入的是 1.6.0-android.1）」：v1.6.1-android.1 只改了檔頭，
           程式裡的版本常數 NovaNotify.VERSION 還是 1.6.0-android.1，跟 index.html 的快取參數對不上。版本常數改成跟檔頭一致，功能沒有改。
  v1.6.1-android.1 - App v2.6.206。「🧵 通知分串」視窗原本寫死深色（#111827 底），白晝與白晝2 下整片黑（使用者截圖回報）。
           改成依主題取色：html 有 theme-light（白晝、白晝2 都有）時用 --nv-canvas／--nv-text／--nv-muted／--nv-line／--nv-accent，
           訊息泡泡用淺灰 #f1f4f9；「↩ 回覆這串」「‹ 全部」「✕」用 important 指定（白晝的全站按鈕規則會蓋成淺灰）；黑夜維持原本配色。
  v1.6.0-android.1 - App v2.6.193。通知對話依任務分串＋回覆接續（對標桌面 v1.6.0；搭配 nova-desk.js v1.3.0-android.1、nova-remind.js v1.1.0）：
           ① 每則通知都屬於一個「串」（novaNotify.th）：交辦的那句話、分派員的回覆、Bot 結果、排程結果、確認提醒的來回在同一串
              （呼叫端給 thread），其他通知各自一串。串的清單存 localStorage nova_notify_threads（標題、最後時間、則數、這串的未讀數；最多 150 串）。
           ② 通知訊息最後多一行「↩ 回覆　🧵 這串」：按「↩ 回覆」＝輸入框上方出現「回覆：<標題>」，下一句在通知對話打的話就接著那一串
              （NovaDesk 會把那一串的前文一起交給分派員）；按 ✕ 取消。按「🧵 這串」＝打開分串視窗看這一串。
              別處寫進來的訊息（排程結果、一般聊天的回答、Bot 成品）由呼叫端用 tagMsg() 補上串的標記與這一行。
              推到 Telegram、廣播到其他裝置的內容沒有這一行。
           ③ 分串視窗 openThreads(th)：手機改成全螢幕上下兩頁——先列出所有串（最新在上、各自的未讀數），點一串進去看訊息，
              底下「↩ 回覆這串」，左上「‹ 全部」回清單。看過的串未讀歸零；對話列表上的總未讀數照舊。
           ④ noteExternal()：NovaDesk.onExternal() 回傳這則屬於哪一串（從通知對話排定的排程），剛寫進來的那則補上分串標記。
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
    var TITLE = 'NOVA 通知', ICON = '🔔';   // v1.6.3-android.1：拿掉紅色 📮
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

    // ───────────── v1.6.0-android.1：分串（照桌面 v1.6.0；分串視窗改成手機的上下兩頁） ─────────────
    var K_THR = 'nova_notify_threads';
    function newTh() { return 't' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
    function thrAll() { try { var o = JSON.parse(lsGet(K_THR) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
    function thrSave(o) {
        var ks = Object.keys(o);
        if (ks.length > 150) ks.sort(function (a, b) { return (o[a].at || 0) - (o[b].at || 0); }).slice(0, ks.length - 150).forEach(function (k) { delete o[k]; });
        lsSet(K_THR, JSON.stringify(o));
    }
    var openTh = null;   // 分串視窗正在看的那一串
    function thrTouch(th, title, src) {
        if (!th) return;
        var o = thrAll(), t = o[th] || { title: '', n: 0, unread: 0, src: src || '' };
        if (!t.title && title) t.title = String(title).replace(/[*#`>\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
        t.n = (t.n || 0) + 1; t.at = Date.now();
        if (openTh !== th && !viewing()) t.unread = (t.unread || 0) + 1;
        o[th] = t; thrSave(o);
    }
    function thrRead(th) { var o = thrAll(); if (o[th] && o[th].unread) { o[th].unread = 0; thrSave(o); } }
    function thrTitle(th) { var t = thrAll()[th]; return (t && t.title) || '這一串'; }
    function linksLine(th) { return '\n\n[↩ 回覆](#nthr:' + th + ')　[🧵 這串](#nthv:' + th + ')'; }
    function stripLinks(t) { return String(t || '').replace(/\n\n\[↩ 回覆\]\(#nthr:\w+\)　\[🧵 這串\]\(#nthv:\w+\)\s*$/, ''); }
    // 別處寫進通知對話的訊息補上分串標記（links＝要不要加「↩ 回覆　🧵 這串」）
    function tagMsg(m, th, links, title) {
        try {
            if (m != null && typeof m !== 'object') m = (appState.messages || []).filter(function (x) { return x && String(x.id) === String(m); })[0];
            if (!m || !th) return false;
            m.novaThread = th;
            if (links && !/#nthr:\w+\)/.test(String(m.text || ''))) m.text = String(m.text || '') + linksLine(th);
            if (typeof window.saveToDB === 'function') window.saveToDB('messages', m);
            thrTouch(th, title || stripLinks(m.text).slice(0, 60), m.sender === 'user' ? 'user' : 'ai');
            if (String(appState.currentSessionId) === sid() && typeof window.renderMessages === 'function') window.renderMessages();
            return true;
        } catch (e) { return false; }
    }
    function threadMsgs(th) {
        try { return (appState.messages || []).filter(function (m) { return m && String(m.sessionId) === sid() && ((m.novaNotify && m.novaNotify.th === th) || m.novaThread === th); }); } catch (e) { return []; }
    }
    // 回覆某一串：輸入框上方的提示列
    var REPLY = null;
    function setReply(th) {
        if (!th) return;
        REPLY = { th: th, at: Date.now() };
        thrRead(th);
        try { if (!isNotifySid(appState.currentSessionId)) open(); } catch (e) { /* */ }
        showReplyBar();
        try { var inp = document.getElementById('user-input'); if (inp) inp.focus(); } catch (e) { /* */ }
    }
    function clearReply() { REPLY = null; showReplyBar(); }
    function takeReply() {   // NovaDesk 用：取走這次要接的串（30 分鐘內有效、只用一次）
        if (!REPLY || Date.now() - REPLY.at > 30 * 60000) { REPLY = null; showReplyBar(); return null; }
        var th = REPLY.th; REPLY = null; showReplyBar(); return th;
    }
    function showReplyBar() {
        try {
            var bar = document.getElementById('nova-thr-reply');
            var inp = document.getElementById('user-input');
            var on = REPLY && isNotifySid(appState.currentSessionId);
            if (!on) { if (bar) bar.remove(); return; }
            var composer = document.getElementById('nova-composer') || (inp && inp.parentElement);
            if (!composer || !composer.parentElement) return;
            if (!bar) {
                bar = document.createElement('div'); bar.id = 'nova-thr-reply';
                bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 10px 0;padding:6px 10px;border-radius:10px;background:rgba(14,165,233,.15);color:#38bdf8;font-size:12px;';
                composer.parentElement.insertBefore(bar, composer);
            }
            bar.innerHTML = '';
            var t = document.createElement('span'); t.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'; t.textContent = '↩ 回覆：' + thrTitle(REPLY.th);
            var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.title = '取消回覆';
            x.style.cssText = 'border:none;background:transparent;color:inherit;font-size:15px;padding:0 4px;';
            x.onclick = clearReply;
            bar.append(t, x);
        } catch (e) { /* */ }
    }
    function fmtAt(ms) { if (!ms) return ''; var d = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); }; return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
    var plainKeep = function (t) { return String(t || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]*)\]\((#[^)]*)\)/g, '$1').replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1 $2'); };
    // 分串視窗（手機：先列出所有串，點一串進去看訊息，左上「‹ 全部」回清單）
    function openThreads(th) {
        var old = document.getElementById('nova-thr-panel'); if (old) old.remove();
        var LT = document.documentElement.classList.contains('theme-light');   // v1.6.1：白晝、白晝2
        var bg = LT ? 'var(--nv-canvas,#fafbfd)' : '#111827', fg = LT ? 'var(--nv-text,#0f172a)' : '#f3f4f6', mu = LT ? 'var(--nv-muted,#526077)' : '#9ca3af',
            bd = LT ? 'var(--nv-line,#e1e6ee)' : '#374151', hl = LT ? '#f1f4f9' : '#1f2937', ac = LT ? 'var(--nv-accent,#2f63d6)' : '#38bdf8';
        var ov = document.createElement('div'); ov.id = 'nova-thr-panel';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:' + bg + ';color:' + fg + ';display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);';
        var head = document.createElement('div'); head.style.cssText = 'display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid ' + bd + ';';
        var back = document.createElement('button'); back.type = 'button'; back.textContent = '‹ 全部'; back.style.cssText = 'display:none;border:none;background:transparent;color:' + ac + ';font-size:14px;padding:4px 6px;';
        var ht = document.createElement('b'); ht.textContent = '🧵 通知分串'; ht.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;';
        var close = document.createElement('button'); close.type = 'button'; close.textContent = '✕'; close.style.cssText = 'border:none;background:transparent;color:' + fg + ';font-size:18px;padding:2px 8px;';
        head.append(back, ht, close);
        var body = document.createElement('div'); body.style.cssText = 'flex:1;overflow:auto;-webkit-overflow-scrolling:touch;';
        var foot = document.createElement('div'); foot.style.cssText = 'display:none;padding:10px 12px;border-top:1px solid ' + bd + ';';
        var rb = document.createElement('button'); rb.type = 'button'; rb.textContent = '↩ 回覆這串';
        rb.style.cssText = 'width:100%;padding:11px;border-radius:12px;border:none;background:' + (LT ? ac : '#0ea5e9') + ';color:#fff;font-weight:700;font-size:15px;';
        foot.appendChild(rb);
        if (LT) {   // v1.6.1：白晝主題的 #light-theme-fix 會把有 background 的按鈕一律蓋成淺灰（!important），這三顆用 important 指定回來
            rb.style.setProperty('background', 'var(--nv-accent,#2f63d6)', 'important'); rb.style.setProperty('color', '#fff', 'important');
            back.style.setProperty('background', 'transparent', 'important'); back.style.setProperty('color', ac, 'important');
            close.style.setProperty('background', 'transparent', 'important');
        }
        ov.append(head, body, foot); document.body.appendChild(ov);
        function done() { openTh = null; ov.remove(); }
        close.onclick = done;
        back.onclick = function () { showList(); };
        function showList() {
            openTh = null; back.style.display = 'none'; foot.style.display = 'none'; ht.textContent = '🧵 通知分串';
            body.innerHTML = '';
            var all = thrAll(), keys = Object.keys(all).sort(function (a, b) { return (all[b].at || 0) - (all[a].at || 0); });
            if (!keys.length) { var e1 = document.createElement('div'); e1.style.cssText = 'padding:16px;color:' + mu + ';font-size:13px;'; e1.textContent = '還沒有分串（從這一版起的通知才會分串）。'; body.appendChild(e1); return; }
            keys.forEach(function (k) {
                var t = all[k], r = document.createElement('div'); r.dataset.th = k;
                r.style.cssText = 'padding:12px 14px;border-bottom:1px solid ' + bd + ';';
                var a = document.createElement('div'); a.style.cssText = 'display:flex;gap:6px;align-items:center;';
                var nm = document.createElement('span'); nm.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;'; nm.textContent = t.title || '（沒有標題）';
                a.appendChild(nm);
                if (t.unread) { var u = document.createElement('span'); u.className = 'nova-notify-badge'; u.textContent = t.unread > 99 ? '99+' : t.unread; a.appendChild(u); }
                var sub = document.createElement('div'); sub.style.cssText = 'font-size:11px;color:' + mu + ';margin-top:2px;'; sub.textContent = fmtAt(t.at) + '・' + (t.n || 0) + ' 則';
                r.append(a, sub); r.onclick = function () { pick(k); };
                body.appendChild(r);
            });
        }
        function pick(k) {
            openTh = k; thrRead(k);
            back.style.display = ''; foot.style.display = ''; ht.textContent = thrTitle(k);
            rb.onclick = function () { done(); setReply(k); };
            body.innerHTML = '';
            var wrap = document.createElement('div'); wrap.style.cssText = 'padding:12px;font-size:14px;line-height:1.6;';
            var ms = threadMsgs(k);
            if (!ms.length) { var e0 = document.createElement('div'); e0.style.color = mu; e0.textContent = '這一串的訊息已經不在對話裡了（可能被刪掉）。'; wrap.appendChild(e0); }
            ms.forEach(function (m) {
                var b = document.createElement('div');
                b.style.cssText = 'margin:0 0 10px;padding:8px 10px;border-radius:12px;white-space:pre-wrap;word-break:break-word;' + (m.sender === 'user' ? 'background:' + (LT ? '#eaf0fa' : 'rgba(59,130,246,.18)') + ';margin-left:32px;' : 'background:' + hl + ';margin-right:32px;');
                var who = document.createElement('div'); who.style.cssText = 'font-size:11px;color:' + mu + ';margin-bottom:2px;';
                who.textContent = (m.sender === 'user' ? '你' : ((m.speaker && m.speaker.name) || 'NOVA')) + (m.time ? '・' + m.time : '');
                var tx = document.createElement('div'); tx.textContent = plainKeep(stripLinks(m.text)).slice(0, 6000);
                b.append(who, tx); wrap.appendChild(b);
            });
            body.appendChild(wrap);
            body.scrollTop = body.scrollHeight;
        }
        var all0 = thrAll();
        if (th && all0[th]) pick(th); else showList();
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nthr:"],a[href^="#nthv:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nth([rv]):(\w+)$/);
        if (!m) return;
        if (m[1] === 'r') setReply(m[2]); else openThreads(m[2]);
    }, true);

    function post(o) {
        o = o || {};
        if (vaultLocked()) { if (HOLD.length < 100) { HOLD.push(o); saveHold(); } return null; }   // v1.3.0；v1.5.0 同時存進 localStorage
        var s = ensure();
        var src = String(o.source || 'system');
        var title = String(o.title || SRC_LABEL[src] || '通知').slice(0, 160);
        var body = String(o.body || '').slice(0, 30000);
        var text = o.plain ? (body || title) : ('**' + title + '**' + (body ? '\n\n' + body : '') + '\n\n*— ' + (SRC_LABEL[src] || src) + '・' + fmtNow() + '*');
        var th = o.thread || newTh();   // v1.6.0：沒有指定就自己一串
        if (o.noThreadLinks !== true) text += linksLine(th);
        var msg = null;
        try {
            msg = { id: (typeof window.genMsgId === 'function' ? window.genMsgId() : Date.now()), sessionId: s, text: text, sender: 'ai',
                model: (window.appState && appState.currentModel) || 'gemini', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                sources: Array.isArray(o.sources) ? o.sources : [], files: [], actionData: null,
                speaker: { icon: ICON, color: '#0ea5e9', name: 'NOVA 通知', role: SRC_LABEL[src] || '' }, novaNotify: { source: src, level: o.level || 'normal', at: Date.now(), rem: Array.isArray(o.rem) ? o.rem.slice(0, 20) : undefined, th: th } };   // v1.2.0 rem
            appState.messages.push(msg);
            thrTouch(th, o.threadTitle || (o.plain ? body : title), src);   // v1.6.0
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
        var th = null;
        try { if (window.NovaDesk && window.NovaDesk.onExternal) th = window.NovaDesk.onExternal(text, sender) || null; } catch (e) { /* ★ v1.4.0-android.1 */ }
        try {   // v1.6.0：剛寫進來的那則補上分串（交辦排定的排程結果接回原本那一串）
            var ms = (appState.messages || []).filter(function (m) { return m && String(m.sessionId) === sid() && m.sender === sender && !m.novaThread && !(m.novaNotify && m.novaNotify.th); });
            var last = ms[ms.length - 1];
            if (last && String(last.text || '').indexOf(String(text || '').slice(0, 40)) >= 0) tagMsg(last, th || newTh(), sender === 'ai');
        } catch (e) { /* */ }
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

    // ★ v1.6.3-android.1：拿掉紅色 📮（使用者要求「消除 NOVA 通知的紅色標誌」）——對話標題改成「NOVA 通知」、通知頭像改成 🔔；
    //   之前已經存下來的標題與通知訊息頭像也一起改掉（訊息載入後做一次）。
    function dropRedMark() {
        try {
            var s = sid(), st = window.appState; if (!s || !st) return false;
            var ch = false, n = 0;
            if (st.chatTitles && st.chatTitles[s] === '📮 NOVA 通知') { st.chatTitles[s] = TITLE; lsSet('nova_chat_titles', JSON.stringify(st.chatTitles)); ch = true; }
            (st.messages || []).forEach(function (m) {
                if (m && String(m.sessionId) === s && m.speaker && m.speaker.icon === '📮') { m.speaker.icon = ICON; if (typeof saveToDB === 'function') saveToDB('messages', m); n++; }
            });
            if (n && String(st.currentSessionId) === s && typeof renderMessages === 'function') renderMessages();
            if ((n || ch) && typeof renderChatHistoryList === 'function') renderChatHistoryList();
            return (st.messages || []).length > 0 && !vaultLocked();
        } catch (e) { return false; }
    }
    (function migRed(k) { if (dropRedMark() || k > 1200) return; setTimeout(function () { migRed(k + 1); }, 3000); })(0);

    window.NovaNotify = {
        VERSION: '1.6.3-android.1', remAck: remAck, vaultLocked: vaultLocked, TITLE: TITLE, sid: sid, ensure: ensure, isNotifySid: isNotifySid, post: post, noteExternal: noteExternal, osNotify: osNotify,
        unread: unread, markRead: markRead, badgeHtml: badgeHtml, open: open, routeSched: routeSched,
        newThread: newTh, tagMsg: tagMsg, threadMsgs: threadMsgs, threadTitle: thrTitle, threads: thrAll, setReply: setReply, clearReply: clearReply, takeReply: takeReply,
        replying: function () { return REPLY ? REPLY.th : null; }, openThreads: openThreads, showReplyBar: showReplyBar, stripLinks: stripLinks,   // v1.6.0
        settings: settings, setSetting: setSetting, _t: { plain: plain }
    };
})();
