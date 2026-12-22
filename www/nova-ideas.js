/* ═══════════════════════════════════════════════════════════
   nova-ideas.js（Android）— 💡 主動建議＋「提過一次就記下」
   目前版本：v1.1.1-android.1（概念對標 Meta Muse 的主動建議；手機自己跑，不靠電腦或雲端）
   最後更新：2026-12-22

   版本紀錄（只記這個檔案自己的變更）：
   v1.1.1-android.1 (2026-12-22) App v2.6.216。產生主動建議時模型的輸出上限 2048 → 4096 tokens（思考也算在裡面，2048 會把 JSON 切斷，出現「⚠️ 模型回的不是 JSON」）；
            解析與救回被切斷的 JSON 在 nova-pbudget.js v1.0.3-android.1。
   v1.1.0-android.1 (2026-12-21) App v2.6.208。跨裝置同步（搭配新檔 nova-pro-sync.js v1.0.0；電腦版 nova-ideas.js v1.0.0 同步更新）：
            建議清單、候選、回饋經 Google Drive 的 NOVA_Proactive_Sync.json 跟電腦版同步——每條建議多記 upd（最後更新）、dev／devName（哪一台）、by（誰處理）；
            在任一台按過的建議，另一台顯示已處理；候選兩邊合起來用；同一天另一台已經產生過建議，這台就不再自動產生（手動照樣可以）。
            設定卡片多「最近的建議」（含另一台產生的），可以直接在這裡按。資料有變動時通知同步（NovaProSync.touch）。
   v1.0.2-android.1 (2026-12-21) App v2.6.207。更正 v1.0.1-android.1 的說法：--nv-input 在 nova-ui.css（黑夜 #0f141c、白晝 #ffffff）與 nova-ag-theme.css（#ffffff）都有定義，
            當時改成 --nv-card 不必要。輸入框改回 --nv-input，底部小視窗維持 --nv-card。
            設定頁卡片裡的輸入框本來就被 nova-ui.css 的 #settings-modal .ns-sec-body 規則統一成 --nv-card（!important），兩種寫法畫面上一樣；實際有差的是「✏️ 改一下」底部小視窗裡的文字框：改回 --nv-input 後黑夜下比小視窗底色深一階（白晝、白晝2 都是白色）。
   v1.0.1-android.1 (2026-12-21) App v2.6.205。合併「☀️ 白晝2」主題時把輸入框與底部小視窗的顏色變數 --nv-input／--nv-elev 改成 --nv-card。
            （更正：當時說兩個都「全站沒有定義」有誤——--nv-elev 確實沒定義，小視窗的修正有效；--nv-input 其實有定義，見 v1.0.2-android.1。）
   v1.0.0-android.1 (2026-12-21) App v2.6.202。新檔（主動 NOVA 第一階段）。
            【提過一次就記下】包住 window.addMessage：你在對話（含 📮 NOVA 通知）裡打的話，像「想要／打算／之後要／找時間／改天／有空再／
              想去／想買／想學／應該要／得要／別忘了／記得要」這類「想做但還沒做」的句子，記成候選（localStorage nova_ideas_cands，最多 60 筆、留 30 天）。
              這一步只用規則比對、不呼叫模型、不花 token。私密對話（NovaPrivate）、斜線指令、很短或很長的句子都不記。設定裡可以看、刪、整個關掉。
            【每天的主動建議】每天到了設定的時間（預設 08:30，可設星期幾）在「📮 NOVA 通知」放一則「💡 NOVA 的主動建議」，最多 N 條（預設 3）。
              依據：還沒用過的候選、排程管理的未完成事項（用每日提醒同一套重算，過期的單次項目不列）、接下來 7 天的 Google 行事曆（有授權才看）、
              記憶裡的個人檔案、最近非私密對話裡你說的話（最多 20 則、各 200 字）、你之前對建議的回饋（哪些按了「不用」）。
              每條建議附「▶ 交給 NOVA／✏️ 改一下／✖ 不用」：
                ▶ 交給 NOVA → 交給通知對話交辦（NovaDesk.handle），NOVA 照平常的方式做，要寄信／刪除這類動作照樣會先問你；
                  建議本身被標成「對外動作」（寄出、發佈、付款…）的，先放進「🗳 等你決定」，你允許了才交辦。
                ✏️ 改一下 → 底部小視窗改寫要 NOVA 做的事再送出。  ✖ 不用 → 記下來，之後少提類似的。
              用到的候選標成「已建議」，同一個候選不會一直被提。模型呼叫走 NovaProactiveBudget.llm（總開關、安靜時段、每天 token 上限）。
              App 沒開時不會跑（第三階段的原生排程會補上）；開 App 時如果今天的時間已過、還沒發過，就補發一次。
            【對外】NovaIdeas = { VERSION, cands, capture, run, act, renderSettings, mount, _t }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaIdeas) return;
    var VERSION = '1.1.1-android.1';
    var PS = function () { return W.NovaProSync || null; };
    var me = function () { try { return PS() ? PS().dev() : { id: '', name: '' }; } catch (e) { return { id: '', name: '' }; } };
    var psTouch = function () { try { if (PS()) PS().touch(); } catch (e) { /* */ } };
    var lvLocked = function () { try { var lv = W.NovaLocalVault; return !!(lv && lv.active && lv.active() && !lv.isReady()); } catch (e) { return false; } };
    var K_C = 'nova_ideas_cands', K_I = 'nova_ideas_list', K_FB = 'nova_ideas_fb', K_LAST = 'nova_ideas_last';
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var md = function (ms) { var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

    /* ── 設定 ── */
    function cfg() {
        var days = String(ls('nova_ideas_days', '0123456')).replace(/[^0-6]/g, '');
        var t = ls('nova_ideas_time', '08:30'); if (!/^\d{1,2}:\d{2}$/.test(t)) t = '08:30';
        var mx = parseInt(ls('nova_ideas_max', '3'), 10); mx = isFinite(mx) ? Math.min(5, Math.max(1, mx)) : 3;
        return { on: ls('nova_ideas_on', '1') !== '0', capture: ls('nova_ideas_capture', '1') !== '0', time: t, days: days, max: mx };
    }

    /* ── 提過一次就記下 ── */
    var INTENT = /(我?想要|我?打算|之後要|之後再|找(個)?時間|改天|有空(再|要|的話)|想去|想買|想學|想試|應該要|得要|必須要|別忘了|記得要|要記得|下(週|周|禮拜|個月)要|明天要|週末要|周末要|有機會|哪天|總有一天|待會要|晚點要|要不要去|計畫要|準備要)/;
    var NOT = /^(\/|!|#)|請提醒我|提醒我|^(你|妳)(想|要)/;
    function isPriv(sid) { try { return !!(W.NovaPrivate && W.NovaPrivate.isPrivate && W.NovaPrivate.isPrivate(sid)); } catch (e) { return true; } }
    function cands() { var a = lsJ(K_C, []); return Array.isArray(a) ? a : []; }
    function saveC(a) {
        var lim = Date.now() - 30 * 86400000;
        lsSet(K_C, a.filter(function (x) { return x && x.at > lim; }).slice(-60));
        psTouch();
    }
    function wants(text) {
        var t = String(text || '').trim();
        if (t.length < 6 || t.length > 300 || NOT.test(t)) return false;
        return INTENT.test(t);
    }
    function capture(text, sid) {
        var c = cfg(); if (!c.capture || lvLocked()) return null;
        if (sid != null && isPriv(sid)) return null;
        if (!wants(text)) return null;
        var t = String(text).trim().replace(/\s+/g, ' '), a = cands();
        if (a.some(function (x) { return x.text === t; })) return null;
        var e = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), text: clip(t, 300), used: 0, dev: me().id, devName: me().name };
        a.push(e); saveC(a);
        try { renderSettings(); } catch (er) { /* */ }
        return e;
    }
    function hookAdd() {
        var f = W.addMessage;
        if (typeof f !== 'function') return false;
        if (f._novaIdeas) return true;
        var g = function (text, sender) {
            var r = f.apply(this, arguments);
            try {
                if (sender === 'user') {
                    var sid = arguments[6] != null ? arguments[6] : (W.appState && W.appState.currentSessionId);
                    capture(text, sid);
                }
            } catch (e) { /* */ }
            return r;
        };
        Object.keys(f).forEach(function (k) { try { g[k] = f[k]; } catch (e) { /* */ } });
        g._novaIdeas = true; g._orig = f;
        W.addMessage = g;
        return true;
    }

    /* ── 收集依據 ── */
    function todos(now) {
        try {
            var D = W.NovaDigest, list = (W.appState && W.appState.todos) || [];
            var fr = D && D._t && D._t.recalcTodos ? D._t.recalcTodos(list, now) : list.filter(function (t) { return t && !t.done; }).map(function (t) { return { text: t.text, due_ms: t.alertTime ? new Date(t.alertTime).getTime() : 0, overdue: false }; });
            return fr.filter(function (t) { return !t.overdue; }).sort(function (a, b) { return (a.due_ms || 1e15) - (b.due_ms || 1e15); }).slice(0, 25)
                .map(function (t) { return clip(t.text, 120) + (t.due_ms ? '（' + md(t.due_ms) + '）' : ''); });
        } catch (e) { return []; }
    }
    async function events() {
        try {
            var G = W.NovaGoogle;
            if (!G || !G._connected || !G._connected() || (G._has && !G._has('calendar')) || !G.calendarList) return [];
            var a = await G.calendarList('week');
            return (a || []).slice(0, 25).map(function (e) { return String(e.start).replace('T', ' ').slice(0, 16) + ' ' + clip(e.summary, 80) + (e.location ? '＠' + clip(e.location, 40) : ''); });
        } catch (e) { return []; }
    }
    function recentUser() {
        try {
            var ms = (W.appState && W.appState.messages) || [];
            return ms.filter(function (m) { return m && m.sender === 'user' && !isPriv(m.sessionId) && String(m.text || '').trim().length >= 4; })
                .slice(-20).map(function (m) { return clip(String(m.text).replace(/\s+/g, ' '), 200); });
        } catch (e) { return []; }
    }
    function profile() { try { return clip(ls('nova_mem_user_profile', ''), 1500); } catch (e) { return ''; } }
    function feedback() { var a = lsJ(K_FB, []); return Array.isArray(a) ? a.slice(-30) : []; }

    function buildPrompt(o) {
        var c = o.cands.map(function (x) { return '[' + x.id + '] ' + md(x.at) + '：' + x.text; });
        var fbNo = o.fb.filter(function (x) { return x.v === 'no'; }).slice(-12).map(function (x) { return x.title; });
        var fbGo = o.fb.filter(function (x) { return x.v === 'go' || x.v === 'edit'; }).slice(-8).map(function (x) { return x.title; });
        return '你是使用者的私人助理 NOVA（手機 App）。請根據下面的資料，主動想出最多 ' + o.max + ' 件「今天就值得做、而且 NOVA 可以幫忙做」的事。\n'
            + '現在時間：' + o.now.getFullYear() + '/' + (o.now.getMonth() + 1) + '/' + o.now.getDate() + ' ' + pad(o.now.getHours()) + ':' + pad(o.now.getMinutes()) + '（台灣）\n\n'
            + '規則：\n- 優先處理使用者自己說過想做、但還沒做的事（候選清單），再看行程與待辦有沒有需要提前準備的。\n'
            + '- 每件事要具體，說清楚為什麼現在提、NOVA 要做什麼（action 用一句話、以「請」開頭、可以直接交給 NOVA 執行，例如查資料、整理清單、草擬訊息、新增提醒）。\n'
            + '- 不要建議使用者已經拒絕過的類型；不要重複排程管理裡已經有的事項，除非是幫忙準備。沒有值得提的就回空陣列，不要湊數。\n'
            + '- risk：只讀或整理＝"read"；會改手機或雲端資料（新增提醒、改行程）＝"write"；會寄出、發佈、付款、通知別人＝"outbound"。\n'
            + '- 用繁體中文（台灣）。\n\n'
            + '只回 JSON：{"ideas":[{"title":"短標題","why":"為什麼現在提（一句）","action":"請…","risk":"read|write|outbound","cand_ids":["c…"]}]}\n\n'
            + '【使用者說過想做的事（候選）】\n' + (c.join('\n') || '（無）') + '\n\n'
            + '【排程管理未完成事項】\n' + (o.todos.join('\n') || '（無）') + '\n\n'
            + '【接下來 7 天行程】\n' + (o.events.join('\n') || '（無或沒有授權）') + '\n\n'
            + '【使用者個人檔案（記憶）】\n' + (o.profile || '（無）') + '\n\n'
            + '【最近使用者說的話】\n' + (o.recent.join('\n') || '（無）') + '\n\n'
            + '【使用者拒絕過的建議】\n' + (fbNo.join('\n') || '（無）') + '\n【使用者採用過的建議】\n' + (fbGo.join('\n') || '（無）');
    }
    function list() { var a = lsJ(K_I, []); return Array.isArray(a) ? a : []; }
    function saveL(a) { lsSet(K_I, a.slice(-80)); psTouch(); }

    var BUSY = false;
    async function run(manual) {
        if (BUSY) return { skipped: 'busy' };
        var c = cfg(), now = new Date();
        if (!manual && !c.on) return { skipped: 'off' };
        if (lvLocked()) return { skipped: 'locked' };
        BUSY = true;
        try {
            var cs = cands().filter(function (x) { return !x.used; }).slice(-25);
            var o = { now: now, max: c.max, cands: cs, todos: todos(now), events: await events(), profile: profile(), recent: recentUser(), fb: feedback() };
            var P = W.NovaProactiveBudget;
            if (!P) throw new Error('nova-pbudget.js 沒有載入');
            var r = await P.llm(buildPrompt(o), { feature: 'ideas', json: true, maxOut: 4096, manual: !!manual });
            var ideas = (r.data && Array.isArray(r.data.ideas) ? r.data.ideas : []).filter(function (x) { return x && x.title && x.action; }).slice(0, c.max);
            lsSet(K_LAST, { at: Date.now(), day: P._dayKey(now), n: ideas.length, tokens: r.tokens, manual: !!manual });
            if (!ideas.length) { if (manual) toast('💡 目前沒有值得主動提的事'); renderSettings(); return { ok: true, n: 0 }; }
            var L = list(), lines = [];
            ideas.forEach(function (x, i) {
                var id = 'i' + Date.now().toString(36) + i;
                var risk = /^(read|write|outbound)$/.test(x.risk) ? x.risk : 'write';
                L.push({ id: id, at: Date.now(), title: clip(x.title, 80), why: clip(x.why || '', 200), action: clip(x.action, 400), risk: risk, cand: Array.isArray(x.cand_ids) ? x.cand_ids.slice(0, 5) : [], st: 'new', upd: Date.now(), dev: me().id, devName: me().name });
                lines.push((i + 1) + '. **' + clip(x.title, 80) + '**' + (risk === 'outbound' ? '（對外，會先問你）' : '') + '\n   ' + clip(x.why || '', 200) + '\n   ➜ ' + clip(x.action, 300)
                    + '\n   [▶ 交給 NOVA](#nidea:go:' + id + ')　[✏️ 改一下](#nidea:ed:' + id + ')　[✖ 不用](#nidea:no:' + id + ')');
            });
            saveL(L);
            var used = {}; ideas.forEach(function (x) { (x.cand_ids || []).forEach(function (k) { used[k] = 1; }); });
            var ca = cands(); ca.forEach(function (x) { if (used[x.id]) x.used = Date.now(); }); saveC(ca);
            if (W.NovaNotify && W.NovaNotify.post) W.NovaNotify.post({ source: 'system', title: '💡 NOVA 的主動建議（' + (now.getMonth() + 1) + '/' + now.getDate() + '）', body: lines.join('\n\n'), osBody: ideas.map(function (x) { return x.title; }).join('、').slice(0, 180), threadTitle: '💡 主動建議' });
            try { if (W.NovaApprovals) W.NovaApprovals.log({ source: 'ideas', what: '提出 ' + ideas.length + ' 條主動建議', result: '已放進 📮 NOVA 通知', detail: ideas.map(function (x) { return x.title; }).join('、') }); } catch (e) { /* */ }
            renderSettings();
            return { ok: true, n: ideas.length };
        } catch (e) {
            var msg = String((e && e.message) || e);
            lsSet(K_LAST, { at: Date.now(), day: W.NovaProactiveBudget ? W.NovaProactiveBudget._dayKey(now) : '', err: clip(msg, 200), budget: !!(e && e.budget), manual: !!manual });
            if (manual) toast('💡 ' + clip(msg, 80));
            renderSettings();
            return { ok: false, err: msg };
        } finally { BUSY = false; }
    }
    function due(now) {
        var c = cfg(); if (!c.on) return false;
        now = now || new Date();
        if (c.days.indexOf(String(now.getDay())) < 0) return false;
        var hm = c.time.split(':'), at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +hm[0], +hm[1]);
        if (now < at) return false;
        var last = lsJ(K_LAST, {}), P = W.NovaProactiveBudget, dk = P ? P._dayKey(now) : '';
        if (last && last.day === dk && !last.manual) return false;
        if (last && last.day === dk && last.err && !last.budget && Date.now() - last.at < 3600000) return false;
        if (last && last.day === dk && last.budget) return false;
        if (P && P.inQuiet(now)) return false;
        try { if (PS() && PS().ideasDoneElsewhere && PS().ideasDoneElsewhere(dk)) return false; } catch (e) { /* 另一台今天已經產生過 */ }
        return true;
    }
    function tick() { try { if (due()) run(false); } catch (e) { /* */ } }

    /* ── 按建議 ── */
    function findIdea(id) { return list().filter(function (x) { return x.id === id; })[0]; }
    function setSt(id, st) { var a = list(); a.forEach(function (x) { if (x.id === id) { x.st = st; x.upd = Date.now(); x.by = me().name; } }); saveL(a); }
    function fb(x, v) { var a = feedback(); a.push({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), title: x.title, v: v, dev: me().id }); lsSet(K_FB, a.slice(-60)); psTouch(); }
    async function act(id, how, text) {
        var x = findIdea(id);
        if (!x) { toast('找不到這條建議'); return false; }
        if (x.st !== 'new' && how !== 'edit-open') { toast('這條建議已經處理過了'); return false; }
        var A = W.NovaApprovals;
        if (how === 'no') { setSt(id, 'no'); fb(x, 'no'); if (A) A.log({ source: 'ideas', what: x.title, result: '你說不用' }); toast('好，之後少提這類'); return true; }
        if (how === 'edit-open') { openEdit(x); return true; }
        var action = String(text || x.action).trim(); if (!action) return false;
        setSt(id, how === 'edit' ? 'edit' : 'go'); fb(x, how === 'edit' ? 'edit' : 'go');
        if (x.risk === 'outbound' && A) {
            A.request({ source: 'ideas', title: x.title, detail: action, kind: 'payload', payload: { type: 'desk', text: action }, os: false });
            toast('🗳 這件事會對外，已放進「等你決定」，允許後才做');
            return true;
        }
        if (A) A.log({ source: 'ideas', what: x.title, result: '你交給 NOVA 做', detail: action });
        if (W.NovaDesk && W.NovaDesk.handle) { W.NovaDesk.handle(action, { from: 'desk' }); return true; }
        toast('通知對話交辦沒有載入'); return false;
    }
    function openEdit(x) {
        var old = document.getElementById('nova-idea-edit'); if (old) old.remove();
        var ov = document.createElement('div'); ov.id = 'nova-idea-edit';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483340;background:rgba(2,6,23,.6);display:flex;align-items:flex-end;justify-content:center';
        var c = document.createElement('div');
        c.style.cssText = 'width:100%;max-width:560px;background:var(--nv-card,#0f172a);color:inherit;border:1px solid var(--nv-line,#334155);border-bottom:none;border-radius:16px 16px 0 0;padding:14px';
        var h = document.createElement('div'); h.style.cssText = 'font-weight:600;margin-bottom:6px'; h.textContent = '✏️ ' + x.title;
        var ta = document.createElement('textarea'); ta.value = x.action; ta.rows = 4;
        ta.style.cssText = 'width:100%;background:var(--nv-input,#020617);color:inherit;border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;font-size:14px';
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:8px';
        var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = '▶ 交給 NOVA'; ok.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:none;background:#0284c7;color:#fff';
        var no = document.createElement('button'); no.type = 'button'; no.textContent = '取消'; no.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit';
        ok.onclick = function () { var v = ta.value.trim(); ov.remove(); if (v) act(x.id, 'edit', v); };
        no.onclick = function () { ov.remove(); };
        row.append(no, ok); c.append(h, ta, row); ov.appendChild(c); document.body.appendChild(ov);
        setTimeout(function () { try { ta.focus(); } catch (e) { /* */ } }, 50);
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nidea:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nidea:(go|ed|no):(\w+)$/); if (!m) return;
        act(m[2], m[1] === 'ed' ? 'edit-open' : m[1]);
    }, true);

    /* ── 設定卡片 ── */
    var SL = { 'new': '🆕', go: '▶ 已交給 NOVA', edit: '✏️ 改過後交給 NOVA', no: '✖ 不用' };
    function recentHtml() {   // 跨裝置：最近的建議（含另一台產生的），還沒處理的可以直接在這裡按
        var L = list().slice(-8).reverse(); if (!L.length) return '';
        var my = me().id, B = 'padding:3px 8px;border-radius:8px;font-size:11px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;cursor:pointer';
        return '<div style="font-size:12px;font-weight:600;margin-top:10px">最近的建議</div>' + L.map(function (x) {
            return '<div style="border:1px solid var(--nv-line,#334155);border-radius:8px;padding:6px;margin:4px 0;font-size:12px"><b>' + esc(x.title) + '</b>'
                + ' <span style="font-size:10px;opacity:.65">' + esc(md(x.at)) + (x.dev && x.dev !== my && x.devName ? '・' + esc(x.devName) : '') + '</span>'
                + (x.st === 'new' ? '<div style="display:flex;gap:6px;margin-top:4px"><a href="#nidea:go:' + esc(x.id) + '" style="' + B + ';text-decoration:none">▶ 交給 NOVA</a>'
                    + '<a href="#nidea:ed:' + esc(x.id) + '" style="' + B + ';text-decoration:none">✏️ 改一下</a><a href="#nidea:no:' + esc(x.id) + '" style="' + B + ';text-decoration:none">✖ 不用</a></div>'
                    : '<div style="font-size:11px;opacity:.75;margin-top:2px">' + esc(SL[x.st] || x.st) + (x.by ? '（' + esc(x.by) + '）' : '') + '</div>') + '</div>';
        }).join('');
    }
    function renderSettings() {
        var box = document.getElementById('nova-ideas-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return;
        var c = cfg(), cs = cands(), last = lsJ(K_LAST, null), L = list();
        var IN = 'background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:4px 6px;font-size:12px;color:inherit';
        var DN = ['日', '一', '二', '三', '四', '五', '六'];
        var stat = { go: 0, edit: 0, no: 0 }; L.forEach(function (x) { if (stat[x.st] != null) stat[x.st]++; });
        box.innerHTML = '<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" id="ni-on"' + (c.on ? ' checked' : '') + ' style="width:18px;height:18px"> 每天主動提出建議（放進 📮 NOVA 通知）</label>'
            + '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;margin-top:6px">時間 <input id="ni-time" type="time" value="' + esc(c.time) + '" style="' + IN + '">'
            + ' 最多 <select id="ni-max" style="' + IN + '">' + [1, 2, 3, 4, 5].map(function (n) { return '<option' + (n === c.max ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select> 條</div>'
            + '<div style="display:flex;gap:4px;margin-top:6px">' + DN.map(function (d, i) { var onD = c.days.indexOf(String(i)) >= 0; return '<button type="button" data-nd="' + i + '" style="width:30px;height:28px;border-radius:8px;font-size:12px;border:1px solid var(--nv-line,#334155);' + (onD ? 'background:#0284c7;color:#fff' : 'background:transparent;color:inherit;opacity:.6') + '">' + d + '</button>'; }).join('') + '</div>'
            + '<div style="font-size:11px;opacity:.75;margin-top:6px">' + (last ? '上次：' + md(last.at) + (last.err ? '　⚠️ ' + esc(last.err) : '　提出 ' + (last.n || 0) + ' 條' + (last.tokens ? '（' + last.tokens + ' tokens）' : '')) : '還沒跑過') + '｜採用 ' + (stat.go + stat.edit) + '、不用 ' + stat.no + '</div>'
            + '<button type="button" id="ni-run" style="margin-top:6px;padding:6px 12px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-size:12px">💡 現在產生建議</button>'
            + recentHtml()
            + '<hr style="border:none;border-top:1px solid var(--nv-line,#334155);margin:10px 0">'
            + '<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" id="ni-cap"' + (c.capture ? ' checked' : '') + ' style="width:18px;height:18px"> 提過一次就記下（你說「想要／打算／改天…」時記成候選）</label>'
            + '<div style="font-size:11px;opacity:.7;margin:4px 0">只用規則比對、不花 token；私密對話不記。目前 ' + cs.length + ' 筆（留 30 天）：</div>'
            + (cs.length ? cs.slice().reverse().slice(0, 30).map(function (x) {
                return '<div style="display:flex;gap:6px;align-items:flex-start;font-size:12px;margin:3px 0"><span style="flex:1">' + (x.used ? '✔️ ' : '・') + esc(x.text) + ' <span style="opacity:.55">' + md(x.at) + '</span></span><button type="button" data-ncdel="' + esc(x.id) + '" style="background:none;border:none;color:#f87171;font-size:14px">×</button></div>';
            }).join('') : '<div style="font-size:12px;opacity:.6">（還沒有）</div>');
        var g = function (id) { return box.querySelector('#' + id); };
        g('ni-on').onchange = function () { lsSet('nova_ideas_on', this.checked ? '1' : '0'); };
        g('ni-cap').onchange = function () { lsSet('nova_ideas_capture', this.checked ? '1' : '0'); };
        g('ni-time').onchange = function () { if (/^\d{1,2}:\d{2}$/.test(this.value)) lsSet('nova_ideas_time', this.value); };
        g('ni-max').onchange = function () { lsSet('nova_ideas_max', this.value); };
        g('ni-run').onclick = function () { this.disabled = true; this.textContent = '⏳ 產生中…'; run(true); };
        Array.prototype.forEach.call(box.querySelectorAll('[data-nd]'), function (b) { b.onclick = function () { var d = b.getAttribute('data-nd'), s = cfg().days; s = s.indexOf(d) >= 0 ? s.replace(d, '') : s + d; lsSet('nova_ideas_days', s.split('').sort().join('')); renderSettings(); }; });
        Array.prototype.forEach.call(box.querySelectorAll('[data-ncdel]'), function (b) { b.onclick = function () { var id = b.getAttribute('data-ncdel'); saveC(cands().filter(function (x) { return x.id !== id; })); renderSettings(); }; });
    }
    function mount() {
        if (document.getElementById('nova-ideas-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-ideas') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-ideas-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }
    W.NovaIdeas = { VERSION: VERSION, cands: cands, capture: capture, run: run, act: act, list: list, renderSettings: renderSettings, mount: mount, due: due, _t: { wants: wants, buildPrompt: buildPrompt, hookAdd: hookAdd } };
    var n = 0, hk = false; (function boot() { hk = hk || hookAdd(); var m = mount(); if ((m && hk) || ++n > 80) return; setTimeout(boot, 500); })();
    setTimeout(tick, 15000);
    setInterval(tick, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(tick, 3000); });
})(window);
