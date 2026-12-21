/* ═══════════════════════════════════════════════════════════
   nova-goals.js（Android）— 🎯 長期目標（給一個目標，NOVA 分次推進；可交給雲端分身代跑）
   目前版本：v1.2.0-android.1（概念對標桌面 nova-goals.js v1.1.0 與 Meta Muse 的「目標 → 計畫 → 持續推進」）
   最後更新：2026-12-21

   版本紀錄（只記這個檔案自己的變更）：
   v1.2.0-android.1 (2026-12-21) App v2.6.208。跨裝置同步（搭配新檔 nova-pro-sync.js v1.0.0）：目標存檔時發出 nova-goals-changed 事件，
            nova-pro-sync.js 收到後安排同步——電腦版就看得到這支手機的長期目標（標題、狀態、要問你的事、最近的進度筆記、下次時間），
            也能從電腦遠端「暫停／繼續／立即推進／回答」，指令同步過來後由這支手機執行（setStatus／answer／step），結果再同步回去。目標本身的邏輯沒有改。
   v1.1.2-android.1 (2026-12-21) App v2.6.207。更正 v1.1.1-android.1 的說法：--nv-input 在 nova-ui.css（黑夜 #0f141c、白晝 #ffffff）與 nova-ag-theme.css（#ffffff）都有定義，
            當時改成 --nv-card 不必要。輸入框改回 --nv-input，底部小視窗維持 --nv-card。
            設定頁卡片裡的輸入框本來就被 nova-ui.css 的 #settings-modal .ns-sec-body 規則統一成 --nv-card（!important），兩種寫法畫面上一樣；實際有差的是「💬 回答」底部小視窗裡的文字框：改回 --nv-input 後黑夜下比小視窗底色深一階（白晝、白晝2 都是白色）。
   v1.1.1-android.1 (2026-12-21) App v2.6.205。合併「☀️ 白晝2」主題時把輸入框與底部小視窗的顏色變數 --nv-input／--nv-elev 改成 --nv-card。
            （更正：當時說兩個都「全站沒有定義」有誤——--nv-elev 確實沒定義，小視窗的修正有效；--nv-input 其實有定義，見 v1.1.2-android.1。）
   v1.1.0-android.1 (2026-12-21) App v2.6.204。App 關掉時也推進（要新 APK，原生 NovaTrig.java）：
            ① 新增 handoff()：雲端代跑開著、雲端有設定、總開關開著時，挑下一個要推進的目標，先算好這一步要送的文字與預估用量
               （每天上限、目標累計上限都先檢查；超過就不交接），時間調進活動時段，交給 nova-triggers.js 傳給原生端。
            ② 新增 onNativeSent({goal, task, at, est})：原生端在 App 關著時已送出的那一步 → 記成這個目標的雲端任務、把預估用量記進「長期目標」，
               之後照常由 poll() 收結果。
            ③ syncNative() 改呼叫 NovaTriggers.sync()（原本的 setGoalWake 是預留名稱，原生端沒有這個方法）。
   v1.0.0-android.1 (2026-12-21) App v2.6.203。新檔（主動 NOVA 第二階段，使用者選 (b)：由雲端分身推進，設定頁要有開關、要有 token 用量上限）。
            【為什麼是手機排程、雲端執行】雲端的長期目標（goals_tick）只收電腦協定 /sync/exchange 送來的目標；手機如果用那個協定，
              會被雲端當成一台電腦（可能被選成處理者），所以不用。改成：目標存在手機（localStorage nova_goals），到了該推進的時間，
              手機把「這一步」當成一般雲端任務送 POST /sync/task（標「手機」），從 GET /sync/tasks 拿結果。雲端分身 24 小時都在，
              會用它自己的工具（上網、Python…）做這一步；對外動作（寄信等）照雲端自己的規則要先在 Telegram 批准。
              App 關掉時：第三階段的原生排程（NovaAway）會在時間到時叫醒 App 送出（要新 APK）；舊 APK 只在 App 開著時推進。
              之後如果電腦版／雲端開放手機送目標，可以改成直接交給雲端排程（欄位已照桌面的 goal 結構）。
            【每一步】送出的任務文字包含：目標、你補充的說明、最近 8 則進度筆記、你回答過的問題，並要求最後附上固定格式：
              【進度筆記】【下次】N 小時（0.5～168）【完成】是／否【需要你】（要你決定或提供的事；沒有就寫「無」）。
              解析後：寫進度筆記、排下一次；完成＝標成完成並通知；需要你＝暫停並在「📮 NOVA 通知」問你，點「💬 回答」寫答案後繼續。
              每一步的結果都放進「📮 NOVA 通知」同一串（每個目標一串）。
            【雲端代跑開關】設定 › 主動與提醒 › 🎯 長期目標：「交給雲端分身代跑」（nova_goals_cloud，預設關）。
              關掉時改用手機自己的模型推進（只能想下一步、整理進度、列出要做的事，不能上網或執行；每一步附「▶ 交給 NOVA」讓你決定要不要真的去做）。
            【token 上限】三層：① 每天（NovaProactiveBudget 的「長期目標」上限，預設 200k）② 每個目標累計（nova_goals_cap_goal，預設 80k，0＝不限；
              單一目標也可以自己設）③ 每一步預估（送出前用字數估算，超過就不送）。雲端拿不到實際用量，以「送出＋傳回字數 ÷ 1.6」估算並標「估」。
              超過上限：目標暫停（狀態「用量到上限」），隔天或調高上限後按「繼續」。
            【活動時段】nova_goals_hours（預設 08:00-22:00）之外不送；安靜時段也不發通知。
            【指令】/goal 目標內容（新增）、/goals（打開清單）。
            【對外】NovaGoals = { VERSION, list, add, step, answer, setStatus, remove, enabled, renderSettings, mount, dueList, nextDue, _t }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaGoals) return;
    var VERSION = '1.2.0-android.1';
    var K = 'nova_goals';
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var md = function (ms) { if (!ms) return '—'; var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var fmtN = function (n) { n = Math.round(+n || 0); return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n); };
    var ST = { active: '▶ 進行中', need_user: '💬 等你回答', paused: '⏸ 暫停', capped: '🪙 用量到上限', done: '✅ 完成' };

    function enabled() { return ls('nova_goals_cloud', '0') === '1'; }
    function hours() { var h = ls('nova_goals_hours', '08:00-22:00'); return /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(h) ? h : ''; }
    function inHours(d) {
        var h = hours(); if (!h) return true;
        d = d || new Date(); var m = d.getHours() * 60 + d.getMinutes(), ab = h.split('-').map(function (x) { var a = x.split(':'); return (+a[0]) * 60 + (+a[1]); });
        return ab[0] <= ab[1] ? (m >= ab[0] && m < ab[1]) : (m >= ab[0] || m < ab[1]);
    }
    function capGoalDefault() { var v = parseInt(ls('nova_goals_cap_goal', '80000'), 10); return isFinite(v) && v >= 0 ? v : 80000; }
    function capOf(g) { return g && g.cap != null && g.cap >= 0 ? g.cap : capGoalDefault(); }
    function list() { var a = lsJ(K, []); return Array.isArray(a) ? a : []; }
    function save(a) { lsSet(K, a.slice(-50)); try { renderSettings(); } catch (e) { /* */ } try { syncNative(); } catch (e) { /* */ } try { W.dispatchEvent(new CustomEvent('nova-goals-changed')); } catch (e) { /* v1.2.0：跨裝置同步 */ } }
    function get(id) { return list().filter(function (g) { return g.id === id; })[0]; }
    function patch(id, f) { var a = list(), g = null; a.forEach(function (x) { if (x.id === id) { f(x); g = x; } }); save(a); return g; }
    function A() { return W.NovaApprovals; }
    function logA(what, result, detail) { try { if (A()) A().log({ source: 'goals', what: what, result: result, detail: detail || '' }); } catch (e) { /* */ } }

    function add(title, detail) {
        title = String(title || '').trim(); if (!title) return null;
        var g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: clip(title, 200), detail: clip(detail || '', 1500), status: 'active',
            created: Date.now(), next: Date.now() + 5000, notes: [], answers: [], steps: 0, tokens: 0, tokensEst: 0, cap: null, task: null, th: null, ask: '' };
        var a = list(); a.push(g); save(a);
        logA(g.title, '新增長期目標');
        post(g, '🎯 新的長期目標：' + g.title, (enabled() ? '會交給雲端分身分次推進' : '雲端代跑沒開，會用手機的模型想下一步（App 開著時）') + '。每一步的結果都會放在這一串。\n\n[🎯 看全部目標](#ngoal:ls:x)');
        return g;
    }
    function setStatus(id, st) {
        var g = patch(id, function (x) { x.status = st; if (st === 'active') { x.next = Date.now() + 3000; x.ask = ''; } });
        if (g) logA(g.title, '狀態改成 ' + (ST[st] || st));
        return g;
    }
    function remove(id) { var g = get(id); save(list().filter(function (x) { return x.id !== id; })); if (g) logA(g.title, '刪除目標'); }
    function answer(id, text) {
        text = String(text || '').trim(); if (!text) return null;
        var g = patch(id, function (x) { x.answers.push({ at: Date.now(), q: x.ask || '', a: clip(text, 1000) }); x.answers = x.answers.slice(-10); x.ask = ''; x.status = 'active'; x.next = Date.now() + 3000; });
        if (g) logA(g.title, '你回答了 NOVA 的問題', text);
        return g;
    }
    function post(g, title, body) {
        try {
            var N = W.NovaNotify; if (!N || !N.post) return;
            var P = W.NovaProactiveBudget, quiet = P && P.inQuiet && P.inQuiet();
            if (!g.th && N.newThread) { g.th = N.newThread(); patch(g.id, function (x) { x.th = g.th; }); }
            N.post({ source: 'system', title: title, body: body, thread: g.th || undefined, threadTitle: '🎯 ' + g.title, os: !quiet });
        } catch (e) { /* */ }
    }

    /* ── 一步的提示與解析 ── */
    function buildStep(g, phone) {
        var now = new Date();
        return '【NOVA 長期目標・第 ' + (g.steps + 1) + ' 步】\n目標：' + g.title + '\n' + (g.detail ? '補充說明：' + g.detail + '\n' : '')
            + '現在時間：' + now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + '（台灣）\n\n'
            + '最近的進度筆記：\n' + (g.notes.slice(-8).map(function (n) { return '- ' + md(n.at) + ' ' + n.text; }).join('\n') || '（還沒有，這是第一步：先擬一個分階段的計畫，再做第一件事）') + '\n\n'
            + (g.answers.length ? '使用者回答過的問題：\n' + g.answers.slice(-5).map(function (x) { return '- 問：' + x.q + '\n  答：' + x.a; }).join('\n') + '\n\n' : '')
            + (phone ? '你現在沒有工具可用（不能上網、不能執行），請只做規劃與整理：想清楚下一個具體行動，寫在「建議下一步」，使用者可以按一下交給 NOVA 去做。\n'
                : '請用你的工具推進這個目標「一步」（做一件具體、有進展的事就好，不要一次做完全部）。不要寄信、發佈、付款或通知別人；需要這類動作或需要使用者決定的，寫在【需要你】。\n')
            + '用繁體中文（台灣）。回覆最後一定要附上下面的格式（每行一項）：\n'
            + '【進度筆記】這一步做了什麼、得到什麼（兩三句）\n' + (phone ? '【建議下一步】一句話，以「請」開頭\n' : '')
            + '【下次】幾小時後再推進（0.5 到 168 的數字）\n【完成】是 或 否\n【需要你】要使用者決定或提供的事；沒有就寫「無」';
    }
    function parseStep(t) {
        t = String(t || '');
        var pick = function (k) { var m = t.match(new RegExp('【' + k + '】[ \\t:：]*([^\\n【]*(?:\\n(?!【)[^\\n【]*)*)')); return m ? m[1].trim() : ''; };
        var note = pick('進度筆記'), nx = parseFloat(pick('下次')), done = /^是/.test(pick('完成')), need = pick('需要你'), sug = pick('建議下一步');
        if (/^(無|沒有|none|-|—)?$/i.test(need)) need = '';
        if (!isFinite(nx)) nx = 24;
        return { note: note || clip(t.replace(/\s+/g, ' '), 300), nextH: Math.min(168, Math.max(0.5, nx)), done: done, need: need, suggest: sug, structured: !!note };
    }
    function estTok(s) { return Math.ceil(String(s || '').length / 1.6); }

    /* ── 推進 ── */
    var BUSY = false;
    function cloud() {
        var D = W.NovaDigest; if (!D || !D.cloudApi || !D.cloudApi.ready()) return null;
        var c = lsJ('nova_cloud_phone_v1', {}) || {};
        return { post: D.cloudApi.post, get: D.cloudApi.get, device: c.device || '', name: c.name || '手機' };
    }
    function budgetCheck(g, est, manual) {
        var P = W.NovaProactiveBudget;
        if (P) { var al = P.allow('goals', est, { manual: manual, ignoreQuiet: true }); if (!al.ok) return al.reason; }
        var c = capOf(g); if (c && (g.tokens + g.tokensEst) + est > c) return '這個目標累計用量已到上限（' + fmtN(g.tokens + g.tokensEst) + '／' + fmtN(c) + ' tokens）';
        return '';
    }
    async function step(id, manual) {
        if (BUSY) return { skipped: 'busy' };
        var g = get(id); if (!g) return { err: 'no goal' };
        if (g.task) return { skipped: 'waiting' };
        if (!manual && W.NovaProactiveBudget && !W.NovaProactiveBudget.on()) return { skipped: 'off' };
        BUSY = true;
        try {
            var useCloud = enabled() && cloud();
            var prompt = buildStep(g, !useCloud);
            var est = estTok(prompt) + (useCloud ? 3000 : 2048);
            var why = budgetCheck(g, est, manual);
            if (why) {
                patch(id, function (x) { x.status = 'capped'; x.capWhy = why; });
                post(g, '🪙 目標暫停：' + g.title, why + '。調高上限或隔天後，到設定 › 主動與提醒 › 🎯 長期目標 按「繼續」。');
                logA(g.title, '用量到上限，暫停', why);
                return { capped: why };
            }
            if (useCloud) {
                var C = cloud();
                var r = await C.post('/sync/task', { text: prompt, device_id: C.device, device_name: C.name, source: '手機' }, 20000);
                var tid = r && r.task && r.task.id;
                if (!tid) throw new Error('雲端沒有回傳任務編號');
                if (W.NovaProactiveBudget) W.NovaProactiveBudget.add('goals', estTok(prompt), true);
                patch(id, function (x) { x.task = { id: tid, at: Date.now(), est: estTok(prompt) }; x.tokensEst += estTok(prompt); x.lastErr = ''; });
                logA(g.title, '第 ' + (g.steps + 1) + ' 步交給雲端分身', '任務 ' + tid);
                return { sent: tid };
            }
            var P = W.NovaProactiveBudget; if (!P) throw new Error('nova-pbudget.js 沒有載入');
            var res = await P.llm(prompt, { feature: 'goals', maxOut: 2048, manual: !!manual, ignoreQuiet: true });
            patch(id, function (x) { x.tokens += res.tokens || 0; });
            apply(id, res.text, false);
            return { ok: true };
        } catch (e) {
            var msg = String((e && e.message) || e);
            patch(id, function (x) { x.lastErr = clip(msg, 200); x.next = Date.now() + 30 * 60000; });
            if (manual) toast('🎯 ' + clip(msg, 80));
            return { err: msg };
        } finally { BUSY = false; }
    }
    function apply(id, text, fromCloud) {
        var p = parseStep(text), g0 = get(id); if (!g0) return;
        var g = patch(id, function (x) {
            x.steps++; x.task = null; x.lastAt = Date.now();
            x.notes.push({ at: Date.now(), text: clip(p.note, 600) }); x.notes = x.notes.slice(-30);
            if (p.done) x.status = 'done';
            else if (p.need) { x.status = 'need_user'; x.ask = clip(p.need, 600); }
            x.next = Date.now() + p.nextH * 3600000;
        });
        var body = clip(p.note, 1200) + (p.suggest ? '\n\n➜ ' + clip(p.suggest, 300) + '\n[▶ 交給 NOVA](#ngoal:go:' + id + ')' : '')
            + (p.done ? '\n\n✅ NOVA 判斷這個目標已經完成。' : p.need ? '\n\n💬 **需要你：** ' + clip(p.need, 600) + '\n[💬 回答](#ngoal:ans:' + id + ')' : '\n\n下一步約 ' + md(g.next) + '。')
            + (p.structured ? '' : '\n\n（這次的回覆沒有照固定格式，已整段當成進度筆記）') + '\n[⏸ 暫停](#ngoal:pause:' + id + ')　[🎯 全部目標](#ngoal:ls:x)';
        if (p.suggest) patch(id, function (x) { x.suggest = clip(p.suggest, 400); });
        post(g, '🎯 ' + g.title + '・第 ' + g.steps + ' 步' + (fromCloud ? '（雲端分身）' : ''), body);
        logA(g.title, '第 ' + g.steps + ' 步完成' + (p.done ? '，目標完成' : p.need ? '，等你回答' : ''), p.note);
    }
    async function poll() {
        var C = cloud(); if (!C) return;
        var waiting = list().filter(function (g) { return g.task; });
        if (!waiting.length) return;
        var r; try { r = await C.get('/sync/tasks', 15000); } catch (e) { return; }
        var ts = (r && r.tasks) || [];
        waiting.forEach(function (g) {
            var t = ts.filter(function (x) { return x && x.id === g.task.id; })[0];
            if (!t) { if (Date.now() - g.task.at > 6 * 3600000) patch(g.id, function (x) { x.task = null; x.lastErr = '雲端任務找不到了（超過 6 小時）'; x.next = Date.now() + 3600000; }); return; }
            if (t.status === 'done' || t.status === 'failed' || t.status === 'stopped') {
                var out = String(t.result || ''), e = estTok(out);
                if (W.NovaProactiveBudget) W.NovaProactiveBudget.add('goals', e, true);
                patch(g.id, function (x) { x.tokensEst += e; });
                if (t.status === 'done' && out) apply(g.id, out, true);
                else {
                    patch(g.id, function (x) { x.task = null; x.lastErr = '雲端任務' + (t.status === 'stopped' ? '被停止' : '失敗') + (out ? '：' + clip(out, 120) : ''); x.next = Date.now() + 2 * 3600000; });
                    logA(g.title, '雲端這一步' + (t.status === 'stopped' ? '被停止' : '失敗'), out);
                }
            }
        });
    }
    function dueList(now) {
        now = now || Date.now();
        return list().filter(function (g) { return g.status === 'active' && !g.task && g.next && g.next <= now; });
    }
    function nextDue() {
        var a = list().filter(function (g) { return g.status === 'active' && !g.task && g.next; }).map(function (g) { return g.next; }).sort(function (x, y) { return x - y; });
        return a[0] || 0;
    }
    async function tick() {
        try { await poll(); } catch (e) { /* */ }
        if (!inHours()) return;
        var d = dueList(); if (!d.length) return;
        await step(d[0].id, false);
    }
    // 第三階段：把下一次推進時間告訴原生排程（App 關掉時也能叫醒）；舊 APK 沒有這個方法就略過
    var SYNC_T = null;
    function syncNative() {
        clearTimeout(SYNC_T);
        SYNC_T = setTimeout(function () { try { if (W.NovaTriggers && W.NovaTriggers.sync) W.NovaTriggers.sync(); } catch (e) { /* */ } }, 300);
    }
    function intoHours(ms) {   // 把時間調進活動時段（最多往後找 48 小時）
        var h = hours(); if (!h) return ms;
        for (var i = 0; i < 48 * 4; i++) { var t = ms + i * 15 * 60000; if (inHours(new Date(t))) return t; }
        return ms;
    }
    function handoff() {
        if (!enabled() || !cloud()) return null;
        var P = W.NovaProactiveBudget; if (P && !P.on()) return null;
        var a = list().filter(function (g) { return g.status === 'active' && !g.task && g.next; }).sort(function (x, y) { return x.next - y.next; });
        var g = a[0]; if (!g) return null;
        var text = buildStep(g, false), est = estTok(text) + 3000;
        if (budgetCheck(g, est, false)) return null;
        return { id: g.id, title: g.title, at: intoHours(Math.max(g.next, Date.now())), text: text, est: estTok(text) };
    }
    function onNativeSent(x) {
        if (!x || !x.goal || !x.task) return;
        var g = get(x.goal); if (!g || g.task) return;
        var e = +x.est || 0;
        if (W.NovaProactiveBudget && e) W.NovaProactiveBudget.add('goals', e, true);
        patch(g.id, function (y) { y.task = { id: x.task, at: x.at || Date.now(), est: e }; y.tokensEst += e; y.lastErr = ''; });
        logA(g.title, '第 ' + (g.steps + 1) + ' 步在 App 關著時交給雲端分身', '任務 ' + x.task);
    }

    /* ── 通知裡的連結 ── */
    function openAnswer(g) {
        var old = document.getElementById('nova-goal-ans'); if (old) old.remove();
        var ov = document.createElement('div'); ov.id = 'nova-goal-ans';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483340;background:rgba(2,6,23,.6);display:flex;align-items:flex-end;justify-content:center';
        var c = document.createElement('div');
        c.style.cssText = 'width:100%;max-width:560px;background:var(--nv-card,#0f172a);color:inherit;border:1px solid var(--nv-line,#334155);border-bottom:none;border-radius:16px 16px 0 0;padding:14px';
        var h = document.createElement('div'); h.style.cssText = 'font-weight:600'; h.textContent = '🎯 ' + g.title;
        var q = document.createElement('div'); q.style.cssText = 'font-size:13px;opacity:.85;margin:6px 0;white-space:pre-wrap'; q.textContent = g.ask || '（補充說明給 NOVA）';
        var ta = document.createElement('textarea'); ta.rows = 4;
        ta.style.cssText = 'width:100%;background:var(--nv-input,#020617);color:inherit;border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;font-size:14px';
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:8px';
        var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = '送出並繼續'; ok.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:none;background:#0284c7;color:#fff';
        var no = document.createElement('button'); no.type = 'button'; no.textContent = '取消'; no.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit';
        ok.onclick = function () { var v = ta.value.trim(); if (!v) return; ov.remove(); answer(g.id, v); toast('🎯 已記下，會接著推進'); };
        no.onclick = function () { ov.remove(); };
        row.append(no, ok); c.append(h, q, ta, row); ov.appendChild(c); document.body.appendChild(ov);
        setTimeout(function () { try { ta.focus(); } catch (e) { /* */ } }, 50);
    }
    function openList() {
        try { if (typeof W.openSettingsModal === 'function') W.openSettingsModal(); else if (typeof W.openSettings === 'function') W.openSettings(); } catch (e) { /* */ }
        setTimeout(function () { var b = document.getElementById('scat-btn-proactive'); if (b) b.click(); setTimeout(function () { var x = document.getElementById('nova-goals-box'); if (x && x.scrollIntoView) x.scrollIntoView({ block: 'start' }); }, 200); }, 200);
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#ngoal:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#ngoal:(go|ans|pause|ls):(\w+)$/); if (!m) return;
        if (m[1] === 'ls') { openList(); return; }
        var g = get(m[2]); if (!g) { toast('找不到這個目標'); return; }
        if (m[1] === 'ans') openAnswer(g);
        else if (m[1] === 'pause') { setStatus(g.id, 'paused'); toast('⏸ 已暫停'); }
        else if (m[1] === 'go' && g.suggest) { logA(g.title, '你把建議的下一步交給 NOVA', g.suggest); if (W.NovaDesk && W.NovaDesk.handle) W.NovaDesk.handle(g.suggest, { from: 'desk', thread: g.th || null }); }
    }, true);

    /* ── 斜線指令 ── */
    function slash(text) {
        var t = String(text || '').trim(), m = t.match(/^\/goals?(?:\s+([\s\S]*))?$/i);
        if (!m) return false;
        if (/^\/goals$/i.test(t) || (!m[1] && /^\/goal$/i.test(t))) { openList(); return true; }
        var g = add(m[1]); if (g) toast('🎯 已新增長期目標'); return true;
    }
    function hookSlash() {
        var prev = W.novaSlashExt;
        if (prev && prev._goals) return true;
        var f = async function (text) { if (slash(text)) return true; return prev ? prev(text) : false; };
        f._goals = true; W.novaSlashExt = f;
        try { if (Array.isArray(W.NOVA_SLASH_MENU) && !W.NOVA_SLASH_MENU.some(function (x) { return x.c === '/goal'; })) W.NOVA_SLASH_MENU.push({ c: '/goal', d: '新增長期目標（NOVA 分次推進）', arg: true }, { c: '/goals', d: '看長期目標清單' }); } catch (e) { /* */ }
        return true;
    }

    /* ── 設定卡片 ── */
    function renderSettings() {
        var box = document.getElementById('nova-goals-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) return;
        var IN = 'background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:4px 6px;font-size:12px;color:inherit';
        var B = 'padding:4px 9px;border-radius:8px;border:none;font-size:11px;';
        var cl = !!cloud(), G = list();
        box.innerHTML = '<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" id="ng-cloud"' + (enabled() ? ' checked' : '') + ' style="width:18px;height:18px"> 交給雲端分身代跑（24 小時推進，可上網、跑程式）</label>'
            + (enabled() && !cl ? '<div style="font-size:11px;color:#fbbf24">⚠️ 還沒連上雲端分身（設定 › 主動與提醒 › 雲端分身），會先改用手機模型。</div>' : '')
            + '<div style="font-size:11px;opacity:.7;margin:2px 0 6px">關掉時用手機自己的模型推進（只能規劃與整理、App 開著才會跑）。對外動作（寄信等）雲端會先在 Telegram 問你。</div>'
            + '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px">活動時段 <input id="ng-hours" value="' + esc(hours()) + '" placeholder="08:00-22:00" style="' + IN + ';width:110px">'
            + ' 每個目標累計上限 <input id="ng-cap" type="number" min="0" step="10000" value="' + capGoalDefault() + '" style="' + IN + ';width:100px"> tokens</div>'
            + '<div style="font-size:11px;opacity:.7;margin-top:2px">每天上限在上方「🪙 主動功能總開關與用量上限」的「長期目標」。0＝不限。</div>'
            + '<div style="display:flex;gap:6px;margin-top:8px"><input id="ng-new" placeholder="新增目標，例如：三個月內把英文會議聽懂八成" style="' + IN + ';flex:1;padding:7px"><button type="button" id="ng-add" style="' + B + 'background:#0284c7;color:#fff">＋ 新增</button></div>'
            + (G.length ? G.slice().reverse().map(function (g) {
                var used = g.tokens + g.tokensEst, c = capOf(g);
                return '<div style="border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;margin-top:8px"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1;font-size:13px">' + esc(g.title) + '</b><span style="font-size:11px">' + (g.task ? '☁️ 雲端處理中' : (ST[g.status] || esc(g.status))) + '</span></div>'
                    + '<div style="font-size:11px;opacity:.75;margin-top:3px">第 ' + g.steps + ' 步｜' + (g.status === 'active' && !g.task ? '下一步 ' + md(g.next) + '｜' : '') + '用量 ' + fmtN(used) + (g.tokensEst ? '（估 ' + fmtN(g.tokensEst) + '）' : '') + (c ? '／' + fmtN(c) : '') + '</div>'
                    + (g.notes.length ? '<div style="font-size:11px;margin-top:3px;opacity:.9">' + esc(clip(g.notes[g.notes.length - 1].text, 160)) + '</div>' : '')
                    + (g.ask ? '<div style="font-size:11px;margin-top:3px;color:#fbbf24">💬 ' + esc(clip(g.ask, 160)) + '</div>' : '')
                    + (g.capWhy && g.status === 'capped' ? '<div style="font-size:11px;margin-top:3px;color:#f87171">' + esc(g.capWhy) + '</div>' : '')
                    + (g.lastErr ? '<div style="font-size:11px;margin-top:3px;color:#f87171">⚠️ ' + esc(g.lastErr) + '</div>' : '')
                    + '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">'
                    + (g.status === 'need_user' ? '<button type="button" data-g="ans" data-id="' + g.id + '" style="' + B + 'background:#d97706;color:#fff">💬 回答</button>' : '')
                    + (g.status !== 'done' && !g.task ? '<button type="button" data-g="now" data-id="' + g.id + '" style="' + B + 'background:#0284c7;color:#fff">⏭ 現在推進一步</button>' : '')
                    + (g.status === 'active' ? '<button type="button" data-g="pause" data-id="' + g.id + '" style="' + B + 'background:#334155;color:#fff">⏸ 暫停</button>' : '')
                    + (g.status === 'paused' || g.status === 'capped' || g.status === 'done' ? '<button type="button" data-g="resume" data-id="' + g.id + '" style="' + B + 'background:#334155;color:#fff">▶ 繼續</button>' : '')
                    + '<button type="button" data-g="cap" data-id="' + g.id + '" style="' + B + 'background:#334155;color:#fff">🪙 這個目標的上限</button>'
                    + '<button type="button" data-g="del" data-id="' + g.id + '" style="' + B + 'background:transparent;color:#f87171;border:1px solid #7f1d1d">刪除</button></div></div>';
            }).join('') : '<div style="font-size:12px;opacity:.6;margin-top:8px">還沒有目標。也可以在對話輸入 /goal 目標內容。</div>');
        var q = function (id) { return box.querySelector('#' + id); };
        q('ng-cloud').onchange = function () { lsSet('nova_goals_cloud', this.checked ? '1' : '0'); renderSettings(); };
        q('ng-hours').onchange = function () { var v = this.value.replace(/\s/g, ''); if (v && !/^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(v)) { this.value = hours(); return; } lsSet('nova_goals_hours', v); };
        q('ng-cap').onchange = function () { lsSet('nova_goals_cap_goal', Math.max(0, parseInt(this.value, 10) || 0)); this.blur(); renderSettings(); };
        q('ng-add').onclick = function () { var v = q('ng-new').value.trim(); if (!v) return; q('ng-new').value = ''; add(v); };
        Array.prototype.forEach.call(box.querySelectorAll('[data-g]'), function (b) {
            b.onclick = function () {
                var id = b.getAttribute('data-id'), k = b.getAttribute('data-g'), g = get(id); if (!g) return;
                if (k === 'ans') openAnswer(g);
                else if (k === 'now') { b.disabled = true; b.textContent = '⏳'; if (g.status !== 'active') setStatus(id, 'active'); step(id, true).then(function () { renderSettings(); }); }
                else if (k === 'pause') setStatus(id, 'paused');
                else if (k === 'resume') setStatus(id, 'active');
                else if (k === 'del') { Promise.resolve(W.showConfirm ? W.showConfirm('刪除目標「' + g.title + '」？進度筆記也會刪掉。') : true).then(function (ok) { if (ok) remove(id); }); }
                else if (k === 'cap') {
                    var inp = document.createElement('input'); inp.type = 'number'; inp.min = '0'; inp.step = '10000'; inp.placeholder = '預設 ' + capGoalDefault();
                    inp.value = g.cap == null ? '' : String(g.cap); inp.style.cssText = IN + ';width:120px'; inp.title = '空白＝用預設，0＝不限';
                    b.replaceWith(inp); inp.focus();
                    inp.onchange = function () { var v = inp.value.trim(); patch(id, function (x) { x.cap = v === '' ? null : Math.max(0, parseInt(v, 10) || 0); if (x.status === 'capped') { x.status = 'active'; x.next = Date.now() + 3000; } }); inp.blur(); renderSettings(); };
                }
            };
        });
    }
    function mount() {
        if (document.getElementById('nova-goals-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-goals') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-goals-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }
    W.NovaGoals = { VERSION: VERSION, list: list, add: add, step: step, answer: answer, setStatus: setStatus, remove: remove, enabled: enabled, renderSettings: renderSettings, mount: mount,
        dueList: dueList, nextDue: nextDue, tick: tick, handoff: handoff, onNativeSent: onNativeSent, poll: poll, openList: openList, _t: { buildStep: buildStep, parseStep: parseStep, slash: slash, apply: apply, budgetCheck: budgetCheck } };
    var n = 0, hs = false; (function boot() { hs = hs || hookSlash(); if ((mount() && hs) || ++n > 60) return; setTimeout(boot, 500); })();
    setTimeout(tick, 20000);
    setInterval(tick, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(tick, 4000); });
})(window);
