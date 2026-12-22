/* ═══════════════════════════════════════════════════════════════════════
   nova-settings-ui.js — NOVA Android 設定頁重新分類（跟 index.html 放同一個資料夾 www/）
   版本：v1.5.6
   版本紀錄：
   v1.5.6 - App v2.6.218：「📡 主動回應」區塊改名「⚡ 主動觸發（信件／排程／記憶）」並改寫說明，對齊桌面（nova-watch.js v1.1.0-android.1）。
   v1.5.5 - App v2.6.217：「主動與提醒」在主動建議後面多一個區塊「📡 主動回應（信件／排程／記憶）」（#tab-watch，放新檔 nova-watch.js 的 #nova-watch-box；搬家表補 nova-watch-box → watch）；
            切到「主動與提醒」時也重畫 NovaWatch。
   v1.5.4 - App v2.6.210：修正「🔁 對話接力」沒出現在「主動與提醒 › 跨裝置進行中的事項」——nova-handoff.js 在設定頁建好之前就掛上，
            跟著「跨裝置」卡片一開始的暫放位置跑到「Agent 與自主任務」裡；搬家表（MOVE）補上 nova-handoff-box → psync，現在會跟「跨裝置」卡片放在一起。
   v1.5.3 - App v2.6.209：「跨裝置進行中的事項」說明加上對話接力（nova-handoff.js 的 #nova-handoff-box 接在 #nova-psync-box 後面）；切到「主動與提醒」時也重畫 NovaHandoff。
   v1.5.2 - App v2.6.208：「主動與提醒」在長期目標後面多一個區塊「💻 跨裝置進行中的事項」（#tab-psync，放 nova-pro-sync.js 的 #nova-psync-box）；
            切到這個分類時也重畫 NovaProSync。
   v1.5.1 - App v2.6.205：合併分支 feat/theme-light2——「一般與外觀 › 外觀與主題」說明改成「選擇黑夜、白晝或白晝2模式。」（分支 v1.4.2 的改動）。
   v1.5.0 - App v2.6.202：依桌面最新的設定分類細分（使用者要求「參考 nova-desktop 的最新設定分類方式做細分」）。
            ① 分類比照桌面 9 類：一般與外觀／模型與金鑰／Agent 與自主任務／技能／記憶／整合／語音與錄音／系統健康／進階；
               另把桌面放在「Agent 與自主任務 › 自主任務」裡一張張堆著的主動類卡片獨立成「主動與提醒」分類（手機的細分）。
            ② 原本擠在同一塊的卡片拆成各自的區塊（卡片元素與 id 不變，只是搬家）：
               模型與金鑰 › 🔁 模型備援（原本夾在 API 金鑰最下面）；Agent › 智慧分派、🛡️ 執行安全、🐍 Python 與 Termux（原本在 整合 › 工具）；
               技能（原本在 Agent 底下，桌面是獨立分類）；記憶 › AI 記憶／AI 思考／私密對話記憶；整合 › GitHub、社群近況研究；
               語音與錄音 › 常駐背景與語音喚醒；主動與提醒 › 主動功能總開關與用量、💡 主動建議、🗳 等你決定與行動紀錄、🎯 長期目標、
               📍 情境觸發、☀️ 每日提醒與雲端分身、🔭 主動研究；系統健康（新面板，內容由 nova-health 區塊產生）；進階 › 🔐 資料保管（直接在設定頁顯示保管面板）。
               搬家靠 relocate()：建立時、打開設定時、以及模組晚一點才把卡片掛上去時（MutationObserver，去抖 80ms）各做一次；
               卡片已經在正確位置就不動。區塊裡沒有內容（例如該模組沒載入）時整個區塊隱藏。
            ③ 區塊多的分類（≥4）頂端多一排「跳到」小按鈕。switchSettingsTab(tab-xxx) 照舊可用，新區塊也能用（例如 switchSettingsTab('tab-goals')）。
            ④ 分類切換時呼叫各模組的重畫：主動與提醒（NovaIdeas／NovaApprovals／NovaGoals／NovaTriggers／NovaProactiveBudget.renderSettings）、
               系統健康（NovaHealth.render）、進階（NovaVaultApp.renderPanel）。
   v1.4.2（分支 feat/theme-light2）- App v2.6.199：「一般與外觀 › 外觀與主題」說明更新為「選擇黑夜、白晝或白晝2模式。」（對應新增 Google Antigravity 風格白晝2主題）。
   v1.4.1 - App v2.6.160：切到「整合」分類時一併更新 GitHub 卡片的狀態（NovaGitHub._t.render()；卡片在 工具與 MCP 區塊，#nova-github-box）。
   v1.4.0 - App v2.6.159：「模型與金鑰」分類新增「⚛ Nova Fusion（綜合模型）」區塊（tab-fusion，內容 #nova-fusion-box 由 nova-fusion.js 繪製，對標桌面 desktop-patch v3.147.0）；
            切到「模型與金鑰」時呼叫 NovaFusion.renderSettings() 重畫（金鑰剛填好就能看到新可用的模型）。
   v1.3.2 - App v2.6.130：「⚡ Jev 快速判斷」區塊改名「⚡ 快速判斷（Jev／Gemini Decision）」（nova-jev.js Android v1.7.0 起可改用 Gemini Decision）。
   v1.3.1 - 修正嚴重 bug（自 v2.6.28 起）：build() 清空 scroller 後 tab-main 等外殼消失，原本 switchSettingsTab 對固定 id 清單做 classList 時丟錯，所有分頁同步都沒執行——自主任務「執行器」下拉選了無障礙卻沒存進 localStorage（所以測試連線仍走 atx-agent 而失敗）、模型勾選清單／記憶／語音選單也都沒更新。改為補回隱藏空殼；同步失敗改印 console.warn。
   v1.3.0 - 批次 8（v2.6.32）。「整合」分類新增「🖥️ 電腦遙控」區塊（tab-remote，內容由 nova-remote.js 繪製）。
   v1.2.0 - 批次 7b（v2.6.31）。「Agent 與自主任務」分類新增「⚡ Jev 快速判斷」區塊（tab-jev，內容由 nova-jev-ui.js 繪製）。
   v1.1.0 - 批次 7a（v2.6.30）。「Agent 與自主任務」分類新增「技能」區塊（tab-skills，內容由 nova-skill-ui.js 繪製）。
   v1.0.0 - 初版（v2.6.28）。對標桌面版 v3.51.0「設定頁分 6～7 大類」的手機版：頂端搜尋框＋橫向膠囊分類列（一般與外觀／模型與金鑰／Agent 與自主任務／記憶／整合／語音與錄音），
            每個分類下是帶標題與說明的卡片區塊（.ns-sec）。做法：執行時把原本的 tab-* 區塊「整塊搬進」對應卡片（元素 id、事件完全不變），tab-main 依內容拆成
            「Google 與代理」「API 金鑰與 Local API」「資料與備份」三塊。舊的 switchSettingsTab(tab-xxx) 仍可用（會切到所屬分類並捲到該區塊），所以其他程式不用改。
            舊的 10 顆分頁按鈕保留在 DOM（隱藏），讓原本函式不會找不到元素。桌面版有「技能」分類，手機版沒有對應功能所以不放。
   樣式在 nova-ui.css 第 10 節（.ns-*）。
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    var W = window, $ = function (id) { return document.getElementById(id); };
    var CATS = [
        { id: 'general', icon: 'ph-sliders-horizontal', name: '一般與外觀', desc: '介面主題、資料備份與儲存位置。', secs: [['ui', '外觀與主題', '選擇黑夜、白晝或白晝2模式。'], ['data', '資料與備份', '記憶、儲存位置與完整備份。']] },
        { id: 'models', icon: 'ph-lock-key', name: '模型與金鑰', desc: 'API 金鑰、本機模型、模型備援，以及主畫面可選的模型。', secs: [['keys', 'API 金鑰與 Local API', '各家 AI 與搜尋服務的金鑰，只存在這支手機。'], ['failover', '🔁 模型備援', '模型到用量上限或故障時，換備用金鑰、再換另一家。'], ['models', '啟用的模型', '取消勾選的模型不會出現在主畫面選單。'], ['fusion', '⚛ Nova Fusion（綜合模型）', '把多個模型組成一個：每題分派給最適合的模型，或同時問好幾個再整合。組成清單可以自己改。']] },
        { id: 'agent', icon: 'ph-robot', name: 'Agent 與自主任務', desc: 'AI 操作手機的執行器、判斷器、執行安全與 Python 環境。', secs: [['autotask', 'AI 自主任務', '執行器、判斷器、回合數與逾時。'], ['autoroute', '智慧分派', '一般對話時，由 AI 判斷要不要派專家或改用自主任務。'], ['safety', '🛡️ 執行安全', '沒人在場時的確認、自主任務續跑點、更新後自動檢查。'], ['jev', '⚡ 快速判斷（Jev／Gemini Decision）', '小決策模型：完成複查、技能比對、參數建議、智慧分派。'], ['py', '🐍 Python 與 Termux', 'AI 寫的 Python 在哪裡跑：手機（Termux／Pyodide）或雲端隔離環境。']] },
        { id: 'proactive', icon: 'ph-lightbulb', name: '主動與提醒', desc: 'NOVA 主動找你：建議、長期目標、情境觸發、每日提醒與雲端分身。', secs: [['pbudget', '🪙 主動功能總開關與用量上限', '主動建議、長期目標、情境觸發共用的開關、安靜時段與每天 token 上限。'], ['ideas', '💡 主動建議', '依你的記憶、排程、行事曆與最近的對話，提出今天可以幫你做的事。'], ['watch', '⚡ 主動觸發（信件／排程／記憶）', '有新信、行程快開始、記憶裡有快到的日子時，NOVA 主動整理並建議下一步。'], ['approvals', '🗳 等你決定與行動紀錄', '需要你批准的事集中在這裡，也看得到 NOVA 最近做了什麼。'], ['goals', '🎯 長期目標', '跨天的目標交給雲端分身分次推進，需要你決定時停下來問。'], ['psync', '💻 跨裝置進行中的事項', '手機與電腦的主動建議、等你決定、長期目標互相看得到，也能遠端操作電腦的長期目標；下面是對話接力（推到另一台接著聊）。'], ['triggers', '📍 情境觸發', '到家、到公司、開始充電、連上 Wi‑Fi、行程快開始時主動提醒。'], ['digest', '☀️ 每日提醒與雲端分身', '每日提醒、需要你注意、雲端分身連線與雲端任務。'], ['research', '🔭 主動研究（唯讀）', '背景定時查你關心的主題，有新進展才通知。']] },
        { id: 'skills', icon: 'ph-puzzle-piece', name: '技能', desc: 'AI 學會的可重播技能、自動學習。', secs: [['skills', '技能管理', '自主任務存成技能、重播與管理。']] },
        { id: 'memory', icon: 'ph-brain', name: '記憶', desc: '跨對話的長期記憶、AI 思考與私密對話記憶。', secs: [['memory', 'AI 記憶', '中期摘要、長期事實與維護守則。'], ['thoughts', 'AI 思考', 'AI 在背景整理想法與靈感。'], ['privmem', '私密對話記憶', '私密對話自己的記憶，跟一般記憶分開。']] },
        { id: 'integrations', icon: 'ph-plug', name: '整合', desc: 'Google、Telegram、行事曆、工具與 MCP。', secs: [['remote', '🖥️ 電腦遙控', '內嵌電腦端 NOVA Desktop，遠端操作。'], ['google', 'Google 與代理', '系統代理、雲端備份與 Canvas CORS 代理。'], ['tg', 'Telegram', '接收排程推播與提醒。'], ['cal', '行事曆', '行事曆提醒與同步。'], ['tools', '工具與 MCP', 'Function Calling、遠端 MCP、本地技能、內建工具、Context Caching。'], ['github', 'GitHub', '建立 repository、commit、開 PR。'], ['social', '🗣 社群近況研究', 'Reddit／Hacker News／GitHub／YouTube 最近的討論。']] },
        { id: 'voice', icon: 'ph-microphone', name: '語音與錄音', desc: '常駐背景、語音喚醒、朗讀、語音辨識與錄音。', secs: [['wake', '🛡 常駐背景與語音喚醒', '常駐通知列、嘿 小希喚醒。'], ['voice', '語音與朗讀', '人聲、AWS Polly 與語音設定。'], ['rec', '錄音', '錄音與口譯設定。']] },
        { id: 'health', icon: 'ph-heartbeat', name: '系統健康', desc: '版本、模組、執行安全、模型備援、雲端連線、續跑點與主動功能用量，一個畫面看完。', secs: [['health', '系統健康', '打開這一頁時重新檢查一次。']] },
        { id: 'advanced', icon: 'ph-gear-six', name: '進階', desc: '資料保管與其他進階設定。', secs: [['vault', '🔐 資料保管', '加密保存、暗碼與救援碼。']] }
    ];
    // v1.5.0：卡片搬家表（元素 id → 區塊 id）。模組晚一點才掛上的卡片由 relocate() 搬過去。
    var MOVE = { 'nova-failover-box': 'failover', 'autotask-autoroute-box': 'autoroute', 'nova-safety-box': 'safety', 'nv-termux-card': 'py', 'nv-pywhere-card': 'py',
        'nova-proactive-budget-box': 'pbudget', 'nova-ideas-box': 'ideas', 'nova-watch-box': 'watch', 'nova-approvals-box': 'approvals', 'nova-goals-box': 'goals', 'nova-psync-box': 'psync', 'nova-handoff-box': 'psync', 'nova-triggers-box': 'triggers',
        'nova-digest-box': 'digest', 'nova-pr-card': 'research', 'nova-thoughts-panel': 'thoughts', 'nova-private-memory-settings': 'privmem',
        'nova-github-box': 'github', 'nova-social-box': 'social', 'nova-wake-card': 'wake', 'nova-health-box': 'health' };
    var NEW_SECS = ['failover', 'autoroute', 'safety', 'py', 'pbudget', 'ideas', 'watch', 'approvals', 'goals', 'psync', 'triggers', 'digest', 'research', 'thoughts', 'privmem', 'github', 'social', 'wake', 'health', 'vault'];
    var secOf = {};   // tab-xxx → cat id
    var current = 'general', built = false;

    function build() {
        var modal = $('settings-modal'); if (!modal || built) return; built = true;
        var card = modal.firstElementChild, scroller = card.querySelector('.overflow-y-auto.flex-1');
        var pillBar = card.querySelector('.mb-4.shrink-0.overflow-x-auto'); if (pillBar) pillBar.style.display = 'none';
        var tabs = {}; ['main', 'voice', 'tg', 'ui', 'rec', 'cal', 'models', 'memory', 'tools', 'autotask', 'skills', 'jev', 'remote', 'fusion'].forEach(function (k) { tabs[k] = $('tab-' + k); });
        // 拆 tab-main
        var main = tabs.main, parts = { google: null, keys: null, data: null };
        if (main) {
            Array.prototype.slice.call(main.children).forEach(function (el) {
                if (el.querySelector('#key-doc-url')) parts.google = el; else if (el.querySelector('#key-gemini')) parts.keys = el; else if (!parts.data) parts.data = el; else parts.data.appendChild(el);
            });
        }
        var content = { ui: tabs.ui, models: tabs.models, fusion: tabs.fusion, autotask: tabs.autotask, skills: tabs.skills, jev: tabs.jev, remote: tabs.remote, memory: tabs.memory, tg: tabs.tg, cal: tabs.cal, tools: tabs.tools, voice: tabs.voice, rec: tabs.rec, google: parts.google, keys: parts.keys, data: parts.data };
        NEW_SECS.forEach(function (k) { if (!$('tab-' + k)) { var d = document.createElement('div'); d.id = 'tab-' + k; d.className = 'space-y-3'; content[k] = d; } else content[k] = $('tab-' + k); });   // v1.5.0
        var wrap = document.createElement('div'); wrap.className = 'ns-nav-wrap';
        var sb = document.createElement('div'); sb.className = 'ns-search';
        sb.innerHTML = '<i class="ph-bold ph-magnifying-glass"></i><input id="ns-search-input" type="text" autocomplete="off" placeholder="搜尋設定…">';
        var nav = document.createElement('div'); nav.className = 'ns-nav'; nav.id = 'settings-nav-list';
        wrap.append(sb, nav);
        var holder = document.createElement('div'); holder.id = 'ns-cats';
        var empty = document.createElement('div'); empty.id = 'ns-search-empty'; empty.className = 'hidden ns-empty'; empty.textContent = '找不到符合的設定項目'; holder.appendChild(empty);
        CATS.forEach(function (c) {
            var b = document.createElement('button'); b.type = 'button'; b.id = 'scat-btn-' + c.id; b.className = 'ns-nav-item' + (c.id === current ? ' active' : '');
            b.innerHTML = '<i class="ph-bold ' + c.icon + '"></i><span>' + c.name + '</span>'; b.onclick = function () { W.switchSettingsCategory(c.id); }; nav.appendChild(b);
            var cat = document.createElement('div'); cat.id = 'scat-' + c.id; cat.className = 'ns-cat' + (c.id === current ? '' : ' hidden'); cat.setAttribute('data-cat', c.id);
            var head = document.createElement('div'); head.className = 'ns-cat-head'; head.innerHTML = '<h2>' + c.name + '</h2><p>' + c.desc + '</p>'; cat.appendChild(head);
            if (c.secs.length >= 4) {   // v1.5.0：跳到區塊
                var jump = document.createElement('div'); jump.className = 'ns-jump'; jump.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px';
                c.secs.forEach(function (s) { var jb = document.createElement('button'); jb.type = 'button'; jb.setAttribute('data-jump', s[0]); jb.className = 'nv-ghost'; jb.style.cssText = 'font-size:11px;padding:3px 9px;border-radius:999px;border:1px solid var(--nv-line,#334155)'; jb.textContent = s[1].replace(/（.*?）/g, ''); jb.onclick = function () { var sec = cat.querySelector('.ns-sec[data-ns-id="' + s[0] + '"]'); if (sec && sec.scrollIntoView) sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); }; jump.appendChild(jb); });
                cat.appendChild(jump);
            }
            c.secs.forEach(function (s) {
                var el = content[s[0]]; if (!el) return;
                var sec = document.createElement('section'); sec.className = 'ns-sec'; sec.setAttribute('data-ns-id', s[0]);
                var h = document.createElement('div'); h.className = 'ns-sec-head'; h.innerHTML = '<h3>' + s[1] + '</h3><p>' + s[2] + '</p>';
                var body = document.createElement('div'); body.className = 'ns-sec-body'; body.appendChild(el); el.classList.remove('hidden');
                sec.append(h, body); cat.appendChild(sec); secOf['tab-' + s[0]] = c.id;
            });
            holder.appendChild(cat);
        });
        secOf['tab-main'] = 'models';
        card.insertBefore(wrap, scroller); scroller.textContent = ''; scroller.appendChild(holder);
        $('ns-search-input').addEventListener('input', function () { search(this.value); });
        // v1.3.1：原本的 switchSettingsTab 會對固定清單裡的每個 tab-／stab- id 做 classList 操作，任何一個找不到就整個丟錯，
        // 導致各分頁的同步（自主任務下拉的 onchange、模型勾選清單、記憶、語音…）全部沒執行。清掉 scroller 後 tab-main 等外殼會消失，這裡補回隱藏的空殼。
        var stash = document.createElement('div'); stash.id = 'ns-stash'; stash.style.display = 'none';
        ['main', 'voice', 'tg', 'ui', 'rec', 'cal', 'models', 'tools', 'memory', 'autotask'].forEach(function (k) {
            if (!$('tab-' + k)) { var d = document.createElement('div'); d.id = 'tab-' + k; d.className = 'hidden'; stash.appendChild(d); }
            if (!$('stab-' + k)) { var b = document.createElement('button'); b.id = 'stab-' + k; stash.appendChild(b); }
        });
        card.appendChild(stash);
        relocate();
        try { new MutationObserver(function () { clearTimeout(relocate._t); relocate._t = setTimeout(relocate, 80); }).observe(holder, { childList: true, subtree: true }); } catch (e) { /* 舊 WebView */ }
    }
    // v1.5.0：把模組晚一點才掛上的卡片搬到各自的區塊；空的區塊隱藏
    function relocate() {
        if (!built) return;
        Object.keys(MOVE).forEach(function (id) {
            var el = $(id), to = $('tab-' + MOVE[id]);
            if (!el || !to || el.parentNode === to) return;
            if (id === 'nv-pywhere-card' && $('nv-termux-card') && $('nv-termux-card').parentNode === to) { if (el.previousElementSibling !== $('nv-termux-card')) to.insertBefore(el, $('nv-termux-card').nextSibling); return; }
            to.appendChild(el); el.classList.remove('hidden');
        });
        Array.prototype.forEach.call(document.querySelectorAll('#ns-cats .ns-sec'), function (sec) {
            var body = sec.querySelector('.ns-sec-body'), tab = body && body.firstElementChild, id = sec.getAttribute('data-ns-id');
            var empty = !tab || (!tab.children.length && !String(tab.textContent || '').trim());
            sec.style.display = (empty && NEW_SECS.indexOf(id) >= 0) ? 'none' : '';
            var jb = document.querySelector('#ns-cats .ns-jump [data-jump="' + id + '"]'); if (jb) jb.style.display = sec.style.display;
        });
    }

    var orig = W.switchSettingsTab;
    function runHooks(cat) {   // 原本 switchSettingsTab 在切到各分頁時會做的同步（重畫清單、填值…）
        if (typeof orig !== 'function') { console.warn('[settings-ui] 找不到原本的 switchSettingsTab'); return; }
        var tabs = []; CATS.forEach(function (c) { if (c.id === cat) c.secs.forEach(function (s) { tabs.push('tab-' + s[0]); }); });
        var KNOWN = ['main', 'voice', 'tg', 'ui', 'rec', 'cal', 'models', 'tools', 'memory', 'autotask'];
        tabs.forEach(function (t) { if ($(t) && KNOWN.indexOf(t.slice(4)) >= 0) { try { orig(t); } catch (e) { console.warn('[settings-ui] sync ' + t + ' 失敗：', e && e.message); } } });
        if (cat === 'models' && W.NovaFusion && typeof W.NovaFusion.renderSettings === 'function') { try { W.NovaFusion.renderSettings(); } catch (e) { console.warn('[settings-ui] fusion', e); } }   // v1.4.0
        if (cat === 'integrations' && W.NovaGitHub && W.NovaGitHub._t && typeof W.NovaGitHub._t.render === 'function') { try { W.NovaGitHub._t.render(); } catch (e) { /* 忽略 */ } }   // v1.4.1
        if (cat === 'integrations' && typeof W.novaRemoteRenderSettings === 'function') { try { W.novaRemoteRenderSettings(); } catch (e) { /* 忽略 */ } }
        if ((cat === 'agent' || cat === 'skills') && typeof W.novaSkillRenderSettings === 'function') { try { W.novaSkillRenderSettings(); if (W.novaJevRenderSettings) W.novaJevRenderSettings(); } catch (e) { /* 技能區塊繪製失敗不影響其他 */ } }
        if (cat === 'proactive') ['NovaProactiveBudget', 'NovaIdeas', 'NovaWatch', 'NovaApprovals', 'NovaGoals', 'NovaProSync', 'NovaHandoff', 'NovaTriggers'].forEach(function (n) { try { if (W[n] && W[n].renderSettings) W[n].renderSettings(); } catch (e) { console.warn('[settings-ui] ' + n, e); } });   // v1.5.0
        if (cat === 'health') { try { if (W.NovaHealth && W.NovaHealth.render) W.NovaHealth.render(); } catch (e) { console.warn('[settings-ui] health', e); } }
        if (cat === 'advanced') { try { var vh = $('tab-vault'); if (vh && W.NovaVaultApp && W.NovaVaultApp.renderPanel) W.NovaVaultApp.renderPanel(vh, {}); } catch (e) { console.warn('[settings-ui] vault', e); } }
        relocate();
        Array.prototype.forEach.call(document.querySelectorAll('#ns-cats [id^="tab-"]'), function (el) { el.classList.remove('hidden'); });
    }
    W.switchSettingsCategory = function (id) {
        build(); current = id;
        CATS.forEach(function (c) { var el = $('scat-' + c.id), b = $('scat-btn-' + c.id); if (el) el.classList.toggle('hidden', c.id !== id); if (b) b.classList.toggle('active', c.id === id); });
        var si = $('ns-search-input'); if (si && si.value) { si.value = ''; search(''); }
        runHooks(id);
        var sc = $('ns-cats') && $('ns-cats').parentNode; if (sc) sc.scrollTop = 0;
        var b = $('scat-btn-' + id); if (b && b.scrollIntoView) { try { b.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* ignore */ } }
    };
    W.switchSettingsTab = function (tabId) {   // 舊介面：切到分頁＝切到所屬分類並捲到該區塊
        build(); var cat = secOf[tabId] || 'general';
        W.switchSettingsCategory(cat);
        var el = $(tabId); if (el && el.closest) { var sec = el.closest('.ns-sec'); if (sec && sec.scrollIntoView) { sec.scrollIntoView({ block: 'start' }); sec.classList.add('ns-flash'); setTimeout(function () { sec.classList.remove('ns-flash'); }, 1200); } }
    };
    function search(q) {
        q = String(q || '').trim().toLowerCase(); var any = false, root = $('ns-cats'); if (!root) return;
        root.classList.toggle('ns-searching', !!q);
        CATS.forEach(function (c) {
            var cat = $('scat-' + c.id), hit = false;
            Array.prototype.forEach.call(cat.querySelectorAll('.ns-sec'), function (sec) {
                var txt = (sec.textContent + ' ' + Array.prototype.map.call(sec.querySelectorAll('input,textarea'), function (i) { return (i.placeholder || '') + ' ' + (i.type === 'password' ? '' : i.value || ''); }).join(' ')).toLowerCase();
                var m = !q || txt.indexOf(q) !== -1; sec.classList.toggle('ns-hit-hide', !m); if (m) hit = true;
            });
            cat.classList.toggle('hidden', q ? !hit : c.id !== current); if (hit && q) any = true;
        });
        var e = $('ns-search-empty'); if (e) e.classList.toggle('hidden', !q || any);
    }
    var origOpen = W.openSettings;
    W.openSettings = function () { var r = origOpen && origOpen.apply(this, arguments); try { build(); W.switchSettingsCategory(current); } catch (e) { /* ignore */ } return r; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
