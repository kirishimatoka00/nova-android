/*
  ════════════════════════════════════════════════════════════════
  nova-github.js — GitHub 對接（建立 repository、commit、開 PR）【NOVA Android 版】（跟 index.html 放同一個資料夾 www/）
  ════════════════════════════════════════════════════════════════
  目前版本：Android v1.0.1
  最後更新：2026-11-27

  版本紀錄：
  Android v1.0.1（App v2.6.162，2026-11-27）- 白名單加入 search_repositories（讀取類）。原本的白名單沒有任何「列出／搜尋 repository」的工具
           （官方伺服器也沒有 list_repositories），問「我的 GitHub 上有哪些 repository」時模型只能一直換別的工具試，跑滿 6 輪後失敗。
           現在模型可以先 get_me 取得帳號，再用 search_repositories（query: "user:帳號"）列出（權杖看得到的私人 repository 也會列出）。
           已經連線的不用重設：每次開 App 會用新的白名單重新連線，或在 GitHub 卡片按「重新連線」立即生效。
           （桌面 nova-github.js v1.0.1 的白名單也缺這個工具，桌面版會有同樣問題。）
  Android v1.0.0（App v2.6.160，2026-11-27）- 以桌面 nova-github.js v1.0.1 為底移植（desktop-patch v3.151.0；搭配 nova-app-main.js v1.5.19、index.html v2.6.160；
           僅 www，不需重新打包原生）。
           【做法】跟桌面一樣接 GitHub 官方的遠端 MCP 伺服器（https://api.githubcopilot.com/mcp/，Streamable HTTP），用你的 Personal Access Token 驗證，
             用 X-MCP-Tools 標頭只開放白名單工具（delete_repository 等管理工具 AI 完全看不到）。白名單與桌面相同：
             讀取：get_me、search_repositories（v1.0.1 加入）、get_file_contents、get_repository_tree、list_branches、list_commits、get_commit、search_code、list_pull_requests、pull_request_read、search_pull_requests
             寫入：create_repository、fork_repository、create_branch、create_or_update_file、push_files、create_pull_request、update_pull_request
             選用（預設關）：delete_file、merge_pull_request；進階可自訂工具清單。
           【手機版的差異】
             ① 桌面走 sidecar 的 /mcp/connect；手機沒有 sidecar，改用 App 既有的前端遠端 MCP（nova-mcp-remote.js＋nova-app-main.js 的 novaFcRegistry）。
                這個檔在「遠端 MCP 伺服器」清單（localStorage nova_mcp_remote_servers）放一筆 { id:'github', name:'github', managed:'github' }，
                **不含權杖**；連線時 nova-app-main.js v1.5.19 的 _fcMcpHeaders 向 NovaGitHub.headers() 要 Authorization 與 X-MCP-Tools。
                所以工具設定匯出、完整備份裡的伺服器清單都不會有權杖。
             ② 權杖存 localStorage nova_key_github（跟其他 API 金鑰一樣是明文、會跟著完整備份走；手機沒有桌面的本機資料加密）。
             ③ 連上後在主對話用 /mcp（或設定開了「一般對話自動判斷使用工具」）時，AI 可以呼叫 GitHub 工具（工具名稱 mcp__github__<工具>）；
                非唯讀的工具（建立 repo、commit、開 PR…）每次呼叫前都會先問你（confirmWrites，與其他遠端 MCP 相同）。
             ④ 卡片放在 設定 › 工具（🔌）›「遠端 MCP 伺服器」卡片下方（#nova-github-box）；這筆伺服器不在一般清單裡重複顯示，連線、中斷、移除都在這張卡片做。
             ⑤ App 開了 CapacitorHttp，fetch 是原生請求，沒有 CORS 問題。
           【誠實限制】這個環境連不到 GitHub，連線、工具名稱與權限都照官方文件寫，沒有實測；工具名稱若官方改名，連線會失敗並在卡片顯示原因。
             commit 走 GitHub API，不需要 git；要上傳的檔案內容由 AI 帶在工具參數裡（大型或二進位檔不適合）。
           API：window.NovaGitHub = { version, managedName, isManaged(serverObj), headers(), connect(), disconnect(forget), status(), tools() }。
  ── 以下為桌面版 nova-github.js 的版本紀錄 ──
  v1.0.1 - 修正：點權杖輸入框後立刻被「彈掉」、貼不進去（render() 時焦點在卡片的輸入框就只更新狀態那一行）。
  v1.0.0 - 新檔（desktop-patch v3.151.0、nova-app-main.js v1.35.0）。
  ════════════════════════════════════════════════════════════════
*/
(function () {
    'use strict';
    if (window.NovaGitHub) return;
    var VERSION = '1.0.1';
    var NAME = 'github', SID = 'github';
    var URL_ = 'https://api.githubcopilot.com/mcp/';
    var KEY = 'nova_key_github';
    var READ_TOOLS = ['get_me', 'search_repositories', 'get_file_contents', 'get_repository_tree', 'list_branches', 'list_commits', 'get_commit', 'search_code',
        'list_pull_requests', 'pull_request_read', 'search_pull_requests'];   // v1.0.1：加 search_repositories
    var WRITE_TOOLS = ['create_repository', 'fork_repository', 'create_branch', 'create_or_update_file', 'push_files', 'create_pull_request', 'update_pull_request'];
    var S = { connected: false, busy: false, login: '', tools: 0, error: '' };

    function toast(m, ms) { try { if (typeof window.showToast === 'function') window.showToast(m, ms || 3500); } catch (e) { /* */ } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } }
    function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* */ } }
    function token() { return String(lsGet(KEY, '') || '').trim(); }
    function redact(msg) { var t = token(); msg = String(msg || ''); return t ? msg.split(t).join('***') : msg; }

    function toolList() {
        var custom = String(lsGet('nova_github_tools_custom', '') || '').trim();
        if (custom) return custom.split(/[\s,，]+/).filter(Boolean);
        var t = READ_TOOLS.concat(WRITE_TOOLS);
        if (lsGet('nova_github_allow_delete', '0') === '1') t.push('delete_file');
        if (lsGet('nova_github_allow_merge', '0') === '1') t.push('merge_pull_request');
        return t;
    }
    function headers() {
        var t = token(); if (!t) return {};
        return { 'Authorization': 'Bearer ' + t, 'X-MCP-Tools': toolList().join(',') };
    }

    /* ── 伺服器清單裡的那一筆（不含權杖） ── */
    function cfg() { return window.novaFcCfg || null; }
    function entry() { var c = cfg(); if (!c) return null; return c.servers().filter(function (x) { return x && x.id === SID; })[0] || null; }
    function upsertEntry(enabled) {
        var c = cfg(); if (!c) return null;
        var a = c.servers().filter(function (x) { return !(x && (x.id === SID || x.name === NAME)); });
        var e = { id: SID, name: NAME, url: URL_, managed: 'github', confirmWrites: true, enabled: enabled !== false };
        a.push(e); c.saveServers(a);
        return e;
    }
    function removeEntry() { var c = cfg(); if (!c) return; c.saveServers(c.servers().filter(function (x) { return !(x && x.id === SID); })); }
    function runtime() { return (window._novaMcpRuntime || {})[SID] || null; }
    async function dropRuntime() {
        var rt = runtime();
        if (rt && rt.client) { try { await rt.client.close(); } catch (e) { /* */ } }
        try { delete window._novaMcpRuntime[SID]; } catch (e) { /* */ }
    }

    function status() {
        var rt = runtime(), e = entry();
        S.connected = !!(e && e.enabled !== false && rt && rt.status === 'ok');
        S.tools = S.connected ? (rt.tools || []).length : 0;
        if (rt && rt.status === 'error' && !S.busy) S.error = redact(rt.error);
        return S;
    }

    async function connect(opts) {
        opts = opts || {};
        if (!token()) { S.error = ''; render(); return S; }
        if (S.busy) return S;
        if (typeof window.novaFcMcpConnect !== 'function') { S.error = '這個版本的 NOVA 沒有遠端 MCP 支援'; render(); return S; }
        S.busy = true; S.error = ''; render();
        try {
            var e = upsertEntry(true);
            var rt = await window.novaFcMcpConnect(e, true);
            S.connected = true; S.tools = (rt.tools || []).length;
            try {
                var me = await rt.client.callTool('get_me', {});
                var txt = (me && (me.text || me)) || '';
                if (typeof txt !== 'string') txt = JSON.stringify(txt);
                var info = {}; try { info = JSON.parse(txt || '{}'); } catch (x) { /* */ }
                S.login = info.login || (info.user && info.user.login) || ((/"login"\s*:\s*"([^"]+)"/.exec(txt) || [])[1]) || '';
                if (me && me.success === false) S.error = '權杖可能沒有權限：' + redact(txt).slice(0, 200);
            } catch (x) { S.error = '已連線，但讀不到帳號：' + redact(x && x.message); }
            lsSet('nova_github_autoconnect', '1');
            if (!opts.silent) toast('✅ GitHub 已連線' + (S.login ? '（' + S.login + '）' : '') + '，' + S.tools + ' 個工具', 5000);
        } catch (err) {
            S.connected = false;
            var m = redact((err && err.message) || err);
            if (/401|Unauthorized|Bad credentials/i.test(m)) m = '權杖無效或已過期（401）';
            else if (/403/.test(m)) m = '權杖權限不足或被組織政策擋下（403）：' + m;
            else if (/tool/i.test(m) && /invalid|unknown|not found/i.test(m)) m = '工具名稱不被接受（可能是官方改名）：' + m + '。可以到「進階」改工具清單。';
            S.error = m;
            if (!opts.silent) toast('❌ GitHub 連線失敗：' + m, 8000);
        } finally {
            S.busy = false; render();
            try { if (typeof window.novaFcRenderSettings === 'function') window.novaFcRenderSettings(); } catch (x) { /* */ }
        }
        return S;
    }

    async function disconnect(forget) {
        await dropRuntime();
        S.connected = false; S.tools = 0; S.login = '';
        if (forget) { removeEntry(); lsDel(KEY); lsDel('nova_github_autoconnect'); }
        else { if (entry()) upsertEntry(false); lsSet('nova_github_autoconnect', '0'); }
        render();
        try { if (typeof window.novaFcRenderSettings === 'function') window.novaFcRenderSettings(); } catch (x) { /* */ }
    }

    var BTN = 'min-height:38px;padding:6px 12px;border-radius:10px;font-size:13px;';
    function statusLines(has) {
        status();
        var lines = [];
        if (!has) lines.push('⚪ 還沒設定權杖。');
        else if (S.busy) lines.push('⏳ 連線中…');
        else if (S.connected) lines.push('🟢 已連線' + (S.login ? '：' + esc(S.login) : '') + '，' + S.tools + ' 個工具');
        else lines.push(lsGet('nova_github_autoconnect', '1') === '0' ? '⚪ 已中斷（不會自動連線）' : '⚪ 沒有連線');
        if (S.error) lines.push('⚠️ ' + esc(S.error));
        return lines;
    }
    function render() {
        var box = document.getElementById('nova-github-box'); if (!box) return;
        var has = !!token();
        var lines = statusLines(has);
        // 正在這張卡片裡輸入（權杖框、工具清單）時只更新狀態那一行，不重畫整張卡片（桌面 v1.0.1 的修正）
        var ae = document.activeElement, stEl = document.getElementById('nova-gh-status');
        if (stEl && ae && box.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.type !== 'checkbox') { stEl.innerHTML = lines.join('\n'); return; }
        var allowDel = lsGet('nova_github_allow_delete', '0') === '1', allowMerge = lsGet('nova_github_allow_merge', '0') === '1';
        var custom = lsGet('nova_github_tools_custom', '');
        box.innerHTML = '<h4><i class="ph-fill ph-github-logo"></i> GitHub（建立 repository、commit、開 PR）</h4>'
            + '<p class="nv-muted">接 GitHub 官方遠端 MCP 伺服器。連上後可以跟 AI 說「/mcp 幫我建一個 private repo 叫 xxx」「/mcp 把這段程式 commit 到 feature 分支並開 PR」。'
            + '需要 Personal Access Token：fine-grained 權杖請給「Contents、Pull requests：讀寫」，要建立 repository 再加「Administration：讀寫」（Repository access 選 All repositories）；'
            + '或用 classic 權杖勾 <code>repo</code>。<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener" style="text-decoration:underline;">建立權杖</a></p>'
            + '<div id="nova-gh-status" class="nv-muted" style="white-space:pre-wrap;margin:6px 0">' + lines.join('\n') + '</div>'
            + '<div style="display:grid;gap:6px;">'
            + '<input id="nova-gh-token" type="password" class="nv-input" autocomplete="off" spellcheck="false" placeholder="' + (has ? '已儲存（要更換請貼上新的）' : 'github_pat_… 或 ghp_…') + '">'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap;">'
            + '<button type="button" class="nv-btn nv-primary" style="' + BTN + '" id="nova-gh-save">' + (has ? '更換並連線' : '儲存並連線') + '</button>'
            + (has ? '<button type="button" class="nv-btn" style="' + BTN + '" id="nova-gh-conn">' + (S.connected ? '重新連線' : '連線') + '</button>' : '')
            + (S.connected ? '<button type="button" class="nv-btn" style="' + BTN + '" id="nova-gh-off">中斷</button>' : '')
            + (has ? '<button type="button" class="nv-btn nv-danger" style="' + BTN + '" id="nova-gh-forget">移除權杖</button>' : '')
            + '</div></div>'
            + '<label class="nova-em-item" style="margin-top:6px;"><input type="checkbox" id="nova-gh-del"' + (allowDel ? ' checked' : '') + (custom ? ' disabled' : '') + ' style="accent-color:#a855f7;"><span>允許刪除檔案（delete_file）</span></label>'
            + '<label class="nova-em-item"><input type="checkbox" id="nova-gh-merge"' + (allowMerge ? ' checked' : '') + (custom ? ' disabled' : '') + ' style="accent-color:#a855f7;"><span>允許合併 PR（merge_pull_request）</span></label>'
            + '<p class="nv-muted">AI 看不到刪除 repository 等管理工具；建立 repo、commit、開 PR 等寫入動作每次都會先問你。建議請 AI「開新分支 → commit → 開 PR」，你在 GitHub 上看過再合併。</p>'
            + '<details class="nv-muted" style="margin-top:4px;"><summary style="cursor:pointer;">進階：自訂工具清單</summary>'
            + '<p>留空＝用上面的預設白名單。填了就只開放這些（逗號分隔，名稱必須是官方工具名，打錯會連不上）。</p>'
            + '<textarea id="nova-gh-tools" rows="3" class="nv-input" style="width:100%;font-family:monospace;font-size:12px;" placeholder="' + esc(READ_TOOLS.concat(WRITE_TOOLS).join(',')) + '">' + esc(custom) + '</textarea>'
            + '<button type="button" class="nv-btn" style="' + BTN + 'margin-top:4px;" id="nova-gh-tools-save">套用並重新連線</button></details>';
        var $ = function (id) { return document.getElementById(id); };
        if ($('nova-gh-save')) $('nova-gh-save').onclick = function () {
            var v = String(($('nova-gh-token') || {}).value || '').trim();
            if (!v) { if (has) { connect(); return; } toast('請先貼上權杖'); return; }
            if (!/^(github_pat_|ghp_|gho_|ghu_|ghs_)[A-Za-z0-9_]{20,}$/.test(v)) { toast('這看起來不像 GitHub 權杖（應該是 github_pat_ 或 ghp_ 開頭）', 5000); return; }
            lsSet(KEY, v);
            if (token() !== v) { toast('權杖沒有存進去', 5000); return; }
            lsSet('nova_github_autoconnect', '1');
            try { $('nova-gh-token').value = ''; $('nova-gh-token').blur(); } catch (e) { /* */ }
            connect();
        };
        if ($('nova-gh-conn')) $('nova-gh-conn').onclick = function () { connect(); };
        if ($('nova-gh-off')) $('nova-gh-off').onclick = function () { disconnect(false); toast('已中斷 GitHub（下次開 NOVA 不會自動連線）'); };
        if ($('nova-gh-forget')) $('nova-gh-forget').onclick = async function () {
            var ok = false;
            try { ok = typeof window.showConfirm === 'function' ? await window.showConfirm('確定要移除 GitHub 權杖？（只是從 NOVA 刪掉，GitHub 上的權杖還在，不用了請到 GitHub 設定撤銷）') : confirm('確定要移除 GitHub 權杖？'); } catch (e) { ok = false; }
            if (!ok) return;
            disconnect(true); toast('已移除 GitHub 權杖');
        };
        if ($('nova-gh-del')) $('nova-gh-del').onchange = function () { lsSet('nova_github_allow_delete', this.checked ? '1' : '0'); if (S.connected) connect({ silent: true }); };
        if ($('nova-gh-merge')) $('nova-gh-merge').onchange = function () { lsSet('nova_github_allow_merge', this.checked ? '1' : '0'); if (S.connected) connect({ silent: true }); };
        if ($('nova-gh-tools-save')) $('nova-gh-tools-save').onclick = async function () {
            var v = String(($('nova-gh-tools') || {}).value || '').trim();
            if (v && /delete_repository/.test(v)) {
                var ok = false; try { ok = typeof window.showConfirm === 'function' ? await window.showConfirm('清單裡有 delete_repository，AI 將能刪除整個 repository。確定？') : confirm('確定？'); } catch (e) { ok = false; }
                if (!ok) return;
            }
            if (v) lsSet('nova_github_tools_custom', v); else lsDel('nova_github_tools_custom');
            try { $('nova-gh-tools').blur(); } catch (e) { /* */ }
            if (token()) connect(); else render();
        };
    }

    async function autoConnect() {
        if (!token() || lsGet('nova_github_autoconnect', '1') === '0') { render(); return; }
        status();
        if (S.connected) { render(); return; }
        connect({ silent: true });
    }

    function boot() {
        render();
        setTimeout(autoConnect, 5000);   // 等 App 其他初始化先跑
        document.addEventListener('click', function (e) {   // 切到「工具」分類時更新一次狀態（點卡片內部不觸發，避免把輸入框換掉）
            var tg = e.target;
            if (!tg || !tg.closest || tg.closest('#nova-github-box')) return;
            if (tg.closest('[data-ns-cat], [data-ns-id="tools"], #ntb-settings')) setTimeout(render, 300);
        }, true);
    }

    window.NovaGitHub = {
        version: VERSION, managedName: NAME,
        isManaged: function (s) { return !!(s && (s.managed === 'github' || (s.id === SID && String(s.url || '').indexOf('api.githubcopilot.com') >= 0))); },
        headers: headers, connect: connect, disconnect: disconnect, status: status, tools: toolList,
        _t: { render: render, state: function () { return S; }, entry: entry }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
