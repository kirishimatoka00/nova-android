/*
  ════════════════════════════════════════════════════════════════
  nova-remind.js — 「請提醒我…」：AI 先跟你確認日期、時間、頻率（或不需提醒），再加到排程管理
  ════════════════════════════════════════════════════════════════
  目前版本：v1.1.0
  最後更新：2026-12-17

  版本紀錄：
  v1.1.0 - App v2.6.193。在「📮 NOVA 通知」對話確認提醒時，來回的訊息（你的話、確認訊息、建立／取消結果）標成同一串
           （搭配 nova-notify.js v1.6.0-android.1 的分串；同桌面 nova-desk.js v1.3.0「確認提醒的來回也是一串」）。
           草稿多記 th；結果那則加「↩ 回覆　🧵 這串」。一般對話不分串（照舊）。
  v1.0.0 - App v2.6.191。新檔（使用者要求：在「📮 NOVA 通知」或一般對話跟 AI 說「請提醒我某件事」時，AI 主動確認提醒的日期、時間、
           提醒頻率，或是不需提醒，再幫你在排程管理新增這個事項並填好日期、時間、頻率；搭配 nova-app-main.js v1.5.50、nova-desk.js v1.2.0-android.1）。
           ① 什麼時候接手：句子裡有「提醒我／幫我提醒／記得提醒我／remind me」（「不用提醒我」這類除外；開頭是 / 或 ! 的不接手）。
              主程式 handleSendMessage 在 /cloud 之後、通知對話交辦之前先問 NovaRemind.wants()；Telegram 傳進通知對話的由 NovaDesk.handle() 先問。
              取代舊的「提醒我」三段式問答（只認句首、用規則解析時間）。
           ② AI（最高級的已啟用 Gemini Flash，只回 JSON；沒有 Gemini 金鑰改用主程式 fetchAIResponse；都失敗才用主程式的 parseTimeNatural）
              整理出：事項、日期、時間、頻率（不重複／每小時／每天／每週／每月／每年／每 N 小時／每 N 天），並標出哪些是它推測的。
           ③ 一律先確認、不直接建立：在同一個對話回一則「⏰ 要幫你加到排程管理的提醒」，列出四項與還缺什麼，底下有
              ✅ 建立／✏️ 修改（底部面板：事項、日期、時間、頻率可改）／🔕 不需提醒，只加事項／✖ 取消。
              也可以直接打字回覆（「改成每週」「後天早上 9 點」「不用提醒」「好」「取消」）；AI 會把回覆合併進這筆草稿再確認一次。
              回覆跟提醒無關時，這筆草稿放掉，那句話照一般流程處理。草稿 30 分鐘沒動就作廢。
           ④ 建立：排程管理新增一般提醒事項（跟「＋新增提醒」同格式：text、alertTime、alertEnabled、repeatInterval、time），
              有時間就排手機通知（通知編號 8000＋，同編輯事項）並同步手機行事曆（CalEngine）；「不需提醒」就只加事項、不設時間。
              確認那則訊息底下的按鈕換成結果（✅ 已加入排程管理／✖ 已取消），不會重複建立。
           ⑤ 從 Telegram 來的：回覆也推回 Telegram（沒有按鈕，請直接回覆「好」「改成…」「不用提醒」「取消」）。
           【限制】日期與時間由 AI 判斷，請看確認訊息再按建立；「每月」沿用排程管理的定義（每 30 天），不是每月同一天。
  ════════════════════════════════════════════════════════════════
*/
(function () {
    'use strict';
    if (window.NovaRemind) return;

    var LS_PEND = 'nova_remind_pending', TTL = 30 * 60000;
    var lsGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var WD = '日一二三四五六';
    var REP = { none: 0, hourly: 3600000, daily: 86400000, weekly: 604800000, monthly: 2592000000, yearly: 31536000000 };
    var REP_ZH = { none: '不重複', hourly: '每小時', daily: '每天', weekly: '每週', monthly: '每月（每 30 天）', yearly: '每年' };

    // ───────────── 草稿（每個對話一筆） ─────────────
    function pend() { try { var o = JSON.parse(lsGet(LS_PEND) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
    function getDraft(sid) { var d = pend()[String(sid)]; if (!d) return null; if (Date.now() - (d.updated || 0) > TTL) { dropDraft(sid); return null; } return d; }
    function putDraft(d) { var o = pend(); d.updated = Date.now(); o[String(d.sid)] = d; lsSet(LS_PEND, JSON.stringify(o)); }
    function dropDraft(sid) { var o = pend(); delete o[String(sid)]; lsSet(LS_PEND, JSON.stringify(o)); }
    function findDraft(id) { var o = pend(); for (var k in o) if (o[k] && o[k].id === id) return o[k]; return null; }

    // ───────────── 判斷要不要接手 ─────────────
    var RE_ASK = /(提醒我|幫我提醒|幫忙提醒|記得提醒|提醒一下我|remind me)/i;
    var RE_NOT = /(不用|不要|別|不必|無須|不需要?)(再)?(幫我)?提醒我|取消提醒/;
    function isAsk(text) { var t = String(text || ''); return RE_ASK.test(t) && !RE_NOT.test(t); }
    function curSid() { try { return String(appState.currentSessionId || ''); } catch (e) { return ''; } }
    function wants(text, sid) {
        if (window._novaRemindBypassOnce) { window._novaRemindBypassOnce = false; return false; }
        var t = String(text || '').trim();
        if (!t || /^[\/!！]/.test(t)) return false;
        try {
            if (appState.autonomousMode || appState.isLiveMode || (appState.translateMode && appState.translateMode !== 'off') || appState.pendingAnalyzeContextId) return false;
            if ((appState.chatFiles || []).length || appState.chatFile) return false;
        } catch (e) { return false; }
        return isAsk(t) || !!getDraft(sid || curSid());
    }

    // ───────────── AI 整理 ─────────────
    function geminiKey() { try { return (window.appState && appState.keys && appState.keys.gemini) || lsGet('nova_key_gemini') || ''; } catch (e) { return ''; } }
    function flashModel() {
        var list = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
        for (var i = 0; i < list.length; i++) { try { if (!window.novaModelEnabled || window.novaModelEnabled(list[i])) return list[i]; } catch (e) { return list[i]; } }
        return 'gemini-3.6-flash';
    }
    function nowLine(d) {
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '（星期' + WD[d.getDay()] + '）';
    }
    function buildPrompt(text, draft, now) {
        var cur = draft ? { task: draft.task, date: draft.date, time: draft.time, repeat: draft.repeat, every: draft.every, noAlert: !!draft.noAlert } : null;
        return [
            '你是 NOVA 的「提醒小幫手」。使用者要你幫他記一件事並在某個時間提醒。你只負責把資料整理成 JSON，不要其他文字。',
            '現在時間：' + nowLine(now || new Date()),
            cur ? '目前的草稿（使用者正在補充或修改它）：' + JSON.stringify(cur) : '目前沒有草稿（這是新的一句話）。',
            '回傳欄位：',
            '- intent：new（新的提醒請求）／update（補充或修改草稿）／confirm（同意草稿，例如「好」「對」「可以」「OK」「就這樣」）／no_alert（不需要提醒，只記事項）／cancel（不要了、取消）／unrelated（跟提醒無關的新話題）',
            '- task：要提醒的事（簡短、去掉時間詞，例如「交報告給主管」）；沒變就沿用草稿',
            '- date：YYYY-MM-DD；只說時間沒說日期時：該時間今天還沒過就用今天，過了就用明天，並把 date 放進 guessed；完全沒提到就留空',
            '- time：HH:MM（24 小時制）；「早上」約 08:00、「中午」12:00、「下午」沒說幾點就留空並在 ask 問；沒提到就留空',
            '- repeat：none／hourly／daily／weekly／monthly／yearly／every_hours／every_days；沒提到就 none',
            '- every：repeat 是 every_hours／every_days 時的數字，其餘 0',
            '- guessed：你推測（不是使用者明說）的欄位名稱陣列，例如 ["date"]',
            '- ask：還缺日期或時間時，用一句繁體中文問使用者；不缺就留空',
            '格式：{"intent":"","task":"","date":"","time":"","repeat":"none","every":0,"guessed":[],"ask":""}',
            '使用者的話：' + text
        ].join('\n');
    }
    function parseJson(t) {
        var s = String(t || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
        var a = s.indexOf('{'), b = s.lastIndexOf('}');
        if (a < 0 || b <= a) return null;
        try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
    }
    async function callGemini(prompt) {
        var key = geminiKey(), model = flashModel(), ver = (typeof window._novaDrGeminiApiVer === 'function') ? window._novaDrGeminiApiVer(model) : 'v1beta';
        var gen = { maxOutputTokens: 1024, responseMimeType: 'application/json' };
        try { var th = window._novaDrThinkingConfig && window._novaDrThinkingConfig(model, 'low'); if (th) gen.thinkingConfig = th; } catch (e) { /* */ }
        var ctl = new AbortController(), timer = setTimeout(function () { try { ctl.abort(); } catch (e) { /* */ } }, 45000), res;
        try {
            res = await fetch('https://generativelanguage.googleapis.com/' + ver + '/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
                body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gen }) });
        } finally { clearTimeout(timer); }
        var raw = await res.text(), data = null; try { data = JSON.parse(raw); } catch (e) { data = null; }
        if (!res.ok) throw new Error('Gemini 錯誤 ' + res.status);
        var cand = ((data && data.candidates) || [])[0] || {};
        return ((cand.content && cand.content.parts) || []).filter(function (p) { return p && p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
    }
    async function aiParse(text, draft) {
        var prompt = buildPrompt(text, draft, new Date()), out = '';
        if (geminiKey()) out = await callGemini(prompt);
        else if (typeof window.fetchAIResponse === 'function') {
            var r = await window.fetchAIResponse(prompt, (window.appState && appState.currentModel) || 'gemini', { enableSearch: false, isAnalysis: true, noChatDecor: true, rawUserText: '' });
            out = typeof r === 'string' ? r : (r && r.text);
        } else throw new Error('沒有可用的 AI');
        var j = parseJson(out);
        if (!j || !j.intent) throw new Error('AI 回覆看不懂');
        return j;
    }
    // AI 不能用時的保底：用主程式的 parseTimeNatural／getIntervalMs
    function ruleParse(text, draft) {
        var t = String(text || '');
        if (/^(好|對|可以|ok|OK|確定|就這樣|沒問題|是)[!！。.]?$/.test(t.trim())) return { intent: 'confirm' };
        if (/^(取消|不要了|算了)/.test(t.trim())) return { intent: 'cancel' };
        if (/不(用|需要?)提醒|只要?記(下來)?就好/.test(t)) return { intent: 'no_alert' };
        var j = { intent: draft ? 'update' : 'new', task: '', date: '', time: '', repeat: 'none', every: 0, guessed: [] };
        try {
            if (typeof parseTimeNatural === 'function') {   // eslint-disable-line no-undef
                var ti = parseTimeNatural(t);   // eslint-disable-line no-undef
                if (ti && ti.complete && ti.timestamp) { var d = new Date(ti.timestamp); j.date = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); j.time = pad(d.getHours()) + ':' + pad(d.getMinutes()); }
            }
        } catch (e) { /* */ }
        if (/每天|每日/.test(t)) j.repeat = 'daily'; else if (/每週|每周|每星期/.test(t)) j.repeat = 'weekly'; else if (/每月|每個月/.test(t)) j.repeat = 'monthly'; else if (/每年/.test(t)) j.repeat = 'yearly';
        var mh = t.match(/每\s*(\d+)\s*小時/); if (mh) { j.repeat = 'every_hours'; j.every = +mh[1]; }
        var md = t.match(/每\s*(\d+)\s*天/); if (md) { j.repeat = 'every_days'; j.every = +md[1]; }
        if (!draft) {
            var m = t.replace(/.*?(提醒我|幫我提醒|幫忙提醒|記得提醒我?|提醒一下我|remind me)\s*/i, '');
            j.task = m.replace(/(今天|明天|後天|大後天|早上|上午|中午|下午|晚上|凌晨|每天|每週|每周|每月|每年|\d{1,2}[:：點時]\d{0,2}分?|[一二三四五六七八九十]+點半?|\d{1,2}\s*[\/月]\s*\d{1,2}[日號]?)/g, '').replace(/^[要去在把的，,\s]+|[。！!？?\s]+$/g, '').trim();
        }
        return j;
    }

    // ───────────── 合併與檢查 ─────────────
    function merge(draft, j) {
        var d = Object.assign({ task: '', date: '', time: '', repeat: 'none', every: 0, guessed: [] }, draft || {});
        if (j.task) d.task = String(j.task).slice(0, 120);
        if (j.date && /^\d{4}-\d{2}-\d{2}$/.test(j.date)) d.date = j.date;
        if (j.time && /^\d{1,2}:\d{2}$/.test(j.time)) d.time = pad(+j.time.split(':')[0]) + ':' + j.time.split(':')[1];
        if (j.repeat && (REP.hasOwnProperty(j.repeat) || j.repeat === 'every_hours' || j.repeat === 'every_days')) {
            if (!(draft && j.intent === 'update' && j.repeat === 'none' && draft.repeat !== 'none' && !/不重複|單次|一次就好/.test(j._text || ''))) d.repeat = j.repeat;
        }
        d.every = (d.repeat === 'every_hours' || d.repeat === 'every_days') ? Math.max(1, Math.min(+j.every || +d.every || 1, d.repeat === 'every_hours' ? 168 : 365)) : 0;
        d.guessed = Array.isArray(j.guessed) ? j.guessed.filter(function (x) { return x === 'date' || x === 'time'; }) : (d.guessed || []);
        d.ask = String(j.ask || '').slice(0, 160);
        d.noAlert = false;
        return d;
    }
    function alertAt(d) {
        if (!d.date || !d.time) return 0;
        var p = d.date.split('-'), h = d.time.split(':');
        var t = new Date(+p[0], +p[1] - 1, +p[2], +h[0], +h[1], 0, 0).getTime();
        return isNaN(t) ? 0 : t;
    }
    function repeatMs(d) {
        if (d.repeat === 'every_hours') return Math.max(1, +d.every || 1) * 3600000;
        if (d.repeat === 'every_days') return Math.max(1, +d.every || 1) * 86400000;
        return REP[d.repeat] || 0;
    }
    function repeatZh(d) {
        if (d.repeat === 'every_hours') return '每 ' + (d.every || 1) + ' 小時';
        if (d.repeat === 'every_days') return '每 ' + (d.every || 1) + ' 天';
        return REP_ZH[d.repeat] || '不重複';
    }
    function missing(d) {
        var m = [];
        if (!d.task) m.push('事項');
        if (!d.date) m.push('日期');
        if (!d.time) m.push('時間');
        var at = alertAt(d);
        if (at && at <= Date.now()) m.push('過去');
        return m;
    }
    function fmtDate(s) { if (!s) return ''; var p = s.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]); return (+p[1]) + '/' + (+p[2]) + '（週' + WD[dt.getDay()] + '）'; }

    // ───────────── 對話輸出 ─────────────
    var SPEAKER = { icon: '⏰', color: '#f59e0b', name: 'NOVA 提醒', role: '排程管理' };
    var CURTH = null;   // v1.1.0：目前這筆提醒在通知對話裡的串
    function nn() { return window.NovaNotify && window.NovaNotify.isNotifySid && window.NovaNotify.tagMsg ? window.NovaNotify : null; }
    function threadTag(sid, m, th, final, title) {
        var N = nn(); if (!N || !th || m == null || !N.isNotifySid(sid)) return;
        try { N.tagMsg(m, th, !!final, title); } catch (e) { /* */ }
    }
    function postMsg(sid, text, extra) {
        var msg = { id: (typeof window.genMsgId === 'function' ? window.genMsgId() : Date.now()), sessionId: String(sid), text: text, sender: 'ai',
            model: (window.appState && appState.currentModel) || 'gemini', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            sources: [], files: [], actionData: null, speaker: SPEAKER, novaRemind: extra || {} };
        try {
            appState.messages.push(msg);
            if (typeof window.saveToDB === 'function') window.saveToDB('messages', msg); else if (typeof saveToDB === 'function') saveToDB('messages', msg);   // eslint-disable-line no-undef
            if (typeof window.scheduleEmergencyBackup === 'function') window.scheduleEmergencyBackup();
            if (String(appState.currentSessionId) === String(sid) && typeof window.renderMessages === 'function') window.renderMessages();
            if (typeof window.renderChatHistoryList === 'function') window.renderChatHistoryList();
        } catch (e) { console.warn('[NovaRemind] 寫入對話失敗', e); }
        threadTag(sid, msg, (extra && extra.th) || CURTH, extra && extra.done, '提醒：' + String(text).replace(/[*⏰✅]/g, '').slice(0, 30));   // v1.1.0
        return msg;
    }
    function echoUser(sid, text, from) {
        try {
            if (typeof window.addMessage !== 'function') return null;
            window.addMessage((from === 'telegram' ? '📱 ' : '') + text, 'user', null, [], null, null, String(sid));
            var m = appState.messages[appState.messages.length - 1];
            return m && m.sender === 'user' && String(m.sessionId) === String(sid) ? m.id : null;
        } catch (e) { return null; }
    }
    // 跟提醒無關、要交回一般流程時：先把剛才代貼的那句拿掉（一般流程會自己再顯示一次）
    function unEcho(id) {
        if (id == null) return;
        try {
            appState.messages = appState.messages.filter(function (m) { return m.id !== id; });
            if (typeof window.deleteFromDB === 'function') window.deleteFromDB('messages', id);
            else if (typeof deleteFromDB === 'function') deleteFromDB('messages', id);   // eslint-disable-line no-undef
            if (typeof window.renderMessages === 'function') window.renderMessages();
        } catch (e) { /* */ }
    }
    function tg(text) {
        try { if (typeof window.pushToTelegram === 'function' && appState.tgToken && appState.tgChatId) window.pushToTelegram(String(text).replace(/\[([^\]]*)\]\(#[^)]*\)/g, '').replace(/\*\*/g, '').replace(/\n{3,}/g, '\n\n').slice(0, 3800)); } catch (e) { /* */ }
    }
    function speak(t) { try { if (appState.isContinuous && typeof window.speakText === 'function') window.speakText(String(t).replace(/[*#>\[\]()]/g, '')); } catch (e) { /* */ } }
    function links(id) {
        return '[✅ 建立](#nrmd:ok:' + id + ')　[✏️ 修改](#nrmd:edit:' + id + ')　[🔕 不需提醒，只加事項](#nrmd:none:' + id + ')　[✖ 取消](#nrmd:x:' + id + ')';
    }
    function confirmText(d) {
        var m = missing(d), g = d.guessed || [];
        var lines = ['⏰ **要幫你加到排程管理的提醒**', '',
            '- **事項**：' + (d.task || '（還沒說）'),
            '- **日期**：' + (d.date ? fmtDate(d.date) + (g.indexOf('date') >= 0 ? '（我推測的）' : '') : '（還沒說）'),
            '- **時間**：' + (d.time ? d.time + (g.indexOf('time') >= 0 ? '（我推測的）' : '') : '（還沒說）'),
            '- **頻率**：' + repeatZh(d) + (d.repeat === 'none' ? '（要重複的話告訴我，例如每天、每週）' : ''), ''];
        if (m.indexOf('過去') >= 0) lines.push('⚠️ 這個時間已經過了，請告訴我新的日期或時間。');
        else if (m.length) lines.push('**還需要**：' + (d.ask || ('請問要' + m.join('、') + '？')) + '（不需要提醒的話，回覆「不用提醒」就只加事項）');
        else lines.push('這樣對嗎？');
        lines.push('', links(d.id), '', '*也可以直接回覆，例如「改成每週」「後天早上 9 點」「不用提醒」「好」「取消」。*');
        return lines.join('\n');
    }
    // 把確認訊息底下的按鈕換成結果
    function settleMsg(d, label) {
        try {
            var re = new RegExp('\\[[^\\]]*\\]\\(#nrmd:[a-z]+:' + d.id + '\\)(　)?', 'g');
            (appState.messages || []).forEach(function (m) {
                if (!m || !m.novaRemind || m.novaRemind.id !== d.id) return;
                var first = true;
                var t = String(m.text || '').replace(re, function () { if (!first) return ''; first = false; return '**' + label + '**'; }).replace(/\n\n\*也可以直接回覆[^\n]*\*$/, '');
                if (t !== m.text) { m.text = t; if (typeof window.saveToDB === 'function') window.saveToDB('messages', m); }
            });
            if (typeof window.renderMessages === 'function') window.renderMessages();
        } catch (e) { /* */ }
    }

    // ───────────── 建立排程管理事項 ─────────────
    async function create(d, noAlert) {
        var at = noAlert ? 0 : alertAt(d), rep = noAlert ? 0 : repeatMs(d);
        if (!noAlert && (!at || at <= Date.now())) return { ok: false, error: '日期或時間還沒確定' };
        var todo = { id: Date.now(), text: String(d.task || '未命名事項').slice(0, 200), done: false, alertTime: at || null, alertEnabled: !!at, repeatInterval: rep,
            time: at ? new Date(at).toLocaleString('zh-TW') : '未設定提醒', alerted: false, fromRemind: true };
        try {
            appState.todos.unshift(todo);
            if (typeof window.saveToDB === 'function') window.saveToDB('todos', todo); else if (typeof saveToDB === 'function') saveToDB('todos', todo);   // eslint-disable-line no-undef
            if (typeof window.scheduleEmergencyBackup === 'function') window.scheduleEmergencyBackup();
            if (typeof window.renderTodos === 'function') window.renderTodos(); else if (typeof renderTodos === 'function') renderTodos();   // eslint-disable-line no-undef
        } catch (e) { return { ok: false, error: '寫入排程管理失敗：' + e.message }; }
        if (at) {
            try {
                var CapNotif = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
                if (CapNotif) await CapNotif.schedule({ notifications: [{ id: 8000 + (todo.id % 999), title: '🔔 NOVA 提醒', body: todo.text, schedule: { at: new Date(at), allowWhileIdle: true }, channelId: 'nova_calendar' }] });
            } catch (e) { /* 通知排程失敗：App 開著時 checkReminders 照樣會提醒 */ }
            try { if (typeof CalEngine !== 'undefined' && CalEngine.addTodoToCalendar) CalEngine.addTodoToCalendar(todo); } catch (e) { /* */ }   // eslint-disable-line no-undef
        }
        return { ok: true, todo: todo };
    }
    async function finish(d, noAlert, from) {
        var r = await create(d, noAlert);
        if (!r.ok) { postMsg(d.sid, '⚠️ ' + r.error + '，請告訴我日期與時間，或按「✏️ 修改」。'); return r; }
        dropDraft(d.sid);
        settleMsg(d, noAlert ? '🔕 已加入排程管理（不提醒）' : '✅ 已加入排程管理');
        var t = noAlert ? '✅ 已加到排程管理：**' + r.todo.text + '**（不設提醒）'
            : '✅ 已加到排程管理：**' + r.todo.text + '**\n' + fmtDate(d.date) + ' ' + d.time + '｜' + repeatZh(d) + '\n到時間會跳手機通知。';
        postMsg(d.sid, t, { id: d.id, done: true, th: d.th });
        if (from === 'telegram') tg(t);
        speak(noAlert ? '已加到排程管理' : '已設定提醒');
        return r;
    }
    function cancel(d, from) {
        dropDraft(d.sid);
        settleMsg(d, '✖ 已取消');
        postMsg(d.sid, '好，這個提醒取消了，沒有加到排程管理。', { id: d.id, done: true, th: d.th });
        if (from === 'telegram') tg('好，這個提醒取消了，沒有加到排程管理。');
    }

    // ───────────── 主流程 ─────────────
    async function handle(text, opts) {
        opts = opts || {};
        var from = opts.from || 'app';
        var sid = String(opts.sid || curSid());
        text = String(text || '').trim();
        if (!text) return { handled: false };
        var draft = getDraft(sid);
        var echoId = echoUser(sid, text, from);
        var N = nn(), th = null;   // v1.1.0：通知對話裡，同一筆提醒的來回是一串
        if (N && N.isNotifySid(sid)) th = (draft && draft.th) || (N.newThread ? N.newThread() : null);
        CURTH = th;
        try { return await handleInner(text, from, sid, draft, echoId, th); } finally { CURTH = null; }
    }
    async function handleInner(text, from, sid, draft, echoId, th) {
        var j;
        try { j = await aiParse(text, draft); }
        catch (e) { j = ruleParse(text, draft); }
        j._text = text;
        if (!draft && (j.intent === 'unrelated' || j.intent === 'confirm' || j.intent === 'cancel')) j.intent = isAsk(text) ? 'new' : 'unrelated';
        if (j.intent !== 'unrelated') threadTag(sid, echoId, th, false, '提醒：' + text.slice(0, 30));   // v1.1.0

        if (j.intent === 'unrelated') {
            if (draft) { dropDraft(sid); settleMsg(draft, '（沒有設定，已略過）'); }
            unEcho(echoId);
            return { handled: false };
        }
        if (j.intent === 'cancel') { cancel(draft, from); return { handled: true }; }
        if (j.intent === 'no_alert') {
            var dn = merge(draft, j);
            dn.id = (draft && draft.id) || ('r' + Date.now()); dn.sid = sid; dn.th = th;
            if (!dn.task) { putDraft(dn); postMsg(sid, '要記下的事項是什麼呢？', { id: dn.id }); if (from === 'telegram') tg('要記下的事項是什麼呢？'); return { handled: true }; }
            await finish(dn, true, from);
            return { handled: true };
        }
        if (j.intent === 'confirm' && draft) {
            if (!missing(draft).length) { await finish(draft, false, from); return { handled: true }; }
        }
        var d = j.intent === 'confirm' ? draft : merge(j.intent === 'new' ? null : draft, j);
        d.id = (j.intent !== 'new' && draft && draft.id) || ('r' + Date.now());
        d.sid = sid; d.from = from; d.th = th;
        if (draft && draft.id !== d.id) settleMsg(draft, '（已改成新的提醒）');
        putDraft(d);
        var ct = confirmText(d);
        postMsg(sid, ct, { id: d.id });
        if (from === 'telegram') tg(ct + '\n\n（請直接回覆：「好」建立、「不用提醒」只加事項、「取消」，或告訴我要改什麼）');
        speak(missing(d).length ? (d.ask || '請問要什麼時候提醒？') : '我整理好了，請確認');
        return { handled: true };
    }

    // 主程式用：接手的話回 true（已在處理）；跟提醒無關就把那句話交回一般流程
    async function intercept(text, opts) {
        opts = opts || {};
        var r = await handle(text, opts);
        if (r.handled) return true;
        if (typeof opts.fallback === 'function') { try { await opts.fallback(text); } catch (e) { /* */ } }
        return true;
    }

    // ───────────── 確認訊息的按鈕 ─────────────
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nrmd:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nrmd:([a-z]+):(\w+)$/);
        if (!m) return;
        var d = findDraft(m[2]);
        if (!d) { try { if (typeof window.showToast === 'function') window.showToast('這個提醒已經處理過或過期了'); } catch (e) { /* */ } return; }
        if (m[1] === 'ok') { if (missing(d).length) openSheet(d); else finish(d, false, 'app'); }
        else if (m[1] === 'none') finish(d, true, 'app');
        else if (m[1] === 'x') cancel(d, 'app');
        else if (m[1] === 'edit') openSheet(d);
    }, true);

    // ───────────── 修改面板 ─────────────
    var SHEET = null;
    function closeSheet() { if (SHEET) SHEET.remove(); SHEET = null; }
    function openSheet(d) {
        closeSheet();
        var IN = 'width:100%;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:10px;padding:9px 10px;font-size:15px;box-sizing:border-box';
        var L = 'display:block;font-size:12px;color:#94a3b8;margin:10px 0 4px';
        var opts = [['none', '不重複'], ['hourly', '每小時'], ['daily', '每天'], ['weekly', '每週'], ['monthly', '每月（每 30 天）'], ['yearly', '每年'], ['every_hours', '每 N 小時'], ['every_days', '每 N 天']];
        var ov = document.createElement('div');
        ov.id = 'nova-remind-sheet';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,23,.72);display:flex;align-items:flex-end;justify-content:center';
        ov.innerHTML = '<div style="background:#111827;border:1px solid #334155;border-radius:16px 16px 0 0;width:100%;max-width:560px;color:#e2e8f0;padding:14px 16px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.5)">'
            + '<div style="display:flex;align-items:center"><b style="font-size:16px">⏰ 確認提醒</b><span style="flex:1"></span><button type="button" data-k="x" style="background:none;border:none;color:#94a3b8;font-size:20px">✕</button></div>'
            + '<label style="' + L + '">事項</label><input data-f="task" type="text" style="' + IN + '" value="' + esc(d.task) + '" placeholder="要提醒的事">'
            + '<div style="display:flex;gap:10px"><div style="flex:1"><label style="' + L + '">日期</label><input data-f="date" type="date" style="' + IN + '" value="' + esc(d.date) + '"></div>'
            + '<div style="flex:1"><label style="' + L + '">時間</label><input data-f="time" type="time" style="' + IN + '" value="' + esc(d.time) + '"></div></div>'
            + '<div style="display:flex;gap:10px;align-items:flex-end"><div style="flex:2"><label style="' + L + '">頻率</label><select data-f="repeat" style="' + IN + '">'
            + opts.map(function (o) { return '<option value="' + o[0] + '"' + (d.repeat === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'
            + '<div style="flex:1" data-k="everywrap"><label style="' + L + '">N</label><input data-f="every" type="number" min="1" style="' + IN + '" value="' + esc(d.every || 1) + '"></div></div>'
            + '<p data-k="err" style="color:#fca5a5;font-size:12px;min-height:16px;margin:8px 0 0"></p>'
            + '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'
            + '<button type="button" data-k="ok" style="flex:2;padding:11px;border-radius:10px;background:#d97706;color:#fff;font-weight:700;border:none;font-size:15px">✅ 建立</button>'
            + '<button type="button" data-k="none" style="flex:2;padding:11px;border-radius:10px;background:#334155;color:#e2e8f0;border:none;font-size:13px">🔕 不需提醒，只加事項</button>'
            + '<button type="button" data-k="cancel" style="flex:1;padding:11px;border-radius:10px;background:transparent;color:#94a3b8;border:1px solid #334155;font-size:13px">取消提醒</button></div></div>';
        document.body.appendChild(ov);
        SHEET = ov;
        var q = function (s) { return ov.querySelector(s); };
        var syncEvery = function () { var v = q('[data-f="repeat"]').value; q('[data-k="everywrap"]').style.visibility = (v === 'every_hours' || v === 'every_days') ? 'visible' : 'hidden'; };
        syncEvery();
        q('[data-f="repeat"]').onchange = syncEvery;
        ov.addEventListener('click', function (e) { if (e.target === ov) closeSheet(); });
        q('[data-k="x"]').onclick = closeSheet;
        var read = function () {
            var nd = Object.assign({}, d, { task: q('[data-f="task"]').value.trim(), date: q('[data-f="date"]').value, time: q('[data-f="time"]').value, repeat: q('[data-f="repeat"]').value, guessed: [] });
            nd.every = (nd.repeat === 'every_hours' || nd.repeat === 'every_days') ? Math.max(1, parseInt(q('[data-f="every"]').value, 10) || 1) : 0;
            return nd;
        };
        q('[data-k="ok"]').onclick = async function () {
            var nd = read(), m = missing(nd);
            if (m.length) { q('[data-k="err"]').textContent = m.indexOf('過去') >= 0 ? '這個時間已經過了' : '請填' + m.join('、'); return; }
            putDraft(nd); closeSheet(); await finish(nd, false, 'app');
        };
        q('[data-k="none"]').onclick = async function () {
            var nd = read();
            if (!nd.task) { q('[data-k="err"]').textContent = '請填事項'; return; }
            putDraft(nd); closeSheet(); await finish(nd, true, 'app');
        };
        q('[data-k="cancel"]').onclick = function () { closeSheet(); cancel(d, 'app'); };
    }

    window.NovaRemind = {
        VERSION: '1.1.0', wants: wants, handle: handle, intercept: intercept, isAsk: isAsk, getDraft: getDraft, openSheet: openSheet,
        _t: { buildPrompt: buildPrompt, ruleParse: ruleParse, merge: merge, alertAt: alertAt, repeatMs: repeatMs, missing: missing, confirmText: confirmText, create: create, parseJson: parseJson }
    };
})();
