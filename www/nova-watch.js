/* ═══════════════════════════════════════════════════════════
   nova-watch.js（Android）— 📡 主動回應：收到新信、排程快到／過期、記憶有新的事 → NOVA 自己判斷要不要主動找你
   目前版本：v1.0.0-android.1
   最後更新：2026-12-22

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.0-android.1 (2026-12-22) App v2.6.217。新檔（使用者要求「增加設定選項，讓主動模式可以直接根據我收到的 email、我的排程、記憶內容來被觸發主動回應」）。
            【三個來源，各自一個開關（預設都關）】設定 › 主動與提醒 › 📡 主動回應（#nova-watch-box）：
              📧 新信件：每 N 分鐘（預設 15，可選 5／10／15／30／60）用 Google 授權看 Gmail，條件可改（預設 in:inbox is:unread category:primary newer_than:2d）。
                 第一次開啟只記下現有的信、不觸發（避免一次湧進一堆）；之後新來的信才算。需要「Gmail 唯讀」授權。
              📅 排程：排程管理的未完成事項（用每日提醒同一套重算，重複的會推到下一次）在到期前 N 分鐘（預設 30）觸發；可勾「過期還沒做也提」（過期 24 小時內、每項一次）。
                 手機行事曆的行程快開始請用「📍 情境觸發」，這裡只看排程管理。
              🧠 記憶：長期事實（一般記憶，不含私密記憶）新增或更新時觸發；可勾「記憶裡提到的日期快到了也提」（每天看一次，3 天內的日期，例如生日、截止日；同一件事一年提一次）。
                 第一次開啟只記下目前的時間點，之後的變動才算。
            【回應方式（每個來源各自選）】
              ・問我（預設）：在「📮 NOVA 通知」放一則「📡 NOVA 主動回應」，每件事附「▶ 交給 NOVA／✖ 略過」。
              ・直接做：只讀、整理類的事直接交給 NOVA（通知對話交辦 NovaDesk.handle）並在通知裡說一聲；會改資料的（write）照樣先問，
                會寄出、發佈、付款的（outbound）一律放進「🗳 等你決定」，你允許了才做。
            【怎麼判斷】同一輪收集到的事件（最多 12 件）合成一次模型呼叫（NovaProactiveBudget.llm，用量記在新的「📡 主動回應」項目，跟主動功能共用總開關、
              安靜時段、每天上限）：模型逐件判斷值不值得主動找你（例如信要回覆、有截止日、要準備資料），不值得的就不打擾。
              每天最多主動回應 N 次（預設 10）。安靜時段、用量到上限、資料保管上鎖時先不處理，事件留著等下一輪（排程類的過了時間就改走「過期」）。
            【什麼時候檢查】App 開著時每分鐘看一次（信件依你設的間隔）；App 回到前景時立刻看一次。App 完全關掉時不會檢查，下次打開會補。
              記憶一有變動（nova-memory-changed 事件）約 1 分鐘後檢查。設定卡片有「🔍 現在檢查一次」。
            【隱私】私密對話、私密記憶不會送出；信件只送寄件者、主旨、時間與 Gmail 摘要（最多 300 字）。
            【對外】NovaWatch = { VERSION, cfg, check, act, list, renderSettings, mount, _t }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaWatch) return;
    var VERSION = '1.0.0-android.1';
    var K_CFG = 'nova_watch_cfg', K_ST = 'nova_watch_state', K_L = 'nova_watch_list', K_Q = 'nova_watch_queue';
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var md = function (ms) { var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var lvLocked = function () { try { var lv = W.NovaLocalVault; return !!(lv && lv.active && lv.active() && !lv.isReady()); } catch (e) { return false; } };
    var P = function () { return W.NovaProactiveBudget; };
    var SRC = { mail: '📧 新信件', sched: '📅 排程', mem: '🧠 記憶' };
    var DEF_Q = 'in:inbox is:unread category:primary newer_than:2d';

    /* ── 設定 ── */
    function cfg() {
        var c = lsJ(K_CFG, {}) || {};
        var g = function (o, d) { o = o || {}; Object.keys(d).forEach(function (k) { if (o[k] === undefined) o[k] = d[k]; }); return o; };
        c.mail = g(c.mail, { on: false, every: 15, q: DEF_Q, mode: 'ask' });
        c.sched = g(c.sched, { on: false, before: 30, overdue: true, mode: 'ask' });
        c.mem = g(c.mem, { on: false, dates: true, mode: 'ask' });
        if (!(c.max >= 1)) c.max = 10;
        c.mail.every = [5, 10, 15, 30, 60].indexOf(+c.mail.every) >= 0 ? +c.mail.every : 15;
        c.sched.before = Math.min(1440, Math.max(5, +c.sched.before || 30));
        if (!String(c.mail.q || '').trim()) c.mail.q = DEF_Q;
        return c;
    }
    function setCfg(fn) { var c = cfg(); fn(c); lsSet(K_CFG, c); }
    function st() { var s = lsJ(K_ST, {}) || {}; s.mailSeen = Array.isArray(s.mailSeen) ? s.mailSeen : []; s.schedFired = s.schedFired || {}; s.memDates = s.memDates || {}; s.days = s.days || {}; s.last = s.last || {}; return s; }
    function saveSt(s) {
        s.mailSeen = s.mailSeen.slice(-400);
        var lim = Date.now() - 3 * 86400000; Object.keys(s.schedFired).forEach(function (k) { if (s.schedFired[k] < lim) delete s.schedFired[k]; });
        var yl = Date.now() - 400 * 86400000; Object.keys(s.memDates).forEach(function (k) { if (s.memDates[k] < yl) delete s.memDates[k]; });
        var dk = Object.keys(s.days).sort().slice(-7), d = {}; dk.forEach(function (k) { d[k] = s.days[k]; }); s.days = d;
        lsSet(K_ST, s);
    }
    function dayKey(d) { var p = P(); return p && p._dayKey ? p._dayKey(d || new Date()) : (d || new Date()).toISOString().slice(0, 10); }
    function queue() { var a = lsJ(K_Q, []); return Array.isArray(a) ? a : []; }
    function saveQ(a) { var lim = Date.now() - 2 * 86400000; lsSet(K_Q, a.filter(function (e) { return e && e.at > lim; }).slice(-40)); }
    function enqueue(evs) {
        if (!evs.length) return;
        var q = queue(), have = {}; q.forEach(function (e) { have[e.key] = 1; });
        evs.forEach(function (e) { if (!have[e.key]) { q.push(e); have[e.key] = 1; } });
        saveQ(q);
    }

    /* ── 來源 ① 信件 ── */
    function G() { return W.NovaGoogle; }
    function gmailReady() { var g = G(); return !!(g && g._connected && g._connected() && g._has && g._has('gmail') && g.gmailList); }
    function hdr(m, n) { var h = ((m.payload && m.payload.headers) || []).filter(function (x) { return String(x.name).toLowerCase() === n.toLowerCase(); })[0]; return h ? h.value : ''; }
    async function pollMail(force) {
        var c = cfg(), s = st();
        if (!c.mail.on) return { skipped: 'off' };
        if (!gmailReady()) { s.last.mail = { at: Date.now(), err: '沒有連接 Google 或沒有「Gmail 唯讀」授權（Google 整合 → 連接）' }; saveSt(s); return { skipped: 'nogmail' }; }
        if (!force && s.last.mail && s.last.mail.at && !s.last.mail.err && Date.now() - s.last.mail.at < c.mail.every * 60000 - 5000) return { skipped: 'wait' };
        var list;
        try { list = await G().gmailList(c.mail.q, 15); }
        catch (e) { s = st(); s.last.mail = { at: Date.now(), err: clip((e && e.message) || e, 120) }; saveSt(s); return { ok: false }; }
        s = st();
        var seen = {}; s.mailSeen.forEach(function (id) { seen[id] = 1; });
        var first = !s.mailBase, evs = [];
        (list || []).forEach(function (m) {
            if (!m || !m.id || seen[m.id]) return;
            s.mailSeen.push(m.id);
            if (first) return;
            evs.push({ key: 'mail:' + m.id, src: 'mail', at: Date.now(), ref: m.id,
                text: '寄件者：' + clip(hdr(m, 'From'), 120) + '\n主旨：' + clip(hdr(m, 'Subject') || '（無主旨）', 160) + '\n時間：' + clip(hdr(m, 'Date'), 60)
                    + ((m.labelIds || []).indexOf('IMPORTANT') >= 0 ? '\n（Gmail 標為重要）' : '') + '\n摘要：' + clip(String(m.snippet || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'), 300) });
        });
        s.mailBase = 1;
        s.last.mail = { at: Date.now(), n: evs.length, base: first };
        saveSt(s); enqueue(evs);
        return { ok: true, n: evs.length, base: first };
    }

    /* ── 來源 ② 排程 ── */
    function todos(now) {
        try {
            var list = (W.appState && W.appState.todos) || [], D = W.NovaDigest;
            if (D && D._t && D._t.recalcTodos) return D._t.recalcTodos(list, now);
            return list.filter(function (t) { return t && !t.done && !t.isAutoTask && !t.isAutoSearch; }).map(function (t) { var d = t.alertTime ? new Date(t.alertTime).getTime() : 0; return { id: t.id, text: t.text, due_ms: d || 0, overdue: !!(d && d < now.getTime()) }; });
        } catch (e) { return []; }
    }
    function scanSched() {
        var c = cfg(); if (!c.sched.on) return { skipped: 'off' };
        var now = new Date(), nm = now.getTime(), s = st(), evs = [], win = c.sched.before * 60000;
        todos(now).forEach(function (t) {
            if (!t || !t.due_ms || !t.text) return;
            var id = String(t.id != null ? t.id : t.text).slice(0, 60), k1 = 'soon:' + id + ':' + t.due_ms, k2 = 'over:' + id + ':' + t.due_ms;
            if (t.due_ms >= nm && t.due_ms - nm <= win && !s.schedFired[k1]) {
                s.schedFired[k1] = nm;
                evs.push({ key: 'sched:' + k1, src: 'sched', at: nm, text: '排程「' + clip(t.text, 160) + '」將在 ' + md(t.due_ms) + ' 到期（約 ' + Math.max(1, Math.round((t.due_ms - nm) / 60000)) + ' 分鐘後）' });
            } else if (c.sched.overdue && t.due_ms < nm && nm - t.due_ms <= 86400000 && !s.schedFired[k2] && !s.schedFired[k1]) {
                s.schedFired[k2] = nm;
                evs.push({ key: 'sched:' + k2, src: 'sched', at: nm, text: '排程「' + clip(t.text, 160) + '」原定 ' + md(t.due_ms) + '，已經過了還沒完成' });
            }
        });
        s.last.sched = { at: nm, n: evs.length };
        saveSt(s); enqueue(evs);
        return { ok: true, n: evs.length };
    }

    /* ── 來源 ③ 記憶 ── */
    function MEM() { var m = W.NovaMemory; return m && m._getAll ? m : null; }
    var DATE_RE = /(?:(\d{4})[\/\-年.])?(\d{1,2})[\/\-月.](\d{1,2})(?:日|號)?/g;
    function datesIn(text, now) {
        var out = [], m, t = String(text || ''); DATE_RE.lastIndex = 0;
        while ((m = DATE_RE.exec(t))) {
            var mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
            var y = m[1] ? +m[1] : now.getFullYear(), dt = new Date(y, mo - 1, d);
            if (!m[1] && dt < new Date(now.getFullYear(), now.getMonth(), now.getDate())) dt = new Date(y + 1, mo - 1, d);   // 沒寫年份：今年已過就看明年（生日、紀念日）
            var diff = Math.round((dt - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
            if (diff >= 0 && diff <= 3) out.push({ ms: dt.getTime(), diff: diff, raw: m[0] });
        }
        return out;
    }
    async function scanMem(force) {
        var c = cfg(); if (!c.mem.on) return { skipped: 'off' };
        var M = MEM(); if (!M) return { skipped: 'nomem' };
        var s = st(), now = new Date(), nm = now.getTime(), evs = [];
        var core = []; try { core = await M._getAll('core'); } catch (e) { core = []; }
        s = st();
        if (!s.memMark) { s.memMark = nm; s.last.mem = { at: nm, n: 0, base: true }; saveSt(s); return { ok: true, n: 0, base: true }; }
        var mark = s.memMark, top = mark;
        core.forEach(function (r) {
            if (!r || !r.entity || r.x && r.x.archived) return;
            var lu = +r.lastUpdated || 0;
            if (lu > mark) { top = Math.max(top, lu); evs.push({ key: 'mem:' + r.entity + ':' + lu, src: 'mem', at: nm, text: '記憶「' + clip(r.entity, 60) + '」' + (+r.hitCount > 1 ? '更新' : '新增') + '：' + clip(r.fact || r.pageMd || '', 400) }); }
        });
        if (evs.length > 6) evs = evs.slice(-6);
        s.memMark = top;
        var dk = dayKey(now);
        if (c.mem.dates && (force || s.memDateDay !== dk)) {
            s.memDateDay = dk;
            core.forEach(function (r) {
                if (!r || !r.entity || r.x && r.x.archived) return;
                datesIn((r.fact || '') + ' ' + (r.pageMd || '').slice(0, 1500), now).slice(0, 2).forEach(function (d) {
                    var k = r.entity + ':' + new Date(d.ms).toISOString().slice(0, 10);
                    if (s.memDates[k]) return;
                    s.memDates[k] = nm;
                    evs.push({ key: 'memd:' + k, src: 'mem', at: nm, text: '記憶「' + clip(r.entity, 60) + '」提到的日期 ' + d.raw + (d.diff === 0 ? '（就是今天）' : '（' + d.diff + ' 天後）') + '：' + clip(r.fact || '', 300) });
                });
            });
        }
        s.last.mem = { at: nm, n: evs.length };
        saveSt(s); enqueue(evs);
        return { ok: true, n: evs.length };
    }

    /* ── 判斷與回應 ── */
    function profile() { try { return clip(localStorage.getItem('nova_mem_user_profile') || '', 1200); } catch (e) { return ''; } }
    function buildPrompt(evs, now) {
        return '你是使用者的私人助理 NOVA（手機 App）。下面是剛剛發生的事件（新信件、排程快到或過期、記憶有新的內容）。\n'
            + '請逐件判斷：值不值得「現在主動找使用者」並提出 NOVA 可以幫忙做的事。不值得的（廣告、單純通知、已經處理、沒什麼可做）就 respond=false，不要打擾。\n'
            + '現在時間：' + now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + '（台灣）\n\n'
            + '規則：\n- action 用一句話、以「請」開頭、可以直接交給 NOVA 執行（例如：摘要這封信並草擬回覆、查好資料、整理會前清單、新增提醒、提醒我準備禮物）。\n'
            + '- 信件要回覆時，action 寫「草擬回覆」，不要直接寄出。\n'
            + '- risk：只讀或整理＝"read"；會改手機或雲端資料（新增提醒、改行程、標記信件）＝"write"；會寄出、發佈、付款、通知別人＝"outbound"。\n'
            + '- 用繁體中文（台灣）。\n\n'
            + '只回 JSON：{"items":[{"ev":"事件編號","respond":true,"title":"短標題","why":"為什麼現在提（一句）","action":"請…","risk":"read|write|outbound"}]}\n\n'
            + '【使用者個人檔案（記憶）】\n' + (profile() || '（無）') + '\n\n【事件】\n'
            + evs.map(function (e, i) { return '[e' + (i + 1) + '] ' + SRC[e.src] + '\n' + e.text; }).join('\n\n');
    }
    function list() { var a = lsJ(K_L, []); return Array.isArray(a) ? a : []; }
    function saveL(a) { lsSet(K_L, a.slice(-80)); }
    var BUSY = false;
    async function process(manual) {
        if (BUSY) return { skipped: 'busy' };
        var q = queue(); if (!q.length) return { ok: true, n: 0 };
        if (lvLocked()) return { skipped: 'locked' };
        var p = P(); if (!p) return { skipped: 'nobudget' };
        if (!manual && !p.on()) return { skipped: 'pro-off' };
        if (!manual && p.inQuiet()) return { skipped: 'quiet' };
        var c = cfg(), s = st(), dk = dayKey(), used = +s.days[dk] || 0;
        if (!manual && used >= c.max) return { skipped: 'max' };
        BUSY = true;
        var batch = q.slice(0, 12), now = new Date();
        try {
            var r = await p.llm(buildPrompt(batch, now), { feature: 'watch', json: true, maxOut: 3072, manual: !!manual });
            var items = (r.data && Array.isArray(r.data.items) ? r.data.items : []).filter(function (x) { return x && x.respond && x.title && x.action; });
            var done = {}; batch.forEach(function (e) { done[e.key] = 1; });
            saveQ(queue().filter(function (e) { return !done[e.key]; }));
            s = st(); s.last.judge = { at: Date.now(), ev: batch.length, n: items.length, tokens: r.tokens };
            var room = manual ? items.length : Math.max(0, c.max - (+s.days[dk] || 0));
            items = items.slice(0, room);
            s.days[dk] = (+s.days[dk] || 0) + items.length; saveSt(s);
            if (!items.length) { if (manual) toast('📡 看了 ' + batch.length + ' 件，沒有需要主動找你的'); renderSettings(); return { ok: true, n: 0, ev: batch.length }; }
            var L = list(), lines = [], A = W.NovaApprovals;
            items.forEach(function (x, i) {
                var ev = batch[(parseInt(String(x.ev).replace(/\D/g, ''), 10) || 0) - 1] || batch[0];
                var risk = /^(read|write|outbound)$/.test(x.risk) ? x.risk : 'write', mode = (c[ev.src] && c[ev.src].mode) || 'ask';
                var id = 'w' + Date.now().toString(36) + i;
                var e = { id: id, at: Date.now(), src: ev.src, title: clip(x.title, 80), why: clip(x.why || '', 200), action: clip(x.action, 400), risk: risk, st: 'new', ev: clip(ev.text, 200) };
                L.push(e);
                var tail;
                if (mode === 'auto' && risk === 'read' && W.NovaDesk && W.NovaDesk.handle) {
                    e.st = 'auto'; tail = '   ✅ 已直接交給 NOVA 處理';
                    setTimeout(function (a) { return function () { try { W.NovaDesk.handle(a, { from: 'desk' }); } catch (er) { /* */ } }; }(e.action), 800 + i * 1500);
                    if (A) A.log({ source: 'watch', what: e.title, result: '主動回應：直接交給 NOVA', detail: e.action });
                } else if (mode === 'auto' && risk === 'outbound' && A) {
                    e.st = 'ask'; tail = '   🗳 會對外，已放進「等你決定」';
                    A.request({ source: 'watch', title: e.title, detail: e.action, kind: 'payload', payload: { type: 'desk', text: e.action }, os: false });
                } else {
                    tail = '   [▶ 交給 NOVA](#nwatch:go:' + id + ')　[✖ 略過](#nwatch:no:' + id + ')';
                }
                lines.push((i + 1) + '. ' + SRC[ev.src].split(' ')[0] + ' **' + e.title + '**' + (risk === 'outbound' ? '（對外，會先問你）' : '') + '\n   ' + e.why + '\n   ➜ ' + e.action + '\n' + tail);
            });
            saveL(L);
            if (W.NovaNotify && W.NovaNotify.post) W.NovaNotify.post({ source: 'system', title: '📡 NOVA 主動回應（' + md(Date.now()) + '）', body: lines.join('\n\n'), osBody: items.map(function (x) { return x.title; }).join('、').slice(0, 180), threadTitle: '📡 主動回應' });
            if (A) A.log({ source: 'watch', what: '主動回應 ' + items.length + ' 件', result: '已放進 📮 NOVA 通知', detail: items.map(function (x) { return x.title; }).join('、') });
            renderSettings();
            return { ok: true, n: items.length, ev: batch.length };
        } catch (e) {
            var msg = String((e && e.message) || e);
            s = st(); s.last.judge = { at: Date.now(), err: clip(msg, 160), budget: !!(e && e.budget) }; saveSt(s);
            if (manual) toast('📡 ' + clip(msg, 80));
            renderSettings();
            return { ok: false, err: msg };
        } finally { BUSY = false; }
    }

    async function check(manual) {
        var r = {};
        try { r.mail = await pollMail(!!manual); } catch (e) { r.mail = { err: String(e) }; }
        try { r.sched = scanSched(); } catch (e) { r.sched = { err: String(e) }; }
        try { r.mem = await scanMem(!!manual); } catch (e) { r.mem = { err: String(e) }; }
        r.judge = await process(!!manual);
        if (manual) {
            var base = [r.mail && r.mail.base ? '信件' : '', r.mem && r.mem.base ? '記憶' : ''].filter(Boolean);
            if (base.length && !(r.judge && r.judge.ev)) toast('📡 第一次開啟：先記下目前的' + base.join('、') + '，之後新來的才會觸發');
            else if (!(r.judge && r.judge.ev)) toast('📡 目前沒有新的事件');
        }
        renderSettings();
        return r;
    }

    /* ── 按鈕 ── */
    function findW(id) { return list().filter(function (x) { return x.id === id; })[0]; }
    function setSt(id, v) { var a = list(); a.forEach(function (x) { if (x.id === id) { x.st = v; x.upd = Date.now(); } }); saveL(a); }
    function act(id, how) {
        var x = findW(id), A = W.NovaApprovals;
        if (!x) { toast('找不到這件事'); return false; }
        if (x.st !== 'new') { toast('這件事已經處理過了'); return false; }
        if (how === 'no') { setSt(id, 'no'); if (A) A.log({ source: 'watch', what: x.title, result: '你說略過' }); toast('好，略過'); renderSettings(); return true; }
        setSt(id, 'go');
        if (x.risk === 'outbound' && A) { A.request({ source: 'watch', title: x.title, detail: x.action, kind: 'payload', payload: { type: 'desk', text: x.action }, os: false }); toast('🗳 這件事會對外，已放進「等你決定」'); renderSettings(); return true; }
        if (A) A.log({ source: 'watch', what: x.title, result: '你交給 NOVA 做', detail: x.action });
        renderSettings();
        if (W.NovaDesk && W.NovaDesk.handle) { W.NovaDesk.handle(x.action, { from: 'desk' }); return true; }
        toast('通知對話交辦沒有載入'); return false;
    }
    document.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nwatch:"]') : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nwatch:(go|no):(\w+)$/); if (m) act(m[2], m[1]);
    }, true);

    /* ── 設定卡片 ── */
    var STL = { 'new': '🆕', go: '▶ 已交給 NOVA', auto: '✅ 直接交給 NOVA', ask: '🗳 等你決定', no: '✖ 略過' };
    function lastLine(o, name) {
        if (!o) return name + '：還沒檢查';
        if (o.err) return name + '：' + md(o.at) + '　⚠️ ' + esc(o.err);
        return name + '：' + md(o.at) + (o.base ? '　已記下目前狀態（之後的變動才算）' : '　新事件 ' + (o.n || 0));
    }
    function renderSettings() {
        var box = document.getElementById('nova-watch-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return;
        var c = cfg(), s = st(), dk = dayKey(), q = queue(), L = list().slice(-6).reverse();
        var IN = 'background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:4px 6px;font-size:12px;color:inherit';
        var CB = 'width:18px;height:18px;flex:none';
        var modeSel = function (src) { var v = c[src].mode; return '<select data-wmode="' + src + '" style="' + IN + '"><option value="ask"' + (v === 'ask' ? ' selected' : '') + '>問我（附 ▶ 交給 NOVA）</option><option value="auto"' + (v === 'auto' ? ' selected' : '') + '>只讀的直接做，其他問我</option></select>'; };
        var sec = function (src, inner) { return '<div style="border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;margin-top:8px">'
            + '<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600"><input type="checkbox" data-won="' + src + '"' + (c[src].on ? ' checked' : '') + ' style="' + CB + '"> ' + SRC[src] + '</label>'
            + '<div style="font-size:12px;margin-top:6px;display:flex;flex-direction:column;gap:6px' + (c[src].on ? '' : ';opacity:.55') + '">' + inner
            + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">回應方式 ' + modeSel(src) + '</div></div></div>'; };
        box.innerHTML = '<div style="font-size:12px;opacity:.8">開了之後，NOVA 會自己判斷要不要主動找你；不值得的不打擾。結果放在「📮 NOVA 通知」。App 開著時才會檢查，關掉後下次打開會補。</div>'
            + sec('mail', '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">每 <select id="nw-every" style="' + IN + '">' + [5, 10, 15, 30, 60].map(function (n) { return '<option' + (n === c.mail.every ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select> 分鐘看一次 Gmail'
                + (gmailReady() ? '' : '　<span style="color:#f59e0b">⚠️ 要先連接 Google 並勾「Gmail 唯讀」</span>') + '</div>'
                + '<div style="display:flex;align-items:center;gap:6px">條件 <input id="nw-q" value="' + esc(c.mail.q) + '" style="' + IN + ';flex:1;min-width:0"></div>')
            + sec('sched', '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">排程管理的事項到期前 <input id="nw-before" type="number" min="5" max="1440" value="' + c.sched.before + '" style="' + IN + ';width:64px"> 分鐘</div>'
                + '<label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="nw-over"' + (c.sched.overdue ? ' checked' : '') + ' style="' + CB + '"> 過期還沒做也提（24 小時內，每項一次）</label>')
            + sec('mem', '<div>長期記憶有新增或更新時（不含私密記憶）</div>'
                + '<label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="nw-dates"' + (c.mem.dates ? ' checked' : '') + ' style="' + CB + '"> 記憶裡提到的日期快到了也提（3 天內，例如生日、截止日）</label>')
            + '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:8px">每天最多主動回應 <select id="nw-max" style="' + IN + '">' + [3, 5, 10, 20, 30].map(function (n) { return '<option' + (n === c.max ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select> 次（今天 ' + (+s.days[dk] || 0) + '）</div>'
            + '<div style="font-size:11px;opacity:.75;margin-top:6px;line-height:1.6">' + lastLine(s.last.mail, '信件') + '<br>' + lastLine(s.last.sched, '排程') + '<br>' + lastLine(s.last.mem, '記憶')
                + '<br>判斷：' + (s.last.judge ? md(s.last.judge.at) + (s.last.judge.err ? '　⚠️ ' + esc(s.last.judge.err) : '　看了 ' + s.last.judge.ev + ' 件、主動回應 ' + s.last.judge.n + ' 件' + (s.last.judge.tokens ? '（' + s.last.judge.tokens + ' tokens）' : '')) : '還沒有') + (q.length ? '　｜等待判斷 ' + q.length + ' 件' : '') + '</div>'
            + '<button type="button" id="nw-run" style="margin-top:6px;padding:6px 12px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-size:12px">🔍 現在檢查一次</button>'
            + (L.length ? '<div style="font-size:12px;font-weight:600;margin-top:10px">最近的主動回應</div>' + L.map(function (x) {
                var B = 'padding:3px 8px;border-radius:8px;font-size:11px;border:1px solid var(--nv-line,#334155);text-decoration:none;color:inherit';
                return '<div style="border:1px solid var(--nv-line,#334155);border-radius:8px;padding:6px;margin:4px 0;font-size:12px">' + SRC[x.src].split(' ')[0] + ' <b>' + esc(x.title) + '</b> <span style="font-size:10px;opacity:.65">' + md(x.at) + '</span>'
                    + (x.st === 'new' ? '<div style="display:flex;gap:6px;margin-top:4px"><a href="#nwatch:go:' + esc(x.id) + '" style="' + B + '">▶ 交給 NOVA</a><a href="#nwatch:no:' + esc(x.id) + '" style="' + B + '">✖ 略過</a></div>'
                        : '<div style="font-size:11px;opacity:.75;margin-top:2px">' + esc(STL[x.st] || x.st) + '</div>') + '</div>';
            }).join('') : '');
        var g = function (id) { return box.querySelector('#' + id); };
        Array.prototype.forEach.call(box.querySelectorAll('[data-won]'), function (el) { el.onchange = function () { var src = el.getAttribute('data-won'), v = el.checked; setCfg(function (c) { c[src].on = v; }); renderSettings(); if (v) setTimeout(function () { check(false); }, 300); }; });
        Array.prototype.forEach.call(box.querySelectorAll('[data-wmode]'), function (el) { el.onchange = function () { var src = el.getAttribute('data-wmode'), v = el.value; setCfg(function (c) { c[src].mode = v; }); }; });
        g('nw-every').onchange = function () { var v = +this.value; setCfg(function (c) { c.mail.every = v; }); };
        g('nw-q').onchange = function () { var v = this.value.trim() || DEF_Q; setCfg(function (c) { c.mail.q = v; }); };
        g('nw-before').onchange = function () { var v = Math.min(1440, Math.max(5, +this.value || 30)); setCfg(function (c) { c.sched.before = v; }); };
        g('nw-over').onchange = function () { var v = this.checked; setCfg(function (c) { c.sched.overdue = v; }); };
        g('nw-dates').onchange = function () { var v = this.checked; setCfg(function (c) { c.mem.dates = v; }); };
        g('nw-max').onchange = function () { var v = +this.value; setCfg(function (c) { c.max = v; }); };
        g('nw-run').onclick = function () { this.disabled = true; this.textContent = '⏳ 檢查中…'; check(true); };
    }
    function mount() {
        if (document.getElementById('nova-watch-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-watch') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-watch-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }

    /* ── 排程 ── */
    var memTimer = null;
    function anyOn() { var c = cfg(); return c.mail.on || c.sched.on || c.mem.on; }
    function tick() { if (document.hidden || !anyOn()) return; check(false); }
    W.addEventListener('nova-memory-changed', function () { if (!cfg().mem.on) return; clearTimeout(memTimer); memTimer = setTimeout(function () { if (!document.hidden) check(false); }, 60000); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(tick, 3000); });
    setTimeout(function () { tick(); setInterval(tick, 60000); }, 20000);
    var n = 0; (function boot() { if (mount() || ++n > 60) return; setTimeout(boot, 500); })();

    W.NovaWatch = { VERSION: VERSION, cfg: cfg, check: check, act: act, list: list, renderSettings: renderSettings, mount: mount,
        _t: { pollMail: pollMail, scanSched: scanSched, scanMem: scanMem, process: process, queue: queue, datesIn: datesIn, buildPrompt: buildPrompt, st: st, setCfg: setCfg } };
})(window);
