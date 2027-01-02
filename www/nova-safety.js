/* ═══════════════════════════════════════════════════════════
   nova-safety.js — 執行安全（手機版）：沒人在場時的確認、自主任務續跑點、更新後自動檢查
   目前版本：v1.0.8-android.1（對標桌面 nova-safety.js v1.0.0 的①②⑥）
   最後更新：2027-01-02

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.8-android.1 (2027-01-02) App v2.6.221。更新後自動檢查多看新檔 nova-outlook-md.js（NovaOutlookMd）。
   v1.0.7-android.1 (2026-12-22) App v2.6.217。更新後自動檢查多看新檔 nova-watch.js（NovaWatch）。
   v1.0.6-android.1 (2026-12-22) App v2.6.215。白晝對比修正、設定說明收成 ⓘ 已拿掉，自動檢查不再看 NovaLightContrast、NovaNsInfo。
   v1.0.5-android.1 (2026-12-22) App v2.6.214。更新後自動檢查多看 nova-light-contrast.js（NovaLightContrast）與 nova-ns-info.js（NovaNsInfo）。
   v1.0.4-android.1 (2026-12-21) App v2.6.204。更新後自動檢查多看 nova-triggers.js（NovaTriggers）。
   v1.0.3-android.1 (2026-12-21) App v2.6.203。更新後自動檢查多看 nova-goals.js（NovaGoals）。
   v1.0.2-android.1 (2026-12-21) App v2.6.202。沒人在場時的螢幕確認改呼叫對外的 NovaSafety.notifyAsk（原本呼叫內部函式），
            讓 nova-approvals.js 能把這個確認也放進「🗳 等你決定」、從通知直接按允許／拒絕。更新後自動檢查多看 nova-pbudget／nova-ideas／nova-approvals／nova-health 是否載入。
   v1.0.1-android.1 (2026-12-19) App v2.6.196。更新後自動檢查多看新檔 nova-failover.js（NovaFailover 有沒有載入、版本與快取參數是否一致），
            另外檢查 window.fetch 有沒有被模型備援包住（沒有＝備援不會動作，列為提醒）。
   v1.0.0-android.1 (2026-12-19) App v2.6.195。新檔，移植桌面 nova-safety.js v1.0.0（比照 Hermes Agent 的執行安全）裡手機用得到的三項
            （使用者要求「照建議全做」；搭配 nova-app-main.js v1.5.54、nova-fc.js v1.2.0、nova-caps.js v1.1.0-android.1、telegram.js v2.6.195、
            index.html〔載入這個檔＋最前面記錄載入錯誤的小腳本〕）。手機不需要的：工具延遲載入、Python 隔離環境、匯入技能前掃描、改檔前檢查點。
            ① 沒人在場時的確認（精簡版，不做 Telegram 按鈕）：
               ・during(label, fn)：這段期間算「沒人在場」——Telegram 傳來的訊息、排程任務觸發、從它們啟動的自主任務。可以重疊（各自記，不互相蓋掉）。
               ・unattended()：目前是不是沒人在場（回傳來源名稱，例如「Telegram」「排程」；有人在場回傳空字串）。
               ・包住 window.showConfirm：沒人在場時跳出的確認框照樣顯示，同時推到「📮 NOVA 通知」和手機通知、Telegram（有設定的話），
                 寫明要開 NOVA 按確認；等待時間（預設 30 分鐘，可設 1～240）到了還沒人按＝拒絕，關掉確認框並再通知一次「沒有執行」。
                 有人在場時完全照舊（不逾時、不通知）。
               ・forceConfirm(tool)：沒人在場時，高風險工具（Termux／Python、遠端 MCP、本地技能、工作資料夾的寫入，或名稱像寄送、刪除、
                 執行、發佈、付款、上傳、推送的）就算平常設成免確認也要先確認（nova-fc.js 呼叫）。NOVA 功能與筆記有自己的規則，不套用。
               ・notifyAsk()／notifyTimeout()：給 nova-caps.js 的底部確認面板用（同樣的通知與等待時間）。
               ・設定：localStorage nova_unattended_guard（'0' 關閉，預設開）、nova_unattended_wait_min（1～240，預設 30）。
               ・紀錄：localStorage nova_safety_log（最近 100 筆：時間、來源、問了什麼〔前 80 字〕、結果：允許／拒絕／逾時）。
            ② 自主任務續跑點：
               ・saveResume(ck)：自主任務每一回合開始前存一份（目標、做到第幾回合、歷史最後 30 筆〔已裁短〕、是不是畫面模式、規劃）。
               ・keepResume(id, 原因)／dropResume(id)：任務自己結束時（完成、AI 判斷做不到、你中止、達回合上限、連續格式錯誤）刪掉；
                 因為逾時或錯誤中止的留著並記原因；NOVA 被系統關掉、當機的本來就留著。最多留 5 個、7 天。
               ・openResume(前綴)（/resume）：列出中斷的任務，選一個「接著做」或「捨棄」；/resume <編號開頭> 直接接著做。
               ・開 App 後 25 秒，有中斷的任務就在下方出現提示「接著做／看全部／捨棄」。設定：nova_resume_enabled（'0' 關閉）。
               ・接著做 = novaAutoTask.run(目標, { resume: 續跑點 })：不重新規劃、從那一回合重新判斷，歷史最前面多一筆「從中斷處接著做」。
            ⑥ 更新後自動檢查：
               ・smoke()：純讀取、不連外。檢查 ① 載入時有沒有檔案讀不到或執行出錯（index.html 最前面的小腳本記在 window._novaLoadErr）；
                 ② 主要模組有沒有載入（只檢查 index.html 有載入的檔案）；③ index.html 與 nova-app-main.js 版本一致、幾個模組的版本與快取參數一致
                 （不一致多半是 WebView 還在用舊檔）；④ 工具呼叫來源（NOVA 功能、內建）有註冊；⑤ App 裡有原生「App 關掉時也提醒」；⑥ 本機儲存可寫。
               ・版本（NOVA_INDEX_VERSION）跟上次檢查過的不同時，開 App 後 60 秒自動跑一次，結果寫進「📮 NOVA 通知」（有問題才跳手機通知，不推 Telegram）。
                 設定：nova_smoke_auto（'0' 關閉）。設定卡片可以手動跑。
            ★ 設定卡片「🛡️ 執行安全」放在 設定 › AI 自主任務 分頁（#nova-safety-box）。
            【誠實限制】沒人按時那一步不會執行（逾時＝拒絕），不是先做了再說。手機的 Telegram 沒有按鈕，要開 NOVA 按。
              「沒人在場」是看來源判斷（Telegram、排程），不是偵測你有沒有在看手機；你剛好在用 App 時一樣會收到通知、確認框照常可以按。
              續跑是「從那一回合重新判斷」，手機畫面、開著的 App、跑到一半的程式不會還原。只在 jsdom 測過，還沒在手機上實際用過。
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaSafety) return;
    var VERSION = '1.0.8-android.1';
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, String(v)); return true; } catch (e) { return false; } };
    var lsJson = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? d : v; } catch (e) { return d; } };
    var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var plain = function (s) { return String(s == null ? '' : s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\*\*/g, '').trim(); };
    var toast = function (m, d) { try { if (typeof W.showToast === 'function') W.showToast(m, d); } catch (e) { /* */ } };
    var fmt = function (ms) { var d = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); }; return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
    function post(o) {
        try { if (W.NovaNotify && typeof W.NovaNotify.post === 'function') return W.NovaNotify.post(Object.assign({ source: 'system' }, o)); } catch (e) { /* */ }
        try { if (typeof W.addMessage === 'function') W.addMessage('**' + (o.title || '') + '**\n\n' + (o.body || ''), 'system'); } catch (e) { /* */ }
        return null;
    }

    /* ═══════════════ ① 沒人在場時的確認 ═══════════════ */
    var ACTIVE = {}, SEQ = 0;
    function guardOn() { return ls('nova_unattended_guard', '1') !== '0'; }
    function waitMin() { var n = parseInt(ls('nova_unattended_wait_min', '30'), 10); return isFinite(n) ? Math.min(240, Math.max(1, n)) : 30; }
    function waitMs() { return waitMin() * 60000; }
    function unattended() {
        var ks = Object.keys(ACTIVE);
        if (ks.length) return ACTIVE[ks[ks.length - 1]];
        if (W._novaUnattendedTurn) return String(W._novaUnattendedTurn);
        try { var a = W.novaAutoTask; if (a && a.isRunning && a.isRunning() && typeof a.unattended === 'function' && a.unattended()) return String(a.unattended()); } catch (e) { /* */ }
        return '';
    }
    async function during(label, fn) {
        var k = ++SEQ;
        ACTIVE[k] = String(label || '沒人在場');
        try { return await fn(); } finally { delete ACTIVE[k]; }
    }
    function audit(who, what, result) {
        var a = lsJson('nova_safety_log', []); if (!Array.isArray(a)) a = [];
        a.push({ at: Date.now(), who: who, what: clip(plain(what), 80), result: result });
        lsSet('nova_safety_log', JSON.stringify(a.slice(-100)));
    }
    function notifyAsk(who, what) {
        audit(who, what, 'asked');
        post({ title: '⏳ 需要你確認（' + who + '）', body: clip(plain(what), 600) + '\n\n請打開 NOVA 按「確認」或「取消」。' + waitMin() + ' 分鐘內沒人按就不執行。', os: true, tg: true });
    }
    function notifyTimeout(who, what) {
        audit(who, what, 'timeout');
        post({ title: '⛔ 沒有人確認，這一步沒有執行（' + who + '）', body: '「' + clip(plain(what), 160) + '」等了 ' + waitMin() + ' 分鐘沒人確認，已當作拒絕。', os: true, tg: true });
    }
    function wrapConfirm() {
        var orig = W.showConfirm;
        if (typeof orig !== 'function' || orig._novaSafe) return !!(orig && orig._novaSafe);
        var wrapped = function (message) {
            var who = unattended();
            if (!who || !guardOn()) return orig.apply(this, arguments);
            ((W.NovaSafety && typeof W.NovaSafety.notifyAsk === 'function') ? W.NovaSafety.notifyAsk : notifyAsk)(who, message);
            return new Promise(function (resolve) {
                var done = false;
                var p = orig.call(W, message);
                var mine = W._customConfirmResolve;
                var t = setTimeout(function () {
                    if (done) return;
                    done = true;
                    try { if (W._customConfirmResolve === mine && typeof W._confirmCancel === 'function') W._confirmCancel(); } catch (e) { /* */ }
                    notifyTimeout(who, message);
                    resolve(false);
                }, waitMs());
                Promise.resolve(p).then(function (v) { if (done) return; done = true; clearTimeout(t); audit(who, message, v ? 'approved' : 'denied'); resolve(!!v); },
                    function () { if (done) return; done = true; clearTimeout(t); resolve(false); });
            });
        };
        wrapped._novaSafe = true;
        wrapped._orig = orig;
        W.showConfirm = wrapped;
        return true;
    }
    var RISKY_SRC = { termux: 1, mcp: 1, skills: 1, workspace: 1 };
    var SAFE_SRC = { caps: 1, notes: 1 };
    var RISKY_NAME = /(send|mail|delete|remove|trash|exec|shell|python|pip|run_|publish|post|pay|purchase|order|upload|push|write|deploy|merge|transfer|install)/i;
    function forceConfirm(tool) {
        if (!tool || tool.readOnly || SAFE_SRC[tool.source]) return false;
        if (!guardOn() || !unattended()) return false;
        return !!(RISKY_SRC[tool.source] || RISKY_NAME.test(String(tool.name || '')));
    }

    /* ═══════════════ ② 自主任務續跑點 ═══════════════ */
    var K_RES = 'nova_auto_resume', KEEP_DAYS = 7, MAX_CK = 5;
    function resumeOn() { return ls('nova_resume_enabled', '1') !== '0'; }
    function ckList() {
        var a = lsJson(K_RES, []); if (!Array.isArray(a)) return [];
        var lim = Date.now() - KEEP_DAYS * 86400000;
        return a.filter(function (c) { return c && c.id && c.goal && +c.at > lim; });
    }
    function ckWrite(a) {
        var s = JSON.stringify(a.slice(-MAX_CK));
        if (!lsSet(K_RES, s)) { a = a.slice(-2).map(function (c) { var c2 = Object.assign({}, c); c2.history = (c.history || []).slice(-10); return c2; }); lsSet(K_RES, JSON.stringify(a)); }
    }
    function trimAction(a) {
        if (!a || typeof a !== 'object') return a;
        var s = ''; try { s = JSON.stringify(a); } catch (e) { s = ''; }
        if (s.length <= 600) return a;
        var o = { type: a.type };
        ['say', 'text', 'app', 'url', 'element_id', 'x', 'y', 'key'].forEach(function (k) { if (a[k] !== undefined) o[k] = typeof a[k] === 'string' ? clip(a[k], 200) : a[k]; });
        return o;
    }
    function trimHist(h) {
        return (Array.isArray(h) ? h : []).slice(-30).map(function (x) {
            return { round: x && x.round, action: trimAction(x && x.action), result: clip(x && x.result, 300) };
        });
    }
    function saveResume(ck) {
        if (!resumeOn() || !ck || !ck.id) return;
        var a = ckList().filter(function (c) { return c.id !== ck.id; });
        var old = ckList().filter(function (c) { return c.id === ck.id; })[0];
        a.push({ id: ck.id, goal: String(ck.goal || '').replace(/\n\n【目前定位[\s\S]*$/, ''), round: +ck.round || 1, maxRounds: +ck.maxRounds || 0,
            history: trimHist(ck.history), screenMode: !!ck.screenMode, plan: clip(ck.plan || '', 1500), src: ck.src || '',
            started: (old && old.started) || ck.started || Date.now(), at: Date.now(), reason: '' });
        ckWrite(a);
    }
    function keepResume(id, reason) {
        var a = ckList(), hit = false;
        a.forEach(function (c) { if (c.id === id) { c.reason = String(reason || ''); c.at = Date.now(); hit = true; } });
        if (hit) ckWrite(a);
    }
    function dropResume(id) { var a = ckList(); var b = a.filter(function (c) { return c.id !== id; }); if (b.length !== a.length || !b.length) ckWrite(b); }
    function resume(id) {
        var ck = ckList().filter(function (c) { return c.id === id; })[0];
        if (!ck) { toast('找不到這個中斷的任務（可能已經超過 7 天或被捨棄）'); return false; }
        var A = W.novaAutoTask;
        if (!A || typeof A.run !== 'function') { toast('自主任務引擎還沒載入'); return false; }
        if (A.isRunning && A.isRunning()) { toast('已有一個自主任務在執行，請等它結束'); return false; }
        closeSheet();
        try { if (typeof W.addMessage === 'function') W.addMessage('🔁 接著做中斷的自主任務：' + clip(ck.goal, 200) + '（從第 ' + ck.round + ' 回合）', 'system'); } catch (e) { /* */ }
        A.run(ck.goal, { resume: ck, noSkill: true });
        return true;
    }
    function reasonText(c) { return c.reason ? c.reason : 'NOVA 被關掉或當機'; }
    var SHEET = null;
    function closeSheet() { try { if (SHEET) SHEET.remove(); } catch (e) { /* */ } SHEET = null; }
    function sheet(title, rows, foot) {
        closeSheet();
        var ov = document.createElement('div');
        ov.id = 'nova-safety-sheet';
        ov.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483340;display:flex;justify-content:center;pointer-events:none;';
        var card = document.createElement('div');
        card.style.cssText = 'pointer-events:auto;width:100%;max-width:560px;max-height:70vh;overflow:auto;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-bottom:none;border-radius:16px 16px 0 0;padding:14px 14px 18px;box-shadow:0 -6px 24px rgba(0,0,0,.45);font-size:14px;line-height:1.5;';
        card.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1">' + esc(title) + '</b><button type="button" data-ns="close" style="background:none;border:none;color:#94a3b8;font-size:20px;line-height:1">×</button></div>' + rows + (foot || '');
        ov.appendChild(card);
        document.body.appendChild(ov);
        SHEET = ov;
        card.addEventListener('click', function (e) {
            var b = e.target && e.target.closest ? e.target.closest('[data-ns]') : null;
            if (!b) return;
            var act = b.getAttribute('data-ns'), id = b.getAttribute('data-id');
            if (act === 'close') closeSheet();
            else if (act === 'go') resume(id);
            else if (act === 'drop') { dropResume(id); var left = ckList(); if (left.length) openResume(); else { closeSheet(); toast('已捨棄'); } renderSettings(); }
            else if (act === 'all') openResume();
        });
        return ov;
    }
    var BTN = 'padding:7px 12px;border-radius:10px;font-size:13px;border:none;';
    function ckRow(c) {
        return '<div style="border:1px solid #334155;border-radius:12px;padding:10px;margin-top:8px">'
            + '<div style="font-weight:600;word-break:break-word">' + esc(clip(c.goal, 160)) + '</div>'
            + '<div style="font-size:12px;color:#94a3b8;margin-top:2px">編號 ' + esc(c.id.slice(0, 6)) + '｜做到第 ' + c.round + ' 回合｜' + fmt(c.at) + ' 中斷（' + esc(reasonText(c)) + '）' + (c.src ? '｜來源：' + esc(c.src) : '') + '</div>'
            + '<div style="display:flex;gap:8px;margin-top:8px"><button type="button" data-ns="go" data-id="' + esc(c.id) + '" style="' + BTN + 'background:#0284c7;color:#fff">🔁 接著做</button>'
            + '<button type="button" data-ns="drop" data-id="' + esc(c.id) + '" style="' + BTN + 'background:#334155;color:#e2e8f0">捨棄</button></div></div>';
    }
    function openResume(prefix) {
        var a = ckList().slice().reverse();
        prefix = String(prefix || '').trim();
        if (prefix) {
            var m = a.filter(function (c) { return c.id.indexOf(prefix) === 0; });
            if (m.length === 1) return resume(m[0].id);
            if (!m.length) { toast('沒有編號開頭是「' + prefix + '」的中斷任務'); return false; }
            a = m;
        }
        if (!a.length) { toast('目前沒有中斷的自主任務（只保留 7 天內的）'); closeSheet(); return false; }
        sheet('🔁 中斷的自主任務（' + a.length + '）', a.map(ckRow).join(''),
            '<div style="font-size:11px;color:#94a3b8;margin-top:10px">接著做是從那一回合重新判斷；手機畫面、開著的 App 不會還原。</div>');
        return true;
    }
    function bootPrompt() {
        if (!resumeOn()) return;
        try { if (W.novaAutoTask && W.novaAutoTask.isRunning && W.novaAutoTask.isRunning()) return; } catch (e) { /* */ }
        var a = ckList(); if (!a.length) return;
        var c = a[a.length - 1];
        var shown = lsJson('nova_resume_prompted', {});
        if (shown && shown[c.id] === c.at) return;   // 同一份續跑點只提示一次
        shown = {}; shown[c.id] = c.at; lsSet('nova_resume_prompted', JSON.stringify(shown));
        sheet('🔁 有自主任務沒做完' + (a.length > 1 ? '（共 ' + a.length + ' 個）' : ''), ckRow(c),
            a.length > 1 ? '<div style="margin-top:8px"><button type="button" data-ns="all" style="' + BTN + 'background:#1e293b;color:#e2e8f0">看全部</button></div>' : '');
    }

    /* ═══════════════ ⑥ 更新後自動檢查 ═══════════════ */
    var MODS = [['nova-outlook-md.js', 'NovaOutlookMd'], ['nova-failover.js', 'NovaFailover'], ['nova-pbudget.js', 'NovaProactiveBudget'], ['nova-ideas.js', 'NovaIdeas'], ['nova-watch.js', 'NovaWatch'], ['nova-approvals.js', 'NovaApprovals'], ['nova-health.js', 'NovaHealth'], ['nova-goals.js', 'NovaGoals'], ['nova-triggers.js', 'NovaTriggers'], ['nova-fc.js', 'NovaFC'], ['nova-notify.js', 'NovaNotify'], ['nova-desk.js', 'NovaDesk'], ['nova-remind.js', 'NovaRemind'], ['nova-caps.js', 'NovaCapsTools'],
        ['nova-digest.js', 'NovaDigest'], ['nova-safety.js', 'NovaSafety'], ['nova-termux.js', 'NovaTermux'], ['nova-skills.js', 'NovaSkills'], ['nova-workspace.js', 'NovaWorkspace'],
        ['nova-autotask-cu.js', 'NovaAutoCU'], ['nova-acc-bridge.js', 'NovaAccBridge'], ['nova-memory-core.js', 'NovaMemoryCore'], ['nova-bots.js', 'NovaBots'],
        ['nova-experts-glue.js', 'NovaExpertsGlue'], ['nova-datasync.js', 'NovaDataSync'], ['nova-vault-core.js', 'NovaVault'], ['nova-notes-tools.js', 'NovaNotesTools']];
    var VER_MODS = [['nova-outlook-md.js', 'NovaOutlookMd'], ['nova-failover.js', 'NovaFailover'], ['nova-pbudget.js', 'NovaProactiveBudget'], ['nova-ideas.js', 'NovaIdeas'], ['nova-watch.js', 'NovaWatch'], ['nova-approvals.js', 'NovaApprovals'], ['nova-health.js', 'NovaHealth'], ['nova-goals.js', 'NovaGoals'], ['nova-triggers.js', 'NovaTriggers'], ['nova-notify.js', 'NovaNotify'], ['nova-desk.js', 'NovaDesk'], ['nova-remind.js', 'NovaRemind'], ['nova-caps.js', 'NovaCapsTools'], ['nova-digest.js', 'NovaDigest'], ['nova-safety.js', 'NovaSafety']];
    function scriptOf(file) {
        var ss = document.getElementsByTagName('script');
        for (var i = 0; i < ss.length; i++) { var s = ss[i].getAttribute('src') || ''; if (s.replace(/^\.\//, '').split('?')[0] === file) return s; }
        return null;
    }
    function smoke() {
        var pass = [], warn = [], fail = [];
        // ① 載入錯誤
        var le = Array.isArray(W._novaLoadErr) ? W._novaLoadErr : null;
        if (!le) warn.push('沒有載入錯誤紀錄（index.html 最前面的記錄腳本不在，可能是舊版 index.html）');
        else if (!le.length) pass.push('所有檔案都有讀到、載入時沒有執行錯誤');
        else le.slice(0, 10).forEach(function (x) {
            var f = String(x.src || '').split('/').pop().split('?')[0] || '（內嵌）';
            fail.push(x.kind === 'load' ? f + ' 讀不到（檔案不存在或損毀）' : f + ' 載入時出錯：' + clip(x.msg, 120));
        });
        // ② 模組
        var miss = [];
        MODS.forEach(function (m) { if (scriptOf(m[0]) !== null && !W[m[1]]) miss.push(m[0]); });
        ['showConfirm', 'novaAutoTask', 'novaFcRegistry', 'pushToTelegram', 'addMessage'].forEach(function (g) { if (!W[g]) miss.push(g); });
        if (miss.length) fail.push('沒有載入：' + miss.join('、')); else pass.push('主要模組都有載入');
        // ③ 版本
        var iv = W.NOVA_INDEX_VERSION, av = W.NOVA_APP_VERSION;
        if (iv && av && iv !== av) fail.push('index.html（' + iv + '）與 nova-app-main.js（' + av + '）版本不一致：可能是舊快取或檔案沒有一起更新');
        else if (iv && av) pass.push('版本 ' + iv);
        var stale = [];
        VER_MODS.forEach(function (m) {
            var s = scriptOf(m[0]), g = W[m[1]];
            if (!s || !g || !g.VERSION) return;
            var v = (s.split('?v=')[1] || '').split('&')[0];
            if (v && v !== g.VERSION) stale.push(m[0] + '（載入的是 ' + g.VERSION + '，應該是 ' + v + '）');
        });
        if (stale.length) warn.push('可能還在用舊檔：' + stale.join('、'));
        // ④ 工具呼叫來源
        try {
            var ids = (W.novaFcRegistry && W.novaFcRegistry.sources ? W.novaFcRegistry.sources() : []).map(function (s) { return s.id; });
            var need = ['builtin', 'caps'].filter(function (x) { return ids.indexOf(x) < 0; });
            if (need.length) warn.push('工具呼叫少了來源：' + need.join('、')); else pass.push('工具呼叫來源 ' + ids.length + ' 個');
        } catch (e) { warn.push('工具呼叫來源檢查失敗：' + clip(e.message, 80)); }
        // 確認框把關
        if (scriptOf('nova-failover.js') !== null && W.NovaFailover) { if (W.NovaFailover.install && W.NovaFailover.install()) pass.push('模型備援已接上'); else warn.push('模型備援沒有接上（window.fetch 沒有被包住）'); }
        if (W.showConfirm && W.showConfirm._novaSafe) pass.push('沒人在場的確認已接上'); else warn.push('沒人在場的確認沒有接上（showConfirm 沒有被包住）');
        // ⑤ 原生
        try {
            var C = W.Capacitor;
            if (C && typeof C.isNativePlatform === 'function' && C.isNativePlatform()) {
                if (C.Plugins && C.Plugins.NovaAway) pass.push('原生「App 關掉時也提醒」可用'); else warn.push('App 裡沒有原生「App 關掉時也提醒」：要安裝新編譯的 APK');
            }
        } catch (e) { /* */ }
        // ⑥ 本機儲存
        if (lsSet('nova_smoke_probe', String(Date.now()))) { try { localStorage.removeItem('nova_smoke_probe'); } catch (e) { /* */ } pass.push('本機儲存可寫'); }
        else fail.push('本機儲存寫不進去（可能滿了）');
        var r = { at: Date.now(), ver: iv || '', pass: pass, warn: warn, fail: fail, ok: !fail.length };
        lsSet('nova_smoke_last', JSON.stringify(r));
        return r;
    }
    function smokeText(r) {
        var L = [];
        r.fail.forEach(function (x) { L.push('❌ ' + x); });
        r.warn.forEach(function (x) { L.push('⚠️ ' + x); });
        L.push('✅ 通過 ' + r.pass.length + ' 項：' + r.pass.join('、'));
        return L.join('\n');
    }
    function smokePost(r, manual) {
        var bad = r.fail.length, w = r.warn.length;
        post({ title: '🩺 ' + (manual ? '' : '更新後') + '檢查（v' + (r.ver || '?') + '）：' + (bad ? bad + ' 項有問題' : (w ? '可以用，有 ' + w + ' 項提醒' : '全部正常')),
            body: smokeText(r) + (bad ? '\n\n建議：完全關掉 NOVA 再開；還是一樣就重新安裝最新的 APK。' : ''), os: !!bad, tg: false });
    }
    function smokeAuto() {
        if (ls('nova_smoke_auto', '1') === '0') return;
        var v = W.NOVA_INDEX_VERSION || '';
        if (!v || ls('nova_smoke_ver', '') === v) return;
        lsSet('nova_smoke_ver', v);
        smokePost(smoke(), false);
    }

    /* ═══════════════ 設定卡片 ═══════════════ */
    function renderSettings() {
        var box = document.getElementById('nova-safety-box');
        if (!box) return;
        var last = lsJson('nova_smoke_last', null), log = lsJson('nova_safety_log', []), n = ckList().length;
        var IN = 'background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;padding:4px 6px;font-size:12px;';
        var LB = 'display:flex;align-items:center;gap:8px;font-size:13px;color:#e2e8f0;';
        var RES = { asked: '等確認', approved: '允許', denied: '拒絕', timeout: '逾時未確認' };
        box.innerHTML = '<div class="text-sm font-bold text-slate-200">🛡️ 執行安全</div>'
            + '<label style="' + LB + '"><input type="checkbox" data-sf="nova_unattended_guard"' + (guardOn() ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 沒人在場時（Telegram 傳來、排程觸發）要確認的事先通知我，等不到就不做</label>'
            + '<div style="' + LB + 'padding-left:26px">等待 <select id="nsf-wait" style="' + IN + '">' + [5, 15, 30, 60, 120, 240].map(function (m) { return '<option value="' + m + '"' + (m === waitMin() ? ' selected' : '') + '>' + m + ' 分鐘</option>'; }).join('') + '</select> 沒人按＝拒絕</div>'
            + '<p class="text-[10px] text-slate-400 leading-relaxed" style="padding-left:26px">這時 Termux／Python、遠端 MCP、本地技能、寄送／刪除／發佈這類工具，就算平常免確認也會先問。通知會到「📮 NOVA 通知」、手機通知和 Telegram，要開 NOVA 按確認。</p>'
            + '<label style="' + LB + '"><input type="checkbox" data-sf="nova_resume_enabled"' + (resumeOn() ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 自主任務記續跑點（NOVA 被關掉後可以接著做）</label>'
            + '<div style="padding-left:26px"><button type="button" id="nsf-resume" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">🔁 中斷的任務（' + n + '）</button> <span class="text-[10px] text-slate-400">也可以輸入 /resume</span></div>'
            + '<label style="' + LB + '"><input type="checkbox" data-sf="nova_smoke_auto"' + (ls('nova_smoke_auto', '1') !== '0' ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 更新後自動檢查（結果寫進「📮 NOVA 通知」）</label>'
            + '<div style="padding-left:26px"><button type="button" id="nsf-smoke" class="px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs">🩺 現在檢查一次</button></div>'
            + (last ? '<p class="text-[10px] text-slate-400 leading-relaxed" style="padding-left:26px;white-space:pre-wrap">上次檢查 ' + fmt(last.at) + '：' + esc(last.fail.length ? last.fail.length + ' 項有問題' : (last.warn.length ? last.warn.length + ' 項提醒' : '全部正常')) + '</p>' : '')
            + (Array.isArray(log) && log.length ? '<p class="text-[10px] text-slate-400 leading-relaxed">最近的確認：<br>' + log.slice(-5).reverse().map(function (x) { return fmt(x.at) + '（' + esc(x.who) + '）' + esc(x.what) + ' → ' + (RES[x.result] || esc(x.result)); }).join('<br>') + '</p>' : '');
        Array.prototype.forEach.call(box.querySelectorAll('[data-sf]'), function (cb) {
            cb.onchange = function () { lsSet(cb.getAttribute('data-sf'), cb.checked ? '1' : '0'); };
        });
        var w = box.querySelector('#nsf-wait'); if (w) w.onchange = function () { lsSet('nova_unattended_wait_min', w.value); };
        var rb = box.querySelector('#nsf-resume'); if (rb) rb.onclick = function () { openResume(); };
        var sb = box.querySelector('#nsf-smoke'); if (sb) sb.onclick = function () { var r = smoke(); smokePost(r, true); renderSettings(); toast(r.ok ? '🩺 檢查完成：' + (r.warn.length ? r.warn.length + ' 項提醒' : '全部正常') : '🩺 ' + r.fail.length + ' 項有問題，詳見「📮 NOVA 通知」', 4000); };
    }
    function mount() {
        var tab = document.getElementById('tab-autotask');
        if (!tab) return false;
        if (!document.getElementById('nova-safety-box')) {
            var box = document.createElement('div');
            box.id = 'nova-safety-box';
            box.className = 'space-y-2 border border-slate-700 rounded-lg p-3';
            tab.appendChild(box);
        }
        renderSettings();
        return true;
    }

    W.NovaSafety = {
        VERSION: VERSION,
        guardOn: guardOn, waitMin: waitMin, waitMs: waitMs, unattended: unattended, during: during, forceConfirm: forceConfirm,
        notifyAsk: notifyAsk, notifyTimeout: notifyTimeout, audit: audit, wrapConfirm: wrapConfirm,
        resumeOn: resumeOn, saveResume: saveResume, keepResume: keepResume, dropResume: dropResume, resumeList: ckList, resume: resume, openResume: openResume, bootPrompt: bootPrompt,
        smoke: smoke, smokeText: smokeText, smokeAuto: smokeAuto, renderSettings: renderSettings, mount: mount
    };

    if (!wrapConfirm()) { var tries = 0, ti = setInterval(function () { if (wrapConfirm() || ++tries > 40) clearInterval(ti); }, 500); }
    if (!mount()) { var mn = 0, mt = setInterval(function () { if (mount() || ++mn > 40) clearInterval(mt); }, 500); }
    setTimeout(bootPrompt, 25000);
    setTimeout(smokeAuto, 60000);
})(window);
