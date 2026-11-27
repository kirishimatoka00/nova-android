/* ═══════════════════════════════════════════════════════════
   nova-fusion.js — Nova Fusion（綜合模型）【NOVA Android 版】（跟 index.html 放同一個資料夾 www/）
   目前版本：Android v1.1.0
   最後更新：2026-11-27

   版本紀錄：
   Android v1.1.0（App v2.6.160，2026-11-27）- 跟上桌面 nova-fusion.js v1.1.0（desktop-patch v3.150.0；僅 www，不需重新打包原生）：
            ① 新增第五種模式「對抗審查」：依專長挑一個成員回答 → 「審查模型」只看問題與回答逐條挑錯（沒問題回 NO_ISSUES；審查不搜尋、不帶附檔）
               → 有問題交回原回答者修正。費用約單一模型的 2～3 倍，比平行綜合省。審查或修正失敗都退回第一份回答。設定頁多「審查模型」，統計表多「負責審查」。
               私密對話（Android ②）：審查模型也只從 Grok 成員裡挑（criticId 改用 allowed()）；只有一個 Grok 成員時沒有第二個模型可審查，直接用第一份回答。
            ② 使用者按停止或用 /btw 插話時（nova-app-main.js v1.5.19 遞增 window._novaStopSeq），各模式不再換下一個模型、也不再做綜合／審查／修正，
               直接以「使用者已手動停止」結束。手機原本沒有停止鈕；v1.5.19 起只有 /btw 會觸發（並真的中斷進行中的連線）。
            Android v1.0.0 的差異（預設「分派」、私密對話只用 Grok、手機版設定介面）全部保留。【只用假模型測過，未在真機與真實金鑰上實測】
   Android v1.0.0（App v2.6.159，2026-11-25）- 以桌面 nova-fusion.js v1.0.0 為底移植（搭配 nova-app-main.js v1.5.18、nova-settings-ui.js v1.4.0、nova-jev-ui.js v1.3.0、index.html v2.6.159；
            僅 www，不需重新打包原生）。判斷、分派、平行綜合、搶答、統計的邏輯與桌面相同，手機版的差異：
            ① 預設模式改成「分派」（每題只呼叫一個模型；行動網路下平行綜合／搶答的費用與流量是 N 倍）。設定過的照舊。
            ② 私密對話（NovaPrivate.isCurrent()）只用 Grok 成員：組成清單、主控、綜合、工具呼叫模型一律只取 Grok；清單裡沒有 Grok 成員但有 Grok 金鑰時，
               改用 novaPrivGrokModel()（私密對話的 Grok 型號）單獨回答；沒有 Grok 金鑰就直接報錯，不退回別家。Jev 在私密對話本來就關閉，
               所以專長／難度一律用關鍵字規則，也不做 Jev 驗證（符合「私密對話的語意判斷只用 Grok」）。
            ③ 設定介面改成手機版的樣式（設定 › 模型與金鑰 › ⚛ Nova Fusion，容器 #nova-fusion-box 在 #tab-fusion 裡）；桌面的 ns-row／ns-switch／ns-input 等類別手機沒有，改用行內樣式。
            ④ 「Jev 驗證」需要在 設定 › Agent 與自主任務 › 快速判斷 打開「Nova Fusion 分派」（Jev 的 route 用途；nova-jev-ui.js v1.3.0 起手機才有這個開關）。
            ⑤ 只有生圖意圖時「清單沒有 Gemini／Grok 成員就改用 Gemini」這條退路在私密對話不走。
            【誠實限制】只在電腦上用假的 fetchAIResponse／假的 Jev 測過四種模式、私密對話限制、附檔過濾與失敗退回，沒有用真實金鑰在手機上實測；
              App 切到背景時 WebView 可能被暫停，平行綜合等待中的呼叫會逾時，綜合失敗會退回第一份草稿。
   ── 以下為桌面版 nova-fusion.js 的版本紀錄 ──
   v1.1.0 - 新增第五種模式「對抗審查」（搭配 index.html desktop-patch v3.150.0；引擎不用重新打包）：
            ① 回答：跟「分派」一樣依專長挑一個成員回答（失敗就換下一個）。
            ② 挑錯：「審查模型」只看問題與回答，逐條列出事實／計算／邏輯／程式 bug／漏答／沒根據的說法；沒問題就回 NO_ISSUES。
               審查時不搜尋、不帶附檔。審查模型可在設定指定；沒指定就自動挑「跟回答者不同家」的成員（優先專長是推理或程式）。
            ③ 修正：有問題時交回原本的回答者，依審查意見修正（審查者自己錯了就保留原內容）；沒問題就直接用第一份回答。
            費用約為單一模型的 2～3 倍，比平行綜合省。審查失敗或修正失敗都會退回第一份回答，不會讓整題失敗。
            回覆註記多「→ 審查：○○（N 項，已修正）／（沒有問題）」；統計表多「負責審查」欄；設定頁多「審查模型」。
            「自動」模式的行為不變（一般題分派、複雜題平行綜合）。
            另：使用者按「停止」或用 /btw 插話時（nova-app-main.js v1.34.0 遞增 window._novaStopSeq），各模式不再換下一個模型、也不再做綜合／審查／修正，
            直接以「使用者已手動停止」結束（原本會把停止當成該模型失敗，繼續呼叫下一個）。
   v1.0.0 - 新檔（搭配 index.html desktop-patch v3.147.0、nova-app-main.js v1.31.0；引擎不用重新打包）。
            【是什麼】主模型選單多一個「Nova Fusion」：不是新的模型，而是由這裡決定每一題要問「組成清單」裡的哪幾個模型、怎麼合併。
              清單可以放所有能用的文字模型（Gemini／Grok／OpenAI／DeepSeek 各子模型＋Groq、Cohere、Local API），
              清單來源＝novaModelMasterList()（所以「啟用的模型」停用的不會出現在可選項），沒填金鑰的會標「缺金鑰」並自動略過。
            【四種模式】
              自動：Jev 判斷難度——一般題走「分派」，複雜題走「平行綜合」；Jev 沒開就用關鍵字規則（判斷不出複雜度時一律分派）。
              分派：每題挑一個最適合的成員（依成員的「專長」：通用／程式／推理／即時資訊／寫作／看圖；Jev 判斷，沒開就用關鍵字），
                    開「Jev 驗證」時回答被判定不合格會自動升級成平行綜合（第一份回答當其中一份草稿，不浪費）。
              平行綜合：同時問最多 N 個成員（預設 3），再由「綜合模型」整合成一份（Mixture-of-Agents 做法）。
              搶答：同時問最多 N 個成員，取第一個成功的回答（其他還在跑的會跑完但結果丟掉，費用照算）。
            【怎麼呼叫】每個成員都是呼叫原本的 fetchAIResponse(同一段 prompt, 真正的供應者, 原本的 options＋子模型覆寫)，
              所以記憶、知識庫、短期對話、系統提示、搜尋開關、附檔都跟單一模型時完全一樣；子模型用 options 覆寫
              （geminiModelOverride／grokModelOverride／gptModelOverride／deepseekModelOverride），不改全域選單，平行呼叫不會互相干擾。
            【不走 Fusion 的呼叫】只有「主聊天送出的那一次」（options.rawUserText 有內容）才做分派／綜合；
              自主任務規劃、摘要、翻譯（口譯）、各種內部工具呼叫一律交給「主控模型」單獨回答（主控失敗就依序換下一個成員），避免費用倍增。
              生圖意圖交給清單裡第一個 Gemini（沒有就 Grok）成員；附檔有音訊只用 Gemini 成員、有一般文件只用 Gemini／DeepSeek 成員。
              原生 Function Calling（MCP／NOVA 工具）由 nova-app-main.js 交給 toolModel()（清單裡第一個可用的 Gemini 或 Grok）。
            【設定】設定 › 模型與金鑰 › Nova Fusion（#nova-fusion-box）：模式、組成清單（加入／移除／上下移／啟用／專長）、主控模型、綜合模型、
              平行綜合最多幾個、單一成員逾時、Jev 驗證、回覆下方註記用了哪些模型；下方有各模型的使用統計與最近一次的過程。
              存在 localStorage：nova_fusion_cfg（設定）、nova_fusion_stats（統計）——完整備份的 lsAll 會一併備份。
            對外：window.NovaFusion = { version, respond, toolModel, getConfig, saveConfig, catalog, usable, renderSettings, stats, lastTrace, _t }。
            【誠實限制】在沙盒用假的 fetchAIResponse／假的 Jev 跑過四種模式、附檔過濾、失敗退回與設定介面；沒有用真實金鑰在你的 exe 上實測。
              平行綜合與搶答的費用約為單一模型的 N＋1 倍與 N 倍。綜合模型等全部草稿回來才開始寫，等待時間＝最慢的成員＋綜合那一次。
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var VERSION = '1.1.0';
  var CFG_KEY = 'nova_fusion_cfg', STATS_KEY = 'nova_fusion_stats';

  var ROLES = [
    ['general', '通用'], ['code', '程式'], ['reasoning', '推理／數學'], ['realtime', '即時資訊'], ['creative', '寫作／創意'], ['vision', '看圖／文件']
  ];
  var ROLE_CRITERIA = {
    general: '一般問答、說明、整理、閒聊等，不特別偏向下面任何一類',
    code: '寫程式、讀程式、除錯、指令稿、正規表示式、資料庫查詢、技術設定',
    reasoning: '數學、計算、邏輯推理、證明、多步驟分析、規劃與比較取捨',
    realtime: '需要最新或即時資訊：新聞、今天／最近發生的事、價格、匯率、社群熱門話題',
    creative: '寫文章、文案、故事、詩、標題、改寫潤飾、信件或貼文',
    vision: '主要是看附上的圖片、截圖或文件並回答問題'
  };
  var MODES = [
    ['auto', '自動（一般題分派、複雜題平行綜合）'],
    ['route', '分派（每題一個最適合的模型）'],
    ['moa', '平行綜合（多個模型同時回答，再整合）'],
    ['race', '搶答（同時問，取最快的回答）'],
    ['review', '對抗審查（一個回答、另一個挑錯，再修正）']   // ★ v1.1.0
  ];
  var EXTRA = [
    { id: 'groq', label: 'Groq（GPT-OSS 120B）', provider: 'groq' },
    { id: 'cohere', label: 'Cohere', provider: 'cohere' },
    { id: 'local', label: 'Local API（本機伺服器）', provider: 'local' }
  ];
  var PREFERRED = [['gemini-3.8-flash', 'general'], ['deepseek-flash', 'code'], ['grok-4.6', 'realtime'], ['gpt-6-luna', 'reasoning'],
    ['gemini-3.6-flash', 'general'], ['deepseek-v4-pro', 'reasoning'], ['grok-4.7', 'realtime']];

  /* ── 小工具 ── */
  function now() { return Date.now(); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } }
  function st() { try { return (typeof appState !== 'undefined' && appState) ? appState : (window.appState || null); } catch (e) { return window.appState || null; } }
  function short(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…（後略）' : s; }
  function uid() { return 'm' + Math.random().toString(36).slice(2, 9); }
  function roleName(r) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i][0] === r) return ROLES[i][1]; return '通用'; }
  function modeName(m) { for (var i = 0; i < MODES.length; i++) if (MODES[i][0] === m) return MODES[i][1].replace(/（.*$/, ''); return m; }

  /* ── 模型目錄 ── */
  function providerOf(id) {
    id = String(id || '');
    if (/^gemini-/.test(id)) return 'gemini';
    if (/^grok-/.test(id)) return 'grok';
    if (/^gpt-/.test(id)) return 'gpt';
    if (/^deepseek-/.test(id)) return 'deepseek';
    if (id === 'groq' || id === 'cohere' || id === 'local') return id;
    return '';
  }
  function isTextModel(id) { return !/image|imagen|imagine|nano-banana/i.test(String(id || '')) && !/-multi$/.test(String(id || '')); }
  function catalog() {
    var out = [], seen = {};
    try {
      var list = (typeof window.novaModelMasterList === 'function') ? window.novaModelMasterList() : [];
      list.forEach(function (m) {
        if (!m || !m.value || seen[m.value] || !/:text$/.test(m.group || '') || !isTextModel(m.value)) return;
        seen[m.value] = 1;
        out.push({ id: m.value, label: m.label || m.value, provider: providerOf(m.value) });
      });
    } catch (e) { console.warn('[Fusion] 讀取模型清單失敗', e); }
    EXTRA.forEach(function (x) { if (!seen[x.id]) out.push(x); });
    return out;
  }
  function labelOf(id) {
    var c = catalog();
    for (var i = 0; i < c.length; i++) if (c[i].id === id) return c[i].label;
    return id;
  }
  function hasKey(p) {
    var s = st(), k = (s && s.keys) || {};
    if (p === 'local') return !!lsGet('nova_local_api_url');   // Local API 不一定要金鑰，但要在設定頁存過伺服器網址
    if (p === 'gpt') return !!(k.gpt || k.openai);
    return !!k[p];
  }
  function modelEnabled(id) {
    try { return typeof window.novaModelEnabled !== 'function' || !providerOf(id) || ['groq', 'cohere', 'local'].indexOf(id) >= 0 || window.novaModelEnabled(id); }
    catch (e) { return true; }
  }
  function whyUnusable(id) {
    var p = providerOf(id);
    if (!p) return '不認得的模型';
    if (!hasKey(p)) return p === 'local' ? '未設定 Local API 網址' : '缺金鑰';
    if (!modelEnabled(id)) return '已在「啟用的模型」停用';
    return '';
  }
  function usable(id) { return !whyUnusable(id); }
  // Android ②：私密對話只用 Grok 成員
  function privNow() { try { return !!(window.NovaPrivate && window.NovaPrivate.isCurrent && window.NovaPrivate.isCurrent()); } catch (e) { return false; } }
  function allowed(id) { return usable(id) && (!privNow() || providerOf(id) === 'grok'); }
  function overridesFor(id) {
    var p = providerOf(id), o = {};
    if (p === 'gemini') o.geminiModelOverride = id;
    else if (p === 'grok') o.grokModelOverride = id;
    else if (p === 'gpt') o.gptModelOverride = id;
    else if (p === 'deepseek') o.deepseekModelOverride = id;
    return o;
  }

  /* ── 設定 ── */
  function defaults() {
    return { v: 1, mode: 'route', members: [], driver: '', aggregator: '', critic: '', moaMax: 3, timeoutSec: 90, verify: true, footnote: true };
  }
  function suggestMembers() {
    var out = [], used = {};
    PREFERRED.forEach(function (p) {
      if (out.length >= 4 || used[p[0]] || !usable(p[0])) return;
      var prov = providerOf(p[0]);
      if (out.some(function (m) { return providerOf(m.model) === prov; })) return;   // 每家先放一個
      used[p[0]] = 1; out.push({ id: uid(), model: p[0], role: p[1], on: true });
    });
    if (!out.length) catalog().some(function (c) { if (usable(c.id)) { out.push({ id: uid(), model: c.id, role: 'general', on: true }); return true; } return false; });
    return out;
  }
  function getConfig() {
    var c = defaults(), raw = lsGet(CFG_KEY);
    if (raw) { try { var j = JSON.parse(raw); if (j && typeof j === 'object') Object.keys(c).forEach(function (k) { if (j[k] !== undefined) c[k] = j[k]; }); } catch (e) { /* 壞掉就用預設 */ } }
    if (!Array.isArray(c.members)) c.members = [];
    c.members = c.members.filter(function (m) { return m && m.model; }).map(function (m) {
      return { id: m.id || uid(), model: String(m.model), role: ROLE_CRITERIA[m.role] ? m.role : 'general', on: m.on !== false };
    });
    if (!raw && !c.members.length) c.members = suggestMembers();
    if (!MODES.some(function (m) { return m[0] === c.mode; })) c.mode = 'route';
    c.moaMax = Math.max(2, Math.min(6, parseInt(c.moaMax, 10) || 3));
    c.timeoutSec = Math.max(20, Math.min(600, parseInt(c.timeoutSec, 10) || 90));
    c.verify = c.verify !== false; c.footnote = c.footnote !== false;
    return c;
  }
  function saveConfig(c) { lsSet(CFG_KEY, JSON.stringify(c)); }

  function activeMembers(c) { return (c || getConfig()).members.filter(function (m) { return m.on && allowed(m.model); }); }
  function driverId(c) {
    c = c || getConfig();
    if (c.driver && allowed(c.driver)) return c.driver;
    var a = activeMembers(c);
    return a.length ? a[0].model : '';
  }
  function aggregatorId(c, pool) {
    c = c || getConfig();
    if (c.aggregator && allowed(c.aggregator)) return c.aggregator;
    var d = driverId(c);
    if (d) return d;
    return pool && pool.length ? pool[0] : '';
  }
  // ★ v1.1.0：對抗審查的審查模型——有指定就用；沒指定就挑「跟回答者不同家」的成員（優先專長是推理／程式），再不行就清單裡任何另一個成員
  function criticId(c, pool, answerer) {
    c = c || getConfig();
    if (c.critic && allowed(c.critic) && c.critic !== answerer) return c.critic;   // Android ②
    var a = activeMembers(c), ap = providerOf(answerer);
    var cand = a.filter(function (m) { return m.model !== answerer && pool.indexOf(m.model) >= 0; });
    var pick = cand.filter(function (m) { return providerOf(m.model) !== ap && (m.role === 'reasoning' || m.role === 'code'); })[0]
      || cand.filter(function (m) { return providerOf(m.model) !== ap; })[0] || cand[0]
      || a.filter(function (m) { return m.model !== answerer; })[0];
    return pick ? pick.model : '';
  }
  // 原生 Function Calling 用的模型：清單裡第一個可用的 Gemini／Grok（主控是 Gemini／Grok 就用主控）
  function toolModel() {
    var c = getConfig(), d = driverId(c);
    if (d && /^(gemini|grok)$/.test(providerOf(d))) return { id: d, provider: providerOf(d) };
    var a = activeMembers(c);
    for (var i = 0; i < a.length; i++) { var p = providerOf(a[i].model); if (p === 'gemini' || p === 'grok') return { id: a[i].model, provider: p }; }
    if (privNow() && hasKey('grok')) return { id: (typeof window.novaPrivGrokModel === 'function') ? window.novaPrivGrokModel() : 'grok-4.3', provider: 'grok' };   // Android ②
    return null;
  }

  /* ── 統計 ── */
  var STATS = null, LAST = null, statsT = null;
  function statsLoad() {
    if (STATS) return STATS;
    try { STATS = JSON.parse(lsGet(STATS_KEY) || '{}') || {}; } catch (e) { STATS = {}; }
    if (!STATS.models) STATS.models = {};
    if (!STATS.modes) STATS.modes = {};
    LAST = STATS.last || null;
    return STATS;
  }
  function statsSave() { if (statsT) return; statsT = setTimeout(function () { statsT = null; STATS.last = LAST; lsSet(STATS_KEY, JSON.stringify(STATS)); }, 500); }
  function noteModel(id, ok, ms, extra) {
    var s = statsLoad(), m = s.models[id] || (s.models[id] = { calls: 0, ok: 0, fail: 0, ms: 0, picked: 0, agg: 0 });
    m.calls++; if (ok) { m.ok++; m.ms += ms || 0; } else m.fail++;
    if (extra === 'picked') m.picked++; if (extra === 'agg') m.agg++; if (extra === 'critic') m.critic = (m.critic || 0) + 1;
    statsSave();
  }
  function noteMode(mode) { var s = statsLoad(); s.modes[mode] = (s.modes[mode] || 0) + 1; statsSave(); }

  /* ── 呼叫單一成員 ── */
  function withTimeout(p, ms, name) {
    if (!ms) return p;
    var t;
    return Promise.race([p, new Promise(function (_, rej) { t = setTimeout(function () { rej(new Error(name + ' 超過 ' + Math.round(ms / 1000) + ' 秒沒有回應')); }, ms); })])
      .then(function (v) { clearTimeout(t); return v; }, function (e) { clearTimeout(t); throw e; });
  }
  function normalize(r) {
    if (typeof r === 'string') return { text: r, sources: [] };
    return r && typeof r === 'object' ? r : { text: '', sources: [] };
  }
  function emptyText(t) { t = String(t || '').trim(); return !t || t === '(無回傳文字)' || t === '無回應' || t === '(無文字)'; }
  function stopErr() { var e = new Error('使用者已手動停止'); e.userStop = true; return e; }
  function stopped(options) { return options && options._fusionStopSeq !== undefined && (window._novaStopSeq || 0) !== options._fusionStopSeq; }
  async function callMember(id, userText, options, timeoutMs, extra) {
    if (stopped(options)) throw stopErr();   // ★ v1.1.0：使用者按了停止（或 /btw 插話）→ 不再呼叫下一個模型
    var p = providerOf(id), t0 = now();
    var opts = Object.assign({}, options || {}, overridesFor(id), { _novaFusionInner: true });
    try {
      var r = normalize(await withTimeout(Promise.resolve().then(function () { return window.fetchAIResponse(userText, p, opts); }), timeoutMs, labelOf(id)));
      if (emptyText(r.text) && !r.file) throw new Error('沒有回傳內容');
      var ms = now() - t0;
      noteModel(id, true, ms, extra);
      return { id: id, provider: p, text: String(r.text || ''), sources: Array.isArray(r.sources) ? r.sources : [], file: r.file || null, ms: ms, raw: r };
    } catch (e) {
      if (stopped(options) || /使用者已手動停止/.test(String((e && e.message) || ''))) throw stopErr();
      noteModel(id, false, 0);
      var err = new Error(labelOf(id) + '：' + ((e && e.message) || e));
      err.modelId = id;
      throw err;
    }
  }

  /* ── 判斷：專長與難度 ── */
  var RX = {
    code: /```|程式|代碼|原始碼|code|bug|除錯|debug|函式|function|python|javascript|typescript|java\b|c\+\+|c#|rust|golang|sql|regex|正規表示式|編譯|報錯|錯誤訊息|exception|traceback|stack ?trace|api|json|yaml|powershell|bash|指令稿|腳本/i,
    realtime: /最新|今天|今日|現在|即時|新聞|剛剛|剛發生|本週|這週|這禮拜|本月|股價|匯率|行情|推特|twitter|\bX 上|熱門|趨勢|發生了什麼|最近.{0,6}(消息|事件|動態)|比分|戰況/i,
    reasoning: /證明|推導|計算|算一下|數學|機率|統計|邏輯|推理|為什麼|原因|分析|比較|評估|規劃|策略|演算法|最佳化|方程|微積分/i,
    creative: /寫一篇|寫篇|文案|故事|小說|詩|歌詞|標題|slogan|口號|改寫|潤飾|潤稿|信件|email|e-mail|貼文|講稿|致詞|介紹文/i,
    complex: /分析|比較|評估|規劃|設計|架構|證明|策略|研究|優缺點|利弊|取捨|方案|報告|深入|完整|詳細/i
  };
  function fileKinds(options) {
    var fs = Array.isArray(options.files) ? options.files : (options.files ? [options.files] : (options.file ? [options.file] : []));
    var k = { image: 0, media: 0, doc: 0, any: fs.length };
    fs.forEach(function (f) { var c = f && f.category; if (c === 'image') k.image++; else if (c === 'media') k.media++; else k.doc++; });
    return k;
  }
  function compatible(id, kinds) {
    var p = providerOf(id);
    if (!kinds.any) return true;
    if (kinds.media) return p === 'gemini';
    if (kinds.doc) return p === 'gemini' || p === 'deepseek';
    return p === 'gemini' || p === 'gpt' || p === 'grok' || p === 'deepseek';   // 只有圖片（DeepSeek V4 Pro 會自動改走 OCR）
  }
  function heuristic(raw, kinds) {
    raw = String(raw || '');
    var role = 'general';
    if (kinds.image || kinds.doc) role = 'vision';
    else if (RX.code.test(raw)) role = 'code';
    else if (RX.realtime.test(raw)) role = 'realtime';
    else if (RX.creative.test(raw)) role = 'creative';
    else if (RX.reasoning.test(raw)) role = 'reasoning';
    var len = raw.replace(/\s+/g, '').length;
    var level = len <= 12 ? 'simple' : ((len > 400 || (RX.complex.test(raw) && len > 40)) ? 'complex' : 'standard');
    return { role: role, level: level, by: '規則' };
  }
  function jevOn() { try { return !!(window.NovaJev && window.NovaJev.isActive && window.NovaJev.isActive('route')); } catch (e) { return false; } }
  async function judge(raw, roles, kinds) {
    var h = heuristic(raw, kinds);
    if (!jevOn()) return h;
    var qs = { complexity: { type: 'choice', instructions: '回答這則訊息需要多強的推理與多長的輸出？', criteria: {
      simple: '問候、閒聊、簡短事實問答、翻譯一兩句、單一步驟的小請求', standard: '一般問答、摘要、說明、整理資料、改寫文章等',
      complex: '需要多步推理、嚴謹分析、規劃、程式設計或除錯、長篇專業寫作' } } };
    var uniq = roles.filter(function (r, i) { return roles.indexOf(r) === i; });
    if (uniq.length >= 2) {
      var cr = {}; uniq.forEach(function (r) { cr[r] = ROLE_CRITERIA[r]; });
      qs.role = { type: 'choice', instructions: '這則訊息最需要哪一種能力？', criteria: cr };
    }
    try {
      var r = await window.NovaJev.ask('【使用者訊息】\n' + short(raw, 4000) + (kinds.any ? '\n（附有 ' + kinds.any + ' 個檔案）' : ''), qs, { feature: 'route', timeoutMs: 5000 });
      if (!r || !r.ok) return h;
      var a = r.answers || {}, out = { role: h.role, level: h.level, by: 'Jev' };
      if (a.complexity && a.complexity.choice && (a.complexity.confidence || 0) >= 0.55) out.level = a.complexity.choice;
      if (a.role && a.role.choice && ROLE_CRITERIA[a.role.choice] && (a.role.confidence || 0) >= 0.55) out.role = a.role.choice;
      return out;
    } catch (e) { return h; }
  }
  async function verifyAnswer(raw, text) {
    if (!jevOn()) return null;
    try {
      var r = await window.NovaJev.ask('【使用者問題】\n' + short(raw, 3000) + '\n\n【回答】\n' + short(text, 6000), {
        good: { type: 'noul', instructions: '這份回答直接而且完整地回應了使用者的問題，沒有拒答、答非所問、明顯錯誤或只回一句敷衍的話' }
      }, { feature: 'route', timeoutMs: 6000 });
      if (!r || !r.ok || !r.answers || !r.answers.good) return null;
      var g = r.answers.good, p = typeof g.noul === 'number' ? g.noul : (typeof g.score === 'number' ? g.score : null);
      return p;
    } catch (e) { return null; }
  }

  /* ── 合併 ── */
  function mergeSources(list) {
    var seen = {}, out = [];
    list.forEach(function (r) { (r.sources || []).forEach(function (s) { var u = s && (s.uri || s.url); if (!u || seen[u]) return; seen[u] = 1; out.push(s); }); });
    return out;
  }
  function aggPrompt(userText, drafts) {
    var L = 'ABCDEFGH';
    var body = drafts.map(function (d, i) { return '━━ 草稿 ' + L[i] + ' ━━\n' + short(d.text, 12000); }).join('\n\n');
    return userText + '\n\n'
      + '【Nova Fusion 綜合指示】以下是 ' + drafts.length + ' 份由不同 AI 針對上面這則訊息寫的草稿。請綜合成一份給使用者的最終回答：\n'
      + '1. 取各草稿中正確、有用的內容，互相補足；有矛盾時採用比較可靠、有依據的說法，真的無法判斷就說明不確定的地方。\n'
      + '2. 修正草稿裡的錯誤，去掉重複與廢話；格式、語言、篇幅依照上面原本的要求。\n'
      + '3. 直接回答使用者，不要提到「草稿」「模型」「綜合」或這段指示。\n'
      + '4. 草稿裡如果有以 ``` 開頭的特殊區塊（例如 nova-exec、data_tool、skill_call、drawio、nova-edit、圖表或程式碼），'
      + '同一種動作只保留一份最完整正確的、內容原封不動，不要重複，也不要自己改寫指令內容。\n\n'
      + body;
  }
  function footnote(c, opt, trace) {
    if (!c.footnote || opt.noChatDecor) return '';
    var used = trace.used.map(labelOf).join('＋');
    var s = '\n\n*⚡ Nova Fusion｜' + modeName(trace.mode) + '：' + used;
    if (trace.agg) s += ' → 綜合：' + labelOf(trace.agg);
    if (trace.critic) s += ' → 審查：' + labelOf(trace.critic) + (trace.issues ? '（' + trace.issues + ' 項，已修正）' : '（沒有問題）');
    if (trace.escalated) s += '（分派結果未通過驗證，已升級）';
    s += '｜' + (trace.ms / 1000).toFixed(1) + ' 秒*';
    return s;
  }
  function finish(c, options, trace, text, results) {
    trace.ms = now() - trace.t0;
    LAST = { at: now(), mode: trace.mode, used: trace.used.slice(), agg: trace.agg || '', role: trace.role || '', level: trace.level || '', by: trace.by || '',
             critic: trace.critic || '', issues: trace.issues || 0, fixer: trace.fixer || '',
             escalated: !!trace.escalated, fails: trace.fails.slice(0, 6), ms: trace.ms };
    statsLoad(); noteMode(trace.mode); statsSave();
    var file = null; results.some(function (r) { if (r.file) { file = r.file; return true; } return false; });
    console.log('[NOVA][Fusion]', LAST);
    return { text: text + footnote(c, options, trace), sources: mergeSources(results), file: file, provider: 'fusion', fusion: LAST };
  }

  /* ── 單獨回答（內部呼叫、翻譯、生圖、只剩一個成員…）：主控失敗就換下一個 ── */
  async function single(order, userText, options, timeoutMs, trace) {
    var lastErr = null;
    for (var i = 0; i < order.length; i++) {
      try { var r = await callMember(order[i], userText, options, timeoutMs, 'picked'); if (trace) trace.used.push(order[i]); return r; }
      catch (e) { if (e && e.userStop) throw e; lastErr = e; if (trace) trace.fails.push(e.message); console.warn('[NOVA][Fusion] ' + e.message + '，換下一個'); }
    }
    throw lastErr || new Error('Nova Fusion 沒有可用的模型');
  }

  async function moa(pool, userText, options, c, trace, seed) {
    var timeoutMs = c.timeoutSec * 1000;
    var picks = pool.filter(function (id) { return !seed || id !== seed.id; }).slice(0, c.moaMax - (seed ? 1 : 0));
    var settled = await Promise.all(picks.map(function (id) {
      return callMember(id, userText, options, timeoutMs).then(function (r) { return r; }, function (e) { trace.fails.push(e.message); return null; });
    }));
    if (stopped(options)) throw stopErr();
    var drafts = (seed ? [seed] : []).concat(settled.filter(Boolean));
    drafts.forEach(function (d) { if (trace.used.indexOf(d.id) < 0) trace.used.push(d.id); });
    if (!drafts.length) throw new Error('Nova Fusion：平行綜合的模型全部失敗（' + trace.fails.join('；') + '）');
    if (drafts.length === 1) return { text: drafts[0].text, results: drafts };
    var aggOrder = [aggregatorId(c, pool)].concat(drafts.map(function (d) { return d.id; })).filter(function (id, i, a) { return id && a.indexOf(id) === i; });
    var aopt = Object.assign({}, options, { enableSearch: false, disableSearch: true });
    for (var i = 0; i < aggOrder.length; i++) {
      try {
        var a = await callMember(aggOrder[i], aggPrompt(userText, drafts), aopt, Math.max(timeoutMs, 120000), 'agg');
        trace.agg = aggOrder[i];
        return { text: a.text, results: drafts.concat([a]) };
      } catch (e) { if (e && e.userStop) throw e; trace.fails.push('綜合：' + e.message); }
    }
    return { text: drafts[0].text, results: drafts };   // 綜合失敗：用第一份草稿
  }

  async function race(pool, userText, options, c, trace) {
    var picks = pool.slice(0, c.moaMax), timeoutMs = c.timeoutSec * 1000;
    return new Promise(function (resolve, reject) {
      var left = picks.length, done = false;
      picks.forEach(function (id) {
        callMember(id, userText, options, timeoutMs).then(function (r) {
          if (done) return;
          done = true; trace.used.push(id);
          var sm = statsLoad().models[id]; if (sm) { sm.picked++; statsSave(); }   // 呼叫／成功已在 callMember 記過，這裡只多記「被採用」
          resolve(r);
        }, function (e) {
          if (e && e.userStop && !done) { done = true; reject(e); return; }
          trace.fails.push(e.message);
          if (--left === 0 && !done) reject(new Error('Nova Fusion：搶答的模型全部失敗（' + trace.fails.join('；') + '）'));
        });
      });
    });
  }

  /* ── ★ v1.1.0：對抗審查 ── */
  var NO_ISSUES = 'NO_ISSUES';
  function critiquePrompt(raw, draft) {
    return '你是一位嚴格的審查者。下面是使用者的問題，以及另一個 AI 寫好的回答。你的任務是「找錯」，不是重寫：\n'
      + '1. 逐項檢查：事實或數字錯誤、計算或邏輯錯誤、程式碼的 bug 與邊界狀況、答非所問或漏掉使用者要求的部分、過度肯定但沒有根據的說法、不安全的建議。\n'
      + '2. 每個問題寫成一行：「- [嚴重／中等／輕微] 位置或引述幾個字：問題是什麼；應該怎麼改」。只列真正的問題，不要挑措辭或風格。\n'
      + '3. 如果找不到值得修改的問題，只回覆 ' + NO_ISSUES + ' 這個字，其他什麼都不要寫。\n'
      + '4. 回答裡以 ``` 開頭的特殊區塊（nova-exec、data_tool、skill_call、drawio、nova-edit 等）是要執行的指令，只有內容確實錯了才指出。\n\n'
      + '【使用者問題】\n' + short(raw, 8000) + '\n\n【待審查的回答】\n' + short(draft, 16000);
  }
  function revisePrompt(userText, draft, critique) {
    return userText + '\n\n'
      + '【Nova Fusion 修正指示】你先前針對上面這則訊息寫了下方的「初稿」，另一位審查者列出了下方的「審查意見」。請寫出給使用者的最終回答：\n'
      + '1. 逐條判斷審查意見：確實是問題的就修正；審查者自己錯了的就保留原本正確的內容（不用跟使用者解釋）。\n'
      + '2. 初稿裡沒被指出問題的部分盡量保留原樣，格式、語言、篇幅依照上面原本的要求。\n'
      + '3. 直接回答使用者，不要提到「初稿」「審查」「模型」或這段指示。\n'
      + '4. 以 ``` 開頭的特殊區塊（nova-exec、data_tool、skill_call、drawio、nova-edit、圖表或程式碼）同一種動作只保留一份；沒被指出錯誤就原封不動。\n\n'
      + '━━ 初稿 ━━\n' + short(draft, 16000) + '\n\n━━ 審查意見 ━━\n' + short(critique, 6000);
  }
  function countIssues(t) { var m = String(t || '').match(/^\s*[-•*]\s*\[/gm); return m ? m.length : (String(t || '').trim() ? 1 : 0); }
  async function review(pool, poolMembers, raw, userText, options, c, trace, j) {
    var timeoutMs = c.timeoutSec * 1000;
    var pick = poolMembers.filter(function (m) { return m.role === j.role; })[0] || poolMembers.filter(function (m) { return m.role === 'general'; })[0] || poolMembers[0];
    var order = [pick.model].concat(pool).filter(function (id, i, a) { return a.indexOf(id) === i; });
    var d = await single(order, userText, options, timeoutMs, trace);   // ① 回答
    var critic = criticId(c, pool, d.id);
    if (!critic) { trace.fails.push('沒有第二個可用的模型可以審查，直接用第一份回答'); return { text: d.text, results: [d] }; }
    var copt = Object.assign({}, options, { enableSearch: false, disableSearch: true, files: undefined, file: undefined });
    var cr;
    try { cr = await callMember(critic, critiquePrompt(raw, d.text), copt, Math.max(timeoutMs, 120000), 'critic'); }   // ② 挑錯
    catch (e) { if (e && e.userStop) throw e; trace.fails.push('審查：' + e.message); return { text: d.text, results: [d] }; }
    trace.critic = critic;
    var ct = String(cr.text || '').trim();
    if (!ct || ct.replace(/[\s.。!！]/g, '').toUpperCase() === NO_ISSUES || (ct.indexOf(NO_ISSUES) >= 0 && ct.length < 40)) {
      trace.issues = 0; return { text: d.text, results: [d] };
    }
    trace.issues = countIssues(ct);
    var ropt = Object.assign({}, options, { enableSearch: false, disableSearch: true });
    var fixOrder = [d.id].concat(order).filter(function (id, i, a) { return a.indexOf(id) === i; });
    for (var i = 0; i < fixOrder.length; i++) {   // ③ 修正（回答者自己修；失敗換下一個）
      try {
        var f = await callMember(fixOrder[i], revisePrompt(userText, d.text, ct), ropt, Math.max(timeoutMs, 120000));
        trace.fixer = fixOrder[i];
        return { text: f.text, results: [d, f] };
      } catch (e) { if (e && e.userStop) throw e; trace.fails.push('修正：' + e.message); }
    }
    trace.fails.push('修正失敗，用第一份回答');
    return { text: d.text, results: [d] };
  }

  /* ── 主入口：fetchAIResponse(…, 'fusion', options) 交到這裡 ── */
  async function respond(userText, options) {
    options = Object.assign({}, options || {});
    if (options._fusionStopSeq === undefined) options._fusionStopSeq = window._novaStopSeq || 0;   // ★ v1.1.0
    var c = getConfig(), s = st();
    var members = activeMembers(c);
    var trace = { t0: now(), mode: c.mode, used: [], fails: [], agg: '', role: '', level: '', by: '' };
    var kinds = fileKinds(options);
    var raw = typeof options.rawUserText === 'string' ? options.rawUserText : '';
    var isMain = raw.trim() !== '';
    var translating = !!(s && s.translateMode && s.translateMode !== 'off');
    var hints = options.intentHints || {};
    var imageIntent = !!((hints.isImageGen && !hints.isPPTIntent) || (s && s._novaForceImgIntent));

    if (!members.length && privNow()) {   // Android ②：私密對話清單裡沒有 Grok 成員
      if (!hasKey('grok')) throw new Error('私密對話中 Nova Fusion 只使用 Grok，但沒有填 Grok 金鑰（請到 設定 › 模型與金鑰 填入，或在私密對話改選其他模型）');
      var pg = (typeof window.novaPrivGrokModel === 'function') ? window.novaPrivGrokModel() : 'grok-4.3';
      return normalize(await window.fetchAIResponse(userText, 'grok', Object.assign({}, options, { grokModelOverride: pg, _novaFusionInner: true })));
    }
    if (!members.length) {
      var anyKey = ['gemini', 'grok', 'gpt', 'deepseek'].filter(hasKey)[0];
      if (!anyKey) throw new Error('Nova Fusion 的組成清單裡沒有可用的模型（請到 設定 › 模型與金鑰 › Nova Fusion 加入模型，並確認有填金鑰）');
      console.warn('[NOVA][Fusion] 組成清單沒有可用的模型，暫時改用 ' + anyKey);
      return normalize(await window.fetchAIResponse(userText, anyKey, Object.assign({}, options, { _novaFusionInner: true })));
    }
    var driver = driverId(c);
    var fallbackOrder = [driver].concat(members.map(function (m) { return m.model; })).filter(function (id, i, a) { return id && a.indexOf(id) === i; });

    // ① 生圖：第一個 Gemini（沒有就 Grok）成員
    if (imageIntent) {
      var img = members.filter(function (m) { return providerOf(m.model) === 'gemini'; }).concat(members.filter(function (m) { return providerOf(m.model) === 'grok'; }))
        .map(function (m) { return m.model; });
      if (!img.length && !privNow() && hasKey('gemini')) return normalize(await window.fetchAIResponse(userText, 'gemini', Object.assign({}, options, { _novaFusionInner: true })));
      trace.mode = 'image';
      var ir = await single(img.length ? img : fallbackOrder, userText, options, 0, trace);
      return finish(c, Object.assign({}, options, { noChatDecor: true }), trace, ir.text, [ir]);
    }
    // ② 不是主聊天那一次（內部呼叫）或口譯：主控單獨回答，不加註記
    if (!isMain || translating) {
      var r0 = await single(fallbackOrder, userText, options, 0, null);
      return { text: r0.text, sources: r0.sources, file: r0.file, provider: 'fusion' };
    }
    // ③ 附檔相容性
    var pool = members.map(function (m) { return m.model; }).filter(function (id) { return compatible(id, kinds); });
    if (!pool.length) {
      trace.mode = 'route'; trace.fails.push('組成清單沒有能處理這種附檔的模型，改用主控模型');
      var rf = await single(fallbackOrder, userText, options, 0, trace);
      return finish(c, options, trace, rf.text, [rf]);
    }
    var mode = c.mode;
    if (pool.length === 1) mode = 'route';

    // ★ v1.1.0：對抗審查（需要至少兩個可用成員；只剩一個時上面已改成分派）
    if (mode === 'review') {
      var pmR = members.filter(function (m) { return pool.indexOf(m.model) >= 0; });
      var jR = await judge(raw, pmR.map(function (m) { return m.role; }), kinds);
      trace.mode = 'review'; trace.role = jR.role; trace.level = jR.level; trace.by = jR.by;
      var rv = await review(pool, pmR, raw, userText, options, c, trace, jR);
      return finish(c, options, trace, rv.text, rv.results);
    }
    // ④ 判斷專長與難度（分派、自動才需要）
    if (mode === 'auto' || mode === 'route') {
      var poolMembers = members.filter(function (m) { return pool.indexOf(m.model) >= 0; });
      var j = await judge(raw, poolMembers.map(function (m) { return m.role; }), kinds);
      trace.role = j.role; trace.level = j.level; trace.by = j.by;
      if (mode === 'auto') mode = (j.level === 'complex' && pool.length >= 2) ? 'moa' : 'route';
      if (mode === 'route') {
        trace.mode = 'route';
        var pick = poolMembers.filter(function (m) { return m.role === j.role; })[0] || poolMembers.filter(function (m) { return m.role === 'general'; })[0] || poolMembers[0];
        var order = [pick.model].concat(pool).filter(function (id, i, a) { return a.indexOf(id) === i; });
        var rr = await single(order, userText, options, c.timeoutSec * 1000, trace);
        if (c.verify && pool.length >= 2) {
          var p = await verifyAnswer(raw, rr.text);
          if (p != null && p < 0.35) {
            trace.escalated = true; trace.mode = 'moa';
            var up = await moa(pool, userText, options, c, trace, rr);
            return finish(c, options, trace, up.text, up.results);
          }
        }
        return finish(c, options, trace, rr.text, [rr]);
      }
    }
    if (mode === 'race') {
      trace.mode = 'race';
      var rc = await race(pool, userText, options, c, trace);
      return finish(c, options, trace, rc.text, [rc]);
    }
    trace.mode = 'moa';
    var m = await moa(pool, userText, options, c, trace, null);
    return finish(c, options, trace, m.text, m.results);
  }

  /* ════════════ 設定頁（設定 › 模型與金鑰 › ⚛ Nova Fusion；Android ③：手機版樣式） ════════════ */
  var INP = 'min-height:40px;padding:6px 10px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:var(--nv-card-2,#1e293b);color:inherit;font-size:14px;box-sizing:border-box;';
  var CARD = 'margin:10px 0;padding:10px;border-radius:12px;border:1px solid var(--nv-line,#334155);';
  var WARN = 'color:#f59e0b;', OK = 'color:#22c55e;';
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === 'style') e.style.cssText = v;
      else if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'checked' || k === 'disabled' || k === 'selected') e[k] = !!v;
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v);
    });
    if (text != null) e.textContent = String(text);
    return e;
  }
  function select(options, value, onchange, extraStyle) {
    var s = el('select', { style: INP + 'min-width:0;max-width:100%;' + (extraStyle || '') });
    options.forEach(function (o) { var op = el('option', { value: o[0] }, o[1]); if (o[2]) op.disabled = true; s.appendChild(op); });
    s.value = value;
    if (s.value !== value && options.length) s.value = options[0][0];
    s.addEventListener('change', function () { onchange(s.value); });
    return s;
  }
  function modelOptions(current, blankLabel) {
    var opts = blankLabel ? [['', blankLabel]] : [];
    var cat = catalog(), seen = false;
    cat.forEach(function (m) {
      var why = whyUnusable(m.id);
      if (m.id === current) seen = true;
      opts.push([m.id, m.label + (why ? '（' + why + '）' : '')]);
    });
    if (current && !seen) opts.push([current, current + '（不在目前的模型清單）']);
    return opts;
  }
  function hint(t, warn) { return el('div', { style: 'font-size:11px;opacity:.75;line-height:1.5;margin:3px 0;' + (warn ? WARN + 'opacity:1;' : '') }, t); }
  function smallBtn(label, fn, title) {
    var b = el('button', { type: 'button', title: title || label, style: 'min-height:36px;min-width:36px;padding:4px 10px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:var(--nv-card-2,#1e293b);color:inherit;font-size:13px;' }, label);
    b.addEventListener('click', fn); return b;
  }
  function row(label, ctrl, desc) {   // 手機：標題、說明、控制項上下排
    var r = el('div', { style: 'padding:10px 0;border-top:1px solid var(--nv-line,#1e293b);' });
    r.appendChild(el('div', { style: 'font-size:14px;font-weight:700;margin-bottom:2px;' }, label));
    if (desc) r.appendChild(hint(desc));
    var w = el('div', { style: 'margin-top:6px;' }); w.appendChild(ctrl); r.appendChild(w);
    return r;
  }
  function switchCtl(checked, onchange) {
    var lab = el('label', { style: 'display:inline-flex;align-items:center;gap:8px;font-size:13px;' });
    var i = el('input', { type: 'checkbox', checked: checked, style: 'width:20px;height:20px;' });
    i.addEventListener('change', function () { onchange(i.checked); });
    lab.appendChild(i); lab.appendChild(el('span', null, '開啟'));
    return lab;
  }
  function renderSettings() {
    var box = document.getElementById('nova-fusion-box');
    if (!box) return;
    var c = getConfig();
    function commit(redraw) { saveConfig(c); if (redraw !== false) renderSettings(); }
    box.textContent = '';

    var top = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;' });
    var s = st(), using = s && s.currentModel === 'fusion';
    top.appendChild(el('span', { style: 'font-size:13px;' + (using ? OK : 'opacity:.75;') }, using ? '✅ 目前主模型就是 Nova Fusion' : '目前主模型不是 Nova Fusion'));
    if (!using) top.appendChild(smallBtn('改用 Nova Fusion', function () { if (typeof window.setModel === 'function') window.setModel('fusion'); renderSettings(); }));
    box.appendChild(top);

    box.appendChild(row('模式', select(MODES.map(function (m) { return [m[0], m[1]]; }), c.mode, function (v) { c.mode = v; commit(); }),
      '手機預設「分派」（每題只呼叫一個模型）。平行綜合與搶答會同時呼叫多個模型，費用與流量約為單一模型的 N 倍（平行綜合再多一次綜合）；對抗審查約 2～3 倍（審查沒發現問題就只有 2 倍），回應時間也是 2～3 倍。App 切到背景時進行中的呼叫可能逾時。'));
    if (privNow()) box.appendChild(hint('🔒 目前在私密對話：Nova Fusion 只會使用清單裡的 Grok 成員（沒有 Grok 成員時改用私密對話的 Grok 型號），也不使用 Jev。', true));

    // 組成清單
    var listCard = el('div', { style: CARD });
    listCard.appendChild(el('div', { style: 'font-size:14px;font-weight:700;' }, '組成清單（由上而下＝優先順序）'));
    listCard.appendChild(hint('可以放所有能用的文字模型；「專長」決定分派時誰回答哪一類問題。沒填金鑰或在「啟用的模型」停用的會自動略過；私密對話只用 Grok 成員。'));
    if (!c.members.length) listCard.appendChild(hint('清單是空的：請按「＋ 加入模型」或「依目前的金鑰自動建議」。', true));
    c.members.forEach(function (m, idx) {
      var line = el('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0;padding-top:8px;border-top:1px dashed var(--nv-line,#334155);' });
      var on = el('input', { type: 'checkbox', checked: m.on, title: '啟用這個成員', style: 'width:20px;height:20px;' });
      on.addEventListener('change', function () { m.on = on.checked; commit(); });
      line.appendChild(on);
      line.appendChild(el('span', { style: 'min-width:18px;text-align:right;font-size:12px;opacity:.7;' }, String(idx + 1) + '.'));
      line.appendChild(select(modelOptions(m.model), m.model, function (v) { m.model = v; commit(); }, 'flex:1 1 180px;'));
      line.appendChild(select(ROLES, m.role, function (v) { m.role = v; commit(false); }, 'flex:0 0 auto;'));
      line.appendChild(smallBtn('↑', function () { if (idx > 0) { c.members.splice(idx - 1, 0, c.members.splice(idx, 1)[0]); commit(); } }, '往上移'));
      line.appendChild(smallBtn('↓', function () { if (idx < c.members.length - 1) { c.members.splice(idx + 1, 0, c.members.splice(idx, 1)[0]); commit(); } }, '往下移'));
      line.appendChild(smallBtn('✕', function () { c.members.splice(idx, 1); commit(); }, '移除'));
      var why = whyUnusable(m.model);
      if (why) line.appendChild(el('span', { style: WARN + 'font-size:12px;width:100%;' }, '⚠ ' + why + '，會略過'));
      listCard.appendChild(line);
    });
    var addRow = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;' });
    addRow.appendChild(smallBtn('＋ 加入模型', function () {
      var used = {}; c.members.forEach(function (m) { used[m.model] = 1; });
      var cat = catalog(), pick = null;
      cat.some(function (x) { if (!used[x.id] && x.id !== 'local' && usable(x.id)) { pick = x.id; return true; } return false; });
      if (!pick) cat.some(function (x) { if (!used[x.id]) { pick = x.id; return true; } return false; });
      if (!pick) return;
      c.members.push({ id: uid(), model: pick, role: 'general', on: true }); commit();
    }));
    addRow.appendChild(smallBtn('加入全部可用的模型', function () {
      var used = {}; c.members.forEach(function (m) { used[m.model] = 1; });
      catalog().forEach(function (x) { if (!used[x.id] && x.id !== 'local' && usable(x.id)) c.members.push({ id: uid(), model: x.id, role: 'general', on: true }); });   // Local API 要自己架伺服器，請手動加入
      commit();
    }));
    addRow.appendChild(smallBtn('依目前的金鑰自動建議', function () { c.members = suggestMembers(); commit(); }));
    listCard.appendChild(addRow);
    box.appendChild(listCard);

    box.appendChild(row('主控模型', select(modelOptions(c.driver, '（清單第一個可用的）'), c.driver, function (v) { c.driver = v; commit(); }),
      '內部呼叫（自主任務規劃、摘要、口譯…）只用它回答；失敗就依清單順序換下一個。目前：' + (driverId(c) ? labelOf(driverId(c)) : '沒有可用的模型')));
    box.appendChild(row('綜合模型', select(modelOptions(c.aggregator, '（跟主控模型相同）'), c.aggregator, function (v) { c.aggregator = v; commit(); }),
      '平行綜合時負責把各模型的回答整合成一份；建議選推理能力較強的。'));
    box.appendChild(row('審查模型', select(modelOptions(c.critic, '（自動：挑跟回答者不同家的成員；私密對話只挑 Grok）'), c.critic, function (v) { c.critic = v; commit(); }),
      '對抗審查時專門挑錯的模型；建議選推理能力強、而且跟主要回答者不同家的模型，比較不會有同樣的盲點。'));
    var tm = toolModel();
    box.appendChild(hint('工具呼叫（MCP／NOVA 工具的原生 Function Calling）由 ' + (tm ? labelOf(tm.id) : '—（清單裡沒有可用的 Gemini／Grok 模型，這類工具不會啟用）') + ' 負責。'));

    var nMax = el('input', { type: 'number', inputmode: 'numeric', min: '2', max: '6', step: '1', value: String(c.moaMax), style: INP + 'width:84px;' });
    nMax.addEventListener('change', function () { c.moaMax = Math.max(2, Math.min(6, parseInt(nMax.value, 10) || 3)); commit(); });
    box.appendChild(row('平行綜合／搶答最多幾個模型', nMax, '依清單順序取前 N 個可用的成員。'));
    var tOut = el('input', { type: 'number', inputmode: 'numeric', min: '20', max: '600', step: '10', value: String(c.timeoutSec), style: INP + 'width:84px;' });
    tOut.addEventListener('change', function () { c.timeoutSec = Math.max(20, Math.min(600, parseInt(tOut.value, 10) || 90)); commit(); });
    box.appendChild(row('單一模型逾時（秒）', tOut, '超過就放棄那個模型的回答（平行綜合時其他模型照常）。'));
    box.appendChild(row('Jev 驗證分派結果', switchCtl(c.verify, function (v) { c.verify = v; commit(false); }),
      '分派模式下，Jev 判定回答不合格時自動升級成平行綜合。需要在 設定 › Agent 與自主任務 › 快速判斷 打開總開關與「Nova Fusion 分派」' + (jevOn() ? '（目前已開啟）。' : '（目前沒開，專長與難度改用關鍵字判斷）。')));
    box.appendChild(row('回覆下方註記用了哪些模型', switchCtl(c.footnote, function (v) { c.footnote = v; commit(false); }), null));

    // 統計
    var sc = el('details', { style: CARD });
    sc.appendChild(el('summary', { style: 'cursor:pointer;font-size:14px;font-weight:700;' }, '使用統計與最近一次過程'));
    var S = statsLoad();
    if (LAST) {
      sc.appendChild(hint('最近一次（' + new Date(LAST.at).toLocaleString() + '）：' + modeName(LAST.mode) + '｜' + LAST.used.map(labelOf).join('＋')
        + (LAST.agg ? ' → 綜合：' + labelOf(LAST.agg) : '') + (LAST.critic ? ' → 審查：' + labelOf(LAST.critic) + '（' + (LAST.issues ? LAST.issues + ' 項問題' : '沒有問題') + '）' : '') + (LAST.role ? '｜專長：' + roleName(LAST.role) : '') + (LAST.level ? '／難度：' + LAST.level : '')
        + (LAST.by ? '（' + LAST.by + '判斷）' : '') + (LAST.escalated ? '｜已升級' : '') + '｜' + (LAST.ms / 1000).toFixed(1) + ' 秒'));
      if (LAST.fails && LAST.fails.length) sc.appendChild(hint('失敗：' + LAST.fails.join('；'), true));
    } else sc.appendChild(hint('還沒有用過。'));
    var ids = Object.keys(S.models || {});
    if (ids.length) {
      var tw = el('div', { style: 'overflow-x:auto;margin-top:6px;' });
      var tb = el('table', { style: 'width:100%;font-size:12px;border-collapse:collapse;white-space:nowrap;' });
      var hd = el('tr'); ['模型', '呼叫', '成功', '失敗', '被採用', '負責綜合', '負責審查', '平均秒數'].forEach(function (h) { hd.appendChild(el('th', { style: 'text-align:left;padding:2px 6px;opacity:.7;' }, h)); });
      tb.appendChild(hd);
      ids.sort(function (a, b) { return (S.models[b].calls || 0) - (S.models[a].calls || 0); }).forEach(function (id) {
        var m = S.models[id], tr = el('tr');
        [labelOf(id), m.calls, m.ok, m.fail, m.picked, m.agg, m.critic || 0, m.ok ? (m.ms / m.ok / 1000).toFixed(1) : '—'].forEach(function (v) { tr.appendChild(el('td', { style: 'padding:2px 6px;' }, v)); });
        tb.appendChild(tr);
      });
      tw.appendChild(tb); sc.appendChild(tw);
      var modes = Object.keys(S.modes || {}).map(function (k) { return modeName(k) + ' ' + S.modes[k]; }).join('、');
      if (modes) sc.appendChild(hint('各模式次數：' + modes));
    }
    sc.appendChild(el('div', { style: 'margin-top:6px;' })).appendChild(smallBtn('清除統計', function () { STATS = { models: {}, modes: {} }; LAST = null; lsSet(STATS_KEY, '{}'); renderSettings(); }));
    box.appendChild(sc);
  }

  window.NovaFusion = {
    version: VERSION, respond: respond, toolModel: toolModel, getConfig: getConfig, saveConfig: saveConfig, catalog: catalog, usable: usable,
    renderSettings: renderSettings, stats: function () { return statsLoad(); }, lastTrace: function () { statsLoad(); return LAST; },
    _t: { heuristic: heuristic, compatible: compatible, fileKinds: fileKinds, providerOf: providerOf, aggPrompt: aggPrompt, driverId: driverId, aggregatorId: aggregatorId, criticId: criticId, critiquePrompt: critiquePrompt, revisePrompt: revisePrompt,
          suggestMembers: suggestMembers, privNow: privNow, allowed: allowed, resetStats: function () { STATS = null; LAST = null; } }
  };
  function boot() { try { if (document.getElementById('nova-fusion-box')) renderSettings(); } catch (e) { console.warn('[Fusion] 設定頁', e); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
