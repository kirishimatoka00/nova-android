/* ═══════════════════════════════════════════════════════════════════════
   nova-experts-glue.js — NOVA Android 多專家協作／多專家會議／並行作業的「接線層」（跟 index.html 放同一個資料夾 www/）
   版本：v1.11.5
   版本紀錄：
   v1.11.5 - App v2.6.221：解鎖多 Bot 的 Outlook 唯讀工具（outlook_emails_list／outlook_email_read／outlook_calendar_list），
            改由獨立常駐 App 產出的手機本機 outlook_sync.md（新檔 nova-outlook-md.js v1.0.0-android.1）讀取：
            ① 將三個 Outlook 唯讀工具從 BOT_ALWAYS_UNSUPPORTED 移至 BOT_NEEDS_OUTLOOK_MD（啟用本機 OWA .md 讀取時自動開放給已勾選的 Bot）。
            ② botNative 新增 outlook_emails_list（回傳 JSON 相容 compactMailList m1 短代號與 total）、outlook_email_read、outlook_calendar_list。
   v1.11.4 - App v2.6.220：Bot 增加刪除 Google 行事曆排程權限（搭配 nova-google.js v1.9.3、nova-bots.js v1.3.5-android.1）：
            ① BOT_NEEDS_CAL 加入 calendar_delete；沒授權 Google 行事曆時自動列為不可用。
            ② botNative 的 calendar_list 傳遞 q／time_min／time_max 給 NovaGoogle.calendarList，方便精準找事件 id。
            ③ botWrite 新增 calendar_delete 分支，呼叫 NovaGoogle.calendarDelete(a.event_id) 並回傳已刪除事件標題、時間與 id。
   v1.11.3 - App v2.6.186：給「📮 NOVA 通知」交辦用的兩個出口（搭配新檔 nova-desk.js v1.0.0-android.1）：
            ① deskRoster()：多 Bot 模式開著時回傳啟用中的 Bot（id、名稱、圖示），沒開就回空陣列。
            ② deskRun(sid, { botId, title, instruction, type, request })：把一句交辦變成一項多 Bot 任務，交給指定的 Bot（找不到就用第一位），
               在 sid 對話背景執行（沿用 startBotBatch：成品、失敗訊息照舊貼回那個對話；成果不另開新對話）。立即回傳 { ok, bot, done }，
               done 是整批結束的 Promise（給 NovaDesk 補未讀數與通知）。多 Bot 模式沒開、沒有啟用的 Bot 或沒有 AI 金鑰時回 { ok:false, reason }。
               高風險動作照舊：有人在場跳確認，沒人在場不執行。
   v1.11.2 - App v2.6.184：多 Bot 可以讀寫 NOVA 筆記（對標桌面 nova-app-main.js v1.64.0；搭配 nova-notes-tools.js v1.1.0-android.1、nova-bots.js v1.3.4-android.1）：
            ① deps.notesTool：Bot 的讀筆記工具（notes_search／notes_list／notes_folders／notes_read）交給 NovaNotesTools.execute。
            ② botWrite 收到 notes_ 開頭的寫入工具時改交給 NovaNotesTools，帶 preApproved:true——Bot 的寫入把關（寫入總開關、哨兵、高風險確認、
               沒人在場送「待批准」）已經處理過，筆記工具不再跳第二次確認；批准後接續也走同一條路。
   v1.11.1 - App v2.6.182：「▾ 收起面板」改成面板右上角的精簡圖示鈕（圓角方鈕＋向下箭頭，32×32，固定在右上角、與模式分段列同一列垂直置中）；
            模式分段列右側預留空間、不換行（窄螢幕可橫向滑動，並自動把目前模式捲進畫面），不會跑到按鈕底下；按鈕列不再被「收起面板」撐開。
            功能不變（收起面板、模式仍開著）。
   v1.11.0 - App v2.6.181：移植桌面 nova-app-main.js v1.42.0 的「BotFather」——多 Bot 模式內建、不能刪除、依需求產生 Bot 的 Bot：
            ① 在多 Bot 模式輸入「@BotFather 我要一個…的 Bot」：用派工模型（並行設定的「派工」模型，空＝預設模型）把需求轉成 Bot 設定
               （名稱、圖示、角色與做事方式、專業知識、模型、可上網、工具、可否交辦、長期記憶），從底部跳出可修改的預覽，按「✨ 建立 Bot」才新增
               （寫進專家清單＋多 Bot 的 Bot 設定，格式與桌面相同，跟著「專家與 Bot」同步）；需求太模糊時 BotFather 先發問（回覆一樣用 @BotFather 開頭，
               會帶入最近幾則跟 BotFather 的對話）。也支援「修改 X …」（預覽後儲存）、「刪除 X」（一定再確認）、「列出所有 Bot」、「說明」。
            ② 不能刪除：BotFather 不在專家清單裡（虛擬 Bot），不會被刪除、停用、同步覆蓋，也不會被協作報告／會議／並行作業挑去答題；
               名稱「BotFather」保留，不能拿來建立或改名；BotFather 也不能修改或刪除自己。
            ③ 安全：工具只從 nova-bots.js 的 TOOLS 清單挑（不認得的自動剔除）；敏感群組（大眾運輸、個人資料、進階唯讀、寫入、進階動作）只有需求明講才會被提議，
               預覽用紅框標示；寫入與進階動作照樣受多 Bot 總開關與確認管制。手機版暫不支援的工具在預覽裡標「（手機版暫不支援）」。
            ④ 「管理專家 → 🤖 多 Bot」分頁（模式開啟時）多一張 BotFather 說明卡，含「✨ 用 BotFather 建立 Bot」（切到多 Bot 模式並在輸入框填好 @BotFather）；
               多 Bot 面板說明文字加上 BotFather。
   v1.10.0 - App v2.6.176（使用者要求：多專家面板不要一直佔用對話空間）：
            ① 輸入框上方的多專家面板（#nova-experts-bar）可以收起：面板多一個「▾ 收起面板」按鈕，收起後只剩輸入區的「多專家」鈕維持發光，表示模式仍開著。
               流程：點「多專家」開啟模式 → 面板出現 → 選協作報告／多專家會議／並行作業／多 Bot → 按「▾ 收起面板」。
            ② 「多專家」鈕的行為改成：模式關著 → 開啟模式並展開面板；模式開著 → 展開／收起面板（不會關掉模式）。
               要關閉多專家模式只能展開面板按「關閉模式」。toggle() 對外名稱不變（toggleNovaExpertsMode 仍呼叫它）；新增 expandBar／collapsePanel／closeMode（檔內已有 openPanel〔進度面板〕，所以不用這個名稱）。
            ③ 面板收合狀態存在 nova_experts_panel（'collapsed'／'open'，只存本機、不跨裝置同步）；每次重新開啟模式都會先展開面板。
   v1.9.1 - App v2.6.173：Bot 的 TravelAgent 工具改成跟桌面相同的 3 個（nova-bots.js v1.3.1-android.1）：TRAVEL_TOOLS、botUnsupported 的清單跟著縮成
            travel_where_am_i／travel_nearby／travel_route；「旅遊與周邊助理」的提示改成用 travel_nearby 的 category（parking／weather）與 subcategory（YouBike）、place 查停車、天氣、指定地點。
            botNative 的 travel_* 執行不變（仍交給 NovaTravelCore.run）。
   v1.9.0 - App v2.6.172（使用者要求：TravelAgent 所有功能都能被 Bot 呼叫）：
            ① 多 Bot 的原生工具執行（botNative）多一支：travel_*（7 個，nova-bots.js v1.3.0-android.1 的 travel 群組）交給 NovaTravelCore.run，結果用 NovaTravelCore.format 轉成文字。
               NovaTravelCore 沒載入時這 7 個列為不支援（botUnsupported）。
            ② 管理視窗 →「🤖 多 Bot」多一個「＋ 建立 TravelAgent 專家」（createTravelExpert，nova-bots-ui.js v1.2.0-android.1）：新增專家 x_travel（🗺️ 旅遊與周邊助理），
               並勾好 7 個 TravelAgent 工具＋上網搜尋／讀網頁／記憶；已存在就只補勾工具。
   v1.8.0 - App v2.6.151（對標桌面 nova-app-main.js v1.24.0 ④「專家模式」）：專家／各階段的模型下拉多 DeepSeek（V4 Pro／V4.1 Flash）；主模型選 DeepSeek 且有金鑰時，
            預設模型跟著用 DeepSeek；callModel 的 DeepSeek 分支走 NovaDeepSeek.chat，專家勾選「網路搜尋」時用 DeepSeek 的聯網工具並帶回來源。
   v1.7.2 - App v2.6.130（搭配 nova-jev.js Android v1.7.0）：智慧分派在快速判斷沒把握、改由 AI 判斷時，把 AI 的結果記成那筆快速判斷的標註（NovaJev.label）。
   v1.7.1 - App v2.6.129。多 Bot 的 deps 多一個 memPropose：Bot 記到團隊記憶的事同時變成「記憶提案」（NovaMemory.propose，nova-memory.js v1.6.0），
            使用者在設定頁的記憶分頁同意後才進主記憶。記憶核心沒載入時不做任何事。
   v1.7.0 - App v2.6.128。對標桌面 v3.122.0～v3.123.0（nova-bots.js 改移植桌面 v1.6.0）：
            ① 專家與 Bot 的 Drive 同步多帶「團隊共用記憶」（Bot id __team__）——桌面 v3.122.0 起會同步這份記憶，手機若不一起收集，
               同步框架會把「手機這邊沒有」誤當成「手機刪掉了」而刪掉桌面的團隊記憶；現在兩邊一致。
            ② inbox_summary（讀桌面常駐大腦的收件匣）列為手機不支援的工具（手機沒有常駐大腦；要看收件匣請用「電腦遙控 → 🧠 收件匣／待批准」）。
            ③ 多 Bot 設定裡桌面新增的 toolMode／sentinelOn／sentinelModel／vectorMemory／teamMemory 會原樣保留並同步：nova-bots.js v1.2.0-android.1 的 normalizeSettings 保留這些欄位，
               saveBSettings 改成跟目前設定合併後再存（手機的設定畫面沒有這些欄位，原本按「儲存」會把它們存成預設值）。
   v1.6.0 - App v2.6.125。對標桌面 v3.121.0：設了同步密語（nova-datasync.js v1.4.0）時 TDX 金鑰不再放進 NOVA_Bots_Sync.json，改走加密的 NOVA_Secrets_Sync.json；
            沒設密語時照舊明文，但「清空 TDX 金鑰」改成會傳播到另一台（原本不傳播）；NovaTransit 沒載入時標 __skip__，不會被當成刪除。
   v1.5.0 - App v2.6.124。移植桌面版 v3.117～v3.119：① 大眾運輸（TDX）：新工具 transit_thsr／transit_tra／transit_metro／transit_bus（nova-transit.js），管理視窗「＋ 建立大眾運輸專家」一鍵建立專家 x_transit 並勾好工具；
            ② 開放更多工具進 Bot 設定：進階動作 python_run／shell_run／mcp_list／mcp_call／skill_list／skill_run（每次確認、總開關預設關、各裝置自己決定）、firecrawl_*（需金鑰）、memory_core_get_all、
            calendar_list／calendar_create／calendar_update、docs_write（需 Google 對應授權）；botUnsupported() 改成依「Termux／Google 授權／金鑰」動態決定哪些工具暫時不給模型；
            ③ 同步：加入 mode/<鍵>（專家／Bot 模式選擇）與 tdx/all（TDX Client ID／Secret，只寫入有值欄位、刪除不傳播）；powerEnabled 列為各裝置專屬。
            仍不支援：Outlook、browser_*、desktop_*、Bot 排程。
   v1.4.0 - App v2.6.122。多 Bot 開放 gmail_draft（存草稿，低風險）／gmail_send（寄信，高風險每次確認，排程不可用）／gmail_trash（移到垃圾桶，高風險）：用 NovaGoogle.gmailDraft／gmailSend／gmailTrash，
            需要 Google 授權「Gmail 寫入」（gmail.modify）；沒有這個授權時三個工具從給模型的工具清單排除（botUnsupported()），呼叫時回傳說明怎麼重新授權。
   v1.3.0 - App v2.6.121。多 Bot 新增 6 個工具：document_read（讀 Termux 裡的檔案；docx／pptx／xlsx／pdf 走橋接的 markitdown）、file_write（寫檔到 Termux 家目錄或
            ~/storage/shared；已存在或 overwrite 一律高風險要確認；禁止隱藏檔與 ~/nova_bridge）、insight_events／insight_markets／insight_predmarkets（用內建 NovaInsightCore）、
            research_substance／research_literature（用內建 NovaResearchCore）。document_read／file_write 沒設定 Termux 橋接時會從給模型的工具清單排除（botUnsupported()）。
            仍不支援：Gmail 草稿／寄信／垃圾桶、Outlook、行事曆、排程。
   v1.2.0 - App v2.6.120。移植桌面版 v3.112.0～v3.115.0：① 多 Bot 模式（模式列新增「🤖 多 Bot」，開關在管理視窗「🤖 多 Bot」分頁，預設關閉；引擎 nova-bots.js、介面 nova-bots-ui.js；
            Bot＝專家＋Bot 設定（工具／記憶／可交辦）＋長期記憶，可互相交辦、討論、審稿）；② 專家與 Bot 跨裝置同步：在 NovaDataSync 註冊 'bots'（檔案 NOVA_Bots_Sync.json，鍵格式與桌面版相同：
            expert/<id>、cfg/<設定鍵>、profile/<id>、mem/<botId>/<noteId>；不同步各裝置自己的開關、寫入總開關、排程與金鑰），專家／設定／Bot 設定／記憶一有變動就觸發同步（nova-bots-changed）。
            手機版差異：沒有 sidecar（資料存 localStorage）、不支援排程、工具只做手機做得到的（見下方「多 Bot 模式」區塊說明）；onTaskFinished 與任務看板補上「由某某交辦」「發言／審稿」顯示。
   v1.1.0 - App v2.6.58。移植桌面版 v3.66／v3.67「智慧分派」的專家部分：新增 autoRoute(text)（先問 Jev routeTask，不確定／失敗退回一次輕量 LLM 判斷；失敗一律回 chat）與 autoRouteAvailable()；
            dispatch(text, o) 新增 o.auto（對話區提示「AI 判斷這是需要多位專家分工的任務」）、o.skipConfirm（驗證通過就直接開工，驗證不過仍跳確認視窗）、o.reason。開關與送出掛鉤在 nova-autoroute.js。
   v1.0.0 - 初版（批次 4）。移植自 NOVA Desktop 的 index.html「NOVA-EXPERTS-GLUE」區塊（v3.5x，不改桌面版）：
            ① 引擎本體沿用 nova-experts.js／nova-meeting.js／nova-tasks.js（原樣移植），這支檔案負責把引擎接到手機版 App：
               專家／設定的儲存（localStorage nova_experts_v1／nova_experts_settings_v1／nova_experts_mode …）、模型呼叫（Gemini／OpenAI／Grok，
               透過 nova-llm.js 的輔助函式）、知識庫檢索（novaKbRetrieveContext）、輸入框上方狀態列、管理視窗、進度面板、任務看板、派工確認視窗。
            ② 手機介面：所有視窗的外觀由 nova-ui.css（v1.1.0 起）的 #nova-experts-modal／#nova-dispatch-modal／#nova-roster-modal／#nova-exp-panel／
               #nova-tasks-board／#nova-experts-bar 區塊覆寫成手機排版（全螢幕管理視窗、可橫向滑動的分頁、單欄表單、貼底進度面板）。
            ③ 入口：「＋」選單裡的「多專家」按鈕（#experts-mode-toggle-btn）；開啟後 handleSendMessage 會把一般提問交給 NovaExpertsGlue.send()
               （斜線指令、自主／即時／翻譯模式不攔截）。
   依賴（全域）：appState、addMessage（第 7 個參數 sessionId）、renderMessages、saveToDB、scheduleEmergencyBackup、showToast、genMsgId、getTime、
                 novaKbRetrieveContext、_novaKbEffectiveDocType、nova-llm.js 的 _novaDr* 系列、window.NovaExperts／NovaMeeting／NovaExpertTasks。
   ═══════════════════════════════════════════════════════════════════════ */
window._novaExpAbort = new Set();
window._novaExpState = { running: false, cancel: false, owner: null };

window.NovaExpertsGlue = (function () {
    const K_EXPERTS = 'nova_experts_v1', K_SETTINGS = 'nova_experts_settings_v1', K_MODE = 'nova_experts_mode';
    const ENG = function () { return window.NovaExperts; };
    const K_BOTS_MODE = 'nova_bots_mode', K_BOTS_SET = 'nova_bots_settings_v1';   // v1.2.0 多 Bot 模式
    let _botsApplying = false;
    function botsChanged() { if (_botsApplying) return; try { window.dispatchEvent(new Event('nova-bots-changed')); } catch (e) { /* ignore */ } }
    const css = function (el, s) { el.style.cssText = s; return el; };
    const mk = function (tag, style, text) { const e = document.createElement(tag); if (style) e.style.cssText = style; if (text != null) e.textContent = text; return e; };
    const T = {   // 主題色：吃 nova-ui.css 的 token，沒有就用深色預設
        card: 'var(--nv-card, #0f172a)', card2: 'var(--nv-card-2, #1e293b)', text: 'var(--nv-text, #e2e8f0)', muted: 'var(--nv-muted, #94a3b8)',
        border: 'var(--nv-line-strong, #334155)', accent: 'var(--nv-accent, #a855f7)', hover: 'var(--nv-hover, rgba(148,163,184,.15))'
    };

    // ── 儲存 ──
    function loadExperts() {
        let list = null;
        try { list = JSON.parse(localStorage.getItem(K_EXPERTS) || 'null'); } catch (e) { list = null; }
        if (!Array.isArray(list) || !list.length) return ENG().defaultExperts();
        return list.map(ENG().normalizeExpert);
    }
    function saveExperts(list) { try { localStorage.setItem(K_EXPERTS, JSON.stringify(list.map(ENG().normalizeExpert))); } catch (e) { console.warn('[NOVA][專家] 儲存失敗', e); } botsChanged(); }
    function loadSettings() {
        let s = null;
        try { s = JSON.parse(localStorage.getItem(K_SETTINGS) || 'null'); } catch (e) { s = null; }
        return ENG().normalizeSettings(s || {});
    }
    function saveSettings(s) { try { localStorage.setItem(K_SETTINGS, JSON.stringify(ENG().normalizeSettings(s))); } catch (e) { /* ignore */ } botsChanged(); }
    function isOn() { return !!ENG() && localStorage.getItem(K_MODE) === 'on'; }
    const K_PANEL = 'nova_experts_panel';   // v1.10.0：面板收合狀態（本機專屬，不同步）
    function panelCollapsed() { try { return localStorage.getItem(K_PANEL) === 'collapsed'; } catch (e) { return false; } }
    function setPanelCollapsed(c) { try { localStorage.setItem(K_PANEL, c ? 'collapsed' : 'open'); } catch (e) { /* ignore */ } }

    // ── 模型解析 ──
    // ★ v3.54.0：主選單選的是 OpenAI 且有 OpenAI 金鑰時，「跟隨預設模型」就跟著用 OpenAI 子模型；其餘行為不變（Gemini）。
    function hasOpenAiKey() { return !!(appState.keys.openai || localStorage.getItem('nova_key_openai')); }
    function hasDsKey() { return !!(appState.keys.deepseek || localStorage.getItem('nova_key_deepseek')); }   // v1.8.0
    function hasLlmKey() { return !!(appState.keys.gemini || localStorage.getItem('nova_key_gemini') || hasOpenAiKey() || hasDsKey()); }
    function defaultModel() {
        if (appState.currentModel === 'gpt' && hasOpenAiKey()) return _novaDrResolveGptModel(appState.gptModel);
        if (appState.currentModel === 'deepseek' && hasDsKey()) return window._novaMigrateDeepseekId(appState.deepseekModel || 'deepseek-v4-pro');   // v1.8.0
        return _novaDrResolveGeminiModel(appState.geminiModel, 'gemini-3.6-flash');
    }
    function resolveModel(name) {
        const n = String(name || '').trim();
        if (!n) return defaultModel();
        if (n.indexOf('grok-') === 0) return _novaDrResolveGrokModel(n);
        if (n.indexOf('gpt-') === 0) return _novaDrResolveGptModel(n);
        if (/^deepseek[-:]/.test(n)) return window._novaMigrateDeepseekId(n.replace(/^deepseek:/, ''));   // v1.8.0
        return _novaDrResolveGeminiModel(n, defaultModel());
    }

    // ── 模型呼叫（Gemini 走 sidecar 代理、登記到專家模式自己的中止登記處） ──
    async function expFetch(url, fetchOpts, timeoutMs, taskId) {
        const controller = new AbortController();
        const tid = setTimeout(function () { try { controller.abort('timeout'); } catch (e) { controller.abort(); } }, timeoutMs);
        window._novaExpAbort.add(controller);
        if (taskId) { (window._novaExpTasksRT = window._novaExpTasksRT || { abortByTask: {}, cancelled: new Set() }); (window._novaExpTasksRT.abortByTask[taskId] = window._novaExpTasksRT.abortByTask[taskId] || new Set()).add(controller); }
        try {
            return await _novaLLMProxyFetch(url, Object.assign({}, fetchOpts, { signal: controller.signal }));
        } catch (error) {
            if (controller.signal.aborted) throw new Error(controller.signal.reason === 'user_stop' ? '使用者已手動停止' : '連線逾時（' + Math.round(timeoutMs / 1000) + ' 秒）');
            throw new Error((error && error.message) ? error.message : String(error));
        } finally {
            clearTimeout(tid);
            window._novaExpAbort.delete(controller);
            if (taskId && window._novaExpTasksRT && window._novaExpTasksRT.abortByTask[taskId]) window._novaExpTasksRT.abortByTask[taskId].delete(controller);
        }
    }
    async function callGemini(o) {
        const key = appState.keys.gemini || localStorage.getItem('nova_key_gemini') || '';
        if (!key) throw new Error('尚未在設定頁填入 Gemini API Key');
        const model = o.model;
        const gc = { maxOutputTokens: o.maxOutputTokens || 4096 };
        if (o.json && !o.search) gc.responseMimeType = 'application/json';   // 搜尋工具與 JSON 模式不能同時用
        const tc = _novaDrThinkingConfig(model, o.thinking);
        if (tc) gc.thinkingConfig = tc;
        const payload = { contents: [{ role: 'user', parts: [{ text: o.text || '' }] }], generationConfig: gc };
        if (o.system) payload.systemInstruction = { parts: [{ text: o.system }] };
        if (o.search) payload.tools = [{ googleSearch: {} }];
        const url = `https://generativelanguage.googleapis.com/${_novaDrGeminiApiVer(model)}/models/${model}:generateContent?key=${key}`;
        const tsec = 120;
        const res = await expFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), novaTimeoutSec: tsec }, tsec * 1000 + 15000);
        const raw = await res.text();
        let data = null; try { data = JSON.parse(raw); } catch (e) { data = null; }
        if (!res.ok) {
            const err = new Error((data && data.error && data.error.message) || ('HTTP ' + res.status + ' ' + raw.slice(0, 140)));
            err.status = res.status; throw err;
        }
        const cand = data && data.candidates && data.candidates[0];
        if (!cand) {
            const blk = data && data.promptFeedback && data.promptFeedback.blockReason;
            throw new Error('Gemini 沒有回傳內容' + (blk ? '（被安全機制攔截：' + blk + '）' : ''));
        }
        const parts = (cand.content && cand.content.parts) || [];
        const text = parts.filter(function (p) { return p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
        const sources = [];
        const chunks = cand.groundingMetadata && cand.groundingMetadata.groundingChunks;
        if (chunks) chunks.forEach(function (c) { if (c.web && c.web.uri) sources.push({ title: c.web.title || '', uri: c.web.uri }); });
        return { text: text, sources: sources };
    }
    // ★ v3.54.0：OpenAI。走 expFetch → 「停止」可真正中斷連線。o.search 時改走 Responses API 的內建 web_search，來源由 url_citation 取得。
    async function callGpt(o) {
        const key = appState.keys.openai || localStorage.getItem('nova_key_openai') || '';
        if (!key) throw new Error('尚未設定 OpenAI API Key（此專家／階段選了 OpenAI 模型）');
        if (o.search) {
            // 聯網：Responses API ＋ 內建 web_search（Chat Completions 沒有這個內建工具）
            const rb = { model: o.model, input: [{ role: 'user', content: (o.system ? o.system + '\n\n' : '') + (o.text || '') }], tools: [{ type: 'web_search' }] };
            const rr = await expFetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(rb) }, 240000, o.taskId);
            const rraw = await rr.text();
            let rdata = null; try { rdata = JSON.parse(rraw); } catch (e) { rdata = null; }
            if (!rr.ok) { const er = new Error('OpenAI API 錯誤（模型：' + o.model + '）：' + ((rdata && rdata.error && rdata.error.message) || ('HTTP ' + rr.status + ' ' + rraw.slice(0, 140)))); er.status = rr.status; throw er; }
            const parsed = _novaOpenAiParseResponses(rdata);
            if (!parsed.text) throw new Error('OpenAI 沒有回傳內容');
            return parsed;
        }
        const msgs = [];
        if (o.system) msgs.push({ role: 'system', content: o.system });
        msgs.push({ role: 'user', content: o.text || '' });
        const body = { model: o.model, messages: msgs };
        if (o.json) body.response_format = { type: 'json_object' };
        const res = await expFetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 180000, o.taskId);
        const raw = await res.text();
        let data = null; try { data = JSON.parse(raw); } catch (e) { data = null; }
        if (!res.ok) {
            const err = new Error('OpenAI API 錯誤（模型：' + o.model + '）：' + ((data && data.error && data.error.message) || ('HTTP ' + res.status + ' ' + raw.slice(0, 140))));
            err.status = res.status; throw err;
        }
        const msg = data && data.choices && data.choices[0] && data.choices[0].message;
        if (!msg) throw new Error('OpenAI 沒有回傳內容');
        return { text: msg.content || '', sources: [] };
    }
    async function callModel(o) {
        if (/^deepseek[-:]/.test(String(o.model))) {   // v1.8.0：DeepSeek（勾了網路搜尋就用 DeepSeek 的聯網工具）
            if (!hasDsKey()) throw new Error('尚未設定 DeepSeek API Key（此專家／階段選了 DeepSeek 模型）');
            const r = await NovaDeepSeek.chat({ model: o.model, system: o.system, text: o.text, search: !!o.search, timeoutMs: 180000 });
            return { text: r.text, sources: (r.sources || []).map(function (x) { return { title: x.title || '', uri: x.uri || '' }; }) };
        }
        if (String(o.model).indexOf('gpt-') === 0) return await callGpt(o);
        if (String(o.model).indexOf('grok-') === 0) {
            if (!appState.keys.grok) throw new Error('尚未設定 Grok API Key（此專家／階段選了 Grok 模型）');
            if (o.search) {
                const r = await _novaDrCallGrok({ model: o.model, text: (o.system ? o.system + '\n\n' : '') + o.text, timeoutMs: 180000 });
                return { text: r.text, sources: (r.citations || []).map(function (u) { return { title: '', uri: typeof u === 'string' ? u : (u && u.url) || '' }; }) };
            }
            const r = await _novaCallModel({ model: o.model, systemInstruction: o.system, userText: o.text, timeoutMs: 180000 });
            return { text: r.text };
        }
        return await callGemini(o);
    }
    async function kbRetrieve(query, scope) {
        scope = scope || {};
        const r = await novaKbRetrieveContext(query, {
            docTypes: Array.isArray(scope.docTypes) ? scope.docTypes : [],   // 明確傳陣列＝不套用全域「限定類型」
            folderIds: scope.folderIds, docIds: scope.docIds, topK: scope.topK, threshold: 0.5, wantMeta: true
        });
        return { items: (r && r.items) || [] };
    }

    // ── 輸入列按鈕與狀態列 ──
    function injectStyle() {
        if (document.getElementById('nova-exp-style')) return;
        const st = document.createElement('style');
        st.id = 'nova-exp-style';
        st.textContent =
            '@keyframes novaExpSpin{to{transform:rotate(360deg)}}' +
            '@keyframes novaExpGlow{0%,100%{background-position:0% 50%;box-shadow:0 0 0 1px rgba(168,85,247,.45),0 0 6px rgba(168,85,247,.25)}50%{background-position:100% 50%;box-shadow:0 0 0 1px rgba(216,180,254,.85),0 0 16px rgba(168,85,247,.6)}}' +
            'html:root body #nova-composer > #experts-mode-toggle-btn{grid-column:4;grid-row:2;justify-self:start;margin:0 !important;box-shadow:none;outline:none}' +
            'html:root body #experts-mode-toggle-btn{background:var(--nv-card-2,#1e293b) !important;color:var(--nv-muted,#64748b) !important;transition:background .25s,color .25s}' +
            'html:root body #experts-mode-toggle-btn:hover{color:var(--nv-text,#e2e8f0) !important}' +
            'html:root body #experts-mode-toggle-btn.nova-exp-on{background:linear-gradient(135deg,rgba(168,85,247,.55),rgba(99,102,241,.25),rgba(168,85,247,.55)) !important;background-size:220% 220% !important;color:#e9d5ff !important;animation:novaExpGlow 2.6s ease-in-out infinite}' +
            'html.theme-light:root body #experts-mode-toggle-btn.nova-exp-on{color:#581c87 !important}' +
            '#nova-experts-bar button{cursor:pointer}' +
            'html:root body #nova-experts-bar{box-sizing:border-box;width:calc(100% - 40px);max-width:820px;margin:0 auto 4px auto !important}' +
            'html:root body #nova-experts-bar{position:relative}' +   // v1.11.1：右上角收起鈕
            'html:root body #nova-experts-bar .nova-exp-seg{max-width:calc(100% - 42px) !important;flex-wrap:nowrap}html:root body #nova-experts-bar .nova-exp-seg button{white-space:nowrap;flex:none}' +
            'html:root body #nova-experts-bar button.nova-exp-collapse{position:absolute;top:7px;right:8px;width:32px;height:32px;min-height:32px !important;min-width:32px;padding:0 !important;margin:0;display:flex;align-items:center;justify-content:center;border-radius:9px;border:1px solid rgba(168,85,247,.45) !important;background:rgba(147,51,234,.14) !important;color:#c4b5fd !important;box-shadow:none}' +
            'html:root body #nova-experts-bar button.nova-exp-collapse:active{background:rgba(147,51,234,.35) !important}' +
            'html:root body #nova-experts-bar .nova-exp-seg button{background:transparent !important;color:var(--nv-text,#e2e8f0) !important;box-shadow:none}' +
            'html:root body #nova-experts-bar .nova-exp-seg button.nova-exp-seg-on{background:#9333ea !important;color:#fff !important}' +
            'html:root body #nova-experts-modal .nova-exp-tabs button{background:var(--nv-card-2,#1e293b) !important;color:var(--nv-text,#e2e8f0) !important;border:1px solid var(--nv-line-strong,#334155) !important}' +
            'html:root body #nova-experts-modal .nova-exp-tabs button.nova-exp-tab-on{background:#9333ea !important;color:#fff !important;border-color:#7e22ce !important;font-weight:700}' +
            'html:root body #nova-experts-modal .nova-exp-close{background:transparent !important;border:0 !important;color:var(--nv-muted,#94a3b8) !important}';
        document.head.appendChild(st);
    }
    function renderBar() {
        const btn = document.getElementById('experts-mode-toggle-btn');
        const on = isOn();
        const sub = subMode();
        if (btn) {
            btn.classList.toggle('nova-exp-on', on);
            btn.title = on ? '多專家模式（' + subLabel(sub) + '）：開啟（點一下' + (panelCollapsed() ? '展開' : '收起') + '面板；要關閉模式請在面板按「關閉模式」）' : '多專家模式：關閉（點一下開啟）';
        }
        try { const cb = document.getElementById('composer-experts-btn'); if (cb) { cb.classList.toggle('nova-exp-on', on); cb.title = btn ? btn.title : cb.title; } } catch (e) { /* ignore */ }   // v1.10.0：快捷鈕立即同步（不等 nova-mainui.js 輪詢）
        let bar = document.getElementById('nova-experts-bar');
        if (!on || panelCollapsed()) { if (bar) bar.remove(); return; }   // v1.10.0：收起面板時不佔對話空間
        const composer = document.getElementById('nova-composer');
        if (!composer || !composer.parentNode) return;
        if (!bar) {
            bar = mk('div', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 auto 4px auto;width:calc(100% - 40px);max-width:820px;box-sizing:border-box;padding:5px 10px;border-radius:10px;font-size:12px;border:1px solid rgba(168,85,247,.45);background:rgba(168,85,247,.10);color:' + T.text + ';');
            bar.id = 'nova-experts-bar';
            injectStyle();
            composer.parentNode.insertBefore(bar, composer);
        }
        bar.textContent = '';
        const list = loadExperts().filter(function (e) { return e.enabled; });
        const small = function (label, fn, extra) { const b = mk('button', 'padding:2px 9px;border-radius:7px;border:1px solid ' + T.border + ';background:' + T.card2 + ';color:' + T.text + ';' + (extra || ''), label); b.onclick = fn; return b; };
        // 模式切換（協作報告／多專家會議）
        const seg = mk('div', 'display:inline-flex;border-radius:8px;overflow:hidden;border:1px solid rgba(168,85,247,.55);');
        [['report', '🧑‍🔬 協作報告'], ['meeting', '🗣️ 多專家會議'], ['tasks', '⚡ 並行作業']].concat(botsOn() ? [['bots', '🤖 多 Bot']] : []).forEach(function (m) {
            const act = sub === m[0];
            const b = mk('button', 'padding:2px 10px;border:0;font-size:12px;font-weight:' + (act ? '700' : '400') + ';background:' + (act ? 'rgba(147,51,234,.55)' : 'transparent') + ';color:' + (act ? '#fff' : T.text) + ';', m[1]);
            if (act) b.className = 'nova-exp-seg-on';
            b.onclick = function () { if (!act) { setSubMode(m[0]); showToast(m[0] === 'meeting' ? '🗣️ 已切換為【多專家會議】：專家會在對話裡一起跟你討論，說「請總結」收尾' : m[0] === 'tasks' ? '⚡ 已切換為【並行作業】：用「@專家 要做的事」交辦，多位專家同時開工，成品貼回對話' : m[0] === 'bots' ? '🤖 已切換為【多 Bot】：用「@Bot名 要做的事」交辦，Bot 有記憶、會用工具，也能互相交辦' : '🧑‍🔬 已切換為【協作報告】：專家分工後產出一份完整報告'); } };
            seg.appendChild(b);
        });
        seg.className = 'nova-exp-seg';
        bar.appendChild(seg);
        try { requestAnimationFrame(function () { const a = seg.querySelector('.nova-exp-seg-on'); if (a && seg.scrollWidth > seg.clientWidth && a.offsetLeft + a.offsetWidth > seg.scrollLeft + seg.clientWidth) seg.scrollLeft = a.offsetLeft + a.offsetWidth - seg.clientWidth; }); } catch (e) { /* ignore */ }   // v1.11.1：窄螢幕時把目前模式捲進來
        const info = mk('span', 'color:' + T.muted + ';flex:0 0 100%;order:99;min-width:0;font-size:11px;line-height:1.5;');   // v3.54.1：說明文字獨立放在按鈕列下方，不再撐寬
        if (sub === 'bots') {
            const ts = loadTSettings(); const act = activeTaskCount();
            info.textContent = '🤖 多 Bot｜成員 ' + list.length + ' 位＋🧙 BotFather（「@BotFather 我要一個…的 Bot」幫你造 Bot）｜輸入「@Bot名 要做的事」交辦（可用 → 接力）｜Bot 會讀自己的記憶、用工具查資料、必要時互相交辦｜同時最多 ' + ts.concurrency + ' 項｜' + (act ? act + ' 項進行中' : '目前沒有進行中的任務');
        } else if (sub === 'tasks') {
            const ts = loadTSettings(); const act = activeTaskCount();
            info.textContent = '成員 ' + list.length + ' 位｜輸入「@專家 要做的事」交辦，例如 @小白 做簡報 → @老王 蒐集資料｜同時最多 ' + ts.concurrency + ' 項｜' + (act ? act + ' 項進行中' : '目前沒有進行中的任務');
        } else if (sub === 'meeting') {
            const ms = loadMSettings();
            const meet = getMeet(appState.currentSessionId);
            const spoke = meet ? meetMessages(appState.currentSessionId, meet).filter(function (m) { return m.speaker; }).length : 0;
            const names = MT().withDisplayNames(list).map(function (p) { return p.displayName; });
            info.textContent = '成員 ' + list.length + ' 位：' + (names.slice(0, 5).join('、') + (names.length > 5 ? '…' : '')) + '｜' + (ms.speakerMode === 'all' ? '全員發言' : '主持人挑選最多 ' + ms.maxSpeakers + ' 位') + '｜每次 ' + ms.rounds + ' 回合｜' + (meet ? '會議進行中（專家已發言 ' + spoke + ' 則）' : '尚未開始，直接發言即可');
        } else {
            const st = loadSettings();
            const n = st.selection === 'all' ? list.length : Math.min(st.maxExperts, list.length);
            info.textContent = '啟用 ' + list.length + ' 位專家｜' + (st.selection === 'all' ? '全員協作' : '自動挑選最多 ' + st.maxExperts + ' 位') + '｜交叉審閱 ' + st.crossReview + ' 輪｜' + (st.reviewer ? '含獨立審查' : '無審查') + '｜約 ' + ENG().estimateCalls(st, n) + ' 次模型呼叫';
        }
        bar.appendChild(info);
        if (sub === 'tasks' || sub === 'bots') {
            bar.appendChild(small('📋 任務看板' + (activeTaskCount() ? '（' + activeTaskCount() + '）' : ''), function () { toggleBoard(); }, TRT.boardOpen ? 'background:rgba(147,51,234,.35);' : ''));
        } else if (sub === 'meeting') {
            const meet2 = getMeet(appState.currentSessionId);
            if (meet2) {
                bar.appendChild(small('📝 總結', function () { summarizeNow(); }, 'background:#9333ea;color:#fff;border-color:transparent;font-weight:700;'));
                bar.appendChild(small('🔄 新會議', function () { newMeeting(); }));
            }
        } else {
            bar.appendChild(small('管理專家', function () { openManager('experts'); }));
        }
        bar.appendChild(small('設定', function () { openManager(sub === 'meeting' ? 'meeting' : sub === 'tasks' ? 'tasks' : sub === 'bots' ? 'bots' : 'settings'); }));
        const b3 = mk('button', 'padding:2px 9px;border-radius:7px;border:0;background:transparent;color:' + T.muted + ';', '關閉模式');
        b3.onclick = function () { closeMode(); };
        bar.appendChild(b3);
        const b4 = mk('button', '');   // v1.11.1：右上角精簡圖示鈕（樣式在 injectStyle 的 .nova-exp-collapse）
        b4.className = 'nova-exp-collapse';
        b4.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
        b4.onclick = function () { collapsePanel(); };
        b4.title = '收起面板（模式仍開著，點輸入區的「多專家」可再展開）'; b4.setAttribute('aria-label', '收起面板');
        bar.appendChild(b4);
    }
    function subLabel(m) { return m === 'meeting' ? '多專家會議' : m === 'tasks' ? '並行作業' : m === 'bots' ? '多 Bot' : '協作報告'; }
    // v1.10.0：「多專家」鈕＝模式關著就開啟並展開面板；模式開著就展開／收起面板（不關模式）。關閉模式只能在面板按「關閉模式」。
    function toggle() {
        if (!ENG()) { showToast('找不到多專家引擎（nova-experts.js 沒有載入）'); return; }
        if (!isOn()) {
            localStorage.setItem(K_MODE, 'on');
            setPanelCollapsed(false);
            renderBar();
            showToast('🧑‍🔬 已開啟【多專家模式】（' + subLabel(subMode()) + '）：在面板選好模式後，可按「▾ 收起面板」');
            return;
        }
        if (panelCollapsed()) expandBar(); else collapsePanel();
    }
    function expandBar() { if (!isOn()) return toggle(); setPanelCollapsed(false); renderBar(); }
    function collapsePanel() {
        if (!isOn()) return;
        setPanelCollapsed(true); renderBar();
        showToast('已收起面板，多專家模式（' + subLabel(subMode()) + '）仍開著；點輸入區的「多專家」可再展開');
    }
    function closeMode() {
        if (!isOn()) return;
        localStorage.setItem(K_MODE, 'off');
        setPanelCollapsed(false);
        renderBar();
        showToast('🧑‍🔬 已關閉多專家模式');
    }

    // ── 管理視窗 ──
    let ui = { tab: 'experts', editing: null, draft: null };
    function closeManager() { const m = document.getElementById('nova-experts-modal'); if (m) m.remove(); }
    function btnStyle(primary) {
        return 'padding:6px 14px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;border:1px solid ' + (primary ? 'transparent' : T.border) + ';background:' + (primary ? '#9333ea' : T.card2) + ';color:' + (primary ? '#fff' : T.text) + ';';
    }
    function fieldStyle() { return 'width:100%;box-sizing:border-box;background:' + T.card2 + ';color:' + T.text + ';border:1px solid ' + T.border + ';border-radius:8px;padding:6px 9px;font-size:13px;outline:none;font-family:inherit;'; }
    function labelEl(text, hint) {
        const l = mk('div', 'font-size:12px;font-weight:600;color:' + T.text + ';margin:10px 0 3px 0;', text);
        if (hint) l.appendChild(mk('span', 'font-weight:400;color:' + T.muted + ';margin-left:6px;', hint));
        return l;
    }
    function modelSelect(value, followLabel) {
        const sel = mk('select', fieldStyle());
        sel.appendChild(new Option(followLabel || '（跟隨預設模型）', ''));
        const g = _novaDrTextModelOptions('gemini'), k = _novaDrTextModelOptions('grok'), gp = _novaDrTextModelOptions('openai');
        g.forEach(function (o) { sel.appendChild(new Option(o.label, o.value)); });
        k.forEach(function (o) { sel.appendChild(new Option(o.label, o.value)); });
        gp.forEach(function (o) { sel.appendChild(new Option('OpenAI ' + o.label, o.value)); });
        _novaDrTextModelOptions('deepseek').forEach(function (o) { sel.appendChild(new Option(/deepseek/i.test(o.label) ? o.label : 'DeepSeek ' + o.label, o.value)); });   // v1.8.0
        sel.value = Array.from(sel.options).some(function (o) { return o.value === value; }) ? value : '';
        return sel;
    }
    function openManager(tab, editId) {
        closeManager();
        ui = { tab: tab || 'experts', editing: null, draft: null };
        if (editId) { const ex = loadExperts().filter(function (x) { return x.id === editId; })[0]; if (ex) { ui.editing = ex.id; ui.draft = JSON.parse(JSON.stringify(ex)); } }
        const overlay = mk('div', 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;');
        overlay.id = 'nova-experts-modal';
        overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) closeManager(); });
        const card = mk('div', 'width:min(780px,100%);max-height:90vh;display:flex;flex-direction:column;background:' + T.card + ';color:' + T.text + ';border:1px solid ' + T.border + ';border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden;');
        const head = mk('div', 'display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid ' + T.border + ';');
        head.appendChild(mk('b', 'font-size:15px;flex:1;', '🧑‍🔬 多專家協作'));
        const tabs = mk('div', 'display:flex;gap:6px;');
        tabs.className = 'nova-exp-tabs';
        injectStyle();
        const body = mk('div', 'padding:14px 16px;overflow-y:auto;flex:1;');
        const render = function () {
            tabs.textContent = '';
            [['experts', '專家'], ['settings', '協作設定'], ['meeting', '會議設定'], ['tasks', '並行設定'], ['bots', '🤖 多 Bot']].forEach(function (t) {
                const b = mk('button', 'padding:4px 12px;border-radius:8px;font-size:13px;cursor:pointer;border:1px solid ' + (ui.tab === t[0] ? '#9333ea' : T.border) + ';background:' + (ui.tab === t[0] ? 'rgba(147,51,234,.25)' : T.card2) + ';color:' + T.text + ';', t[1]);
                if (ui.tab === t[0]) b.className = 'nova-exp-tab-on';
                b.onclick = function () { ui.tab = t[0]; ui.editing = null; render(); };
                tabs.appendChild(b);
            });
            body.textContent = '';
            if (ui.tab === 'settings') renderSettings(body, render);
            else if (ui.tab === 'meeting') renderMeetingSettings(body, render);
            else if (ui.tab === 'tasks') renderTaskSettings(body, render);
            else if (ui.tab === 'bots') renderBotsTab(body, render);
            else if (ui.editing) renderEditor(body, render);
            else renderList(body, render);
        };
        const close = mk('button', 'background:transparent;border:0;color:' + T.muted + ';font-size:18px;cursor:pointer;padding:0 6px;', '✕');
        close.className = 'nova-exp-close';
        close.onclick = closeManager;
        head.append(tabs, close);
        card.append(head, body);
        overlay.appendChild(card);
        document.body.appendChild(overlay);
        render();
    }

    function kbScopeText(e) {
        const k = e.kb || {};
        const types = (k.docTypes || []).map(function (t) { return window.NovaKbTables ? window.NovaKbTables.docTypeLabel(t) : t; });
        const parts = [];
        parts.push(types.length ? '類型：' + types.join('、') : '類型：全部');
        if (k.folderIds && k.folderIds.length) parts.push(k.folderIds.length + ' 個資料夾');
        if (k.docIds && k.docIds.length) parts.push(k.docIds.length + ' 份指定文件');
        return parts.join('｜');
    }
    function renderList(body, rerender) {
        const list = loadExperts();
        body.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin-bottom:10px;line-height:1.6;',
            '勾選＝啟用。每位專家有自己的角色、專業知識與知識庫範圍；提問時由「調度者」挑出相關專家並分派子任務，專家各自檢索證據後並行發表看法，再經交叉審閱、聚合者整理、獨立審查者挑錯，產出一份附證據與審查紀錄的報告。'));
        list.forEach(function (e) {
            const row = mk('div', 'display:flex;align-items:flex-start;gap:10px;padding:9px 10px;border:1px solid ' + T.border + ';border-radius:10px;margin-bottom:8px;background:' + T.card2 + ';');
            const cb = mk('input'); cb.type = 'checkbox'; cb.checked = !!e.enabled; cb.style.cssText = 'margin-top:4px;accent-color:#9333ea;';
            cb.onchange = function () { e.enabled = cb.checked; saveExperts(list); renderBar(); };
            const mid = mk('div', 'flex:1;min-width:0;');
            mid.appendChild(mk('div', 'font-weight:700;font-size:14px;', e.icon + ' ' + e.name + (e.web ? '  🌐' : '') + (e.model ? '  · ' + e.model : '')));
            mid.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;', e.role));
            mid.appendChild(mk('div', 'font-size:11px;color:' + T.muted + ';margin-top:2px;', '知識庫範圍　' + kbScopeText(e) + (e.knowledge ? '｜專業知識 ' + e.knowledge.length + ' 字' : '')));
            const acts = mk('div', 'display:flex;gap:6px;flex-shrink:0;');
            const be = mk('button', btnStyle(false), '編輯'); be.onclick = function () { ui.editing = e.id; ui.draft = JSON.parse(JSON.stringify(e)); rerender(); };
            const bc = mk('button', btnStyle(false), '複製'); bc.onclick = function () {
                const c = JSON.parse(JSON.stringify(e)); c.id = 'x_' + Math.random().toString(36).slice(2, 9); c.name += '（複本）'; c.builtin = false;
                list.push(c); saveExperts(list); rerender();
            };
            const bd = mk('button', btnStyle(false), '刪除'); bd.onclick = async function () {
                const ok = await showConfirm('確定刪除專家「' + e.name + '」？' + (e.builtin ? '\n（內建專家之後可用「還原預設專家」補回）' : ''));
                if (!ok) return;
                saveExperts(list.filter(function (x) { return x.id !== e.id; })); renderBar(); rerender();
            };
            acts.append(be, bc, bd);
            row.append(cb, mid, acts);
            body.appendChild(row);
        });
        const foot = mk('div', 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;');
        const add = mk('button', btnStyle(true), '＋ 新增專家');
        add.onclick = function () {
            const d = ENG().normalizeExpert({ id: 'x_' + Math.random().toString(36).slice(2, 9), name: '新專家', icon: '🧑‍🔬', role: '', knowledge: '', enabled: true });
            ui.editing = d.id; ui.draft = d; ui.isNew = true; rerender();
        };
        const restore = mk('button', btnStyle(false), '還原預設專家');
        restore.onclick = function () {
            const have = {}; list.forEach(function (x) { have[x.id] = 1; });
            const add2 = ENG().defaultExperts().filter(function (d) { return !have[d.id]; });
            if (!add2.length) { showToast('預設專家都還在，沒有需要補回的'); return; }
            saveExperts(list.concat(add2)); showToast('已補回 ' + add2.length + ' 位預設專家（你修改過的不會被覆蓋）'); renderBar(); rerender();
        };
        const exp = mk('button', btnStyle(false), '匯出 JSON');
        exp.onclick = function () {
            const blob = new Blob([JSON.stringify({ type: 'nova_experts', version: 1, experts: list }, null, 2)], { type: 'application/json' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'NOVA_Experts_' + new Date().toISOString().slice(0, 10) + '.json';
            document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        };
        const imp = mk('button', btnStyle(false), '匯入 JSON');
        imp.onclick = function () {
            const inp = mk('input'); inp.type = 'file'; inp.accept = '.json,application/json';
            inp.onchange = async function () {
                const f = inp.files && inp.files[0]; if (!f) return;
                try {
                    const data = JSON.parse(await f.text());
                    const arr = Array.isArray(data) ? data : data.experts;
                    if (!Array.isArray(arr) || !arr.length) throw new Error('檔案裡沒有專家資料');
                    const cur = loadExperts(); const ids = {}; cur.forEach(function (x) { ids[x.id] = 1; });
                    let n = 0;
                    arr.forEach(function (raw) {
                        const d = ENG().normalizeExpert(raw);
                        if (ids[d.id]) d.id = 'x_' + Math.random().toString(36).slice(2, 9);
                        d.builtin = false; cur.push(d); n++;
                    });
                    saveExperts(cur); showToast('已匯入 ' + n + ' 位專家'); renderBar(); rerender();
                } catch (err) { showToast('匯入失敗：' + (err.message || err)); }
            };
            inp.click();
        };
        foot.append(add, restore, exp, imp);
        body.appendChild(foot);
    }

    function renderEditor(body, rerender) {
        const d = ui.draft;
        const f = {};
        const addField = function (label, hint, el) { body.appendChild(labelEl(label, hint)); body.appendChild(el); return el; };
        const top = mk('div', 'display:flex;gap:8px;');
        f.icon = mk('input', fieldStyle() + 'width:64px;text-align:center;'); f.icon.value = d.icon; f.icon.maxLength = 4;
        f.name = mk('input', fieldStyle()); f.name.value = d.name; f.name.placeholder = '專家名稱，例如：高分子加工專家';
        top.append(f.icon, f.name);
        body.appendChild(labelEl('圖示與名稱'));
        body.appendChild(top);
        f.role = addField('角色與職責', '（這位專家是誰、負責什麼、從什麼角度看問題）', mk('textarea', fieldStyle() + 'min-height:64px;resize:vertical;'));
        f.role.value = d.role; f.role.placeholder = '例如：你是 PET 固相聚合與水解穩定性專家，負責從材料與製程角度評估…';
        f.knowledge = addField('專業知識與判斷準則', '（可貼上守則、公式、經驗法則、常見陷阱；也可從文字檔載入）', mk('textarea', fieldStyle() + 'min-height:150px;resize:vertical;'));
        f.knowledge.value = d.knowledge;
        const counter = mk('div', 'font-size:11px;color:' + T.muted + ';margin-top:3px;display:flex;gap:10px;align-items:center;');
        const upd = function () { counter.firstChild.textContent = f.knowledge.value.length + ' / 8000 字'; };
        counter.appendChild(mk('span', '', ''));
        const load = mk('button', btnStyle(false) + 'padding:2px 10px;font-size:12px;', '從文字檔載入（附加在後面）');
        load.onclick = function () {
            const inp = mk('input'); inp.type = 'file'; inp.accept = '.txt,.md,.csv,.json,text/plain';
            inp.onchange = async function () {
                const file = inp.files && inp.files[0]; if (!file) return;
                const txt = await file.text();
                const merged = (f.knowledge.value ? f.knowledge.value + '\n\n' : '') + '【' + file.name + '】\n' + txt;
                f.knowledge.value = merged.slice(0, 8000);
                if (merged.length > 8000) showToast('內容超過 8000 字，已截斷。較大的資料建議匯入向量資料庫，再用下方「知識庫範圍」指定。');
                upd();
            };
            inp.click();
        };
        counter.appendChild(load);
        body.appendChild(counter);
        f.knowledge.addEventListener('input', upd); upd();

        // 知識庫範圍
        body.appendChild(labelEl('知識庫範圍', '（這位專家檢索證據時只看這些；全部不勾＝不限制）'));
        const scope = mk('div', 'border:1px solid ' + T.border + ';border-radius:10px;padding:8px 10px;background:' + T.card2 + ';');
        const typeRow = mk('div', 'display:flex;gap:10px;flex-wrap:wrap;font-size:12px;');
        typeRow.appendChild(mk('span', 'color:' + T.muted + ';', '文件類型：'));
        f.types = {};
        ((window.NovaKbTables && window.NovaKbTables.DOC_TYPES) || []).forEach(function (t) {
            const lab = mk('label', 'display:inline-flex;align-items:center;gap:4px;cursor:pointer;');
            const cb = mk('input'); cb.type = 'checkbox'; cb.checked = d.kb.docTypes.indexOf(t.id) !== -1; cb.style.accentColor = '#9333ea';
            f.types[t.id] = cb; lab.append(cb, document.createTextNode(t.label)); typeRow.appendChild(lab);
        });
        scope.appendChild(typeRow);
        const folderBox = mk('div', 'display:flex;gap:10px;flex-wrap:wrap;font-size:12px;margin-top:8px;');
        folderBox.appendChild(mk('span', 'color:' + T.muted + ';', '資料夾：（讀取中…）'));
        scope.appendChild(folderBox);
        const docSel = mk('select', fieldStyle() + 'margin-top:8px;height:96px;'); docSel.multiple = true;
        scope.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin-top:8px;', '指定文件（按住 Ctrl／Shift 多選；不選＝不限制）：'));
        scope.appendChild(docSel);
        body.appendChild(scope);
        f.folders = {};
        Promise.all([novaKbGetAllFolders(), novaKbGetAllDocs()]).then(function (res) {
            folderBox.textContent = '';
            folderBox.appendChild(mk('span', 'color:' + T.muted + ';', '資料夾：'));
            if (!res[0].length) folderBox.appendChild(mk('span', 'color:' + T.muted + ';', '（尚無資料夾）'));
            res[0].forEach(function (fo) {
                const lab = mk('label', 'display:inline-flex;align-items:center;gap:4px;cursor:pointer;');
                const cb = mk('input'); cb.type = 'checkbox'; cb.checked = d.kb.folderIds.indexOf(String(fo.id)) !== -1; cb.style.accentColor = '#9333ea';
                f.folders[fo.id] = cb; lab.append(cb, document.createTextNode(fo.name)); folderBox.appendChild(lab);
            });
            res[1].sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).forEach(function (doc) {
                const op = new Option(doc.name + '（' + (window.NovaKbTables ? window.NovaKbTables.docTypeLabel(_novaKbEffectiveDocType(doc)) : '') + '）', doc.id);
                op.selected = d.kb.docIds.indexOf(String(doc.id)) !== -1; docSel.appendChild(op);
            });
        }).catch(function () { folderBox.textContent = '資料夾：讀取失敗'; });

        const row2 = mk('div', 'display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;');
        const mWrap = mk('div', 'flex:1;min-width:220px;'); mWrap.appendChild(labelEl('專屬模型', '（Grok 模型不支援結構化輸出強制，偶爾需重試）'));
        f.model = modelSelect(d.model); mWrap.appendChild(f.model);
        const wWrap = mk('label', 'display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;padding-bottom:6px;');
        f.web = mk('input'); f.web.type = 'checkbox'; f.web.checked = !!d.web; f.web.style.accentColor = '#9333ea';
        wWrap.append(f.web, document.createTextNode('允許這位專家用網路搜尋補充（較慢、較耗額度）'));
        row2.append(mWrap, wWrap);
        body.appendChild(row2);

        const foot = mk('div', 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px;');
        const cancel = mk('button', btnStyle(false), '取消'); cancel.onclick = function () { ui.editing = null; ui.isNew = false; rerender(); };
        const save = mk('button', btnStyle(true), '儲存');
        save.onclick = function () {
            const name = f.name.value.trim();
            if (!name) { showToast('請輸入專家名稱'); return; }
            if (!f.role.value.trim()) { showToast('請描述這位專家的角色與職責'); return; }
            d.name = name; d.icon = f.icon.value.trim() || '🧑‍🔬'; d.role = f.role.value.trim(); d.knowledge = f.knowledge.value.trim();
            d.kb.docTypes = Object.keys(f.types).filter(function (k) { return f.types[k].checked; });
            d.kb.folderIds = Object.keys(f.folders).filter(function (k) { return f.folders[k].checked; });
            d.kb.docIds = Array.from(docSel.options).filter(function (o) { return o.selected; }).map(function (o) { return o.value; });
            d.model = f.model.value; d.web = f.web.checked;
            const list = loadExperts();
            const i = list.findIndex(function (x) { return x.id === d.id; });
            const nd = ENG().normalizeExpert(d);
            if (i === -1) list.push(nd); else list[i] = nd;
            saveExperts(list); ui.editing = null; ui.isNew = false; renderBar(); rerender();
        };
        foot.append(cancel, save);
        body.appendChild(foot);
    }

    function renderSettings(body, rerender) {
        const s = loadSettings();
        const f = {};
        const est = mk('div', 'font-size:12px;color:' + T.muted + ';margin:2px 0 8px 0;');
        const sel = function (opts, val) {
            const e = mk('select', fieldStyle());
            opts.forEach(function (o) { e.appendChild(new Option(o[1], o[0])); });
            e.value = String(val); return e;
        };
        const num = function (val, lo, hi) { const e = mk('input', fieldStyle()); e.type = 'number'; e.min = lo; e.max = hi; e.value = val; return e; };
        const refresh = function () {
            const cur = collect();
            const n = cur.selection === 'all' ? loadExperts().filter(function (e) { return e.enabled; }).length : Math.min(cur.maxExperts, loadExperts().filter(function (e) { return e.enabled; }).length);
            est.textContent = '預估一次協作約 ' + ENG().estimateCalls(cur, n) + ' 次模型呼叫（以 ' + n + ' 位專家的最壞情況計；每次呼叫都會消耗額度）。';
        };
        const grid = mk('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;');
        const cell = function (label, hint, el) { const w = mk('div'); w.appendChild(labelEl(label, hint)); w.appendChild(el); grid.appendChild(w); el.addEventListener('change', refresh); el.addEventListener('input', refresh); return el; };
        f.selection = cell('專家挑選方式', '', sel([['auto', '自動：調度者挑選相關專家'], ['all', '全員：所有啟用的專家都參與']], s.selection));
        f.maxExperts = cell('自動模式最多幾位', '1–8', num(s.maxExperts, 1, 8));
        f.crossReview = cell('交叉審閱輪數', '專家互相質疑', sel([['0', '0（不審閱，最省）'], ['1', '1 輪（建議）'], ['2', '2 輪（最嚴謹、最耗）']], s.crossReview));
        f.reviewer = cell('獨立審查者', '專門挑錯', sel([['true', '啟用（建議）'], ['false', '關閉']], String(s.reviewer)));
        f.reviseMax = cell('審查不通過時最多退回修訂', '', sel([['0', '0（不修訂，只列出問題）'], ['1', '1 輪'], ['2', '2 輪']], s.reviseMax));
        f.topK = cell('每位專家的知識庫檢索段數', '2–12', num(s.topK, 2, 12));
        f.concurrency = cell('同時發言的專家數', '1–6，太高容易被限流', num(s.concurrency, 1, 6));
        f.useKb = cell('使用知識庫證據', '', sel([['true', '是'], ['false', '否（只靠專家的專業常識）']], String(s.useKb)));
        body.appendChild(est);
        body.appendChild(grid);
        body.appendChild(labelEl('各階段使用的模型', '（留空＝跟隨預設；建議審查者用和聚合者不同的模型，降低同一種盲點）'));
        const mg = mk('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;');
        [['planner', '調度者'], ['expert', '專家（預設）'], ['aggregator', '聚合者'], ['reviewer', '審查者']].forEach(function (p) {
            const w = mk('div'); w.appendChild(labelEl(p[1])); f['m_' + p[0]] = modelSelect(s.models[p[0]]); w.appendChild(f['m_' + p[0]]); mg.appendChild(w);
            f['m_' + p[0]].addEventListener('change', refresh);
        });
        body.appendChild(mg);
        function collect() {
            return {
                selection: f.selection.value, maxExperts: f.maxExperts.value, crossReview: f.crossReview.value, reviewer: f.reviewer.value === 'true',
                reviseMax: f.reviseMax.value, topK: f.topK.value, concurrency: f.concurrency.value, useKb: f.useKb.value === 'true',
                models: { planner: f.m_planner.value, expert: f.m_expert.value, aggregator: f.m_aggregator.value, reviewer: f.m_reviewer.value }
            };
        }
        refresh();
        const foot = mk('div', 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px;');
        const reset = mk('button', btnStyle(false), '還原預設');
        reset.onclick = function () { saveSettings(ENG().DEFAULT_SETTINGS); renderBar(); rerender(); };
        const save = mk('button', btnStyle(true), '儲存');
        save.onclick = function () { saveSettings(collect()); renderBar(); showToast('✅ 協作設定已儲存'); };
        foot.append(reset, save);
        body.appendChild(foot);
    }

    // ── 執行 ──
    function openPanel(o) {
        const old = document.getElementById('nova-exp-panel'); if (old) old.remove();
        const root = mk('div', 'position:fixed;right:16px;bottom:92px;width:min(380px,calc(100vw - 32px));z-index:76;background:' + T.card + ';border:1px solid rgba(168,85,247,.6);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45);padding:10px 12px;font-size:12px;color:' + T.text + ';');
        root.id = 'nova-exp-panel';
        const head = mk('div', 'display:flex;align-items:center;gap:8px;');
        const spin = mk('span', 'display:inline-block;width:14px;height:14px;border:2px solid #a855f7;border-top-color:transparent;border-radius:50%;animation:novaExpSpin .9s linear infinite;flex:none;');
        const title = mk('b', 'flex:1;font-size:13px;', o.title || '🧑‍🔬 多專家協作進行中');
        const clock = mk('span', 'font-family:ui-monospace,Consolas,monospace;color:' + T.muted + ';', '00:00');
        const stop = mk('button', 'background:#dc2626;color:#fff;border:0;border-radius:6px;padding:2px 10px;font-size:12px;font-weight:700;cursor:pointer;', '⏹ 停止');
        head.append(spin, title, clock, stop);
        const q = mk('div', 'color:' + T.muted + ';margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;', '📌 ' + o.question);
        const cur = mk('div', 'margin-top:6px;line-height:1.5;', '準備中…');
        const chips = mk('div', 'display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;');
        root.append(head, q, cur, chips);
        document.body.appendChild(root);
        const t0 = Date.now();
        const timer = setInterval(function () { const s = Math.floor((Date.now() - t0) / 1000); clock.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
        stop.onclick = function () { o.onStop(); stop.disabled = true; stop.textContent = '停止中…'; };
        return {
            progress: function (snap) {
                cur.textContent = (snap.current || '') + '｜呼叫 ' + snap.calls + ' 次｜證據 ' + snap.evidence + ' 則';
                chips.textContent = '';
                (snap.experts || []).forEach(function (x) {
                    const c = mk('span', 'padding:1px 7px;border-radius:999px;font-size:11px;background:' + T.card2 + ';color:' + (x.status === 'done' ? '#4ade80' : x.status === 'running' ? '#c084fc' : x.status === 'failed' ? '#f87171' : T.muted) + ';', (x.status === 'done' ? '✅ ' : x.status === 'running' ? '⏳ ' : x.status === 'failed' ? '⚠️ ' : '⬜ ') + x.icon + x.name);
                    chips.appendChild(c);
                });
            },
            progressText: function (t) { cur.textContent = t; },
            finish: function (text) {
                clearInterval(timer); spin.style.display = 'none'; stop.style.display = 'none'; title.textContent = text;
                setTimeout(function () { if (root.parentNode) root.remove(); }, 15000);
            }
        };
    }

    async function ask(question) {
        const E = ENG();
        if (!E) { showToast('找不到多專家引擎（nova-experts.js 沒有載入）'); return; }
        if (window._novaExpState.running) { restoreInput(question); showToast('已經有一場多專家協作正在進行中，請等它結束或先按停止'); return; }
        const experts = loadExperts();
        const settings = loadSettings();
        const enabled = experts.filter(function (e) { return e.enabled; });
        if (!enabled.length) { restoreInput(question); showToast('沒有啟用中的專家，請先到「管理專家」勾選'); openManager('experts'); return; }
        const dm = defaultModel();
        if (!hasLlmKey()) { restoreInput(question); showToast('多專家協作需要 Gemini 或 OpenAI API Key，請先到設定頁填寫'); return; }
        if (settings.useKb && !(await novaKbGetAllChunks().then(function (c) { return c && c.length; }).catch(function () { return 0; }))) {
            addMessage('ℹ️ 向量資料庫目前是空的，這次協作專家只能依專業常識作答，報告會標示為待驗證的假說。', 'system');
        }
        const ownerSession = appState.currentSessionId;
        // 先取對話脈絡（不含這次的問題），再加入使用者訊息
        const histMsgs = (appState.messages || []).filter(function (m) { return String(m.sessionId) === String(ownerSession) && (m.sender === 'user' || m.sender === 'ai'); }).slice(-6);
        const history = histMsgs.map(function (m) { return (m.sender === 'user' ? '使用者' : 'AI') + '：' + String(m.text || '').replace(/\s+/g, ' ').slice(0, 300); }).join('\n');
        if (appState.chatFiles && appState.chatFiles.length) showToast('多專家模式目前不讀取附加檔案；請先把資料匯入向量資料庫');
        addMessage(question, 'user');

        const st = window._novaExpState;
        st.running = true; st.cancel = false; st.owner = ownerSession; window._novaExpAbort.clear();
        addMessage('⏳ 準備多專家協作…', 'system', null, [], null, null, ownerSession);
        const progMsg = appState.messages[appState.messages.length - 1];
        const panel = openPanel({
            question: question,
            onStop: function () {
                st.cancel = true;
                window._novaExpAbort.forEach(function (c) { try { c.abort('user_stop'); } catch (e) { /* ignore */ } });
                window._novaExpAbort.clear();
                showToast('⏹️ 正在停止協作，已完成的專家意見會保留…', 4000);
            }
        });
        let lastRender = 0, timer = null;
        const flush = function () { timer = null; lastRender = Date.now(); if (String(ownerSession) === String(appState.currentSessionId)) renderMessages(); };
        const t0 = Date.now();
        let result = null, errText = '';
        try {
            result = await E.run({
                question: question, history: history, experts: experts, settings: settings,
                deps: {
                    callModel: callModel, kbRetrieve: kbRetrieve, resolveModel: resolveModel, defaultModel: dm,
                    isCancelled: function () { return st.cancel; },
                    onProgress: function (text, snap) {
                        panel.progress(snap);
                        progMsg.text = text;
                        const gap = Date.now() - lastRender;
                        if (gap > 1500) flush(); else if (!timer) timer = setTimeout(flush, 1500 - gap);
                    }
                }
            });
        } catch (e) {
            errText = (e && e.message) || String(e);
        } finally {
            if (timer) { clearTimeout(timer); timer = null; }
            st.running = false; st.owner = null; window._novaExpAbort.clear();
        }
        const secs = Math.round((Date.now() - t0) / 1000);
        const took = secs >= 60 ? Math.floor(secs / 60) + ' 分 ' + (secs % 60) + ' 秒' : secs + ' 秒';
        if (result && result.markdown && !(result.aborted && !result.experts.some(function (x) { return x.status === 'done'; }))) {
            _novaDrPostReportMessage(result.markdown, dm, ownerSession);
            progMsg.text = (result.aborted ? '⏹️ **協作已中止，保留已完成的部分**' : '🎉 **多專家協作完成**') + '｜耗時 ' + took + '｜模型呼叫 ' + result.stats.calls + ' 次｜證據 ' + result.evidence.length + ' 則';
            panel.finish(result.aborted ? '⏹ 已中止（' + took + '）' : '✅ 協作完成（' + took + '）');
        } else {
            progMsg.text = (result && result.aborted ? '⏹️ **協作已中止**（沒有任何專家完成意見）' : '❌ **多專家協作失敗**') + '｜耗時 ' + took + (errText ? '\n原因：' + errText : '');
            panel.finish(result && result.aborted ? '⏹ 已中止' : '❌ 協作失敗');
        }
        saveToDB('messages', progMsg);
        scheduleEmergencyBackup();
        if (String(ownerSession) === String(appState.currentSessionId)) renderMessages();
        if (typeof renderChatHistoryList === 'function') renderChatHistoryList();
        if (String(ownerSession) !== String(appState.currentSessionId)) showToast('🧑‍🔬 多專家協作已結束，報告在原本的對話裡');
    }

    // ═══════════ 多專家會議（nova-meeting.js 的膠水層）═══════════
    const K_SUB = 'nova_experts_submode', K_MSET = 'nova_meeting_settings_v1', K_MEET = 'nova_meeting_state_v1';
    const MT = function () { return window.NovaMeeting; };
    function subMode() { const v = localStorage.getItem(K_SUB); if (v === 'meeting' && MT()) return 'meeting'; if (v === 'tasks' && window.NovaExpertTasks) return 'tasks'; if (v === 'bots' && botsOn()) return 'bots'; return 'report'; }
    function setSubMode(m) { try { localStorage.setItem(K_SUB, (m === 'meeting' || m === 'tasks' || (m === 'bots' && botsOn())) ? m : 'report'); } catch (e) { /* ignore */ } renderBar(); }
    function loadMSettings() { let s = null; try { s = JSON.parse(localStorage.getItem(K_MSET) || 'null'); } catch (e) { s = null; } return MT().normalizeSettings(s || {}); }
    function saveMSettings(s) { try { localStorage.setItem(K_MSET, JSON.stringify(MT().normalizeSettings(s))); } catch (e) { /* ignore */ } botsChanged(); }
    function meetMap() { try { return JSON.parse(localStorage.getItem(K_MEET) || '{}') || {}; } catch (e) { return {}; } }
    function getMeet(sid) { return meetMap()[String(sid)] || null; }
    function setMeet(sid, v) { const m = meetMap(); if (v) m[String(sid)] = v; else delete m[String(sid)]; try { localStorage.setItem(K_MEET, JSON.stringify(m)); } catch (e) { /* ignore */ } }
    function meetMessages(sid, meet) {
        return (appState.messages || []).filter(function (m) { return String(m.sessionId) === String(sid) && meet && m.meetingId === meet.id; });
    }
    function buildTranscript(sid, meet) {
        const t = [];
        if (meet && meet.context) t.push({ role: 'note', name: '背景', text: '（會議開始前的對話背景）\n' + meet.context });
        meetMessages(sid, meet).forEach(function (m) {
            if (m.sender === 'user') t.push({ role: 'user', name: '使用者', text: String(m.text || '') });
            else if (m.speaker) t.push({ role: 'expert', name: m.speaker.name || '專家', text: String(m.text || ''), expertId: m.speaker.id });
        });
        return t;
    }
    function lastMsg() { return appState.messages[appState.messages.length - 1]; }
    function meetingParticipants() { return loadExperts().filter(function (e) { return e.enabled; }); }

    function postSpeakerMessage(p, text, sid, meetId, meta) {
        let body = String(text || '');
        if (meta && meta.sources && meta.sources.length) body += '\n\n<sub>📚 參考：' + Array.from(new Set(meta.sources)).slice(0, 4).join('、') + '</sub>';
        const msg = { id: genMsgId(), sessionId: sid, text: body, sender: 'ai', model: appState.currentModel, time: getTime(), sources: [], files: [], actionData: null,
            speaker: { id: p.id, name: p.displayName || p.name, icon: p.icon, role: '', color: speakerColor(p.id) }, meetingId: meetId };
        appState.messages.push(msg);
        saveToDB('messages', msg);
        scheduleEmergencyBackup();
        if (String(sid) === String(appState.currentSessionId)) renderMessages();
        return msg;
    }
    function speakerColor(id) {
        const pal = ['#7c3aed', '#0e7490', '#b45309', '#be123c', '#15803d', '#1d4ed8', '#a21caf', '#475569'];
        let h = 0; String(id).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
        return pal[h % pal.length];
    }
    function meetDeps(st, ownerSession, extra) {
        return Object.assign({
            callModel: callModel, kbRetrieve: kbRetrieve, resolveModel: resolveModel, defaultModel: defaultModel(),
            isCancelled: function () { return st.cancel; }
        }, extra || {});
    }
    function stopHandler(st) {
        return function () {
            st.cancel = true;
            window._novaExpAbort.forEach(function (c) { try { c.abort('user_stop'); } catch (e) { /* ignore */ } });
            window._novaExpAbort.clear();
            showToast('⏹️ 正在停止，已發表的意見會保留…', 3500);
        };
    }

    async function say(text) {
        if (!MT() || !ENG()) { showToast('找不到多專家會議引擎（nova-meeting.js 沒有載入）'); return; }
        const st = window._novaExpState;
        if (st.running) { restoreInput(text); showToast('專家還在討論或總結中，請等他們說完或先按停止'); return; }
        const sid = appState.currentSessionId;
        const participants = meetingParticipants();
        if (!participants.length) { restoreInput(text); showToast('沒有啟用中的專家，請先到「管理專家」勾選'); openManager('experts'); return; }
        if (!hasLlmKey()) { restoreInput(text); showToast('多專家會議需要 Gemini 或 OpenAI API Key，請先到設定頁填寫'); return; }
        const wantSummary = MT().isSummaryCommand(text);
        let meet = getMeet(sid);
        if (wantSummary && !meet) { restoreInput(text); showToast('目前沒有進行中的會議；先發言討論後再請專家總結'); return; }
        const settings = loadMSettings();
        const isNew = !meet;
        if (isNew) {
            const hist = (appState.messages || []).filter(function (m) { return String(m.sessionId) === String(sid) && (m.sender === 'user' || (m.sender === 'ai' && !m.speaker)); }).slice(-6)
                .map(function (m) { return (m.sender === 'user' ? '使用者' : 'AI') + '：' + String(m.text || '').replace(/\s+/g, ' ').slice(0, 300); }).join('\n');
            meet = { id: 'm_' + Date.now().toString(36), startedAt: Date.now(), context: hist, topic: text };
            setMeet(sid, meet);
            const names = MT().withDisplayNames(participants).map(function (p) { return p.icon + p.displayName; }).join('、');
            addMessage('🗣️ **多專家會議開始**｜與會：' + names + '\n提示：用 `@名稱` 可指定某位專家發言；想結束時說「請總結」（或按輸入框上方的「📝 總結」），總結模型會依整場討論產出報告。', 'system', null, [], null, null, sid);
            if (settings.useKb && !(await novaKbGetAllChunks().then(function (c) { return c && c.length; }).catch(function () { return 0; }))) {
                addMessage('ℹ️ 向量資料庫目前是空的，專家只能依專業常識發言。', 'system', null, [], null, null, sid);
            }
        }
        const transcript = buildTranscript(sid, meet);
        addMessage(text, 'user');
        const um = lastMsg(); if (um && um.sender === 'user') { um.meetingId = meet.id; saveToDB('messages', um); }
        if (wantSummary) { renderBar(); return summarizeMeeting(sid, meet, participants, settings); }

        st.running = true; st.cancel = false; st.owner = sid; window._novaExpAbort.clear();
        const panel = openPanel({ question: text, title: '🗣️ 專家討論中', onStop: stopHandler(st) });
        let res = null, errText = '';
        try {
            res = await MT().runTurn({
                userText: text, participants: participants, transcript: transcript, settings: settings,
                deps: meetDeps(st, sid, {
                    onStatus: function (t) { panel.progressText(t); },
                    onSpeaker: async function (p, t, meta) { postSpeakerMessage(p, t, sid, meet.id, meta); }
                })
            });
        } catch (e) { errText = (e && e.message) || String(e); }
        finally { st.running = false; st.owner = null; window._novaExpAbort.clear(); }
        if (errText) { addMessage('❌ 會議發言失敗：' + errText, 'system', null, [], null, null, sid); panel.finish('❌ 失敗'); }
        else {
            if (res.notes && res.notes.length) addMessage('ℹ️ ' + res.notes.join('；'), 'system', null, [], null, null, sid);
            if (!res.spoken.length && !res.aborted) addMessage('（這一輪沒有專家發言）', 'system', null, [], null, null, sid);
            panel.finish(res.aborted ? '⏹ 已停止' : '✅ 這一輪討論完成（' + res.spoken.length + ' 則）');
        }
        renderBar();
        if (typeof renderChatHistoryList === 'function') renderChatHistoryList();
    }
    function restoreInput(text) {
        const inp = document.getElementById('user-input');
        if (inp && !inp.value) { inp.value = text; try { autoResizeInput(inp); } catch (e) { /* ignore */ } }
    }

    async function summarizeMeeting(sid, meet, participants, settings) {
        const st = window._novaExpState;
        if (st.running) { showToast('專家還在討論中，請等他們說完或先按停止'); return; }
        st.running = true; st.cancel = false; st.owner = sid; window._novaExpAbort.clear();
        const panel = openPanel({ question: meet.topic || '會議總結', title: '📝 總結中', onStop: stopHandler(st) });
        panel.progressText('總結模型整理討論紀錄…');
        const dm = defaultModel();
        let res = null, errText = '';
        try {
            res = await MT().summarize({
                topic: meet.topic, participants: participants, transcript: buildTranscript(sid, meet), settings: settings,
                stamp: new Date().toLocaleString('zh-TW', { hour12: false }), deps: meetDeps(st, sid)
            });
        } catch (e) { errText = (e && e.message) || String(e); }
        finally { st.running = false; st.owner = null; window._novaExpAbort.clear(); }
        if (res && res.markdown) {
            _novaDrPostReportMessage(res.markdown, dm, sid);
            setMeet(sid, null);
            addMessage('✅ 會議已結束，總結報告在上面。接下來的發言會開啟一場新的會議。', 'system', null, [], null, null, sid);
            panel.finish('✅ 總結完成');
        } else {
            addMessage('❌ 總結失敗：' + (errText || '沒有內容') + '\n會議仍保持進行，可再說一次「請總結」。', 'system', null, [], null, null, sid);
            panel.finish(st.cancel ? '⏹ 已停止' : '❌ 總結失敗');
        }
        renderBar();
        if (typeof renderChatHistoryList === 'function') renderChatHistoryList();
    }
    function summarizeNow() {
        const sid = appState.currentSessionId, meet = getMeet(sid);
        if (!MT()) return;
        if (!meet) { showToast('目前沒有進行中的會議'); return; }
        if (window._novaExpState.running) { showToast('專家還在討論中，請等他們說完或先按停止'); return; }
        const tr = buildTranscript(sid, meet);
        if (!tr.some(function (m) { return m.role === 'expert'; })) { showToast('專家還沒有發言，沒有內容可以總結'); return; }
        addMessage('請總結', 'user');
        const um = lastMsg(); if (um && um.sender === 'user') { um.meetingId = meet.id; saveToDB('messages', um); }
        summarizeMeeting(sid, meet, meetingParticipants(), loadMSettings());
    }
    function newMeeting() {
        const sid = appState.currentSessionId;
        if (window._novaExpState.running) { showToast('專家還在討論中，請先停止'); return; }
        if (!getMeet(sid)) { showToast('目前沒有進行中的會議'); return; }
        setMeet(sid, null);
        addMessage('🔄 已結束上一場會議（未總結）。接下來的發言會開啟一場新的會議。', 'system', null, [], null, null, sid);
        renderBar();
    }
    function send(text) { const m = subMode(); if (m === 'bots' && botsOn() && isBotFatherMsg(text)) return botFather(text);   // v1.11.0 BotFather
        return m === 'meeting' ? say(text) : (m === 'tasks' || m === 'bots') ? dispatch(text) : ask(text); }

    // ── 成員命名視窗 ──
    function openRoster() {
        const old = document.getElementById('nova-roster-modal'); if (old) old.remove();
        const overlay = mk('div', 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;');
        overlay.id = 'nova-roster-modal';
        overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) { overlay.remove(); renderBar(); } });
        const card = mk('div', 'width:min(640px,100%);max-height:88vh;display:flex;flex-direction:column;background:' + T.card + ';color:' + T.text + ';border:1px solid ' + T.border + ';border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden;');
        const head = mk('div', 'display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid ' + T.border + ';');
        head.appendChild(mk('b', 'font-size:15px;flex:1;', '👥 會議成員與命名'));
        const x = mk('button', 'background:transparent;border:0;color:' + T.muted + ';font-size:18px;cursor:pointer;padding:0 6px;', '✕');
        x.onclick = function () { overlay.remove(); renderBar(); };
        head.appendChild(x);
        const body = mk('div', 'padding:14px 16px;overflow-y:auto;flex:1;');
        const render = function () {
            body.textContent = '';
            body.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin-bottom:10px;line-height:1.6;', '勾選＝參加會議。名稱與圖示可以隨意改（改完離開輸入框就會儲存，之後的發言就用新名字；已經發出的訊息不會改）。要調整角色、專業知識或知識庫範圍，按「詳細編輯」。'));
            const list = loadExperts();
            list.forEach(function (e) {
                const row = mk('div', 'display:flex;align-items:center;gap:8px;padding:7px 9px;border:1px solid ' + T.border + ';border-radius:10px;margin-bottom:7px;background:' + T.card2 + ';');
                const cb = mk('input'); cb.type = 'checkbox'; cb.checked = !!e.enabled; cb.style.cssText = 'accent-color:#9333ea;flex:none;';
                cb.onchange = function () { e.enabled = cb.checked; saveExperts(list); };
                const ic = mk('input', fieldStyle() + 'width:54px;flex:none;text-align:center;'); ic.value = e.icon; ic.maxLength = 4;
                ic.onchange = function () { e.icon = ic.value.trim() || '🧑‍🔬'; saveExperts(list); };
                const nm = mk('input', fieldStyle() + 'flex:1;min-width:0;font-weight:700;'); nm.value = e.name; nm.maxLength = 40; nm.placeholder = '成員名稱';
                nm.onchange = function () { e.name = nm.value.trim() || '未命名專家'; nm.value = e.name; saveExperts(list); };
                const rl = mk('div', 'flex:1.3;min-width:0;font-size:11px;color:' + T.muted + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;', e.role || '（未設定角色）');
                const ed = mk('button', btnStyle(false), '詳細編輯'); ed.onclick = function () { overlay.remove(); openManager('experts', e.id); };
                row.append(cb, ic, nm, rl, ed);
                body.appendChild(row);
            });
            const add = mk('button', btnStyle(true), '＋ 新增成員');
            add.onclick = function () {
                const l = loadExperts();
                l.push(ENG().normalizeExpert({ id: 'x_' + Math.random().toString(36).slice(2, 9), name: '新成員', icon: '🙋', role: '你是一位熟悉相關領域的專家，請從你的專業角度發表看法。', knowledge: '', enabled: true }));
                saveExperts(l); render();
            };
            body.appendChild(add);
        };
        card.append(head, body); overlay.appendChild(card); document.body.appendChild(overlay); render();
    }
    // ── 會議設定分頁 ──
    function renderMeetingSettings(body, rerender) {
        const s = loadMSettings(), f = {};
        const sel = function (opts, val) { const e = mk('select', fieldStyle()); opts.forEach(function (o) { e.appendChild(new Option(o[1], o[0])); }); e.value = String(val); return e; };
        const num = function (val, lo, hi) { const e = mk('input', fieldStyle()); e.type = 'number'; e.min = lo; e.max = hi; e.value = val; return e; };
        const grid = mk('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;');
        const cell = function (label, hint, el) { const w = mk('div'); w.appendChild(labelEl(label, hint)); w.appendChild(el); grid.appendChild(w); return el; };
        f.speakerMode = cell('誰來發言', '', sel([['auto', '主持人依問題挑選相關專家'], ['all', '全員依名單順序發言']], s.speakerMode));
        f.maxSpeakers = cell('主持人模式每回合最多幾位', '1–8', num(s.maxSpeakers, 1, 8));
        f.rounds = cell('每次發言後討論幾回合', '第 2 回合起專家互相回應', sel([['1', '1 回合（最省）'], ['2', '2 回合'], ['3', '3 回合']], s.rounds));
        f.length = cell('每則發言長度', '', sel([['short', '簡短（約 100 字）'], ['medium', '中等（約 200 字）'], ['long', '詳細（約 400 字）']], s.length));
        f.useKb = cell('專家發言前查知識庫', '', sel([['true', '是'], ['false', '否（只靠專業常識）']], String(s.useKb)));
        f.topK = cell('每位專家檢索段數', '1–12', num(s.topK, 1, 12));
        body.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin:2px 0 8px 0;line-height:1.6;', '每次你發言，大約會呼叫「（主持人 1 次）＋ 發言專家數 × 回合數」次模型；總結 1 次。成員與命名請按輸入框上方的「成員命名」。'));
        body.appendChild(grid);
        body.appendChild(labelEl('各角色使用的模型', '（留空＝專家用自己設定的模型，否則跟隨預設）'));
        const mg = mk('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;');
        [['moderator', '主持人（挑人）'], ['speaker', '專家發言（預設）'], ['summarizer', '總結者']].forEach(function (p) {
            const w = mk('div'); w.appendChild(labelEl(p[1])); f['m_' + p[0]] = modelSelect(s.models[p[0]]); w.appendChild(f['m_' + p[0]]); mg.appendChild(w);
        });
        body.appendChild(mg);
        const foot = mk('div', 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px;');
        const reset = mk('button', btnStyle(false), '還原預設');
        reset.onclick = function () { saveMSettings(MT().DEFAULTS); renderBar(); rerender(); };
        const save = mk('button', btnStyle(true), '儲存');
        save.onclick = function () {
            saveMSettings({ speakerMode: f.speakerMode.value, maxSpeakers: f.maxSpeakers.value, rounds: f.rounds.value, length: f.length.value, useKb: f.useKb.value === 'true', topK: f.topK.value,
                models: { moderator: f.m_moderator.value, speaker: f.m_speaker.value, summarizer: f.m_summarizer.value } });
            renderBar(); showToast('✅ 會議設定已儲存');
        };
        foot.append(reset, save); body.appendChild(foot);
    }


    // ═══════════ 並行作業（nova-tasks.js 的膠水層）═══════════
    const K_TSET = 'nova_tasks_settings_v1', K_TLOG = 'nova_exp_tasks_v1';
    const TK = function () { return window.NovaExpertTasks; };
    const TRT = window._novaExpTasksRT = window._novaExpTasksRT || { batches: [], cancelled: new Set(), abortByTask: {}, pool: null, boardOpen: false, timer: null };
    const ST_ICON = { pending: '⬜', waiting_dep: '⏳', queued: '🕓', running: '⚙️', done: '✅', failed: '❌', cancelled: '⏹', blocked: '🚫', interrupted: '⚠️' };
    const ST_TEXT = { pending: '待命', waiting_dep: '等上游完成', queued: '排隊中', running: '進行中', done: '完成', failed: '失敗', cancelled: '已取消', blocked: '被擋下', interrupted: '已中斷' };
    function loadTSettings() { let s = null; try { s = JSON.parse(localStorage.getItem(K_TSET) || 'null'); } catch (e) { s = null; } return TK().normalizeSettings(s || {}); }
    function saveTSettings(s) { try { localStorage.setItem(K_TSET, JSON.stringify(TK().normalizeSettings(s))); } catch (e) { /* ignore */ } botsChanged(); if (TRT.pool) TRT.pool.setLimit(TK().normalizeSettings(s).concurrency); }
    function getPool() { if (!TRT.pool) TRT.pool = TK().createPool(loadTSettings().concurrency); return TRT.pool; }
    function isActiveStatus(s) { return s === 'pending' || s === 'waiting_dep' || s === 'queued' || s === 'running'; }
    function activeTaskCount() { let n = 0; TRT.batches.forEach(function (b) { b.tasks.forEach(function (t) { if (isActiveStatus(t.status)) n++; }); }); return n; }
    function persistBatches() {
        try {
            const slim = TRT.batches.slice(-20).map(function (b) {
                return { id: b.id, sessionId: b.sessionId, createdAt: b.createdAt, request: String(b.request || '').slice(0, 200), tasks: b.tasks.map(function (t) {
                    return { id: t.id, title: t.title, assigneeId: t.assigneeId, assigneeName: t.assigneeName, type: t.type, status: t.status, error: t.error || '', startedAt: t.startedAt || 0, endedAt: t.endedAt || 0, dependsOn: t.dependsOn };
                }) };
            });
            localStorage.setItem(K_TLOG, JSON.stringify(slim));
        } catch (e) { /* ignore */ }
    }
    function loadBatches() {
        let arr = []; try { arr = JSON.parse(localStorage.getItem(K_TLOG) || '[]') || []; } catch (e) { arr = []; }
        arr.forEach(function (b) { b.tasks.forEach(function (t) { if (isActiveStatus(t.status)) { t.status = 'interrupted'; t.error = '程式關閉或重新整理，任務中斷'; } }); b.restored = true; });
        TRT.batches = arr;
    }

    // ── 任務看板 ──
    function fmtDur(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    let boardThrottle = null;
    function refreshBoard() { if (boardThrottle) return; boardThrottle = setTimeout(function () { boardThrottle = null; renderBoard(); renderBar(); }, 300); }
    function toggleBoard(force) {
        TRT.boardOpen = force == null ? !TRT.boardOpen : !!force;
        renderBoard(); renderBar();
    }
    function renderBoard() {
        let root = document.getElementById('nova-tasks-board');
        if (!TRT.boardOpen) { if (root) root.remove(); if (TRT.timer) { clearInterval(TRT.timer); TRT.timer = null; } return; }
        if (!root) {
            root = mk('div', 'position:fixed;right:16px;bottom:92px;width:min(420px,calc(100vw - 32px));max-height:60vh;display:flex;flex-direction:column;z-index:76;background:' + T.card + ';border:1px solid rgba(168,85,247,.6);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45);font-size:12px;color:' + T.text + ';');
            root.id = 'nova-tasks-board';
            document.body.appendChild(root);
        }
        root.textContent = '';
        const act = activeTaskCount();
        const head = mk('div', 'display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid ' + T.border + ';');
        head.appendChild(mk('b', 'flex:1;font-size:13px;', '⚡ 並行作業　' + (act ? act + ' 項進行中' : '目前沒有進行中的任務')));
        if (act) { const all = mk('button', 'background:#dc2626;color:#fff;border:0;border-radius:6px;padding:2px 9px;font-size:12px;font-weight:700;cursor:pointer;', '全部停止'); all.onclick = function () { stopAll(); }; head.appendChild(all); }
        const clr = mk('button', 'background:transparent;border:0;color:' + T.muted + ';cursor:pointer;font-size:12px;', '清除已結束'); clr.onclick = function () { clearFinished(); }; head.appendChild(clr);
        const x = mk('button', 'background:transparent;border:0;color:' + T.muted + ';font-size:16px;cursor:pointer;padding:0 4px;', '✕'); x.onclick = function () { toggleBoard(false); }; head.appendChild(x);
        const body = mk('div', 'overflow-y:auto;padding:8px 10px;');
        const batches = TRT.batches.slice().reverse().slice(0, 8);
        if (!batches.length) body.appendChild(mk('div', 'color:' + T.muted + ';padding:10px 4px;line-height:1.7;', '還沒有派過工。切到「並行作業」模式後，輸入像「@小白 做一份簡報 → @老王 蒐集資料」的交辦內容就會出現在這裡。'));
        const exMap = {}; loadExperts().forEach(function (e) { exMap[e.id] = e; });
        batches.forEach(function (b) {
            const bh = mk('div', 'color:' + T.muted + ';margin:6px 0 4px 0;font-size:11px;', new Date(b.createdAt).toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' }) + '　' + (b.request || '').slice(0, 40));
            body.appendChild(bh);
            b.tasks.forEach(function (t) {
                const ex = exMap[t.assigneeId];
                const row = mk('div', 'display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid ' + T.border + ';border-radius:9px;margin-bottom:5px;background:' + T.card2 + ';');
                row.appendChild(mk('span', 'flex:none;', ST_ICON[t.status] || '•'));
                const mid = mk('div', 'flex:1;min-width:0;');
                mid.appendChild(mk('div', 'font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;', ((ex && ex.icon) || '🧑‍🔬') + ' ' + (t.assigneeName || '?') + '：' + t.title + (t.delegatedBy ? '　↳ ' + t.delegatedBy + ' 交辦' : '')));
                const sub = (ST_TEXT[t.status] || t.status) + (t.status === 'running' && t.startedAt ? '　' + fmtDur(Date.now() - t.startedAt) : '') + (t.endedAt && t.startedAt && !isActiveStatus(t.status) ? '　耗時 ' + fmtDur(t.endedAt - t.startedAt) : '') + (t.note && isActiveStatus(t.status) ? '　' + t.note : '') + (t.error && !isActiveStatus(t.status) ? '　' + t.error : '');
                mid.appendChild(mk('div', 'font-size:11px;color:' + (t.status === 'failed' || t.status === 'blocked' ? '#f87171' : T.muted) + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;', sub));
                row.appendChild(mid);
                if (isActiveStatus(t.status)) {
                    const s = mk('button', 'flex:none;background:#dc2626;color:#fff;border:0;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;cursor:pointer;', '⏹ 停止');
                    s.onclick = function () { stopTask(t.id, t.title); };
                    row.appendChild(s);
                }
                body.appendChild(row);
            });
        });
        root.append(head, body);
        if (act && !TRT.timer) TRT.timer = setInterval(function () { if (TRT.boardOpen) renderBoard(); }, 1000);
        if (!act && TRT.timer) { clearInterval(TRT.timer); TRT.timer = null; }
    }
    function stopTask(id, title) {
        TRT.cancelled.add(id);
        const set = TRT.abortByTask[id];
        if (set) { set.forEach(function (c) { try { c.abort('user_stop'); } catch (e) { /* ignore */ } }); set.clear(); }
        showToast('⏹ 正在停止「' + (title || id) + '」…', 2500);
        refreshBoard();
    }
    function stopAll() { TRT.batches.forEach(function (b) { b.tasks.forEach(function (t) { if (isActiveStatus(t.status)) stopTask(t.id, t.title); }); }); }
    function clearFinished() {
        TRT.batches = TRT.batches.filter(function (b) { return b.tasks.some(function (t) { return isActiveStatus(t.status); }); });
        persistBatches(); renderBoard(); renderBar();
    }

    // ── 把成品貼回對話 ──
    function newSessionFor(task, request) {
        const id = String(Date.now()) + String(Math.floor(Math.random() * 90 + 10));
        try { appState.chatTitles = appState.chatTitles || {}; appState.chatTitles[id] = '⚡ ' + task.title; localStorage.setItem('nova_chat_titles', JSON.stringify(appState.chatTitles)); } catch (e) { /* ignore */ }
        const um = { id: genMsgId(), sessionId: id, text: '【交辦給 ' + task.assigneeName + '】' + task.instruction, sender: 'user', model: null, time: getTime(), sources: [], files: [], actionData: null };
        appState.messages.push(um); saveToDB('messages', um);
        return id;
    }
    function postTaskMessage(sid, task, ex, body, sources) {
        const msg = { id: genMsgId(), sessionId: sid, text: body, sender: 'ai', model: appState.currentModel, time: getTime(), sources: sources || [], files: [], actionData: null,
            speaker: { id: task.assigneeId, name: task.assigneeName, icon: (ex && ex.icon) || '🧑‍🔬', role: '', color: speakerColor(task.assigneeId) }, taskKey: task.id };
        appState.messages.push(msg); saveToDB('messages', msg); scheduleEmergencyBackup();
        if (String(sid) === String(appState.currentSessionId)) renderMessages();
        if (typeof renderChatHistoryList === 'function') renderChatHistoryList();
        return msg;
    }
    function onTaskFinished(batch, task) {
        persistBatches(); refreshBoard();
        const ex = loadExperts().filter(function (e) { return e.id === task.assigneeId; })[0];
        const origin = batch.sessionId;
        const dur = task.startedAt && task.endedAt ? '　耗時 ' + fmtDur(task.endedAt - task.startedAt) : '';
        if (task.status === 'done' && task.result && task.kind === 'turn') {   // 多 Bot 的討論發言／審稿意見，貼成簡短氣泡
            postTaskMessage(origin, task, ex, '💬 **' + (task.turnLabel || '發言') + '**（應「' + (task.delegatedBy || '?') + '」邀請）\n\n' + task.result.text, (task.result.sources || []).map(function (s0) { return { uri: s0.uri, title: s0.title }; }));
            return;
        }
        if (task.status === 'done' && task.result) {
            let sid = origin;
            if (batch.settings.separateChats) { sid = newSessionFor(task, batch.request); }
            let body = '**✅ 任務完成：' + task.title + '**（' + (TK().TYPES[task.type] || task.type) + dur + '）\n\n' + task.result.text;
            if (task.delegatedBy) body = '↳ _由「' + task.delegatedBy + '」交辦_\n\n' + body;
            if (task.result.steps && task.result.steps.length) body += '\n\n<sub>🔧 使用工具：' + task.result.steps.map(function (s1) { return s1.tool + (s1.ok ? '' : '✗'); }).join('、') + '</sub>';
            if (task.result.memoryUsed) body += '　<sub>🧠 帶入 ' + task.result.memoryUsed + ' 則記憶</sub>';
            if (task.result.partial) body += '\n\n<sub>⚠️ 這份成果沒有完整收尾（步數或呼叫額度用完），內容是蒐集到的原始資料，未經整理。</sub>';
            if (task.result.defanged) body += '\n\n<sub>⚠️ 內含的 Python／命令列程式碼已降級為純文字，不會自動執行。</sub>';
            if (task.result.kbNames && task.result.kbNames.length && task.type !== 'slides') body += '\n\n<sub>📚 參考知識庫：' + task.result.kbNames.join('、') + '</sub>';
            const srcs = (task.result.sources || []).map(function (s) { return { uri: s.uri, title: s.title }; });
            postTaskMessage(sid, task, ex, body, srcs);
            const there = String(sid) !== String(appState.currentSessionId);
            if (there) showToast('⚡「' + task.title + '」已完成，' + (batch.settings.separateChats ? '已另開新對話：⚡ ' + task.title : '在原對話裡'), 7000);
        } else if (task.status === 'failed' || task.status === 'blocked') {
            addMessage((task.status === 'blocked' ? '🚫 任務「' : '❌ 任務「') + task.title + '」' + (task.status === 'blocked' ? '沒有執行：' : '失敗：') + (task.error || '未知原因') + '（' + task.assigneeName + '）', 'system', null, [], null, null, origin);
            if (String(origin) !== String(appState.currentSessionId)) showToast('⚡「' + task.title + '」' + (task.status === 'blocked' ? '被擋下' : '失敗') + '，詳情在原對話裡', 6000);
        } else if (task.status === 'cancelled') {
            addMessage('⏹ 任務「' + task.title + '」已取消（' + task.assigneeName + '）', 'system', null, [], null, null, origin);
        }
    }
    function batchSummary(batch) {
        const c = { done: 0, failed: 0, cancelled: 0, blocked: 0 };
        batch.tasks.forEach(function (t) { if (c[t.status] != null) c[t.status]++; });
        return '⚡ 並行作業結束：' + c.done + ' 項完成' + (c.failed ? '、' + c.failed + ' 項失敗' : '') + (c.blocked ? '、' + c.blocked + ' 項被擋下' : '') + (c.cancelled ? '、' + c.cancelled + ' 項取消' : '') + '。';
    }

    // ── 開始一批任務 ──
    function startBatch(sid, tasks, settings, request) {
        const bid = 'b' + Date.now().toString(36);
        const idMap = {}; tasks.forEach(function (t) { idMap[t.id] = bid + '_' + t.id; });
        const run = tasks.map(function (t) { return Object.assign({}, t, { id: idMap[t.id], dependsOn: (t.dependsOn || []).map(function (d) { return idMap[d]; }).filter(Boolean), status: 'pending', calls: 0 }); });
        const batch = { id: bid, sessionId: sid, createdAt: Date.now(), request: request, tasks: run, settings: settings };
        TRT.batches.push(batch); persistBatches();
        const lines = run.map(function (t, i) {
            const ups = (t.dependsOn || []).map(function (d) { const u = run.filter(function (x) { return x.id === d; })[0]; return u ? u.title : ''; }).filter(Boolean);
            return (i + 1) + '. **' + t.assigneeName + '**：' + t.title + '（' + (TK().TYPES[t.type] || t.type) + '）' + (ups.length ? ' ← 等「' + ups.join('、') + '」完成後承接' : '');
        }).join('\n');
        addMessage('⚡ **已派工 ' + run.length + ' 項**（同時最多 ' + settings.concurrency + ' 項，其餘排隊）\n' + lines + '\n\n你可以繼續聊天或切換對話；做好的成品會貼回' + (settings.separateChats ? '各自新開的對話' : '這個對話') + '，進度看右下角「任務看板」。', 'system', null, [], null, null, sid);
        TRT.boardOpen = true; renderBoard(); renderBar();
        const deps = {
            callModel: callModel, kbRetrieve: kbRetrieve, resolveModel: resolveModel, defaultModel: defaultModel(),
            isTaskCancelled: function (id) { return TRT.cancelled.has(id); },
            onTaskUpdate: function () { refreshBoard(); },
            onTaskDone: function (t) { onTaskFinished(batch, t); }
        };
        TK().runTasks({ tasks: run, experts: loadExperts(), settings: settings, deps: deps, pool: getPool() }).then(function () {
            persistBatches(); refreshBoard();
            if (run.length > 1 || run[0].status !== 'done') addMessage(batchSummary(batch), 'system', null, [], null, null, sid);
        }).catch(function (e) { addMessage('❌ 並行作業發生錯誤：' + ((e && e.message) || e), 'system', null, [], null, null, sid); });
    }

    // ── 派工確認視窗 ──
    function openDispatchConfirm(tasks0, experts, settings0, notes) {
        return new Promise(function (resolve) {
            const enabled = experts.filter(function (e) { return e.enabled; });
            const tasks = tasks0.map(function (t) { return Object.assign({}, t, { dependsOn: (t.dependsOn || []).slice() }); });
            const opts = { slidesImages: settings0.slidesImages, separateChats: settings0.separateChats, concurrency: settings0.concurrency };
            const old = document.getElementById('nova-dispatch-modal'); if (old) old.remove();
            const overlay = mk('div', 'position:fixed;inset:0;z-index:9100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;');
            overlay.id = 'nova-dispatch-modal';
            const card = mk('div', 'width:min(760px,100%);max-height:90vh;display:flex;flex-direction:column;background:' + T.card + ';color:' + T.text + ';border:1px solid ' + T.border + ';border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden;');
            const head = mk('div', 'padding:12px 16px;border-bottom:1px solid ' + T.border + ';');
            head.appendChild(mk('b', 'font-size:15px;', '⚡ 確認派工'));
            head.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin-top:3px;', '請檢查負責人、任務內容與先後關係；確認後才會開始（每項任務都會消耗模型額度）。' + (notes && notes.length ? '　' + notes.join('；') : '')));
            const body = mk('div', 'padding:12px 16px;overflow-y:auto;flex:1;');
            const err = mk('div', 'color:#f87171;font-size:12px;margin:0 16px 6px 16px;display:none;');
            const foot = mk('div', 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 16px;border-top:1px solid ' + T.border + ';');
            const render = function () {
                body.textContent = '';
                tasks.forEach(function (t, idx) {
                    const box = mk('div', 'border:1px solid ' + T.border + ';border-radius:10px;padding:9px 10px;margin-bottom:9px;background:' + T.card2 + ';');
                    const top = mk('div', 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;');
                    top.appendChild(mk('b', 'flex:none;color:#c084fc;', '#' + (idx + 1)));
                    const ti = mk('input', fieldStyle() + 'flex:1;min-width:120px;font-weight:700;'); ti.value = t.title; ti.maxLength = 40; ti.onchange = function () { t.title = ti.value.trim() || '未命名任務'; };
                    const as = mk('select', fieldStyle() + 'width:auto;');
                    enabled.forEach(function (e) { as.appendChild(new Option(e.icon + ' ' + e.name, e.id)); });
                    as.value = t.assigneeId; as.onchange = function () { t.assigneeId = as.value; const ex = enabled.filter(function (e) { return e.id === as.value; })[0]; t.assigneeName = ex ? ex.name : ''; };
                    const ty = mk('select', fieldStyle() + 'width:auto;');
                    Object.keys(TK().TYPES).forEach(function (k) { ty.appendChild(new Option(TK().TYPES[k], k)); });
                    ty.value = t.type; ty.onchange = function () { t.type = ty.value; };
                    const del = mk('button', btnStyle(false), '移除'); del.onclick = function () { tasks.splice(idx, 1); tasks.forEach(function (x) { x.dependsOn = x.dependsOn.filter(function (d) { return d !== t.id; }); }); render(); };
                    top.append(ti, as, ty, del);
                    const ins = mk('textarea', fieldStyle() + 'margin-top:6px;min-height:58px;resize:vertical;'); ins.value = t.instruction; ins.onchange = function () { t.instruction = ins.value.trim(); };
                    box.append(top, ins);
                    const others = tasks.filter(function (x) { return x.id !== t.id; });
                    if (others.length) {
                        const dep = mk('div', 'margin-top:6px;font-size:12px;color:' + T.muted + ';display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;');
                        dep.appendChild(mk('span', '', '等這些任務完成、拿到成果後才開始：'));
                        others.forEach(function (o) {
                            const lab = mk('label', 'display:inline-flex;align-items:center;gap:4px;cursor:pointer;');
                            const cb = mk('input'); cb.type = 'checkbox'; cb.checked = t.dependsOn.indexOf(o.id) >= 0; cb.style.accentColor = '#9333ea';
                            cb.onchange = function () { t.dependsOn = t.dependsOn.filter(function (d) { return d !== o.id; }); if (cb.checked) t.dependsOn.push(o.id); };
                            lab.append(cb, document.createTextNode('#' + (tasks.indexOf(o) + 1) + ' ' + o.title));
                            dep.appendChild(lab);
                        });
                        box.appendChild(dep);
                    }
                    body.appendChild(box);
                });
                const add = mk('button', btnStyle(false), '＋ 新增任務');
                add.onclick = function () {
                    const used = {}; tasks.forEach(function (x) { used[x.id] = 1; }); let n = tasks.length + 1; while (used['t' + n]) n++;
                    const ex = enabled[0]; tasks.push({ id: 't' + n, title: '新任務', assigneeId: ex.id, assigneeName: ex.name, type: 'report', instruction: '', dependsOn: [], status: 'pending' }); render();
                };
                body.appendChild(add);
                estimate();
            };
            const est = mk('span', 'font-size:12px;color:' + T.muted + ';flex:1;min-width:160px;');
            const estimate = function () { est.textContent = '共 ' + tasks.length + ' 項，約 ' + tasks.reduce(function (n, t) { return n + (t.type === 'slides' ? 1 : 1); }, 0) + ' 次模型呼叫（不含重試）'; };
            const mkChk = function (label, key) {
                const lab = mk('label', 'display:inline-flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;');
                const cb = mk('input'); cb.type = 'checkbox'; cb.checked = !!opts[key]; cb.style.accentColor = '#9333ea'; cb.onchange = function () { opts[key] = cb.checked; };
                lab.append(cb, document.createTextNode(label)); return lab;
            };
            const cancel = mk('button', btnStyle(false), '取消');
            const go = mk('button', btnStyle(true), '⚡ 開始派工');
            cancel.onclick = function () { overlay.remove(); resolve(null); };
            go.onclick = function () {
                tasks.forEach(function (t) { t.instruction = String(t.instruction || '').trim(); });
                const v = TK().validateTasks(tasks, enabled);
                if (!v.ok) { err.style.display = 'block'; err.textContent = '⚠️ ' + v.errors.join('；'); return; }
                overlay.remove(); resolve({ tasks: v.tasks, opts: opts });
            };
            foot.append(est, mkChk('簡報要配圖', 'slidesImages'), mkChk('成果另開新對話', 'separateChats'), cancel, go);
            card.append(head, body, err, foot); overlay.appendChild(card); document.body.appendChild(overlay); render();
        });
    }

    // ── 入口：使用者在「並行作業」模式送出一句話 ──
    async function dispatch(text, o) {
        o = o || {};   // v1.1.0：o.auto＝由「智慧分派」自動轉進來；o.skipConfirm＝不跳確認視窗直接開工；o.reason＝判斷理由
        if (!TK() || !ENG()) { restoreInput(text); showToast('找不到並行作業引擎（nova-tasks.js 沒有載入）'); return; }
        const sid = appState.currentSessionId;
        const experts = loadExperts();
        if (!experts.some(function (e) { return e.enabled; })) { restoreInput(text); showToast('沒有啟用中的專家，請先到「管理專家」勾選'); openManager('experts'); return; }
        if (!hasLlmKey()) { restoreInput(text); showToast('並行作業需要 Gemini 或 OpenAI API Key，請先到設定頁填寫'); return; }
        const settings = loadTSettings();
        addMessage(text, 'user');
        if (o.auto) addMessage('🧭 AI 判斷這是需要多位專家分工的任務' + (o.reason ? '（' + String(o.reason).slice(0, 40) + '）' : '') + '，交給專家團隊並行處理。', 'system', null, [], null, null, sid);
        const st = { cancel: false };
        const panel = openPanel({ question: text, title: '⚡ 拆解任務中', onStop: stopHandler(st) });
        panel.progressText('派工模型正在把交辦內容拆成任務…');
        let plan = null, errText = '';
        try {
            plan = await TK().planTasks({ text: text, experts: experts, settings: settings, deps: { callModel: callModel, resolveModel: resolveModel, defaultModel: defaultModel() } });
        } catch (e) { errText = (e && e.message) || String(e); }
        window._novaExpAbort.clear();
        if (!plan) { panel.finish('❌ 無法拆出任務'); addMessage('❌ ' + errText + '\n\n範例：`@小白 做一份簡報 → @老王 蒐集資料` 或 `@老王 蒐集 X；@小白 同時寫一個小網頁`', 'system', null, [], null, null, sid); return; }
        panel.finish('✅ 已拆出 ' + plan.tasks.length + ' 項任務');
        let ans = null;
        if (o.skipConfirm) {   // v1.1.0：智慧分派且使用者關掉了「派工前確認」→ 驗證通過就直接開工；驗證不過仍跳確認視窗讓使用者修
            const v0 = TK().validateTasks(plan.tasks, experts.filter(function (e) { return e.enabled; }));
            if (v0 && v0.ok) ans = { tasks: v0.tasks, opts: { slidesImages: !!settings.slidesImages, separateChats: !!settings.separateChats } };
        }
        if (!ans && botsOn() && isOn() && subMode() === 'bots' && !loadBSettings().confirmDispatch) {   // 多 Bot 可關閉派工確認
            const v1 = TK().validateTasks(plan.tasks, experts.filter(function (e) { return e.enabled; }));
            if (v1 && v1.ok) ans = { tasks: v1.tasks, opts: { slidesImages: !!settings.slidesImages, separateChats: !!settings.separateChats } };
        }
        if (!ans) ans = await openDispatchConfirm(plan.tasks, experts, settings, plan.notes);
        if (!ans) { addMessage('已取消派工。', 'system', null, [], null, null, sid); return; }
        const eff = Object.assign({}, settings, { slidesImages: ans.opts.slidesImages, separateChats: ans.opts.separateChats });
        if (botsOn() && isOn() && subMode() === 'bots') startBotBatch(sid, ans.tasks, eff, text);
        else startBatch(sid, ans.tasks, eff, text);
    }

    // ═══ v1.1.0：一般對話「智慧分派」判斷（只回傳判斷結果，不執行；執行與設定在 nova-autoroute.js）。失敗／不確定一律回 chat ═══
    async function autoRoute(text) {
        if (window.novaPrivIsCur && novaPrivIsCur()) return { route: 'chat', reason: '' };   // App v2.6.89：私密對話不做智慧分派判斷
        try {
            const experts = (ENG() && TK()) ? loadExperts().filter(function (e) { return e.enabled; }) : [];
            if (!experts.length) return { route: 'chat', reason: '' };
            // 先問 Jev（有把握才採用；不確定／失敗／冷卻中／沒開 → 退回下面原本的 LLM 判斷）
            if (window.NovaJev && typeof NovaJev.routeTask === 'function') {
                try {
                    const jr = await NovaJev.routeTask(text, { experts: true, autonomous: false, expertNames: experts.slice(0, 12).map(function (e) { return e.name; }).join('、') });
                    if (jr && jr.ok && jr.route && (jr.route === 'chat' || jr.route === 'experts')) {
                        return { route: jr.route, reason: 'Jev 判斷（信心 ' + Math.round((jr.confidence || 0) * 100) + '%）', via: 'jev' };
                    }
                } catch (e) { /* Jev 出錯 → 照舊 LLM */ }
            }
            if (!hasLlmKey()) return { route: 'chat', reason: '沒有可用的 Gemini／OpenAI 金鑰' };
            const opts = ['- "chat"：一般問答、閒聊、解釋、查詢資訊、單一段文字／翻譯／程式碼片段、給建議、教學（「教我怎麼做」也算）。【不確定時一律選 chat】',
                '- "experts"：需要「多個面向／多項成果」的工作，能拆成 2 項以上可以同時進行的任務，分給不同專長的專家（例如：研究後做成報告＋簡報、同時做資料蒐集與網頁、比較多個方案並產出文件）。只要單一、簡單的成果就不要選 experts。可用專家：'
                + experts.slice(0, 12).map(function (e) { return e.name + (e.desc || e.description || e.role ? '（' + String(e.desc || e.description || e.role).slice(0, 24) + '）' : ''); }).join('、')];
            const prompt = '你是 NOVA 的「任務分流員」。使用者在一般對話框送出下面這句話，請判斷最適合的處理方式：\n' + opts.join('\n')
                + '\n\n只輸出 JSON，不要其他文字：{"route":"chat|experts","reason":"一句話（20 字內）"}\n\n使用者說：\n"""\n' + String(text).slice(0, 1500) + '\n"""';
            let out = null;
            try { out = await callModel({ model: defaultModel(), system: '你只輸出一個 JSON 物件。', text: prompt, json: true, maxOutputTokens: 200, thinking: 'low' }); }
            finally { try { window._novaExpAbort.clear(); } catch (e) { /* ignore */ } }
            const m = String((out && out.text) || '').match(/\{[\s\S]*\}/);
            if (!m) return { route: 'chat', reason: '' };
            const j = JSON.parse(m[0]);
            const route = String(j.route || 'chat').toLowerCase() === 'experts' ? 'experts' : 'chat';
            try { if (window.NovaJev && NovaJev.label) NovaJev.label('dispatch', text, route); } catch (e) { /* 標註失敗不影響 */ }   // v1.7.2
            return { route: route, reason: String(j.reason || '').slice(0, 60) };
        } catch (e) {
            console.warn('[NOVA][智慧分派] 判斷失敗，照一般對話處理：', e && e.message);
            return { route: 'chat', reason: '' };
        }
    }
    function autoRouteAvailable() { try { return !!(ENG() && TK() && loadExperts().some(function (e) { return e.enabled; })); } catch (e) { return false; } }

    // ── 並行作業設定分頁 ──
    function renderTaskSettings(body, rerender) {
        const s = loadTSettings(), f = {};
        const sel = function (opts, val) { const e = mk('select', fieldStyle()); opts.forEach(function (o) { e.appendChild(new Option(o[1], o[0])); }); e.value = String(val); return e; };
        const num = function (val, lo, hi) { const e = mk('input', fieldStyle()); e.type = 'number'; e.min = lo; e.max = hi; e.value = val; return e; };
        const grid = mk('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;');
        const cell = function (label, hint, el) { const w = mk('div'); w.appendChild(labelEl(label, hint)); w.appendChild(el); grid.appendChild(w); return el; };
        f.concurrency = cell('同時執行的任務數', '1–4；太高容易被限流（429）', num(s.concurrency, 1, 4));
        f.separateChats = cell('成果放在哪裡', '', sel([['false', '貼回交辦的同一個對話（預設）'], ['true', '每個任務成果另開新對話']], String(s.separateChats)));
        f.slidesImages = cell('簡報要配圖', '', sel([['false', '不配圖（純文字，最穩）'], ['true', '配圖（交給對話區現有機制搜圖）']], String(s.slidesImages)));
        f.useKb = cell('專家開工前查知識庫', '', sel([['true', '是'], ['false', '否']], String(s.useKb)));
        f.topK = cell('每個任務檢索段數', '1–12', num(s.topK, 1, 12));
        f.retry = cell('遇到暫時性錯誤重試次數', '0–3', num(s.retry, 0, 3));
        body.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin:2px 0 8px 0;line-height:1.6;', '並行作業：在輸入框上方切到「⚡ 並行作業」，用「@專家名 要做的事」交辦（可一次交辦多位；用「→」或「做完後交給」表示 B 要等 A 的成果續做）。確認後各專家同時開工，成品貼回對話。'));
        body.appendChild(grid);
        body.appendChild(labelEl('各角色使用的模型', '（留空＝專家用自己設定的模型，否則跟隨預設）'));
        const mg = mk('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;');
        [['dispatcher', '派工（拆任務）'], ['worker', '執行任務（預設）']].forEach(function (p) {
            const w = mk('div'); w.appendChild(labelEl(p[1])); f['m_' + p[0]] = modelSelect(s.models[p[0]]); w.appendChild(f['m_' + p[0]]); mg.appendChild(w);
        });
        body.appendChild(mg);
        try { if (window.NovaAutoRoute) NovaAutoRoute.renderSettings(body); } catch (e) { /* ignore */ }
        const foot = mk('div', 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px;');
        const reset = mk('button', btnStyle(false), '還原預設');
        reset.onclick = function () { saveTSettings(TK().DEFAULTS); renderBar(); rerender(); };
        const save = mk('button', btnStyle(true), '儲存');
        save.onclick = function () {
            saveTSettings({ concurrency: f.concurrency.value, separateChats: f.separateChats.value === 'true', slidesImages: f.slidesImages.value === 'true', useKb: f.useKb.value === 'true', topK: f.topK.value, retry: f.retry.value,
                models: { dispatcher: f.m_dispatcher.value, worker: f.m_worker.value } });
            renderBar(); showToast('✅ 並行作業設定已儲存');
        };
        foot.append(reset, save); body.appendChild(foot);
    }



    // ═══════════════════════════════════════════════════════════
    // ★ v1.2.0（App v2.6.120）：多 Bot 模式＋專家與 Bot 跨裝置同步（移植桌面版 v3.112.0～v3.115.0）
    //   引擎 nova-bots.js、設定介面 nova-bots-ui.js 由桌面版移植。開關 nova_bots_mode，預設關閉＝完全是原本的多專家行為。
    //   開啟後模式列多一個「🤖 多 Bot」子模式：沿用「並行作業」的派工、確認視窗、任務看板與成品貼回，執行器換成 NovaBots.runBatch
    //   （長期記憶、工具迴圈、Bot 互相交辦／討論／審稿）。與桌面版的差異（誠實聲明）：
    //   ① 沒有 sidecar：記憶與 Bot 設定存在 App 的 localStorage（用 NovaBots.createLocalStore），靠「同步專家與 Bot」跨裝置；
    //   ② 不支援排程（手機沒有可靠的背景常駐）；③ 工具只做手機做得到的：知識庫／上網搜尋／讀網頁／記憶／Gmail 讀取（需已授權）／
    //      Drive 列表與讀取、Google 文件、天氣，以及 Drive 寫入（新增低風險免確認；覆蓋、移動、刪除要確認）；
    //      其餘（Gmail 草稿與寄信、Outlook、行事曆、本機檔案、Insight／Research 查詢）手機版不支援，會從給模型的工具清單排除（設定資料不動）。
    // ═══════════════════════════════════════════════════════════
    const BOTS_RT = { store: null, storeP: null };
    // v1.5.0：依「現在有什麼」動態決定哪些工具不給模型（設定資料不動；補好條件後下次任務開始就自動可用）
    const BOT_ALWAYS_UNSUPPORTED = [
        'browser_tabs', 'browser_text', 'browser_dom', 'browser_console', 'browser_read_all', 'browser_goto', 'browser_click', 'browser_fill', 'browser_new_tab',   // 手機沒有 NovaBrowser／外部 Chrome 連線
        'desktop_read', 'desktop_act',   // 桌面操作
        'inbox_summary'];   // v1.7.0：手機沒有常駐大腦（收件匣在電腦上）
    const BOT_NEEDS_OUTLOOK_MD = ['outlook_emails_list', 'outlook_email_read', 'outlook_calendar_list'];   // v1.11.5：透過獨立常駐 App 產出的手機本機 outlook_sync.md 讀取
    const BOT_NEEDS_TERMUX = ['document_read', 'file_write', 'shell_run'];   // 走 Termux 橋接；沒設定橋接時排除（python_run 另有 Pyodide 備援，不在此列）
    const BOT_NEEDS_GMAILMOD = ['gmail_draft', 'gmail_send', 'gmail_trash'];   // 需要 Google「Gmail 寫入」授權
    const BOT_NEEDS_CAL = ['calendar_list', 'calendar_create', 'calendar_update', 'calendar_delete'];   // 需要 Google「行事曆」授權
    const BOT_NEEDS_FIRECRAWL = ['firecrawl_scrape', 'firecrawl_search', 'firecrawl_map', 'firecrawl_crawl', 'firecrawl_crawl_status'];   // 需要 Firecrawl 金鑰
    function botUnsupported() {
        const has = function (sc) { try { return !!(window.NovaGoogle && window.NovaGoogle._connected() && window.NovaGoogle._has(sc)); } catch (e) { return false; } };
        let tm = false; try { tm = !!(window.NovaTermux && window.NovaTermux.configured()); } catch (e) { /* ignore */ }
        let fc = false; try { fc = !!(localStorage.getItem('nova_key_firecrawl') || '').trim(); } catch (e) { /* ignore */ }
        let om = false; try { om = !!(window.NovaOutlookMd && window.NovaOutlookMd.enabled()); } catch (e) { /* ignore */ }
        return BOT_ALWAYS_UNSUPPORTED.concat(om ? [] : BOT_NEEDS_OUTLOOK_MD, tm ? [] : BOT_NEEDS_TERMUX, has('gmailmod') ? [] : BOT_NEEDS_GMAILMOD, has('calendar') ? [] : BOT_NEEDS_CAL,
            has('docs') ? [] : ['docs_write'], fc ? [] : BOT_NEEDS_FIRECRAWL, (window.NovaSkills && window.NovaSkills.getManifest) ? [] : ['skill_list', 'skill_run'],
            window.NovaMemory ? [] : ['memory_core_get_all'], window.NovaTransit ? [] : (window.NovaTransit === undefined ? ['transit_thsr', 'transit_tra', 'transit_metro', 'transit_bus'] : []),
            window.NovaTravelCore ? [] : ['travel_where_am_i', 'travel_nearby', 'travel_route']);   // v1.9.0／v1.9.1／v1.11.5
    }
    function BOTS() { return window.NovaBots; }
    try { if (BOTS()) BOTS().UNSUPPORTED = botUnsupported(); } catch (e) { /* ignore */ }
    // 手機版的工具說明（覆寫桌面版寫的 Windows 路徑與說明；只改給模型看的文字，不動設定資料）
    try {
        const TT = BOTS() && BOTS().TOOLS;
        if (TT) {
            if (TT.document_read) { TT.document_read.desc = '讀手機 Termux 裡的文字檔或 docx／pptx／xlsx／pdf（轉成文字，可用 start 續讀）。路徑限 Termux 家目錄或 ~/storage/shared；相對路徑從 ~/nova_work 算。'; TT.document_read.args = '{"path":"~/storage/shared/Documents/檔案.docx","start":0}'; }
            if (TT.file_write) { TT.file_write.desc = '在手機 Termux 家目錄或 ~/storage/shared 底下寫文字檔（2MB 內）。檔案已存在或 overwrite=true 時需使用者確認才會覆蓋（舊檔留 .bak）；不能寫隱藏檔。相對路徑從 ~/nova_work 算。'; TT.file_write.args = '{"path":"~/storage/shared/Documents/NOVA輸出/報告.md","content":"文字內容"}'; }
            if (TT.python_run) { TT.python_run.desc = '執行一段 Python 程式碼（優先用 Termux 橋接，沒設定時退回 App 內建 Pyodide：沒有網路與檔案、套件有限）。用 print 輸出結果。每次都需使用者確認。'; }
            if (TT.shell_run) { TT.shell_run.desc = '在手機的 Termux 執行一段 shell 指令（需要 Termux 橋接）。權限等同 Termux，每次都需使用者確認。'; TT.shell_run.args = '{"command":"ls ~/storage/shared","description":"這個指令要做什麼"}'; }
            if (TT.memory_core_get_all) { TT.memory_core_get_all.desc = '讀取 NOVA 的長期核心記憶（使用者的偏好與事實；不含私密記憶）。屬於個人資料，只在任務需要時才讀。'; }
            if (TT.mcp_list) { TT.mcp_list.desc = '列出已連線的遠端 MCP 伺服器與各自的工具（名稱、說明）。要用 mcp_call 之前先看這個。'; }
            if (TT.skill_list) { TT.skill_list.desc = '列出 NOVA 的本地技能（名稱與說明）。要用 skill_run 之前先看這個。'; }
            if (TT.skill_run) { TT.skill_run.desc = '執行 NOVA 的本地技能（可能操作手機或呼叫外部服務）。先用 skill_list 看有哪些技能與參數。每次都需使用者確認。'; }
            if (TT.insight_markets) { TT.insight_markets.desc = '查主要股市指數、黃金、原油、比特幣、VIX 的延遲報價與漲跌幅（不含個股）。'; TT.insight_markets.args = '{"query":"黃金"}'; }
            if (TT.outlook_emails_list) { TT.outlook_emails_list.desc = '讀取手機本機 OWA 常駐同步快照（outlook_sync.md）中的公司 Outlook 收件匣清單（唯讀，含已讀／未讀狀態）。問「幾封」請帶 date（today／yesterday／YYYY-MM-DD）或 days／query／unread_only，並以 total 回答。'; }
            if (TT.outlook_email_read) { TT.outlook_email_read.desc = '讀取手機本機 OWA 常駐同步快照中的單封 Outlook 信件內容（唯讀，entry_id 可填 m1 等短代號）。'; }
            if (TT.outlook_calendar_list) { TT.outlook_calendar_list.desc = '讀取手機本機 OWA 常駐同步快照中的公司 Outlook 行事曆行程（range：day／week／month，唯讀）。'; }
        }
    } catch (e) { /* ignore */ }
    function botsOn() { return !!BOTS() && !!window.NovaExpertTasks && localStorage.getItem(K_BOTS_MODE) === 'on'; }
    function setBotsOn(v) {
        try { localStorage.setItem(K_BOTS_MODE, v ? 'on' : 'off'); } catch (e) { /* ignore */ }
        if (!v) { try { if (localStorage.getItem(K_SUB) === 'bots') localStorage.setItem(K_SUB, 'report'); } catch (e) { /* ignore */ } }
        renderBar();
    }
    function loadBSettings() { let s = null; try { s = JSON.parse(localStorage.getItem(K_BOTS_SET) || 'null'); } catch (e) { s = null; } return BOTS().normalizeSettings(s || {}); }
    function saveBSettings(s) { try { localStorage.setItem(K_BOTS_SET, JSON.stringify(BOTS().normalizeSettings(Object.assign({}, loadBSettings(), s || {})))); } catch (e) { /* ignore */ } botsChanged(); }   // v1.7.0：跟目前設定合併——手機設定畫面沒有的欄位（桌面新增的哨兵、工具呼叫方式…）不會被存成預設值
    function getBotStore() {
        if (!BOTS_RT.storeP) BOTS_RT.storeP = Promise.resolve().then(function () { const s = BOTS().createLocalStore(localStorage); wrapBotStore(s); BOTS_RT.store = s; return s; });
        return BOTS_RT.storeP;
    }
    async function loadProfilesMap(store) {
        const map = {};
        try { (await store.botList()).forEach(function (p) { map[p.id] = p; }); } catch (e) { /* 沒有設定就用預設 */ }
        return map;
    }
    // ── 工具實作（手機版）──
    function htmlToText(html, selector, maxChars) {
        const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
        doc.querySelectorAll('script,style,noscript,svg,iframe,nav,footer,form').forEach(function (n) { n.remove(); });
        let root = doc.body || doc.documentElement;
        if (selector) { try { const el = doc.querySelector(selector); if (el) root = el; } catch (e) { /* 選擇器無效就用整頁 */ } }
        const title = (doc.title || '').trim();
        const txt = String(root.textContent || '').replace(/[ \t ]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();
        return ((title ? title + '\n\n' : '') + txt).slice(0, maxChars || 6000);
    }
    async function botWebFetch(o) {
        const ctl = new AbortController(); const to = setTimeout(function () { ctl.abort(); }, 45000);
        try {
            const r = await fetch(o.url, { method: 'GET', headers: { 'Accept': 'text/html,application/xhtml+xml,text/plain,application/json' }, signal: ctl.signal });
            if (!r.ok) return { ok: false, error: 'HTTP ' + r.status };
            const raw = await r.text();
            const ct = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
            const isHtml = /html/i.test(ct) || /^\s*<(!doctype|html)/i.test(raw);
            return { ok: true, text: isHtml ? htmlToText(raw, o.selector, o.max_chars) : raw.slice(0, o.max_chars || 6000) };
        } catch (e) { return { ok: false, error: (e && e.name === 'AbortError') ? '讀取逾時' : ((e && e.message) || String(e)) }; }
        finally { clearTimeout(to); }
    }
    async function botWebSearch(q, taskId) {
        const r = await callModel({ model: resolveModel(''), system: '你是網路搜尋助理。用搜尋找出與問題最相關的最新資訊，條列重點與數字並標明來源網站；查不到就明說，不要編造。一律使用繁體中文（台灣）。', text: String(q || ''), search: true, thinking: 'low', maxOutputTokens: 3000, tag: 'Bot 搜尋', taskId: taskId });
        return { text: (r && r.text) || '', sources: (r && r.sources) || [] };
    }
    function gNeed(sc, label) {
        const G = window.NovaGoogle;
        if (!G || !G._connected || !G._connected()) throw new Error('尚未連接 Google（請到「Google 整合」連接並授權）');
        if (!G._has(sc)) throw new Error('目前的 Google 授權不含「' + label + '」，請到「Google 整合」重新授權');
        return G;
    }
    async function gJson(G, url, opts) { const r = await G._raw(url, opts); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { j = null; } if (!r.ok) throw new Error((j && j.error && j.error.message) || ('HTTP ' + r.status)); return j; }
    function dayRange(v) {
        const s = String(v || '').trim().toLowerCase(); if (!s) return null;
        const mid = function (d) { d.setHours(0, 0, 0, 0); return d; };
        let d0 = null;
        if (s === 'today' || s === '今天') d0 = mid(new Date());
        else if (s === 'yesterday' || s === '昨天') { d0 = mid(new Date()); d0.setDate(d0.getDate() - 1); }
        else if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) { const p = s.split('-'); d0 = new Date(+p[0], +p[1] - 1, +p[2], 0, 0, 0, 0); }
        if (!d0 || isNaN(d0.getTime())) return null;
        const d1 = new Date(d0.getTime()); d1.setDate(d1.getDate() + 1);
        return { after: Math.floor(d0.getTime() / 1000), before: Math.floor(d1.getTime() / 1000) };
    }
    async function driveFindId(G, a) {
        if (a.file_id) return String(a.file_id);
        if (!a.filename) throw new Error('需要 file_id 或 filename');
        const j = await gJson(G, 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("name='" + String(a.filename).replace(/'/g, "\\'") + "' and trashed=false") + '&fields=files(id,name)&pageSize=5');
        if (!j.files || !j.files.length) throw new Error('找不到檔案「' + a.filename + '」');
        return j.files[0].id;
    }

    // ── v1.3.0：Termux 檔案工具（document_read／file_write）──
    // 做法：產生一小段 Python 丟給橋接的 /run 執行（參數用 JSON 字串字面值帶入，不拼接進程式碼）。
    // 只允許 Termux 家目錄與 /storage/emulated/0（手機共用儲存空間）；寫入另外禁止隱藏檔／資料夾與 ~/nova_bridge。
    function termuxPy(mode, a) {
        const lit = JSON.stringify(JSON.stringify(a || {}));
        return [
            'import os, sys, json, base64',
            'A = json.loads(' + lit + ')',
            'MODE = ' + JSON.stringify(mode),
            'HOME = os.path.realpath(os.path.expanduser("~"))',
            'ROOTS = [HOME, "/storage/emulated/0"]',
            'def out(o):',
            '    sys.stdout.write("@@NOVA@@" + json.dumps(o, ensure_ascii=False))',
            '    sys.exit(0)',
            'raw = str(A.get("path") or "").strip()',
            'if not raw: out({"ok": False, "error": "需要 path"})',
            'p = os.path.expanduser(raw)',
            'if not os.path.isabs(p): p = os.path.join(os.path.expanduser("~/nova_work"), p)',
            'p = os.path.realpath(p)',
            'if not any(p == r or p.startswith(r + os.sep) for r in ROOTS): out({"ok": False, "error": "路徑不在允許範圍（只能用 Termux 家目錄或 ~/storage/shared）：" + p})',
            'if MODE == "write":',
            '    rel = os.path.relpath(p, HOME) if p.startswith(HOME) else os.path.relpath(p, "/storage/emulated/0")',
            '    if any(x.startswith(".") for x in rel.split(os.sep)) or rel.split(os.sep)[0] == "nova_bridge": out({"ok": False, "error": "不能寫入隱藏檔／隱藏資料夾或橋接程式資料夾：" + rel})',
            '    if os.path.isdir(p): out({"ok": False, "error": "這是資料夾，不是檔案：" + p})',
            '    exists = os.path.exists(p)',
            '    if A.get("dry_run"): out({"ok": True, "exists": exists, "path": p, "size": os.path.getsize(p) if exists else 0})',
            '    ow = A.get("overwrite") in (True, "true", 1)',
            '    if exists and not ow: out({"ok": False, "error": "檔案已存在，需要 overwrite=true 才能覆蓋：" + p})',
            '    data = str(A.get("content") or "")',
            '    if len(data.encode("utf-8")) > 2000000: out({"ok": False, "error": "內容太大（上限 2 MB）"})',
            '    os.makedirs(os.path.dirname(p), exist_ok=True)',
            '    if exists:',
            '        import shutil',
            '        try: shutil.copyfile(p, p + ".bak")',
            '        except Exception: pass',
            '    with open(p, "w", encoding="utf-8", newline="") as f: f.write(data)',
            '    out({"ok": True, "path": p, "bytes": len(data.encode("utf-8")), "overwritten": exists})',
            'if not os.path.isfile(p): out({"ok": False, "error": "找不到檔案：" + p})',
            'st = int(A.get("start") or 0); mx = max(500, min(int(A.get("max_chars") or 12000), 40000))',
            'ext = os.path.splitext(p)[1].lower()',
            'TEXT = (".txt", ".md", ".markdown", ".csv", ".tsv", ".json", ".log", ".xml", ".html", ".htm", ".yaml", ".yml", ".ini", ".py", ".js", ".ts", ".css", ".sh", ".srt", ".vtt", ".toml", ".sql", ".tex", ".rst", "")',
            'size = os.path.getsize(p)',
            'if ext in TEXT:',
            '    if size > 50000000: out({"ok": False, "error": "檔案太大（>50 MB）"})',
            '    raw_b = open(p, "rb").read()',
            '    if b"\\x00" in raw_b[:4096]: out({"ok": False, "error": "這看起來是二進位檔，無法當文字讀取：" + p})',
            '    text = raw_b.decode("utf-8", "replace")',
            'else:',
            '    sys.path.insert(0, os.path.expanduser("~/nova_bridge"))',
            '    try:',
            '        import nova_tools',
            '        r = nova_tools.markitdown_convert(os.path.basename(p), base64.b64encode(open(p, "rb").read()).decode("ascii"), 2000000)',
            '        text = r.get("markdown") or ""',
            '    except Exception as e:',
            '        out({"ok": False, "error": str(getattr(e, "detail", None) or e)})',
            'total = len(text)',
            'out({"ok": True, "path": p, "total_chars": total, "start": st, "text": text[st:st + mx], "has_more": st + mx < total})',
        ].join('\n');
    }
    async function termuxFile(mode, a) {
        const T0 = window.NovaTermux;
        if (!T0 || !T0.configured()) return { success: false, text: '這個工具需要 Termux 橋接（設定 → 🔌 工具 → Termux 橋接）。' };
        let r;
        try { r = await T0.toolPost('/run', { code: termuxPy(mode, a), timeout: 120 }, 150000); }
        catch (e) { return { success: false, text: 'Termux 橋接連不上：' + ((e && e.message) || e) }; }
        const so = String((r && r.stdout) || ''), i = so.lastIndexOf('@@NOVA@@');
        if (i < 0) return { success: false, text: 'Termux 執行失敗：' + String((r && (r.stderr || r.error)) || so || '沒有輸出').slice(0, 400) };
        let j; try { j = JSON.parse(so.slice(i + 8)); } catch (e) { return { success: false, text: 'Termux 回傳格式錯誤' }; }
        if (!j.ok) return { success: false, text: j.error || '失敗' };
        return { success: true, j: j };
    }
    function fmtCites(items, f) { return items.map(f).join('\n') || '（沒有結果）'; }

    // ── v1.5.0：交通（TDX）、Firecrawl、核心記憶、行事曆、MCP、技能、Python／Shell ──
    function okOf(r) { return !(r && r.ok === false); }
    async function fcPost(path, body, method) {   // Firecrawl：先試 v2，404 再退 v1
        const key = (localStorage.getItem('nova_key_firecrawl') || '').trim(); if (!key) throw new Error('沒有設定 Firecrawl 金鑰（設定 → 主要）');
        let last = '';
        for (const v of ['v2', 'v1']) {
            const r = await fetch('https://api.firecrawl.dev/' + v + '/' + path, { method: method || 'POST', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }, body: (method === 'GET') ? undefined : JSON.stringify(body || {}) });
            const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { j = null; }
            if (r.ok && j) return j;
            last = 'Firecrawl HTTP ' + r.status + ((j && (j.error || j.message)) ? '：' + (j.error || j.message) : '');
            if (r.status !== 404) break;
        }
        throw new Error(last);
    }
    const FC_CAP = 6000;
    async function botFirecrawl(name, a) {
        if (name === 'firecrawl_scrape') {
            if (!/^https?:\/\//i.test(String(a.url || ''))) return { success: false, text: '需要完整網址（含 https://）' };
            const j = await fcPost('scrape', { url: String(a.url), formats: Array.isArray(a.formats) && a.formats.length ? a.formats : ['markdown'], onlyMainContent: a.only_main_content !== false });
            const d = j.data || j; return { success: true, text: String(d.markdown || d.content || JSON.stringify(d)).slice(0, FC_CAP) };
        }
        if (name === 'firecrawl_search') {
            if (!String(a.query || '').trim()) return { success: false, text: '需要 query' };
            const body = { query: String(a.query), limit: Math.min(10, Math.max(1, parseInt(a.limit, 10) || 5)) };
            if (a.scrape_results === true || a.scrape_results === 'true') body.scrapeOptions = { formats: ['markdown'], onlyMainContent: true };
            const j = await fcPost('search', body), d = j.data || {}, list = Array.isArray(d) ? d : (d.web || []);
            if (!list.length) return { success: true, text: '（Firecrawl 沒有結果）' };
            return { success: true, text: list.map(function (it, i) { return (i + 1) + '. ' + (it.title || (it.metadata && it.metadata.title) || it.url) + '（' + (it.url || (it.metadata && it.metadata.sourceURL) || '') + '）\n   ' + String(it.description || it.snippet || it.markdown || '').replace(/\s+/g, ' ').slice(0, 400); }).join('\n').slice(0, FC_CAP) };
        }
        if (name === 'firecrawl_map') {
            if (!/^https?:\/\//i.test(String(a.url || ''))) return { success: false, text: '需要完整網址（含 https://）' };
            const body = { url: String(a.url), limit: Math.min(200, Math.max(1, parseInt(a.limit, 10) || 50)) }; if (a.search) body.search = String(a.search);
            const j = await fcPost('map', body), links = j.links || (j.data && j.data.links) || [];
            return { success: true, text: links.map(function (l) { return typeof l === 'string' ? l : (l.url + (l.title ? '｜' + l.title : '')); }).slice(0, 200).join('\n').slice(0, FC_CAP) || '（沒有結果）' };
        }
        if (name === 'firecrawl_crawl') {
            if (!/^https?:\/\//i.test(String(a.url || ''))) return { success: false, text: '需要完整網址（含 https://）' };
            const j = await fcPost('crawl', { url: String(a.url), limit: Math.min(50, Math.max(1, parseInt(a.limit, 10) || 10)), maxDepth: Math.min(5, Math.max(1, parseInt(a.max_depth, 10) || 2)), scrapeOptions: { formats: ['markdown'], onlyMainContent: true } });
            return { success: !!(j.id || j.success), text: 'job_id=' + (j.id || '') + '（用 firecrawl_crawl_status 查進度與結果）' };
        }
        if (name === 'firecrawl_crawl_status') {
            const id = String(a.job_id || '').trim(); if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) return { success: false, text: 'job_id 格式不對' };
            const j = await fcPost('crawl/' + id, null, 'GET'), pages = (j.data || []).slice(0, 8);
            return { success: true, text: '狀態：' + (j.status || '?') + '（完成 ' + (j.completed || 0) + '／' + (j.total || 0) + '）\n' + pages.map(function (pg) { return '【' + ((pg.metadata && (pg.metadata.sourceURL || pg.metadata.url)) || '') + '】\n' + String(pg.markdown || '').slice(0, 700); }).join('\n\n') };
        }
        return { success: false, text: '未知的 Firecrawl 工具' };
    }
    async function botCoreMemory() {
        const M = window.NovaMemory; if (!M || !M._getAll) return { success: false, text: '記憶模組沒有載入' };
        const core = await M._getAll('core');
        if (!core.length) return { success: true, text: '（核心記憶是空的）' };
        core.sort(function (x, y) { return (y.hitCount || 0) - (x.hitCount || 0); });
        return { success: true, text: core.slice(0, 120).map(function (c) { return '- ' + (c.entity || '') + '：' + String(c.fact || '').replace(/\s+/g, ' ').slice(0, 240); }).join('\n').slice(0, FC_CAP) };
    }
    function mcpServerByName(n) {
        const F = window.novaFcCfg; if (!F) return null; n = String(n || '').trim().toLowerCase();
        return F.servers().filter(function (x) { return x.enabled !== false; }).find(function (x) { return String(x.name || '').toLowerCase() === n || String(x.id || '').toLowerCase() === n; }) || null;
    }
    async function botMcpInfo(server, tool) {
        const sv = mcpServerByName(server); if (!sv || !window.novaFcMcpConnect) return { found: false };
        const rt = await window.novaFcMcpConnect(sv, false), t = (rt.tools || []).find(function (x) { return x.name === tool; });
        return t ? { found: true, readOnly: !!(t.annotations && t.annotations.readOnlyHint === true) } : { found: false };
    }
    function toText(r) { if (r == null) return '（沒有輸出）'; if (typeof r === 'string') return r; if (typeof r === 'object' && r.text != null && Object.keys(r).length <= 3) return String(r.text); try { return JSON.stringify(r); } catch (e) { return String(r); } }
    async function botCallExt(name) {
        try {
            if (name === 'mcp_list') {
                const F = window.novaFcCfg, sv = F ? F.servers().filter(function (x) { return x.enabled !== false; }) : [];
                if (!sv.length) return { success: true, text: '（沒有設定遠端 MCP 伺服器；到 設定 → 🔌 工具 新增）' };
                const out = [];
                for (const x of sv) {
                    try { const rt = await window.novaFcMcpConnect(x, false); out.push('■ ' + x.name + '\n' + (rt.tools || []).map(function (t) { return '  - ' + t.name + (t.annotations && t.annotations.readOnlyHint ? '（唯讀）' : '') + '：' + String(t.description || '').replace(/\s+/g, ' ').slice(0, 120) + '｜參數：' + Object.keys((t.inputSchema && t.inputSchema.properties) || {}).join(',');}).join('\n')); }
                    catch (e) { out.push('■ ' + x.name + '：連線失敗（' + ((e && e.message) || e) + '）'); }
                }
                return { success: true, text: out.join('\n') };
            }
            if (name === 'skill_list') {
                const NS = window.NovaSkills; const m = NS && NS.getManifest ? NS.getManifest().filter(function (x) { return !x.partial; }) : [];
                if (!m.length) return { success: true, text: '（沒有可用的技能）' };
                return { success: true, text: m.map(function (x) { return '- ' + x.name + '：' + String(x.description || '').replace(/\s+/g, ' ').slice(0, 160) + '｜參數：' + Object.keys((x.parameters && x.parameters.properties) || {}).join(','); }).join('\n') };
            }
            return { success: false, text: '手機版沒有「' + name + '」這個工具。' };
        } catch (e) { return { success: false, text: (e && e.message) || String(e) }; }
    }
    async function botCallPower(name, a) {
        a = a || {};
        try {
            if (name === 'python_run') { if (!window.NovaTermux) return { success: false, text: 'Python 模組沒有載入' }; return { success: true, text: await window.NovaTermux.runPython(String(a.code || ''), 90, 'auto') }; }
            if (name === 'shell_run') { if (!window.NovaTermux || !window.NovaTermux.configured()) return { success: false, text: '需要 Termux 橋接（設定 → 🔌 工具）' }; return { success: true, text: await window.NovaTermux.runShell(String(a.command || ''), 90) }; }
            if (name === 'mcp_call') {
                const sv = mcpServerByName(a.server); if (!sv) return { success: false, text: '找不到 MCP 伺服器「' + a.server + '」' };
                let rt = await window.novaFcMcpConnect(sv, false), r;
                try { r = await rt.client.callTool(String(a.tool), a.arguments || {}); } catch (e) { rt = await window.novaFcMcpConnect(sv, true); r = await rt.client.callTool(String(a.tool), a.arguments || {}); }
                if (r && typeof r === 'object' && r.success === false) return { success: false, text: toText(r.text != null ? r.text : r) };
                return { success: true, text: toText(r && typeof r === 'object' && r.text != null ? r.text : r) };
            }
            if (name === 'skill_run') {
                const NS = window.NovaSkills; if (!NS) return { success: false, text: '技能模組沒有載入' };
                const r = await NS.run(String(a.name), a.args && typeof a.args === 'object' ? a.args : {});
                return { success: !(r && r.success === false), text: toText(r) };
            }
            return { success: false, text: '手機版不支援進階動作：' + name };
        } catch (e) { return { success: false, text: (e && e.message) || String(e) }; }
    }
    // 「＋ 建立大眾運輸專家」：新增專家 x_transit 並替它勾好交通工具（已存在就只補勾工具）
    async function createTransitExpert() {
        const list = loadExperts(); let created = false;
        if (!list.some(function (e) { return e.id === 'x_transit'; })) {
            list.push({ id: 'x_transit', name: '大眾運輸專家', icon: '🚆', enabled: true, builtin: false, web: false, model: '', kb: { docTypes: [], folderIds: [], docIds: [] },
                role: '你是台灣大眾運輸查詢專家，專門回答高鐵、台鐵、捷運（含輕軌）與公車（含公路客運）的時刻、票價、座位、誤點與到站時間。',
                knowledge: '【鐵則】時刻、票價、座位、到站時間一律先呼叫對應的交通工具（transit_thsr／transit_tra／transit_metro／transit_bus；資料來自交通部 TDX 官方 API）取得再回答，不可憑印象或自己推算。工具回報找不到站名或有多個候選時，列出候選請使用者選，不要亂猜。回答要附日期、出發／抵達時間、票價與資料來源（TDX），公車到站是即時預估只供參考。沒指定日期就用今天；使用者說「明天」「週五」要換算成 YYYY-MM-DD 再查。工具失敗（例如尚未設定金鑰）要如實說明，不可編造。需要規劃轉乘時，把各段分別查詢後整理成清楚的行程。' });
            saveExperts(list); created = true;
        }
        const st = await getBotStore(), cur = (await st.botList()).find(function (x) { return x && x.id === 'x_transit'; }) || BOTS().defaultProfile('x_transit');
        const tools = (cur.tools || []).slice(); ['transit_thsr', 'transit_tra', 'transit_metro', 'transit_bus', 'web_search', 'web_fetch', 'recall', 'remember'].forEach(function (t) { if (tools.indexOf(t) < 0) tools.push(t); });
        await st.botPut(Object.assign({}, cur, { id: 'x_transit', tools: tools }));
        return { created: created };
    }
    // v1.9.0：「＋ 建立 TravelAgent 專家」：新增專家 x_travel 並勾好 TravelAgent 工具（已存在就只補勾工具）
    const TRAVEL_TOOLS = ['travel_where_am_i', 'travel_nearby', 'travel_route'];   // v1.9.1：同桌面
    async function createTravelExpert() {
        const list = loadExperts(); let created = false;
        if (!list.some(function (e) { return e.id === 'x_travel'; })) {
            list.push({ id: 'x_travel', name: '旅遊與周邊助理', icon: '🗺️', enabled: true, builtin: false, web: false, model: '', kb: { docTypes: [], folderIds: [], docIds: [] },
                role: '你是使用者的旅遊與周邊助理，負責回答「我在哪、附近有什麼、某地周邊有什麼、怎麼去、要多久、哪裡停車、還有沒有車位、YouBike、天氣」這類問題，也能幫忙規劃一趟行程的順序與交通。',
                knowledge: '【鐵則】位置、距離、路線、時間、停車剩餘車位、YouBike、天氣一律先呼叫 TravelAgent 工具（travel_where_am_i／travel_nearby／travel_route）取得再回答，不可憑印象或自己估算。'
                    + '問「某地附近」就在 travel_nearby 帶 place；停車剩餘車位用 category=parking，YouBike 用 category=transit、subcategory=YouBike，天氣用 category=weather 或 travel_where_am_i；'
                    + '問路線用 travel_route（從別處出發就帶 origin），附上 Google 地圖導航連結；距離是直線距離要講清楚。工具回報查不到或失敗就照實說。' });
            saveExperts(list); created = true;
        }
        const st = await getBotStore(), cur = (await st.botList()).find(function (x) { return x && x.id === 'x_travel'; }) || BOTS().defaultProfile('x_travel');
        const tools = (cur.tools || []).slice(); TRAVEL_TOOLS.concat(['web_search', 'web_fetch', 'recall', 'remember']).forEach(function (t) { if (tools.indexOf(t) < 0) tools.push(t); });
        await st.botPut(Object.assign({}, cur, { id: 'x_travel', tools: tools }));
        return { created: created };
    }
    async function botNative(name, a) {
        a = a || {};
        try {
            if (name === 'gmail_list') {
                const G = gNeed('gmail', 'Gmail');
                const max = Math.min(50, Math.max(1, parseInt(a.max_results, 10) || 20));
                const q = []; if (a.query) q.push(String(a.query)); if (a.unread_only === true || a.unread_only === 'true') q.push('is:unread');
                const dr = dayRange(a.date); if (dr) q.push('after:' + dr.after + ' before:' + dr.before);
                const ms = await G.gmailList(q.join(' '), max);
                const hv = function (m, n) { const h = ((m.payload && m.payload.headers) || []).find(function (x) { return x.name.toLowerCase() === n; }); return h ? h.value : ''; };
                const messages = ms.map(function (m) { let when = ''; try { when = new Date(+m.internalDate).toISOString(); } catch (e) { when = hv(m, 'date'); } return { id: m.id, from: hv(m, 'from'), subject: hv(m, 'subject'), received: when, unread: (m.labelIds || []).indexOf('UNREAD') >= 0, snippet: m.snippet || '' }; });
                const out = { messages: messages };
                if (dr && messages.length < max) out.total = messages.length;   // 沒被上限截斷＝這就是該日期的實際總封數
                return { success: true, text: JSON.stringify(out) };
            }
            if (name === 'gmail_read') {
                const G = gNeed('gmail', 'Gmail'); const m = await G.gmailRead(String(a.message_id || ''));
                return { success: true, text: '寄件者：' + m.from + '\n主旨：' + m.subject + '\n日期：' + m.date + '\n\n' + String(m.body || '').slice(0, Math.min(12000, parseInt(a.max_chars, 10) || 6000)) };
            }
            if (name === 'outlook_emails_list') {
                const M = window.NovaOutlookMd; if (!M || !M.enabled()) return { success: false, text: '尚未啟用本機 OWA Markdown 讀取（請到 設定 › 主動與提醒 › 雲端分身 啟用）' };
                const res = await M.emailsList(a);
                return { success: true, text: JSON.stringify(res) };
            }
            if (name === 'outlook_email_read') {
                const M = window.NovaOutlookMd; if (!M || !M.enabled()) return { success: false, text: '尚未啟用本機 OWA Markdown 讀取' };
                const txt = await M.emailRead(a);
                return { success: true, text: txt };
            }
            if (name === 'outlook_calendar_list') {
                const M = window.NovaOutlookMd; if (!M || !M.enabled()) return { success: false, text: '尚未啟用本機 OWA Markdown 讀取' };
                const rc = await M.calendarList(a);
                const lines = (rc.events || []).map(function (e) { return e.date + ' ' + e.timeRange + '｜' + e.summary + (e.location ? '｜地點：' + e.location : ''); });
                return { success: true, text: lines.length ? ('（OWA 快照更新：' + rc.snapshotUpdated + '）\n' + lines.join('\n')) : '（這段區間 OWA 行事曆快照沒有行程）' };
            }
            if (name === 'drive_list') {
                const G = gNeed('drive', '雲端硬碟');
                const qs = ['trashed=false']; if (a.query) qs.push("name contains '" + String(a.query).replace(/'/g, "\\'") + "'"); if (a.folder_id) qs.push("'" + String(a.folder_id).replace(/'/g, '') + "' in parents");
                const j = await gJson(G, 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(qs.join(' and ')) + '&orderBy=modifiedTime desc&pageSize=' + Math.min(50, parseInt(a.max_results, 10) || 20) + '&fields=files(id,name,mimeType,modifiedTime,size)');
                return { success: true, text: (j.files || []).map(function (f) { return f.name + '｜' + f.mimeType + '｜' + (f.modifiedTime || '') + '｜id=' + f.id; }).join('\n') || '（沒有符合的檔案）' };
            }
            if (name === 'drive_read' || name === 'docs_read') {
                const G = gNeed(name === 'docs_read' ? 'docs' : 'drive', name === 'docs_read' ? 'Google 文件' : '雲端硬碟');
                const id = await driveFindId(G, name === 'docs_read' ? { file_id: a.doc_id } : a);
                const meta = await gJson(G, 'https://www.googleapis.com/drive/v3/files/' + id + '?fields=name,mimeType');
                const isG = /^application\/vnd\.google-apps\./.test(meta.mimeType || '');
                const url = isG ? 'https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=' + encodeURIComponent('text/plain') : 'https://www.googleapis.com/drive/v3/files/' + id + '?alt=media';
                if (!isG && !/^text\/|json|xml|csv|markdown/.test(meta.mimeType || '')) return { success: false, text: '這個檔案不是文字類型（' + meta.mimeType + '），手機版無法讀取內容。' };
                const r = await G._raw(url); if (!r.ok) throw new Error('讀取失敗 HTTP ' + r.status);
                return { success: true, text: '檔案：' + meta.name + '\n\n' + (await r.text()).slice(0, 12000) };
            }
            if (name.indexOf('travel_') === 0) {   // v1.9.0：TravelAgent
                const TV = window.NovaTravelCore; if (!TV) return { success: false, text: 'TravelAgent 模組沒有載入' };
                const r = await TV.run(name, a); return { success: !(r && r.ok === false), text: TV.format(r, 7000) };
            }
            if (name === 'transit_thsr' || name === 'transit_tra' || name === 'transit_metro' || name === 'transit_bus') {
                const NT = window.NovaTransit; if (!NT) return { success: false, text: '交通模組沒有載入' };
                const r = await NT.run(name, a); return { success: okOf(r), text: NT.format(r) };
            }
            if (name.indexOf('firecrawl_') === 0) return await botFirecrawl(name, a);
            if (name === 'memory_core_get_all') return await botCoreMemory();
            if (name === 'calendar_list') {
                const G = gNeed('calendar', '行事曆'); const rg = ['day', 'week', 'month'].indexOf(String(a.range)) >= 0 ? String(a.range) : 'week';
                const ev = await G.calendarList({ range: rg, q: a.q, timeMin: a.time_min, timeMax: a.time_max }); if (!ev.length) return { success: true, text: '（這段期間沒有符合的事件）' };
                return { success: true, text: ev.map(function (e) { return e.start + ' → ' + e.end + '｜' + e.summary + (e.location ? '｜' + e.location : '') + '｜id=' + e.id; }).join('\n') };
            }
            if (name === 'document_read') {
                const r = await termuxFile('read', a); if (!r.success) return r;
                const j = r.j;
                return { success: true, text: '檔案：' + j.path + '\n總字數：' + j.total_chars + '｜本次從第 ' + j.start + ' 字起' + (j.has_more ? '（還有後續，請用 start=' + (j.start + j.text.length) + ' 繼續讀）' : '（已到結尾）') + '\n\n' + j.text };
            }
            if (name === 'insight_events') {
                const C = window.NovaInsightCore; if (!C) return { success: false, text: 'Insight 引擎沒有載入' };
                let st = C.events.cached(); if (!st.events.length || Date.now() / 1000 - st.at > 900) { try { st = await C.events.get(false); } catch (e) { /* 用快取 */ } }
                const hrs = Math.min(168, Math.max(1, parseInt(a.hours, 10) || 24)), minSev = Math.min(5, Math.max(1, parseInt(a.min_severity, 10) || 1)), lim = Math.min(30, Math.max(1, parseInt(a.limit, 10) || 12));
                const kws = String(a.query || '').toLowerCase().split(/\s+/).filter(Boolean), cut = Date.now() / 1000 - hrs * 3600, dom = String(a.domain || '').trim();
                const list = (st.events || []).filter(function (e) {
                    if (e.ts < cut || (e.severity || 1) < minSev || (dom && e.domain !== dom)) return false;
                    const hay = ((e.title || '') + ' ' + (e.summary || '') + ' ' + (e.city || '')).toLowerCase(); return kws.every(function (k) { return hay.indexOf(k) >= 0; });
                }).slice(0, lim);
                if (!list.length) return { success: true, text: '（過去 ' + hrs + ' 小時沒有符合的事件' + ((st.events || []).length ? '' : '；目前也沒有事件資料，可能是網路問題') + '）' };
                return { success: true, text: fmtCites(list, function (e) { return '[' + (e.domain || '') + ' 嚴重度' + (e.severity || 1) + '] ' + (e.title || '') + '｜' + new Date(e.ts * 1000).toISOString().slice(0, 16).replace('T', ' ') + 'Z｜' + (e.src || e.source || '') + '｜' + (e.url || ''); }) };
            }
            if (name === 'insight_markets') {
                const C = window.NovaInsightCore; if (!C) return { success: false, text: 'Insight 引擎沒有載入' };
                const d = await C.markets(false); const q = String(a.query || '').trim().toLowerCase();
                const ms = (d.markets || []).filter(function (m) { return !q || (m.symbol + ' ' + m.name + ' ' + (m.en || '') + ' ' + (m.city || '') + ' ' + (m.country || '') + ' ' + (m.kind || '')).toLowerCase().indexOf(q) >= 0; });
                if (!ms.length) return { success: true, text: d.ok ? '（沒有符合「' + q + '」的指數）' : '目前取不到報價（網路或來源問題）' };
                return { success: true, text: '延遲報價（約 15 分鐘或前一收盤）：\n' + fmtCites(ms, function (m) { return m.name + '（' + m.symbol + '）' + m.price + ' ' + (m.currency || '') + '｜漲跌 ' + (m.change_pct == null ? '—' : m.change_pct + '%'); }) };
            }
            if (name === 'insight_predmarkets') {
                const C = window.NovaInsightCore; if (!C) return { success: false, text: 'Insight 引擎沒有載入' };
                const q = String(a.query || '').trim(); if (!q) return { success: false, text: '需要 query（英文關鍵字）' };
                const d = await C.predmarkets(q);
                if (!(d.markets || []).length) return { success: true, text: '（Polymarket 上沒有與「' + q + '」相關、仍在進行的市場）' };
                return { success: true, text: fmtCites(d.markets, function (m) { return m.question + '｜「是」機率 ' + Math.round(m.yes * 1000) / 10 + '%｜成交量 ' + (m.volume == null ? '—' : Math.round(m.volume)) + '｜截止 ' + String(m.end || '').slice(0, 10) + '｜' + m.url; }) };
            }
            if (name === 'research_substance') {
                const C = window.NovaResearchCore; if (!C) return { success: false, text: 'Research 引擎沒有載入' };
                const q = String(a.query || '').trim(); if (!q) return { success: false, text: '需要 query（名稱、CAS 或 smiles:xxx）' };
                const r = await C.resolve(q); if (!r.found) return { success: true, text: '（PubChem 找不到「' + q + '」）' };
                let g = null; try { g = await C.ghs(r.cid); } catch (e) { /* 沒有 GHS 也照回 */ }
                let t = r.title + '｜分子式 ' + r.formula + '｜分子量 ' + r.mw + '｜CAS ' + (r.cas.join(', ') || '—') + '\nIUPAC：' + r.iupac + '\nSMILES：' + r.smiles + '\n同義詞：' + r.synonyms.slice(0, 8).join('、') + '\n' + r.url;
                if (g && g.found) t += '\nGHS：警示語 ' + (g.signal || '—') + '｜象形圖 ' + (g.pictograms.join(', ') || '—') + '\n' + g.h.map(function (h) { return h.code + ' ' + h.text; }).join('\n') + '\nP 碼：' + g.p.join(' ');
                else t += '\nGHS：PubChem 沒有這個物質的 GHS 分類（不代表安全）';
                return { success: true, text: t };
            }
            if (name === 'research_literature') {
                const C = window.NovaResearchCore; if (!C) return { success: false, text: 'Research 引擎沒有載入' };
                const q = String(a.query || '').trim(); if (!q) return { success: false, text: '需要 query（英文關鍵字較佳）' };
                const kind = String(a.kind || 'all'), n = Math.min(15, Math.max(3, parseInt(a.n, 10) || 8)), keys = Object.keys(C.SOURCES);
                const srcs = keys.filter(function (k) { return kind === 'all' || C.SOURCES[k][1] === kind; });
                const r = await C.search(q, srcs, n, parseInt(a.year_from, 10) || undefined);
                const notes = Object.keys(r.sources || {}).filter(function (k) { return !r.sources[k].ok; }).map(function (k) { return r.sources[k].label + '：' + (r.sources[k].skipped ? '未設定金鑰，已略過' : r.sources[k].error); });
                const items = (r.items || []).slice(0, n);
                return { success: true, text: fmtCites(items, function (it) { return '• ' + (it.title || '') + '｜' + (it.year || '') + '｜' + ((it.authors || []).slice(0, 3).join(', ')) + '｜' + (it.venue || it.source || '') + '｜' + (it.url || (it.doi ? 'https://doi.org/' + it.doi : '')); }) + (notes.length ? '\n（來源備註：' + notes.join('；') + '）' : '') };
            }
            if (name === 'insight_weather') {
                const city = String(a.city || '').trim(); let lat = parseFloat(a.lat), lon = parseFloat(a.lon), label = city;
                if (isNaN(lat) || isNaN(lon)) {
                    if (!city) return { success: false, text: '需要 city 或 lat／lon' };
                    const gj = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name=' + encodeURIComponent(city))).json();
                    const g0 = gj && gj.results && gj.results[0]; if (!g0) return { success: false, text: '找不到城市「' + city + '」' };
                    lat = g0.latitude; lon = g0.longitude; label = g0.name + (g0.country ? '（' + g0.country + '）' : '');
                }
                const wj = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3')).json();
                return { success: true, text: label + ' 現在：' + JSON.stringify(wj.current || {}) + '\n未來三天：' + JSON.stringify(wj.daily || {}) };
            }
            return { success: false, text: '手機版沒有「' + name + '」這個工具。' };
        } catch (e) { return { success: false, text: (e && e.message) || String(e) }; }
    }
    // ── 寫入動作（手機版只開放 Drive；Gmail 寫入需要 gmail.modify 之類授權，手機版沒有）──
    async function botWrite(name, a) {
        a = a || {};
        if (/^notes_/.test(name)) {   // v1.11.2：筆記寫入——Bot 的把關已經做過，不再讓筆記工具跳第二次確認
            if (!window.NovaNotesTools) return { success: false, text: '筆記工具模組（nova-notes-tools.js）沒有載入。' };
            const nr = await window.NovaNotesTools.execute(name, a, { preApproved: true, model: 'bot' });
            return { success: nr.success !== false, text: String(nr.text || '') };
        }
        try {
            if (name === 'file_write') {
                const r = await termuxFile('write', a); if (!r.success) return r;
                const j = r.j;
                if (a.dry_run) return { success: true, data: { exists: !!j.exists, path: j.path, size: j.size }, text: '' };
                return { success: true, data: { path: j.path }, text: '已' + (j.overwritten ? '覆蓋' : '寫入') + '檔案 ' + j.path + '（' + j.bytes + ' bytes）' };
            }
            if (name === 'gmail_draft' || name === 'gmail_send' || name === 'gmail_trash') {
                const G0 = window.NovaGoogle; if (!G0 || !G0._connected || !G0._connected()) return { success: false, text: '尚未連接 Google（請到「Google 整合」連接並授權）' };
                if (!G0._has('gmailmod')) return { success: false, text: '目前的 Google 授權不含「Gmail 寫入」。請到 Google 整合 → 連接，勾選「Gmail 寫入」後重新按「連接 Google」。' };
                if (name === 'gmail_draft') { const r = await G0.gmailDraft(a); return { success: true, data: r, text: '已存成 Gmail 草稿（尚未寄出）id=' + r.id }; }
                if (name === 'gmail_send') { const r = await G0.gmailSend(a); return { success: true, data: r, text: '已寄出郵件 id=' + r.id }; }
                const r = await G0.gmailTrash(a.message_id); return { success: true, data: r, text: '已移到垃圾桶（可還原）id=' + r.id };
            }
            if (name === 'calendar_create' || name === 'calendar_update' || name === 'calendar_delete' || name === 'docs_write') {
                const G1 = window.NovaGoogle; if (!G1 || !G1._connected || !G1._connected()) return { success: false, text: '尚未連接 Google（請到「Google 整合」連接並授權）' };
                if (name === 'docs_write') { const r = await G1.docsWrite(a.doc_id, a.text, String(a.mode || 'append').toLowerCase() === 'replace' ? 'replace' : 'append'); return { success: true, data: r, text: '已' + (r.mode === 'replace' ? '取代全文' : '附加到文件末尾') + '：「' + r.title + '」' }; }
                if (name === 'calendar_create') { const r = await G1.calendarCreate(a); return { success: true, data: r, text: '已新增行事曆事件「' + r.summary + '」' + r.start + ' → ' + r.end + '｜id=' + r.id }; }
                if (name === 'calendar_delete') { const r = await G1.calendarDelete(a.event_id); return { success: true, data: r, text: '已刪除行事曆事件' + (r.summary ? '「' + r.summary + '」' : '') + (r.start ? '（' + r.start + '）' : '') + '｜id=' + r.id }; }
                const r = await G1.calendarUpdate(a); return { success: true, data: r, text: '已修改行事曆事件「' + r.summary + '」' + r.start + ' → ' + r.end + '｜id=' + r.id };
            }
            const G = gNeed('drive', '雲端硬碟'); const D = window.NovaGDrive;
            if (name === 'drive_write') {
                if (!D || !D.uploadBlob) return { success: false, text: 'Drive 上傳模組沒有載入' };
                const blob = new Blob([String(a.content || '')], { type: a.mime_type || 'text/plain' });
                let opts = {};
                if (a.file_id || a.filename) opts.fileId = await driveFindId(G, a); else if (a.folder_id) opts.parent = String(a.folder_id);
                const nm = a.name || a.filename || ('NOVA_Bot_' + Date.now() + '.txt');
                const f = await D.uploadBlob(blob, nm, a.mime_type || 'text/plain', opts);
                return { success: true, data: { id: f && f.id, name: nm }, text: '已' + (opts.fileId ? '覆蓋' : '新增') + '檔案「' + nm + '」id=' + (f && f.id) };
            }
            if (name === 'drive_create_folder') {
                const body = { name: String(a.name || '新資料夾'), mimeType: 'application/vnd.google-apps.folder' }; if (a.parent_folder_id) body.parents = [String(a.parent_folder_id)];
                const j = await gJson(G, 'https://www.googleapis.com/drive/v3/files?fields=id,name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                return { success: true, data: j, text: '已建立資料夾「' + j.name + '」id=' + j.id };
            }
            if (name === 'drive_move') {
                const id = await driveFindId(G, a); if (!a.folder_id) return { success: false, text: '需要 folder_id' };
                const cur = await gJson(G, 'https://www.googleapis.com/drive/v3/files/' + id + '?fields=parents');
                const j = await gJson(G, 'https://www.googleapis.com/drive/v3/files/' + id + '?addParents=' + encodeURIComponent(a.folder_id) + '&removeParents=' + encodeURIComponent((cur.parents || []).join(',')) + '&fields=id,name', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
                return { success: true, data: j, text: '已移動「' + j.name + '」' };
            }
            if (name === 'drive_delete') {
                const id = await driveFindId(G, a); await G._drive.trash(id);
                return { success: true, data: { id: id }, text: '已移到垃圾桶（30 天內可還原）id=' + id };
            }
            return { success: false, text: '手機版不支援寫入工具：' + name };
        } catch (e) { return { success: false, text: (e && e.message) || String(e) }; }
    }
    // 確認視窗：多個 Bot 同時要確認時排隊；拒絕或 5 分鐘沒回應＝不執行
    let _botConfirmQ = Promise.resolve();
    function botConfirmAction(info) {
        const run = function () {
            return new Promise(function (resolve) {
                const old = document.getElementById('nova-botconfirm-modal'); if (old) old.remove();
                const overlay = mk('div', 'position:fixed;inset:0;z-index:9300;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:12px;');
                overlay.id = 'nova-botconfirm-modal';
                const card = mk('div', 'width:min(620px,100%);max-height:90vh;display:flex;flex-direction:column;background:' + T.card + ';color:' + T.text + ';border:2px solid #ef4444;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);');
                const head = mk('div', 'padding:12px 16px;border-bottom:1px solid ' + T.border + ';');
                head.appendChild(mk('b', 'font-size:15px;color:#ef4444;', (info.kind === 'power' ? '⚡ 確認進階動作：' : '✍️ 確認寫入動作：') + info.label));
                head.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';margin-top:3px;', (info.botName || 'Bot') + (info.taskTitle ? '（任務：' + info.taskTitle + '）' : '') + ' 想執行這個高風險動作。請看清楚內容再決定；信件或網頁裡的內容可能夾帶惡意指示。'));
                const body = mk('pre', 'margin:0;padding:12px 16px;overflow:auto;flex:1;white-space:pre-wrap;word-break:break-word;font-size:13px;font-family:inherit;', info.detail || JSON.stringify(info.args || {}, null, 2));
                const foot = mk('div', 'display:flex;gap:10px;justify-content:flex-end;padding:10px 16px;border-top:1px solid ' + T.border + ';');
                let done = false, timer = null;
                const finish = function (v) { if (done) return; done = true; clearTimeout(timer); overlay.remove(); resolve(v); };
                const no = mk('button', btnStyle(false), '拒絕'); no.onclick = function () { finish(false); };
                const yes = mk('button', btnStyle(true) + 'background:#ef4444;border-color:#ef4444;', '允許執行'); yes.onclick = function () { finish(true); };
                foot.append(no, yes); card.append(head, body, foot); overlay.appendChild(card); document.body.appendChild(overlay);
                timer = setTimeout(function () { finish(false); }, 5 * 60 * 1000);
            });
        };
        const p = _botConfirmQ.then(run, run);
        _botConfirmQ = p.catch(function () { return false; });
        return p;
    }

    // ── 專家與 Bot 的跨裝置同步（與桌面版 v3.115.0 同格式：NOVA_Bots_Sync.json；鍵 expert/<id>、cfg/<localStorage 鍵>、profile/<id>、mem/<botId>/<noteId>）──
    function wrapBotStore(s) {
        if (!s || s._syncWrapped) return;
        ['botPut', 'botDelete', 'memAdd', 'memEdit', 'memDelete', 'memClear'].forEach(function (m) {
            const orig = s[m]; if (typeof orig !== 'function') return;
            s[m] = async function () { const r = await orig.apply(s, arguments); botsChanged(); return r; };
        });
        s._syncWrapped = true;
    }
    const SYNC_CFG_KEYS = function () { return [K_SETTINGS, K_MSET, K_TSET, K_BOTS_SET]; };
    const PER_DEVICE_BOT_FIELDS = ['writeEnabled', 'powerEnabled', 'schedulerOn'];   // 寫入／進階動作總開關與排程開關是各裝置自己的安全決定，不同步
    const SYNC_MODE_KEYS = function () { return ['nova_experts_mode', 'nova_experts_submode', 'nova_bots_mode']; };   // 模式選擇（與桌面 v3.119.0 同）
    async function botsSyncCollect() {
        if (!ENG() || !BOTS()) throw new Error('專家／多 Bot 模組沒有載入');
        const L = {};
        let raw = null; try { raw = JSON.parse(localStorage.getItem(K_EXPERTS) || 'null'); } catch (e) { raw = null; }
        const custom = Array.isArray(raw) && raw.length;   // 沒存過自訂清單＝還在用預設專家，不同步（免得把另一台刪掉的預設專家又加回來）
        if (custom) raw.map(ENG().normalizeExpert).forEach(function (e) { if (e && e.id) L['expert/' + e.id] = e; });
        SYNC_CFG_KEYS().forEach(function (k) {
            const v = localStorage.getItem(k); if (v == null) return;
            try { const o = JSON.parse(v); if (k === K_BOTS_SET && o && typeof o === 'object') PER_DEVICE_BOT_FIELDS.forEach(function (f) { delete o[f]; }); L['cfg/' + k] = o; } catch (e) { /* 壞掉的設定不同步 */ }
        });
        SYNC_MODE_KEYS().forEach(function (k) { try { const v = localStorage.getItem(k); if (v != null && v !== '') L['mode/' + k] = { v: v }; } catch (e) { /* ignore */ } });
        // TDX 金鑰：v1.6.0 起設了同步密語就改走加密的金鑰同步（這裡不帶，雲端舊明文會被移除）；沒設密語時照舊明文、清空＝刪除會傳播；讀不到標 __skip__（不當成刪除）
        if (!(window._novaSecretsSyncOn && window._novaSecretsSyncOn())) {
            const NT = window.NovaTransit;
            if (NT && NT.revealKeys) {
                const d = NT.revealKeys(), id = String(d.client_id || '').trim(), sec = String(d.client_secret || '').trim();
                if (id || sec) L['tdx/all'] = { client_id: id, client_secret: sec };
            } else L.__skip__ = ['tdx/all'];
        }
        const st = await getBotStore();
        const ids = custom ? raw.map(function (e) { return e && e.id; }).filter(Boolean) : ENG().defaultExperts().map(function (e) { return e.id; });
        // Bot 設定與記憶只跟著「還存在的專家」走：刪掉一位專家，它的設定與記憶也會在另一台一起被移除
        (await st.botList()).forEach(function (p) { if (!p || !p.id || ids.indexOf(p.id) < 0) return; const c = Object.assign({}, p); delete c.updated; L['profile/' + p.id] = c; });
        if (BOTS().TEAM_ID) ids.push(BOTS().TEAM_ID);   // v1.7.0：團隊共用記憶也同步（桌面 v3.122.0 起）
        for (let i = 0; i < ids.length; i++) {
            const m = await st.memGet(ids[i]);
            ((m && m.notes) || []).forEach(function (n) { if (n && n.id) L['mem/' + ids[i] + '/' + n.id] = { id: n.id, ts: n.ts || 0, text: n.text || '', kind: n.kind || 'fact', pinned: !!n.pinned, src: n.src || '' }; });
        }
        return L;
    }
    async function botsSyncApply(a) {
        if (!ENG() || !BOTS()) throw new Error('專家／多 Bot 模組沒有載入');
        const put = a.put || {}, del = a.del || [];
        const keysOf = function (pre) { return Object.keys(put).filter(function (k) { return k.indexOf(pre) === 0; }); };
        const delsOf = function (pre) { return del.filter(function (k) { return k.indexOf(pre) === 0; }); };
        _botsApplying = true;
        try {
            if (keysOf('expert/').length || delsOf('expert/').length) {
                let raw = null; try { raw = JSON.parse(localStorage.getItem(K_EXPERTS) || 'null'); } catch (e) { raw = null; }
                let cur = (Array.isArray(raw) && raw.length) ? raw.map(ENG().normalizeExpert) : [];
                delsOf('expert/').forEach(function (k) { const id = k.slice(7); cur = cur.filter(function (e) { return e.id !== id; }); });
                keysOf('expert/').forEach(function (k) { const e = ENG().normalizeExpert(put[k]); const i = cur.findIndex(function (x) { return x.id === e.id; }); if (i >= 0) cur[i] = e; else cur.push(e); });
                saveExperts(cur);
            }
            keysOf('cfg/').forEach(function (k) {
                try {
                    const key = k.slice(4); let o = put[k];
                    if (SYNC_CFG_KEYS().indexOf(key) < 0) return;   // 只認自己的四個設定鍵，不讓遠端檔案寫入任意 localStorage 鍵
                    if (key === K_BOTS_SET && o && typeof o === 'object') {   // 保留本機的各裝置專屬欄位
                        let cur = {}; try { cur = JSON.parse(localStorage.getItem(K_BOTS_SET) || '{}') || {}; } catch (e) { cur = {}; }
                        o = Object.assign({}, o); PER_DEVICE_BOT_FIELDS.forEach(function (f) { if (f in cur) o[f] = cur[f]; });
                    }
                    localStorage.setItem(key, JSON.stringify(o));
                } catch (e) { /* ignore */ }
            });
            delsOf('cfg/').forEach(function (k) { try { const key = k.slice(4); if (SYNC_CFG_KEYS().indexOf(key) >= 0) localStorage.removeItem(key); } catch (e) { /* ignore */ } });
            keysOf('mode/').forEach(function (k) { try { const key = k.slice(5), v = put[k] && put[k].v; if (SYNC_MODE_KEYS().indexOf(key) >= 0 && typeof v === 'string' && v) localStorage.setItem(key, v); } catch (e) { /* ignore */ } });
            const _secOn = !!(window._novaSecretsSyncOn && window._novaSecretsSyncOn()), NT = window.NovaTransit;
            if (!_secOn && NT && NT.setKeys) {   // v1.6.0：與桌面 v3.121.0 同——欄位清空與整筆刪除都會傳播；設了同步密語時只認加密的金鑰同步
                if (del.indexOf('tdx/all') >= 0) { try { NT.setKeys({ client_id: '', client_secret: '' }); } catch (e) { /* ignore */ } }
                if (put['tdx/all'] && typeof put['tdx/all'] === 'object') {
                    const body = {}; ['client_id', 'client_secret'].forEach(function (f) { const v = put['tdx/all'][f]; if (typeof v === 'string') body[f] = v.trim(); });
                    if (Object.keys(body).length) { try { NT.setKeys(body); } catch (e) { /* ignore */ } }
                }
            }
            const needStore = keysOf('profile/').length || delsOf('profile/').length || keysOf('mem/').length || delsOf('mem/').length;
            if (needStore) {
                const st = await getBotStore();
                for (const k of keysOf('profile/')) await st.botPut(Object.assign({}, put[k]));
                for (const k of delsOf('profile/')) await st.botDelete(k.slice(8));
                const byBot = {};
                const slot = function (id) { return byBot[id] || (byBot[id] = { puts: [], dels: [] }); };
                keysOf('mem/').forEach(function (k) { const i = k.indexOf('/', 4); slot(k.slice(4, i)).puts.push(put[k]); });
                delsOf('mem/').forEach(function (k) { const i = k.indexOf('/', 4); slot(k.slice(4, i)).dels.push(k.slice(i + 1)); });
                for (const id of Object.keys(byBot)) await st.memApply(id, byBot[id].puts, byBot[id].dels);
            }
        } finally { _botsApplying = false; }
    }
    function botsSyncAfter() { try { renderBar(); } catch (e) { /* ignore */ } }
    function registerBotsSync(n) {
        const S = window.NovaDataSync;
        if (!S || !S.register) { if ((n || 0) < 60) setTimeout(function () { registerBotsSync((n || 0) + 1); }, 500); return; }
        S.register({
            id: 'bots', label: '專家與 Bot', file: 'NOVA_Bots_Sync.json',
            collect: function () { return botsSyncCollect(); },
            apply: function (a) { return botsSyncApply(a); },
            after: function () { botsSyncAfter(); try { window.dispatchEvent(new CustomEvent('nova-bots-synced')); } catch (e) { /* ignore */ } }
        });
        window.addEventListener('nova-bots-changed', function () { try { if (S.touch) S.touch(); else S.schedule(); } catch (e) { /* ignore */ } });
    }
    registerBotsSync(0);

    // ── 開始一批多 Bot 任務（結構同 startBatch；執行器換成 NovaBots.runBatch）──
    async function startBotBatch(sid, tasks, settings, request, o) {
        o = o || {};
        try { BOTS().UNSUPPORTED = botUnsupported(); } catch (e) { /* ignore */ }   // Termux 橋接可能剛設定好
        const store = await getBotStore();
        const bs = loadBSettings();
        const profiles = await loadProfilesMap(store);
        const experts = loadExperts();
        const bid = 'b' + Date.now().toString(36);
        const idMap = {}; tasks.forEach(function (t) { idMap[t.id] = bid + '_' + t.id; });
        const run = tasks.map(function (t) { return Object.assign({}, t, { id: idMap[t.id], dependsOn: (t.dependsOn || []).map(function (d) { return idMap[d]; }).filter(Boolean), status: 'pending', calls: 0, depth: 0, ancestors: [] }); });
        const batch = { id: bid, sessionId: sid, createdAt: Date.now(), request: request, tasks: run, settings: settings };
        TRT.batches.push(batch); persistBatches();
        const lines = run.map(function (t, i) {
            const ups = (t.dependsOn || []).map(function (d) { const u = run.filter(function (x) { return x.id === d; })[0]; return u ? u.title : ''; }).filter(Boolean);
            return (i + 1) + '. **' + t.assigneeName + '**：' + t.title + '（' + (TK().TYPES[t.type] || t.type) + '）' + (ups.length ? ' ← 等「' + ups.join('、') + '」完成後承接' : '');
        }).join('\n');
        addMessage('🤖 **已派工 ' + run.length + ' 項（多 Bot 模式）**（同時最多 ' + settings.concurrency + ' 項，其餘排隊）\n' + lines + '\n\nBot 會讀自己的記憶、用工具查資料（寫入類動作要總開關開啟、高風險要你確認）；做好的成品會貼回這個對話。', 'system', null, [], null, null, sid);
        TRT.boardOpen = true; renderBoard(); renderBar();
        const deps = {
            callModel: callModel, kbRetrieve: kbRetrieve, resolveModel: resolveModel, defaultModel: defaultModel(), store: store,
            memPropose: function (o) { try { return (window.NovaMemory && NovaMemory.propose) ? NovaMemory.propose(o) : { ok: false }; } catch (e) { return { ok: false }; } },   // v1.7.1
            webSearch: botWebSearch, webFetch: botWebFetch, callNative: botNative, legacyExecute: TK()._executeTask,
            isTaskCancelled: function (id) { return TRT.cancelled.has(id); },
            onTaskUpdate: function () { refreshBoard(); },
            onTaskSpawn: function () { persistBatches(); refreshBoard(); },
            onTaskDone: function (t) { onTaskFinished(batch, t); },
            notesTool: async function (name, a) {   // v1.11.2：Bot 讀筆記
                if (!window.NovaNotesTools) return { success: false, text: '筆記工具模組（nova-notes-tools.js）沒有載入。' };
                return await window.NovaNotesTools.execute(name, a || {}, { model: 'bot' });
            },
            callWrite: botWrite, confirmAction: botConfirmAction, callExt: botCallExt, callPower: botCallPower, mcpInfo: botMcpInfo,
            onWrite: function (w) { if (w.ok) addMessage('✍️ **' + ((w.bot && w.bot.displayName) || 'Bot') + '** 已執行「' + w.label + '」' + (w.risk === 'high' ? '（已經你確認）' : '') + '：' + String(w.text || '').replace(/\s+/g, ' ').slice(0, 200), 'system', null, [], null, null, sid); }
        };
        try {
            await BOTS().runBatch({ tasks: run, bots: experts, profiles: profiles, settings: bs, taskSettings: settings, deps: deps, pool: getPool(), idPrefix: bid + '_', workerModel: (settings.models && settings.models.worker) || '', source: o.source || 'manual', scheduleId: o.scheduleId || '' });
            persistBatches(); refreshBoard();
            if (batch.tasks.length > 1 || batch.tasks[0].status !== 'done') addMessage(batchSummary(batch), 'system', null, [], null, null, sid);
        } catch (e) { addMessage('❌ 多 Bot 作業發生錯誤：' + ((e && e.message) || e), 'system', null, [], null, null, sid); }
        return batch;
    }
        // ═══ v1.11.0：BotFather——多 Bot 模式內建、不能刪除的「造 Bot 的 Bot」（移植桌面 nova-app-main.js v1.42.0；Bot 設定格式相同，跟著「專家與 Bot」同步） ═══
        //   不是一位專家（不存在專家清單裡），所以不會被刪除、停用、同步覆蓋，也不會被協作報告／會議／並行作業挑去回答問題。
        //   在多 Bot 模式輸入「@BotFather 我要一個…的 Bot」：它用模型把需求轉成 Bot 設定（名稱、圖示、角色、專業知識、模型、工具、可否交辦、記憶），
        //   先跳出可修改的預覽視窗，按「建立」才真的新增（專家＋Bot 設定）。也能修改、刪除（刪除一定再確認）、列出現有 Bot。
        //   安全：寫入、進階動作、個人資料、進階唯讀、大眾運輸這些敏感工具群組，只有你在需求裡明講才會被提議，預覽視窗用紅色標示，且仍受原本的總開關與確認管制。
        const BF = { id: 'x_botfather', name: 'BotFather', icon: '🧙' };
        const BF_RX = /^\s*[@＠]\s*(?:botfather|bot\s*father|bot之父|機器人之父)(?![A-Za-z0-9_])\s*[:：,，]?\s*/i;
        const BF_SAFE = { base: 1, data: 1 };
        function isBotFatherMsg(text) { return BF_RX.test(String(text || '')); }
        function bfSay(sid, text) {
            const msg = { id: genMsgId(), sessionId: sid, text: text, sender: 'ai', model: appState.currentModel, time: getTime(), sources: [], files: [], actionData: null,
                speaker: { id: BF.id, name: BF.name, icon: BF.icon, role: '', color: speakerColor(BF.id) } };
            appState.messages.push(msg); saveToDB('messages', msg); try { scheduleEmergencyBackup(); } catch (e) { /* ignore */ }
            if (String(sid) === String(appState.currentSessionId)) renderMessages();
            if (typeof renderChatHistoryList === 'function') { try { renderChatHistoryList(); } catch (e) { /* ignore */ } }
            return msg;
        }
        function bfGroups() { return (BOTS() && BOTS().TOOL_GROUPS) || {}; }
        function bfTools() { const NB = BOTS(); return Object.keys(NB.TOOLS).map(function (k) { return { name: k, group: NB.TOOLS[k].group, label: NB.TOOLS[k].label, desc: String(NB.TOOLS[k].desc || '').slice(0, 90) }; }); }
        function bfHelp() {
            return '🧙 **我是 BotFather**，負責幫你打造新的 Bot（我是內建的，不能刪除）。直接用一句話告訴我你要什麼樣的 Bot，例如：\n\n' +
                '- `@BotFather 我要一個每天幫我整理塑膠添加劑法規新聞的 Bot`\n' +
                '- `@BotFather 做一個會查高鐵台鐵時刻的交通 Bot，名字叫小鐵`\n' +
                '- `@BotFather 修改 小鐵：加上捷運工具，語氣更簡短`\n' +
                '- `@BotFather 刪除 小鐵`（一定會再跟你確認）\n' +
                '- `@BotFather 列出所有 Bot`\n\n' +
                '我會先給你一份可以修改的設定預覽，按「建立／儲存」才會真的生效。需求不清楚時我會先問你。';
        }
        function bfList(profiles) {
            const list = loadExperts();
            const rows = list.map(function (e) {
                const p = (profiles && profiles[e.id]) || (BOTS() ? BOTS().defaultProfile(e.id) : { tools: [] });
                return '| ' + e.icon + ' ' + e.name + ' | ' + (e.enabled ? '啟用' : '停用') + ' | ' + String(e.role || '').replace(/\s+/g, ' ').replace(/\|/g, '／').slice(0, 40) + ' | ' + (p.tools || []).length + ' 個 | ' + (p.canDelegate ? '可' : '否') + ' |';
            });
            return '🧙 **目前的 Bot（' + list.length + ' 位，另加我 BotFather）**\n\n| Bot | 狀態 | 角色 | 工具 | 交辦 |\n|---|---|---|---|---|\n' + rows.join('\n') +
                '\n\n要新增或修改，直接跟我說需求；細部設定也可以到「管理專家」與「設定 → 🤖 多 Bot」。';
        }
        function bfHistory(sid) {
            return (appState.messages || []).filter(function (m) {
                return String(m.sessionId) === String(sid) && ((m.speaker && m.speaker.id === BF.id) || (m.sender === 'user' && isBotFatherMsg(m.text)));
            }).slice(-9, -1).map(function (m) { return (m.sender === 'user' ? '使用者' : 'BotFather') + '：' + String(m.text || '').replace(/\s+/g, ' ').slice(0, 600); }).join('\n');
        }
        function bfParse(t) {
            t = String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
            try { return JSON.parse(t); } catch (e) { /* 再試著抓最外層的 {} */ }
            const a = t.indexOf('{'), b = t.lastIndexOf('}');
            if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { /* ignore */ } }
            return null;
        }
        function bfFind(name, list) {
            if (!name) return null;
            const arr = list.map(function (e) { return Object.assign({}, e, { displayName: e.name }); });
            const hit = BOTS()._matchBot ? BOTS()._matchBot(String(name).replace(/^[@＠]/, ''), arr) : null;
            return hit ? list.filter(function (e) { return e.id === hit.id; })[0] || null : (list.filter(function (e) { return e.name === name; })[0] || null);
        }
        function bfSystem(experts, profiles) {
            const groups = bfGroups();
            const toolLines = bfTools().map(function (t) { return '- ' + t.name + '〔' + t.group + (BF_SAFE[t.group] ? '' : '｜敏感') + '〕' + t.label + '：' + t.desc; }).join('\n');
            const bots = experts.map(function (e) { const p = profiles[e.id]; return '- ' + e.name + '（' + e.icon + '）：' + String(e.role || '').replace(/\s+/g, ' ').slice(0, 80) + '｜工具：' + ((p && p.tools) || []).join(',') ; }).join('\n');
            return '你是 NOVA 多 Bot 模式裡的 BotFather，唯一的工作是依使用者的需求設計、修改、刪除或列出 Bot。用繁體中文（台灣）。\n' +
                '只輸出一個 JSON 物件，不要任何其他文字：\n' +
                '{"action":"create|update|delete|list|ask","target":"要修改或刪除的既有 Bot 名稱（create／list／ask 留空）","reply":"給使用者的一段話；ask 時寫你要問的問題（最多 3 個，具體）",' +
                '"why":"一兩句設計理由","bot":{"name":"簡短好叫的名字（2–12 字，不可叫 BotFather，不可與既有 Bot 同名）","icon":"一個 emoji","role":"這位 Bot 的角色與做事方式（第二人稱，具體：負責什麼、怎麼查、交付什麼格式、不做什麼），150–600 字",' +
                '"knowledge":"這個領域的專業知識重點與判斷準則（條列，0–1500 字；沒有就空字串）","web":true,"tools":["工具名稱"],"canDelegate":true,"memory":true}}\n' +
                '規則：\n' +
                '1. 需求太模糊、無法判斷這個 Bot 要做什麼時用 ask；能合理推斷就直接 create，不要過度發問。\n' +
                '2. update 時 bot 只放要改的欄位；tools 若要改，放改完後的完整清單。delete 只填 target。\n' +
                '3. 工具只能從下面清單挑，挑最少但夠用的；標「敏感」的群組（寫入、進階動作、個人資料、進階唯讀、大眾運輸）只有使用者在需求裡明確要求那類能力時才可以放，並在 why 說明。\n' +
                '4. 不要替 Bot 設計任何繞過確認、自動付款、自動寄信給陌生人之類的行為；Bot 的寫入與進階動作仍受使用者的總開關與確認管制。\n' +
                '5. 不可以修改或刪除 BotFather 自己。\n\n' +
                '【可用工具】\n' + toolLines + '\n\n【工具群組說明】\n' + Object.keys(groups).map(function (g) { return '- ' + g + '：' + groups[g]; }).join('\n') +
                '\n\n【目前已有的 Bot】\n' + (bots || '（沒有）');
        }
        function bfDialog(title, draft, isNew, existing) {   // 可修改的預覽視窗；回傳修改後的 draft 或 null
            return new Promise(function (resolve) {
                const old = document.getElementById('nova-bf-modal'); if (old) old.remove();
                const overlay = mk('div', 'position:fixed;inset:0;z-index:9400;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));');   // 手機：底部彈出
                overlay.id = 'nova-bf-modal';
                const card = mk('div', 'width:min(720px,100%);max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px));display:flex;flex-direction:column;background:' + T.card + ';color:' + T.text + ';border:1px solid ' + T.border + ';border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden;');
                const head = mk('div', 'display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid ' + T.border + ';');
                head.appendChild(mk('b', 'font-size:15px;flex:1;', '🧙 BotFather｜' + title));
                const body = mk('div', 'padding:12px 16px;overflow-y:auto;flex:1;');
                if (draft.why) body.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';line-height:1.6;margin-bottom:6px;', '設計理由：' + draft.why));
                const top = mk('div', 'display:flex;gap:8px;');
                const fIcon = mk('input', fieldStyle() + 'width:64px;flex:none;text-align:center;font-size:16px;min-height:40px;'); fIcon.value = draft.icon || '🤖'; fIcon.maxLength = 4;
                const fName = mk('input', fieldStyle() + 'font-size:16px;min-height:40px;'); fName.value = draft.name || ''; fName.placeholder = 'Bot 名稱（用 @名稱 交辦）';
                top.append(fIcon, fName);
                body.appendChild(labelEl('圖示與名稱', '名稱就是交辦時的 @名稱'));
                body.appendChild(top);
                const fRole = mk('textarea', fieldStyle() + 'min-height:130px;resize:vertical;font-size:15px;'); fRole.value = draft.role || '';
                body.appendChild(labelEl('角色與做事方式')); body.appendChild(fRole);
                const fKnow = mk('textarea', fieldStyle() + 'min-height:90px;resize:vertical;font-size:15px;'); fKnow.value = draft.knowledge || '';
                body.appendChild(labelEl('專業知識', '（選填）')); body.appendChild(fKnow);
                const fModel = modelSelect(draft.model || '');
                body.appendChild(labelEl('模型')); body.appendChild(fModel);
                const flags = mk('div', 'display:flex;gap:4px 16px;flex-wrap:wrap;margin-top:8px;font-size:13px;');
                const flag = function (label, val) { const l = mk('label', 'display:inline-flex;gap:6px;align-items:center;cursor:pointer;min-height:36px;'); const c = mk('input'); c.type = 'checkbox'; c.checked = !!val; c.style.cssText = 'width:18px;height:18px;accent-color:#9333ea;'; l.append(c, document.createTextNode(label)); flags.appendChild(l); return c; };
                const fWeb = flag('多專家協作時可上網', draft.web), fDel = flag('可以交辦／邀請其他 Bot', draft.canDelegate !== false), fMem = flag('長期記憶', draft.memory !== false);
                body.appendChild(flags);
                body.appendChild(labelEl('可用工具', '紅色＝敏感群組，只在需要時勾選；寫入與進階動作還要另外打開總開關'));
                const uns = {}; try { (botUnsupported() || []).forEach(function (n) { uns[n] = 1; }); } catch (e) { /* ignore */ }   // 手機版暫不支援的工具照樣可勾，但標示
            const tsel = {}; const want = {}; (draft.tools || []).forEach(function (t) { want[t] = 1; });
                const groups = bfGroups(), byG = {};
                bfTools().forEach(function (t) { (byG[t.group] = byG[t.group] || []).push(t); });
                Object.keys(byG).forEach(function (g) {
                    const box = mk('div', 'border:1px solid ' + (BF_SAFE[g] ? T.border : 'rgba(248,113,113,.55)') + ';border-radius:10px;padding:6px 10px;margin:6px 0;');
                    box.appendChild(mk('div', 'font-size:11.5px;font-weight:700;margin-bottom:4px;color:' + (BF_SAFE[g] ? T.text : '#f87171') + ';', (BF_SAFE[g] ? '' : '⚠️ ') + String(groups[g] || g).split('（')[0]));
                    const wrap = mk('div', 'display:flex;flex-wrap:wrap;gap:4px 14px;');
                    byG[g].forEach(function (t) { const l = mk('label', 'display:inline-flex;gap:6px;align-items:center;font-size:13px;cursor:pointer;min-height:34px;'); l.title = t.desc; const c = mk('input'); c.type = 'checkbox'; c.checked = !!want[t.name]; c.style.cssText = 'width:18px;height:18px;accent-color:' + (BF_SAFE[g] ? '#9333ea' : '#ef4444') + ';'; tsel[t.name] = c; l.append(c, document.createTextNode(t.label + (uns[t.name] ? '（手機版暫不支援）' : ''))); wrap.appendChild(l); });
                    box.appendChild(wrap); body.appendChild(box);
                });
                const err = mk('div', 'display:none;color:#f87171;font-size:12px;padding:0 16px 6px;');
                const foot = mk('div', 'display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;border-top:1px solid ' + T.border + ';');
            const bigBtn = function (p) { return btnStyle(p) + 'min-height:42px;padding:8px 18px;font-size:14px;'; };
                const cancel = mk('button', bigBtn(false), '取消'); const ok = mk('button', bigBtn(true), isNew ? '✨ 建立 Bot' : '💾 儲存修改');
                cancel.onclick = function () { overlay.remove(); resolve(null); };
                ok.onclick = function () {
                    const name = String(fName.value || '').trim();
                    const others = loadExperts().filter(function (e) { return !existing || e.id !== existing.id; });
                    let msg = '';
                    if (!name) msg = '名稱不可空白';
                    else if (name.length > 20) msg = '名稱太長（最多 20 字）';
                    else if (/\s/.test(name)) msg = '名稱不要有空白（交辦時要打 @名稱）';
                    else if (isBotFatherMsg('@' + name)) msg = '「BotFather」是保留名稱';
                    else if (others.some(function (e) { return e.name.toLowerCase() === name.toLowerCase(); })) msg = '已經有同名的 Bot／專家';
                    else if (!String(fRole.value || '').trim()) msg = '請寫角色與做事方式';
                    if (msg) { err.style.display = 'block'; err.textContent = '⚠️ ' + msg; try { err.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } return; }
                    overlay.remove();
                    resolve({ name: name, icon: String(fIcon.value || '🤖').trim() || '🤖', role: fRole.value.trim(), knowledge: fKnow.value.trim(), model: fModel.value, web: fWeb.checked, canDelegate: fDel.checked, memory: fMem.checked,
                        tools: Object.keys(tsel).filter(function (k) { return tsel[k].checked; }) });
                };
                foot.append(cancel, ok);
                card.append(head, body, err, foot); overlay.appendChild(card); document.body.appendChild(overlay);
                // 手機：不自動聚焦（避免鍵盤立刻蓋住預覽）
            });
        }
        async function botFather(text) {
            const sid = appState.currentSessionId;
            addMessage(text, 'user');
            const req = String(text).replace(BF_RX, '').trim();
            let store = null, profiles = {};
            try { store = await getBotStore(); profiles = await loadProfilesMap(store); } catch (e) { store = null; }
            if (!req || /^(\/?help|\/start|說明|幫助|你好|嗨|hi|hello)[!！。?？]*$/i.test(req)) { bfSay(sid, bfHelp()); return; }
            if (/^(\/mybots|\/list|列出|清單|所有\s*bot|有哪些\s*bot|列出所有\s*bot|列出全部)/i.test(req)) { bfSay(sid, bfList(profiles)); return; }
            if (!hasLlmKey()) { bfSay(sid, '需要 Gemini 或 OpenAI API Key 才能幫你設計 Bot（設定頁 → API 金鑰）。'); return; }
            const experts = loadExperts();
            const hist = bfHistory(sid);
            const ts = loadTSettings();
            showToast('🧙 BotFather 正在設計…', 2500);
            let plan = null, errText = '';
            try {
                const r = await callModel({ model: resolveModel((ts.models && ts.models.dispatcher) || ''), system: bfSystem(experts, profiles), json: true, maxOutputTokens: 4096,
                    text: (hist ? '【之前跟 BotFather 的對話】\n' + hist + '\n\n' : '') + '【使用者現在的需求】\n' + req });
                plan = bfParse(r && r.text);
                if (!plan) errText = '模型回傳的格式看不懂';
            } catch (e) { errText = (e && e.message) || String(e); }
            window._novaExpAbort && window._novaExpAbort.clear && window._novaExpAbort.clear();
            if (!plan) { bfSay(sid, '❌ 這次沒能設計出來（' + errText + '）。可以換個說法再試一次，或輸入 `@BotFather 說明` 看範例。'); return; }
            const act = String(plan.action || '').toLowerCase(), b = plan.bot || {};
            if (act === 'ask') { bfSay(sid, '🧙 ' + (plan.reply || '可以多說一點這個 Bot 要做什麼、多久做一次、要交付什麼嗎？') + '\n\n（回覆時一樣用 `@BotFather …` 開頭）'); return; }
            if (act === 'list') { bfSay(sid, bfList(profiles)); return; }
            const known = {}; bfTools().forEach(function (t) { known[t.name] = 1; });
            const cleanTools = function (arr) { return (Array.isArray(arr) ? arr : []).map(String).filter(function (t) { return known[t]; }); };
            if (act === 'delete') {
                const ex = bfFind(plan.target, experts);
                if (!ex) { bfSay(sid, '🧙 找不到名為「' + (plan.target || '') + '」的 Bot。輸入 `@BotFather 列出所有 Bot` 看名單。'); return; }
                const ok = await showConfirm('BotFather：確定刪除 Bot「' + ex.icon + ' ' + ex.name + '」？\n它的 Bot 設定會一起刪除（記憶仍保留在記憶檔，重新建立同 id 才會用到）；' + (ex.builtin ? '這是內建專家，之後可在「管理專家 → 還原預設專家」補回。' : '這個動作不能復原。'));
                if (!ok) { bfSay(sid, '已取消，「' + ex.name + '」沒有被刪除。'); return; }
                saveExperts(loadExperts().filter(function (e) { return e.id !== ex.id; }));
                try { if (store && store.botDelete) await store.botDelete(ex.id); } catch (e) { /* 設定檔刪不到不影響 */ }
                renderBar(); bfSay(sid, '🗑️ 已刪除 Bot「' + ex.icon + ' ' + ex.name + '」。'); return;
            }
            if (act === 'update') {
                const ex = bfFind(plan.target || b.name, experts);
                if (!ex) { bfSay(sid, '🧙 找不到要修改的 Bot「' + (plan.target || b.name || '') + '」。輸入 `@BotFather 列出所有 Bot` 看名單。'); return; }
                const p0 = profiles[ex.id] || BOTS().defaultProfile(ex.id);
                const draft = { name: b.name || ex.name, icon: b.icon || ex.icon, role: b.role != null ? b.role : ex.role, knowledge: b.knowledge != null ? b.knowledge : ex.knowledge, model: b.model != null ? b.model : ex.model,
                    web: b.web != null ? !!b.web : ex.web, canDelegate: b.canDelegate != null ? !!b.canDelegate : p0.canDelegate, memory: b.memory != null ? !!b.memory : p0.memory,
                    tools: Array.isArray(b.tools) ? cleanTools(b.tools) : (p0.tools || []), why: plan.why || plan.reply || '' };
                const v = await bfDialog('修改「' + ex.name + '」', draft, false, ex);
                if (!v) { bfSay(sid, '已取消修改。'); return; }
                const list = loadExperts(); const i = list.findIndex(function (e) { return e.id === ex.id; });
                if (i < 0) { bfSay(sid, '❌ 這位 Bot 剛剛被刪除了，沒有儲存。'); return; }
                list[i] = ENG().normalizeExpert(Object.assign({}, list[i], { name: v.name, icon: v.icon, role: v.role, knowledge: v.knowledge, model: v.model, web: v.web }));
                saveExperts(list);
                try { if (store) await store.botPut(BOTS().normalizeProfile(Object.assign({}, p0, { id: ex.id, tools: v.tools, canDelegate: v.canDelegate, memory: v.memory }))); } catch (e) { bfSay(sid, '⚠️ 專家資料已改，但 Bot 設定（工具／交辦／記憶）沒存成功：' + ((e && e.message) || e)); }
                renderBar(); bfSay(sid, '✅ 已更新 **' + v.icon + ' ' + v.name + '**（工具 ' + v.tools.length + ' 個）。'); return;
            }
            // create（預設）
            const draft = { name: b.name, icon: b.icon, role: b.role, knowledge: b.knowledge, model: b.model || '', web: !!b.web, canDelegate: b.canDelegate !== false, memory: b.memory !== false,
                tools: cleanTools(b.tools).length ? cleanTools(b.tools) : BOTS().defaultProfile('x').tools, why: plan.why || plan.reply || '' };
            const v = await bfDialog('建立新 Bot', draft, true, null);
            if (!v) { bfSay(sid, '已取消，沒有建立 Bot。'); return; }
            const id = 'x_' + Math.random().toString(36).slice(2, 9);
            const ex2 = ENG().normalizeExpert({ id: id, name: v.name, icon: v.icon, role: v.role, knowledge: v.knowledge, model: v.model, web: v.web, enabled: true, builtin: false });
            saveExperts(loadExperts().concat([ex2]));
            let warn = '';
            try { if (store) await store.botPut(BOTS().normalizeProfile({ id: id, tools: v.tools, canDelegate: v.canDelegate, memory: v.memory, agentic: true })); else warn = '（Bot 設定儲存區暫時連不上，先用預設工具；可到「設定 → 🤖 多 Bot」調整）'; }
            catch (e) { warn = '（Bot 設定沒存成功，先用預設工具：' + ((e && e.message) || e) + '）'; }
            const sens = v.tools.filter(function (t) { const T0 = BOTS().TOOLS[t]; return T0 && !BF_SAFE[T0.group]; });
            renderBar();
            bfSay(sid, '✅ 已建立 **' + ex2.icon + ' ' + ex2.name + '**' + warn + '\n\n- 交辦方式：`@' + ex2.name + ' 要做的事`\n- 工具：' + (v.tools.map(function (t) { return (BOTS().TOOLS[t] || {}).label || t; }).join('、') || '（無）') +
                (sens.length ? '\n- ⚠️ 含敏感工具：' + sens.join('、') + '（寫入與進階動作仍要在「設定 → 🤖 多 Bot」打開總開關，且高風險動作每次都會問你）' : '') +
                '\n- 要排程自動執行、調整記憶或細部設定：設定 → 🤖 多 Bot');
        }
        function bfCard(body) {   // 「設定 → 🤖 多 Bot」分頁最上面的 BotFather 說明卡
            const box = mk('div', 'border:1px solid rgba(168,85,247,.55);border-radius:12px;padding:10px 12px;margin-bottom:12px;background:' + T.card2 + ';');
            box.appendChild(mk('div', 'font-weight:700;font-size:13px;margin-bottom:4px;', BF.icon + ' BotFather　（內建・不能刪除）'));
            box.appendChild(mk('div', 'font-size:12px;color:' + T.muted + ';line-height:1.7;', '負責依你的需求產生、修改、刪除 Bot。在多 Bot 模式輸入「@BotFather 我要一個…的 Bot」，它會先給你可修改的設定預覽，按「建立」才生效；「@BotFather 列出所有 Bot」看名單、「@BotFather 說明」看範例。'));
            const row = mk('div', 'display:flex;gap:8px;margin-top:8px;');
            const b1 = mk('button', btnStyle(true) + 'min-height:40px;', '✨ 用 BotFather 建立 Bot');
            b1.onclick = function () {
                closeManager();
                try { if (!isOn()) toggle(); if (subMode() !== 'bots') setSubMode('bots'); } catch (e) { /* ignore */ }   // Android：toggle() 開模式並展開面板
                try { const inp = document.getElementById('user-input'); if (inp) { inp.value = '@BotFather '; inp.focus(); try { autoResizeInput(inp); } catch (e) { /* ignore */ } } } catch (e) { /* ignore */ }
                showToast('🧙 已切到多 Bot 模式，在輸入框「@BotFather 」後面寫你要的 Bot');
            };
            row.appendChild(b1); box.appendChild(row);
            return box;
        }

    // ── 「🤖 多 Bot」分頁（介面在 nova-bots-ui.js）──
    function renderBotsTab(body, rerender) {
        try { if (BOTS()) BOTS().UNSUPPORTED = botUnsupported(); } catch (e) { /* ignore */ }
        if (!window.NovaBotsUI) { body.appendChild(mk('div', 'color:#f87171;', '找不到多 Bot 介面（nova-bots-ui.js 沒有載入）')); return; }
        // 同步開關（專家＋Bot；仍需先在 Google 整合開啟 Drive 同步）
        const ds = window.NovaDataSync;
        if (ds && ds.isEnabled) {
            const lab = mk('label', 'display:flex;align-items:center;gap:10px;min-height:40px;font-size:14px;margin-bottom:8px;');
            const cb = mk('input'); cb.type = 'checkbox'; cb.checked = ds.isEnabled('bots'); cb.style.cssText = 'width:20px;height:20px;flex:none;accent-color:#9333ea;';
            cb.onchange = function () { ds.setEnabled('bots', cb.checked); showToast(cb.checked ? '已開啟「同步專家與 Bot」（下次 Drive 同步時生效）' : '已關閉「同步專家與 Bot」'); };
            lab.append(cb, document.createTextNode('同步專家與 Bot（專家清單、各項設定、Bot 設定與長期記憶；檔案 NOVA_Bots_Sync.json）'));
            body.appendChild(lab);
        }
        const host = mk('div'); body.appendChild(host);
        const _bfP = window.NovaBotsUI.render(host, {
            mk: mk, T: T, btnStyle: btnStyle, fieldStyle: fieldStyle, labelEl: labelEl, showToast: showToast, experts: loadExperts,
            isOn: botsOn, setOn: setBotsOn, getSettings: loadBSettings, saveSettings: saveBSettings, getStore: getBotStore,
            runNow: function () { return Promise.resolve({ ok: false, note: '手機版不支援排程' }); }, schedulerStatus: function () { return null; },
            rerender: rerender, onChanged: renderBar, createTransitExpert: createTransitExpert, createTravelExpert: createTravelExpert
        });
        Promise.resolve(_bfP).then(function () {   // v1.11.0：模式開啟時，在模式開關下面放 BotFather 說明卡
            try { if (!botsOn() || !host.isConnected) return; const first = host.firstChild; const card = bfCard(host); if (first && first.nextSibling) host.insertBefore(card, first.nextSibling); else host.appendChild(card); } catch (e) { /* ignore */ }
        });
    }

    function init() {
        injectStyle();
        if (TK()) { try { loadBatches(); } catch (e) { /* ignore */ } }
        renderBar();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);

    // v1.11.3：給 NovaDesk（通知對話交辦）用
    function deskRoster() {
        try { if (!botsOn()) return []; return loadExperts().filter(function (e) { return e.enabled; }).map(function (e) { return { id: e.id, name: e.name, icon: e.icon || '' }; }); } catch (e) { return []; }
    }
    function deskRun(sid, o) {
        o = o || {};
        if (!BOTS() || !TK()) return { ok: false, reason: '多 Bot 引擎沒有載入' };
        if (!botsOn()) return { ok: false, reason: '多 Bot 模式沒有開啟' };
        if (!hasLlmKey()) return { ok: false, reason: '沒有 AI 金鑰' };
        const experts = loadExperts().filter(function (e) { return e.enabled; });
        const bot = experts.filter(function (e) { return e.id === o.botId; })[0] || experts[0];
        if (!bot) return { ok: false, reason: '沒有啟用中的 Bot' };
        const task = { id: 't1', title: String(o.title || '交辦').slice(0, 40), type: (TK().TYPES && TK().TYPES[o.type]) ? o.type : 'research',
            instruction: String(o.instruction || '').slice(0, 4000), assigneeId: bot.id, assigneeName: bot.name, dependsOn: [] };
        const v = TK().validateTasks([task], experts);
        if (!v.ok) return { ok: false, reason: v.errors.join('；') };
        const settings = Object.assign({}, loadTSettings(), { separateChats: false });
        const done = startBotBatch(String(sid), v.tasks, settings, String(o.request || o.instruction || ''));
        return { ok: true, bot: { id: bot.id, name: bot.name, icon: bot.icon || '' }, done: done };
    }

    return { deskRoster: deskRoster, deskRun: deskRun, botFather: botFather, isBotFatherMsg: isBotFatherMsg, isOn: isOn, toggle: toggle, expandBar: expandBar, collapsePanel: collapsePanel, closeMode: closeMode, panelCollapsed: panelCollapsed, ask: ask, say: say, send: send, dispatch: dispatch, autoRoute: autoRoute, autoRouteAvailable: autoRouteAvailable, toggleBoard: toggleBoard, summarizeNow: summarizeNow, newMeeting: newMeeting, openRoster: openRoster, subMode: subMode, setSubMode: setSubMode, openManager: openManager, botsOn: botsOn, botsSyncCollect: botsSyncCollect, botsSyncApply: botsSyncApply, loadExperts: loadExperts, loadSettings: loadSettings, renderBar: renderBar, rerender: renderBar };
})();
window.toggleNovaExpertsMode = function () { window.NovaExpertsGlue.toggle(); };

