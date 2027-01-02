/* ═════════════════════════════════════════════════════════════════
   nova-outlook-md.js — 讀取獨立常駐 App（OWA 常駐同步器）產出的手機本機 outlook_sync.md
   目前版本：v1.0.0-android.1
   最後更新：2027-01-02

   用途：
   ① 透過既有原生外掛 NovaFiles（MANAGE_EXTERNAL_STORAGE）唯讀讀取手機共用儲存空間固定路徑
      Download/NOVA_Outlook/outlook_sync.md（檔名固定，由獨立常駐 App 定時覆寫更新）。
   ② 雙軌解析：優先解析檔尾 <!-- NOVA_OUTLOOK_DATA_V1 ... --> 結構化資料；若無則退回解析
      Markdown 標題與欄位（行事曆／收件匣／寄件備份、已讀／未讀狀態、保留外部來信 CAUTION 橫幅）。
   ③ 轉換為與桌面版／雲端分身（nova-cloud POST /sync/source 與 /sync/phone）100% 相容的
      outlook_mail（inbox＋sent）與 ocal（events）格式，同時提供主聊天與多 Bot 的
      outlook_emails_list／outlook_email_read／outlook_calendar_list 唯讀查詢。
   ═════════════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaOutlookMd) return;

    var VERSION = '1.0.0-android.1';
    var LS_KEY = 'nova_outlook_md_cfg_v1';
    var DEFAULT_REL_PATH = 'Download/NOVA_Outlook/outlook_sync.md';

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } }
    function pad2(n) { return String(n).padStart(2, '0'); }
    function clip(s, n) { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n) + '…' : s; }

    function loadCfg() {
        var d = {};
        try { d = JSON.parse(lsGet(LS_KEY) || '{}') || {}; } catch (e) { d = {}; }
        var rel = String(d.relPath || DEFAULT_REL_PATH).trim().replace(/^\/+/, '');
        if (!rel) rel = DEFAULT_REL_PATH;
        return {
            enabled: d.enabled !== false,
            relPath: rel
        };
    }

    function saveCfg(patch) {
        var cur = loadCfg();
        var next = {
            enabled: patch && patch.enabled !== undefined ? !!patch.enabled : cur.enabled,
            relPath: patch && patch.relPath !== undefined
                ? (String(patch.relPath || '').trim().replace(/^\/+/, '') || DEFAULT_REL_PATH)
                : cur.relPath
        };
        lsSet(LS_KEY, JSON.stringify(next));
        return next;
    }

    function NF() {
        try { return W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NovaFiles; }
        catch (e) { return null; }
    }

    async function accessInfo() {
        var nf = NF();
        if (!nf || !nf.hasAccess) return { available: false, granted: false, root: '/storage/emulated/0' };
        try {
            var r = await nf.hasAccess();
            return {
                available: true,
                granted: !!(r && r.granted),
                root: (r && r.root) ? String(r.root).replace(/\/+$/, '') : '/storage/emulated/0'
            };
        } catch (e) {
            return { available: true, granted: false, root: '/storage/emulated/0', error: String((e && e.message) || e) };
        }
    }

    async function requestAccess() {
        var nf = NF();
        if (!nf || !nf.requestAccess) throw new Error('目前環境沒有 NovaFiles 原生檔案外掛');
        return nf.requestAccess();
    }

    function shortHash(s) {
        s = String(s || '');
        var h = 2166136261;
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return 'om_' + h.toString(36);
    }

    function fmtLocalIso(ms) {
        var d = new Date(ms);
        if (isNaN(d.getTime())) d = new Date();
        return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
            + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    }

    function parseHmToken(tok) {
        tok = String(tok || '').trim();
        var m = tok.match(/^(上午|下午|清晨|中午|晚上|凌晨)?\s*(\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i);
        if (!m) return null;
        var hh = parseInt(m[2], 10), mm = parseInt(m[3], 10);
        var zh = m[1] || '', ap = (m[4] || '').toUpperCase();
        if ((zh === '下午' || zh === '晚上' || ap === 'PM') && hh < 12) hh += 12;
        if ((zh === '凌晨' || ap === 'AM') && hh === 12) hh = 0;
        if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
        return pad2(hh) + ':' + pad2(mm) + ':00';
    }

    // 將行事曆項目的 date + timeRange 轉成雲端分身（digest.py / triage.py）相容的 ISO local start / end
    function normalizeEvent(ev, idx) {
        ev = ev || {};
        var date = String(ev.date || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            var ms0 = String(ev.start || '').slice(0, 10);
            date = /^\d{4}-\d{2}-\d{2}$/.test(ms0) ? ms0 : fmtLocalIso(Date.now()).slice(0, 10);
        }
        var tr = String(ev.timeRange || '').trim();
        var allDay = !!ev.all_day || /^(全天|整天|all[- ]?day)$/i.test(tr);
        var startIso = date + 'T09:00:00';
        var endIso = date + 'T10:00:00';

        if (allDay) {
            startIso = date + 'T00:00:00';
            endIso = date + 'T00:00:00';
        } else if (tr) {
            var parts = tr.split(/\s*(?:[-–~至到]|to)\s*/i);
            var t1 = parseHmToken(parts[0]);
            var t2 = parts[1] ? parseHmToken(parts[1]) : null;
            if (t1) {
                startIso = date + 'T' + t1;
                if (t2) {
                    endIso = date + 'T' + t2;
                } else {
                    var dStart = new Date(startIso);
                    endIso = !isNaN(dStart.getTime()) ? fmtLocalIso(dStart.getTime() + 3600000) : (date + 'T' + t1);
                }
            } else if (ev.start && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(ev.start))) {
                startIso = String(ev.start).slice(0, 19);
                endIso = (ev.end && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(ev.end))) ? String(ev.end).slice(0, 19) : startIso;
            }
        } else if (ev.start && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(ev.start))) {
            startIso = String(ev.start).slice(0, 19);
            endIso = (ev.end && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(ev.end))) ? String(ev.end).slice(0, 19) : startIso;
        }

        var summary = String(ev.summary || '(無標題)').trim();
        var id = String(ev.id || shortHash('ev|' + date + '|' + startIso + '|' + summary + '|' + idx));
        return {
            id: id,
            date: date,
            timeRange: allDay ? '全天' : (tr || (startIso.slice(11, 16) + ' - ' + endIso.slice(11, 16))),
            summary: summary,
            start: startIso,
            end: endIso,
            all_day: allDay,
            location: String(ev.location || '').trim(),
            meeting_status: 1,
            response: 3,
            recurring: !!ev.recurring
        };
    }

    function normalizeMail(m, isInbox, idx) {
        m = m || {};
        var subj = String(m.subject || '(無主旨)').trim();
        var peer = String(isInbox ? (m.from || '') : (m.to || m.from || '')).trim();
        var rawIso = String(isInbox ? (m.received || '') : (m.sent || '')).trim();
        var dayKey = String(m.dayKey || '').trim();
        var todayKey = fmtLocalIso(Date.now()).slice(0, 10);
        var firstSeenMs = +m.firstSeenMs || 0;

        // 若當天新抓到的信只有日期（T12:00:00），改用首次發現時間，避免被雲端 triage since_ms 誤判為幾小時前的舊信
        if (rawIso.slice(11) === '12:00:00' && dayKey === todayKey && firstSeenMs > 0) {
            rawIso = fmtLocalIso(firstSeenMs);
        } else if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(rawIso)) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) rawIso = dayKey + 'T12:00:00';
            else if (+m.timestampMs > 0) rawIso = fmtLocalIso(+m.timestampMs);
            else rawIso = fmtLocalIso(Date.now());
        }

        var fullBody = String(m.body || '').trim();
        var snippet = String(m.snippet || '').trim();
        if (!snippet && fullBody) snippet = clip(fullBody.replace(/\s+/g, ' '), 240);
        var rawKey = String(m.id || m.convId || m.key || (peer + '|' + subj + '|' + rawIso.slice(0, 10) + '|' + idx));
        var id = rawKey.length <= 64 && !/\s/.test(rawKey) ? rawKey : shortHash(rawKey);
        var unread = isInbox ? !!m.unread : false;
        var important = !!m.important || /(urgent|important|action required|急件|緊急|重要|請盡快|盡快回覆)/i.test(subj + ' ' + snippet);

        var out = {
            id: id,
            subject: subj,
            dateDisplay: String(m.dateDisplay || rawIso.replace('T', ' ').slice(0, 16)),
            dayKey: rawIso.slice(0, 10),
            unread: unread,
            important: important,
            threadCount: Math.max(1, parseInt(m.threadCount, 10) || 1),
            snippet: snippet,
            body: fullBody || snippet
        };
        if (isInbox) {
            out.from = peer || '(未知寄件者)';
            out.received = rawIso;
        } else {
            out.to = peer || '(收件者)';
            out.sent = rawIso;
            out.replied = m.replied !== undefined ? !!m.replied : false;
            out.latest_in_thread = m.latest_in_thread !== false;
        }
        return out;
    }

    // 備援純 Markdown 結構解析（當檔案沒有 NOVA_OUTLOOK_DATA_V1 註解時也能正常讀出）
    function parseMarkdownFallback(mdText) {
        var text = String(mdText || '').replace(/\r\n/g, '\n');
        var updatedAt = 0;
        var mUpd = text.match(/-\s*最後更新[:：]\s*(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?)/);
        if (mUpd) {
            var dt = new Date(mUpd[1].replace(' ', 'T'));
            if (!isNaN(dt.getTime())) updatedAt = dt.getTime();
        }

        var inbox = [], sent = [], events = [];
        var sections = text.split(/\n(?=##\s+)/);
        sections.forEach(function (sec) {
            if (/^##\s+📅\s*行事曆/.test(sec)) {
                var curDate = fmtLocalIso(Date.now()).slice(0, 10);
                sec.split('\n').forEach(function (line) {
                    var mh = line.match(/^###\s+.*?\((\d{4}-\d{2}-\d{2})\)/) || line.match(/^###\s+.*?（(\d{4}-\d{2}-\d{2})）/);
                    if (mh) { curDate = mh[1]; return; }
                    var me = line.match(/^-\s+\*\*(.+?)\*\*｜([^｜\n]+)(?:｜地點[:：](.+))?$/);
                    if (me) {
                        var tr = me[1].trim(), d = curDate;
                        var md2 = tr.match(/^(\d{4}-\d{2}-\d{2})\s+(.+)$/);
                        if (md2) { d = md2[1]; tr = md2[2]; }
                        events.push({ date: d, timeRange: tr, summary: me[2].trim(), location: (me[3] || '').trim() });
                    }
                });
            } else if (/^##\s+📥\s*收件匣/.test(sec) || /^##\s+📤\s*寄件備份/.test(sec)) {
                var isIn = /^##\s+📥/.test(sec);
                var blocks = sec.split(/\n(?=###\s+\d+\.\s+)/).slice(1);
                blocks.forEach(function (blk, idx) {
                    var lines = blk.split('\n');
                    var head = lines[0] || '';
                    var hm = head.match(/^###\s+\d+\.\s+(?:\[(未讀|已讀)\]\s+)?(.+)$/);
                    if (!hm) return;
                    var unread = hm[1] === '未讀';
                    var subject = hm[2].trim();
                    var peer = '', dateDisp = '', bodyLines = [], inBody = false;
                    for (var i = 1; i < lines.length; i++) {
                        var l = lines[i];
                        if (/^---\s*$/.test(l) || /^<!--/.test(l)) break;
                        if (!inBody) {
                            var ms = l.match(/^-\s+\*\*狀態\*\*[:：]\s*(.+)$/);
                            if (ms) { if (/未讀/.test(ms[1])) unread = true; continue; }
                            var mp = l.match(/^-\s+\*\*(?:寄件者|收件者)\*\*[:：]\s*(.+)$/);
                            if (mp) { peer = mp[1].trim(); continue; }
                            var md = l.match(/^-\s+\*\*日期\*\*[:：]\s*(.+)$/);
                            if (md) { dateDisp = md[1].trim(); continue; }
                            if (/^-\s+\*\*內文\*\*[:：]/.test(l)) { inBody = true; continue; }
                        } else {
                            bodyLines.push(l);
                        }
                    }
                    var bodyTxt = bodyLines.join('\n').trim();
                    if (bodyTxt === '（無內文）') bodyTxt = '';
                    var row = { subject: subject, unread: unread, dateDisplay: dateDisp, body: bodyTxt, snippet: clip(bodyTxt.replace(/\s+/g, ' '), 240) };
                    if (/^\d{4}[\/-]\d{1,2}[\/-]\d{1,2}/.test(dateDisp)) {
                        var p = dateDisp.split(/[\/-\s]/);
                        row.dayKey = p[0] + '-' + pad2(+p[1]) + '-' + pad2(+p[2]);
                    }
                    if (isIn) { row.from = peer; inbox.push(row); }
                    else { row.to = peer; sent.push(row); }
                });
            }
        });

        return { updatedAt: updatedAt || Date.now(), inbox: inbox, sent: sent, events: events };
    }

    function parseMarkdownText(mdText) {
        var text = String(mdText || '');
        if (!text.trim()) throw new Error('outlook_sync.md 內容為空');

        var raw = null;
        var m = text.match(/<!--\s*NOVA_OUTLOOK_DATA_V1\s*\r?\n([\s\S]*?)\r?\n-->/);
        if (m && m[1]) {
            try {
                raw = JSON.parse(m[1].replace(/--\\u003e/g, '-->'));
            } catch (e) {
                raw = null;
            }
        }
        if (!raw) {
            raw = parseMarkdownFallback(text);
        }

        var inbox = (Array.isArray(raw.inbox) ? raw.inbox : []).map(function (x, i) { return normalizeMail(x, true, i); });
        var sent = (Array.isArray(raw.sent) ? raw.sent : []).map(function (x, i) { return normalizeMail(x, false, i); });
        var events = (Array.isArray(raw.events) ? raw.events : []).map(function (x, i) { return normalizeEvent(x, i); });

        return {
            ok: true,
            updatedAt: +raw.updatedAt || Date.now(),
            updatedIso: raw.updatedIso || fmtLocalIso(+raw.updatedAt || Date.now()).replace('T', ' '),
            mailDays: +raw.mailDays || 7,
            calDays: +raw.calDays || 7,
            unreadCount: inbox.filter(function (x) { return x.unread; }).length,
            inbox: inbox,
            sent: sent,
            events: events
        };
    }

    var _lastStatus = { ok: false, at: 0, fileUpdatedAt: 0, path: '', inbox: 0, unread: 0, sent: 0, events: 0, error: '' };

    async function readSnapshot() {
        var cfg = loadCfg();
        if (!cfg.enabled) throw new Error('尚未啟用本機 OWA Markdown 讀取');
        var acc = await accessInfo();
        if (!acc.available) throw new Error('NovaFiles 外掛未載入（請在 Android App 環境使用）');
        var fullPath = acc.root + '/' + cfg.relPath;
        if (!acc.granted) {
            _lastStatus = { ok: false, at: Date.now(), fileUpdatedAt: 0, path: fullPath, inbox: 0, unread: 0, sent: 0, events: 0, error: '尚未授權「所有檔案存取」權限' };
            throw new Error('尚未授權 NOVA「所有檔案存取」權限（請在每日提醒卡片點「授權所有檔案存取」）');
        }
        var nf = NF();
        var st = await nf.stat({ path: fullPath });
        if (!st || !st.exists) {
            _lastStatus = { ok: false, at: Date.now(), fileUpdatedAt: 0, path: fullPath, inbox: 0, unread: 0, sent: 0, events: 0, error: '找不到檔案 ' + fullPath };
            throw new Error('找不到 ' + fullPath + '（請先在獨立「OWA 常駐同步」App 執行一次同步）');
        }
        var r = await nf.readText({ path: fullPath, max: 2 * 1024 * 1024 });
        var parsed = parseMarkdownText((r && r.text) || '');
        parsed.path = fullPath;
        _lastStatus = {
            ok: true,
            at: Date.now(),
            fileUpdatedAt: parsed.updatedAt,
            path: fullPath,
            inbox: parsed.inbox.length,
            unread: parsed.unreadCount,
            sent: parsed.sent.length,
            events: parsed.events.length,
            error: ''
        };
        return parsed;
    }

    function resolveDayKey(dateArg) {
        if (!dateArg) return '';
        var s = String(dateArg).trim().toLowerCase();
        var now = new Date();
        if (s === 'today' || s === '今天' || s === '今日') return fmtLocalIso(now.getTime()).slice(0, 10);
        if (s === 'yesterday' || s === '昨天' || s === '昨日') return fmtLocalIso(now.getTime() - 86400000).slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        return '';
    }

    // ── 提供給多 Bot 與主聊天的唯讀工具介面 ──
    async function emailsList(a) {
        a = a || {};
        var snap = await readSnapshot();
        var list = snap.inbox.slice();
        var hasFilter = false;

        if (a.unread_only === true || a.unread_only === 'true') {
            hasFilter = true;
            list = list.filter(function (m) { return !!m.unread; });
        }
        var dk = resolveDayKey(a.date);
        if (dk) {
            hasFilter = true;
            list = list.filter(function (m) { return m.dayKey === dk; });
        } else if (a.days) {
            var nd = Math.max(1, Math.min(30, parseInt(a.days, 10) || 7));
            var cut = Date.now() - nd * 86400000;
            hasFilter = true;
            list = list.filter(function (m) { var t = new Date(m.received).getTime(); return !isNaN(t) && t >= cut; });
        }
        if (a.sender) {
            var sq = String(a.sender).trim().toLowerCase();
            if (sq) {
                hasFilter = true;
                list = list.filter(function (m) { return String(m.from || '').toLowerCase().indexOf(sq) >= 0; });
            }
        }
        if (a.query) {
            var q = String(a.query).trim().toLowerCase();
            if (q) {
                hasFilter = true;
                list = list.filter(function (m) {
                    return (String(m.subject || '') + ' ' + String(m.from || '') + ' ' + String(m.body || '') + ' ' + String(m.snippet || '')).toLowerCase().indexOf(q) >= 0;
                });
            }
        }

        var total = list.length;
        var max = Math.min(50, Math.max(1, parseInt(a.max_results, 10) || 20));
        var withBody = a.with_body === true || a.with_body === 'true';
        var bodyChars = Math.min(4000, Math.max(100, parseInt(a.body_chars, 10) || 600));

        var messages = list.slice(0, max).map(function (m) {
            var row = {
                id: m.id,
                entry_id: m.id,
                from: m.from,
                subject: m.subject,
                received: m.received,
                unread: m.unread,
                snippet: withBody ? clip(m.body || m.snippet, bodyChars) : clip(m.snippet, 220)
            };
            if (withBody) row.body = clip(m.body || m.snippet, bodyChars);
            return row;
        });

        var out = { messages: messages, snapshotUpdated: snap.updatedIso };
        if (hasFilter) out.total = total;
        return out;
    }

    async function emailRead(a) {
        a = a || {};
        var want = String(a.entry_id || a.id || '').trim();
        if (!want) throw new Error('請提供 entry_id（先呼叫 outlook_emails_list 取得信件代號）');
        var snap = await readSnapshot();
        var all = snap.inbox.concat(snap.sent);
        var hit = all.find(function (m) { return m.id === want; });
        if (!hit && /^m\d+$/i.test(want)) {
            var idx = parseInt(want.slice(1), 10) - 1;
            if (idx >= 0 && idx < snap.inbox.length) hit = snap.inbox[idx];
        }
        if (!hit) {
            var low = want.toLowerCase();
            hit = all.find(function (m) { return String(m.subject || '').toLowerCase().indexOf(low) >= 0; });
        }
        if (!hit) throw new Error('在目前 outlook_sync.md 快照中找不到信件：' + want);
        var maxChars = Math.min(12000, Math.max(300, parseInt(a.max_chars, 10) || 6000));
        var whoLine = hit.from ? ('寄件者：' + hit.from) : ('收件者：' + (hit.to || ''));
        var stateLine = hit.from ? ('狀態：' + (hit.unread ? '未讀' : '已讀')) : '狀態：已寄出';
        var whenLine = '日期：' + (hit.dateDisplay || hit.received || hit.sent || '');
        return whoLine + '\n主旨：' + hit.subject + '\n' + whenLine + '\n' + stateLine
            + '\n（快照更新時間：' + snap.updatedIso + '）\n\n'
            + String(hit.body || hit.snippet || '（無內文）').slice(0, maxChars);
    }

    async function calendarList(a) {
        a = a || {};
        var snap = await readSnapshot();
        var rg = String(a.range || 'week').toLowerCase();
        var days = rg === 'day' ? 1 : (rg === 'month' ? 30 : 7);
        var now = new Date();
        var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();
        var t1 = t0 + (days === 1 ? 2 * 86400000 : (days + 1) * 86400000);
        var q = String(a.q || '').trim().toLowerCase();

        var evs = snap.events.filter(function (e) {
            var ms = new Date(e.start).getTime();
            if (!isNaN(ms) && (ms < t0 || ms >= t1)) return false;
            if (q && (String(e.summary || '') + ' ' + String(e.location || '')).toLowerCase().indexOf(q) < 0) return false;
            return true;
        });
        return { events: evs, snapshotUpdated: snap.updatedIso };
    }

    W.NovaOutlookMd = {
        VERSION: VERSION,
        DEFAULT_REL_PATH: DEFAULT_REL_PATH,
        loadCfg: loadCfg,
        saveCfg: saveCfg,
        enabled: function () { return loadCfg().enabled; },
        accessInfo: accessInfo,
        requestAccess: requestAccess,
        parseMarkdownText: parseMarkdownText,
        readSnapshot: readSnapshot,
        lastStatus: function () { return Object.assign({}, _lastStatus); },
        emailsList: emailsList,
        emailRead: emailRead,
        calendarList: calendarList
    };
})(window);
