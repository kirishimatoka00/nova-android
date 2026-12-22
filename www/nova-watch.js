/* ═══════════════════════════════════════════════════════════
   nova-watch.js（Android）— ⚡ 主動觸發：收到 email、排程快到、記憶裡的日子 → NOVA 主動回應
   目前版本：v1.1.0-android.1（對標桌面 nova-triggers.js v1.0.0）
   最後更新：2026-12-22

   版本紀錄（只記這個檔案自己的變更）：
   v1.1.0-android.1 (2026-12-22) App v2.6.218。使用者要求「與 nova-desktop 類似的設計對齊」：桌面同一天也做了這個功能（nova-triggers.js v1.0.0「⚡ 主動觸發」），
            這個檔改成照桌面的設計重寫（v1.0.0-android.1 的設定與紀錄不沿用，第一次開啟一樣會把現有的未讀信當作看過）：
            ① 一個總開關「開啟主動觸發」（預設關）＋三種來源各自勾選；設定存 nova_trg_cfg（欄位與桌面相同：on、mail、mailScope、mailAct、sched、lead、schedTodos、
               mem、memTime、memDays、memCtx、max、tgHigh）。
            ② 📧 信件：每 3 分鐘看一次 Gmail 最近 2 天的未讀信（只處理 12 小時內進來的）；範圍「AI 判斷重要的信／所有新信」；
               回應「只整理重點／重點＋建議下一步／重點＋建議＋回覆草稿」；依重要度 🔴🟠⚪ 排序；一次最多 8 封，其餘分批。
            ③ 📅 排程：Google 行事曆的行程（全天行程不觸發）＋（可勾）排程管理有時間的待辦，開始前 N 分鐘（5～240，預設 30）主動整理要準備的事、相關信件與記憶、建議 NOVA 先做的事。
            ④ 🧠 記憶：每天一次（預設 09:00 之後）讀長期記憶與個人檔案，找出接下來 N 天（1／3／7／14／30，預設 7）的生日、紀念日、到期、繳費、約定、說好要做的事；
               同一件事 30 天內不重複。「回應信件和行程時參考記憶」（預設開）會帶入名稱有出現在內容裡的記憶。
            ⑤ 回應放進「📮 NOVA 通知」，每項附「▶ 交給 NOVA／✏️ 改一下／✖ 不用」；對外的（寄信、回覆、通知別人）先放「🗳 等你決定」；重要度高的信可另外推 Telegram（預設關）。
               不會自己回信或改資料（v1.0.0-android.1 的「只讀的直接做」拿掉，跟桌面一樣一律要你按）。
            ⑥ 每天最多觸發次數（預設 12）、主動 NOVA 總開關、安靜時段、資料保管上鎖時不跑；用量記在「⚡ 主動觸發」（nova-pbudget.js v1.0.5-android.1，預設 40,000 tokens）。
            【跟桌面的差異】手機沒有 Outlook 與信件提醒規則：信件只看 Gmail（要「Gmail 唯讀」授權）、範圍沒有「符合信件提醒規則」；行程只看 Google 行事曆（要「行事曆」授權）；
              記憶直接讀手機的一般記憶（不含私密記憶）；只有 App 開著（在前景）時才檢查，回到前景時立刻看一次。
              手機另有「📍 情境觸發」（nova-triggers.js：到家、充電、Wi-Fi、手機行事曆），名稱沿用，所以這個檔叫 nova-watch.js、對外叫 NovaWatch。
   v1.0.0-android.1 (2026-12-22) App v2.6.217。新檔「📡 主動回應」（三個來源各自開關、回應方式可選問我或只讀的直接做）。已由 v1.1.0-android.1 取代。
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaWatch) return;
    var VERSION = '1.1.0-android.1';
    var K_CFG = 'nova_trg_cfg', K_SEEN = 'nova_trg_seen', K_EV = 'nova_trg_evseen', K_MEM = 'nova_trg_memseen', K_ITEMS = 'nova_trg_items', K_STAT = 'nova_trg_stat';
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var md = function (ms) { var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var P = function () { return W.NovaProactiveBudget || null; };
    var A = function () { return W.NovaApprovals || null; };
    var lvLocked = function () { try { var lv = W.NovaLocalVault; return !!(lv && lv.active && lv.active() && !lv.isReady()); } catch (e) { return false; } };
    var dayKey = function (d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

    /* ── 設定 ── */
    var DEF = { on: false, mail: true, mailScope: 'important', mailAct: 'suggest', sched: true, lead: 30, schedTodos: true, mem: true, memTime: '09:00', memDays: 7, memCtx: true, max: 12, tgHigh: false };
    function cfg() {
        var c = Object.assign({}, DEF, lsJ(K_CFG, {}) || {});
        if (!/^(important|all)$/.test(c.mailScope)) c.mailScope = 'important';   // 手機沒有信件提醒規則
        if (!/^(notify|suggest|draft)$/.test(c.mailAct)) c.mailAct = 'suggest';
        c.lead = Math.min(240, Math.max(5, parseInt(c.lead, 10) || 30));
        c.memDays = Math.min(30, Math.max(1, parseInt(c.memDays, 10) || 7));
        c.max = Math.min(50, Math.max(1, parseInt(c.max, 10) || 12));
        if (!/^\d{1,2}:\d{2}$/.test(c.memTime)) c.memTime = '09:00';
        return c;
    }
    function setCfg(patch) {
        var was = cfg(), c = Object.assign(cfg(), patch || {});
        lsSet(K_CFG, c);
        if (c.on && c.mail && (!was.on || !was.mail)) primeMail();   // 剛打開：現有的未讀信當作看過
        renderSettings();
        return c;
    }
    function stat() { var s = lsJ(K_STAT, {}) || {}; if (s.day !== dayKey()) s = { day: dayKey(), n: 0, mailAt: s.mailAt || 0, memDay: s.memDay || '', last: s.last || null }; return s; }
    function saveStat(s) { lsSet(K_STAT, s); }
    function seenMap(k) { var m = lsJ(k, {}) || {}; return typeof m === 'object' ? m : {}; }
    function saveSeen(k, m, days) { var lim = Date.now() - (days || 30) * 86400000, o = {}; Object.keys(m).forEach(function (x) { if (m[x] > lim) o[x] = m[x]; }); var ks = Object.keys(o); if (ks.length > 3000) ks.sort(function (a, b) { return o[a] - o[b]; }).slice(0, ks.length - 3000).forEach(function (x) { delete o[x]; }); lsSet(k, o); }

    /* ── 來源：信件與行程 ── */
    function G() { return W.NovaGoogle; }
    function gOk(sc) { var g = G(); return !!(g && g._connected && g._connected() && g._has && g._has(sc)); }
    function hdr(m, n) { var h = ((m.payload && m.payload.headers) || []).filter(function (x) { return String(x.name).toLowerCase() === n.toLowerCase(); })[0]; return h ? h.value : ''; }
    function unent(t) { return String(t || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
    var SRCCACHE = { at: 0, mails: [], events: [] };
    async function sources(force) {   // 手機：Gmail 未讀信＋Google 行事曆（2.5 分鐘內讀過就用快取；force＝重讀）
        if (!force && Date.now() - SRCCACHE.at < 2.5 * 60000) return SRCCACHE;
        var mails = [], events = [], jobs = [], g = G();
        if (gOk('gmail') && g.gmailList) jobs.push(g.gmailList('in:inbox is:unread newer_than:2d', 40).then(function (list) {
            (list || []).forEach(function (m) {
                if (!m || !m.id) return;
                var f = hdr(m, 'From'), mm = f.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>/);
                mails.push({ id: 'g:' + m.id, rid: m.id, src: 'gmail', from: mm ? mm[1].trim() : f, from_addr: mm ? mm[2] : '', subject: hdr(m, 'Subject'),
                    received: m.internalDate ? new Date(+m.internalDate).toISOString() : hdr(m, 'Date'), snippet: unent(m.snippet), important: (m.labelIds || []).indexOf('IMPORTANT') >= 0 });
            });
        }).catch(function () { /* 沒授權或網路問題：略過 */ }));
        if (gOk('calendar') && g.calendarList) jobs.push(g.calendarList('week').then(function (list) {
            var lim = Date.now() + 48 * 3600000;
            (list || []).forEach(function (e) {
                var allDay = /^\d{4}-\d{2}-\d{2}$/.test(String(e.start || '')), t = new Date(e.start).getTime();
                if (!allDay && isFinite(t) && t > lim) return;
                events.push({ id: e.id, summary: e.summary, start: e.start, end: e.end, location: e.location || '', all_day: allDay, src: 'google' });
            });
        }).catch(function () { /* */ }));
        await Promise.all(jobs);
        SRCCACHE = { at: Date.now(), mails: mails, events: events, from: 'self' };
        return SRCCACHE;
    }
    function ruleHits() { return []; }   // 手機沒有信件提醒規則
    function todosSoon(now, leadMs) {
        try {
            var D = W.NovaDigest, list = (W.appState && W.appState.todos) || [];
            var fr = D && D._t && D._t.recalcTodos ? D._t.recalcTodos(list, now) : list.filter(function (t) { return t && !t.done && t.alertTime; }).map(function (t) { return { id: t.id, text: t.text, due_ms: new Date(t.alertTime).getTime() }; });
            return fr.filter(function (t) { return t && t.due_ms && !t.overdue && t.due_ms > now.getTime() && t.due_ms - now.getTime() <= leadMs; })
                .map(function (t) { return { key: 'todo|' + (t.id || t.text) + '|' + t.due_ms, kind: 'todo', title: clip(t.text, 200), startMs: t.due_ms }; });
        } catch (e) { return []; }
    }

    /* ── 來源：記憶 ── */
    var MEM = { at: 0, facts: [] };
    async function memFacts() {   // 手機：直接讀一般記憶（不含私密記憶）
        if (Date.now() - MEM.at < 30 * 60000 && MEM.facts.length) return MEM.facts;
        try {
            var M = W.NovaMemory; if (!M || !M._getAll) return MEM.facts;
            var core = await M._getAll('core');
            MEM = { at: Date.now(), facts: (core || []).filter(function (x) { return x && x.fact && !(x.x && x.x.archived); }).map(function (x) { return { entity: String(x.entity || ''), fact: String(x.fact || '') }; }) };
        } catch (e) { /* 用上次的 */ }
        return MEM.facts;
    }
    function profile() { return clip(ls('nova_mem_user_profile', ''), 1500); }
    async function memFor(text) {   // 跟這段內容有關的記憶：記憶的實體名稱出現在內容裡
        if (!cfg().memCtx) return '';
        var facts = await memFacts(), t = String(text || '').toLowerCase(), out = [];
        facts.forEach(function (f) { var e = f.entity.toLowerCase(); if (e.length >= 2 && t.indexOf(e) >= 0) out.push('・' + f.entity + '：' + clip(f.fact.replace(/\s+/g, ' '), 300)); });
        var p = profile();
        return (p ? '【使用者個人檔案】\n' + p + '\n' : '') + (out.length ? '【相關記憶】\n' + out.slice(0, 15).join('\n') : '');
    }

    /* ── 共用：模型、發通知、次數 ── */
    function canFire(manual) {
        if (lvLocked()) return '資料保管還沒解鎖';
        var p = P(); if (!p) return 'nova-pbudget.js 沒有載入';
        if (!manual && !p.on()) return '主動 NOVA 總開關是關的';
        if (!manual && p.inQuiet()) return '安靜時段';
        if (!manual && stat().n >= cfg().max) return '今天的觸發次數已到上限（' + cfg().max + ' 次）';
        return '';
    }
    function nowStr(d) { d = d || new Date(); return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ['日', '一', '二', '三', '四', '五', '六'][d.getDay()] + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    function items() { var a = lsJ(K_ITEMS, []); return Array.isArray(a) ? a : []; }
    function saveItems(a) { lsSet(K_ITEMS, a.slice(-100)); }
    function risk(r) { return /^(read|write|outbound)$/.test(r) ? r : 'write'; }
    function post(kind, title, blocks, important, osBody) {
        // blocks: [{title, body, suggest, risk}]，每個 suggest 變成一個可以按的項目
        var L = items(), lines = [], c = cfg();
        blocks.forEach(function (b, i) {
            var s = '';
            if (b.title) s += '**' + b.title + '**\n';
            if (b.body) s += b.body + '\n';
            if (b.suggest) {
                var id = 't' + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 4);
                L.push({ id: id, at: Date.now(), kind: kind, title: clip(b.title || title, 120), action: clip(b.suggest, 1500), risk: risk(b.risk), st: 'new', upd: Date.now() });
                s += '➜ ' + clip(b.suggest, 600).replace(/\n/g, '\n   ') + (risk(b.risk) === 'outbound' ? '（對外，會先問你）' : '')
                    + '\n[▶ 交給 NOVA](#ntrg:go:' + id + ')　[✏️ 改一下](#ntrg:ed:' + id + ')　[✖ 不用](#ntrg:no:' + id + ')';
            }
            lines.push(s.trim());
        });
        saveItems(L);
        var s = stat(); s.n++; s.last = { at: Date.now(), kind: kind, title: clip(title, 80) }; saveStat(s);
        try { if (W.NovaNotify && W.NovaNotify.post) W.NovaNotify.post({ source: 'system', title: title, body: lines.join('\n\n'), osBody: osBody || '', tg: !!(important && c.tgHigh), threadTitle: title }); } catch (e) { /* */ }
        try { if (A()) A().log({ source: 'watch', what: title, result: '已放進 📮 NOVA 通知', detail: blocks.map(function (b) { return b.title || ''; }).join('、') }); } catch (e) { /* */ }
        renderSettings();
    }

    /* ── 📧 信件 ── */
    var MAIL_SCOPE = { important: 'AI 判斷重要的信', all: '所有新信' };
    var MAIL_ACT = { notify: '只整理重點', suggest: '重點＋建議下一步', draft: '重點＋建議＋回覆草稿' };
    function mailText(m) { return (m.important ? '（Gmail 標為重要）\n' : '') + '寄件人：' + (m.from || '') + (m.from_addr ? ' <' + m.from_addr + '>' : '') + '\n主旨：' + (m.subject || '') + '\n時間：' + String(m.received || '').replace('T', ' ').slice(0, 16) + '\n內容（摘要）：' + clip(String(m.body || m.snippet || m.preview || '').replace(/\s+/g, ' '), 1500); }
    async function primeMail() {   // 剛開啟：目前的未讀信全部當作看過
        try { var src = await sources(true), m = seenMap(K_SEEN); src.mails.forEach(function (x) { if (!m[x.id]) m[x.id] = Date.now(); }); saveSeen(K_SEEN, m); } catch (e) { /* */ }
    }
    async function runMail(manual) {
        var c = cfg(), why = canFire(manual); if (why) return { skipped: why };
        var src = await sources(manual), seen = seenMap(K_SEEN), lim = Date.now() - 12 * 3600000;
        var fresh = src.mails.filter(function (m) { if (!m || !m.id || seen[m.id]) return false; var t = new Date(m.received || 0).getTime(); return !t || t > lim; });
        if (!fresh.length) return { n: 0 };
        var hits = {}; if (c.mailScope === 'rules') { ruleHits(fresh).forEach(function (h) { hits[h.mail.id] = h.rules; }); }
        var todo = c.mailScope === 'rules' ? fresh.filter(function (m) { return hits[m.id]; }) : fresh;
        var mark = function (list) { list.forEach(function (m) { seen[m.id] = Date.now(); }); saveSeen(K_SEEN, seen); };
        mark(fresh.filter(function (m) { return todo.indexOf(m) < 0; }));   // 不在範圍內的直接當看過
        if (!todo.length) return { n: 0 };
        var batch = todo.slice(0, 8), n = 0;
        var ctx = await memFor(batch.map(function (m) { return (m.from || '') + ' ' + (m.subject || '') + ' ' + (m.body || m.snippet || ''); }).join('\n'));
        var ev = (src.events || []).slice(0, 15).map(function (e) { return String(e.start || '').replace('T', ' ').slice(0, 16) + ' ' + (e.summary || ''); }).join('\n');
        var prompt = '你是使用者的私人助理 NOVA（手機 App）。下面是剛收到的未讀信件，請判斷每封信需不需要主動提醒使用者，並給出有幫助的回應。\n'
            + '現在：' + nowStr() + '（台灣）\n'
            + '規則：\n- importance：high＝今天就要處理（期限、付款、主管或客戶的要求、異常、安全問題）；medium＝這幾天要看；low＝廣告、電子報、通知類。\n'
            + (c.mailScope === 'important' ? '- 只有 high 或 medium 的信 act=true，low 的 act=false。\n' : '- 每封都 act=true（使用者要求這些信都要回應），但照實標 importance。\n')
            + '- summary：一兩句說重點（金額、期限、對方要什麼），不要照抄主旨。\n'
            + (c.mailAct === 'notify' ? '- suggest 一律給空字串。\n' : '- suggest：NOVA 可以幫忙的下一步，一句話、以「請」開頭、可以直接交給 NOVA 執行（例如：請把繳款期限 12/30 加進排程、請整理附件重點、請查一下這個物流單號）；沒有就空字串。\n')
            + (c.mailAct === 'draft' ? '- 需要回覆的信，在 draft 寫一份得體的回覆草稿（繁體中文或照來信語言），suggest 寫成「請用以下草稿回覆這封信（寄件人、主旨）：…」並把草稿放進去，risk 設 "outbound"；不需要回覆的 draft 給空字串。\n' : '')
            + '- risk：只讀或整理＝"read"；會改資料（加排程、改行程）＝"write"；會寄出、回覆、通知別人＝"outbound"。\n'
            + '- 參考相關記憶與行程（例如對方是誰、跟哪個專案有關、會不會跟行程衝突），但不要編造。用繁體中文（台灣）。\n'
            + '只回 JSON：{"items":[{"id":"信件 id","act":true,"importance":"high|medium|low","title":"短標題","summary":"…","suggest":"請…","risk":"read|write|outbound","draft":"…"}]}\n\n'
            + (ctx ? ctx + '\n\n' : '') + (ev ? '【接下來 48 小時行程】\n' + ev + '\n\n' : '')
            + '【信件】\n' + batch.map(function (m) { return '[' + m.id + ']' + (hits[m.id] ? '（符合規則：' + hits[m.id].join('、') + '）' : '') + '\n' + mailText(m); }).join('\n\n');
        var r;
        try { r = await P().llm(prompt, { feature: 'watch', json: true, maxOut: 3000, manual: !!manual }); }
        catch (e) { if (e && e.budget) mark(batch); return { err: String((e && e.message) || e) }; }   // 用量到上限：這批當作看過，不要一直重試
        mark(batch);
        var out = (r.data && Array.isArray(r.data.items) ? r.data.items : []).filter(function (x) { return x && x.act !== false; });
        var byId = {}; batch.forEach(function (m) { byId[m.id] = m; });
        var RK = { high: 3, medium: 2, low: 1 };
        out.sort(function (a, b) { return (RK[b.importance] || 0) - (RK[a.importance] || 0); });
        if (!out.length) return { n: 0 };
        var blocks = out.map(function (x) {
            var m = byId[x.id] || {}, imp = x.importance === 'high' ? '🔴' : x.importance === 'medium' ? '🟠' : '⚪';
            var body = '<small>' + esc((m.src === 'gmail' ? 'Gmail・' : '') + (m.from || '') + '・' + (m.subject || '')) + '</small>\n' + clip(x.summary || '', 500)
                + (c.mailAct === 'draft' && x.draft ? '\n\n> ' + clip(x.draft, 1500).replace(/\n/g, '\n> ') : '');
            return { title: imp + ' ' + clip(x.title || m.subject || '新信件', 80), body: body, suggest: c.mailAct === 'notify' ? '' : (x.suggest || ''), risk: x.risk };
        });
        var high = out.some(function (x) { return x.importance === 'high'; });
        post('mail', '⚡ 主動觸發｜📧 新信件（' + out.length + ' 封）', blocks, high, out.map(function (x) { return x.title || ''; }).join('、'));
        n = out.length;
        if (todo.length > batch.length) setTimeout(function () { runMail(manual); }, 5000);   // 還有沒處理的，分批
        return { n: n };
    }

    /* ── 📅 排程 ── */
    async function runSched(manual) {
        var c = cfg(), why = canFire(manual); if (why) return { skipped: why };
        var now = new Date(), lead = c.lead * 60000, seen = seenMap(K_EV);
        var src = await sources(false);
        var evs = (src.events || []).filter(function (e) { return e && !e.all_day && e.start; }).map(function (e) {
            var s = new Date(e.start).getTime(); return { key: 'ev|' + (e.id || e.summary) + '|' + e.start, kind: 'event', title: e.summary || '(無標題)', startMs: s, location: e.location || '', src: e.src };
        }).filter(function (e) { return isFinite(e.startMs) && e.startMs > now.getTime() && e.startMs - now.getTime() <= lead; });
        if (c.schedTodos) evs = evs.concat(todosSoon(now, lead));
        evs = evs.filter(function (e) { return !seen[e.key]; });
        if (!evs.length) return { n: 0 };
        evs.forEach(function (e) { seen[e.key] = Date.now(); }); saveSeen(K_EV, seen, 7);
        var mails = (src.mails || []).slice(0, 30).map(function (m) { return '- ' + (m.from || '') + '・' + (m.subject || '') + '（' + String(m.received || '').slice(5, 16).replace('T', ' ') + '）'; }).join('\n');
        var ctx = await memFor(evs.map(function (e) { return e.title + ' ' + e.location; }).join('\n'));
        var prompt = '你是使用者的私人助理 NOVA（手機 App）。下面的行程／待辦快開始了，請主動幫使用者準備。\n現在：' + nowStr(now) + '（台灣）\n'
            + '規則：\n- 每一項給：prep（要準備或注意的事，2～4 點，具體，沒有就寫一句提醒即可）、related（相關的未讀信件或記憶，一兩句，沒有就空字串）、'
            + 'suggest（NOVA 現在可以先幫忙做的事，一句話、以「請」開頭，例如「請整理和王經理最近的信件往來重點」「請查從公司到會議地點的交通時間」；沒有就空字串）、risk（read|write|outbound）。\n'
            + '- 不要編造行程裡沒有的資訊；用繁體中文（台灣）。\n只回 JSON：{"items":[{"key":"…","prep":"…","related":"…","suggest":"請…","risk":"read"}]}\n\n'
            + (ctx ? ctx + '\n\n' : '') + (mails ? '【目前的未讀信件】\n' + mails + '\n\n' : '')
            + '【快開始的事】\n' + evs.map(function (e) { return '[' + e.key + '] ' + (e.kind === 'todo' ? '待辦' : '行程') + '：' + e.title + '｜' + md(e.startMs) + '（' + Math.max(1, Math.round((e.startMs - now.getTime()) / 60000)) + ' 分鐘後）' + (e.location ? '｜地點：' + e.location : ''); }).join('\n');
        var r;
        try { r = await P().llm(prompt, { feature: 'watch', json: true, maxOut: 2048, manual: !!manual }); } catch (e) { return { err: String((e && e.message) || e) }; }
        var by = {}; ((r.data && r.data.items) || []).forEach(function (x) { if (x && x.key) by[x.key] = x; });
        var blocks = evs.map(function (e) {
            var x = by[e.key] || {};
            return { title: (e.kind === 'todo' ? '⏰ ' : '📅 ') + clip(e.title, 80) + '（' + md(e.startMs) + '，' + Math.max(1, Math.round((e.startMs - now.getTime()) / 60000)) + ' 分鐘後）',
                     body: (e.location ? '📍 ' + clip(e.location, 80) + '\n' : '') + clip(x.prep || '時間快到了。', 600) + (x.related ? '\n相關：' + clip(x.related, 300) : ''), suggest: x.suggest || '', risk: x.risk };
        });
        post('sched', '⚡ 主動觸發｜📅 快開始了（' + evs.length + ' 項）', blocks, false, evs.map(function (e) { return e.title; }).join('、'));
        return { n: evs.length };
    }

    /* ── 🧠 記憶 ── */
    function memDue(now) {
        var c = cfg(); if (!c.mem) return false;
        var hm = c.memTime.split(':'), at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +hm[0], +hm[1]);
        return now >= at && stat().memDay !== dayKey(now);
    }
    async function runMem(manual) {
        var c = cfg(), why = canFire(manual); if (why) return { skipped: why };
        var now = new Date(), s0 = stat(); s0.memDay = dayKey(now); saveStat(s0);   // 不論結果，今天只跑一次（手動除外）
        var facts = await memFacts(), p = profile();
        if (!facts.length && !p) return { n: 0, note: '記憶是空的（或引擎沒開）' };
        var seen = seenMap(K_MEM), body = facts.map(function (f) { return '・' + f.entity + '：' + f.fact.replace(/\s+/g, ' '); }).join('\n');
        if (body.length > 30000) body = body.slice(0, 30000) + '\n…（太長，後面省略）';
        var prompt = '你是使用者的私人助理 NOVA（手機 App）。請從使用者的長期記憶裡，找出「接下來 ' + c.memDays + ' 天內」值得主動提醒的事，並建議 NOVA 能幫忙做什麼。\n'
            + '今天：' + nowStr(now) + '（台灣）\n'
            + '要找的：生日、紀念日、到期日（證件、保險、合約、訂閱、保固）、繳費、約定、使用者說好要做的事、定期要做的事、跟日期有關的計畫；以及今天特別適合提的事。\n'
            + '規則：\n- 只根據記憶內容，日期要算對（每年的生日／紀念日算今年的日期）；不確定日期的不要硬湊。\n- 每項：key（穩定的識別字，例如「媽媽生日」）、when（YYYY-MM-DD）、title、why（一句話，引用記憶裡的依據）、'
            + 'suggest（NOVA 可以幫忙的事，一句話、以「請」開頭，例如「請幫我挑三個適合媽媽的生日禮物」「請把駕照到期換證加進排程」）、risk（read|write|outbound）。\n'
            + '- 沒有就回空陣列，不要湊數；最多 5 項。用繁體中文（台灣）。\n只回 JSON：{"items":[{"key":"…","when":"YYYY-MM-DD","title":"…","why":"…","suggest":"請…","risk":"read"}]}\n\n'
            + (p ? '【使用者個人檔案】\n' + p + '\n\n' : '') + '【長期記憶】\n' + body;
        var r;
        try { r = await P().llm(prompt, { feature: 'watch', json: true, maxOut: 2048, manual: !!manual }); } catch (e) { return { err: String((e && e.message) || e) }; }
        var lim = Date.now() - 30 * 86400000;
        var out = ((r.data && r.data.items) || []).filter(function (x) { return x && x.title && x.key && !(seen[x.key] > lim); }).slice(0, 5);
        if (!out.length) return { n: 0 };
        out.forEach(function (x) { seen[x.key] = Date.now(); }); saveSeen(K_MEM, seen, 40);
        var blocks = out.map(function (x) { return { title: '🧠 ' + clip(x.title, 80) + (x.when ? '（' + String(x.when).slice(5).replace('-', '/') + '）' : ''), body: clip(x.why || '', 400), suggest: x.suggest || '', risk: x.risk }; });
        post('mem', '⚡ 主動觸發｜🧠 記憶裡的日子（' + out.length + ' 件）', blocks, false, out.map(function (x) { return x.title; }).join('、'));
        return { n: out.length };
    }

    /* ── 排程器 ── */
    var BUSY = false;
    async function run(manual, only) {
        if (BUSY) return { skipped: 'busy' };
        var c = cfg(); if (!manual && !c.on) return { skipped: 'off' };
        BUSY = true; var res = {};
        try {
            var now = new Date(), s = stat();
            if ((only ? only === 'mail' : c.mail) && (manual || Date.now() - (s.mailAt || 0) >= 3 * 60000)) { s.mailAt = Date.now(); saveStat(s); res.mail = await runMail(manual); }
            if (only ? only === 'sched' : c.sched) res.sched = await runSched(manual);
            if ((only ? only === 'mem' : c.mem) && (manual || memDue(now))) res.mem = await runMem(manual);
        } catch (e) { res.err = String((e && e.message) || e); }
        finally { BUSY = false; }
        var st = stat(); st.lastRun = { at: Date.now(), res: res }; saveStat(st);
        renderSettings();
        return res;
    }

    /* ── 按「交給 NOVA／改一下／不用」 ── */
    function findItem(id) { return items().filter(function (x) { return x.id === id; })[0]; }
    function setSt(id, st) { var a = items(); a.forEach(function (x) { if (x.id === id) { x.st = st; x.upd = Date.now(); } }); saveItems(a); }
    function act(id, how, text) {
        var x = findItem(id);
        if (!x) { toast('找不到這一項'); return false; }
        if (x.st !== 'new' && how !== 'edit-open') { toast('這一項已經處理過了'); return false; }
        if (how === 'no') { setSt(id, 'no'); try { if (A()) A().log({ source: 'watch', what: x.title, result: '你說不用' }); } catch (e) { /* */ } toast('好'); renderSettings(); return true; }
        if (how === 'edit-open') { openEdit(x); return true; }
        var action = String(text || x.action).trim(); if (!action) return false;
        setSt(id, how === 'edit' ? 'edit' : 'go');
        if (x.risk === 'outbound' && A()) {
            A().request({ source: 'watch', title: x.title, detail: action, kind: 'payload', payload: { type: 'desk', text: action }, os: false });
            toast('🗳 這件事會對外，已放進「等你決定」，允許後才做'); renderSettings(); return true;
        }
        try { if (A()) A().log({ source: 'watch', what: x.title, result: '你交給 NOVA 做', detail: action }); } catch (e) { /* */ }
        renderSettings();
        if (W.NovaDesk && W.NovaDesk.handle) { W.NovaDesk.handle(action, { from: 'desk' }); return true; }
        toast('通知對話交辦沒有載入'); return false;
    }
    function openEdit(x) {
        var old = document.getElementById('nova-trg-edit'); if (old) old.remove();
        var ov = document.createElement('div'); ov.id = 'nova-trg-edit';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483340;background:rgba(2,6,23,.6);display:flex;align-items:flex-end;justify-content:center';
        var c = document.createElement('div');
        c.style.cssText = 'width:100%;max-width:620px;background:var(--nv-card,#0f172a);color:var(--nv-text,#e2e8f0);border:1px solid var(--nv-line,#334155);border-bottom:none;border-radius:16px 16px 0 0;padding:14px';
        var h = document.createElement('div'); h.style.cssText = 'font-weight:600;margin-bottom:6px'; h.textContent = '✏️ ' + x.title;
        var ta = document.createElement('textarea'); ta.value = x.action; ta.rows = 6;
        ta.style.cssText = 'width:100%;box-sizing:border-box;background:var(--nv-input,#020617);color:inherit;border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;font-size:14px';
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:8px';
        var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = '▶ 交給 NOVA'; ok.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:none;background:#0284c7;color:#fff';
        var no = document.createElement('button'); no.type = 'button'; no.textContent = '取消'; no.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit';
        ok.onclick = function () { var v = ta.value.trim(); ov.remove(); if (v) act(x.id, 'edit', v); };
        no.onclick = function () { ov.remove(); };
        row.append(no, ok); c.append(h, ta, row); ov.appendChild(c); document.body.appendChild(ov);
        setTimeout(function () { try { ta.focus(); } catch (e) { /* */ } }, 50);
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#ntrg:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#ntrg:(go|ed|no):(\w+)$/); if (!m) return;
        act(m[2], m[1] === 'ed' ? 'edit-open' : m[1]);
    }, true);

    /* ── 設定卡片 ── */
    var KL = { mail: '📧', sched: '📅', mem: '🧠' }, SL = { 'new': '🆕', go: '▶ 已交給 NOVA', edit: '✏️ 改過後交給 NOVA', no: '✖ 不用' };
    function resText(r) {
        if (!r) return ''; if (r.skipped) return '略過（' + r.skipped + '）'; if (r.err) return '⚠️ ' + clip(r.err, 80); if (r.note) return r.note;
        return r.n ? '觸發 ' + r.n + ' 項' : '沒有新的';
    }
    function renderSettings() {
        var box = document.getElementById('nova-watch-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return;
        var c = cfg(), s = stat(), L = items().slice(-8).reverse();
        var IN = 'background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:4px 6px;font-size:12px;color:inherit';
        var CK = function (id, on, label, sub) { return '<label style="display:flex;align-items:flex-start;gap:8px;font-size:13px;margin-top:8px"><input type="checkbox" data-k="' + id + '"' + (on ? ' checked' : '') + ' style="width:18px;height:18px;margin-top:1px;flex:none"><span>' + label + (sub ? '<br><span style="font-size:11px;opacity:.7">' + sub + '</span>' : '') + '</span></label>'; };
        var SEL = function (id, cur, map) { return '<select data-k="' + id + '" style="' + IN + '">' + Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join('') + '</select>'; };
        var SUB = 'margin:6px 0 0 26px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px';
        var lr = s.lastRun;
        box.innerHTML = CK('on', c.on, '<b>開啟主動觸發</b>', '有新信、行程快開始、記憶裡有快到的日子時，NOVA 主動整理並建議下一步，放進 📮 NOVA 通知。不會自己回信或改資料。')
            + '<div style="opacity:' + (c.on ? 1 : .55) + '">'
            + CK('mail', c.mail, '📧 收到 email 時', '每 3 分鐘看一次 Gmail 的新未讀信' + (gOk('gmail') ? '' : '（<span style="color:#f59e0b">要先在 Google 整合連接並勾「Gmail 唯讀」</span>）') + '。開啟時現有的未讀信當作看過，只處理之後進來的。')
            + '<div style="' + SUB + '">範圍 ' + SEL('mailScope', c.mailScope, MAIL_SCOPE) + ' 回應 ' + SEL('mailAct', c.mailAct, MAIL_ACT) + '</div>'
            + CK('sched', c.sched, '📅 排程快開始時', 'Google 行事曆的行程' + (gOk('calendar') ? '' : '（<span style="color:#f59e0b">要 Google「行事曆」授權</span>）') + '，開始前主動整理要準備的事、相關信件與記憶，並建議 NOVA 先幫忙的事（全天行程不觸發；手機行事曆請用「📍 情境觸發」）。')
            + '<div style="' + SUB + '">提前 <input type="number" min="5" max="240" step="5" data-k="lead" value="' + c.lead + '" style="' + IN + ';width:64px"> 分鐘'
            + '<label style="display:flex;align-items:center;gap:4px"><input type="checkbox" data-k="schedTodos"' + (c.schedTodos ? ' checked' : '') + '> 也包含排程管理有時間的待辦</label></div>'
            + CK('mem', c.mem, '🧠 記憶裡快到的日子', '每天一次，從記憶找出接下來幾天的生日、紀念日、到期、繳費、約定、說好要做的事，主動提醒並建議 NOVA 能幫忙的事；同一件事 30 天內不重複。')
            + '<div style="' + SUB + '">每天 <input type="time" data-k="memTime" value="' + esc(c.memTime) + '" style="' + IN + '"> 之後，看接下來 '
            + '<select data-k="memDays" style="' + IN + '">' + [1, 3, 7, 14, 30].map(function (n) { return '<option' + (n === c.memDays ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select> 天</div>'
            + CK('memCtx', c.memCtx, '回應信件和行程時參考記憶', '帶入跟內容有關的記憶（記憶的名稱有出現在信件／行程裡的）與個人檔案，讓建議更貼近你的情況。')
            + '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;margin-top:10px">每天最多觸發 <input type="number" min="1" max="50" data-k="max" value="' + c.max + '" style="' + IN + ';width:56px"> 次'
            + '<label style="display:flex;align-items:center;gap:4px;margin-left:8px"><input type="checkbox" data-k="tgHigh"' + (c.tgHigh ? ' checked' : '') + '> 重要度「高」的信另外推 Telegram</label></div>'
            + '<div style="font-size:11px;opacity:.7;margin-top:6px">只有 App 開著時才檢查（回到前景時馬上看一次）。也受「主動 NOVA 總開關與用量」的總開關、安靜時段與「⚡ 主動觸發」每天 token 上限限制（安靜時段進來的信，結束後補處理最近 12 小時內的）。</div>'
            + '<div style="font-size:11px;opacity:.75;margin-top:6px">今天已觸發 ' + s.n + ' 次' + (s.last ? '・最近：' + md(s.last.at) + ' ' + esc(KL[s.last.kind] || '') + ' ' + esc(s.last.title) : '')
            + (lr ? '<br>上次檢查 ' + md(lr.at) + '：' + ['mail', 'sched', 'mem'].filter(function (k) { return lr.res && lr.res[k]; }).map(function (k) { return KL[k] + ' ' + esc(resText(lr.res[k])); }).join('　') + (lr.res && lr.res.err ? '　⚠️ ' + esc(lr.res.err) : '') : '') + '</div>'
            + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'
            + '<button type="button" data-run="mail" style="padding:6px 10px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-size:12px">📧 現在檢查新信</button>'
            + '<button type="button" data-run="sched" style="padding:6px 10px;border-radius:8px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;font-size:12px">📅 檢查快開始的行程</button>'
            + '<button type="button" data-run="mem" style="padding:6px 10px;border-radius:8px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;font-size:12px">🧠 現在看記憶</button></div>'
            + '</div>'
            + (L.length ? '<div style="font-size:12px;font-weight:600;margin-top:12px">最近的主動回應</div>' + L.map(function (x) {
                var B = 'padding:3px 8px;border-radius:8px;font-size:11px;border:1px solid var(--nv-line,#334155);text-decoration:none;color:inherit';
                return '<div style="border:1px solid var(--nv-line,#334155);border-radius:8px;padding:6px;margin:4px 0;font-size:12px">' + esc(KL[x.kind] || '') + ' <b>' + esc(x.title) + '</b> <span style="font-size:10px;opacity:.65">' + md(x.at) + '</span>'
                    + '<div style="opacity:.8;margin-top:2px">' + esc(clip(x.action, 140)) + '</div>'
                    + (x.st === 'new' ? '<div style="display:flex;gap:6px;margin-top:4px"><a href="#ntrg:go:' + esc(x.id) + '" style="' + B + '">▶ 交給 NOVA</a><a href="#ntrg:ed:' + esc(x.id) + '" style="' + B + '">✏️ 改一下</a><a href="#ntrg:no:' + esc(x.id) + '" style="' + B + '">✖ 不用</a></div>'
                        : '<div style="font-size:11px;opacity:.75;margin-top:2px">' + esc(SL[x.st] || x.st) + '</div>') + '</div>';
            }).join('') : '');
        Array.prototype.forEach.call(box.querySelectorAll('[data-k]'), function (el) {
            el.onchange = function () {
                var k = el.getAttribute('data-k'), v = el.type === 'checkbox' ? el.checked : el.value, p = {}; p[k] = v;
                if (el.type !== 'checkbox') el.blur();
                setCfg(p);
            };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-run]'), function (b) {
            b.onclick = async function () {
                var k = b.getAttribute('data-run'); b.disabled = true; var t0 = b.textContent; b.textContent = '⏳ 檢查中…';
                if (k === 'mail' && !Object.keys(seenMap(K_SEEN)).length) await primeMail();
                var r = await run(true, k); b.disabled = false; b.textContent = t0;
                var x = r && r[k]; toast((KL[k] || '') + ' ' + (resText(x) || '完成') + (x && x.n ? '，看 📮 NOVA 通知' : ''));
            };
        });
    }
    function mount() {
        if (document.getElementById('nova-watch-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-watch') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-watch-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }
    W.NovaWatch = { VERSION: VERSION, cfg: cfg, setCfg: setCfg, run: run, items: items, act: act, renderSettings: renderSettings, mount: mount,
        _t: { sources: sources, runMail: runMail, runSched: runSched, runMem: runMem, memFor: memFor, primeMail: primeMail, stat: stat, MEM: function () { return MEM; } } };
    try { ['nova_watch_cfg', 'nova_watch_state', 'nova_watch_list', 'nova_watch_queue'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* v1.0.0-android.1 的舊資料 */ }
    var n = 0; (function boot() { if (mount() || ++n > 80) return; setTimeout(boot, 500); })();
    var tick = function () { if (cfg().on && !document.hidden) run(false); };   // 手機：只在前景檢查
    setTimeout(tick, 30000);
    setInterval(tick, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(tick, 3000); });
})(window);
