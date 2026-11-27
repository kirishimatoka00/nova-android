/* ═══════════════════════════════════════════════════════════
   nova-ask-panel.js — 問問 Nova（選取對話內容 → 長按選單 → 子視窗）【NOVA Android 版】（跟 index.html 放同一個資料夾 www/）
   目前版本：Android v1.0.0
   最後更新：2026-11-27

   版本紀錄：
   Android v1.0.0（App v2.6.160，2026-11-27）- 以桌面 nova-ask-panel.js v1.0.2 為底移植（desktop-patch v3.150.0；搭配 nova-app-main.js v1.5.19、index.html v2.6.160；
            僅 www，不需重新打包原生）。摘要、提問、快取、保存、帶回主對話、模型清單（只列啟用的文字模型）的邏輯與桌面相同。手機版的差異：
            ① 入口：在對話裡長按選取文字 → 原本的深色長按選單（複製／貼上／全選，index.html 的 #nova-copy-menu）最前面多一個「💡 問問 Nova」。
               沒有選取、或不是在對話區選取時不出現。拖曳選取範圍的把手後，按下去用的是「目前」選取的文字（selectionchange 時更新）。
            ② 子視窗：手機（寬度 < 768px）佔滿整個寬度，從對話訊息區上緣到底部；不顯示拖曳調整寬度的把手。
               Android 返回鍵＝關閉子視窗（history.pushState／popstate，同 nova-drawio.js 的做法）。
            ③ 輸入框：手機鍵盤的 Enter 是換行，按「送出」才送出（有實體鍵盤時 Ctrl+Enter 也可以送出）。
            ④ 三個選項（照你的需求）：
               ・保存：標題列「保存」開關（預設值在 ⚙）——開著每次回答完存起來，可從 📚 打開繼續；關著關掉就消失；已保存的關掉保存會一併刪除。
               ・摘要模型：⚙ 裡設定，預設「跟目前主模型相同」，也可以另外選（含 Nova Fusion）。
               ・回答模型：⚙ 裡設定新子視窗的預設，預設「跟目前主模型相同」；標題列的下拉選單可只對這個子對話臨時切換。
            ⑤ 私密對話（NovaPrivate.isCurrent()）：摘要與回答一律改用私密對話的 Grok 型號（novaPrivGrokModel()），不論 ⚙ 或下拉選單選了什麼
               （符合「私密對話的語意處理只用 Grok」）；沒有 Grok 金鑰時提示，不送出。子視窗標題列會顯示「🔒 私密：只用 Grok」。
            ⑥ 手機沒有桌面的「本機資料加密」（nova-localvault.js），已保存的子對話存在手機的 IndexedDB「NovaAskPanel」，不加密；
               完整備份目前不包含已保存的子對話（與桌面相同限制）。
            【誠實限制】只在電腦上的瀏覽器模擬手機畫面與假的模型回應測過，沒有在真機上測長按選取與返回鍵。
   ── 以下為桌面版 nova-ask-panel.js 的版本紀錄 ──
   v1.0.2 - 模型清單（標題列下拉選單、⚙ 的摘要模型／回答模型）只列「設定 › 啟用的模型」有勾選的文字模型：
            原本直接用 novaModelMasterList()（含已停用與圖像模型）全部列出。依 novaDisabledModels()（localStorage nova_disabled_models）過濾，
            並排除圖像模型。之前選過、後來被停用的模型 → 自動改用「跟目前主模型相同」。每次開子視窗會重新產生清單，設定改了馬上生效。只改這個檔。
   v1.0.1 - 子視窗頂端不再做到視窗最上面：改成對齊對話訊息區（#chat-container）的上緣（至少在自訂標題列 #nova-titlebar 下方），
            不會蓋到標題列、對話標題列與上方的狀態列；視窗縮放時重新對齊。
            標題列改成不換行（原本空間不夠時 ✕ 會掉到第二行），模型選單可縮短、標題太長顯示「…」。
            摘要改用跟對話相同的 Markdown 顯示（原本是純文字，會看到 ** 符號）；摘要與回答都拿掉「系統提示：已為您動態調配至 xxx」附註。
            只改這個檔。
   v1.0.0 - 新檔（搭配 index.html desktop-patch v3.150.0、nova-app-main.js v1.34.0；引擎不用重新打包）。
            【怎麼用】在對話裡選取一段文字 → 按右鍵 → 原本的右鍵選單（複製／貼上／全選）最上面多一項「💡 問問 Nova」→ 右側開子視窗。
              子視窗上方會帶入「這個對話的摘要」（自動產生）和「你選取的內容」，下面可以問跟這段內容有關的問題，也可以問其他問題。
              沒有選取文字、或不是在對話區選取時，這一項不會出現，右鍵選單維持原樣。
            【模型】子視窗右上角 ⚙：
              ・摘要模型：預設「跟目前主模型相同」，也可以指定任何一個模型（含 Nova Fusion）。
              ・回答模型：預設「跟目前主模型相同」，也可以指定；子視窗標題列的下拉選單可以只對這個子對話臨時切換。
            【保存】子視窗標題列有「保存」開關（預設值在 ⚙ 設定）：
              開著 → 每次回答完存起來，之後可以從「📚」清單打開繼續問；關著 → 關掉子視窗就消失。已保存的子對話關掉保存會一併刪除。
              存在獨立的 IndexedDB「NovaAskPanel」（store：threads）；本機資料加密已解鎖時以同一把資料金鑰加密（AES-256-GCM），
              不會出現在主對話列表，也不會進入主對話的短期記憶。
              限制：完整備份與「重建資料庫」目前不包含已保存的子對話。
            【帶回主對話】每則回答下方有「↩ 帶回主對話」，把「選取的內容＋問題＋回答」以一則 AI 訊息插回目前的主對話。
            【提示詞】每次提問都附上：對話摘要、選取的內容、選取處前後各一則訊息（截短）；子對話先前的問答用 customHistory 帶入，
              不帶主對話的短期歷史（options.customHistory，避免重複）。摘要依「對話＋訊息數＋最後一則訊息」快取，對話沒變不會重算。
            對外：window.NovaAskPanel = { version, open(selectionText, msgId), close, getConfig, saveConfig, listSaved, _t }。
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var VERSION = '1.0.0';   // Android 版號
  var CFG_KEY = 'nova_askpanel_cfg';
  var DB_NAME = 'NovaAskPanel', STORE = 'threads';
  var STYLE_ID = 'nova-askp-style';

  /* ── 小工具 ── */
  function st() { try { return (typeof appState !== 'undefined' && appState) ? appState : window.appState; } catch (e) { return window.appState; } }
  function short(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…（後略）' : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, ms) { try { if (typeof window.showToast === 'function') window.showToast(m, ms || 3000); } catch (e) { /* */ } }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === 'style') e.style.cssText = v; else if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'checked' || k === 'disabled') e[k] = !!v; else if (k === 'value') e.value = v; else e.setAttribute(k, v);
    });
    if (text != null) e.textContent = String(text);
    return e;
  }
  function LV() { return window.NovaLocalVault || null; }
  function lvActive() { var v = LV(); return !!(v && v.active && v.active()); }
  function lvLocked() { var v = LV(); return !!(v && v.isLocked && v.isLocked()); }

  /* ── 設定 ── */
  function getConfig() {
    var c = { sumModel: '', askModel: '', save: false };
    try { var j = JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); if (j && typeof j === 'object') Object.keys(c).forEach(function (k) { if (j[k] !== undefined) c[k] = j[k]; }); } catch (e) { /* */ }
    c.save = !!c.save; c.sumModel = String(c.sumModel || ''); c.askModel = String(c.askModel || '');
    return c;
  }
  function saveConfig(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) { /* */ } }

  /* ── 模型 ── */
  function modelChoices() {
    var out = [['', '跟目前主模型相同']];
    try { if (window.NovaFusion) out.push(['fusion', 'Nova Fusion']); } catch (e) { /* */ }
    var dis = [];
    try { dis = (typeof window.novaDisabledModels === 'function' ? window.novaDisabledModels() : JSON.parse(localStorage.getItem('nova_disabled_models') || '[]')) || []; } catch (e) { dis = []; }
    try {
      (window.novaModelMasterList ? window.novaModelMasterList() : []).forEach(function (m) {
        // ★ v1.0.2：只列「設定 › 啟用的模型」有勾選的文字模型（停用的、圖像模型都不列）
        if (!m || !m.value || dis.indexOf(m.value) >= 0) return;
        if (m.group && !/:text$/.test(m.group)) return;
        if (/image|imagen|imagine|nano-banana/i.test(m.value) || /-multi$/.test(m.value)) return;
        out.push([m.value, m.label]);
      });
    } catch (e) { /* */ }
    return out;
  }
  function choiceOk(v) { if (!v) return true; var c = modelChoices(); for (var i = 0; i < c.length; i++) if (c[i][0] === v) return true; return false; }
  function labelOf(v) {
    if (!v) return '主模型';
    var c = modelChoices(); for (var i = 0; i < c.length; i++) if (c[i][0] === v) return c[i][1];
    return v;
  }
  function groupOf(v) {
    try { if (typeof window.novaModelGroup === 'function') { var g = window.novaModelGroup(v); if (g) return String(g).split(':')[0]; } } catch (e) { /* */ }
    if (/^gemini-/.test(v)) return 'gemini'; if (/^grok-/.test(v)) return 'grok'; if (/^gpt-/.test(v)) return 'gpt'; if (/^deepseek-/.test(v)) return 'deepseek';
    return '';
  }
  // 回傳 { provider, overrides }；sel 空字串＝目前主模型（跟主聊天一樣用全域的子模型選單）
  // Android ⑤：私密對話一律只用 Grok
  function privNow() { try { return !!(window.NovaPrivate && window.NovaPrivate.isCurrent && window.NovaPrivate.isCurrent()); } catch (e) { return false; } }
  function resolveModel(sel) {
    var s = st();
    if (privNow()) {
      if (!(s && s.keys && s.keys.grok)) throw new Error('私密對話的「問問 Nova」只使用 Grok，但沒有填 Grok 金鑰');
      return { provider: 'grok', overrides: { grokModelOverride: (typeof window.novaPrivGrokModel === 'function') ? window.novaPrivGrokModel() : 'grok-4.3' } };
    }
    if (sel && !choiceOk(sel)) sel = '';   // ★ v1.0.2：選過的模型後來在設定停用 → 改用目前主模型
    if (!sel) return { provider: (s && s.currentModel) || 'gemini', overrides: {} };
    if (sel === 'fusion') return { provider: 'fusion', overrides: {} };
    var g = groupOf(sel), o = {};
    if (g === 'gemini') o.geminiModelOverride = sel; else if (g === 'grok') o.grokModelOverride = sel;
    else if (g === 'gpt') o.gptModelOverride = sel; else if (g === 'deepseek') o.deepseekModelOverride = sel;
    return { provider: g || ((s && s.currentModel) || 'gemini'), overrides: o };
  }
  async function callModel(sel, prompt, opts) {
    var r = resolveModel(sel);
    if (typeof window.fetchAIResponse !== 'function') throw new Error('找不到 fetchAIResponse');
    var res = await window.fetchAIResponse(prompt, r.provider, Object.assign({}, opts || {}, r.overrides));
    var text = typeof res === 'string' ? res : (res && res.text) || '';
    return { text: String(text || ''), sources: (res && Array.isArray(res.sources)) ? res.sources : [] };
  }

  /* ── 目前對話 ── */
  function sessionMsgs() {
    var s = st(); if (!s || !Array.isArray(s.messages)) return [];
    var sid = String(s.currentSessionId || 'legacy');
    return s.messages.filter(function (m) { return m && (m.sender === 'user' || m.sender === 'ai') && String(m.sessionId || 'legacy') === sid; });
  }
  function sessionTitle() {
    var s = st(); try { var t = s && s.chatTitles && s.chatTitles[s.currentSessionId]; if (t) return String(t); } catch (e) { /* */ }
    var m = sessionMsgs().filter(function (x) { return x.sender === 'user'; })[0];
    return m ? short(String(m.text || '').replace(/\s+/g, ' '), 30) : '目前的對話';
  }
  // ★ v1.0.1：拿掉模型自動調配的附註（例如「*(系統提示：已為您動態調配至 xxx 執行此任務)*」），子視窗裡不需要
  function stripNote(t) { return String(t || '').replace(/\n*\s*\*?\(?\s*系統提示[:：][^\n]*?(執行此任務|調配)[^\n]*$/gm, '').replace(/\s+$/, ''); }
  function cleanText(t) { return String(t || '').replace(/```(nova-exec|data_tool|skill_call|nova-edit)[\s\S]*?```/g, '[動作區塊]').trim(); }

  /* ── 摘要（快取） ── */
  var SUM_CACHE = {};
  function sumKey() {
    var s = st(), ms = sessionMsgs(), last = ms[ms.length - 1];
    return String((s && s.currentSessionId) || 'legacy') + ':' + ms.length + ':' + (last ? last.id : '');
  }
  function transcript(maxChars) {
    var ms = sessionMsgs(), out = [], total = 0;
    for (var i = ms.length - 1; i >= 0; i--) {
      var line = (ms[i].sender === 'user' ? '使用者：' : 'AI：') + short(cleanText(ms[i].text), 3000);
      if (total + line.length > maxChars && out.length) break;
      out.unshift(line); total += line.length;
    }
    return out.join('\n\n');
  }
  async function getSummary(sel) {
    var key = sumKey() + '|' + (sel || '');
    if (SUM_CACHE[key]) return SUM_CACHE[key];
    var tr = transcript(40000);
    if (!tr) return '（這個對話還沒有內容）';
    var p = '請用繁體中文（台灣）把下面這段對話整理成摘要，300～600 字：\n'
      + '1. 主題與目的；2. 已經討論的重點與結論（保留關鍵數字、名稱、程式或檔名）；3. 還沒解決或還在討論的問題。\n'
      + '只輸出摘要本身，不要加開場白。\n\n━━ 對話 ━━\n' + tr;
    var r = await callModel(sel, p, { customHistory: [], noChatDecor: true, enableSearch: false, disableSearch: true });
    var t = stripNote(r.text).trim() || '（摘要產生失敗）';
    SUM_CACHE[key] = t;
    return t;
  }

  /* ── 儲存（獨立 IndexedDB；本機加密已解鎖時加密） ── */
  var _db = null;
  function openDB() {
    if (_db) return Promise.resolve(_db);
    return new Promise(function (res, rej) {
      var rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = function (e) { var d = e.target.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' }); };
      rq.onsuccess = function (e) { _db = e.target.result; _db.onversionchange = function () { try { _db.close(); } catch (x) { /* */ } _db = null; }; res(_db); };
      rq.onerror = function (e) { rej(e.target.error); };
    });
  }
  function tx(mode, fn) {
    return openDB().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), os = t.objectStore(STORE), out;
        out = fn(os);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function (e) { rej(e.target.error); }; t.onabort = function (e) { rej(e.target.error || new Error('abort')); };
      });
    });
  }
  async function putThread(th) {
    var rec = th;
    if (lvActive()) { if (!LV().isReady()) throw new Error('本機資料還沒解鎖'); rec = await LV().encryptRecord('askThreads', th); }
    await tx('readwrite', function (os) { os.put(rec); });
  }
  async function delThread(id) { await tx('readwrite', function (os) { os.delete(id); }); }
  async function listSaved() {
    var rows = await tx('readonly', function (os) { return os.getAll(); });
    var out = [];
    for (var i = 0; i < (rows || []).length; i++) {
      var r = rows[i];
      try { if (r && r.__lv === 1) { if (!lvActive() || !LV().isReady()) continue; r = await LV().decryptRecord('askThreads', r); } out.push(r); } catch (e) { /* 解不開就略過 */ }
    }
    out.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    return out;
  }

  /* ── 樣式 ── */
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css = ''
      + '#nova-askp{position:fixed;top:var(--askp-top,var(--nova-titlebar-h,0px));right:0;bottom:0;width:var(--askp-w,420px);max-width:100vw;z-index:2147482000;display:flex;flex-direction:column;'
      + 'background:var(--nv-card,#0f172a);color:var(--nv-text,#e2e8f0);border-left:1px solid var(--nv-border,#334155);box-shadow:-8px 0 24px rgba(0,0,0,.35);font-size:14px;}'
      + '#nova-askp .ap-hd{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--nv-border,#334155);flex-wrap:nowrap;min-width:0;}'
      + '#nova-askp .ap-title{font-weight:600;flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '#nova-askp .ap-hd select{flex:0 1 170px;min-width:70px;}'
      + '#nova-askp .ap-hd .ap-btn,#nova-askp .ap-hd label{flex:0 0 auto;}'
      + '#nova-askp .ap-sum{margin-top:6px;}#nova-askp .ap-sum p{margin:0 0 6px;}#nova-askp .ap-sum ul,#nova-askp .ap-sum ol{margin:0 0 6px;padding-left:18px;}'
      + '#nova-askp select,#nova-askp textarea{background:var(--nv-bg,#020617);color:inherit;border:1px solid var(--nv-border,#334155);border-radius:8px;}'
      + '#nova-askp select{padding:3px 6px;font-size:12px;max-width:170px;}'
      + '#nova-askp .ap-btn{background:transparent;border:1px solid var(--nv-border,#334155);color:inherit;border-radius:8px;padding:3px 8px;font-size:12px;cursor:pointer;}'
      + '#nova-askp .ap-btn:hover{background:rgba(148,163,184,.15);}'
      + '#nova-askp .ap-body{flex:1 1 auto;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:10px;}'
      + '#nova-askp .ap-ctx{border:1px solid var(--nv-border,#334155);border-radius:10px;padding:8px 10px;font-size:12.5px;background:rgba(148,163,184,.06);}'
      + '#nova-askp .ap-ctx summary{cursor:pointer;font-weight:600;}'
      + '#nova-askp .ap-quote{border-left:3px solid #f59e0b;padding:4px 8px;margin-top:6px;white-space:pre-wrap;max-height:180px;overflow:auto;opacity:.95;}'
      + '#nova-askp .ap-msg{border-radius:10px;padding:8px 10px;line-height:1.55;word-break:break-word;}'
      + '#nova-askp .ap-u{background:rgba(59,130,246,.18);align-self:flex-end;max-width:92%;white-space:pre-wrap;}'
      + '#nova-askp .ap-a{background:rgba(148,163,184,.08);border:1px solid var(--nv-border,#334155);}'
      + '#nova-askp .ap-meta{font-size:11px;opacity:.6;margin-top:4px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;}'
      + '#nova-askp .ap-ft{border-top:1px solid var(--nv-border,#334155);padding:8px;display:flex;flex-direction:column;gap:6px;}'
      + '#nova-askp textarea{width:100%;min-height:56px;max-height:160px;padding:8px;resize:vertical;font-size:14px;}'
      + '#nova-askp .ap-quick{display:flex;gap:6px;flex-wrap:wrap;}'
      + '#nova-askp .ap-drag{position:absolute;left:-4px;top:0;bottom:0;width:8px;cursor:ew-resize;}'
      + '#nova-askp .ap-pop{position:absolute;right:8px;top:44px;z-index:5;background:var(--nv-card,#0f172a);border:1px solid var(--nv-border,#334155);border-radius:10px;padding:10px;'
      + 'display:flex;flex-direction:column;gap:8px;width:300px;box-shadow:0 8px 24px rgba(0,0,0,.4);font-size:12.5px;}'
      + '#nova-askp-menu{position:fixed;z-index:2147483000;min-width:160px;background:var(--nv-card,#1e293b);color:var(--nv-text,#e2e8f0);border:1px solid var(--nv-border,#334155);'
      + 'border-radius:10px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.4);font-size:13px;}'
      + '#nova-askp-menu div{padding:7px 12px;border-radius:7px;cursor:pointer;}'
      + '#nova-askp-menu div:hover{background:rgba(148,163,184,.18);}'
      // Android ②：手機佔滿寬度、不顯示拖曳把手、按鈕加大方便點
      + '@media (max-width:767px){#nova-askp{left:0;width:100vw;border-left:none;box-shadow:none;}#nova-askp .ap-drag{display:none;}'
      + '#nova-askp .ap-btn{min-height:34px;min-width:34px;padding:4px 10px;font-size:13px;}#nova-askp select{min-height:34px;font-size:13px;}'
      + '#nova-askp .ap-pop{left:8px;right:8px;width:auto;}#nova-askp textarea{font-size:16px;}}'
      + '#nova-askp .ap-priv{font-size:11px;color:#f59e0b;white-space:nowrap;}';
    var s = el('style', { id: STYLE_ID }); s.textContent = css; document.head.appendChild(s);
  }

  /* ── 右鍵選單 ── */
  function msgIdFromNode(node) {
    var g = node && (node.nodeType === 1 ? node : node.parentElement);
    g = g && g.closest ? g.closest('.msg-group') : null;
    if (!g) return null;
    var bs = g.querySelectorAll('[onclick]');
    for (var i = 0; i < bs.length; i++) {
      var m = /^\s*copyMessageText\(([^)]+)\)/.exec(bs[i].getAttribute('onclick') || '');
      if (m) return m[1].replace(/['"]/g, '').trim();
    }
    return null;
  }
  function inChat(node) {
    var e = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(e && e.closest && e.closest('#chat-container'));
  }
  var MENU = null, PENDING = null;
  function hideMenu() { if (MENU) { try { MENU.remove(); } catch (e) { /* */ } MENU = null; } }
  // 原本的自訂右鍵選單（index.html 的 #nova-copy-menu：複製／貼上／全選）裡加一個「💡 問問 Nova」；
  // 這個監聽掛在 window 的捕捉階段，比 index.html 掛在 document 的那個先跑，所以選單量尺寸時已經包含這一項。
  function askItem(menu) {
    var b = document.getElementById('nova-copy-menu-ask');
    if (!b) {
      b = el('button', { id: 'nova-copy-menu-ask', type: 'button' }, '💡 問問 Nova');
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // 不要讓點擊把選取清掉
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // Android：觸控時也不要讓點擊把選取清掉
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        try { menu.style.display = 'none'; } catch (x) { /* */ }
        var p = currentPick() || PENDING; PENDING = null;   // Android ①：拖曳選取把手後，用目前選取的文字
        if (p) open(p.text, p.msgId);
      });
      var dv = el('div', { class: 'menu-divider', id: 'nova-copy-menu-ask-dv' });
      menu.insertBefore(dv, menu.firstChild); menu.insertBefore(b, menu.firstChild);
    }
    return b;
  }
  // Android ①：目前選取的文字（在對話區內才算）
  function currentPick() {
    try {
      var sel = window.getSelection && window.getSelection();
      var text = sel ? String(sel.toString() || '').trim() : '';
      if (!text || !sel.rangeCount || !inChat(sel.anchorNode) || !inChat(sel.focusNode)) return null;
      return { text: text, msgId: msgIdFromNode(sel.anchorNode) || msgIdFromNode(sel.focusNode) };
    } catch (e) { return null; }
  }
  function showAskItem(menu, on) {
    var b = askItem(menu), dv = document.getElementById('nova-copy-menu-ask-dv');
    b.style.display = on ? '' : 'none'; if (dv) dv.style.display = on ? '' : 'none';
  }
  function onContextMenu(ev) {
    try {
      hideMenu();
      var menu = document.getElementById('nova-copy-menu');
      var sel = window.getSelection && window.getSelection();
      var text = sel ? String(sel.toString() || '').trim() : '';
      var ok = !!(text && sel.rangeCount && !lvLocked() && inChat(sel.anchorNode) && inChat(sel.focusNode)
        && !(ev.target && ev.target.closest && ev.target.closest('#nova-askp')));
      PENDING = ok ? { text: text, msgId: msgIdFromNode(sel.anchorNode) || msgIdFromNode(sel.focusNode) } : null;
      if (menu) { showAskItem(menu, ok); return; }   // 交給原本的選單顯示
      if (!ok) return;
      // 找不到原本的選單（理論上不會）：自己顯示一個小選單
      ev.preventDefault(); ev.stopPropagation();
      ensureStyle();
      MENU = el('div', { id: 'nova-askp-menu' });
      MENU.appendChild(el('div', { onclick: function () { hideMenu(); var p = PENDING; PENDING = null; if (p) open(p.text, p.msgId); } }, '💡 問問 Nova'));
      document.body.appendChild(MENU);
      var w = MENU.offsetWidth || 170, h = MENU.offsetHeight || 40;
      MENU.style.left = Math.min(ev.clientX, window.innerWidth - w - 6) + 'px';
      MENU.style.top = Math.min(ev.clientY, window.innerHeight - h - 6) + 'px';
    } catch (e) { console.warn('[問問 Nova] 右鍵選單', e); }
  }

  /* ── 子視窗 ── */
  var P = null;   // { root, body, thread, cfg, busy, ... }
  function newThread(selection, msgId) {
    var s = st(), ms = sessionMsgs(), idx = -1;
    for (var i = 0; i < ms.length; i++) if (String(ms[i].id) === String(msgId)) { idx = i; break; }
    var around = [];
    if (idx >= 0) {
      if (ms[idx - 1]) around.push((ms[idx - 1].sender === 'user' ? '使用者：' : 'AI：') + short(cleanText(ms[idx - 1].text), 1500));
      around.push('【選取處所在的訊息】' + (ms[idx].sender === 'user' ? '使用者：' : 'AI：') + short(cleanText(ms[idx].text), 3000));
      if (ms[idx + 1]) around.push((ms[idx + 1].sender === 'user' ? '使用者：' : 'AI：') + short(cleanText(ms[idx + 1].text), 1500));
    }
    var cfg = getConfig();
    return { id: 'ap' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), parentSessionId: String((s && s.currentSessionId) || 'legacy'),
      parentTitle: sessionTitle(), createdAt: Date.now(), updatedAt: Date.now(), selection: short(selection, 8000), around: around.join('\n\n'),
      summary: '', model: cfg.askModel, saved: cfg.save, messages: [] };
  }
  function buildPrompt(th, q) {
    return '【背景】使用者正在看一段和 AI 的對話，從裡面選了一段內容，開了一個側邊小視窗來問你。'
      + '請依下面的資料回答使用者的問題；使用者也可能問跟這段對話無關的問題，那就直接回答。用繁體中文（台灣）回答，不要提到這段背景說明。\n\n'
      + '【對話摘要】\n' + (th.summary || '（沒有摘要）') + '\n\n'
      + '【使用者選取的內容】\n' + th.selection + '\n\n'
      + (th.around ? '【選取處前後的訊息（截短）】\n' + th.around + '\n\n' : '')
      + '━━ 使用者的問題 ━━\n' + q;
  }

  var HIST = false;   // Android ②：返回鍵關閉
  function close(fromPop) {
    if (!P) return;
    if (HIST && fromPop !== true) { HIST = false; try { history.back(); } catch (e) { /* */ } }
    HIST = false;
    if (P.thread && P.thread.messages.length && !P.thread.saved) { /* 不保存：直接丟掉 */ }
    try { P.root.remove(); } catch (e) { /* */ }
    P = null;
  }

  function renderMd(text) {
    try { if (typeof window.formatMessage === 'function') return window.formatMessage(text); } catch (e) { /* */ }
    try { if (typeof formatMessage === 'function') return formatMessage(text); } catch (e) { /* */ }   // eslint-disable-line no-undef
    return esc(text).replace(/\n/g, '<br>');
  }

  function renderThread() {
    if (!P) return;
    var th = P.thread, b = P.body;
    b.textContent = '';
    var ctx = el('details', { class: 'ap-ctx' }); ctx.open = !th.messages.length;
    ctx.appendChild(el('summary', null, '📄 對話摘要：' + th.parentTitle));
    var sumDiv = el('div', { class: 'ap-sum msg-content' });
    if (th.summary) sumDiv.innerHTML = renderMd(th.summary); else sumDiv.textContent = P.sumBusy ? '摘要產生中…' : '（沒有摘要）';
    ctx.appendChild(sumDiv);
    var regen = el('button', { class: 'ap-btn', style: 'margin-top:6px;', onclick: function () { refreshSummary(true); } }, '↻ 重新產生摘要');
    ctx.appendChild(regen);
    b.appendChild(ctx);
    var q = el('div', { class: 'ap-ctx' });
    q.appendChild(el('div', { style: 'font-weight:600;' }, '❝ 選取的內容'));
    q.appendChild(el('div', { class: 'ap-quote' }, th.selection));
    b.appendChild(q);
    th.messages.forEach(function (m, i) {
      if (m.sender === 'user') { b.appendChild(el('div', { class: 'ap-msg ap-u' }, m.text)); return; }
      var a = el('div', { class: 'ap-msg ap-a' });
      var c = el('div', { class: 'msg-content' }); c.innerHTML = renderMd(m.text); a.appendChild(c);
      var meta = el('div', { class: 'ap-meta' });
      meta.appendChild(el('span', null, labelOf(m.model)));
      meta.appendChild(el('button', { class: 'ap-btn', title: '把選取的內容、問題和這則回答插回主對話', onclick: function () { bringBack(i); } }, '↩ 帶回主對話'));
      meta.appendChild(el('button', { class: 'ap-btn', onclick: function () { try { navigator.clipboard.writeText(m.text); toast('已複製'); } catch (e) { /* */ } } }, '複製'));
      a.appendChild(meta);
      b.appendChild(a);
    });
    if (P.busy) b.appendChild(el('div', { class: 'ap-msg ap-a', style: 'opacity:.7;' }, '思考中…'));
    if (P.err) b.appendChild(el('div', { class: 'ap-msg', style: 'color:#f87171;' }, '⚠️ ' + P.err));
    b.scrollTop = b.scrollHeight;
    P.saveChk.checked = !!th.saved;
    P.modelSel.value = th.model || '';
    if (P.modelSel.value !== (th.model || '')) P.modelSel.value = '';
    P.sendBtn.disabled = !!P.busy;
    var pv = privNow(); P.privTag.style.display = pv ? '' : 'none'; P.modelSel.disabled = pv;   // Android ⑤
  }

  async function refreshSummary(force) {
    if (!P) return;
    var th = P.thread, myP = P;
    if (force) { Object.keys(SUM_CACHE).forEach(function (k) { delete SUM_CACHE[k]; }); }
    P.sumBusy = true; th.summary = ''; renderThread();
    try { th.summary = await getSummary(getConfig().sumModel); }
    catch (e) { th.summary = '（摘要產生失敗：' + ((e && e.message) || e) + '）'; }
    if (P !== myP) return;
    P.sumBusy = false; renderThread();
    if (P.sumWaiters) { var w = P.sumWaiters; P.sumWaiters = null; w.forEach(function (f) { f(); }); }
  }
  function waitSummary() { if (!P || !P.sumBusy) return Promise.resolve(); return new Promise(function (r) { (P.sumWaiters = P.sumWaiters || []).push(r); }); }

  async function persist() {
    if (!P || !P.thread.saved || !P.thread.messages.length) return;
    try { P.thread.updatedAt = Date.now(); await putThread(P.thread); }
    catch (e) { toast('⚠️ 子對話保存失敗：' + ((e && e.message) || e), 5000); }
  }

  async function ask(text) {
    if (!P || P.busy) return;
    text = String(text || '').trim(); if (!text) return;
    if (lvLocked()) { toast('請先解鎖'); return; }
    var th = P.thread, myP = P;
    P.err = ''; P.busy = true;
    th.messages.push({ sender: 'user', text: text, at: Date.now() });
    P.input.value = ''; renderThread();
    try {
      await waitSummary();
      var hist = th.messages.slice(0, -1).map(function (m) { return { sender: m.sender === 'user' ? 'user' : 'ai', text: m.text }; });
      var r = await callModel(th.model, buildPrompt(th, text), { customHistory: hist, rawUserText: text });
      if (P !== myP) return;
      th.messages.push({ sender: 'ai', text: stripNote(r.text) || '（沒有回覆內容）', at: Date.now(), model: th.model || '' });
      P.busy = false; renderThread();
      await persist();
    } catch (e) {
      if (P !== myP) return;
      P.busy = false; P.err = (e && e.message) || String(e); renderThread();
    }
  }

  function bringBack(i) {
    if (!P) return;
    var th = P.thread, a = th.messages[i], q = null;
    for (var k = i - 1; k >= 0; k--) if (th.messages[k].sender === 'user') { q = th.messages[k]; break; }
    var s = st();
    if (s && String(s.currentSessionId || 'legacy') !== th.parentSessionId) { toast('目前開著的不是原本那個對話，已插到目前的對話', 4000); }
    var quote = short(th.selection, 600).split('\n').map(function (l) { return '> ' + l; }).join('\n');
    var body = '💡 **問問 Nova**\n\n' + quote + '\n\n**問：**' + (q ? q.text : '') + '\n\n' + a.text;
    try { window.addMessage(body, 'ai'); toast('已帶回主對話'); } catch (e) { toast('帶回失敗：' + ((e && e.message) || e)); }
  }

  function settingsPop() {
    if (!P) return;
    if (P.pop) { P.pop.remove(); P.pop = null; return; }
    var c = getConfig(), pop = el('div', { class: 'ap-pop' });
    function sel(val, on) { var s = el('select', { style: 'max-width:none;width:100%;' }); modelChoices().forEach(function (o) { s.appendChild(el('option', { value: o[0] }, o[1])); }); s.value = val; if (s.value !== val) s.value = ''; s.onchange = function () { on(s.value); }; return s; }
    pop.appendChild(el('div', { style: 'font-weight:600;' }, '問問 Nova 設定'));
    pop.appendChild(el('div', null, '摘要模型'));
    pop.appendChild(sel(c.sumModel, function (v) { c.sumModel = v; saveConfig(c); }));
    pop.appendChild(el('div', null, '回答模型（新開的子視窗預設用這個）'));
    pop.appendChild(sel(c.askModel, function (v) { c.askModel = v; saveConfig(c); }));
    var lab = el('label', { style: 'display:flex;gap:6px;align-items:center;' });
    var ck = el('input', { type: 'checkbox', checked: c.save }); ck.onchange = function () { c.save = ck.checked; saveConfig(c); };
    lab.appendChild(ck); lab.appendChild(el('span', null, '新開的子對話預設保存'));
    pop.appendChild(lab);
    pop.appendChild(el('div', { style: 'opacity:.7;' }, '已保存的子對話存在這支手機（不加密），不在主對話列表，也不會進主對話的記憶；完整備份目前不包含它們。私密對話裡一律只用 Grok 回答與摘要。'));
    pop.appendChild(el('button', { class: 'ap-btn', onclick: function () { pop.remove(); P.pop = null; } }, '關閉'));
    P.root.appendChild(pop); P.pop = pop;
  }

  async function savedPop() {
    if (!P) return;
    if (P.pop) { P.pop.remove(); P.pop = null; return; }
    var pop = el('div', { class: 'ap-pop', style: 'max-height:60vh;overflow:auto;' });
    pop.appendChild(el('div', { style: 'font-weight:600;' }, '📚 已保存的子對話'));
    P.root.appendChild(pop); P.pop = pop;
    var list = [];
    try { list = await listSaved(); } catch (e) { pop.appendChild(el('div', null, '讀取失敗：' + ((e && e.message) || e))); return; }
    if (!list.length) pop.appendChild(el('div', { style: 'opacity:.7;' }, '還沒有保存的子對話。'));
    list.forEach(function (t) {
      var row = el('div', { style: 'border:1px solid var(--nv-border,#334155);border-radius:8px;padding:6px 8px;display:flex;flex-direction:column;gap:4px;' });
      var firstQ = (t.messages || []).filter(function (m) { return m.sender === 'user'; })[0];
      row.appendChild(el('div', { style: 'font-weight:600;' }, short(firstQ ? firstQ.text : t.selection, 60)));
      row.appendChild(el('div', { style: 'opacity:.65;font-size:11px;' }, t.parentTitle + '｜' + new Date(t.updatedAt || t.createdAt).toLocaleString()));
      var acts = el('div', { style: 'display:flex;gap:6px;' });
      acts.appendChild(el('button', { class: 'ap-btn', onclick: function () { pop.remove(); P.pop = null; P.thread = t; P.thread.saved = true; P.err = ''; renderThread(); } }, '打開'));
      acts.appendChild(el('button', { class: 'ap-btn', onclick: async function () { try { await delThread(t.id); row.remove(); if (P && P.thread.id === t.id) { P.thread.saved = false; renderThread(); } } catch (e) { toast('刪除失敗'); } } }, '刪除'));
      row.appendChild(acts); pop.appendChild(row);
    });
  }

  function fillModels(selEl) { selEl.textContent = ''; modelChoices().forEach(function (o) { selEl.appendChild(el('option', { value: o[0] }, o[1])); }); }
  function build() {
    ensureStyle();
    var root = el('div', { id: 'nova-askp' });
    try { var w = parseInt(localStorage.getItem('nova_askpanel_w'), 10); if (w >= 300 && w <= 1200) root.style.setProperty('--askp-w', w + 'px'); } catch (e) { /* */ }
    var drag = el('div', { class: 'ap-drag', title: '拖曳調整寬度' });
    drag.addEventListener('mousedown', function (e) {
      e.preventDefault();
      function mv(ev) { var w2 = Math.max(300, Math.min(Math.min(1200, window.innerWidth - 40), window.innerWidth - ev.clientX)); root.style.setProperty('--askp-w', w2 + 'px'); }
      function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); try { localStorage.setItem('nova_askpanel_w', String(parseInt(getComputedStyle(root).width, 10))); } catch (x) { /* */ } }
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
    root.appendChild(drag);
    var hd = el('div', { class: 'ap-hd' });
    hd.appendChild(el('div', { class: 'ap-title' }, '💡 問問 Nova'));
    var privTag = el('span', { class: 'ap-priv', style: 'display:none;' }, '🔒 私密：只用 Grok'); hd.appendChild(privTag);
    var modelSel = el('select', { title: '這個子對話用的回答模型' });
    fillModels(modelSel);
    modelSel.onchange = function () { if (P) { P.thread.model = modelSel.value; persist(); } };
    hd.appendChild(modelSel);
    var saveLab = el('label', { style: 'display:flex;gap:4px;align-items:center;font-size:12px;', title: '開著：回答完會存起來，之後可以從 📚 打開；關著：關掉就消失' });
    var saveChk = el('input', { type: 'checkbox' });
    saveChk.onchange = async function () {
      if (!P) return;
      P.thread.saved = saveChk.checked;
      if (saveChk.checked) { await persist(); if (P.thread.messages.length) toast('已保存這個子對話'); }
      else { try { await delThread(P.thread.id); } catch (e) { /* 本來就沒存 */ } }
    };
    saveLab.appendChild(saveChk); saveLab.appendChild(el('span', null, '保存'));
    hd.appendChild(saveLab);
    hd.appendChild(el('button', { class: 'ap-btn', title: '已保存的子對話', onclick: savedPop }, '📚'));
    hd.appendChild(el('button', { class: 'ap-btn', title: '設定：摘要模型、回答模型、預設是否保存', onclick: settingsPop }, '⚙'));
    hd.appendChild(el('button', { class: 'ap-btn', title: '關閉（沒保存的子對話會消失）', onclick: function () { close(); } }, '✕'));
    root.appendChild(hd);
    var body = el('div', { class: 'ap-body' }); root.appendChild(body);
    var ft = el('div', { class: 'ap-ft' });
    var quick = el('div', { class: 'ap-quick' });
    [['解釋這段', '請用簡單的方式解釋選取的這段內容。'], ['這段有沒有錯？', '選取的這段內容有沒有錯誤、遺漏或需要注意的地方？'], ['延伸說明', '針對選取的這段內容，延伸說明相關的重點與實際做法。']].forEach(function (q) {
      quick.appendChild(el('button', { class: 'ap-btn', onclick: function () { ask(q[1]); } }, q[0]));
    });
    ft.appendChild(quick);
    var input = el('textarea', { placeholder: '問這段內容…（也可以問其他問題），按「送出」' });
    input.addEventListener('keydown', function (e) {   // Android ③：Enter 換行；實體鍵盤 Ctrl+Enter 送出
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); ask(input.value); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    ft.appendChild(input);
    var sendBtn = el('button', { class: 'ap-btn', style: 'align-self:flex-end;padding:5px 14px;', onclick: function () { ask(input.value); } }, '送出');
    ft.appendChild(sendBtn);
    root.appendChild(ft);
    document.body.appendChild(root);
    return { root: root, body: body, input: input, modelSel: modelSel, saveChk: saveChk, sendBtn: sendBtn, privTag: privTag };
  }

  // ★ v1.0.1：子視窗頂端對齊對話訊息區（#chat-container）的上緣，不蓋到標題列、對話標題列與上方的狀態列
  function placeTop() {
    if (!P || !P.root) return;
    var top = 0;
    try {
      var tb = document.getElementById('nova-titlebar');
      if (tb && tb.offsetParent !== null) { var r1 = tb.getBoundingClientRect(); if (r1.height > 0) top = Math.max(top, r1.bottom); }
      var cc = document.getElementById('chat-container');
      if (cc && cc.offsetParent !== null) { var r2 = cc.getBoundingClientRect(); if (r2.top > 0 && r2.top < window.innerHeight * 0.4) top = Math.max(top, r2.top); }
    } catch (e) { /* */ }
    P.root.style.setProperty('--askp-top', Math.round(top) + 'px');
  }
  function open(selection, msgId) {
    if (lvLocked()) { toast('請先解鎖'); return; }
    selection = String(selection || '').trim();
    if (!selection) { toast('請先在對話裡選取一段文字'); return; }
    if (!P) P = build(); else if (P.pop) { P.pop.remove(); P.pop = null; }
    P.thread = newThread(selection, msgId); P.busy = false; P.err = '';
    if (!choiceOk(P.thread.model)) P.thread.model = '';
    fillModels(P.modelSel);
    placeTop();
    if (!HIST) { try { history.pushState({ novaAskPanel: 1 }, ''); HIST = true; } catch (e) { /* */ } }
    renderThread();
    refreshSummary(false);
    setTimeout(function () { try { P && P.input.focus(); } catch (e) { /* */ } }, 50);
  }

  function boot() {
    window.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('mousedown', function (e) { if (MENU && !MENU.contains(e.target)) hideMenu(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideMenu(); }, true);
    window.addEventListener('blur', hideMenu);
    window.addEventListener('resize', function () { placeTop(); });
    document.addEventListener('scroll', hideMenu, true);
    window.addEventListener('popstate', function () { if (P && HIST) { HIST = false; close(true); } });   // Android ②
    // Android ①：拖曳選取把手時更新 PENDING（長按選單已顯示時，按「問問 Nova」用最新的選取）
    var _scT = null;
    document.addEventListener('selectionchange', function () {
      clearTimeout(_scT);
      _scT = setTimeout(function () { var c = currentPick(); if (c) PENDING = c; var m = document.getElementById('nova-copy-menu'); if (m && m.style.display !== 'none') showAskItem(m, !!(c || PENDING)); }, 250);
    });
    // 本機資料鎖上時（連點 ∞ 鎖定會重新載入頁面）保險：收起子視窗
    window.addEventListener('nova-localvault-unlocked', function () { /* 解鎖後不用特別處理 */ });
  }

  window.NovaAskPanel = {
    version: VERSION, open: open, close: close, getConfig: getConfig, saveConfig: saveConfig, listSaved: listSaved,
    _t: { privNow: privNow, currentPick: currentPick, buildPrompt: buildPrompt, resolveModel: resolveModel, msgIdFromNode: msgIdFromNode, getSummary: getSummary, sumKey: sumKey, state: function () { return P; }, ask: ask, putThread: putThread }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
