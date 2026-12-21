/*
  ════════════════════════════════════════════════════════════════
  nova-handoff.js — 對話接力：把一段對話整段推到另一台裝置接著聊，新的內容自動推回
  ════════════════════════════════════════════════════════════════
  目前版本：v1.0.0
  最後更新：2026-12-21

  ★ 電腦版（nova-desktop src/）與手機版（nova-android www/）共用同一個檔，兩邊內容一模一樣；改一邊就要兩邊一起換。

  版本紀錄（只記這個檔案自己的變更）：
  v1.0.0 (2026-12-21) 新檔。使用者要求「對話進行到一定程度時，把整段對話推到手機（或電腦1、2…）接著聊；在另一台接手後，新增的部分推回原本的裝置」。
          使用者的選擇：原裝置要鎖住；新增的內容自動推回；單一附件上限約 10 MB，超過只帶檔名並標示「原檔在○○」；每台裝置自己取名字。
          ① 對話「⋮」選單多「📤 推到其他裝置…」：選一台裝置（第一次會請你幫這台取名字，例如 電腦1、電腦2），整段對話（標題、所有訊息、10 MB 以內的附件）
             經 Google Drive 的 NOVA_Handoff_Sync.json 推過去。原裝置這段對話鎖住（上方顯示「🔒 正在○○上進行」，送出會被擋下），可以按「📥 取回」。
          ② 對方同步後右下角跳出「📥 ○○ 推來一段對話」，按「接手」就整段匯入並打開，從最後一則接著聊；按「不要」就退回原本那台。
          ③ 接力中，這段對話在每一台參與的裝置之間雙向同步（以訊息 id 合併，不會重複；同一則訊息以最後改的為準）：
             接手的那台新增的內容會自動推回原裝置，原裝置一直是最新的。接手的那台可以按「↩ 交回」推回原裝置，也可以再推給第三台。
          ④ 推回原裝置、沒有再動 3 天後自動結束接力（雲端那份內容刪掉，各台留著自己的副本；不是原裝置的副本保持鎖住）。原裝置也可以手動「結束接力」。
          ⑤ 不能推的：私密對話、「📮 NOVA 通知」對話。本機加密還沒解鎖時不同步（不會把空的內容當成刪除）。
          ⑥ 同步：本機有新訊息約 5 秒後推送（回答串流中最多等 30 秒），平時每 90 秒檢查一次有沒有別台推來的，回到畫面時馬上檢查一次。
             同步開關在 設定 › 跨裝置同步 ›「對話接力」（電腦版）／自動列出（手機版）。裝置名稱跟「主動 NOVA 跨裝置」共用（nova_psync_dev）。
          ⑦ 設定 › 主動與提醒 ›「跨裝置進行中的事項」下面多一塊「🔁 對話接力」：這台的名字、別台推來待接手的、進行中的接力（開啟／取回／交回／結束）。
  ════════════════════════════════════════════════════════════════
*/
(function (W) {
    'use strict';
    if (W.NovaHandoff) return;
    var VERSION = '1.0.0';
    var PID = 'handoff', FILE = 'NOVA_Handoff_Sync.json';
    var K_DEV = 'nova_psync_dev', K_HO = 'nova_ho_heads', K_DEVS = 'nova_ho_devs', K_LOCKS = 'nova_ho_locks', K_KNOWN = 'nova_ho_known', K_SEEN = 'nova_ho_seen', K_GOT = 'nova_ho_got';
    var LIMIT = 10 * 1024 * 1024, CLOSE_AFTER = 3 * 86400000, DROP_AFTER = 14 * 86400000, SEEN_EVERY = 6 * 3600000, POLL = 90000;

    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var md = function (ms) { if (!ms) return '—'; var d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    var toast = function (m, t) { try { if (W.showToast) W.showToast(m, t || 4000); } catch (e) { /* */ } };
    function hash(s) { s = String(s); var h = 0; for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return (h >>> 0).toString(36) + '.' + s.length.toString(36); }
    function safeId(s) { return String(s || '').replace(/[^\w.\-]/g, '_').slice(0, 80); }
    function isAndroid() { try { return !!(W.Capacitor && W.Capacitor.getPlatform && W.Capacitor.getPlatform() === 'android'); } catch (e) { return false; } }
    function defName() { return isAndroid() ? '📱 手機' : '💻 電腦'; }

    /* ── 裝置（跟 nova-pro-sync.js 共用 nova_psync_dev） ── */
    function dev() {
        try { if (W.NovaProSync && W.NovaProSync.dev) return W.NovaProSync.dev(); } catch (e) { /* */ }
        var d = lsJ(K_DEV, null);
        if (!d || !d.id) { d = { id: (isAndroid() ? 'a' : 'd') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: defName() }; lsSet(K_DEV, d); }
        return d;
    }
    function setName(n) {
        n = clip(String(n || '').trim(), 30); if (!n) return;
        try { if (W.NovaProSync && W.NovaProSync.setName) { W.NovaProSync.setName(n); return; } } catch (e) { /* */ }
        var d = dev(); d.name = n; lsSet(K_DEV, d);
    }
    function devs() { var o = lsJ(K_DEVS, {}); return o && typeof o === 'object' ? o : {}; }
    function devName(id) { var d = devs()[id]; return d ? d.name : '另一台'; }
    function heads() { var o = lsJ(K_HO, {}); return o && typeof o === 'object' ? o : {}; }
    function saveHeads(h) { lsSet(K_HO, h); bump(); }
    var ver = 0; function bump() { ver++; }

    /* ── 環境 ── */
    function st() { return W.appState || null; }
    function vaultLocked() { try { return !!(W.NovaLocalVault && W.NovaLocalVault.isLocked && W.NovaLocalVault.isLocked()); } catch (e) { return false; } }
    function isPrivate(sid) { try { return !!(W.NovaPrivate && W.NovaPrivate.isPrivate && W.NovaPrivate.isPrivate(sid)); } catch (e) { return false; } }
    function isNotify(sid) { try { return !!(W.NovaNotify && W.NovaNotify.isNotifySid && W.NovaNotify.isNotifySid(sid)); } catch (e) { return false; } }
    function curSid() { var s = st(); return s ? String(s.currentSessionId || '') : ''; }
    function msgsOf(sid) { var s = st(); if (!s || !Array.isArray(s.messages)) return []; sid = String(sid); return s.messages.filter(function (m) { return m && String(m.sessionId) === sid; }); }
    function titleOf(sid, ms) {
        var s = st(); if (s && s.chatTitles && s.chatTitles[sid]) return String(s.chatTitles[sid]);
        ms = ms || msgsOf(sid); var u = ms.filter(function (m) { return m.sender === 'user'; })[0];
        return u ? clip(String(u.text || '').replace(/\s+/g, ' ').trim(), 40) : '對話';
    }
    function saveMsg(m) { try { var f = W.saveToDB || (typeof saveToDB === 'function' ? saveToDB : null); if (f) f('messages', m); } catch (e) { /* */ } }   // eslint-disable-line no-undef
    function rerenderChat(sids) {
        try { if (sids[curSid()]) { var r = W.renderMessages || (typeof renderMessages === 'function' ? renderMessages : null); if (r) r(); } } catch (e) { /* */ }   // eslint-disable-line no-undef
        try { if (typeof W.renderChatHistoryList === 'function') W.renderChatHistoryList(); } catch (e) { /* */ }
    }
    function openSession(sid) { try { if (typeof W.loadChatSession === 'function') W.loadChatSession(String(sid)); } catch (e) { /* */ } }
    function byId(a, b) { var x = Number(a.id), y = Number(b.id); if (isFinite(x) && isFinite(y) && x !== y) return x - y; return String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0; }

    /* ── 接力狀態 ── */
    function member(h, me) { me = me || dev().id; return !!(h && h.members && h.members[me] && (h.origin === me || (h.acc && h.acc[me]))); }
    function headOfSid(sid) {
        sid = String(sid); var H = heads(), me = dev().id, best = null;
        Object.keys(H).forEach(function (id) {
            var h = H[id]; if (!h || String(h.sid) !== sid) return;
            var score = (member(h, me) ? 2 : 0) + (h.closed ? 0 : 1);
            if (!best || score > best.s || (score === best.s && (h.upd || 0) > (best.h.upd || 0))) best = { s: score, h: h };
        });
        return best && (best.s >= 2) ? best.h : null;   // 只認我有參與的
    }
    function lockInfo(sid) {
        sid = String(sid); var h = headOfSid(sid), me = dev().id;
        if (h) return h.holder !== me ? { to: h.holderName || devName(h.holder), h: h } : null;
        var l = lsJ(K_LOCKS, {})[sid]; return l ? { to: l.to || '另一台', snap: true } : null;
    }
    function isLocked(sid) { return !!lockInfo(sid); }
    function pending() { var H = heads(), me = dev().id; return Object.keys(H).map(function (k) { return H[k]; }).filter(function (h) { return h && !h.closed && h.holder === me && h.origin !== me && !member(h, me); }); }
    function active() { var H = heads(), me = dev().id; return Object.keys(H).map(function (k) { return H[k]; }).filter(function (h) { return h && member(h, me); }).sort(function (a, b) { return (b.upd || 0) - (a.upd || 0); }); }

    /* ── 附件：單一附件超過 10 MB 只帶檔名 ── */
    function approxBytes(f) { try { return (typeof f === 'string' ? f.length : JSON.stringify(f).length) * 0.75; } catch (e) { return 0; } }
    function isBig(f) { return !!f && (typeof f === 'string' || (typeof f === 'object' && !f._nhOmit)) && approxBytes(f) > LIMIT; }
    function ph(f, note) { var o = (f && typeof f === 'object') ? f : {}; return { name: String(o.name || o.fileName || '附件'), type: String(o.type || o.mimeType || ''), _nhOmit: 1, note: note }; }
    function strip(m, me) {
        var c; try { c = JSON.parse(JSON.stringify(m)); } catch (e) { c = { id: m.id, sessionId: m.sessionId, text: String(m.text || ''), sender: m.sender, model: m.model, time: m.time }; }
        delete c._u;
        var note = '原檔在「' + me.name + '」（超過 10 MB，沒有一起推過來）';
        if (Array.isArray(c.files)) c.files = c.files.map(function (f) { return isBig(f) ? ph(f, note) : f; });
        if (c.file && isBig(c.file)) c.file = ph(c.file, note);
        return c;
    }
    function keepLocalFiles(c, lm) {   // 遠端是「只帶檔名」，本機有原檔 → 保留本機的原檔
        if (Array.isArray(c.files) && Array.isArray(lm.files)) c.files = c.files.map(function (f, i) { return (f && f._nhOmit && lm.files[i] && !lm.files[i]._nhOmit) ? lm.files[i] : f; });
        if (c.file && c.file._nhOmit && lm.file && !lm.file._nhOmit) c.file = lm.file;
    }

    /* ── 同步供應者 ── */
    function chatValue(h, ms, known, nk, me) {
        var out = ms.map(function (m) {
            var c = strip(m, me), id = String(m.id), hh = hash(JSON.stringify(c)), k = known[id];
            if (!k || k.h !== hh) k = { h: hh, u: Date.now() };
            nk[id] = k; c._u = k.u; return c;
        }).sort(byId);
        return { sid: String(h.sid), title: titleOf(h.sid, ms), msgs: out };
    }
    async function collect() {
        if (vaultLocked()) throw new Error('本機加密還沒解鎖，對話接力先不同步');
        var s = st(); if (!s || !Array.isArray(s.messages)) throw new Error('對話還沒載入，對話接力先不同步');
        var me = dev(), now = Date.now(), L = {}, skip = [];
        var D = devs(), mine = D[me.id];
        if (!mine || mine.name !== me.name || now - (mine.seen || 0) > SEEN_EVERY) { D[me.id] = { id: me.id, name: me.name, plat: isAndroid() ? 'android' : 'desktop', seen: now }; lsSet(K_DEVS, D); }
        Object.keys(D).forEach(function (id) { L['dev/' + safeId(id)] = D[id]; });
        var H = heads(), ch = false;
        Object.keys(H).forEach(function (id) {   // 原裝置負責收尾：交回來 3 天沒動就結束；結束 14 天後刪掉
            var h = H[id]; if (!h || h.origin !== me.id) return;
            if (!h.closed && h.holder === me.id && now - (h.upd || 0) > CLOSE_AFTER) { h.closed = now; h.upd = now; ch = true; }
            else if (h.closed && now - h.closed > DROP_AFTER) { delete H[id]; ch = true; }
        });
        if (ch) saveHeads(H);
        var known = lsJ(K_KNOWN, {}), nk = {}, got = lsJ(K_GOT, {}), gch = false;
        Object.keys(H).forEach(function (id) {
            var h = H[id]; L['ho/' + id] = h;
            if (h.closed) return;                                   // 結束的接力：不帶內容（雲端那份跟著刪掉）
            if (!member(h, me.id)) { skip.push('chat/' + id); return; }   // 還沒接手／沒參與：不動雲端那份
            var ms = msgsOf(h.sid);
            if (!ms.length) { if (got[id]) skip.push('chat/' + id); return; }   // 拿過內容後這台刪掉了這個對話：不把刪除傳出去；剛接手還沒拿到：等這次同步拿下來
            if (!got[id]) { got[id] = 1; gch = true; }
            L['chat/' + id] = chatValue(h, ms, known, nk, me);
        });
        lsSet(K_KNOWN, nk);
        if (gch) { Object.keys(got).forEach(function (id) { if (!H[id]) delete got[id]; }); lsSet(K_GOT, got); }
        L.__skip__ = skip;
        return L;
    }
    function cmpJ(a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); return x < y ? -1 : x > y ? 1 : 0; }
    function maxU(v) { var u = 0; ((v && v.msgs) || []).forEach(function (m) { if ((m._u || 0) > u) u = m._u; }); return u; }
    function mergeChat(a, b) {
        var map = {};
        [a, b].forEach(function (v) {
            ((v && v.msgs) || []).forEach(function (m) {
                var id = String(m.id), o = map[id];
                if (!o || (m._u || 0) > (o._u || 0) || ((m._u || 0) === (o._u || 0) && cmpJ(m, o) > 0)) map[id] = m;
            });
        });
        var ua = maxU(a), ub = maxU(b), ta = (a && a.title) || '', tb = (b && b.title) || '';
        var title = ua > ub ? ta : ub > ua ? tb : (ta > tb ? ta : tb);
        return { sid: String((a && a.sid) || (b && b.sid) || ''), title: title, msgs: Object.keys(map).map(function (k) { return map[k]; }).sort(byId) };
    }
    function merge(k, a, b) {
        if (!a) return b; if (!b) return a;
        if (k.indexOf('chat/') === 0) return mergeChat(a, b);
        var f = k.indexOf('dev/') === 0 ? 'seen' : 'upd';
        if ((a[f] || 0) !== (b[f] || 0)) return (a[f] || 0) > (b[f] || 0) ? a : b;
        return cmpJ(a, b) >= 0 ? a : b;
    }
    function importChat(h, v, known, me) {
        var s = st(), sid = String(h.sid), local = {}, n = 0;
        s.messages.forEach(function (m) { if (m && String(m.sessionId) === sid) local[String(m.id)] = m; });
        ((v && v.msgs) || []).forEach(function (rm) {
            var id = String(rm.id), c = JSON.parse(JSON.stringify(rm)), u = c._u || 0; delete c._u;
            var hh = hash(JSON.stringify(c)), lm = local[id];
            if (lm) {
                if (hash(JSON.stringify(strip(lm, me))) !== hh) {
                    keepLocalFiles(c, lm);
                    Object.keys(lm).forEach(function (kk) { delete lm[kk]; }); Object.assign(lm, c); saveMsg(lm); n++;
                }
            } else { s.messages.push(c); saveMsg(c); n++; }
            known[id] = { h: hh, u: u };
        });
        if (n) {   // 這個對話的訊息依 id（時間）排好
            var idx = [], items = [];
            s.messages.forEach(function (m, i) { if (m && String(m.sessionId) === sid) { idx.push(i); items.push(m); } });
            items.sort(byId); idx.forEach(function (i, j) { s.messages[i] = items[j]; });
        }
        if (v && v.title && v.title !== titleOf(sid)) {
            s.chatTitles = s.chatTitles || {}; s.chatTitles[sid] = v.title; lsSet('nova_chat_titles', s.chatTitles);
        }
        return n;
    }
    async function apply(x) {
        if (vaultLocked()) throw new Error('本機加密還沒解鎖，對話接力先不同步');
        var s = st(); if (!s || !Array.isArray(s.messages)) throw new Error('對話還沒載入，對話接力先不同步');
        var me = dev(), H = heads(), D = devs(), locks = lsJ(K_LOCKS, {}), put = x.put || {}, touched = {};
        Object.keys(put).forEach(function (k) {
            if (k.indexOf('dev/') === 0 && put[k] && put[k].id) D[put[k].id] = put[k];
            else if (k.indexOf('ho/') === 0) { H[k.slice(3)] = put[k]; }
        });
        (x.del || []).forEach(function (k) {
            if (k.indexOf('ho/') === 0) {
                var h = H[k.slice(3)];
                if (h && member(h, me.id) && h.holder !== me.id) locks[String(h.sid)] = { to: h.holderName || devName(h.holder), at: Date.now() };
                delete H[k.slice(3)];
            } else if (k.indexOf('dev/') === 0) { Object.keys(D).forEach(function (id) { if ('dev/' + safeId(id) === k) delete D[id]; }); }
            // chat/：雲端那份結束了，本機的副本留著
        });
        lsSet(K_DEVS, D); lsSet(K_LOCKS, locks); saveHeads(H);
        var known = lsJ(K_KNOWN, {});
        Object.keys(put).forEach(function (k) {
            if (k.indexOf('chat/') !== 0) return;
            var h = H[k.slice(5)]; if (!h || h.closed || !member(h, me.id)) return;
            if (importChat(h, put[k], known, me)) touched[String(h.sid)] = 1;
            if (msgsOf(h.sid).length) { var g = lsJ(K_GOT, {}); if (!g[h.id]) { g[h.id] = 1; lsSet(K_GOT, g); } }
        });
        lsSet(K_KNOWN, known);
        Object.keys(touched).forEach(function (sid) { var l = lsJ(K_LOCKS, {}); if (l[sid] && headOfSid(sid)) { delete l[sid]; lsSet(K_LOCKS, l); } });
        lastSig = sig();
        if (Object.keys(touched).length) rerenderChat(touched);
        announce();
        renderAll();
    }
    function forgetBase(key) {   // 接手時：讓這次同步把雲端那份完整拿下來
        var k = 'nova_dsync_' + PID + '_state', s = lsJ(k, null);
        if (s && s.base && (key in s.base)) { delete s.base[key]; lsSet(k, s); }
    }

    /* ── 動作 ── */
    function canPush(sid) {
        sid = String(sid || '');
        if (!sid) return '沒有選到對話';
        if (isNotify(sid)) return '「NOVA 通知」對話不能推到其他裝置';
        if (isPrivate(sid)) return '私密對話不能推到其他裝置';
        if (!msgsOf(sid).length) return '這個對話還沒有任何訊息';
        var l = lockInfo(sid); if (l) return '這段對話目前在「' + l.to + '」上進行，請先按「取回」';
        return '';
    }
    function pushTo(sid, toId) {
        sid = String(sid); var why = canPush(sid); if (why) { toast('⚠️ ' + why); return false; }
        var me = dev(), D = devs(), t = D[toId]; if (!t || toId === me.id) { toast('⚠️ 找不到那台裝置'); return false; }
        var H = heads(), now = Date.now(), h = headOfSid(sid);
        if (!h || h.closed) {
            var id = safeId(me.id + '_' + sid);
            h = { id: id, sid: sid, origin: me.id, originName: me.name, members: {}, acc: {}, at: now };
            h.members[me.id] = me.name; h.acc[me.id] = now;
        } else h = JSON.parse(JSON.stringify(h));
        if (h.origin === me.id) h.originName = me.name;
        h.members = h.members || {}; h.acc = h.acc || {};
        h.title = titleOf(sid); h.holder = toId; h.holderName = t.name; h.from = me.id; h.fromName = me.name;
        h.members[toId] = t.name; h.members[me.id] = me.name; delete h.acc[toId];
        h.closed = 0; h.declined = null; h.upd = now;
        H[h.id] = h; saveHeads(H);
        var l = lsJ(K_LOCKS, {}); if (l[sid]) { delete l[sid]; lsSet(K_LOCKS, l); }
        toast('📤 已推給「' + t.name + '」，對方同步後會收到通知（這裡先鎖住，要回來繼續請按「取回」）', 5000);
        renderAll(); syncSoon(300, true);
        return true;
    }
    function takeBack(sid) {
        sid = String(sid); var me = dev(), h = headOfSid(sid);
        if (h && h.holder !== me.id) {
            var H = heads(); h = JSON.parse(JSON.stringify(h));
            h.holder = me.id; h.holderName = me.name; h.from = me.id; h.fromName = me.name; h.upd = Date.now(); h.closed = 0;
            H[h.id] = h; saveHeads(H);
            toast('📥 已取回，可以在這裡繼續；另一台同步後會鎖住', 4500);
            syncSoon(300, true);
        } else {
            var l = lsJ(K_LOCKS, {}); if (l[sid]) { delete l[sid]; lsSet(K_LOCKS, l); bump(); toast('📥 已解除鎖定，可以在這裡繼續（這段接力已經結束，不會再同步）', 5000); }
        }
        renderAll();
    }
    async function accept(id) {
        var H = heads(), me = dev(), h = H[id]; if (!h) return;
        h = JSON.parse(JSON.stringify(h)); h.acc = h.acc || {}; h.acc[me.id] = Date.now(); h.members = h.members || {}; h.members[me.id] = me.name; h.holderName = me.name; h.upd = Date.now();
        H[id] = h; saveHeads(H); forgetBase('chat/' + id);
        var g = lsJ(K_GOT, {}); if (g[id] && !msgsOf(h.sid).length) { delete g[id]; lsSet(K_GOT, g); }
        var sn = lsJ(K_SEEN, {}); sn['back:' + id + '@' + h.upd] = 1; lsSet(K_SEEN, sn);   // 自己按的接手，不要再跳「交回來了」
        toast('📥 正在接手「' + clip(h.title, 30) + '」…');
        renderAll();
        await syncNow(true);
        if (msgsOf(h.sid).length) { openSession(h.sid); toast('✅ 已接手「' + clip(h.title, 30) + '」，可以接著聊；新的內容會自動推回「' + (h.fromName || '原本那台') + '」', 5000); }
        else toast('⚠️ 還沒拿到對話內容，等一下會再試（請確認兩台都有連上 Google）', 6000);
    }
    function decline(id) {
        var H = heads(), me = dev(), h = H[id]; if (!h) return;
        h = JSON.parse(JSON.stringify(h)); h.holder = h.from; h.holderName = h.fromName; h.declined = { by: me.id, name: me.name, at: Date.now() };
        if (h.acc) delete h.acc[me.id]; h.upd = Date.now();
        H[id] = h; saveHeads(H); toast('已退回「' + (h.fromName || '原本那台') + '」');
        renderAll(); syncSoon(300, true);
    }
    function endHandoff(id) {
        var H = heads(), me = dev(), h = H[id]; if (!h || h.origin !== me.id) return;
        h = JSON.parse(JSON.stringify(h)); h.holder = me.id; h.holderName = me.name; h.from = me.id; h.fromName = me.name; h.closed = Date.now(); h.upd = Date.now();
        H[id] = h; saveHeads(H); toast('已結束接力：這裡可以繼續；其他裝置的副本會保持鎖住');
        renderAll(); syncSoon(300, true);
    }

    /* ── 同步排程 ── */
    var timer = null, firstChange = 0, lastSig = '', lastInfo = '', busy = false;
    function enabled() { var ds = W.NovaDataSync; return !!(ds && ds.sync && (!ds.isEnabled || ds.isEnabled(PID))); }
    async function syncNow(force) {
        if (!enabled() || (busy && !force)) return null;
        busy = true; var r = null;
        try {
            r = await W.NovaDataSync.sync(PID, { device: dev().name });
            if (r && r.skipped === 'busy') syncSoon(4000);
            lastInfo = r && r.text ? r.text : (r && r.skipped ? '' : lastInfo);
        } catch (e) { lastInfo = '失敗：' + ((e && e.message) || e); }
        finally { busy = false; firstChange = 0; }
        renderAll();
        return r;
    }
    function syncSoon(ms, now) {
        if (!firstChange) firstChange = Date.now();
        if (timer) clearTimeout(timer);
        var wait = now ? (ms || 300) : (Date.now() - firstChange > 30000 ? 0 : (ms || 5000));
        timer = setTimeout(function () { timer = null; syncNow(); }, wait);
    }
    function sig() {
        return active().filter(function (h) { return !h.closed; }).map(function (h) {
            var ms = msgsOf(h.sid), l = ms[ms.length - 1];
            return h.id + ':' + ms.length + ':' + (l ? l.id + '/' + String(l.text || '').length : '');
        }).join('|');
    }
    function watch() {
        try { var s = sig(); if (s !== lastSig) { var had = lastSig !== ''; lastSig = s; if (had && s) syncSoon(5000); } } catch (e) { /* */ }
    }

    /* ── 通知（別台推來的、交回來的） ── */
    function announce() {
        var seen = lsJ(K_SEEN, {}), me = dev().id, ch = false;
        pending().forEach(function (h) {
            var key = h.id + '@' + (h.upd || 0); if (seen[key]) return; seen[key] = 1; ch = true;
            toast('📥 「' + (h.fromName || '另一台') + '」推來一段對話「' + clip(h.title, 30) + '」，右下角可以接手', 6000);
            try { if (W.NovaNotify && W.NovaNotify.post) W.NovaNotify.post({ source: 'handoff', title: '📥 「' + (h.fromName || '另一台') + '」推來一段對話', body: '「' + clip(h.title, 60) + '」\n\n[✅ 接手](#nho:acc:' + h.id + ')　[✖ 不要](#nho:no:' + h.id + ')', os: true, osBody: clip(h.title, 60) }); } catch (e) { /* */ }
        });
        var H = heads();
        Object.keys(H).forEach(function (id) {   // 推出去被退回
            var h = H[id]; if (!h || !h.declined || h.holder !== me || h.declined.by === me) return;
            var key = 'no:' + h.id + '@' + (h.upd || 0); if (seen[key]) return; seen[key] = 1; ch = true;
            toast('「' + (h.declined.name || '對方') + '」沒有接手「' + clip(h.title, 30) + '」，這段對話留在這裡', 6000);
        });
        active().forEach(function (h) {   // 交回到這台
            if (h.closed || h.holder !== me || h.from === me) return;
            var key = 'back:' + h.id + '@' + (h.upd || 0); if (seen[key]) return; seen[key] = 1; ch = true;
            toast('↩️ 「' + clip(h.title, 30) + '」從「' + (h.fromName || '另一台') + '」交回來了，可以在這裡接著聊', 6000);
        });
        if (ch) { var ks = Object.keys(seen); if (ks.length > 200) ks.slice(0, ks.length - 200).forEach(function (k) { delete seen[k]; }); lsSet(K_SEEN, seen); }
    }

    /* ── 畫面：鎖住提示列、待接手卡片、推送視窗、設定區塊 ── */
    var B = 'padding:4px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.35);background:rgba(15,23,42,.6);color:inherit;font-size:12px;cursor:pointer';
    function el(id, css) { var e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.style.cssText = css; document.body.appendChild(e); } return e; }
    var barKey = '';
    function renderBar(force) {
        if (!document.body) return;
        var sid = curSid(), me = dev(), l = sid ? lockInfo(sid) : null, h = sid ? headOfSid(sid) : null;
        var others = h && !h.closed && h.holder === me.id ? Object.keys(h.members || {}).filter(function (id) { return id !== me.id && (id === h.origin || (h.acc && h.acc[id])); }) : [];
        var key = sid + '|' + ver + '|' + (l ? l.to : '') + '|' + others.join(',');
        if (key === barKey && !force) return; barKey = key;
        var bar = el('nova-ho-bar', 'position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:9000;display:none;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;font-size:12px;background:rgba(30,41,59,.92);color:#e2e8f0;border:1px solid rgba(148,163,184,.35);box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:92vw');
        if (l) {
            bar.innerHTML = '<span>🔒 這段對話正在「' + esc(l.to) + '」上進行，這裡只能看</span><button type="button" data-nho="take" style="' + B + '">📥 取回</button>';
        } else if (others.length) {
            var names = others.map(function (id) { return (h.members && h.members[id]) || devName(id); });
            bar.innerHTML = '<span>🔗 接力中：新的內容會自動同步給「' + esc(names.join('、')) + '」</span>'
                + (h.origin !== me.id ? '<button type="button" data-nho="back" style="' + B + '">↩ 交回「' + esc(h.originName || devName(h.origin)) + '」</button>' : '');
        } else { bar.style.display = 'none'; return; }
        bar.style.display = 'flex';
        var t = bar.querySelector('[data-nho="take"]'); if (t) t.onclick = function () { takeBack(sid); };
        var b = bar.querySelector('[data-nho="back"]'); if (b) b.onclick = function () { pushTo(sid, h.origin); };
    }
    var inboxKey = '';
    function renderInbox() {
        if (!document.body) return;
        var P = pending(), key = P.map(function (h) { return h.id + '@' + h.upd; }).join('|');
        if (key === inboxKey) return; inboxKey = key;
        var box = el('nova-ho-inbox', 'position:fixed;right:16px;bottom:96px;z-index:9001;display:none;flex-direction:column;gap:8px;max-width:320px');
        if (!P.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
        box.innerHTML = P.map(function (h) {
            return '<div style="padding:12px;border-radius:12px;background:rgba(30,41,59,.96);color:#e2e8f0;border:1px solid rgba(56,189,248,.45);box-shadow:0 6px 20px rgba(0,0,0,.3);font-size:13px">'
                + '<div style="font-weight:600;margin-bottom:4px">📥 「' + esc(h.fromName || '另一台') + '」推來一段對話</div>'
                + '<div style="opacity:.85;margin-bottom:8px">「' + esc(clip(h.title, 60)) + '」・' + esc(md(h.upd)) + '</div>'
                + '<div style="display:flex;gap:6px"><button type="button" data-nho-acc="' + esc(h.id) + '" style="' + B + ';border-color:rgba(56,189,248,.6)">✅ 接手</button><button type="button" data-nho-no="' + esc(h.id) + '" style="' + B + '">✖ 不要</button></div></div>';
        }).join('');
        box.style.display = 'flex';
        Array.prototype.forEach.call(box.querySelectorAll('[data-nho-acc]'), function (b) { b.onclick = function () { b.disabled = true; accept(b.getAttribute('data-nho-acc')); }; });
        Array.prototype.forEach.call(box.querySelectorAll('[data-nho-no]'), function (b) { b.onclick = function () { decline(b.getAttribute('data-nho-no')); }; });
    }
    function closePicker() { var o = document.getElementById('nova-ho-picker'); if (o) o.remove(); }
    function openPicker(sid) {
        sid = String(sid); var why = canPush(sid); if (why) { toast('⚠️ ' + why); return; }
        closePicker();
        var me = dev(), D = devs(), list = Object.keys(D).filter(function (id) { return id !== me.id; }).map(function (id) { return D[id]; }).sort(function (a, b) { return (b.seen || 0) - (a.seen || 0); });
        var cnt = {}; list.forEach(function (d) { cnt[d.name] = (cnt[d.name] || 0) + 1; });
        var isDef = me.name === defName();
        var ov = document.createElement('div'); ov.id = 'nova-ho-picker';
        ov.style.cssText = 'position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
        ov.innerHTML = '<div style="width:100%;max-width:380px;border-radius:14px;padding:16px;background:#0f172a;color:#e2e8f0;border:1px solid rgba(148,163,184,.3);font-size:13px">'
            + '<div style="font-weight:600;font-size:15px;margin-bottom:6px">📤 把這段對話推到…</div>'
            + '<div style="opacity:.8;margin-bottom:10px">「' + esc(clip(titleOf(sid), 50)) + '」（' + msgsOf(sid).length + ' 則訊息）。推過去後這裡會先鎖住，對方接著聊的內容會自動推回來。</div>'
            + '<label style="display:block;margin-bottom:10px">這台的名字' + (isDef ? '<span style="color:#fbbf24">（第一次使用，請取個好認的名字，例如「電腦1」）</span>' : '')
            + '<input id="nho-name" value="' + esc(me.name) + '" maxlength="30" style="display:block;width:100%;margin-top:4px;padding:6px 8px;border-radius:8px;border:1px solid ' + (isDef ? '#fbbf24' : 'rgba(148,163,184,.35)') + ';background:#1e293b;color:inherit"></label>'
            + (list.length ? '<div style="display:flex;flex-direction:column;gap:6px">' + list.map(function (d) {
                var nm = d.name + (cnt[d.name] > 1 ? '（' + String(d.id).slice(-4) + '）' : '');
                return '<button type="button" data-nho-to="' + esc(d.id) + '" style="' + B + ';text-align:left;padding:8px 10px;font-size:13px">' + (d.plat === 'android' ? '📱' : '💻') + ' ' + esc(nm) + '<span style="opacity:.6;font-size:11px">　最後上線 ' + esc(md(d.seen)) + '</span></button>';
            }).join('') + '</div>'
                : '<div style="opacity:.85;line-height:1.6">還沒看到其他裝置。請在另一台也打開 NOVA、連上 Google，確認「跨裝置同步」裡的「對話接力」是開著的；兩邊各同步一次後就會出現在這裡。</div>')
            + '<div style="display:flex;justify-content:space-between;gap:6px;margin-top:12px"><button type="button" id="nho-sync" style="' + B + '">🔄 重新整理裝置清單</button><button type="button" id="nho-cancel" style="' + B + '">取消</button></div></div>';
        document.body.appendChild(ov);
        ov.onclick = function (e) { if (e.target === ov) closePicker(); };
        ov.querySelector('#nho-cancel').onclick = closePicker;
        ov.querySelector('#nho-sync').onclick = async function () { this.disabled = true; this.textContent = '同步中…'; await syncNow(true); closePicker(); openPicker(sid); };
        Array.prototype.forEach.call(ov.querySelectorAll('[data-nho-to]'), function (b) {
            b.onclick = function () {
                var nm = String(ov.querySelector('#nho-name').value || '').trim();
                if (nm && nm !== dev().name) setName(nm);
                closePicker(); pushTo(sid, b.getAttribute('data-nho-to'));
            };
        });
    }
    function renderBox() {
        var box = document.getElementById('nova-handoff-box'); if (!box) return;
        var me = dev(), P = pending(), A = active();
        var row = function (h) {
            var mine = h.holder === me.id, st = h.closed ? '已結束' : mine ? '在這台進行' : '在「' + esc(h.holderName || devName(h.holder)) + '」進行';
            var btns = ['<button type="button" data-nhb="open" data-sid="' + esc(h.sid) + '" style="' + B + '">開啟</button>'];
            if (!h.closed && !mine) btns.push('<button type="button" data-nhb="take" data-sid="' + esc(h.sid) + '" style="' + B + '">📥 取回</button>');
            if (!h.closed && mine && h.origin !== me.id) btns.push('<button type="button" data-nhb="back" data-sid="' + esc(h.sid) + '" data-to="' + esc(h.origin) + '" style="' + B + '">↩ 交回</button>');
            if (!h.closed && h.origin === me.id) btns.push('<button type="button" data-nhb="end" data-id="' + esc(h.id) + '" style="' + B + '">結束接力</button>');
            return '<div style="padding:8px;border-radius:10px;border:1px solid rgba(148,163,184,.25);margin-top:6px"><div>「' + esc(clip(h.title, 40)) + '」</div>'
                + '<div class="ns-hint" style="opacity:.75;font-size:12px">' + st + '・從「' + esc(h.originName || devName(h.origin)) + '」開始・' + esc(md(h.upd)) + '</div>'
                + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + btns.join('') + '</div></div>';
        };
        box.innerHTML = '<div style="font-weight:600;margin-top:10px">🔁 對話接力</div>'
            + '<p class="ns-hint" style="font-size:12px;opacity:.8">在對話的「⋮」選單按「📤 推到其他裝置…」，整段對話推到另一台接著聊，新的內容會自動推回來。這台叫「' + esc(me.name) + '」（名字可以在上面改，或推送時改）。</p>'
            + (P.length ? '<div style="margin-top:6px;font-weight:600">📥 等你接手</div>' + P.map(function (h) {
                return '<div style="padding:8px;border-radius:10px;border:1px solid rgba(56,189,248,.45);margin-top:6px">「' + esc(clip(h.title, 40)) + '」・來自「' + esc(h.fromName || '') + '」'
                    + '<div style="display:flex;gap:6px;margin-top:6px"><button type="button" data-nhb="acc" data-id="' + esc(h.id) + '" style="' + B + '">✅ 接手</button><button type="button" data-nhb="no" data-id="' + esc(h.id) + '" style="' + B + '">✖ 不要</button></div></div>';
            }).join('') : '')
            + (A.length ? A.slice(0, 12).map(row).join('') : '<p class="ns-hint" style="font-size:12px;opacity:.7">目前沒有接力中的對話。</p>')
            + '<div style="display:flex;gap:8px;align-items:center;margin-top:8px"><button type="button" data-nhb="sync" style="' + B + '">🔄 立即同步</button><span class="ns-hint" style="font-size:12px;opacity:.75">' + esc(enabled() ? (lastInfo || '') : '「對話接力」同步開關是關的') + '</span></div>';
        Array.prototype.forEach.call(box.querySelectorAll('[data-nhb]'), function (b) {
            b.onclick = function () {
                var a = b.getAttribute('data-nhb');
                if (a === 'open') openSession(b.getAttribute('data-sid'));
                else if (a === 'take') takeBack(b.getAttribute('data-sid'));
                else if (a === 'back') pushTo(b.getAttribute('data-sid'), b.getAttribute('data-to'));
                else if (a === 'end') endHandoff(b.getAttribute('data-id'));
                else if (a === 'acc') { b.disabled = true; accept(b.getAttribute('data-id')); }
                else if (a === 'no') decline(b.getAttribute('data-id'));
                else if (a === 'sync') { b.disabled = true; b.textContent = '同步中…'; syncNow(true); }
            };
        });
    }
    function renderAll() { try { renderBar(); renderInbox(); renderBox(); } catch (e) { /* */ } }
    function mount() {
        if (document.getElementById('nova-handoff-box')) { renderBox(); return true; }
        var ps = document.getElementById('nova-psync-box'), host = ps ? ps.parentElement : (document.getElementById('tab-psync') || null);
        if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-handoff-box'; box.className = 'space-y-2';
        if (ps && ps.nextSibling) host.insertBefore(box, ps.nextSibling); else host.appendChild(box);
        renderBox(); return true;
    }

    /* ── 擋下鎖住對話的送出（主程式 handleSendMessage 開頭呼叫） ── */
    function blockSend() {
        var sid = curSid(), l = sid ? lockInfo(sid) : null; if (!l) return false;
        toast('🔒 這段對話正在「' + l.to + '」上進行；要在這裡繼續，請先按上方的「📥 取回」', 5000);
        renderBar(true);
        return true;
    }

    /* ── 掛進對話「⋮」選單 ── */
    function hookMenu() {
        if (W.__novaHandoffMenuHooked || typeof W.openChatItemMenu !== 'function' || typeof W._novaShowItemMenu !== 'function') return false;
        W.__novaHandoffMenuHooked = true;
        var origOpen = W.openChatItemMenu, origShow = W._novaShowItemMenu;
        W.openChatItemMenu = function (sid) { W.__novaHandoffSid = sid; try { return origOpen.apply(this, arguments); } finally { W.__novaHandoffSid = null; } };
        W._novaShowItemMenu = function (event, items) {
            var sid = W.__novaHandoffSid;
            if (sid != null && Array.isArray(items) && !isNotify(sid) && !isPrivate(sid)) {
                var me = dev(), l = lockInfo(sid), h = headOfSid(sid), add = [];
                if (l) add.push({ label: '📥 取回這段對話（目前在「' + l.to + '」）', icon: 'ph-bold ph-download-simple', onClick: function () { takeBack(sid); } });
                else {
                    add.push({ label: '📤 推到其他裝置…', icon: 'ph-bold ph-paper-plane-tilt', onClick: function () { openPicker(sid); } });
                    if (h && !h.closed && h.origin !== me.id) add.push({ label: '↩ 交回「' + (h.originName || devName(h.origin)) + '」', icon: 'ph-bold ph-arrow-u-up-left', onClick: function () { pushTo(sid, h.origin); } });
                }
                var at = items.length; for (var i = 0; i < items.length; i++) if (items[i] && items[i].danger) { at = i; break; }
                items = items.slice(0, at).concat(add, items.slice(at));
            }
            return origShow.call(this, event, items);
        };
        return true;
    }
    document.addEventListener('click', function (ev) {   // 通知對話裡的「接手／不要」連結
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#nho:"]') : null; if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        var m = String(a.getAttribute('href')).match(/^#nho:(acc|no):([\w.\-]+)$/); if (!m) return;
        var h = heads()[m[2]];
        if (!h || !pending().some(function (x) { return x.id === m[2]; })) { toast('這段接力已經處理過了'); return; }
        if (m[1] === 'acc') accept(m[2]); else decline(m[2]);
    }, true);

    /* ── 註冊 ── */
    var _reg = false;
    function register() {
        var ds = W.NovaDataSync; if (_reg || !ds || typeof ds.register !== 'function') return _reg;
        ds.register({ id: PID, label: '對話接力（把對話推到另一台接著聊）', file: FILE, merge: merge, collect: collect, apply: apply, after: function () { renderAll(); } });
        _reg = true; return true;
    }

    W.NovaHandoff = { VERSION: VERSION, FILE: FILE, dev: dev, setName: setName, devs: devs, heads: heads, pending: pending, active: active, isLocked: isLocked, lockInfo: lockInfo,
        canPush: canPush, pushTo: pushTo, takeBack: takeBack, accept: accept, decline: decline, endHandoff: endHandoff, blockSend: blockSend, openPicker: openPicker,
        syncNow: syncNow, register: register, mount: mount, renderSettings: renderBox, collect: collect, apply: apply, merge: merge,
        _t: { strip: strip, mergeChat: mergeChat, hash: hash, sig: sig, LIMIT: LIMIT, forgetBase: forgetBase } };

    var n = 0; (function boot() { var r = register(), m = mount(), k = hookMenu(); renderAll(); if ((r && m && k) || ++n > 120) return; setTimeout(boot, 500); })();
    setInterval(function () { watch(); renderBar(); renderInbox(); }, 2000);
    setInterval(function () { if (!document.hidden) syncNow(); }, POLL);
    setTimeout(function () { syncNow(); }, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) syncSoon(1500, true); });
})(window);
