/* ═══════════════════════════════════════════════════════════════════
 * nova-caps.js — NOVA 功能目錄（手機版）：讓一般對話的 AI 認得 NOVA 自己的內建功能，並能實際調用
 *   目前版本：v1.1.1-android.1（對標桌面 nova-caps.js v1.0.0）
 *   最後更新：2026-12-27
 *
 * 版本紀錄（只記這個檔案自己的變更）：
 *   v1.1.1-android.1 (2026-12-27) App v2.6.220。功能目錄中 google 項目說明補上「一般對話與多 Bot 可查詢、新增、修改與刪除 Google 行事曆排程（修改與刪除前會先請使用者確認）」。
 *   v1.1.0-android.1 (2026-12-19) App v2.6.195。沒人在場時的確認（搭配新檔 nova-safety.js v1.0.0-android.1）：高風險動作的底部確認面板
 *     在沒人在場的一輪（Telegram 傳來、排程觸發，NovaSafety.unattended()）跳出時，同時推到「📮 NOVA 通知」、手機通知與 Telegram，
 *     等待時間改照「執行安全」的設定（預設 30 分鐘），逾時＝拒絕並再通知一次；有人在場時照舊 5 分鐘、不通知。結果記進 nova_safety_log。
 *   v1.0.0-android.1 (2026-12-17) App v2.6.193。新檔，移植桌面 nova-caps.js v1.0.0（使用者要求：讓 AI 調用 NOVA 功能〔手機版功能清單〕；
 *     確認方式照桌面「低風險直接做，其他先問」；搭配 nova-app-main.js v1.5.52）。
 *     ① 功能目錄 CATALOG 改成手機有的功能：排程管理、每日提醒與需要你注意、App 關掉時也提醒、📮 通知對話與分串、交辦與看板、多 Bot、
 *        雲端分身與雲端任務、設定（白名單開關）；沒有程式化入口的功能（自主任務操作手機、常駐背景、NovaResearch、TravelAgent、
 *        交通查詢、筆記、記憶與大腦圖譜、深度研究、簡報、知識庫、語音、Telegram、Google 整合、資料保管、同步、備份…）
 *        只有「打開它的設定」，讓 AI 至少知道有、能帶你去。手機沒有長期目標、等你決定、自我學習、終端機、NovaOffice，不列。
 *     ② 兩個工具（由一般對話的工具迴圈 nova-fc.js 宣告與派送，主程式註冊成「NOVA 功能」來源）：
 *        nova_features：查 NOVA 有哪些功能（關鍵字或分類），回傳說明、怎麼用、可用動作與參數。唯讀。
 *        nova_feature_run：執行某個功能的動作。風險三級——
 *          read（列出排程、看板、Bot、提醒狀態、分串…）：直接做；
 *          low（新增一般提醒、標成完成、打開畫面或設定、打開通知對話、現在整理一則提醒）：直接做，結果寫在回覆裡；
 *          high（刪除排程、建立 AI 排程任務、交給 Bot、交給雲端、改設定）：先跳確認視窗（手機底部面板），你按「執行」才做，
 *          5 分鐘沒回應＝拒絕；被拒絕時回傳「使用者拒絕」，AI 不能重試或繞過。
 *     ③ wanted(text)：訊息提到 NOVA 自己的功能（排程、提醒、Bot、雲端、看板、通知對話、設定、「你會什麼」…）時，
 *        一般對話改走工具迴圈（主程式 novaFcShouldAuto）。
 *     ④ 手機沒有共用核心的稽核，改記在 localStorage nova_caps_log（最近 100 筆：時間、功能、動作、風險、成敗；不記參數內容）。
 *     【誠實限制】只在 jsdom 用假的 appState 測過；實際畫面與各模組的回應要在手機上確認。
 *       改設定只開放白名單裡的幾個開關（每日提醒、需要你注意、App 關掉時也提醒、手機通知、通知對話交辦、Telegram 進通知對話），
 *       其他設定 AI 只能幫你打開設定頁並搜尋到那一項。
 * ═══════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  if (global.NovaCapsTools) return;
  var VERSION = '1.1.1-android.1';

  function S(v) { return v == null ? '' : String(v); }
  function clip(s, n) { s = S(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }
  function fail(t, extra) { return Object.assign({ success: false, text: t }, extra || {}); }
  function ok(t) { return { success: true, text: t }; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(ms) { if (!ms) return ''; var d = new Date(ms); return isNaN(d) ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function AS() { try { return global.appState || null; } catch (e) { return null; } }
  var SAFE_NOTE = '\n\n【規則】寄信、回信、刪除任何東西、對外發布或分享、付款之前，一律先準備好內容並等使用者批准，不要自行執行。';

  // ───────────────────────── 排程管理 ─────────────────────────
  var UNIT_MS = { minutes: 60000, hours: 3600000, days: 86400000, weeks: 604800000, months: 2592000000, years: 31536000000 };
  function todosArr() { var a = AS(); return (a && a.todos) || []; }
  function isAI(t) { return !!(t && (t.isAutoTask || t.isAutoSearch)); }
  function saveTodo(t) {
    try { if (typeof global.saveToDB === 'function') global.saveToDB('todos', t); } catch (e) { /* */ }
    try { if (typeof global.scheduleEmergencyBackup === 'function') global.scheduleEmergencyBackup(); } catch (e) { /* */ }
    try { if (typeof global.renderTodos === 'function') global.renderTodos(); } catch (e) { /* */ }
  }
  async function scheduleNotif(t) {
    if (!t.alertTime) return;
    try {
      var LN = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.LocalNotifications;
      if (LN) await LN.schedule({ notifications: [{ id: 8000 + (t.id % 999), title: '🔔 NOVA 提醒', body: t.text, schedule: { at: new Date(t.alertTime), allowWhileIdle: true }, channelId: 'nova_calendar' }] });
    } catch (e) { /* App 開著時 checkReminders 照樣會提醒 */ }
    try { if (typeof global.CalEngine !== 'undefined' && global.CalEngine.addTodoToCalendar) global.CalEngine.addTodoToCalendar(t); } catch (e) { /* */ }
  }
  function parseWhen(date, time) {
    var m = S(date).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), n = S(time).match(/^(\d{1,2}):(\d{2})$/);
    if (!m || !n) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], +n[1], +n[2], 0, 0);
    return isNaN(d) ? null : d.getTime();
  }
  function findTodo(a) {
    var list = todosArr();
    if (a.id != null && S(a.id)) { var x = list.filter(function (t) { return S(t.id) === S(a.id); })[0]; if (x) return { one: x }; }
    var q = S(a.text).trim().toLowerCase();
    if (!q) return { none: '請給 id 或 text（排程內容的關鍵字）。' };
    var hits = list.filter(function (t) { return !t.done && S(t.taskQuery || t.text).toLowerCase().indexOf(q) >= 0; });
    if (!hits.length) return { none: '排程管理裡找不到含「' + a.text + '」的未完成項目。' };
    if (hits.length > 1) return { none: '有 ' + hits.length + ' 項符合，請用 id 指定：\n' + hits.slice(0, 10).map(function (t) { return '- id=' + t.id + '：' + clip(t.taskQuery || t.text, 60); }).join('\n') };
    return { one: hits[0] };
  }
  function todoLine(t) {
    return '- id=' + t.id + '｜' + (isAI(t) ? '🤖 AI 排程' : '⏰ 提醒') + '｜' + clip(t.taskQuery || t.text, 80)
      + (t.alertTime ? '｜' + fmt(new Date(t.alertTime).getTime()) : '｜沒設時間') + (t.repeatInterval > 0 ? '｜重複' : '') + (t.done ? '｜已完成' : '');
  }

  // ───────────────────────── 設定 ─────────────────────────
  function openSettingsSearch(q) {
    try {
      if (typeof global.openSettings === 'function') global.openSettings();
      if (q) setTimeout(function () {
        var si = document.getElementById('ns-search-input');
        if (si) { si.value = q; si.dispatchEvent(new Event('input', { bubbles: true })); }
      }, 300);
      return true;
    } catch (e) { return false; }
  }
  function dgSet(k, v) { var D = global.NovaDigest; var st = D.load(); st[k] = !!v; D.save(st); try { if (D.syncAway) D.syncAway(); if (D.renderSettings) D.renderSettings(); } catch (e) { /* */ } }
  var SETTINGS = {
    reminder_enabled: { label: '每日提醒', get: function () { return !!(global.NovaDigest && global.NovaDigest.load().enabled); }, set: function (v) { dgSet('enabled', v); } },
    attention_enabled: { label: '🔔 需要你注意', get: function () { return !!(global.NovaDigest && global.NovaDigest.load().triOn); }, set: function (v) { dgSet('triOn', v); } },
    away_enabled: { label: '📴 App 關掉時也提醒', get: function () { return !!(global.NovaDigest && global.NovaDigest.load().away); }, set: function (v) { dgSet('away', v); } },
    notify_os: { label: '有新通知時跳手機通知', get: function () { return !!(global.NovaNotify && global.NovaNotify.settings().os); }, set: function (v) { global.NovaNotify.setSetting('os', !!v); } },
    desk_enabled: { label: '在通知對話打字＝交辦給 NOVA', get: function () { return !!(global.NovaDesk && global.NovaDesk.enabled()); }, set: function (v) { global.NovaDesk.setEnabled(!!v); } },
    tg_to_notify: { label: 'Telegram 傳來的訊息進通知對話', get: function () { return !!(global.NovaNotify && global.NovaNotify.settings().tgToNotify); }, set: function (v) { global.NovaNotify.setSetting('tgToNotify', !!v); } }
  };

  // ───────────────────────── 功能目錄 ─────────────────────────
  // risk：read＝查詢；low＝直接做；high＝先跳確認視窗
  var CATALOG = [
    { id: 'schedule', name: '排程管理（提醒與 AI 排程任務）', cat: '排程與提醒', how: '底部「排程管理」分頁；對話說「請提醒我…」會先確認時間再新增',
      desc: '一般提醒（到時間跳手機通知）與 AI 排程任務（到時間讓 AI 去做事，NOVA 要開著才會執行）。',
      actions: {
        list: { risk: 'read', desc: '列出排程管理的項目', params: { include_done: 'boolean，是否含已完成（預設否）', kind: 'reminder／ai／all（預設 all）' },
          run: async function (a) {
            var k = S(a.kind || 'all'), list = todosArr().filter(function (t) { return t && (a.include_done || !t.done) && (k === 'all' || (k === 'ai') === isAI(t)); });
            if (!list.length) return ok('排程管理目前沒有' + (a.include_done ? '' : '未完成的') + '項目。');
            list = list.slice().sort(function (x, y) { return (new Date(x.alertTime || 8e15).getTime()) - (new Date(y.alertTime || 8e15).getTime()); });
            return ok('排程管理（' + list.length + ' 項）：\n' + list.slice(0, 60).map(todoLine).join('\n'));
          } },
        add_reminder: { risk: 'low', desc: '新增一般提醒。title 必填；有 date＋time 才會到時間提醒，沒有就只記下來。', params: { title: '要提醒的事', date: 'YYYY-MM-DD', time: 'HH:MM（24 小時制）', repeat: 'none／minutes／hours／days／weeks／months／years', every: '重複的間隔數（預設 1）' },
          run: async function (a) {
            var title = clip(a.title, 200); if (!title) return fail('title 必填。');
            var at = null;
            if (a.date || a.time) { at = parseWhen(a.date, a.time); if (!at) return fail('date 要 YYYY-MM-DD、time 要 HH:MM。'); if (at <= Date.now()) return fail('這個時間已經過了（' + fmt(at) + '），請改時間。'); }
            var rep = at && a.repeat && UNIT_MS[a.repeat] ? UNIT_MS[a.repeat] * Math.max(1, Math.min(+a.every || 1, 999)) : 0;
            var t = { id: Date.now(), text: title, done: false, alertTime: at, alertEnabled: !!at, repeatInterval: rep, time: at ? new Date(at).toLocaleString('zh-TW') : '未設定提醒', alerted: false, fromCaps: true };
            todosArr().unshift(t); saveTodo(t); await scheduleNotif(t);
            return ok('已在排程管理新增：' + title + (at ? '（' + fmt(at) + (rep ? '，重複' : '') + '）' : '（不提醒，只記下來）') + '，id=' + t.id);
          } },
        complete: { risk: 'low', desc: '把一個項目標成完成（可以再取消勾選）', params: { id: '項目 id', text: '或用內容關鍵字找' },
          run: async function (a) { var f = findTodo(a); if (f.none) return fail(f.none); f.one.done = true; f.one.doneAt = Date.now(); saveTodo(f.one); return ok('已標成完成：' + clip(f.one.taskQuery || f.one.text, 80)); } },
        delete: { risk: 'high', desc: '刪除一個項目', params: { id: '項目 id', text: '或用內容關鍵字找' },
          confirm: function (a) { var f = findTodo(a); return f.one ? '刪除排程：' + clip(f.one.taskQuery || f.one.text, 120) : null; },
          run: async function (a) {
            var f = findTodo(a); if (f.none) return fail(f.none);
            var txt = clip(f.one.taskQuery || f.one.text, 80);
            if (typeof global.deleteTodo === 'function') { global.deleteTodo(f.one.id); return ok('已刪除：' + txt); }   // 跟排程管理按刪除一樣（含跨裝置刪除紀錄）
            var A = AS(); A.todos = todosArr().filter(function (t) { return t !== f.one; });
            try { if (typeof global.deleteFromDB === 'function') global.deleteFromDB('todos', f.one.id); if (typeof global.renderTodos === 'function') global.renderTodos(); } catch (e) { /* */ }
            return ok('已刪除：' + txt);
          } },
        add_ai_task: { risk: 'high', desc: '建立 AI 排程任務：到時間讓 AI 去做一件事（查資料、整理…），可重複；NOVA 要開著才會執行', params: { instruction: '要 AI 做什麼（完整說明）', date: 'YYYY-MM-DD', time: 'HH:MM', repeat_min: '重複間隔（分鐘，0＝只做一次）' },
          confirm: function (a) { var at = parseWhen(a.date, a.time); return '建立 AI 排程任務：「' + clip(a.instruction, 200) + '」' + (at ? '，' + fmt(at) : '') + (+a.repeat_min > 0 ? '，每 ' + a.repeat_min + ' 分鐘一次' : ''); },
          run: async function (a) {
            var q = S(a.instruction).trim().slice(0, 2000); if (!q) return fail('instruction 必填。');
            var at = parseWhen(a.date, a.time); if (!at) return fail('date 要 YYYY-MM-DD、time 要 HH:MM。'); if (at <= Date.now()) return fail('這個時間已經過了。');
            var rep = Math.max(0, Math.min(+a.repeat_min || 0, 60 * 24 * 31)) * 60000;
            var t = { id: Date.now(), text: '🔄 自動化任務: ' + q, done: false, time: (rep ? '週期 ' : '單次執行: ') + new Date(at).toLocaleString(), alertTime: at, repeatInterval: rep,
              alertEnabled: true, alerted: false, isAutoTask: true, taskQuery: q, taskType: 'general', fromCaps: true };
            todosArr().push(t); saveTodo(t);
            return ok('已排定 AI 排程任務：' + clip(q, 60) + '，' + fmt(at) + (rep ? '，之後每 ' + Math.round(rep / 60000) + ' 分鐘一次' : '（只做一次）') + '，id=' + t.id + '（NOVA 要開著才會執行）');
          } }
      } },
    { id: 'reminder', name: '每日提醒、🔔 需要你注意、📴 App 關掉時也提醒', cat: '排程與提醒', how: '設定 › Agent 與自主任務 › AI 自主任務 分頁最下方的卡片；連上雲端分身時由雲端統一發',
      desc: '每日提醒彙整 Gmail、排程管理未完成事項；需要你注意每幾小時看新信、3 小時內行程、快到期待辦，有事才通知；App 關掉時由手機系統排程照常做。',
      actions: {
        status: { risk: 'read', desc: '看提醒的設定與狀態', params: {},
          run: async function () {
            var D = global.NovaDigest; if (!D) return fail('提醒模組沒有載入。');
            var st = D.load(), cf = !!(D.cloudFine && D.cloudFine());
            return ok('每日提醒：' + (st.enabled ? '開（' + (st.times || []).join('、') + '）' : '關') + '｜需要你注意：' + (st.triOn ? '開（每 ' + st.triEvery + ' 小時，' + st.triFrom + '–' + st.triTo + '）' : '關')
              + '｜App 關掉時也提醒：' + (st.away ? '開' : '關') + '｜信箱：' + (st.mail === 'none' ? '不讀信' : 'Gmail')
              + '\n' + (cf ? '目前連著雲端分身：提醒由雲端彙整三台裝置的資料後發出，手機不自己發。' : '目前由手機自己發（沒有雲端分身或連不上）。'));
          } },
        send_now: { risk: 'low', desc: '現在整理一則完整的每日提醒（這台手機整理）', params: {},
          run: async function () {
            if (!global.NovaDigest) return fail('提醒模組沒有載入。');
            global.NovaDigest.run('', true);
            return ok('手機正在整理一則每日提醒（約 10～60 秒），完成後出現在「📮 NOVA 通知」對話。');
          } },
        check_now: { risk: 'low', desc: '現在檢查一次「需要你注意」', params: {},
          run: async function () {
            if (!global.NovaDigest || !global.NovaDigest.triage) return fail('提醒模組沒有載入。');
            var r = await global.NovaDigest.triage(true);
            if (!r || !r.ok) return fail('檢查失敗：' + S(r && r.error));
            return ok(r.posted ? '有 ' + r.now + ' 件事要注意，已寫進「📮 NOVA 通知」。' : '目前沒有需要馬上處理的事' + (r.later ? '（' + r.later + ' 件留到每日提醒）' : '') + '。');
          } }
      } },
    { id: 'notify', name: '📮 NOVA 通知對話', cat: '排程與提醒', how: '對話列表最上面；在裡面打字＝交辦給 NOVA，開頭加 ! ＝一般聊天',
      desc: 'NOVA 自己發的訊息（提醒、交辦結果、主動研究、雲端回報）都集中在這裡，每件事一串，按訊息下面的「↩ 回覆」可以接著那一串談。',
      actions: {
        open: { risk: 'low', desc: '打開通知對話', params: {}, run: async function () { if (!global.NovaNotify) return fail('通知模組沒有載入。'); global.NovaNotify.open(); return ok('已打開「📮 NOVA 通知」對話。'); } },
        threads: { risk: 'read', desc: '列出通知的分串（每件交辦或排程結果一串，含未讀數）', params: {},
          run: async function () {
            var N = global.NovaNotify; if (!N || !N.threads) return fail('通知模組沒有載入。');
            var o = N.threads(), ks = Object.keys(o).sort(function (a, b) { return (o[b].at || 0) - (o[a].at || 0); });
            return ok(ks.length ? '通知分串（' + ks.length + '）：\n' + ks.slice(0, 30).map(function (k) { return '- ' + (o[k].title || '（沒有標題）') + '｜' + (o[k].n || 0) + ' 則' + (o[k].unread ? '｜未讀 ' + o[k].unread : '') + '｜' + fmt(o[k].at); }).join('\n') : '還沒有分串。');
          } },
        open_threads: { risk: 'low', desc: '打開分串視窗', params: {}, run: async function () { var N = global.NovaNotify; if (!N || !N.openThreads) return fail('通知模組沒有載入。'); N.openThreads(); return ok('已打開分串視窗。'); } }
      } },
    { id: 'desk', name: '交辦與工作看板', cat: '交辦與自動化', how: '在「📮 NOVA 通知」對話直接打字；打「看板」看全部狀態',
      desc: '分派員判斷要直接回答、交給 Bot 在背景做、或排定時間；看板列出進行中與最近完成的工作。',
      actions: {
        board: { risk: 'read', desc: '看工作看板（Bot 交辦、AI 排程任務、自主任務）', params: {},
          run: async function () { var D = global.NovaDesk; if (!D) return fail('交辦模組沒有載入。'); return ok(D.boardText(D.snapshot())); } },
        open_board: { risk: 'low', desc: '打開工作看板畫面', params: {}, run: async function () { if (!global.NovaDesk || !global.NovaDesk.openBoard) return fail('交辦模組沒有載入。'); global.NovaDesk.openBoard(); return ok('已打開工作看板。'); } }
      } },
    { id: 'bots', name: '多 Bot（背景工作）', cat: '交辦與自動化', how: '設定 › Agent 與自主任務 › 多 Bot；交辦時分派員會挑 Bot',
      desc: '有名字的 Bot 在背景做研究、整理、寫草稿；高風險動作你在場時會跳確認、沒人在場不執行。NOVA 要開著才會做。',
      actions: {
        list: { risk: 'read', desc: '列出可用的 Bot 與最近的交辦', params: {},
          run: async function () {
            var G = global.NovaExpertsGlue, rs = G && G.deskRoster ? G.deskRoster() : [];
            var D = global.NovaDesk, ts = D && D.tasks ? D.tasks().filter(function (t) { return t.kind === 'bot'; }).slice(-12).reverse() : [];
            return ok('Bot：' + (rs.length ? rs.map(function (b) { return (b.icon || '') + b.name + '（id=' + b.id + '）'; }).join('、') : '沒有（要先到設定開多 Bot 模式並啟用至少一位）')
              + '\n最近的交辦：\n' + (ts.map(function (t) { return '- ' + clip(t.title, 50) + '｜' + (t.bot || '') + '｜' + (t.status || '') + '｜' + fmt(t.ended || t.created); }).join('\n') || '（沒有）'));
          } },
        assign: { risk: 'high', desc: '把一件事交給 Bot 在背景做（結果貼回「📮 NOVA 通知」）', params: { instruction: '完整、具體的工作說明', title: '12 字內的標題', bot_id: '選填，Bot id' },
          confirm: function (a) { return '交給 Bot 在背景做：「' + clip(a.title || a.instruction, 60) + '」\n' + clip(a.instruction, 300); },
          run: async function (a) {
            var instr = S(a.instruction).trim(); if (!instr) return fail('instruction 必填。');
            var G = global.NovaExpertsGlue, N = global.NovaNotify;
            if (!G || !G.deskRun || !N) return fail('多 Bot 或通知模組沒有載入。');
            var title = clip(a.title || instr, 24);
            var r = G.deskRun(N.ensure(), { botId: a.bot_id, title: title, instruction: instr.slice(0, 3600) + SAFE_NOTE, type: 'research', request: instr });
            if (!r || !r.ok) return fail('交辦沒有成功：' + S(r && r.reason));
            return ok('已交給 ' + (r.bot.icon ? r.bot.icon + ' ' : '') + r.bot.name + ' 在背景做：' + title + '，結果會貼到「📮 NOVA 通知」。');
          } }
      } },
    { id: 'cloud', name: '☁️ 雲端分身', cat: '交辦與自動化', how: '設定 › Agent 與自主任務 › AI 自主任務 分頁最下方「☁️ 雲端分身」；對話打 /cloud 任務',
      desc: '手機與兩台電腦共用的雲端分身：統一發提醒、接 Telegram、電腦關機時也能做網頁任務並看即時畫面。',
      actions: {
        status: { risk: 'read', desc: '看雲端分身的連線狀態', params: {},
          run: async function () { var D = global.NovaDigest; if (!D || !D.cloudFine) return fail('雲端模組沒有載入。'); return ok(D.cloudFine() ? '手機連著雲端分身（1 小時內同步成功過）：提醒由雲端發、Telegram 由雲端收。' : '手機目前沒有連上雲端分身（沒設定，或超過 1 小時同步不到）。'); } },
        task: { risk: 'high', desc: '把一件網頁任務交給雲端做（電腦關機也會做；送出類要在 Telegram 核准）', params: { text: '任務內容' },
          confirm: function (a) { return '交給雲端做：「' + clip(a.text, 200) + '」'; },
          run: async function (a) { var D = global.NovaDigest; if (!D || !D.cloudTask) return fail('雲端模組沒有載入。'); await D.cloudTask(S(a.text)); return ok('已交給雲端，做完會在「📮 NOVA 通知」回報。'); } }
      } },
    { id: 'settings', name: '設定', cat: '設定', how: '右上角設定；上方可以搜尋',
      desc: '打開設定頁並搜尋某一項；少數開關（每日提醒、需要你注意、App 關掉時也提醒、手機通知、通知對話交辦、Telegram 進通知對話）可以直接改。',
      actions: {
        open: { risk: 'low', desc: '打開設定頁並搜尋', params: { query: '要找的設定（例如「Telegram」「常駐」「Google」）' },
          run: async function (a) { return openSettingsSearch(S(a.query)) ? ok('已打開設定頁' + (a.query ? '並搜尋「' + a.query + '」' : '') + '。') : fail('打不開設定頁。'); } },
        get: { risk: 'read', desc: '查看可以直接改的開關目前狀態', params: {},
          run: async function () { return ok(Object.keys(SETTINGS).map(function (k) { var v; try { v = SETTINGS[k].get(); } catch (e) { v = '?'; } return '- ' + k + '（' + SETTINGS[k].label + '）：' + (v === true ? '開' : v === false ? '關' : v); }).join('\n')); } },
        set: { risk: 'high', desc: '改一個開關（只限 get 列出的那幾個）', params: { key: Object.keys(SETTINGS).join('／'), value: 'true／false' },
          confirm: function (a) { var s = SETTINGS[a.key]; return s ? '把「' + s.label + '」改成：' + (a.value === true || a.value === 'true' ? '開' : '關') : null; },
          run: async function (a) {
            var s = SETTINGS[a.key]; if (!s) return fail('不能改這個設定（只開放：' + Object.keys(SETTINGS).join('、') + '）。其他設定請用 settings.open 幫使用者打開。');
            s.set(a.value === true || a.value === 'true'); return ok('已把「' + s.label + '」改成' + (s.get() ? '開' : '關') + '。');
          } }
      } }
  ];
  // 沒有程式化入口的功能：只說明＋打開設定
  [
    ['autonomous', '自主任務（AI 操作手機）', '交辦與自動化', '對話中要 AI 自己操作手機時啟動；設定 › Agent 與自主任務', 'AI 看手機畫面、一步步點按完成任務（要先設定好手機控制）。', '自主任務'],
    ['wake', '常駐背景與語音喚醒', '系統', '設定 › 語音與錄音 › 語音與朗讀 最上方「🛡 常駐背景與語音喚醒」', '讓 NOVA 在系統列常駐、不被系統關掉，並可用喚醒詞叫它。', '常駐'],
    ['proactive', '主動研究（唯讀）', '研究', '設定 › AI 自主任務 分頁「主動研究」卡片', '照你設定的關注主題定時搜尋，有新進展才通知。', '主動研究'],
    ['research', 'NovaResearch（研發專案、配方、實驗、庫存）', '研究', '+ 選單 NovaResearch；一般對話可直接問配方、批號、庫存', '研發專案、材料、實驗紀錄、文獻。', 'NovaResearch'],
    ['deep_research', '深度研究', '研究', '+ 選單深度研究', '多輪搜尋、整理成有出處的研究報告。', '深度研究'],
    ['travel', 'TravelAgent（行程規劃）', '生活', '一般對話問行程、景點、附近', '規劃行程、查附近地點。', 'TravelAgent'],
    ['transit', '交通查詢（高鐵、台鐵、捷運、公車）', '生活', '一般對話直接問（要設 TDX 金鑰）', 'TDX 官方資料的班次、票價、到站時間。', '交通'],
    ['notes', '筆記', '文件', '+ 選單筆記；一般對話可以讀寫筆記', 'AI 能搜尋、讀、新增、改寫筆記（改到原有內容會先確認）。', '筆記'],
    ['presentation', '簡報產生器', '文件', '+ 選單簡報', '用 AI 產生簡報。', '簡報'],
    ['knowledge', '知識庫（向量資料庫）', '記憶', '+ 選單知識庫；一般對話可搜尋', '把文件建索引，回答時引用。', '知識庫'],
    ['memory', '記憶與大腦圖譜', '記憶', '設定 › 記憶；大腦圖譜', '記住你的身分、偏好、做法與專案，回答時自動帶入。', '記憶'],
    ['voice', '語音輸入與朗讀', '系統', '輸入列麥克風；設定 › 語音與錄音', '語音輸入、朗讀、連續對話。', '語音'],
    ['telegram', 'Telegram', '整合', '設定 › Telegram', '用 Telegram 收提醒與交辦（連上雲端分身時由雲端收）。', 'Telegram'],
    ['google', 'Google 整合（Gmail、行事曆、Drive 同步）', '整合', '+ 選單 Google；一般對話可直接用 calendar_list／calendar_create／calendar_update／calendar_delete 查詢、新增、修改與刪除 Google 行事曆事件', 'Gmail、Google 行事曆（含查詢、新增、修改與刪除排程，寫入與刪除前會請使用者確認）、Drive 跨裝置同步。', 'Google'],
    ['vault', '資料保管與暗碼鎖', '安全', '設定 › 資料保管；左上 ∞ 連點三下解鎖', '鎖定時不顯示提醒、不同步。', '資料保管'],
    ['backup', '備份與還原', '資料', '設定 › 資料管理', '把設定、對話、筆記、排程存成備份檔。', '備份'],
    ['models', '模型與金鑰', '模型', '設定 › 模型與金鑰', 'Gemini、Grok、GPT 等模型的金鑰與選擇。', '模型']
  ].forEach(function (r) {
    CATALOG.push({ id: r[0], name: r[1], cat: r[2], how: r[3], desc: r[4],
      actions: { open: { risk: 'low', desc: '打開它的設定（搜尋「' + r[5] + '」）', params: {}, run: (function (q) { return async function () { return openSettingsSearch(q) ? ok('已打開設定頁並搜尋「' + q + '」。') : fail('打不開設定頁。'); }; })(r[5]) } } });
  });
  var BY_ID = {}; CATALOG.forEach(function (c) { BY_ID[c.id] = c; });

  function describe(c, full) {
    var acts = Object.keys(c.actions || {}).map(function (k) {
      var a = c.actions[k], ps = Object.keys(a.params || {});
      return '  · ' + k + '［' + ({ read: '查詢', low: '直接做', high: '要使用者確認' })[a.risk] + '］' + a.desc + (full && ps.length ? '｜參數：' + ps.map(function (p) { return p + '＝' + a.params[p]; }).join('；') : '');
    });
    return '【' + c.id + '】' + c.name + '（' + c.cat + '）：' + c.desc + '\n  怎麼用：' + c.how + (acts.length ? '\n' + acts.join('\n') : '');
  }
  function search(q, cat) {
    q = S(q).trim().toLowerCase(); cat = S(cat).trim();
    return CATALOG.filter(function (c) {
      if (cat && c.cat !== cat) return false;
      if (!q) return true;
      var hay = (c.id + ' ' + c.name + ' ' + c.cat + ' ' + c.desc + ' ' + c.how).toLowerCase();
      return q.split(/[\s,，、]+/).filter(Boolean).some(function (w) { return hay.indexOf(w) >= 0; });
    });
  }

  // ───────────────────────── 確認視窗（high，手機底部面板） ─────────────────────────
  var pending = [], askQueue = Promise.resolve();
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function askUser(info) {
    var hook = global._novaCapsAsk;   // 測試用
    if (typeof hook === 'function') return Promise.resolve(hook(info));
    var p = askQueue.then(function () {
      return new Promise(function (resolve) {
        var ov = el('div', 'position:fixed;inset:0;z-index:2147483350;background:rgba(2,6,23,.72);display:flex;align-items:flex-end;justify-content:center;');
        ov.id = 'nova-caps-confirm';
        var card = el('div', 'width:100%;max-width:560px;max-height:85vh;display:flex;flex-direction:column;background:#111827;color:#f3f4f6;border:2px solid #f59e0b;border-bottom:none;border-radius:16px 16px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.5);padding-bottom:env(safe-area-inset-bottom);');
        var head = el('div', 'padding:14px 16px 8px;');
        head.appendChild(el('b', 'font-size:16px;color:#f59e0b;', '🧭 AI 要使用 NOVA 的功能'));
        head.appendChild(el('div', 'font-size:12px;color:#9ca3af;margin-top:3px;', info.feature));
        var body = el('div', 'padding:6px 16px 10px;overflow:auto;flex:1;font-size:15px;line-height:1.6;white-space:pre-wrap;word-break:break-word;', info.summary);
        if (info.reason) body.appendChild(el('div', 'margin-top:8px;font-size:12px;color:#9ca3af;', 'AI 說明：' + info.reason));
        var foot = el('div', 'display:flex;gap:10px;padding:10px 16px 14px;');
        var no = el('button', 'flex:1;padding:12px;border-radius:12px;border:1px solid #374151;background:transparent;color:#f3f4f6;font-size:15px;', '拒絕');
        var yes = el('button', 'flex:1;padding:12px;border-radius:12px;border:none;background:#f59e0b;color:#111;font-weight:700;font-size:15px;', '執行');
        no.type = yes.type = 'button';
        var done = false, timer = null, rec = {};
        function finish(v) { if (done) return; done = true; clearTimeout(timer); ov.remove(); pending = pending.filter(function (x) { return x !== rec; }); resolve(v); }
        rec.finish = finish; pending.push(rec);
        no.onclick = function () { finish(false); }; yes.onclick = function () { finish(true); };
        // v1.1.0：沒人在場時先通知、等久一點（照執行安全的設定），逾時再通知
        var S = global.NovaSafety, who = (S && S.guardOn && S.guardOn() && S.unattended) ? S.unattended() : '';
        var what = info.feature + '：' + info.summary;
        if (who) { try { S.notifyAsk(who, what); } catch (e) { /* */ } }
        if (who) { var f0 = finish; finish = function (v) { if (!done) { try { S.audit(who, what, v ? 'approved' : 'denied'); } catch (e) { /* */ } } f0(v); }; rec.finish = finish; }
        timer = setTimeout(function () { if (who && !done) { done = true; clearTimeout(timer); ov.remove(); pending = pending.filter(function (x) { return x !== rec; }); try { S.notifyTimeout(who, what); } catch (e) { /* */ } resolve(false); return; } finish(false); }, who ? S.waitMs() : 5 * 60 * 1000);
        foot.append(no, yes); card.append(head, body, foot); ov.appendChild(card); document.body.appendChild(ov);
      });
    });
    askQueue = p.catch(function () { return false; });
    return p;
  }

  // ───────────────────────── 執行紀錄（手機沒有共用核心稽核） ─────────────────────────
  function audit(rec) {
    try {
      var a = JSON.parse(localStorage.getItem('nova_caps_log') || '[]'); if (!Array.isArray(a)) a = [];
      a.push(Object.assign({ at: Date.now() }, rec));
      localStorage.setItem('nova_caps_log', JSON.stringify(a.slice(-100)));
    } catch (e) { /* */ }
  }

  // ───────────────────────── 工具 ─────────────────────────
  var CATS = [];
  CATALOG.forEach(function (c) { if (CATS.indexOf(c.cat) < 0) CATS.push(c.cat); });
  var DECL = [
    { name: 'nova_features', description: '查 NOVA（這支手機上的 AI 助理 App）自己有哪些內建功能（排程管理與提醒、通知對話與分串、交辦與看板、多 Bot、雲端分身、設定、自主任務操作手機、常駐背景、研究、筆記、記憶…），'
        + '每個功能怎麼用、能執行哪些動作與參數。使用者問「你會什麼／NOVA 能不能…／幫我設定…／我的排程」或要你用 NOVA 的功能時，先用這個查，再用 nova_feature_run 執行。',
      parameters: { type: 'object', properties: { query: { type: 'string', description: '關鍵字（可空白＝全部列出）' }, category: { type: 'string', description: '分類：' + CATS.join('／') }, detail: { type: 'boolean', description: '是否列出每個動作的參數' } } } },
    { name: 'nova_feature_run', description: '執行 NOVA 內建功能的一個動作（feature＋action＋args，先用 nova_features 查參數）。查詢類直接做；新增一般提醒、標成完成、打開畫面或設定、現在整理提醒直接做；'
        + '刪除排程、建立 AI 排程任務、交給 Bot、交給雲端、改設定會先跳確認視窗給使用者——被拒絕就照實告訴使用者，不要重試或繞過。',
      parameters: { type: 'object', properties: { feature: { type: 'string', description: '功能 id，例如 schedule、reminder、notify、desk、bots、cloud、settings' }, action: { type: 'string', description: '動作名稱，例如 list、add_reminder、complete、open' },
        args: { type: 'object', description: '動作的參數（照 nova_features 列出的）' }, reason: { type: 'string', description: '一句話說明為什麼要做（會顯示在確認視窗）' } }, required: ['feature', 'action'] } }
  ];
  var NAMES = DECL.map(function (d) { return d.name; });

  async function execute(name, args) {
    args = args && typeof args === 'object' ? args : {};
    if (name === 'nova_features') {
      var hits = search(args.query, args.category);
      if (!hits.length) hits = search('', args.category);
      return ok('NOVA 的功能（' + hits.length + ' 項）：\n' + hits.map(function (c) { return describe(c, !!args.detail || hits.length <= 3); }).join('\n')
        + '\n\n用 nova_feature_run 執行（feature＝【】裡的 id）。');
    }
    if (name !== 'nova_feature_run') return fail('沒有這個工具：' + name);
    var c = BY_ID[S(args.feature).trim()];
    if (!c) return fail('沒有這個功能 id：' + S(args.feature) + '。可用：' + CATALOG.map(function (x) { return x.id; }).join('、'));
    var act = S(args.action).trim(), a = c.actions && c.actions[act];
    if (!a) return fail('功能「' + c.name + '」沒有動作「' + act + '」。可用：' + Object.keys(c.actions || {}).join('、'));
    var p = args.args && typeof args.args === 'object' ? args.args : {};
    var risk = a.risk, r;
    if (risk === 'high') {
      var summary = a.confirm ? a.confirm(p) : null;
      if (summary === null && a.confirm) { try { r = await a.run(p); } catch (e) { r = fail(S(e && e.message || e)); } audit({ f: c.id, a: act, risk: risk, ok: !!r.success }); return r; }   // 找不到目標：讓 run 回傳原因
      var yes = await askUser({ feature: c.name + ' › ' + a.desc, summary: summary || (c.name + '：' + act), reason: S(args.reason) });
      if (!yes) { audit({ f: c.id, a: act, risk: risk, ok: false, denied: true }); return fail('使用者拒絕了這個動作（' + c.name + ' › ' + act + '）。不要重試或用別的方式繞過，照實告訴使用者。', { novaDenied: true }); }
    }
    try { r = await a.run(p); r.risk = risk; }
    catch (e) { r = fail('執行失敗：' + S(e && e.message || e)); }
    audit({ f: c.id, a: act, risk: risk, ok: !!r.success });
    return r;
  }
  function abortAll() { pending.slice().forEach(function (x) { try { x.finish(false); } catch (e) { /* */ } }); }

  var WANT_RX = /排程管理|排程|待辦|長期|\bBot\b|交給.{0,6}(做|處理)|背景(做|執行)|雲端|看板|通知對話|分串|每日提醒|需要你注意|你(會|能)(做)?(什麼|哪些)|有(什麼|哪些)功能|NOVA.{0,6}(功能|能不能|可以)|幫我(打開|開啟|關掉|關閉).{0,10}(設定|提醒|通知|交辦)|常駐|自主任務|標(成|為)?完成|刪(掉|除).{0,10}(排程|提醒|待辦)/i;
  function wanted(text) { var t = S(text); return !!t && !/^\s*\//.test(t) && WANT_RX.test(t); }

  global.NovaCapsTools = {
    VERSION: VERSION,
    ready: function () { return typeof document !== 'undefined'; },
    has: function (n) { return NAMES.indexOf(n) >= 0; },
    names: function () { return NAMES.slice(); },
    declarations: function () { return JSON.parse(JSON.stringify(DECL)); },
    label: function (name, args) {
      if (name === 'nova_features') return '🧭 查 NOVA 的功能' + (args && args.query ? '：' + clip(args.query, 20) : '');
      var c = args && BY_ID[S(args.feature)];
      return '🧭 ' + (c ? c.name.replace(/（.*$/, '') : 'NOVA 功能') + (args && args.action ? ' › ' + args.action : '');
    },
    isReadOnly: function (name, args) {
      if (name === 'nova_features') return true;
      var c = args && BY_ID[S(args.feature)], a = c && c.actions && c.actions[S(args.action)];
      return !!(a && a.risk === 'read');
    },
    execute: execute, wanted: wanted, abortAll: abortAll,
    _t: { CATALOG: CATALOG, SETTINGS: SETTINGS, search: search, findTodo: findTodo, parseWhen: parseWhen }
  };
})(typeof window !== 'undefined' ? window : this);
