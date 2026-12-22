/*
  ════════════════════════════════════════════════════════════════
  nova-desk.js — 在「📮 NOVA 通知」對話裡交辦工作＋工作看板（手機版）
  ════════════════════════════════════════════════════════════════
  目前版本：v1.3.3-android.1（對標桌面 nova-desk.js v1.3.0）
  最後更新：2026-12-22

  版本紀錄：
  v1.3.3-android.1 - App v2.6.214。通知對話輸入框上方的三個按鈕（工作看板／現在檢查需要注意的事／分串）改成無框無底色的小圖示（Phosphor：看板、放大鏡、樹狀），
           長按或滑過顯示名稱（title／aria-label），觸控區 40×36；拿掉「打字＝交辦（開頭加 ! 直接聊天）」這行說明（輸入框的提示文字照舊）。
           比照桌面 nova-desk.js v1.3.2（使用者要求）。白晝的全站按鈕規則會替有底色的按鈕加淺灰底，這三顆用 important 指定透明。功能沒有改。
  v1.3.2-android.1 - App v2.6.211。修正「更新後檢查」誤報「可能還在用舊檔：nova-desk.js（載入的是 1.3.0-android.1）」：v1.3.1-android.1 只改了檔頭，
           程式裡的版本常數 NovaDesk.VERSION 還是 1.3.0-android.1，跟 index.html 的快取參數對不上。版本常數改成跟檔頭一致，功能沒有改。
  v1.3.1-android.1 - App v2.6.206。① 「🗂 工作看板」與通知對話上方的按鈕列原本寫死深色，白晝與白晝2 下是黑底（使用者截圖回報）。
           改成依主題取色（html 有 theme-light 時用 --nv-card／--nv-text／--nv-muted／--nv-line，看板卡片淺灰 #f4f6fa、欄標題深藍／深綠）；黑夜不變。
           ② 看板底下的說明「手機版沒有『等你決定』與長期目標」已過時（v2.6.202／v2.6.203 起有），改成連到 🗳 等你決定 與 🎯 長期目標，並顯示待決件數與進行中目標數。
  v1.3.0-android.1 - App v2.6.193。分串＋回覆接續（對標桌面 v1.3.0 的①～④；搭配 nova-notify.js v1.6.0-android.1）：
           ① 每次交辦是一串：你那句話、分派員的回覆、Bot 的成品與完成／失敗、排定的排程結果、改走一般聊天時你的話與回答，都標同一串
              （NovaNotify thread）。「!」開頭的直接聊天也自成一串。
           ② 回覆接續：在通知訊息按「↩ 回覆」後打的話（NovaNotify.takeReply）＝接那一串——分派員會拿到那一串的前文（最多 8 則、每則 400 字），
              改走一般聊天時開頭註明「（接續『標題』）」；結果照樣標回同一串。也可以在分串視窗按「↩ 回覆這串」。
           ③ 通知對話上方的工具列多「🧵 分串」按鈕；切換對話時更新「回覆：…」提示列。
           ④ Bot 做完時：那一串多一則「✅ 交辦完成／❌ 沒有完成」，Bot 貼進通知對話的成品也標進同一串（以前只有手機通知）。
           （桌面 v1.3.0 的⑤自我學習：手機沒有 NovaLearn，不移植。）
  v1.2.0-android.1 - App v2.6.191。handle() 最前面先問 NovaRemind.wants()：Telegram 傳進通知對話的「請提醒我…」（或正在確認中的提醒草稿的回覆）
           交給 nova-remind.js v1.0.0 先確認日期、時間、頻率再加到排程管理；跟提醒無關的照舊由分派員處理。
           （在 App 裡打字的那條路由主程式 handleSendMessage 先問，這裡是給 Telegram 走的。）
  v1.1.0-android.1 - App v2.6.190。交辦結果廣播（使用者要求：在任何一台的「📮 NOVA 通知」對話直接打字交辦，由誰處理維持現狀，
           但執行結果要送到所有開著的電腦、手機與 Telegram，發起的那台不用再收一次；搭配 nova-digest.js v2.3.0-android.1、
           nova-notify.js v1.4.0-android.1、雲端 nova-cloud v0.9.0、桌面 nova-desk.js v1.1.0）：
           ① 分派員的每個回覆（直接回答、已交給 Bot、已排定、看板、失敗說明…）寫進手機的通知對話後，連同你交辦的那句話交給
              NovaDigest.deskFan()，由雲端送到所有電腦與 Telegram（靜音）；不會送回這支手機。
           ② 改走一般聊天（分派員判斷 chat、Bot 不能用、或開頭加「!」）時，等 AI 回答寫完再廣播；背景直接回答的也廣播。
           ③ Bot 背景工作做完（成功或失敗）連同成品廣播；從這裡排定的 AI 排程任務，結果寫進通知對話時也廣播（NovaDesk.onExternal）。
           ④ 只有連上雲端分身時才會廣播；沒連上照舊只在手機顯示。
  v1.0.0-android.1 - App v2.6.186。新檔，移植桌面 nova-desk.js v1.0.0（使用者要求：像 Claude Duet 一樣「傳一句話它在背景做完、有事才找你」；
           搭配 nova-notify.js v1.1.0-android.1、nova-digest.js v1.1.0-android.1、telegram.js v2.6.186、nova-experts-glue.js v1.11.3、
           nova-app-main.js v1.5.45）。
           ① 在「📮 NOVA 通知」對話打字＝交辦給 NOVA（主程式 handleSendMessage 最前面先問 NovaDesk.shouldHandle()；開頭加「!」、附了檔案、
              / 指令、自主／即時／翻譯模式中都照一般聊天處理）。Telegram 傳來的文字也進同一條對話（設定可關，見 nova-notify.js）。
           ② 由最高級的已啟用 Gemini Flash 當「分派員」判斷怎麼處理（只回 JSON）：
              reply 直接回答／反問；now 現在就在背景做（交給最適合的 Bot，走多 Bot 引擎，成品貼回通知對話）；
              later 指定時間或週期（建立 AI 排程任務，結果寫回通知對話）；chat 在對話裡即時處理（一般聊天）。
           ③ 不用 AI 的快速指令：「看板」「進度」→ 文字版看板。
           ④ 交辦紀錄存 localStorage nova_desk_tasks（最多 200 筆）；Bot 做完或失敗都補一則通知（含手機通知；從 Telegram 交辦的也推回 Telegram）。
           ⑤ NovaDesk.openBoard()：工作看板（進行中／已完成；手機改成上下排列），開著時每 15 秒更新。通知對話上方的工具列可開。
           與桌面的差異（手機沒有常駐大腦）：
           ・沒有「等你決定」批准佇列與長期目標，所以分派員沒有 approve／deny／goal／answer_goal；跨天的事改用週期性的 AI 排程任務。
           ・「現在做」要開啟多 Bot 模式且至少一位啟用的 Bot；沒有 Bot 時：在 App 裡交辦→改成一般聊天，從 Telegram 交辦→在背景直接用 AI 回答
             （不切換你正在看的對話）。Bot 遇到高風險動作照舊：你在場就跳確認，沒人在場不執行。
           【限制】交辦只在 NOVA 開著時處理（Telegram 的訊息會等 App 醒著時才讀到）；分派是 AI 判斷，可能分錯，可以在對話裡再說一次。
  ════════════════════════════════════════════════════════════════
*/
(function () {
    'use strict';
    if (window.NovaDesk) return;

    var LS_TASKS = 'nova_desk_tasks', LS_ON = 'nova_desk_on';
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var lsGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } };
    var clip = function (s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var fmt = function (ms) { if (!ms) return ''; var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var SAFE_NOTE = '\n\n【規則】寄信、回信、刪除任何東西、對外發布或分享、付款之前，一律先準備好內容並等使用者批准，不要自行執行。';
    var GL = function () { return window.NovaExpertsGlue; };

    function enabled() { return lsGet(LS_ON) !== '0'; }
    function setEnabled(v) { lsSet(LS_ON, v ? '1' : '0'); }

    // ───────────── 交辦紀錄 ─────────────
    function tasks() { try { var a = JSON.parse(lsGet(LS_TASKS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function saveTasks(a) { lsSet(LS_TASKS, JSON.stringify(a.slice(-200))); }
    function addTask(t) { var a = tasks(); t.id = t.id || ('dk' + Date.now() + Math.floor(Math.random() * 90 + 10)); t.created = Date.now(); a.push(t); saveTasks(a); return t; }
    function patchTask(id, p) { var a = tasks(); a.forEach(function (t) { if (t.id === id) Object.assign(t, p); }); saveTasks(a); }

    // ───────────── 對話輸出 ─────────────
    var FAN_FN = function () { return window.NovaDigest && window.NovaDigest.deskFan; };   // ★ v1.1.0-android.1
    var say = function (body, o) {
        o = o || {};
        if (!window.NovaNotify) return;
        var th = o.thread || (CUR && CUR.th) || null;   // v1.3.0：同一串
        window.NovaNotify.post({ source: 'desk', plain: true, title: o.title || '', body: body, os: !!o.os, tg: !!o.tg, thread: th || undefined, threadTitle: CUR && CUR.th === th ? (CUR.title || CUR.text) : undefined });
        var c = fanCtx(o); if (c && !o.noFan) fanOut(body, c.text, c.from);   // ★ v1.1.0-android.1
    };
    function echoUser(text, from) {
        try {
            var sid = window.NovaNotify ? window.NovaNotify.ensure() : null;
            if (sid && typeof window.addMessage === 'function') {
                window.addMessage((from === 'telegram' ? '📱 ' : '') + text, 'user', null, [], null, null, sid);
                var m = appState.messages[appState.messages.length - 1];
                if (from === 'telegram') { try { window.NovaNotify.noteExternal(sid, text, 'user', false); } catch (e) { /* */ } }
                return m && m.sessionId === sid && m.sender === 'user' ? m.id : null;
            }
        } catch (e) { /* */ }
        return null;
    }
    // 改走一般聊天時，一般聊天會自己再顯示一次你的話：先把剛才代貼的那則拿掉，避免重複
    function unEcho(id) {
        if (id == null) return;
        try {
            appState.messages = appState.messages.filter(function (m) { return m.id !== id; });
            if (typeof window.deleteFromDB === 'function') window.deleteFromDB('messages', id);
            else if (typeof deleteFromDB === 'function') deleteFromDB('messages', id);   // eslint-disable-line no-undef
            if (typeof window.renderMessages === 'function') window.renderMessages();
        } catch (e) { /* */ }
    }

    // ───────────── ★ v1.1.0-android.1：交辦結果廣播到其他裝置與 Telegram（發起的這台不再收） ─────────────
    var CUR = null;   // 目前在處理的那句話 { text, from }
    function fanOut(body, cmd, from) {
        body = String(body || '').trim();
        if (!body) return;
        try { var f = FAN_FN(); if (f) f({ cmd: String(cmd || ''), body: body, from: from || 'desk' }); } catch (e) { /* 廣播失敗不影響這台 */ }
    }
    function fanCtx(o) { return (o && o.fan) || CUR; }
    // 改走一般聊天時：等這則 AI 回答寫完（文字不再變、也不在思考中）再廣播
    function watchChat(cmd, from, th) {
        var sid = window.NovaNotify ? window.NovaNotify.ensure() : null;
        if (!sid) return;
        var NN = window.NovaNotify, userTagged = !th;
        var known = {}, last = -1, stable = 0, n = 0;
        try { (appState.messages || []).forEach(function (m) { if (String(m.sessionId) === String(sid)) known[m.id] = 1; }); } catch (e) { return; }
        var iv = setInterval(function () {
            if (++n > 900) { clearInterval(iv); return; }   // 最多等 30 分鐘
            if (!userTagged && NN && NN.tagMsg) {   // v1.3.0：一般聊天時，把你那句話也標進這一串
                try { var um = (appState.messages || []).filter(function (m) { return String(m.sessionId) === String(sid) && !known[m.id] && m.sender === 'user'; })[0]; if (um) { NN.tagMsg(um, th, false, cmd); userTagged = true; } } catch (e) { /* */ }
            }
            var ms = [];
            try { ms = (appState.messages || []).filter(function (m) { return String(m.sessionId) === String(sid) && !known[m.id] && m.sender === 'ai' && !m.novaNotify; }); } catch (e) { return; }
            if (!ms.length) return;
            var txt = ms.map(function (m) { return String(m.text || ''); }).join('\n\n'), len = txt.length;
            var thinking = false; try { thinking = !!appState.isThinking; } catch (e) { /* */ }
            if (len && len === last && !thinking) {
                if (++stable >= 2) {
                    clearInterval(iv);
                    if (th && NN && NN.tagMsg) ms.forEach(function (m, i) { NN.tagMsg(m, th, i === ms.length - 1, cmd); });   // v1.3.0
                    fanOut(NN && NN.stripLinks ? NN.stripLinks(txt) : txt, cmd, from);
                }
            }
            else { stable = 0; last = len; }
        }, 2000);
    }
    // 通知對話裡出現排程任務的結果（主程式 → NovaNotify.noteExternal）：是從這裡交辦、正在跑的排程才廣播
    function onExternal(text, sender) {
        if (sender !== 'ai' || !text) return;
        try {
            var run = (appState.todos || []).filter(function (t) { return t && t.fromDesk && t.aiRunningAt; })[0];
            if (!run) return;
            var t = tasks().filter(function (x) { return x.kind === 'sched' && String(x.ref) === String(run.id); })[0];
            fanOut(text, (t && t.text) || run.taskQuery || '', (t && t.from) || 'desk');
            return (t && t.th) || null;   // v1.3.0：排程結果接回原本那一串
        } catch (e) { /* */ }
        return null;
    }

    // ───────────── 收集狀態（分派員與看板共用） ─────────────
    function snapshot() {
        var roster = [];
        try { if (GL() && GL().deskRoster) roster = GL().deskRoster() || []; } catch (e) { roster = []; }
        var todos = [];
        try { todos = ((window.appState && appState.todos) || []).filter(function (t) { return t && (t.isAutoTask || t.isAutoSearch); }); } catch (e) { /* */ }
        return { ok: true, roster: roster, todos: todos, desk: tasks() };
    }

    // ───────────── 分派員 ─────────────
    function geminiKey() { try { return (window.appState && appState.keys && appState.keys.gemini) || lsGet('nova_key_gemini') || ''; } catch (e) { return ''; } }
    function flashModel() {
        var list = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
        for (var i = 0; i < list.length; i++) { try { if (!window.novaModelEnabled || window.novaModelEnabled(list[i])) return list[i]; } catch (e) { return list[i]; } }
        return 'gemini-3.6-flash';
    }
    function buildPrompt(text, s, now) {
        var d = now || new Date();
        var ctx = {
            Bot: s.roster.map(function (b) { return { id: b.id, name: b.name }; }),
            最近的交辦: s.desk.slice(-10).map(function (t) { return { title: t.title, kind: t.kind, status: t.status || '', at: fmt(t.created), note: clip(t.note, 80) }; }),
            AI排程任務: s.todos.filter(function (t) { return !t.done; }).slice(0, 10).map(function (t) { return { text: clip(t.taskQuery || t.text, 60), next: fmt(t.alertTime) }; })
        };
        return [
            '你是 NOVA 的「交辦分派員」。使用者在 NOVA 手機版的專屬通知對話（或 Telegram）傳來一句話，判斷要怎麼處理，只回一個 JSON 物件，不要其他文字。',
            '現在時間：' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '（星期' + '日一二三四五六'[d.getDay()] + '）',
            '目前狀態：' + JSON.stringify(ctx),
            'action 只能是下列其中一個：',
            '- reply：問問題、問進度、閒聊，或資訊不夠要反問 → reply 寫回答（繁體中文，可以根據上面的狀態回答；不要假裝做了任何事）',
            '- now：要 NOVA 現在去做一件事（查資料、整理、比較、寫草稿…）→ title（12 字內）、instruction（完整、具體的工作說明，保留使用者原意，不要擴大範圍）、bot_id（從 Bot 名單挑最適合的；沒有 Bot 就留空）',
            '- later：指定時間或週期才做（「明天 9 點」「每週一早上」「每天」），或要好幾天反覆追蹤的事（改成週期性排程）→ title、instruction、at（本地時間 YYYY-MM-DDTHH:MM，必須是未來）、repeat_min（0＝只做一次；每天＝1440；每週＝10080）',
            '- chat：需要在對話裡即時來回處理（例如要操作手機、看畫面、使用者說「直接在這裡做」）',
            '規則：寄信、刪除、對外發布、付款只能「準備好等使用者決定」；不確定是 now 還是 reply 時選 reply 並反問。',
            '回傳格式：{"action":"","reply":"","title":"","instruction":"","bot_id":"","at":"","repeat_min":0}',
            '使用者的話：' + text
        ].join('\n');
    }
    function parseJson(t) {
        var s = String(t || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
        var a = s.indexOf('{'), b = s.lastIndexOf('}');
        if (a < 0 || b <= a) return null;
        try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
    }
    var ACTIONS = ['reply', 'now', 'later', 'chat'];
    async function callGemini(prompt, json) {
        var key = geminiKey(), model = flashModel(), ver = (typeof window._novaDrGeminiApiVer === 'function') ? window._novaDrGeminiApiVer(model) : 'v1beta';
        var gen = { maxOutputTokens: 4096 };
        if (json) gen.responseMimeType = 'application/json';
        try { var th = window._novaDrThinkingConfig && window._novaDrThinkingConfig(model, 'low'); if (th) gen.thinkingConfig = th; } catch (e) { /* */ }
        var ctl = new AbortController(), timer = setTimeout(function () { try { ctl.abort(); } catch (e) { /* */ } }, 90000), res;
        try {
            res = await fetch('https://generativelanguage.googleapis.com/' + ver + '/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
                body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gen }) });
        } finally { clearTimeout(timer); }
        var raw = await res.text(), data = null; try { data = JSON.parse(raw); } catch (e) { data = null; }
        if (!res.ok) throw new Error('Gemini 錯誤 ' + res.status + '：' + (((data && data.error && data.error.message) || raw) + '').slice(0, 120));
        var cand = ((data && data.candidates) || [])[0] || {};
        return ((cand.content && cand.content.parts) || []).filter(function (p) { return p && p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
    }
    async function ask(prompt, json) {
        if (geminiKey()) return await callGemini(prompt, json);
        if (typeof window.fetchAIResponse !== 'function') throw new Error('AI 呼叫函式還沒載入');
        var res = await window.fetchAIResponse(prompt, (window.appState && appState.currentModel) || 'gemini', { enableSearch: false, isAnalysis: true, noChatDecor: true, rawUserText: '' });
        return typeof res === 'string' ? res : (res && res.text);
    }
    async function classify(text, s) {
        var j = parseJson(await ask(buildPrompt(text, s), true));
        if (!j || ACTIONS.indexOf(j.action) < 0) throw new Error('分派結果看不懂');
        return j;
    }
    // 不用 AI 的快速指令
    function quick(text) {
        var t = String(text || '').trim();
        if (/^(看板|工作看板|進度|狀態|board)$/i.test(t)) return { action: 'board' };
        return null;
    }
    function parseAt(s, now) {
        var m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{1,2}):(\d{2})/);
        if (!m) return null;
        var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0, 0);
        if (isNaN(d)) return null;
        if (d.getTime() <= (now || Date.now())) return null;
        return d.getTime();
    }

    // ───────────── 各種處理 ─────────────
    var busy = 0;
    async function runChat(text, from, echoId) {
        if (from === 'telegram') { await bgAnswer(text, from); return; }   // 手機：從 Telegram 來的不切換你正在看的對話
        unEcho(echoId);
        var sid = window.NovaNotify ? window.NovaNotify.ensure() : null;
        try { if (sid && String(appState.currentSessionId) !== sid && typeof window.loadChatSession === 'function') window.loadChatSession(sid); } catch (e) { /* */ }
        var input = document.getElementById('user-input');
        var send = typeof window.handleSendMessage === 'function' ? window.handleSendMessage : (typeof handleSendMessage === 'function' ? handleSendMessage : null);   // eslint-disable-line no-undef
        if (!input || !send) { say('⚠️ 沒辦法改成一般聊天（輸入框不存在）。'); return; }
        window._novaDeskBypassOnce = true;
        watchChat(text, from, CUR && CUR.th);   // ★ v1.1.0-android.1；v1.3.0 標同一串
        input.value = CUR && CUR.reply && CUR.title ? '（接續「' + CUR.title + '」）' + text : text;   // v1.3.0：接續的那一串在開頭註明
        await send();
    }
    // 在背景直接用 AI 回答（可上網查），寫進通知對話並推回 Telegram
    async function bgAnswer(text, from) {
        var tg = from === 'telegram';
        try {
            if (typeof window.fetchAIResponse !== 'function') throw new Error('AI 呼叫函式還沒載入');
            var res = await window.fetchAIResponse((CUR && CUR.work) || text, (window.appState && appState.currentModel) || 'gemini', { enableSearch: true, isAnalysis: true, noChatDecor: true, rawUserText: text });   // v1.3.0：接續時帶前文
            var out = String(typeof res === 'string' ? res : (res && res.text) || '').trim();
            if (!out) throw new Error('AI 沒有回應內容');
            if (window.NovaNotify) window.NovaNotify.post({ source: 'desk', plain: true, body: out, os: tg, tg: tg, sources: (res && res.sources) || [], thread: (CUR && CUR.th) || undefined });
            fanOut(out, text, from);   // ★ v1.1.0-android.1
        } catch (e) { say('⚠️ 沒有回答成功：' + clip((e && e.message) || e, 120), { tg: tg }); }
    }
    async function act(j, text, from, s, echoId) {
        var tg = from === 'telegram';
        if (j.action === 'board') { say(boardText(s), { tg: tg }); return; }
        if (j.action === 'reply') { say(String(j.reply || '（沒有回答內容）'), { tg: tg }); return; }
        if (j.action === 'chat') { await runChat(text, from, echoId); return; }
        if (j.action === 'now') {
            var title = clip(j.title || text, 24), instr = String(j.instruction || text).slice(0, 3600) + SAFE_NOTE;
            var sid = window.NovaNotify ? window.NovaNotify.ensure() : '';
            var r = null;
            try { r = (s.roster.length && GL() && GL().deskRun) ? GL().deskRun(sid, { botId: j.bot_id, title: title, instruction: instr, type: 'research', request: text }) : null; }
            catch (e) { r = { ok: false, reason: (e && e.message) || String(e) }; }
            if (!r || !r.ok) {
                say((r && r.reason ? '（' + r.reason + '，' : '（目前沒有可用的 Bot 能在背景做，') + (tg ? '先直接回答）' : '改在這個對話直接處理）'), { tg: tg });
                await runChat(text, from, echoId);
                return;
            }
            var bth = (CUR && CUR.th) || null, bknown = {};   // v1.3.0：Bot 貼進來的成品標進同一串
            try { (appState.messages || []).forEach(function (m) { if (String(m.sessionId) === String(sid)) bknown[m.id] = 1; }); } catch (e) { /* */ }
            var t = addTask({ title: title, kind: 'bot', bot: r.bot.name, from: from, text: clip(text, 200), status: 'running', th: bth });
            say('🧩 已交給 **' + (r.bot.icon ? r.bot.icon + ' ' : '') + r.bot.name + '** 在背景做：' + title + '\n完成後會在這裡通知你；過程中要寄信、刪除或對外發布的，會先問你。', { tg: tg });
            Promise.resolve(r.done).then(function (batch) {
                var tk = batch && batch.tasks && batch.tasks[0];
                var ok = !!(tk && tk.status === 'done');
                patchTask(t.id, { status: ok ? 'done' : 'failed', ended: Date.now(), note: tk ? clip(tk.error || '', 120) : '' });
                var head = ok ? '✅ 交辦完成：' + title : '❌ 交辦「' + title + '」沒有完成' + (tk && tk.error ? '：' + clip(tk.error, 120) : '');
                var NN = window.NovaNotify;
                if (bth && NN && NN.tagMsg) {   // v1.3.0
                    try { (appState.messages || []).filter(function (m) { return String(m.sessionId) === String(sid) && !bknown[m.id] && m.sender !== 'user' && !m.novaThread && !(m.novaNotify && m.novaNotify.th); }).forEach(function (m) { NN.tagMsg(m, bth, false, title); }); } catch (e) { /* */ }
                }
                if (NN) NN.post({ source: 'desk', plain: true, body: head, os: true, thread: bth || undefined });   // v1.3.0：那一串多一則完成／失敗（以前只跳手機通知）
                fanOut(head + (ok && tk.result && tk.result.text ? '\n\n' + String(tk.result.text) : ''), text, from);   // ★ v1.1.0-android.1
                if (tg && typeof window.pushToTelegram === 'function') {
                    var body = ok && tk.result ? String(tk.result.text || '').replace(/\*\*/g, '') : '';
                    try { window.pushToTelegram((head + (body ? '\n\n' + body : '')).slice(0, 3800)); } catch (e) { /* */ }
                }
            }, function (e) {
                patchTask(t.id, { status: 'failed', ended: Date.now(), note: clip((e && e.message) || e, 120) });
                say('❌ 交辦「' + title + '」發生錯誤：' + clip((e && e.message) || e, 120), { os: true, tg: tg, fan: { text: text, from: from }, thread: bth || undefined });
            });
            return;
        }
        if (j.action === 'later') {
            var at = parseAt(j.at);
            if (!at) { say('要在什麼時間做呢？請說清楚日期與時間（例如「明天早上 9 點」）。', { tg: tg }); return; }
            var rep = Math.max(0, Math.min(+j.repeat_min || 0, 60 * 24 * 31)) * 60000;
            var q = String(j.instruction || text).slice(0, 2000);
            var todo = { id: Date.now(), text: '🔄 自動化任務: ' + q, done: false, time: (rep ? '週期 ' : '單次執行: ') + new Date(at).toLocaleString(), alertTime: at,
                repeatInterval: rep, alertEnabled: true, alerted: false, isAutoTask: true, taskQuery: q, taskType: 'general', fromDesk: true };
            try {
                appState.todos.push(todo);
                if (typeof window.saveToDB === 'function') window.saveToDB('todos', todo);
                if (typeof window.renderTodos === 'function') window.renderTodos();
            } catch (e) { say('⚠️ 排程沒有建立成功：' + e.message, { tg: tg }); return; }
            addTask({ title: clip(j.title || q, 24), kind: 'sched', ref: String(todo.id), from: from, text: clip(text, 200), th: (CUR && CUR.th) || null });
            say('⏰ 已排定：' + clip(j.title || q, 40) + '\n時間：' + fmt(at) + (rep ? '，之後每 ' + (rep % 86400000 === 0 ? (rep / 86400000) + ' 天' : Math.round(rep / 60000) + ' 分鐘') + '一次' : '（只做一次）') + '\n結果會寫回這個對話（NOVA 要開著才會執行）。', { tg: tg });
            return;
        }
    }

    async function handle(text, opts) {
        opts = opts || {};
        var from = opts.from || 'desk';
        text = String(text || '').trim();
        if (!text) return;
        // v1.2.0：「請提醒我…」先交給 NovaRemind 確認（跟提醒無關的會交回這裡）
        var _nsid = window.NovaNotify ? window.NovaNotify.ensure() : '';
        if (!opts._noRemind && window.NovaRemind && window.NovaRemind.wants(text, _nsid)) {
            await window.NovaRemind.intercept(text, { from: from === 'telegram' ? 'telegram' : 'app', sid: _nsid, fallback: function (t) { return handle(t, Object.assign({}, opts, { _noRemind: true })); } });
            return;
        }
        var echoId = echoUser(text, from);
        busy++;
        // v1.3.0：回覆某一串＝接續；否則開新的一串
        var NN = window.NovaNotify;
        var replyTh = opts.thread || (from === 'desk' && NN && NN.takeReply ? NN.takeReply() : null);
        var th = replyTh || (NN && NN.newThread ? NN.newThread() : null);
        if (th && echoId != null && NN && NN.tagMsg) NN.tagMsg(echoId, th, false, replyTh ? null : text);
        var work = text;   // 交給分派員的內容（接續時附上前文）
        if (replyTh && NN && NN.threadMsgs) {
            var prev = NN.threadMsgs(replyTh).filter(function (m) { return String(m.id) !== String(echoId); }).slice(-8).map(function (m) {
                return (m.sender === 'user' ? '使用者：' : 'NOVA：') + clip(NN.stripLinks ? NN.stripLinks(m.text) : m.text, 400);
            });
            if (prev.length) work = '（這是接續先前「' + NN.threadTitle(replyTh) + '」那一串的回覆）\n前文（由舊到新）：\n' + prev.join('\n') + '\n\n使用者現在說：' + text;
        }
        var myCur = CUR = { text: text, from: from, th: th, reply: !!replyTh, title: replyTh && NN ? NN.threadTitle(replyTh) : '', work: work };   // ★ v1.1.0-android.1；v1.3.0 th
        try {
            var s = snapshot();
            var j = quick(text);
            if (!j) {
                try { j = await classify(work, s); }
                catch (e) { say('（判斷怎麼交辦時出了問題：' + clip(e.message, 80) + '，' + (from === 'telegram' ? '先直接回答）' : '先改在這個對話直接處理）'), { tg: from === 'telegram' }); await runChat(text, from, echoId); return; }
            }
            await act(j, text, from, s, echoId);
        } finally { busy--; if (CUR === myCur) CUR = null; }
    }

    // 主程式 handleSendMessage 用：這句話要不要交給 NovaDesk
    function shouldHandle(text) {
        if (window._novaDeskBypassOnce) { window._novaDeskBypassOnce = false; return false; }
        if (!enabled() || !text || !window.NovaNotify) return false;
        try {
            if (!window.NovaNotify.isNotifySid(appState.currentSessionId)) return false;
            if (appState.autonomousMode || appState.isLiveMode || (appState.translateMode && appState.translateMode !== 'off') || appState.pendingAnalyzeContextId) return false;
            if ((appState.chatFiles || []).length || appState.chatFile) return false;
        } catch (e) { return false; }
        if (text.charAt(0) === '/') return false;
        return true;
    }
    // 「!」開頭＝直接聊天（把驚嘆號拿掉）
    function stripBang(text) {
        var t = String(text || '');
        if (!/^[!！]/.test(t)) return null;
        var r = t.replace(/^[!！]\s*/, '');
        if (r) watchChat(r, 'desk', window.NovaNotify && window.NovaNotify.newThread ? window.NovaNotify.newThread() : null);   // ★ v1.1.0-android.1：直接聊天的回答也廣播；v1.3.0 自成一串
        return r;
    }

    // ───────────── 看板 ─────────────
    function boardData(s) {
        var now = Date.now(), doing = [], done = [], dk = {};
        s.desk.forEach(function (t) { if (t.ref) dk[t.ref] = t; });
        s.desk.forEach(function (t) {
            if (t.kind !== 'bot') return;
            if (t.status === 'running') doing.push({ title: '🧭 ' + t.title, sub: '🧩 ' + (t.bot || 'Bot') + '・執行中・' + fmt(t.created) });
            else if (now - (t.ended || t.created) < 48 * 3600000) done.push({ ok: t.status === 'done', title: '🧭 ' + t.title, sub: '🧩 ' + (t.bot || 'Bot') + '・' + fmt(t.ended || t.created) + (t.note ? '・' + t.note : ''), at: t.ended || t.created });
        });
        s.todos.forEach(function (t) {
            var tag = dk[String(t.id)] ? '🧭 ' : '';
            var name = clip(t.taskQuery || String(t.text || '').replace(/^🔄 自動化任務:\s*/, ''), 60);
            if (!t.done) doing.push({ title: tag + '⏰ ' + name, sub: 'AI 排程任務・' + (t.aiRunningAt ? '執行中' : '下次 ' + fmt(t.alertTime)) + (t.repeatInterval > 0 ? '・週期' : '') });
            else if (t.doneAt && now - t.doneAt < 7 * 86400000) done.push({ ok: true, title: tag + '⏰ ' + name, sub: 'AI 排程任務・' + fmt(t.doneAt), at: t.doneAt });
        });
        try { if (window.novaAutoTask && window.novaAutoTask.isRunning && window.novaAutoTask.isRunning()) doing.unshift({ title: '🤖 自主任務', sub: '正在操作手機' }); } catch (e) { /* */ }
        done.sort(function (a, b) { return b.at - a.at; });
        return { doing: doing, done: done.slice(0, 20) };
    }
    function boardText(s) {
        var b = boardData(s), out = [];
        out.push('### 🔄 進行中（' + b.doing.length + '）\n' + (b.doing.length ? b.doing.slice(0, 15).map(function (x) { return '- ' + x.title + '（' + x.sub + '）'; }).join('\n') : '沒有'));
        out.push('### ✅ 最近完成（' + b.done.length + '）\n' + (b.done.length ? b.done.slice(0, 8).map(function (x) { return '- ' + (x.ok ? '' : '❌ ') + x.title + '（' + x.sub + '）'; }).join('\n') : '沒有'));
        return out.join('\n\n');
    }

    var BOARD = { el: null, timer: null };
    function pal() {   // v1.3.1：依主題取色（白晝、白晝2 的 html 都有 theme-light）
        var LT = document.documentElement.classList.contains('theme-light');
        return LT ? { lt: true, dim: 'rgba(15,23,42,.35)', bg: 'var(--nv-card,#ffffff)', bd: 'var(--nv-line,#e1e6ee)', fg: 'var(--nv-text,#0f172a)', mu: 'var(--nv-muted,#526077)', faint: '#8a94a6',
                btn: '#f1f4f9', btnFg: 'var(--nv-text,#0f172a)', card: '#f4f6fa', cardBd: 'var(--nv-line,#e1e6ee)', doing: '#0b62a4', done: '#15803d', shadow: 'rgba(15,23,42,.18)', link: 'var(--nv-accent,#2f63d6)' }
            : { lt: false, dim: 'rgba(2,6,23,.72)', bg: '#0f172a', bd: '#334155', fg: '#e2e8f0', mu: '#94a3b8', faint: '#64748b',
                btn: '#1e293b', btnFg: '#cbd5e1', card: '#111827', cardBd: '#1f2937', doing: '#38bdf8', done: '#4ade80', shadow: 'rgba(0,0,0,.5)', link: '#38bdf8' };
    }
    function closeBoard() { if (BOARD.timer) clearInterval(BOARD.timer); BOARD.timer = null; if (BOARD.el) BOARD.el.remove(); BOARD.el = null; }
    function openBoard() {
        if (BOARD.el) { refreshBoard(); return; }
        var ov = document.createElement('div');
        ov.id = 'nova-desk-board';
        var P = pal();
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:' + P.dim + ';display:flex;align-items:flex-end;justify-content:center;padding:0';
        ov.innerHTML = '<div style="background:' + P.bg + ';border:1px solid ' + P.bd + ';border-radius:16px 16px 0 0;width:100%;max-width:640px;max-height:88vh;display:flex;flex-direction:column;color:' + P.fg + ';box-shadow:0 -10px 40px ' + P.shadow + ';padding-bottom:env(safe-area-inset-bottom)">'
            + '<div style="display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid ' + P.bd + '"><b style="font-size:15px">🗂 工作看板</b><span id="ndb-st" style="font-size:11px;color:' + P.faint + '"></span><span style="flex:1"></span>'
            + '<button type="button" id="ndb-ref" style="font-size:12px;padding:6px 10px;border-radius:8px;background:' + P.btn + ';border:1px solid ' + P.bd + ';color:' + P.btnFg + '">↻</button>'
            + '<button type="button" id="ndb-x" style="font-size:18px;padding:2px 10px;border-radius:8px;background:transparent;border:none;color:' + P.mu + '">✕</button></div>'
            + '<div id="ndb-body" style="padding:12px 14px;overflow:auto"></div></div>';
        document.body.appendChild(ov);
        BOARD.el = ov;
        ov.addEventListener('click', function (e) { if (e.target === ov) closeBoard(); });
        ov.querySelector('#ndb-x').onclick = closeBoard;
        ov.querySelector('#ndb-ref').onclick = refreshBoard;
        BOARD.timer = setInterval(refreshBoard, 15000);
        refreshBoard();
    }
    function card(x) {
        var P = pal();
        return '<div style="background:' + P.card + ';border:1px solid ' + P.cardBd + ';border-radius:10px;padding:8px 10px;margin-bottom:8px">'
            + '<div style="font-size:13px;font-weight:600;word-break:break-word">' + esc(x.title) + '</div>'
            + (x.sub ? '<div style="font-size:11px;color:' + P.mu + ';margin-top:2px">' + esc(x.sub) + '</div>' : '') + '</div>';
    }
    function col(title, color, items, render) {
        return '<div style="margin-bottom:14px"><div style="font-size:13px;font-weight:700;color:' + color + ';margin-bottom:8px">' + title + '（' + items.length + '）</div>'
            + (items.length ? items.map(render).join('') : '<div style="font-size:12px;color:' + pal().faint + '">沒有</div>') + '</div>';
    }
    function refreshBoard() {
        if (!BOARD.el) return;
        var b = boardData(snapshot()), P = pal();
        var nAp = 0, nGo = 0;
        try { nAp = window.NovaApprovals ? window.NovaApprovals.pending().length : 0; } catch (e) { /* */ }
        try { nGo = window.NovaGoals ? window.NovaGoals.list().filter(function (g) { return g.status !== 'done'; }).length : 0; } catch (e) { /* */ }
        var A = 'color:' + P.link + ';text-decoration:underline';
        BOARD.el.querySelector('#ndb-body').innerHTML =
            col('🔄 進行中', P.doing, b.doing, card)
            + col('✅ 最近完成', P.done, b.done, function (x) { return card({ title: (x.ok ? '' : '❌ ') + x.title, sub: x.sub }); })
            + '<p style="font-size:12px;color:' + P.mu + ';line-height:1.7">'
            + (window.NovaApprovals ? '<a href="#nappr:ls:x" style="' + A + '">🗳 等你決定（' + nAp + '）</a>　' : '')
            + (window.NovaGoals ? '<a href="#ngoal:ls:x" style="' + A + '">🎯 長期目標（' + nGo + '）</a>' : '')
            + '<br><span style="font-size:11px;color:' + P.faint + '">Bot 遇到高風險動作會直接跳確認；NOVA 主動要做的對外動作先放進「等你決定」。</span></p>';
        var st = BOARD.el.querySelector('#ndb-st'); if (st) st.textContent = '更新於 ' + fmt(Date.now()).split(' ')[1];
    }

    // ───────────── 通知對話的工具列 ─────────────
    var PH_KEY = '_novaDeskOrigPh';
    function onSession(sid) {
        var isN = false;
        try { isN = !!(window.NovaNotify && window.NovaNotify.isNotifySid(sid)) && enabled(); } catch (e) { /* */ }
        var bar = document.getElementById('nova-desk-bar');
        var composer = document.getElementById('nova-composer');
        var input = document.getElementById('user-input');
        if (isN && composer && composer.parentElement) {
            if (bar && bar.dataset.lt !== String(pal().lt)) { bar.remove(); bar = null; }   // v1.3.1：切換主題後重畫
            if (!bar) {
                bar = document.createElement('div');
                bar.id = 'nova-desk-bar'; bar.dataset.lt = String(pal().lt);
                var P = pal();   // v1.3.1：依主題
                bar.style.cssText = 'display:flex;gap:2px;align-items:center;flex-wrap:wrap;padding:2px 6px 0;font-size:12px;color:' + P.mu;
                // v1.3.3：無框無底色小圖示（比照桌面 v1.3.2）；手機觸控區 40×36
                var BS = 'width:40px;height:36px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;background:transparent;border:none;box-shadow:none;color:' + P.mu + ';font-size:19px;line-height:1;padding:0';
                bar.innerHTML = '<button type="button" data-k="board" title="工作看板" aria-label="工作看板" style="' + BS + '"><i class="ph-bold ph-kanban"></i></button>'
                    + '<button type="button" data-k="check" title="現在檢查需要注意的事" aria-label="現在檢查需要注意的事" style="' + BS + '"><i class="ph-bold ph-magnifying-glass"></i></button>'
                    + '<button type="button" data-k="threads" title="分串" aria-label="分串" style="' + BS + '"><i class="ph-bold ph-tree-structure"></i></button>';
                Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) { ['background', 'border', 'box-shadow'].forEach(function (k) { b.style.setProperty(k, k === 'background' ? 'transparent' : 'none', 'important'); }); });   // 白晝的全站按鈕規則會加底色
                bar.querySelector('[data-k="board"]').onclick = openBoard;
                bar.querySelector('[data-k="threads"]').onclick = function () { if (window.NovaNotify && window.NovaNotify.openThreads) window.NovaNotify.openThreads(); };   // v1.3.0
                bar.querySelector('[data-k="check"]').onclick = async function () {
                    var b = this; b.disabled = true; b.style.opacity = '.45'; b.title = '檢查中…';
                    try {
                        if (window.NovaDigest && window.NovaDigest.triage) {
                            var r = await window.NovaDigest.triage(true);
                            if (typeof window.showToast === 'function') {
                                if (r && r.ok && !r.posted) window.showToast('✅ 目前沒有需要馬上處理的事' + (r.later ? '（' + r.later + ' 件留到每日提醒）' : ''));
                                else if (r && !r.ok) window.showToast('⚠️ 檢查失敗：' + (r.error || ''));
                            }
                        } else if (typeof window.showToast === 'function') window.showToast('🔎 檢查中…');
                    } finally { b.disabled = false; b.style.opacity = ''; b.title = '現在檢查需要注意的事'; }
                };
                composer.parentElement.insertBefore(bar, composer);
            }
            bar.style.display = 'flex';
            if (input && input[PH_KEY] === undefined) { input[PH_KEY] = input.placeholder; input.placeholder = '交辦給 NOVA…（例如：整理今天的信、明天 9 點提醒我）'; }
        } else {
            if (bar) bar.style.display = 'none';
            if (input && input[PH_KEY] !== undefined) { input.placeholder = input[PH_KEY]; delete input[PH_KEY]; }
        }
        try { if (window.NovaNotify && window.NovaNotify.showReplyBar) window.NovaNotify.showReplyBar(); } catch (e) { /* v1.3.0 */ }
    }

    window.NovaDesk = {
        VERSION: '1.3.3-android.1',
        handle: handle, shouldHandle: shouldHandle, stripBang: stripBang, onExternal: onExternal, openBoard: openBoard, closeBoard: closeBoard, onSession: onSession,
        enabled: enabled, setEnabled: setEnabled, snapshot: snapshot, boardText: boardText, tasks: tasks,
        isBusy: function () { return busy > 0; },
        _t: { buildPrompt: buildPrompt, parseJson: parseJson, quick: quick, parseAt: parseAt, boardData: boardData, act: act }
    };
    // 重新開啟 App 時，上次還在「執行中」的 Bot 交辦已經中斷（Bot 只在 App 開著時跑）
    (function () {
        var a = tasks(), ch = false;
        a.forEach(function (t) { if (t.kind === 'bot' && t.status === 'running') { t.status = 'failed'; t.ended = Date.now(); t.note = 'App 關閉時中斷'; ch = true; } });
        if (ch) saveTasks(a);
    })();
    setTimeout(function () { try { onSession(appState.currentSessionId); } catch (e) { /* */ } }, 3000);
})();
