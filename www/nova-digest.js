/*
  ════════════════════════════════════════════════════════════════
  nova-digest.js — 每日提醒（手機版）：收到的信＋寄出的信＋排程管理未完成事項，定時整理成一則提醒
  ════════════════════════════════════════════════════════════════
  目前版本：v1.0.0-android.1（對標桌面 nova-digest.js v1.0.0）
  最後更新：2026-12-11

  版本紀錄：
  v1.0.0-android.1 - App v2.6.185。新檔，移植桌面 nova-digest.js v1.0.0（排程判斷、整理規則、提示詞、不經 AI 的條列版與桌面相同）。
           與桌面版的差異：
           ① 只有 Gmail（使用者的 Outlook 是公司信箱，手機不串；之後若由電腦轉傳再另外處理）。信件不經 Python 引擎，
              直接用「Google 整合」已連接的 Gmail 唯讀授權在手機上讀（nova-google.js 的 _raw）：收件匣（上次提醒之後，至少 12 小時、
              最多 72 小時，最多 40 封）、寄件備份（followDays×2+1 天、3～14 天，最多 40 封），寄出的信再查同一串有沒有對方回覆
              （規則同桌面 main.py v0.8.93 的 _gmail_digest_core：我後來又在同一串寄過就以最後那封為準）；整體時間上限 45 秒，超過標「信件太多」。
           ② AI：有 Gemini 金鑰就直接呼叫最高級的已啟用 Gemini Flash（thinking low，不帶工具），沒有金鑰才用主程式的 fetchAIResponse
              配目前選的模型；都失敗就發不經 AI 的條列版。AI 只拿到每封信的前 500 字。
           ③ 寫進「📮 NOVA 通知」對話（nova-notify.js）並跳手機通知；點通知直接打開通知對話。
           ④ 設定卡片放在 設定 → Agent 與自主任務 → AI 自主任務 分頁最下方（#tab-autotask，「主動研究」卡片後面），下方也有「📮 NOVA 通知」的兩個開關。
           ⑤ 排程：NOVA 開著時每 30 秒檢查一次，App 回到前景時也立刻檢查；每個提醒時間每天最多跑一次（nova_digest_last），失敗 5 分鐘後重試。
           【只提醒，不動信箱】不寄信、不建草稿、不改已讀狀態。
           【限制】App 完全關閉時不會提醒（打開後在補提醒期限〔6 小時〕內補上）；「等對方回覆」與「答應要做的事」依信件內容判斷，可能漏掉或誤判。
  ════════════════════════════════════════════════════════════════
*/
(function () {
    'use strict';
    if (window.NovaDigest) return;

    var LS = 'nova_digest_v1', K_LAST = 'nova_digest_last', K_LAST_AT = 'nova_digest_last_at';
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var toast = function (m, d) { try { if (typeof window.showToast === 'function') window.showToast(m, d); } catch (e) { /* */ } };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var dayKey = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var lsGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } };
    var WD = ['日', '一', '二', '三', '四', '五', '六'];
    var CATCHUP_H = 6;

    var DEF = { enabled: false, times: ['08:30'], freq: 'daily', days: [1, 2, 3, 4, 5], mail: 'gmail',
        inbox: true, follow: true, followDays: 3, commit: true, sentSum: true, todos: true, catchup: true };

    // ───────────── 純邏輯 ─────────────
    function normTimes(v) {
        var arr = Array.isArray(v) ? v : String(v || '').split(/[,，、\s]+/);
        var out = [];
        arr.forEach(function (x) {
            var m = String(x || '').trim().match(/^(\d{1,2})[:：](\d{2})$/);
            if (!m) return;
            var h = +m[1], mi = +m[2];
            if (h > 23 || mi > 59) return;
            var t = pad(h) + ':' + pad(mi);
            if (out.indexOf(t) < 0) out.push(t);
        });
        return out.sort().slice(0, 6);
    }
    function norm(s) {
        s = s || {};
        var d = {};
        Object.keys(DEF).forEach(function (k) { d[k] = s[k] === undefined ? DEF[k] : s[k]; });
        d.enabled = !!d.enabled;
        d.times = normTimes(d.times); if (!d.times.length) d.times = DEF.times.slice();
        d.freq = ['daily', 'weekdays', 'custom'].indexOf(d.freq) >= 0 ? d.freq : 'daily';
        d.days = (Array.isArray(d.days) ? d.days : []).map(Number).filter(function (x) { return x >= 0 && x <= 6; });
        d.mail = d.mail === 'none' ? 'none' : 'gmail';   // 手機版只有 Gmail（桌面存的 outlook／both 一律當 Gmail）
        var fd = parseInt(d.followDays, 10); d.followDays = isFinite(fd) ? Math.max(1, Math.min(fd, 14)) : 3;
        ['inbox', 'follow', 'commit', 'sentSum', 'todos', 'catchup'].forEach(function (k) { d[k] = !!d[k]; });
        return d;
    }
    function load() { try { return norm(JSON.parse(lsGet(LS) || '{}')); } catch (e) { return norm({}); } }
    function save(d) { lsSet(LS, JSON.stringify(norm(d))); }
    function dayAllowed(st, d) {
        var w = d.getDay();
        if (st.freq === 'weekdays') return w >= 1 && w <= 5;
        if (st.freq === 'custom') return st.days.indexOf(w) >= 0;
        return true;
    }
    // 回傳現在該跑的提醒時間（'HH:MM'），以及錯過太久要標記跳過的時間
    function dueSlots(st, now, last) {
        var today = dayKey(now), run = null, skip = [];
        if (!dayAllowed(st, now)) return { run: null, skip: [] };
        st.times.forEach(function (t) {
            if (run || (last[t] === today)) return;
            var p = t.split(':'), due = new Date(now); due.setHours(+p[0], +p[1], 0, 0);
            if (now < due) return;
            var limit = st.catchup ? Math.min(due.getTime() + CATCHUP_H * 3600000, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).getTime()) : due.getTime() + 15 * 60000;
            if (now.getTime() > limit) skip.push(t); else run = t;
        });
        return { run: run, skip: skip };
    }
    function nextRun(st, now, last) {
        for (var i = 0; i < 8; i++) {
            var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
            if (!dayAllowed(st, d)) continue;
            for (var j = 0; j < st.times.length; j++) {
                var p = st.times[j].split(':'), due = new Date(d); due.setHours(+p[0], +p[1], 0, 0);
                if (i === 0 && (due < now || last[st.times[j]] === dayKey(now))) continue;
                return due;
            }
        }
        return null;
    }
    // 去掉回信裡引用的舊信
    function stripQuoted(t) {
        var lines = String(t || '').split(/\r?\n/), out = [];
        for (var i = 0; i < lines.length; i++) {
            var l = lines[i];
            if (/^\s*>/.test(l)) continue;
            if (/^\s*(On .+wrote:|.+於.+寫道[:：]|-{2,}\s*Original Message\s*-{2,}|-{2,}\s*原始郵件\s*-{2,}|寄件者[:：]|From:\s)/i.test(l)) break;
            out.push(l);
        }
        return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    function daysAgo(iso, now) { var t = new Date(iso).getTime(); return isNaN(t) ? null : (now.getTime() - t) / 86400000; }
    function md(iso) { var d = new Date(iso); return isNaN(d) ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    var clip = function (s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
    var AD_CATS = ['promotions', 'social', 'forums'];

    // 整理成交給 AI 的資料（同時算出不靠 AI 也能列的部分）
    function buildData(st, mails, todos, now) {
        var y0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1), y1 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        var inbox = [], follow = [], sentY = [], sentAll = [];
        mails.forEach(function (m) {
            var tag = mails.length > 1 ? (m.source === 'gmail' ? 'Gmail' : 'Outlook') : '';
            (m.inbox || []).forEach(function (x) {
                inbox.push({ src: tag, from: x.from, subject: x.subject, at: md(x.received), unread: !!x.unread, important: !!x.important,
                    ad: AD_CATS.indexOf(x.category) >= 0, text: clip(stripQuoted(x.body || x.snippet), 500), att: (x.attachments || []).slice(0, 5) });
            });
            (m.sent || []).forEach(function (x) {
                var age = daysAgo(x.sent, now), body = clip(stripQuoted(x.body || x.snippet), 500);
                var row = { src: tag, to: x.to, subject: x.subject, at: md(x.sent), days: age == null ? null : Math.round(age), text: body };
                sentAll.push(row);
                var t = new Date(x.sent);
                if (t >= y0 && t < y1) sentY.push(row);
                if (x.latest_in_thread !== false && x.replied === false && age != null && age >= st.followDays && x.to) follow.push(row);
            });
        });
        var isAI = window._novaTodoIsAI || function (t) { return !!(t && (t.isAutoTask || t.isAutoSearch)); };
        var isDone = window._novaTodoIsDone || function (t) { return !!t.done; };
        var td = (todos || []).filter(function (t) { return t && !isAI(t) && !isDone(t); }).map(function (t) {
            var due = t.alertTime ? new Date(t.alertTime) : null;
            return { text: clip(t.text, 200), due: due && !isNaN(due) ? md(due.toISOString()) : '', overdue: !!(due && due < now) };
        }).sort(function (a, b) { return (b.overdue - a.overdue); }).slice(0, 40);
        return { inbox: st.inbox ? inbox : [], follow: st.follow ? follow : [], sentY: st.sentSum ? sentY : [], sentAll: st.commit ? sentAll : [], todos: st.todos ? td : [] };
    }

    function buildPrompt(st, data, errs, now, slot) {
        var parts = [];
        parts.push('你是使用者的私人助理，現在要寫「每日提醒」。只做整理，不執行任何動作（不寄信、不建草稿、不改任何東西）。');
        parts.push('現在時間：' + now.toLocaleString('zh-TW', { hour12: false }) + '（' + slot + ' 的提醒）');
        parts.push('請用繁體中文（台灣）、Markdown、手機上好讀。只根據下面的資料寫，不要編造；沒有內容的段落整段省略（不要寫「無」）。'
            + '提到信件時寫出寄件人／收件人與主旨，讓使用者找得到。總長度盡量在 600 字內。段落順序：');
        var secs = [];
        if (st.inbox) secs.push('### 📬 需要你處理的來信 —— 從「收件匣」挑出需要回覆、決定或有期限的信（每封一行：誰・主旨・要你做什麼）；廣告、電子報、通知類（ad=true 或明顯是自動通知）不要列，最後用一句話帶過其餘封數');
        if (st.follow) secs.push('### ⏳ 等對方回覆 —— 「等回覆候選」裡的信都是你寄出超過 ' + st.followDays + ' 天、對方還沒回的；列出值得追的（收件人・主旨・寄出幾天），明顯不需要回的（例如純通知、謝謝信）不要列');
        if (st.commit) secs.push('### 🤝 你答應要做的事 —— 從「你寄出的信」找出你承諾要做的事（例如「我週五前寄給你」），寫出事項、對象、期限（信裡有的話），只列明確的承諾');
        if (st.sentSum) secs.push('### 📤 昨天寄出 —— 用 1～4 行概括昨天寄了哪些信');
        if (st.todos) secs.push('### ✅ 未完成事項 —— 排程管理裡還沒完成的事項，逾期的放前面並標「已逾期」');
        secs.push('### 🎯 今天建議先做 —— 綜合以上，最多 3 件，最重要的放第一');
        parts.push(secs.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n'));
        if (errs.length) parts.push('資料讀取問題（在最後用一行提醒使用者）：' + errs.join('；'));
        var payload = {};
        if (st.inbox) payload['收件匣'] = data.inbox;
        if (st.follow) payload['等回覆候選'] = data.follow;
        if (st.commit) payload['你寄出的信'] = data.sentAll.slice(0, 30);
        if (st.sentSum) payload['昨天寄出'] = data.sentY.map(function (x) { return { to: x.to, subject: x.subject, at: x.at }; });
        if (st.todos) payload['未完成事項'] = data.todos;
        parts.push('資料（JSON）：\n' + JSON.stringify(payload));
        return parts.join('\n\n');
    }

    // 不經 AI 的條列版（AI 失敗時用）
    function fallbackText(st, data, errs) {
        var out = [];
        if (st.inbox) {
            var keep = data.inbox.filter(function (x) { return !x.ad; });
            if (keep.length) out.push('### 📬 收到的信（' + keep.length + ' 封' + (data.inbox.length > keep.length ? '，另有 ' + (data.inbox.length - keep.length) + ' 封廣告／社群' : '') + '）\n'
                + keep.slice(0, 15).map(function (x) { return '- ' + (x.unread ? '🔵 ' : '') + x.from + '・' + x.subject + '（' + x.at + '）'; }).join('\n'));
        }
        if (st.follow && data.follow.length) out.push('### ⏳ 等對方回覆\n' + data.follow.slice(0, 12).map(function (x) { return '- ' + x.to + '・' + x.subject + '（' + x.days + ' 天前寄出）'; }).join('\n'));
        if (st.sentSum && data.sentY.length) out.push('### 📤 昨天寄出（' + data.sentY.length + ' 封）\n' + data.sentY.slice(0, 10).map(function (x) { return '- ' + x.to + '・' + x.subject; }).join('\n'));
        if (st.todos && data.todos.length) out.push('### ✅ 未完成事項\n' + data.todos.map(function (x) { return '- ' + (x.overdue ? '⚠️ 已逾期 ' : '') + x.text + (x.due ? '（' + x.due + '）' : ''); }).join('\n'));
        if (st.commit) out.push('_（「你答應要做的事」需要 AI 判讀，這次 AI 沒有回應所以略過）_');
        if (!out.length) out.push('今天沒有需要提醒的事 🎉');
        if (errs.length) out.push('⚠️ ' + errs.join('；'));
        return out.join('\n\n');
    }

    // ───────────── Gmail（手機直接讀；對應桌面 main.py 的 _gmail_digest_core）─────────────
    function b64dec(s) {
        try { var bin = atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')); var by = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(by); } catch (e) { return ''; }
    }
    function htmlToText(h) {
        return String(h || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
            .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n');
    }
    function parseMsg(m, bodyChars) {
        var H = {}; ((m.payload && m.payload.headers) || []).forEach(function (h) { var k = String(h.name || '').toLowerCase(); if (!(k in H)) H[k] = h.value || ''; });
        var plainT = '', htmlT = '', att = [];
        (function walk(p) {
            if (!p) return; var mt = p.mimeType || '';
            if (p.filename && p.body && (p.body.attachmentId || p.body.size)) att.push(p.filename);
            else if (mt === 'text/plain' && p.body && p.body.data && !plainT) plainT = b64dec(p.body.data);
            else if (mt === 'text/html' && p.body && p.body.data && !htmlT) htmlT = b64dec(p.body.data);
            (p.parts || []).forEach(walk);
        })(m.payload);
        var body = (plainT || htmlToText(htmlT) || '').replace(/\r/g, '').trim();
        var ms = parseInt(m.internalDate, 10) || 0;
        var labels = m.labelIds || [];
        return { id: m.id, thread_id: m.threadId || '', from: H.from || '', to: H.to || '', cc: H.cc || '', subject: H.subject || '（無主旨）',
            at: ms ? new Date(ms).toISOString() : '', ms: ms, labels: labels, unread: labels.indexOf('UNREAD') >= 0, snippet: m.snippet || '',
            body: body.slice(0, Math.max(bodyChars, 1)), attachments: att.slice(0, 8) };
    }
    async function gget(url) {
        var G = window.NovaGoogle; if (!G || !G._raw) throw new Error('Google 整合模組沒有載入');
        var r = await G._raw(url), t = await r.text(), j = null;
        try { j = JSON.parse(t); } catch (e) { j = null; }
        if (!r.ok) throw new Error(((j && j.error && (j.error.message || j.error)) || ('HTTP ' + r.status)) + '');
        return j || {};
    }
    async function pool(items, n, fn, deadline) {
        var out = new Array(items.length), i = 0, cut = false;
        async function worker() { while (i < items.length) { if (Date.now() > deadline) { cut = true; return; } var k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } } }
        var ws = []; for (var w = 0; w < Math.min(n, items.length); w++) ws.push(worker());
        await Promise.all(ws);
        return { out: out, cut: cut || i < items.length };
    }
    async function gmailDigest(hours, sentDays, opts) {
        opts = opts || {};
        var G = window.NovaGoogle;
        if (!G || !G._connected || !G._connected()) throw new Error('還沒連接 Google（請到 Google 整合 → 連接，勾選「Gmail 唯讀」）');
        if (G._has && !G._has('gmail')) throw new Error('目前的 Google 授權不含 Gmail（請到 Google 整合重新連接並勾選「Gmail 唯讀」）');
        var now = opts.now || new Date(), deadline = Date.now() + (opts.budgetMs || 45000), max = opts.max || 40, bodyChars = opts.bodyChars || 600, truncated = false;
        var BASEU = 'https://gmail.googleapis.com/gmail/v1/users/me/';
        async function ids(label, afterMs) {
            var q = 'after:' + Math.floor(afterMs / 1000), out = [], tok = '';
            while (out.length < max) {
                var j = await gget(BASEU + 'messages?labelIds=' + label + '&maxResults=' + Math.min(100, max - out.length) + '&q=' + encodeURIComponent(q) + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
                out = out.concat((j.messages || []).map(function (m) { return m.id; }));
                tok = j.nextPageToken || ''; if (!tok) break;
            }
            return out.slice(0, max);
        }
        var inIds = await ids('INBOX', now.getTime() - hours * 3600000);
        var r1 = await pool(inIds, 6, async function (id) { return parseMsg(await gget(BASEU + 'messages/' + id + '?format=full'), bodyChars); }, deadline);
        if (r1.cut) truncated = true;
        var inbox = r1.out.filter(Boolean).filter(function (p) { return p.labels.indexOf('SENT') < 0 && p.labels.indexOf('DRAFT') < 0; }).map(function (p) {
            var cat = (p.labels.filter(function (x) { return /^CATEGORY_/.test(x); })[0] || '').slice(9).toLowerCase();
            return { id: p.id, thread_id: p.thread_id, from: p.from, to: p.to, subject: p.subject, received: p.at, unread: p.unread, category: cat,
                important: p.labels.indexOf('IMPORTANT') >= 0, snippet: p.snippet, body: p.body, attachments: p.attachments };
        });
        var sent = [];
        if (Date.now() < deadline) {
            var sIds = await ids('SENT', now.getTime() - sentDays * 86400000);
            var r2 = await pool(sIds, 6, async function (id) { return parseMsg(await gget(BASEU + 'messages/' + id + '?format=full'), bodyChars); }, deadline);
            if (r2.cut) truncated = true;
            var thCache = {};
            var list = r2.out.filter(Boolean).filter(function (p) { return p.labels.indexOf('DRAFT') < 0; });
            var tids = []; list.forEach(function (p) { if (p.thread_id && tids.indexOf(p.thread_id) < 0) tids.push(p.thread_id); });
            var r3 = await pool(tids, 6, async function (tid) { thCache[tid] = await gget(BASEU + 'threads/' + tid + '?format=metadata&metadataHeaders=From'); return 1; }, deadline);
            if (r3.cut) truncated = true;
            sent = list.map(function (p) {
                var replied = null, replyFrom = '', latestMine = true, th = thCache[p.thread_id], tm = (th && th.messages) || [];
                if (tm.length) {
                    replied = false;
                    tm.forEach(function (m) {
                        var mms = parseInt(m.internalDate, 10); if (!isFinite(mms)) return;
                        var labs = m.labelIds || [];
                        if (mms <= p.ms || labs.indexOf('DRAFT') >= 0) return;
                        if (labs.indexOf('SENT') >= 0) latestMine = false;
                        else { replied = true; var h = ((m.payload && m.payload.headers) || []).filter(function (x) { return String(x.name).toLowerCase() === 'from'; })[0]; if (h) replyFrom = h.value || replyFrom; }
                    });
                }
                return { id: p.id, thread_id: p.thread_id, to: p.to, cc: p.cc, subject: p.subject, sent: p.at, snippet: p.snippet, body: p.body, attachments: p.attachments,
                    replied: replied, reply_from: replyFrom, latest_in_thread: latestMine };
            });
        } else truncated = true;
        return { source: 'gmail', inbox: inbox, sent: sent, inbox_hours: hours, sent_days: sentDays, truncated: truncated, generated: now.toISOString() };
    }

    // ───────────── AI 整理 ─────────────
    function geminiKey() { try { return (window.appState && appState.keys && appState.keys.gemini) || lsGet('nova_key_gemini') || ''; } catch (e) { return ''; } }
    function flashModel() {
        var list = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
        for (var i = 0; i < list.length; i++) { try { if (!window.novaModelEnabled || window.novaModelEnabled(list[i])) return list[i]; } catch (e) { return list[i]; } }
        return window.NOVA_GEMINI_MODEL_DEFAULT || 'gemini-3.6-flash';
    }
    async function callGemini(prompt) {
        var key = geminiKey(), model = flashModel(), ver = (typeof window._novaDrGeminiApiVer === 'function') ? window._novaDrGeminiApiVer(model) : 'v1beta';
        var gen = { maxOutputTokens: 4096 };
        try { var th = window._novaDrThinkingConfig && window._novaDrThinkingConfig(model, 'low'); if (th) gen.thinkingConfig = th; } catch (e) { /* */ }
        var ctl = new AbortController(), timer = setTimeout(function () { try { ctl.abort(); } catch (e) { /* */ } }, 120000), res;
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
    async function summarize(prompt) {
        var text;
        if (geminiKey()) text = await callGemini(prompt);
        else if (typeof window.fetchAIResponse === 'function') {
            var res = await window.fetchAIResponse(prompt, (window.appState && appState.currentModel) || 'gemini', { enableSearch: false, isAnalysis: true, noChatDecor: true, rawUserText: '' });
            text = typeof res === 'string' ? res : (res && res.text);
        } else throw new Error('沒有可用的 AI（請設定 Gemini 金鑰）');
        text = String(text || '').replace(/^```(?:markdown|md)?\s*/i, '').replace(/```\s*$/, '').trim();
        if (!text || text === '(無文字)') throw new Error('AI 沒有回應內容');
        return text;
    }

    var S = { busy: false, lastTry: 0, timer: null, lastErr: '' };
    async function run(slot, manual) {
        if (S.busy) return { skipped: 'busy' };
        S.busy = true;
        var st = load(), now = new Date(), errs = [];
        try {
            var lastAt = parseInt(lsGet(K_LAST_AT) || '0', 10) || 0;
            var hours = lastAt ? Math.ceil((now.getTime() - lastAt) / 3600000) : 24;
            hours = Math.max(manual ? 24 : 12, Math.min(hours, 72));
            var sentDays = Math.max(3, Math.min(st.followDays * 2 + 1, 14));
            var needMail = st.mail !== 'none' && (st.inbox || st.follow || st.commit || st.sentSum);
            var mails = [];
            if (needMail) {
                try { mails.push(await gmailDigest(hours, sentDays)); }
                catch (e) { errs.push('Gmail 讀取失敗：' + String((e && e.message) || e).slice(0, 160)); }
            }
            mails.forEach(function (m) { if (m.truncated) errs.push('Gmail 信件太多，這次只看了一部分'); });
            if (needMail && !mails.length && !st.todos) throw new Error(errs.join('；'));
            var data = buildData(st, mails, (window.appState && appState.todos) || [], now);
            var body, viaAI = true;
            try { body = await summarize(buildPrompt(st, data, errs, now, slot || '手動')); }
            catch (e) { viaAI = false; body = fallbackText(st, data, errs.concat(['AI 整理失敗（' + String((e && e.message) || e).slice(0, 80) + '），以下是原始條列'])); }
            var keepIn = data.inbox.filter(function (x) { return !x.ad; }).length;
            var osBody = [st.inbox && needMail ? '新信 ' + keepIn + ' 封' : '', st.follow && needMail ? '等回覆 ' + data.follow.length + ' 封' : '',
                st.todos ? '未完成 ' + data.todos.length + ' 項' : ''].filter(Boolean).join('、') || '點開 NOVA 查看';
            var title = '☀️ 每日提醒（' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' + (slot || pad(now.getHours()) + ':' + pad(now.getMinutes())) + (manual ? '・手動' : '') + '）';
            if (window.NovaNotify) window.NovaNotify.post({ source: 'digest', title: title, body: body, osBody: osBody });
            else if (typeof window.addMessage === 'function') window.addMessage('**' + title + '**\n\n' + body, 'ai');
            if (!manual || !lastAt) lsSet(K_LAST_AT, String(now.getTime()));
            S.lastErr = '';
            return { ok: true, viaAI: viaAI, errors: errs };
        } catch (e) {
            S.lastErr = String((e && e.message) || e);
            return { ok: false, error: S.lastErr };
        } finally { S.busy = false; }
    }

    function getLast() { try { return JSON.parse(lsGet(K_LAST) || '{}') || {}; } catch (e) { return {}; } }
    async function tick() {
        var st = load();
        if (!st.enabled || S.busy) return;
        var now = new Date(), last = getLast(), today = dayKey(now);
        var r = dueSlots(st, now, last);
        if (r.skip.length) { r.skip.forEach(function (t) { last[t] = today; }); lsSet(K_LAST, JSON.stringify(last)); }
        if (!r.run) return;
        if (Date.now() - S.lastTry < 5 * 60000) return;   // 失敗後 5 分鐘再試（手動執行不算）
        S.lastTry = Date.now();
        var res = await run(r.run, false);
        if (res && res.ok) { last = getLast(); last[r.run] = today; lsSet(K_LAST, JSON.stringify(last)); }
        renderSettings();
    }
    function start() {
        if (S.timer) return;
        S.timer = setInterval(tick, 30000);
        setTimeout(tick, 20000);
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(tick, 3000); });   // 手機：回到前景就檢查
    }

    // ───────────── 設定卡片（手機排版；放在 設定 → AI 自主任務 分頁最下方）─────────────
    var LB = 'display:flex;gap:8px;align-items:center;font-size:12px;color:#cbd5e1;min-height:32px;cursor:pointer';
    function cb(k, on, label) { return '<label style="' + LB + '"><input type="checkbox" data-dg="' + k + '"' + (on ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> ' + label + '</label>'; }
    function fmtDate(d) { return d ? (d.getMonth() + 1) + '/' + d.getDate() + '（' + WD[d.getDay()] + '）' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '—'; }
    var IN = 'background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:6px 8px;font-size:14px;';

    function mount() {
        var tab = document.getElementById('tab-autotask');
        if (!tab || document.getElementById('nova-digest-box')) return !!document.getElementById('nova-digest-box');
        var box = document.createElement('div');
        box.id = 'nova-digest-box';
        box.className = 'space-y-2 border border-slate-700 rounded-lg p-3';
        tab.appendChild(box);
        renderSettings();
        return true;
    }
    function renderSettings() {
        var box = document.getElementById('nova-digest-box');
        if (!box) return;
        var ae = document.activeElement;
        if (ae && box.contains(ae) && ae.tagName === 'INPUT' && (ae.type === 'text' || ae.type === 'number')) return;   // 正在打字就不重畫
        var st = load(), ns = window.NovaNotify ? window.NovaNotify.settings() : { os: true, routeSched: true };
        var lastAt = parseInt(lsGet(K_LAST_AT) || '0', 10) || 0;
        var nx = st.enabled ? nextRun(st, new Date(), getLast()) : null;
        var g = window.NovaGoogle, gOk = !!(g && g._connected && g._connected() && (!g._has || g._has('gmail')));
        var html = '<div class="flex items-center gap-2"><span class="text-xs font-bold text-amber-400">☀️ 每日提醒（Gmail＋未完成事項）</span></div>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">每天定時把收到的信、寄出的信與排程管理裡的未完成事項整理成一則提醒，寫進「📮 NOVA 通知」對話並跳手機通知。只提醒、不動信箱：不寄信、不建草稿、不改已讀。App 要開著（或在背景還沒被關掉）才會到點提醒。</p>'
            + (st.mail !== 'none' && !gOk ? '<p class="text-[10px] text-amber-400">⚠️ 還沒連接 Google 或沒有「Gmail 唯讀」授權：到 + 選單 → Google → 連接。</p>' : '')
            + '<label style="' + LB + '"><input type="checkbox" id="dg-enabled"' + (st.enabled ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> <b>開啟每日提醒</b></label>'
            + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">'
            + '<label class="text-[11px] text-slate-400">提醒時間（可多個，用逗號分開）<input type="text" id="dg-times" style="' + IN + 'width:150px;display:block" value="' + esc(st.times.join(', ')) + '" placeholder="08:30, 17:30"></label>'
            + '<label class="text-[11px] text-slate-400">頻率<select id="dg-freq" style="' + IN + 'display:block">'
            + [['daily', '每天'], ['weekdays', '週一到週五'], ['custom', '自訂星期']].map(function (o) { return '<option value="' + o[0] + '"' + (st.freq === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
            + '<label class="text-[11px] text-slate-400">信箱<select id="dg-mail" style="' + IN + 'display:block">'
            + [['gmail', 'Gmail'], ['none', '不讀信']].map(function (o) { return '<option value="' + o[0] + '"' + (st.mail === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
            + '</div>'
            + (st.freq === 'custom' ? '<div style="display:flex;gap:4px 12px;flex-wrap:wrap">' + WD.map(function (w, i) { return '<label style="' + LB + '"><input type="checkbox" data-dgday="' + i + '"' + (st.days.indexOf(i) >= 0 ? ' checked' : '') + ' style="width:18px;height:18px"> 週' + w + '</label>'; }).join('') + '</div>' : '')
            + '<div>'
            + cb('inbox', st.inbox, '📬 收件匣裡需要處理的來信')
            + '<label style="' + LB + '"><input type="checkbox" data-dg="follow"' + (st.follow ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> ⏳ 寄出超過 <input type="number" id="dg-fdays" min="1" max="14" value="' + st.followDays + '" style="' + IN + 'width:56px;padding:2px 4px"> 天對方還沒回</label>'
            + cb('commit', st.commit, '🤝 從寄出的信找出我答應要做的事')
            + cb('sentSum', st.sentSum, '📤 整理我昨天寄了什麼')
            + cb('todos', st.todos, '✅ 排程管理裡的未完成事項')
            + cb('catchup', st.catchup, '⏰ 錯過時間時，打開 App 後 6 小時內補提醒')
            + '</div>'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
            + '<button type="button" id="dg-run" class="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold">▶ 現在提醒一次</button>'
            + '<button type="button" id="dg-open" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">📮 打開通知對話</button>'
            + '</div>'
            + '<p class="text-[10px] text-slate-400" id="dg-status">' + (S.busy ? '整理中…' : ('上次：' + (lastAt ? fmtDate(new Date(lastAt)) : '還沒跑過') + (st.enabled ? '｜下次：' + fmtDate(nx) : '｜目前關閉')) + (S.lastErr ? '｜⚠️ ' + esc(S.lastErr.slice(0, 120)) : '')) + '</p>'
            + '<div style="border-top:1px dashed rgba(148,163,184,.3);padding-top:8px;margin-top:4px">'
            + '<p class="text-[11px] font-bold text-sky-400" style="margin-bottom:2px">📮 NOVA 通知對話（NOVA 自己發出的訊息都集中在這裡）</p>'
            + '<label style="' + LB + '"><input type="checkbox" data-nn="os"' + (ns.os ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 有新通知時跳手機通知</label>'
            + '<label style="' + LB + '"><input type="checkbox" data-nn="routeSched"' + (ns.routeSched ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> AI 排程任務的結果放進來（關掉就照舊寫在目前的對話）</label>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">主動研究的新發現也會放一份進來。AI 自主模式的排程任務仍在目前對話執行，通知對話只收到「已啟動」的提示。</p></div>';
        box.innerHTML = html;
        bind(box);
    }
    function bind(box) {
        var upd = function (fn) { var st = load(); fn(st); save(st); renderSettings(); };
        var g = function (id) { return box.querySelector('#' + id); };
        g('dg-enabled').onchange = function () {
            var on = this.checked; upd(function (st) { st.enabled = on; }); toast(on ? '☀️ 每日提醒已開啟' : '每日提醒已關閉'); if (on) start();
            if (on && window.NovaNotify && window.NovaNotify.settings().os) { try { var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; if (ln && ln.requestPermissions) ln.requestPermissions(); } catch (e) { /* */ } }
        };
        g('dg-times').onchange = function () {
            var t = normTimes(this.value);
            if (!t.length) { toast('⚠️ 時間格式請用 08:30 這種寫法'); this.value = load().times.join(', '); return; }
            this.blur(); upd(function (st) { st.times = t; });
        };
        g('dg-freq').onchange = function () { var v = this.value; upd(function (st) { st.freq = v; }); };
        g('dg-mail').onchange = function () { var v = this.value; upd(function (st) { st.mail = v; }); };
        g('dg-fdays').onchange = function () { var v = this.value; this.blur(); upd(function (st) { st.followDays = v; }); };
        g('dg-fdays').onclick = function (e) { e.stopPropagation(); e.preventDefault(); this.focus(); };
        box.querySelectorAll('[data-dg]').forEach(function (el) { el.onchange = function () { var k = el.getAttribute('data-dg'), on = el.checked; upd(function (st) { st[k] = on; }); }; });
        box.querySelectorAll('[data-dgday]').forEach(function (el) {
            el.onchange = function () {
                var d = +el.getAttribute('data-dgday'), on = el.checked;
                upd(function (st) { st.days = st.days.filter(function (x) { return x !== d; }); if (on) st.days.push(d); st.days.sort(); });
            };
        });
        box.querySelectorAll('[data-nn]').forEach(function (el) { el.onchange = function () { if (window.NovaNotify) window.NovaNotify.setSetting(el.getAttribute('data-nn'), el.checked); }; });
        g('dg-run').onclick = async function () {
            var b = this; b.disabled = true; b.textContent = '整理中…';
            var s = box.querySelector('#dg-status'); if (s) s.textContent = '讀取信件與未完成事項、交給 AI 整理中（約 10～60 秒）…';
            var r = await run('', true);
            b.disabled = false; b.textContent = '▶ 現在提醒一次';
            toast(r.ok ? '☀️ 每日提醒已寫進「📮 NOVA 通知」' + (r.errors && r.errors.length ? '（有部分資料讀取失敗，詳見提醒最後一行）' : '') : '⚠️ 每日提醒失敗：' + (r.error || ''), 6000);
            renderSettings();
        };
        g('dg-open').onclick = function () {
            if (!window.NovaNotify) return;
            try { var m = document.getElementById('settings-modal'); if (m) m.classList.add('hidden'); if (typeof window.closeSettings === 'function') window.closeSettings(); } catch (e) { /* */ }
            window.NovaNotify.open();
        };
    }

    window.NovaDigest = { VERSION: '1.0.0-android.1', load: load, save: save, run: run, tick: tick, renderSettings: renderSettings, mount: mount, gmailDigest: gmailDigest,
        _t: { normTimes: normTimes, norm: norm, dayAllowed: dayAllowed, dueSlots: dueSlots, nextRun: nextRun, stripQuoted: stripQuoted, buildData: buildData, buildPrompt: buildPrompt, fallbackText: fallbackText, parseMsg: parseMsg } };
    function boot() {
        start();
        if (!mount()) { var n = 0, t = setInterval(function () { if (mount() || ++n > 40) clearInterval(t); }, 500); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
