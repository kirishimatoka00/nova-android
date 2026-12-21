/* ═══════════════════════════════════════════════════════════
   nova-pro-sync.js — 主動 NOVA 跨裝置同步（電腦版與手機版共用同一份程式）
   目前版本：v1.0.0
   最後更新：2026-12-21

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.0 (2026-12-21) 新檔（使用者要求「nova-android 與 nova-desktop 的主動模式能記憶同步，讓進行中的事項兩邊都看得到」；
            選擇：同步走 Google Drive 同步檔、長期目標「互相看得到＋遠端操作」；
            電腦版搭配 index.html desktop-patch v3.185.0；手機版搭配 App v2.6.208）。
            【怎麼同步】註冊一個 NovaDataSync 供應者 proactive，同步檔 NOVA_Proactive_Sync.json（同一個 Google 帳號的 Drive 根目錄，
              跟研發、Insight、Bot 的同步檔一樣：三方比對、只有一邊改就採用那邊、兩邊都改依下面規則合併、刪除會傳播、大量刪除不做）。
              觸發時機沿用各自的 Drive 同步（電腦：即時模式寫入後 3 秒或手動；手機：資料改動後 4 秒、回到前景、手動），
              這個檔在本機有變動時呼叫 NovaDataSync.touch()。
            【同步哪些】（每一項一個鍵，值存在原本的 localStorage，兩邊鍵名相同）
              idea/<id>   💡 主動建議（含狀態：新的／交給 NOVA／改一下／不用）。在任一台按了，另一台就看到已處理；
                          兩邊都改過取 upd 較新的。
              cand/<id>   「提過一次就記下」的候選（兩邊各自記、合起來用；已建議 used 取較新）。
              fb/<id>     對建議的回饋（採用／不用），兩邊合起來，讓兩台都少提被拒絕過的類型。
              appr/<id>   🗳 等你決定（只同步「事後也能執行」的 payload 類；「當下這一輪在等」的 live 類只留在那一台）。
                          在任一台允許／拒絕，結果傳到另一台；由「按的那一台」執行（那台沒有對應的執行方式時會提示要到原本那台按）。
              log/<id>    NOVA 行動紀錄（每筆記上是哪一台做的）。
              goal/<裝置>/<id>   🎯 每一台把自己的長期目標整理成快照（標題、狀態、要問你的事、最近的進度筆記、下次時間），
                          其他台只讀、顯示在「其他裝置進行中的事項」。
              gcmd/<id>   遠端操作長期目標（暫停／繼續／立即推進／回答問題）：在這台按 → 寫一筆指令 → 目標所在那台同步到後執行，
                          執行結果（成功／失敗原因）再同步回來顯示。指令保留 3 天。
              meta/ideas_last   今天哪一台已經產生過主動建議（另一台同一天就不再自動產生，避免重複；手動按照樣可以）。
            【裝置】localStorage nova_psync_dev（{id, name}，id 隨機、名稱預設「💻 電腦」或「📱 手機」，可在卡片改）。
            【畫面】#nova-psync-box：這台的名稱、其他裝置的長期目標與操作按鈕、送出的指令與結果、「立即同步」。
            【限制】① 不是即時：另一台要等它下次同步（通常幾秒到幾分鐘，取決於那台有沒有開、Drive 同步模式）；
                    ② 同步檔沒有加密（跟研發、Bot 同步檔一樣存在你自己的 Drive）；③ 情境觸發（手機專用）與用量上限各台自己算，不同步。
            【對外】NovaProSync = { VERSION, dev, setName, register, collect, apply, merge, sendCmd, cmds, remoteGoals, processCmds, renderSettings, mount, _t }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaProSync) return;
    var VERSION = '1.0.0';
    var FILE = 'NOVA_Proactive_Sync.json', PID = 'proactive';
    var K_DEV = 'nova_psync_dev', K_GOALS = 'nova_psync_goals', K_CMDS = 'nova_psync_cmds', K_META = 'nova_psync_meta', K_OWN = 'nova_psync_own';
    var K_IDEAS = 'nova_ideas_list', K_CANDS = 'nova_ideas_cands', K_FB = 'nova_ideas_fb', K_LAST = 'nova_ideas_last', K_APPR = 'nova_approvals', K_LOG = 'nova_action_log';
    var CMD_KEEP = 3 * 86400000;
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var md = function (ms) { if (!ms) return '—'; var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var toast = function (m) { try { if (W.showToast) W.showToast(m, 3500); } catch (e) { /* */ } };
    var arr = function (k) { var a = lsJ(k, []); return Array.isArray(a) ? a : []; };

    function isAndroid() { try { return !!(W.Capacitor && W.Capacitor.getPlatform && W.Capacitor.getPlatform() === 'android'); } catch (e) { return false; } }
    function dev() {
        var d = lsJ(K_DEV, null);
        if (!d || !d.id) { d = { id: (isAndroid() ? 'a' : 'd') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: isAndroid() ? '📱 手機' : '💻 電腦' }; lsSet(K_DEV, d); }
        return d;
    }
    function setName(n) { var d = dev(); d.name = clip(String(n || '').trim() || d.name, 30); lsSet(K_DEV, d); touch(); renderSettings(); }
    function touch() { try { if (W.NovaDataSync && W.NovaDataSync.touch) W.NovaDataSync.touch(); } catch (e) { /* */ } }
    function hash(s) { s = String(s); var h = 0; for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return (h >>> 0).toString(36); }
    function safeId(s) { return String(s || '').replace(/[^\w.\-]/g, '_').slice(0, 80); }

    /* ── 長期目標快照（這台自己的） ── */
    var DESK_ST = { active: 'active', paused: 'paused', waiting_user: 'ask', done: 'done', failed: 'failed', cancelled: 'cancelled' };
    var AND_ST = { active: 'active', need_user: 'ask', paused: 'paused', capped: 'capped', done: 'done' };
    var ST_LABEL = { active: '▶ 進行中', paused: '⏸ 暫停', ask: '💬 等你回答', capped: '🪙 用量到上限', done: '✅ 完成', failed: '⚠️ 失敗', cancelled: '✖ 取消' };
    function base() { try { return (typeof NOVA_SIDECAR_BASE !== 'undefined' && NOVA_SIDECAR_BASE) || 'http://127.0.0.1:8000'; } catch (e) { return 'http://127.0.0.1:8000'; } }
    async function brain(method, path, body) {
        var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 12000);
        try {
            var r = await fetch(base() + '/brain' + path, { method: method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
            var j = null; try { j = await r.json(); } catch (e) { /* */ }
            if (!r.ok) throw new Error((j && j.detail) || ('HTTP ' + r.status));
            return j || {};
        } finally { clearTimeout(t); }
    }
    // 回傳 { items:{鍵:快照}, ok }；ok=false 表示這次讀不到（不能當成刪除）
    async function ownGoals() {
        var me = dev(), out = {};
        try {
            if (isAndroid()) {
                var G = W.NovaGoals; if (!G || !G.list) return { items: {}, ok: false };
                G.list().forEach(function (g) {
                    if (!g || !g.id) return;
                    var st = AND_ST[g.status] || 'active';
                    out['goal/' + me.id + '/' + safeId(g.id)] = { dev: me.id, devName: me.name, id: g.id, title: clip(g.title, 200), detail: clip(g.detail || '', 400), st: st,
                        ask: clip(g.ask || '', 400), notes: (g.notes || []).slice(-4).map(function (n) { return { at: n.at, text: clip(n.text, 300) }; }),
                        next: g.next || 0, steps: g.steps || 0, upd: Math.max(g.created || 0, (g.notes && g.notes.length ? g.notes[g.notes.length - 1].at : 0), g.upd || 0), kind: 'android' };
                });
                return { items: out, ok: true };
            }
            var d = await brain('GET', '/goals?include_closed=1');
            var lim = Date.now() - 14 * 86400000;
            (d.items || []).forEach(function (g) {
                if (!g || !g.id) return;
                var st = DESK_ST[g.status] || 'active';
                if ((st === 'done' || st === 'cancelled' || st === 'failed') && (g.updated || 0) < lim) return;
                out['goal/' + me.id + '/' + safeId(g.id)] = { dev: me.id, devName: me.name, id: g.id, title: clip(g.title || g.objective, 200), detail: clip(g.objective || '', 400), st: st,
                    ask: clip(g.need_user || '', 400), notes: (g.state ? [{ at: g.updated || 0, text: clip(g.state, 300) }] : []).concat((g.log || []).slice(-3).map(function (x) { return { at: x.ts || x.at || 0, text: clip(x.progress || x.note || x.text || '', 300) }; })).filter(function (n) { return n.text; }).slice(-4),
                    next: g.next_wake || 0, steps: g.runs || 0, upd: g.updated || 0, kind: 'desktop', reason: clip(g.status_reason || '', 120) };
            });
            return { items: out, ok: true };
        } catch (e) { return { items: {}, ok: false }; }
    }

    /* ── 收集（給 NovaDataSync） ── */
    function logId(x) { return x.id || ('l' + (x.at || 0).toString(36) + hash((x.source || '') + '|' + (x.what || '') + '|' + (x.result || ''))); }
    function fbId(x) { return x.id || ('f' + (x.at || 0).toString(36) + hash((x.title || '') + '|' + (x.v || ''))); }
    async function collect() {
        var L = {}, skip = [], me = dev();
        arr(K_IDEAS).forEach(function (x) { if (x && x.id) L['idea/' + safeId(x.id)] = x; });
        arr(K_CANDS).forEach(function (x) { if (x && x.id) L['cand/' + safeId(x.id)] = x; });
        arr(K_FB).forEach(function (x) { if (x) L['fb/' + safeId(fbId(x))] = Object.assign({ id: fbId(x) }, x); });
        arr(K_APPR).forEach(function (x) { if (x && x.id && x.kind !== 'live') L['appr/' + safeId(x.id)] = x; });
        arr(K_LOG).forEach(function (x) { if (x) L['log/' + safeId(logId(x))] = Object.assign({ id: logId(x) }, x); });
        var og = await ownGoals();
        if (og.ok) { Object.keys(og.items).forEach(function (k) { L[k] = og.items[k]; }); lsSet(K_OWN, og.items); }
        else { var prev = lsJ(K_OWN, {}); Object.keys(prev || {}).forEach(function (k) { L[k] = prev[k]; }); skip.push('goal/' + me.id + '/'); }
        var rg = lsJ(K_GOALS, {}); Object.keys(rg || {}).forEach(function (k) { if (k.indexOf('goal/' + me.id + '/') !== 0) L[k] = rg[k]; });
        var lim = Date.now() - CMD_KEEP;
        arr(K_CMDS).forEach(function (c) { if (c && c.id && (c.at || 0) > lim) L['gcmd/' + safeId(c.id)] = c; });
        var meta = lsJ(K_META, {}), last = lsJ(K_LAST, null);
        var il = meta.ideas_last || null;
        if (last && last.day && !last.manual && !last.err && (!il || (last.at || 0) > (il.at || 0))) il = { day: last.day, at: last.at, dev: me.id, devName: me.name };
        if (il) L['meta/ideas_last'] = il;
        if (skip.length) L.__skip__ = skip;
        return L;
    }

    /* ── 合併（兩邊都改過同一個鍵） ── */
    function merge(k, a, b) {
        if (!a) return b; if (!b) return a;
        var kind = k.split('/')[0];
        if (kind === 'idea') {
            var ua = a.upd || a.at || 0, ub = b.upd || b.at || 0;
            if (ua !== ub) return ua > ub ? a : b;
            return a.st !== 'new' ? a : b;
        }
        if (kind === 'cand') return Object.assign({}, b, a, { used: Math.max(+a.used || 0, +b.used || 0) });
        if (kind === 'appr') {
            var pa = a.status === 'pending', pb = b.status === 'pending';
            if (pa && !pb) return b; if (pb && !pa) return a;
            if (!pa && !pb) return (a.decided || 0) <= (b.decided || 0) ? a : b;   // 都決定過：先決定的那個為準
            return (a.at || 0) >= (b.at || 0) ? a : b;
        }
        if (kind === 'gcmd') {
            if (a.done && !b.done) return a; if (b.done && !a.done) return b;
            return (a.done || 0) >= (b.done || 0) ? a : b;
        }
        if (kind === 'goal') return (a.upd || 0) >= (b.upd || 0) ? a : b;
        if (kind === 'meta') return (a.at || 0) >= (b.at || 0) ? a : b;
        return a;
    }

    /* ── 套用（另一台傳來的） ── */
    function upsertList(key, puts, dels, idOf, keep) {
        var a = arr(key), map = {}, order = [];
        a.forEach(function (x) { var id = idOf(x); if (!(id in map)) order.push(id); map[id] = x; });
        Object.keys(puts).forEach(function (id) { if (!(id in map)) order.push(id); map[id] = puts[id]; });
        dels.forEach(function (id) { if (keep && map[id] && keep(map[id])) return; delete map[id]; });
        var out = order.filter(function (id) { return id in map; }).map(function (id) { return map[id]; });
        out.sort(function (x, y) { return (x.at || 0) - (y.at || 0); });
        lsSet(key, out);
        return out;
    }
    var APPLYING = false;
    async function apply(x) {
        var put = (x && x.put) || {}, del = (x && x.del) || [], me = dev();
        var g = { idea: [{}, []], cand: [{}, []], fb: [{}, []], appr: [{}, []], log: [{}, []] };
        var goals = lsJ(K_GOALS, {}) || {}, cmds = {}, cmdDel = [], meta = lsJ(K_META, {}) || {}, goalsCh = false;
        var prevAppr = {}; arr(K_APPR).forEach(function (e) { if (e && e.id) prevAppr[e.id] = e.status; });
        Object.keys(put).forEach(function (k) {
            var kind = k.split('/')[0], v = put[k];
            if (g[kind]) g[kind][0][v && v.id ? v.id : k.slice(kind.length + 1)] = v;
            else if (kind === 'goal') { if (k.indexOf('goal/' + me.id + '/') !== 0) { goals[k] = v; goalsCh = true; } }
            else if (kind === 'gcmd') cmds[v && v.id ? v.id : k.slice(5)] = v;
            else if (k === 'meta/ideas_last') meta.ideas_last = v;
        });
        del.forEach(function (k) {
            var kind = k.split('/')[0], id = k.slice(kind.length + 1);
            if (g[kind]) g[kind][1].push(id);
            else if (kind === 'goal') { if (goals[k]) { delete goals[k]; goalsCh = true; } }
            else if (kind === 'gcmd') cmdDel.push(id);
        });
        APPLYING = true;
        try {
            var byId = function (e) { return e && e.id; };
            if (Object.keys(g.idea[0]).length || g.idea[1].length) upsertList(K_IDEAS, g.idea[0], g.idea[1], byId);
            if (Object.keys(g.cand[0]).length || g.cand[1].length) upsertList(K_CANDS, g.cand[0], g.cand[1], byId);
            if (Object.keys(g.fb[0]).length || g.fb[1].length) upsertList(K_FB, g.fb[0], g.fb[1], fbId);
            if (Object.keys(g.appr[0]).length || g.appr[1].length) {
                var after = upsertList(K_APPR, g.appr[0], g.appr[1], byId, function (e) { return e.kind === 'live'; });
                after.forEach(function (e) {   // 在另一台處理掉的：手機收掉系統通知
                    if (prevAppr[e.id] === 'pending' && e.status !== 'pending') {
                        try { var na = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NovaAway; if (na && typeof na.apprCancel === 'function') na.apprCancel({ id: e.id }); } catch (er) { /* */ }
                    }
                });
            }
            if (Object.keys(g.log[0]).length || g.log[1].length) upsertList(K_LOG, g.log[0], g.log[1], logId);
            if (goalsCh) lsSet(K_GOALS, goals);
            if (Object.keys(cmds).length || cmdDel.length) upsertList(K_CMDS, cmds, cmdDel, byId);
            lsSet(K_META, meta);
        } finally { APPLYING = false; }
        rerender();
        setTimeout(function () { processCmds(); }, 500);
    }
    function rerender() {
        ['NovaIdeas', 'NovaApprovals', 'NovaGoals'].forEach(function (n) { try { if (W[n] && W[n].renderSettings) W[n].renderSettings(); } catch (e) { /* */ } });
        renderSettings();
        try { W.dispatchEvent(new CustomEvent('nova-psync-applied')); } catch (e) { /* */ }
    }

    /* ── 遠端操作長期目標 ── */
    function cmds() { return arr(K_CMDS); }
    function remoteGoals() {
        var me = dev(), g = lsJ(K_GOALS, {}) || {};
        return Object.keys(g).filter(function (k) { return k.indexOf('goal/' + me.id + '/') !== 0; }).map(function (k) { return g[k]; }).filter(Boolean);
    }
    function sendCmd(goal, action, text) {
        var me = dev();
        var c = { id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), from: me.id, fromName: me.name, to: goal.dev, toName: goal.devName,
            goal: goal.id, title: clip(goal.title, 120), action: action, text: clip(text || '', 1000), done: 0, ok: null, result: '' };
        var a = cmds(); a.push(c); lsSet(K_CMDS, a.filter(function (x) { return (x.at || 0) > Date.now() - CMD_KEEP; }));
        try { if (W.NovaApprovals && W.NovaApprovals.log) W.NovaApprovals.log({ source: 'goals', what: goal.title, result: '送出遠端指令給 ' + goal.devName + '：' + ACT[action] }); } catch (e) { /* */ }
        touch(); renderSettings();
        toast('已送出，等「' + goal.devName + '」同步後執行');
        return c;
    }
    var ACT = { pause: '⏸ 暫停', resume: '▶ 繼續', wake: '⚡ 立即推進', answer: '💬 回答' };
    var BUSY = false;
    async function runCmd(c) {
        if (isAndroid()) {
            var G = W.NovaGoals; if (!G) throw new Error('長期目標模組沒有載入');
            var exist = (G.list ? G.list() : []).some(function (x) { return x.id === c.goal; });
            if (!exist) throw new Error('這個目標已經不在了');
            if (c.action === 'pause') G.setStatus(c.goal, 'paused');
            else if (c.action === 'resume') G.setStatus(c.goal, 'active');
            else if (c.action === 'answer') { if (!G.answer(c.goal, c.text)) throw new Error('回答是空的'); }
            else if (c.action === 'wake') { G.setStatus(c.goal, 'active'); if (G.step) setTimeout(function () { G.step(c.goal, true); }, 1000); }
            else throw new Error('不認得的操作');
            return '已' + ACT[c.action].slice(2);
        }
        await brain('POST', '/goals/action', { id: c.goal, action: c.action, text: c.text || '' });
        return '已' + ACT[c.action].slice(2);
    }
    async function processCmds() {
        if (BUSY || APPLYING) return 0;
        var me = dev(), a = cmds(), todo = a.filter(function (c) { return c && c.to === me.id && !c.done; });
        if (!todo.length) return 0;
        try { var lv = W.NovaLocalVault; if (lv && lv.active && lv.active() && !lv.isReady()) return 0; } catch (e) { /* */ }
        BUSY = true; var n = 0;
        try {
            for (var i = 0; i < todo.length; i++) {
                var c = todo[i], ok = true, res = '';
                try { res = await runCmd(c); } catch (e) { ok = false; res = '失敗：' + clip((e && e.message) || e, 160); }
                var b = cmds(); b.forEach(function (x) { if (x.id === c.id) { x.done = Date.now(); x.ok = ok; x.result = res; } }); lsSet(K_CMDS, b);
                try { if (W.NovaApprovals && W.NovaApprovals.log) W.NovaApprovals.log({ source: 'goals', what: c.title, result: '「' + (c.fromName || '另一台') + '」遠端要求' + ACT[c.action] + '：' + res, detail: c.text || '' }); } catch (e) { /* */ }
                try { if (W.NovaNotify && W.NovaNotify.post) W.NovaNotify.post({ source: 'system', title: '🎯 ' + (c.fromName || '另一台') + ' 遠端操作長期目標', body: '「' + c.title + '」' + ACT[c.action] + (c.text ? '：' + clip(c.text, 300) : '') + '\n→ ' + res, os: false, tg: false }); } catch (e) { /* */ }
                n++;
            }
        } finally { BUSY = false; }
        if (n) { touch(); rerender(); }
        return n;
    }

    /* ── 主動建議：今天另一台已經產生過了嗎 ── */
    function ideasDoneElsewhere(dayKey) {
        var m = lsJ(K_META, {}) || {}, il = m.ideas_last;
        return !!(il && il.day === dayKey && il.dev && il.dev !== dev().id) ? il : null;
    }

    /* ── 自己的長期目標快照變了 → 觸發同步（電腦：每 5 分鐘看一次；手機：目標存檔時） ── */
    var _lastOwnHash = '';
    async function watchOwn() {
        try {
            var og = await ownGoals(); if (!og.ok) return;
            var h = hash(JSON.stringify(og.items));
            if (_lastOwnHash && h !== _lastOwnHash) touch();
            _lastOwnHash = h;
        } catch (e) { /* */ }
    }

    /* ── 卡片 ── */
    function renderSettings() {
        var box = document.getElementById('nova-psync-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
        var me = dev(), rg = remoteGoals(), cs = cmds();
        var IN = 'background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:4px 6px;font-size:12px;color:inherit';
        var B = 'padding:4px 9px;border-radius:8px;font-size:12px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;cursor:pointer';
        var li = null; try { li = W.NovaDataSync && W.NovaDataSync.lastInfo ? W.NovaDataSync.lastInfo(PID) : null; } catch (e) { li = null; }
        var en = true; try { en = !W.NovaDataSync || W.NovaDataSync.isEnabled(PID); } catch (e) { /* */ }
        var byDev = {}; rg.forEach(function (g) { (byDev[g.dev] = byDev[g.dev] || []).push(g); });
        var pend = {}; cs.forEach(function (c) { if (!c.done && c.from === me.id) pend[c.to + '|' + c.goal] = c; });
        var h = '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px">這台的名稱 <input id="nps-name" value="' + esc(me.name) + '" maxlength="30" style="' + IN + ';width:140px">'
            + '<button type="button" id="nps-sync" style="' + B + '">🔄 立即同步</button></div>'
            + '<div style="font-size:11px;opacity:.75;margin-top:4px">' + (en ? '' : '⚠️ 跨裝置同步裡的「主動 NOVA」被關掉了。') + (li ? '上次同步：' + esc(md(li.at)) + '　' + esc(li.text || '') : '還沒同步過（要先在「跨裝置同步」連上 Google Drive）') + '</div>';
        var devs = Object.keys(byDev);
        if (!devs.length) h += '<p style="font-size:12px;opacity:.7;margin-top:8px">還沒有其他裝置的長期目標。另一台也更新到有這個功能的版本、並同步過一次後就會出現。</p>';
        devs.forEach(function (d) {
            var gs = byDev[d].slice().sort(function (a, b) { var o = { ask: 0, active: 1, capped: 2, paused: 3, done: 4, failed: 5, cancelled: 6 }; return (o[a.st] || 9) - (o[b.st] || 9); });
            h += '<div style="font-size:13px;font-weight:600;margin-top:10px">' + esc(gs[0].devName || '另一台') + ' 的長期目標（' + gs.length + '）</div>';
            gs.forEach(function (g) {
                var p = pend[g.dev + '|' + g.id], btn = [];
                if (!p) {
                    if (g.st === 'active') { btn.push(['pause', '⏸ 暫停']); btn.push(['wake', '⚡ 立即推進']); }
                    else if (g.st === 'paused' || g.st === 'capped' || g.st === 'failed') btn.push(['resume', '▶ 繼續']);
                    else if (g.st === 'ask') { btn.push(['answer', '💬 回答']); btn.push(['pause', '⏸ 暫停']); }
                }
                var last = (g.notes || []).slice(-1)[0];
                h += '<div style="border:1px solid var(--nv-line,#334155);border-radius:10px;padding:8px;margin:6px 0">'
                    + '<div style="font-size:13px"><b>' + esc(g.title) + '</b>　<span style="font-size:11px;opacity:.8">' + esc(ST_LABEL[g.st] || g.st) + '</span></div>'
                    + (g.ask ? '<div style="font-size:12px;margin-top:3px">💬 ' + esc(g.ask) + '</div>' : '')
                    + (last ? '<div style="font-size:11px;opacity:.85;margin-top:3px">' + esc(clip(last.text, 200)) + '</div>' : '')
                    + '<div style="font-size:10px;opacity:.6;margin-top:3px">推進 ' + (g.steps || 0) + ' 次' + (g.next && g.st === 'active' ? '｜下次 ' + esc(md(g.next)) : '') + '｜快照 ' + esc(md(g.upd)) + '</div>'
                    + (p ? '<div style="font-size:11px;margin-top:4px">⏳ 已送出「' + esc(ACT[p.action]) + '」，等 ' + esc(g.devName) + ' 同步後執行</div>' : '')
                    + (btn.length ? '<div style="display:flex;gap:6px;margin-top:6px">' + btn.map(function (b) { return '<button type="button" data-nps-act="' + b[0] + '" data-nps-dev="' + esc(g.dev) + '" data-nps-id="' + esc(g.id) + '" style="' + B + '">' + b[1] + '</button>'; }).join('') + '</div>' : '')
                    + '</div>';
            });
        });
        var mine = cs.filter(function (c) { return c.from === me.id && c.done; }).slice(-5).reverse();
        if (mine.length) h += '<div style="font-size:12px;font-weight:600;margin-top:10px">最近的遠端操作結果</div><div style="font-size:11px;line-height:1.6">'
            + mine.map(function (c) { return '<div>' + esc(md(c.done)) + '　' + esc(c.toName || '') + '：「' + esc(c.title) + '」' + esc(ACT[c.action] || c.action) + ' → ' + (c.ok ? '✅ ' : '⚠️ ') + esc(c.result) + '</div>'; }).join('') + '</div>';
        h += '<p style="font-size:10px;opacity:.7;margin-top:8px">💡 主動建議、🗳 等你決定、行動紀錄也會在兩台之間同步：在任一台處理過，另一台就會顯示已處理。'
            + '同步走 Google Drive 的 ' + FILE + '，不是即時，要等另一台下次同步。</p>';
        box.innerHTML = h;
        var nm = box.querySelector('#nps-name'); if (nm) nm.onchange = function () { setName(this.value); };
        var sb = box.querySelector('#nps-sync');
        if (sb) sb.onclick = async function () {
            var ds = W.NovaDataSync; if (!ds || !ds.sync) { toast('同步模組沒有載入'); return; }
            sb.disabled = true; sb.textContent = '⏳ 同步中…';
            try { var r = await ds.sync(PID, { device: isAndroid() ? 'android' : 'desktop' }); toast('主動 NOVA：' + (r && (r.text || r.skipped) || '完成')); }
            catch (e) { toast('同步失敗：' + clip((e && e.message) || e, 80)); }
            renderSettings();
        };
        Array.prototype.forEach.call(box.querySelectorAll('[data-nps-act]'), function (b) {
            b.onclick = function () {
                var g = remoteGoals().filter(function (x) { return x.dev === b.getAttribute('data-nps-dev') && x.id === b.getAttribute('data-nps-id'); })[0];
                if (!g) return;
                var act = b.getAttribute('data-nps-act');
                if (act === 'answer') {
                    var t = W.prompt ? W.prompt('回答「' + g.title + '」的問題：\n' + (g.ask || ''), '') : '';
                    if (!t || !String(t).trim()) return;
                    sendCmd(g, 'answer', String(t).trim());
                } else sendCmd(g, act, '');
            };
        });
    }
    function mount() {
        if (document.getElementById('nova-psync-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-psync') || document.getElementById('tab-goals') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-psync-box'; box.className = 'space-y-2'; host.appendChild(box); renderSettings(); return true;
    }

    /* ── 註冊同步供應者 ── */
    var _reg = false;
    function register() {
        var ds = W.NovaDataSync; if (_reg || !ds || typeof ds.register !== 'function') return _reg;
        ds.register({ id: PID, label: '主動 NOVA（建議、等你決定、長期目標）', file: FILE, merge: merge, collect: collect, apply: apply,
            after: function () { try { W.dispatchEvent(new CustomEvent('nova-psync-synced')); } catch (e) { /* */ } renderSettings(); } });
        _reg = true;
        return true;
    }

    W.NovaProSync = { VERSION: VERSION, FILE: FILE, dev: dev, setName: setName, register: register, collect: collect, apply: apply, merge: merge, sendCmd: sendCmd, cmds: cmds,
        remoteGoals: remoteGoals, processCmds: processCmds, ideasDoneElsewhere: ideasDoneElsewhere, touch: touch, renderSettings: renderSettings, mount: mount,
        _t: { ownGoals: ownGoals, upsertList: upsertList, logId: logId, fbId: fbId, runCmd: runCmd, isAndroid: isAndroid } };
    var n = 0; (function boot() { var r = register(), m = mount(); if ((r && m) || ++n > 80) return; setTimeout(boot, 500); })();
    setInterval(function () { processCmds(); }, 60000);
    setTimeout(watchOwn, 20000);
    setInterval(watchOwn, 5 * 60000);
    W.addEventListener('nova-goals-changed', function () { touch(); });
})(window);
