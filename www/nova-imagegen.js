/* ═════════════════════════════════════════════════════════════════
   nova-imagegen.js — NOVA Android「生圖模式」（跟 index.html 放同一個資料夾 www/）
   版本：v1.3.0
   版本紀錄：
   v1.3.0 - App v2.6.214。新增「✏️ 編輯圖片」（移植自 nova-desktop nova-imagegen.js v1.2.0；使用者要求：生圖功能要能讀入圖片，並用一句話讓 AI 編輯圖片）：
            ① 生圖畫面最上面多「✨ 生成／✏️ 編輯圖片」切換。編輯模式：要編輯的圖片（「選擇圖片」從相簿／檔案挑；或從生成結果按「✏️ 編輯」；
               或從「最近生成」點一張帶進來；最大邊 2048 送出）、要怎麼改（一句話，下面有常用快速指令可點）、附加參考圖（選填，第一張永遠是要編輯的圖）、
               模型（Gemini 全系列／Grok Imagine，Grok 一次只吃編輯圖本身）、比例預設「維持原圖比例」、解析度、一次出幾個版本（1～4）。
            ② 連續編輯：結果按「以此繼續改」就變成新的底圖，上方有版本列（原圖 → 第 1 次 → 第 2 次…），點任何一版都能回到那一版重新改；
               結果卡多「⇆ 對比」切換看改前／改後；「存這一版」把目前的底圖存下來。
            ③ 編輯結果跟生成結果一樣：儲存、送到對話、存進「最近生成」（描述前面標 ✏️，Drive 備份與跨裝置同步照舊；檔名 NOVA_EDIT_…）。
            ④ 生成模式沒有改；兩個模式的描述草稿分開記（nova_imggen_edit_draft）。
            【手機版調整】版面維持手機單欄（結果在最上面）；拿掉電腦版的 Ctrl+V／拖曳說明；「最近生成」帶圖進來時，本機檔不在就從 Drive 抓回。
            【限制】Gemini／Grok 是整張重新生成，不是逐像素修改，改動外的地方仍可能有細微差異；人臉、文字等可能被安全審查擋下；沒有在真實金鑰上實測。
   v1.2.0 - App v2.6.118。a. 生圖歷史（最近生成）完整備份：每張生成的圖片自動上傳到 Google Drive「NOVA 圖片」資料夾，歷史清單（提示詞、模型、比例…）
            經 NovaDataSync 以 NOVA_ImageGen_Sync.json 同步；重新安裝 App 並連上 Google 後，歷史清單會回來，縮圖需要時從 Drive 補抓回本機。
            歷史上限由 24 張放寬到 300 張，縮圖改為捲到才載入。b. 最近生成可手動刪除：右上「管理」→ 點選圖片 → 刪除（可全選／清空）；
            會移除清單項目、本機檔案（若該圖已送到對話則保留檔案）並把 Drive 備份移到垃圾桶（30 天內可還原）。
   v1.1.0 - App v2.6.69。生圖模型、圖片風格、圖片比例、解析度、生成張數全部改成下拉選單（原為晶片／卡片按鈕）。
   v1.0.0 - App v2.6.68。新增專門生成圖片的全螢幕介面（＋選單 →「生圖」）：
            a. 圖片描述　b. Gemini／Grok 生圖模型選擇　c. 解析度（依模型列出可用尺寸，並顯示約略像素）
            d. 圖片比例（依模型列出，附形狀預覽）　e. 參考圖片上傳（自動縮圖，數量依模型）
            f. 圖片風格（15 種：真實相片、電影感、動漫、3D、水彩…，以英文風格提示詞附加在描述後面）　g. 張數 1～4
            結果可：儲存到手機、送到對話、當作參考圖再生成、放大檢視；最近 24 張有歷史紀錄。
            配色全部使用 nova-ui.css 的 --nv-* 色票（黑夜／白晝自動切換），按鈕自帶 nv-keep 避免被白晝無框規則吃掉。
            這個檔案自己呼叫 API（Gemini generateContent／Grok images），不經過聊天流程，不影響既有的對話生圖。
            參數不被模型接受（HTTP 400）時自動降級重試：先去掉 imageSize，再去掉整個 imageConfig（比例改寫進提示詞）。
   對外：window.NovaImageGen = { open, close, version }；window.openImageGen()
   依賴：appState.keys.gemini／grok、NovaImageStore、addMessage、downloadDataUriFile、showToast（皆為 index.html 既有）
   ═════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (window.NovaImageGen) return;
    var W = window, D = document;
    var PREF_KEY = 'nova_imggen_prefs', HIST_KEY = 'nova_imggen_hist', DRAFT_KEY = 'nova_imggen_draft';
    var PROXY = 'https://grokcaller.kirishimatoka00.workers.dev/';

    function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
    function toast(m, t) { try { if (typeof W.showToast === 'function') W.showToast(m, t || 3000); } catch (e) { /* ignore */ } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    /* ───────── 模型能力表 ─────────
       cfg: 'full'＝可帶 imageConfig（比例＋解析度）；'ratio'＝只帶比例；'size'＝Grok 以 WxH 表達；maxRef＝參考圖上限 */
    var R10 = ['1:1', '4:5', '5:4', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'];
    var RG = ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '2:1', '1:2'];
    var MODELS = [
        { id: 'gemini-nano-banana-2.1', prov: 'gemini', name: 'Nano Banana 2.1', desc: '最新主力：速度與品質平衡，支援多張參考圖', sizes: ['512', '1K', '2K', '4K'], ratios: R10, cfg: 'full', maxRef: 10, ver: 'v1alpha' },
        { id: 'gemini-3-pro-image', prov: 'gemini', name: 'Gemini 3 Pro Image', desc: '最高品質，文字排版與細節最佳', sizes: ['1K', '2K', '4K'], ratios: R10, cfg: 'full', maxRef: 14, ver: 'v1alpha' },
        { id: 'gemini-3.1-flash-lite-image', prov: 'gemini', name: '3.1 Flash-Lite Image', desc: '最省額度、最快，適合草稿與大量嘗試', sizes: ['1K'], ratios: R10, cfg: 'full', maxRef: 10, ver: 'v1alpha' },
        { id: 'gemini-2.5-flash-image', prov: 'gemini', name: '2.5 Flash Image', desc: '舊版穩定款（官方預定 2027-03 停用），固定約 1K', sizes: ['1K'], ratios: R10, cfg: 'ratio', maxRef: 3, ver: 'v1beta' },
        { id: 'grok-imagine-image-2.0', prov: 'grok', name: 'Grok Imagine 2.0', desc: 'xAI 新版繪圖，風格鮮明、人物表現佳', sizes: ['1K', '2K'], ratios: RG, cfg: 'size', maxRef: 1 },
        { id: 'grok-imagine-image', prov: 'grok', name: 'Grok Imagine', desc: 'xAI 前代繪圖模型', sizes: ['1K', '2K'], ratios: RG, cfg: 'size', maxRef: 1 }
    ];
    function modelOf(id) { for (var i = 0; i < MODELS.length; i++) if (MODELS[i].id === id) return MODELS[i]; return MODELS[0]; }

    var SIZE_LABEL = { '512': '0.5K', '1K': '1K', '2K': '2K', '4K': '4K' };
    var SIZE_BASE = { '512': 512, '1K': 1024, '2K': 2048, '4K': 4096 };

    /* ───────── 風格 ───────── */
    var STYLES = [
        { id: 'auto', e: '🎲', n: '自動', p: '' },
        { id: 'real', e: '📷', n: '真實相片', p: 'Photorealistic photograph, natural lighting, realistic textures and skin detail, shot on a full-frame camera with a 50mm lens, sharp focus, true-to-life colors.' },
        { id: 'cinema', e: '🎬', n: '電影感', p: 'Cinematic still frame, anamorphic lens, dramatic lighting, shallow depth of field, color graded, subtle film grain.' },
        { id: 'anime', e: '🌸', n: '動漫', p: 'Japanese anime illustration style, clean line art, vibrant cel shading, detailed background.' },
        { id: '3d', e: '🧊', n: '3D 渲染', p: 'High-quality 3D render, physically based materials, soft global illumination, polished look.' },
        { id: 'water', e: '💧', n: '水彩', p: 'Watercolor painting, soft washes of color, visible paper texture, delicate gradients.' },
        { id: 'oil', e: '🎨', n: '油畫', p: 'Classic oil painting, rich brush strokes, painterly texture, museum quality.' },
        { id: 'pixel', e: '👾', n: '像素風', p: 'Pixel art, limited color palette, crisp pixels, retro video game aesthetic.' },
        { id: 'line', e: '✏️', n: '線稿', p: 'Minimal black ink line drawing on a white background, clean confident lines, no shading.' },
        { id: 'clay', e: '🧸', n: '黏土', p: 'Cute claymation style, handmade clay figures, soft studio lighting, tactile fingerprint texture.' },
        { id: 'film', e: '🎞️', n: '復古底片', p: 'Vintage 35mm film photograph, analog grain, faded colors, light leaks, nostalgic mood.' },
        { id: 'cyber', e: '🌃', n: '賽博龐克', p: 'Cyberpunk mood, glowing neon lights, rain-soaked reflections, futuristic city atmosphere.' },
        { id: 'concept', e: '🏔️', n: '概念藝術', p: 'Epic concept art, matte painting, highly detailed environment design, dramatic composition.' },
        { id: 'product', e: '📦', n: '產品攝影', p: 'Professional product photography, clean studio background, softbox lighting, crisp detail, commercial advertising quality.' },
        { id: 'vector', e: '🖼️', n: '向量插畫', p: 'Flat vector illustration, bold shapes, clean modern design, cohesive color palette.' }
    ];
    function styleOf(id) { for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i]; return STYLES[0]; }

    /* ───────── 狀態 ───────── */
    var P = { model: 'gemini-nano-banana-2.1', ratio: '1:1', size: '1K', style: 'auto', count: 1, prompt: '', refs: [], results: [], busy: false, open: false, viewer: null, histOpen: false,
        mode: 'gen', vers: [], vIdx: -1, editPrompt: '', eRatio: 'keep', fileFor: 'ref' };   // ★ v1.3.0：mode gen／edit；vers＝編輯版本鏈（[0] 是原圖）
    var EDIT_DRAFT_KEY = 'nova_imggen_edit_draft';
    var QUICK = ['移除背景，改成純白背景', '把背景換成', '移除畫面中的', '改成夜晚的氛圍', '提高畫質、讓細節更清楚', '移除圖片上的文字', '改成動漫風格', '把顏色改成', '加上文字「」'];
    function base() { return P.vers[P.vIdx] || null; }
    var root = null;

    function loadPrefs() {
        try {
            var o = JSON.parse(lsGet(PREF_KEY, '{}')) || {};
            if (o.model) P.model = o.model; if (o.ratio) P.ratio = o.ratio; if (o.size) P.size = o.size;
            if (o.style) P.style = o.style; if (o.count) P.count = Math.max(1, Math.min(4, +o.count || 1));
            if (o.mode === 'edit') P.mode = 'edit'; if (o.eRatio) P.eRatio = o.eRatio;
        } catch (e) { /* ignore */ }
        P.prompt = lsGet(DRAFT_KEY, '');
        P.editPrompt = lsGet(EDIT_DRAFT_KEY, '');
        clamp();
    }
    function savePrefs() { lsSet(PREF_KEY, JSON.stringify({ model: P.model, ratio: P.ratio, size: P.size, style: P.style, count: P.count, mode: P.mode, eRatio: P.eRatio })); }
    function clamp() {
        var m = modelOf(P.model); P.model = m.id;
        if (m.ratios.indexOf(P.ratio) < 0) P.ratio = '1:1';
        if (P.eRatio !== 'keep' && m.ratios.indexOf(P.eRatio) < 0) P.eRatio = 'keep';
        if (m.sizes.indexOf(P.size) < 0) P.size = m.sizes.indexOf('1K') >= 0 ? '1K' : m.sizes[0];
    }

    /* ───────── 尺寸計算（約略像素） ───────── */
    function dims(m, size, ratio) {
        var rp = ratio.split(':'), rw = +rp[0], rh = +rp[1], base = SIZE_BASE[size] || 1024;
        if (m.prov === 'grok') {
            var w, h; if (rw >= rh) { w = base; h = base * rh / rw; } else { h = base; w = base * rw / rh; }
            return [Math.round(w / 64) * 64, Math.round(h / 64) * 64];
        }
        var k = Math.sqrt(rw / rh);
        return [Math.round(base * k / 16) * 16, Math.round(base / k / 16) * 16];
    }

    /* ───────── 樣式 ───────── */
    var CSS = '' +
        '#nig-root{position:fixed;inset:0;z-index:99990;display:none;flex-direction:column;background:var(--nv-canvas,#020617);color:var(--nv-text,#f1f5f9);font-family:var(--nv-font,system-ui,sans-serif);-webkit-tap-highlight-color:transparent}' +
        '#nig-root.nig-open{display:flex}' +
        '#nig-root *{box-sizing:border-box}' +
        '#nig-root .nig-top{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px 8px;border-bottom:1px solid var(--nv-line,#1e293b);background:var(--nv-chrome,#0f172a)}' +
        '#nig-root .nig-title{flex:1;font-size:17px;font-weight:700;letter-spacing:.2px;display:flex;align-items:center;gap:8px}' +
        '#nig-root .nig-title small{font-size:11px;font-weight:600;color:var(--nv-accent-text,#60a5fa);background:var(--nv-accent-soft,rgba(59,130,246,.14));padding:2px 8px;border-radius:999px}' +
        'html:root body #nig-root .nig-ib{width:40px;height:40px;border-radius:12px;border:0 !important;background:transparent !important;color:var(--nv-text-2,#cbd5e1) !important;display:inline-flex;align-items:center;justify-content:center;font-size:20px;cursor:pointer;box-shadow:none !important}' +
        'html:root body #nig-root .nig-ib:active{background:var(--nv-active,rgba(148,163,184,.17)) !important}' +
        '#nig-root .nig-scroll{flex:1 1 auto;overflow-y:auto;overflow-x:hidden;padding:12px 12px 24px;-webkit-overflow-scrolling:touch}' +
        '#nig-root .nig-card{background:var(--nv-card,#0f172a);border:1px solid var(--nv-line,#1e293b);border-radius:16px;padding:12px;margin-bottom:12px}' +
        '#nig-root .nig-lb{display:flex;align-items:center;justify-content:space-between;margin:0 2px 8px;font-size:12px;font-weight:700;letter-spacing:.4px;color:var(--nv-muted,#94a3b8)}' +
        '#nig-root .nig-lb em{font-style:normal;font-weight:500;color:var(--nv-faint,#7c8aa0);font-size:11px}' +
        '#nig-root textarea.nig-ta{width:100%;min-height:112px;max-height:240px;resize:none;border:0;outline:none;background:transparent;color:var(--nv-text,#f1f5f9);font:inherit;font-size:16px;line-height:1.55;padding:2px}' +
        '#nig-root textarea.nig-ta::placeholder{color:var(--nv-faint,#7c8aa0)}' +
        '#nig-root .nig-row{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}' +
        '#nig-root .nig-row::-webkit-scrollbar{display:none}' +
        'html:root body #nig-root .nig-chip{flex:0 0 auto;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--nv-line-strong,#334155) !important;background:var(--nv-card-2,#1e293b) !important;color:var(--nv-text-2,#cbd5e1) !important;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:6px;cursor:pointer;box-shadow:none !important;white-space:nowrap}' +
        'html:root body #nig-root .nig-chip.on{border-color:var(--nv-accent,#3b82f6) !important;background:var(--nv-accent-soft,rgba(59,130,246,.14)) !important;color:var(--nv-accent-text,#60a5fa) !important}' +
        'html:root body #nig-root .nig-chip:active{transform:scale(.97)}' +
        '#nig-root .nig-shape{display:inline-block;border:1.5px solid currentColor;border-radius:3px;opacity:.85}' +
        '#nig-root .nig-seg{display:flex;padding:3px;border-radius:12px;background:var(--nv-card-2,#1e293b);margin-bottom:10px}' +
        'html:root body #nig-root .nig-seg button{flex:1;min-height:36px;border:0 !important;border-radius:9px;background:transparent !important;color:var(--nv-muted,#94a3b8) !important;font-size:13px;font-weight:700;cursor:pointer;box-shadow:none !important}' +
        'html:root body #nig-root .nig-seg button.on{background:var(--nv-card,#0f172a) !important;color:var(--nv-text,#f1f5f9) !important;box-shadow:var(--nv-shadow-sm,0 1px 2px rgba(0,0,0,.3)) !important}' +
        'html:root body #nig-root .nig-model{width:100%;text-align:left;display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-radius:12px;border:1px solid var(--nv-line-strong,#334155) !important;background:transparent !important;color:var(--nv-text,#f1f5f9) !important;cursor:pointer;box-shadow:none !important}' +
        'html:root body #nig-root .nig-model:last-child{margin-bottom:0}' +
        'html:root body #nig-root .nig-model.on{border-color:var(--nv-accent,#3b82f6) !important;background:var(--nv-accent-soft,rgba(59,130,246,.14)) !important}' +
        '#nig-root .nig-dot{flex:0 0 18px;height:18px;border-radius:50%;border:2px solid var(--nv-line-strong,#334155)}' +
        '#nig-root .nig-model.on .nig-dot{border:5px solid var(--nv-accent,#3b82f6)}' +
        '#nig-root .nig-mn{font-size:14px;font-weight:700}' +
        '#nig-root .nig-md{font-size:12px;color:var(--nv-muted,#94a3b8);margin-top:2px;line-height:1.4}' +
        '#nig-root .nig-refs{display:flex;gap:8px;overflow-x:auto;padding:2px;scrollbar-width:none}' +
        '#nig-root .nig-refs::-webkit-scrollbar{display:none}' +
        '#nig-root .nig-ref{position:relative;flex:0 0 72px;height:72px;border-radius:12px;overflow:hidden;border:1px solid var(--nv-line-strong,#334155)}' +
        '#nig-root .nig-ref img{width:100%;height:100%;object-fit:cover;display:block}' +
        'html:root body #nig-root .nig-ref button{position:absolute;top:3px;right:3px;width:22px;height:22px;border-radius:50%;border:0 !important;background:rgba(0,0,0,.62) !important;color:#fff !important;font-size:12px;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}' +
        'html:root body #nig-root .nig-add{flex:0 0 72px;height:72px;border-radius:12px;border:1.5px dashed var(--nv-line-strong,#334155) !important;background:transparent !important;color:var(--nv-muted,#94a3b8) !important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;cursor:pointer}' +
        'html:root body #nig-root .nig-add i{font-size:20px}' +
        '#nig-root .nig-f{display:block;margin-bottom:12px}#nig-root .nig-f:last-child{margin-bottom:0}' +
        '#nig-root .nig-fl{display:block;margin:0 2px 6px;font-size:12px;font-weight:700;letter-spacing:.4px;color:var(--nv-muted,#94a3b8)}' +
        '#nig-root .nig-sw{position:relative;display:block}' +
        '#nig-root .nig-sw i{position:absolute;right:12px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--nv-muted,#94a3b8);font-size:16px}' +
        'html:root body #nig-root select.nig-sel{width:100%;min-height:46px;padding:0 36px 0 14px;border-radius:12px;border:1px solid var(--nv-line-strong,#334155) !important;background:var(--nv-card-2,#1e293b) !important;color:var(--nv-text,#f1f5f9) !important;font:inherit;font-size:15px;font-weight:600;outline:none;-webkit-appearance:none;appearance:none;box-shadow:none !important;text-overflow:ellipsis}' +
        'html:root body #nig-root select.nig-sel:focus{border-color:var(--nv-accent,#3b82f6) !important}' +
        '#nig-root select.nig-sel option,#nig-root select.nig-sel optgroup{background:var(--nv-card,#0f172a);color:var(--nv-text,#f1f5f9)}' +
        '#nig-root .nig-two{display:grid;grid-template-columns:1fr 1.5fr;gap:10px}#nig-root .nig-two .nig-f{margin-bottom:6px}' +
        '#nig-root .nig-hint{font-size:11.5px;color:var(--nv-faint,#7c8aa0);line-height:1.5;margin:6px 2px 0}' +
        '#nig-root .nig-bar{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 10px);border-top:1px solid var(--nv-line,#1e293b);background:var(--nv-chrome,#0f172a)}' +
        '#nig-root .nig-sum{flex:1;min-width:0;font-size:12px;line-height:1.45;color:var(--nv-muted,#94a3b8)}' +
        '#nig-root .nig-sum b{display:block;color:var(--nv-text,#f1f5f9);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        'html:root body #nig-root .nig-go{flex:0 0 auto;min-height:48px;padding:0 22px;border-radius:14px;border:0 !important;background:var(--nv-accent,#3b82f6) !important;color:var(--nv-on-accent,#fff) !important;font-size:16px;font-weight:800;display:inline-flex;align-items:center;gap:8px;cursor:pointer;box-shadow:0 4px 14px color-mix(in srgb,var(--nv-accent,#3b82f6) 35%,transparent) !important}' +
        'html:root body #nig-root .nig-go:active{transform:scale(.97)}' +
        'html:root body #nig-root .nig-go[disabled]{opacity:.55}' +
        '#nig-root .nig-res{display:grid;gap:10px;margin-bottom:12px}' +
        '#nig-root .nig-res.c1{grid-template-columns:1fr}#nig-root .nig-res.cN{grid-template-columns:1fr 1fr}' +
        '#nig-root .nig-img{position:relative;border-radius:14px;overflow:hidden;background:var(--nv-card-2,#1e293b);border:1px solid var(--nv-line,#1e293b)}' +
        '#nig-root .nig-img>img{display:block;width:100%;height:auto;cursor:zoom-in}' +
        '#nig-root .nig-ph{display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;font-size:12px;color:var(--nv-muted,#94a3b8);min-height:140px;background:linear-gradient(110deg,var(--nv-card-2,#1e293b) 30%,var(--nv-accent-soft,rgba(59,130,246,.14)) 50%,var(--nv-card-2,#1e293b) 70%);background-size:220% 100%;animation:nigSh 1.6s linear infinite}' +
        '#nig-root .nig-ph.err{animation:none;background:var(--nv-card-2,#1e293b);color:var(--nv-danger,#ef4444);flex-direction:column;gap:6px;line-height:1.5}' +
        '@keyframes nigSh{0%{background-position:120% 0}100%{background-position:-120% 0}}' +
        '#nig-root .nig-acts{display:flex;gap:6px;padding:8px;background:var(--nv-card,#0f172a)}' +
        'html:root body #nig-root .nig-acts button{flex:1;min-height:36px;padding:0 4px;border-radius:10px;border:1px solid var(--nv-line-strong,#334155) !important;background:transparent !important;color:var(--nv-text-2,#cbd5e1) !important;font-size:11.5px;font-weight:600;cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;white-space:nowrap;min-height:48px;box-shadow:none !important}' +
        '#nig-root .nig-acts button i{font-size:16px}' +
        'html:root body #nig-root .nig-acts button:active{background:var(--nv-active,rgba(148,163,184,.17)) !important}' +
        '#nig-root .nig-cnt{display:flex;gap:8px}' +
        'html:root body #nig-root .nig-cnt button{flex:1;min-height:40px;border-radius:12px;border:1px solid var(--nv-line-strong,#334155) !important;background:var(--nv-card-2,#1e293b) !important;color:var(--nv-text-2,#cbd5e1) !important;font-size:14px;font-weight:700;cursor:pointer;box-shadow:none !important}' +
        'html:root body #nig-root .nig-cnt button.on{border-color:var(--nv-accent,#3b82f6) !important;background:var(--nv-accent-soft,rgba(59,130,246,.14)) !important;color:var(--nv-accent-text,#60a5fa) !important}' +
        '#nig-root .nig-ov{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.88);display:flex;flex-direction:column}' +
        '#nig-root .nig-ov .nig-vimg{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px}' +
        '#nig-root .nig-ov img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px}' +
        'html:root body #nig-root .nig-ov .nig-ib{color:#fff !important;margin:calc(env(safe-area-inset-top,0px) + 8px) 8px 0 auto}' +
        '#nig-root .nig-sheet{position:absolute;left:0;right:0;bottom:0;max-height:78%;z-index:6;display:flex;flex-direction:column;background:var(--nv-chrome,#0f172a);border-radius:20px 20px 0 0;border-top:1px solid var(--nv-line,#1e293b);box-shadow:0 -12px 32px rgba(0,0,0,.35)}' +
        '#nig-root .nig-scrim{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.45)}' +
        '#nig-root .nig-hg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0 12px calc(env(safe-area-inset-bottom,0px) + 14px);overflow-y:auto}' +
        '#nig-root .nig-ht{aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--nv-card-2,#1e293b);border:1px solid var(--nv-line,#1e293b);cursor:pointer}' +
        '#nig-root .nig-ht img{width:100%;height:100%;object-fit:cover;display:block}' +
        '#nig-root .nig-base{position:relative;border-radius:14px;overflow:hidden;background:var(--nv-card-2,#1e293b);display:flex;align-items:center;justify-content:center;min-height:160px}' +
        '#nig-root .nig-base img{display:block;max-width:100%;max-height:360px;object-fit:contain;cursor:zoom-in}' +
        'html:root body #nig-root .nig-pick{width:100%;min-height:150px;border-radius:14px;border:1.5px dashed var(--nv-line-strong,#334155) !important;background:transparent !important;color:var(--nv-muted,#94a3b8) !important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:13px;cursor:pointer}' +
        'html:root body #nig-root .nig-pick i{font-size:30px}' +
        '#nig-root .nig-vers{display:flex;gap:6px;overflow-x:auto;padding:8px 2px 2px;scrollbar-width:none}' +
        '#nig-root .nig-vers::-webkit-scrollbar{display:none}' +
        '#nig-root .nig-ver{flex:0 0 auto;width:58px;cursor:pointer;text-align:center;font-size:10.5px;color:var(--nv-muted,#94a3b8)}' +
        '#nig-root .nig-ver img{width:58px;height:58px;object-fit:cover;border-radius:9px;border:2px solid transparent;display:block;margin-bottom:2px}' +
        '#nig-root .nig-ver.on img{border-color:var(--nv-accent,#3b82f6)}#nig-root .nig-ver.on{color:var(--nv-accent-text,#60a5fa);font-weight:700}' +
        '#nig-root .nig-bact{display:flex;gap:6px;margin-top:8px}' +
        'html:root body #nig-root .nig-bact button{flex:1;min-height:34px;border-radius:10px;border:1px solid var(--nv-line-strong,#334155) !important;background:transparent !important;color:var(--nv-text-2,#cbd5e1) !important;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px}' +
        'html:root body #nig-root .nig-qk{flex:0 0 auto;min-height:32px;padding:0 11px;border-radius:999px;border:1px solid var(--nv-line-strong,#334155) !important;background:var(--nv-card-2,#1e293b) !important;color:var(--nv-text-2,#cbd5e1) !important;font-size:12px;cursor:pointer;white-space:nowrap}' +
        '#nig-root .nig-qks{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
        '#nig-root .nig-ht{position:relative}' +
        '#nig-root .nig-ht.sel{outline:2px solid var(--nv-accent,#3b82f6);outline-offset:-2px}' +
        '#nig-root .nig-chk{position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.5);border:2px solid #fff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px}' +
        '#nig-root .nig-ht.sel .nig-chk{background:var(--nv-accent,#3b82f6)}' +
        '#nig-root .nig-hbar{display:flex;align-items:center;gap:8px;padding:0 12px 10px;font-size:13px;color:var(--nv-text-2,#cbd5e1)}' +
        '#nig-root .nig-hbar span{flex:1}' +
        'html:root body #nig-root .nig-hbar button{min-height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--nv-line-strong,#334155) !important;background:var(--nv-card-2,#1e293b) !important;color:var(--nv-text-2,#cbd5e1) !important;font-size:13px;font-weight:600}' +
        'html:root body #nig-root .nig-hbar button.danger{color:#f87171 !important;border-color:#f87171 !important}' +
        'html:root body #nig-root .nig-hbar button:disabled{opacity:.4}' +
        '#nig-root .nig-empty{padding:28px 12px;text-align:center;color:var(--nv-muted,#94a3b8);font-size:13px}';

    function injectCss() {
        if (D.getElementById('nig-style')) return;
        var s = D.createElement('style'); s.id = 'nig-style'; s.textContent = CSS; D.head.appendChild(s);
    }

    /* ───────── 畫面 ───────── */
    function shape(r) {
        var p = r.split(':'), w = +p[0], h = +p[1], max = 20, ww, hh;
        if (w >= h) { ww = max; hh = Math.max(6, Math.round(max * h / w)); } else { hh = max; ww = Math.max(6, Math.round(max * w / h)); }
        return '<span class="nig-shape" style="width:' + ww + 'px;height:' + hh + 'px"></span>';
    }
    function summary() {
        var m = modelOf(P.model), d = dims(m, P.size, P.ratio), st = styleOf(P.style);
        if (P.mode === 'edit') {
            var b = base();
            return '<b>✏️ ' + esc(m.name + (P.count > 1 ? ' ×' + P.count : '')) + '</b>' + esc((b ? (P.vIdx === 0 ? '原圖' : '第 ' + P.vIdx + ' 次修改') : '還沒選圖片') + ' · ' + (P.eRatio === 'keep' ? '維持原圖比例' : P.eRatio) + (m.sizes.length > 1 && m.prov === 'gemini' ? ' · ' + SIZE_LABEL[P.size] : ''));
        }
        var line1 = m.name + (P.count > 1 ? ' ×' + P.count : '');
        var size = m.sizes.length > 1 || m.cfg === 'size' ? SIZE_LABEL[P.size] + ' · ' : '';
        return '<b>' + esc(line1) + '</b>' + esc(P.ratio + ' · ' + size + '約 ' + d[0] + '×' + d[1] + (P.style !== 'auto' ? ' · ' + st.n : ''));
    }
    function resultsHtml() {
        if (!P.results.length) return '';
        var h = '<div class="nig-res ' + (P.results.length === 1 ? 'c1' : 'cN') + '">';
        P.results.forEach(function (r, i) {
            h += '<div class="nig-img">';
            var ar = r.ar || P.ratio.replace(':', '/');
            if (r.state === 'busy') h += '<div class="nig-ph" style="aspect-ratio:' + ar + '">' + (r.edit ? '編輯中…' : '生成中…') + '</div>';
            else if (r.state === 'err') h += '<div class="nig-ph err" style="aspect-ratio:' + ar + '"><span>⚠️ ' + esc(r.msg) + '</span></div>';
            else {
                h += '<img src="' + (r.cmp && r.before ? r.before : r.dataUri) + '" alt="" data-act="view" data-i="' + i + '">' +
                    (r.cmp ? '<div style="position:absolute;top:8px;left:8px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font-size:11px">改前</div>' : '') +
                    '<div class="nig-acts nv-keep">' +
                    '<button class="nv-keep" data-act="save" data-i="' + i + '"><i class="ph-bold ph-download-simple"></i>儲存</button>' +
                    '<button class="nv-keep" data-act="chat" data-i="' + i + '"><i class="ph-bold ph-chat-circle"></i>送對話</button>' +
                    (r.edit ? '<button class="nv-keep" data-act="cmp" data-i="' + i + '"><i class="ph-bold ph-arrows-left-right"></i>' + (r.cmp ? '看改後' : '對比') + '</button>'
                        + '<button class="nv-keep" data-act="cont" data-i="' + i + '"><i class="ph-bold ph-pencil-simple"></i>以此繼續改</button></div>'
                        : '<button class="nv-keep" data-act="asref" data-i="' + i + '"><i class="ph-bold ph-image-square"></i>當參考</button>'
                        + '<button class="nv-keep" data-act="toedit" data-i="' + i + '"><i class="ph-bold ph-pencil-simple"></i>編輯</button></div>');
            }
            h += '</div>';
        });
        return h + '</div>';
    }
    function modeSeg() {
        return '<div class="nig-seg"><button class="nv-keep' + (P.mode === 'gen' ? ' on' : '') + '" data-act="mode" data-v="gen">✨ 生成</button>'
            + '<button class="nv-keep' + (P.mode === 'edit' ? ' on' : '') + '" data-act="mode" data-v="edit">✏️ 編輯圖片</button></div>';
    }
    function editBody() {   // ★ v1.3.0
        var m = modelOf(P.model), b = base(), h = '';
        h += '<div id="nig-results">' + resultsHtml() + '</div>' + modeSeg();
        h += '<div class="nig-card"><div class="nig-lb">要編輯的圖片<em>' + (b ? (P.vIdx === 0 ? '原圖' : '第 ' + P.vIdx + ' 次修改') : '選一張圖片') + '</em></div>';
        if (!b) h += '<button class="nig-pick nv-keep" data-act="pickbase"><i class="ph-bold ph-image"></i>選擇圖片<span style="font-size:11.5px;opacity:.8">從相簿或檔案挑一張，或按右上 🕘 從「最近生成」挑</span></button>';
        else {
            h += '<div class="nig-base"><img src="' + b.dataUri + '" alt="" data-act="bview"></div>';
            if (P.vers.length > 1) h += '<div class="nig-vers">' + P.vers.map(function (v, i) { return '<div class="nig-ver' + (i === P.vIdx ? ' on' : '') + '" data-act="ver" data-i="' + i + '" title="' + esc(v.instr || '原圖') + '"><img src="' + v.dataUri + '" alt="">' + (i === 0 ? '原圖' : '第 ' + i + ' 次') + '</div>'; }).join('') + '</div>';
            h += '<div class="nig-bact"><button class="nv-keep" data-act="pickbase"><i class="ph-bold ph-swap"></i>換一張</button><button class="nv-keep" data-act="hist"><i class="ph-bold ph-clock-counter-clockwise"></i>從最近生成挑</button><button class="nv-keep" data-act="bsave"><i class="ph-bold ph-download-simple"></i>存這一版</button></div>';
        }
        h += '</div>';
        h += '<div class="nig-card"><div class="nig-lb">要怎麼改<em id="nig-cc">' + P.editPrompt.length + ' 字</em></div>' +
            '<textarea id="nig-ta" class="nig-ta" placeholder="用一句話說要怎麼改，例如：&#10;把背景換成海邊夕陽、移除左邊的路人、把衣服改成紅色、加上標題文字「夏日特賣」">' + esc(P.editPrompt) + '</textarea>' +
            '<div class="nig-qks">' + QUICK.map(function (q) { return '<button class="nig-qk nv-keep" data-act="quick" data-v="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
            '<div class="nig-hint">只會改你說的地方，其他（構圖、人物長相、光線、風格）盡量保持原樣。</div></div>';
        var maxExtra = m.prov === 'grok' ? 0 : Math.max(0, m.maxRef - 1);
        if (maxExtra) {
            h += '<div class="nig-card"><div class="nig-lb">附加參考圖（選填）<em>' + P.refs.length + ' / ' + maxExtra + '</em></div><div class="nig-refs">';
            P.refs.slice(0, maxExtra).forEach(function (r, i) { h += '<div class="nig-ref"><img src="' + r.dataUri + '" alt=""><button class="nv-keep" data-act="rmref" data-i="' + i + '" aria-label="移除">✕</button></div>'; });
            if (P.refs.length < maxExtra) h += '<button class="nig-add nv-keep" data-act="addref"><i class="ph-bold ph-plus"></i>新增</button>';
            h += '</div><div class="nig-hint">例如「把這件衣服換到他身上」「用這張的配色」——要編輯的圖固定是第 1 張。</div></div>';
        }
        var opts = function (arr, cur) { return arr.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
        var mg = '<optgroup label="Gemini">' + opts(MODELS.filter(function (x) { return x.prov === 'gemini'; }).map(function (x) { return [x.id, x.name]; }), P.model) + '</optgroup>' +
                 '<optgroup label="Grok">' + opts(MODELS.filter(function (x) { return x.prov === 'grok'; }).map(function (x) { return [x.id, x.name]; }), P.model) + '</optgroup>';
        var sel = function (key, label, inner, hint) { return '<label class="nig-f"><span class="nig-fl">' + label + '</span><span class="nig-sw"><select class="nig-sel nv-keep" data-sel="' + key + '">' + inner + '</select><i class="ph-bold ph-caret-down"></i></span>' + (hint ? '<div class="nig-hint">' + hint + '</div>' : '') + '</label>'; };
        h += '<div class="nig-card">' + sel('model', '編輯用模型', mg, esc(m.desc) + (m.prov === 'grok' ? '；Grok 只用要編輯的那張圖，輸出沿用原圖比例' : '')) +
            '<div class="nig-two">' + sel('eratio', '圖片比例', '<option value="keep"' + (P.eRatio === 'keep' ? ' selected' : '') + '>維持原圖比例</option>' + opts(m.ratios.map(function (r) { return [r, r]; }), P.eRatio)) +
            (m.prov === 'gemini' && m.sizes.length > 1 ? sel('size', '解析度', opts(m.sizes.map(function (z) { return [z, SIZE_LABEL[z]]; }), P.size)) : '<span></span>') + '</div>' +
            sel('count', '一次出幾個版本', opts([1, 2, 3, 4].map(function (n) { return [String(n), n + ' 個']; }), String(P.count))) + '</div>';
        return h;
    }
    function body() {
        if (P.mode === 'edit') return editBody();
        var m = modelOf(P.model), h = '';
        h += '<div id="nig-results">' + resultsHtml() + '</div>' + modeSeg();

        // a. 描述
        h += '<div class="nig-card"><div class="nig-lb">圖片描述<em id="nig-cc">' + P.prompt.length + ' 字</em></div>' +
            '<textarea id="nig-ta" class="nig-ta" placeholder="描述你想要的畫面：主體、場景、光線、氛圍、構圖…&#10;例如：清晨的海邊咖啡館，木質吧台，窗外有浪花，柔和的金色陽光">' + esc(P.prompt) + '</textarea></div>';

        // e. 參考圖
        h += '<div class="nig-card"><div class="nig-lb">參考圖片<em>' + P.refs.length + ' / ' + m.maxRef + '</em></div><div class="nig-refs">';
        P.refs.forEach(function (r, i) { h += '<div class="nig-ref"><img src="' + r.dataUri + '" alt=""><button class="nv-keep" data-act="rmref" data-i="' + i + '" aria-label="移除">✕</button></div>'; });
        if (P.refs.length < m.maxRef) h += '<button class="nig-add nv-keep" data-act="addref"><i class="ph-bold ph-plus"></i>新增</button>';
        h += '</div>' + (m.prov === 'grok' ? '<div class="nig-hint">Grok 有參考圖時走「圖片編輯」，輸出會沿用參考圖的比例，比例與解析度設定可能不生效。</div>' : '<div class="nig-hint">可上傳人物、商品或風格範例，描述裡可寫「把參考圖中的…改成…」。</div>') + '</div>';

        // b~g. 下拉選單
        var opts = function (arr, cur) { return arr.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
        var mg = '<optgroup label="Gemini">' + opts(MODELS.filter(function (x) { return x.prov === 'gemini'; }).map(function (x) { return [x.id, x.name]; }), P.model) + '</optgroup>' +
                 '<optgroup label="Grok">' + opts(MODELS.filter(function (x) { return x.prov === 'grok'; }).map(function (x) { return [x.id, x.name]; }), P.model) + '</optgroup>';
        var sel = function (key, label, inner, hint) { return '<label class="nig-f"><span class="nig-fl">' + label + '</span><span class="nig-sw"><select class="nig-sel nv-keep" data-sel="' + key + '">' + inner + '</select><i class="ph-bold ph-caret-down"></i></span>' + (hint ? '<span class="nig-hint">' + hint + '</span>' : '') + '</label>'; };
        h += '<div class="nig-card">' +
            sel('model', '生圖模型', mg, esc(m.desc)) +
            sel('style', '圖片風格', opts(STYLES.map(function (x) { return [x.id, x.e + ' ' + x.n]; }), P.style)) +
            '<div class="nig-two">' +
            sel('ratio', '圖片比例', opts(m.ratios.map(function (r) { return [r, r]; }), P.ratio)) +
            sel('size', '解析度', opts(m.sizes.map(function (z) { var d = dims(m, z, P.ratio); return [z, SIZE_LABEL[z] + ' · ' + d[0] + '×' + d[1]]; }), P.size)) +
            '</div>' +
            '<div class="nig-hint" style="margin:-2px 2px 10px">此模型支援解析度：' + m.sizes.map(function (z) { return SIZE_LABEL[z]; }).join('／') + '</div>' +
            sel('count', '生成張數（每張各呼叫一次）', opts([1, 2, 3, 4].map(function (n) { return [String(n), n + ' 張']; }), String(P.count))) +
            '</div>';
        return h;
    }
    function shell() {
        return '<div class="nig-top"><button class="nig-ib nv-keep" data-act="close" aria-label="關閉"><i class="ph-bold ph-x"></i></button>' +
            '<div class="nig-title">生圖模式<small>生成 · 編輯 · Gemini · Grok</small></div>' +
            '<button class="nig-ib nv-keep" data-act="hist" aria-label="歷史紀錄"><i class="ph-bold ph-clock-counter-clockwise"></i></button></div>' +
            '<div class="nig-scroll" id="nig-scroll"></div>' +
            '<div class="nig-bar"><div class="nig-sum" id="nig-sum"></div><button class="nig-go nv-keep" id="nig-go" data-act="go"></button></div>' +
            '<input type="file" id="nig-file" accept="image/*" multiple style="display:none">' +
            '<div id="nig-layer"></div>';
    }
    function goLabel() {
        if (P.mode === 'edit') return P.busy ? '編輯中…' : '<i class="ph-bold ph-magic-wand"></i>' + (P.results.length ? '再改一次' : '開始編輯');
        return P.busy ? '生成中…' : (P.results.length ? '<i class="ph-bold ph-arrows-clockwise"></i>再生成' : '<i class="ph-bold ph-sparkle"></i>生成');
    }
    function taVal() { var ta = D.getElementById('nig-ta'); if (!ta) return; if (P.mode === 'edit') P.editPrompt = ta.value; else P.prompt = ta.value; }
    function render() {
        if (!root) return;
        var sc = D.getElementById('nig-scroll'), top = sc ? sc.scrollTop : 0, ta = D.getElementById('nig-ta');
        if (ta) taVal();
        sc.innerHTML = body();
        sc.scrollTop = top;
        D.getElementById('nig-sum').innerHTML = summary();
        var go = D.getElementById('nig-go'); go.innerHTML = goLabel(); go.disabled = P.busy;
        ta = D.getElementById('nig-ta');
        if (ta) { autosize(ta); ta.addEventListener('input', function () { taVal(); var v = P.mode === 'edit' ? P.editPrompt : P.prompt; lsSet(P.mode === 'edit' ? EDIT_DRAFT_KEY : DRAFT_KEY, v); var c = D.getElementById('nig-cc'); if (c) c.textContent = v.length + ' 字'; autosize(ta); }); }
    }
    function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(240, Math.max(112, ta.scrollHeight)) + 'px'; }

    /* ───────── 參考圖 ───────── */
    function readRef(file, maxSide) {
        return new Promise(function (resolve) {
            var fr = new FileReader();
            fr.onload = function () {
                var img = new Image();
                img.onload = function () {
                    try {
                        var max = maxSide || 1536, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
                        var c = D.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
                        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                        resolve({ dataUri: c.toDataURL('image/jpeg', 0.9), name: file.name });
                    } catch (e) { resolve({ dataUri: fr.result, name: file.name }); }
                };
                img.onerror = function () { resolve(null); };
                img.src = fr.result;
            };
            fr.onerror = function () { resolve(null); };
            fr.readAsDataURL(file);
        });
    }
    async function setBaseFile(file) {   // ★ v1.3.0：讀入要編輯的圖片
        var r = await readRef(file, 2048); if (!r) { toast('讀不到這張圖片'); return; }
        setBase(r.dataUri, r.name);
    }
    function setBase(dataUri, name) {
        P.vers = [{ dataUri: dataUri, name: name || 'image', instr: '' }]; P.vIdx = 0; P.results = [];
        P.mode = 'edit'; savePrefs(); render();
        var ta = D.getElementById('nig-ta'); if (ta) ta.focus();
    }
    async function addFiles(files) {
        if (P.mode === 'edit' && (!base() || P.fileFor === 'base')) {
            P.fileFor = 'ref';
            var imgs = Array.prototype.filter.call(files, function (f) { return /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || ''); });
            if (!imgs.length) { toast('請選擇圖片檔'); return; }
            await setBaseFile(imgs[0]);
            if (imgs.length > 1) await addFiles(imgs.slice(1));
            return;
        }
        var m = modelOf(P.model), left = m.maxRef - P.refs.length;
        if (P.mode === 'edit') left = (m.prov === 'grok' ? 0 : m.maxRef - 1) - P.refs.length;
        if (left <= 0) { toast('此模型最多 ' + m.maxRef + ' 張參考圖'); return; }
        var list = Array.prototype.slice.call(files).slice(0, left);
        if (files.length > left) toast('此模型最多 ' + m.maxRef + ' 張參考圖，多的已略過');
        for (var i = 0; i < list.length; i++) { var r = await readRef(list[i]); if (r) P.refs.push(r); }
        render();
    }

    /* ───────── API ───────── */
    function buildPrompt(m, withRatioHint) {
        var t = P.prompt.trim(), st = styleOf(P.style), parts = [];
        if (t) parts.push(t);
        if (P.refs.length && m.prov === 'gemini') parts.push(t ? 'Use the attached reference image(s) as visual reference.' : 'Create a new image inspired by the attached reference image(s).');
        if (st.p) parts.push('Style: ' + st.p);
        if (withRatioHint) parts.push('Compose the image in a ' + P.ratio + ' aspect ratio.');
        return parts.join('\n\n');
    }
    function dataUriParts(u) { var mm = /^data:([^;]+);base64,(.*)$/.exec(u); return mm ? { mime: mm[1], data: mm[2] } : null; }
    async function post(url, headers, body) {
        var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 300000);
        try {
            var res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(body), signal: ctl.signal });
            var txt = await res.text(), data = null;
            try { data = JSON.parse(txt); } catch (e) { /* 非 JSON */ }
            return { ok: res.ok, status: res.status, data: data, text: txt };
        } finally { clearTimeout(to); }
    }
    function errMsg(r) {
        var d = r.data; var m = d && d.error && (d.error.message || d.error) || (d && d.message) || r.text || ('HTTP ' + r.status);
        return String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 220);
    }
    function genJob(m) {   // ★ v1.3.0：生成與編輯共用的請求內容
        if (P.mode !== 'edit') return { imgs: P.refs.slice(0, m.maxRef).map(function (r) { return r.dataUri; }), ratio: P.ratio, size: P.size, prompt: function (hint) { return buildPrompt(m, hint); } };
        var b = base(), extra = m.prov === 'grok' ? [] : P.refs.slice(0, Math.max(0, m.maxRef - 1)).map(function (r) { return r.dataUri; });
        var instr = P.editPrompt.trim(), ratio = P.eRatio === 'keep' ? null : P.eRatio;
        return {
            imgs: [b.dataUri].concat(extra), ratio: ratio, size: P.size, edit: true,
            prompt: function (hint) {
                if (m.prov === 'grok') return instr + '\n\nKeep everything not mentioned unchanged.';
                return 'Edit the FIRST attached image according to the instruction below. Return the edited image.\n'
                    + 'Change only what the instruction asks for; keep everything else the same as the original: composition, framing, subjects and their identity/faces, pose, lighting, colors, style, text and details.'
                    + (extra.length ? '\nThe other attached image(s) are references for the edit (e.g. an object, outfit, color palette or style to use).' : '')
                    + (ratio ? (hint ? '\nOutput the image in a ' + ratio + ' aspect ratio (extend or crop the scene naturally).' : '') : '\nKeep the original aspect ratio and resolution proportions.')
                    + '\nThe instruction may be written in Chinese. Any text to be rendered in the image must be reproduced exactly as given.\n\nInstruction: ' + instr;
            }
        };
    }
    async function genGemini(m, key, job) {
        var parts = [];
        job.imgs.forEach(function (u) { var p = dataUriParts(u); if (p) parts.push({ inlineData: { mimeType: p.mime, data: p.data } }); });
        var stages = job.ratio ? (m.cfg === 'full' ? ['full', 'ratio', 'hint'] : ['ratio', 'hint']) : (m.cfg === 'full' ? ['sizeonly', 'hint'] : ['hint']), warn = '', last = null;
        for (var s = 0; s < stages.length; s++) {
            var stage = stages[s], gc = { responseModalities: ['TEXT', 'IMAGE'] };
            if (stage === 'full') gc.imageConfig = { aspectRatio: job.ratio, imageSize: job.size };
            else if (stage === 'ratio') gc.imageConfig = { aspectRatio: job.ratio };
            else if (stage === 'sizeonly') gc.imageConfig = { imageSize: job.size };
            var body = { contents: [{ role: 'user', parts: parts.concat([{ text: job.prompt(stage === 'hint') }]) }], generationConfig: gc };
            var url = 'https://generativelanguage.googleapis.com/' + m.ver + '/models/' + m.id + ':generateContent?key=' + encodeURIComponent(key);
            var r = await post(url, { 'Content-Type': 'application/json' }, body);
            last = r;
            if (r.ok) {
                var d = r.data || {}, cand = d.candidates && d.candidates[0], ps = cand && cand.content && cand.content.parts || [], txt = '';
                for (var i = 0; i < ps.length; i++) {
                    var idn = ps[i].inlineData || ps[i].inline_data;
                    if (idn && idn.data) return { dataUri: 'data:' + (idn.mimeType || idn.mime_type || 'image/png') + ';base64,' + idn.data, warn: warn };
                    if (ps[i].text) txt += ps[i].text;
                }
                var why = (d.promptFeedback && d.promptFeedback.blockReason) || (cand && cand.finishReason && cand.finishReason !== 'STOP' ? cand.finishReason : '');
                throw new Error('模型沒有回傳圖片' + (why ? '（' + why + '，可能被安全審查擋下）' : '') + (txt ? '：' + txt.slice(0, 120) : '。請調整描述再試'));
            }
            if (r.status !== 400 || s === stages.length - 1) break;
            warn = stage === 'full' || stage === 'sizeonly' ? '此模型不接受解析度參數，已改用預設解析度' : '此模型不接受尺寸參數，已把比例寫進描述';
        }
        throw new Error(errMsg(last));
    }
    async function toDataUri(url) {
        var res = await fetch(url), blob = await res.blob();
        return await new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.onerror = no; fr.readAsDataURL(blob); });
    }
    async function genGrok(m, key, job) {
        var useEdit = job.imgs.length > 0, api, body;
        if (useEdit) {
            api = 'https://api.x.ai/v1/images/edits';
            body = { model: m.id, prompt: job.prompt(false), response_format: 'b64_json', image: { url: job.imgs[0], type: 'image_url' } };
        } else {
            var d = dims(m, job.size, job.ratio || '1:1');
            api = 'https://api.x.ai/v1/images/generations';
            body = { model: m.id, prompt: job.prompt(false), response_format: 'b64_json', image_size: d[0] + 'x' + d[1] };
        }
        var r = await post(PROXY + '?url=' + encodeURIComponent(api), { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }, body);
        if (!r.ok) throw new Error(errMsg(r));
        var it = r.data && r.data.data && r.data.data[0];
        if (!it) throw new Error('Grok 沒有回傳圖片');
        if (it.b64_json) return { dataUri: 'data:image/png;base64,' + it.b64_json, warn: useEdit && !job.edit && P.refs.length > 1 ? 'Grok 一次只用第 1 張參考圖' : '' };
        if (it.url) return { dataUri: await toDataUri(it.url), warn: '' };
        throw new Error('Grok 回傳格式無法辨識');
    }
    function stamp() { var n = new Date(), p = function (x) { return String(x).padStart(2, '0'); }; return n.getFullYear() + p(n.getMonth() + 1) + p(n.getDate()) + '_' + p(n.getHours()) + p(n.getMinutes()) + p(n.getSeconds()); }
    /* ───────── 歷史：備份／同步／刪除（v1.2.0） ───────── */
    var DRIVE_FOLDER = 'NOVA 圖片', HCAP = 300, TRASH_KEY = 'nova_imggen_trash', failMap = {}, upBusy = false;
    function hid(x) { return x.id || String(x.name || '').replace(/\.[^.]+$/, '') || ('t' + x.t); }
    function loadH() { var h = []; try { h = JSON.parse(lsGet(HIST_KEY, '[]')) || []; } catch (e) { /* ignore */ } if (!Array.isArray(h)) h = []; h.forEach(function (x) { x.id = hid(x); }); return h; }
    function saveH(h) { h.sort(function (a, b) { return (b.t || 0) - (a.t || 0); }); lsSet(HIST_KEY, JSON.stringify(h.slice(0, HCAP))); }
    function sched() { try { if (W.NovaDataSync && W.NovaDataSync.schedule) W.NovaDataSync.schedule(); } catch (e) { /* ignore */ } }
    function canDrive() { return !!(W.NovaGDrive && W.NovaGDrive.canUpload && W.NovaGDrive.canUpload()); }
    function gConn() { return !!(W.NovaGoogle && W.NovaGoogle._connected && W.NovaGoogle._connected()); }
    function blobToDataUri(b) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onloadend = function () { res(String(fr.result)); }; fr.onerror = rej; fr.readAsDataURL(b); }); }
    function probe(src) {
        return new Promise(function (res) {
            var im = new Image(), done = false, t = setTimeout(function () { if (!done) { done = true; res(false); } }, 8000);
            im.onload = function () { if (!done) { done = true; clearTimeout(t); res(true); } };
            im.onerror = function () { if (!done) { done = true; clearTimeout(t); res(false); } };
            im.src = src;
        });
    }
    function refUsedByChat(ref) {
        var arr = (W.appState && W.appState.messages) || [];
        for (var i = 0; i < arr.length; i++) { var m = arr[i], fa = Array.isArray(m.files) ? m.files : (m.file ? [m.file] : []); for (var j = 0; j < fa.length; j++) if (fa[j] && fa[j].__fileRef === ref) return true; }
        return false;
    }
    async function dropLocalFile(x) {
        try { if (x && x.ref && W.NovaImageStore && W.NovaImageStore.remove && !refUsedByChat(x.ref)) await W.NovaImageStore.remove(x.ref); } catch (e) { /* ignore */ }
    }
    // 把還沒上傳的歷史圖片傳到 Drive（每次最多 limit 張）；回傳成功張數
    async function backfill(limit) {
        if (upBusy || !canDrive() || !W.NovaImageStore) return 0;
        upBusy = true; var upd = {}, n = 0;
        try {
            var h = loadH();
            for (var i = 0; i < h.length && n < limit; i++) {
                var x = h[i]; if (x.did || !x.ref || (failMap[x.id] || 0) >= 2) continue;
                try {
                    var du = await W.NovaImageStore.readAsDataUri(x.ref, x.mime);
                    if (!du) { failMap[x.id] = 9; continue; }
                    var blob = await (await fetch(du)).blob();
                    var up = await W.NovaGDrive.uploadBlob(blob, x.name || (x.id + '.png'), x.mime || blob.type || 'image/png', { folder: DRIVE_FOLDER });
                    if (up && up.id) { upd[x.id] = up.id; n++; }
                } catch (e) { failMap[x.id] = (failMap[x.id] || 0) + 1; if (!backfill._w) { backfill._w = 1; console.warn('[NovaImageGen] 備份失敗：', e && e.message || e); } }
            }
        } finally { upBusy = false; }
        if (n) { var h2 = loadH(); h2.forEach(function (x) { if (upd[x.id] && !x.did) x.did = upd[x.id]; }); saveH(h2); }
        return n;
    }
    async function trashRemote(dids) {
        var q = []; try { q = JSON.parse(lsGet(TRASH_KEY, '[]')) || []; } catch (e) { q = []; }
        dids.forEach(function (d) { if (d && q.indexOf(d) < 0) q.push(d); });
        var left = [];
        for (var i = 0; i < q.length; i++) {
            var ok = false;
            if (gConn() && W.NovaGoogle._drive && W.NovaGoogle._drive.trash) { try { await W.NovaGoogle._drive.trash(q[i]); ok = true; } catch (e) { ok = /404|not found/i.test(String(e && e.message)); } }
            if (!ok) left.push(q[i]);
        }
        lsSet(TRASH_KEY, JSON.stringify(left.slice(0, 500)));
    }
    async function deleteHist(ids) {
        var set = {}; ids.forEach(function (i) { set[i] = 1; });
        var h = loadH(), gone = h.filter(function (x) { return set[x.id]; }), keep = h.filter(function (x) { return !set[x.id]; });
        saveH(keep);
        for (var i = 0; i < gone.length; i++) await dropLocalFile(gone[i]);
        sched();
        trashRemote(gone.map(function (x) { return x.did; })).catch(function () { /* 之後重試 */ });
        return gone.length;
    }
    function dsItem(x) { return { id: x.id, name: x.name, mime: x.mime || 'image/png', prompt: x.prompt || '', model: x.model || '', ratio: x.ratio || '', size: x.size || '', style: x.style || '', t: x.t || 0, did: x.did || '' }; }
    function registerSync(n) {
        var S = W.NovaDataSync;
        if (!S || !S.register) { if ((n || 0) < 60) setTimeout(function () { registerSync((n || 0) + 1); }, 500); return; }
        S.register({
            id: 'imggen', label: '生圖歷史', file: 'NOVA_ImageGen_Sync.json',
            merge: function (k, a, b) { var o = Object.assign({}, a, b); o.did = (a && a.did) || (b && b.did) || ''; return o; },
            collect: async function () { try { await backfill(8); } catch (e) { /* 傳不上去也照樣同步清單 */ } var L = {}; loadH().forEach(function (x) { L[x.id] = dsItem(x); }); return L; },
            apply: async function (a) {
                var h = loadH(), by = {}; h.forEach(function (x) { by[x.id] = x; });
                Object.keys(a.put || {}).forEach(function (k) {
                    var r = a.put[k]; if (!r || typeof r !== 'object') return; var l = by[k];
                    if (l) { ['name', 'mime', 'prompt', 'model', 'ratio', 'size', 'style', 't'].forEach(function (f) { if (r[f] != null && r[f] !== '') l[f] = r[f]; }); if (r.did) l.did = r.did; }
                    else { var nx = dsItem(r); nx.id = k; nx.ref = ''; h.push(nx); by[k] = nx; }
                });
                var del = a.del || [], goneItems = [];
                if (del.length) { var ds = {}; del.forEach(function (k) { ds[k] = 1; }); goneItems = h.filter(function (x) { return ds[x.id]; }); h = h.filter(function (x) { return !ds[x.id]; }); }
                saveH(h);
                for (var i = 0; i < goneItems.length; i++) await dropLocalFile(goneItems[i]);
            },
            after: function () { try { if (D.getElementById('nig-layer') && D.querySelector('#nig-layer .nig-sheet')) histSheet(); } catch (e) { /* ignore */ } }
        });
    }
    registerSync(0);
    // 開機後與連上 Google 後，把舊的歷史圖片補傳（背景、每次少量）
    setTimeout(function () { backfill(6).then(function (n) { if (n) sched(); }).catch(function () { /* ignore */ }); trashRemote([]).catch(function () { /* ignore */ }); }, 15000);

    async function persist(item) {
        item.name = (item.edit ? 'NOVA_EDIT_' : 'NOVA_IMG_') + stamp() + '_' + Math.random().toString(36).slice(2, 6) + '.png';
        try { if (W.NovaImageStore) { var s = await W.NovaImageStore.save(item.dataUri, item.name); if (s) item.ref = s.__fileRef; item.mime = s && s.mimeType; } } catch (e) { /* 保留記憶體內的圖 */ }
        if (item.ref) {
            try {
                var h = loadH();
                h.unshift({ id: hid({ name: item.name }), ref: item.ref, name: item.name, mime: item.mime || 'image/png', prompt: item.edit ? ('✏️ ' + P.editPrompt.trim()).slice(0, 300) : P.prompt.trim().slice(0, 300), model: P.model, ratio: P.ratio, size: P.size, style: P.style, t: Date.now() });
                saveH(h);
                backfill(3).then(function (n) { if (n) sched(); }).catch(function () { /* ignore */ });
            } catch (e) { /* ignore */ }
        }
    }
    async function generate() {
        if (P.busy) return;
        taVal();
        var isEdit = P.mode === 'edit';
        if (isEdit) {
            if (!base()) { toast('請先選擇要編輯的圖片', 4000); return; }
            if (!P.editPrompt.trim()) { toast('請用一句話說要怎麼改'); var t0 = D.getElementById('nig-ta'); if (t0) t0.focus(); return; }
        } else if (!P.prompt.trim() && !P.refs.length) { toast('請先輸入圖片描述，或上傳參考圖'); return; }
        var m = modelOf(P.model), A = W.appState || {}, key = A.keys && A.keys[m.prov];
        var job = genJob(m), before = isEdit ? base().dataUri : null, ar = isEdit ? null : P.ratio.replace(':', '/');
        if (isEdit) { ar = await new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(job.ratio ? job.ratio.replace(':', '/') : im.width + '/' + im.height); }; im.onerror = function () { ok('1/1'); }; im.src = before; }); }
        if (!key) { toast('尚未設定 ' + (m.prov === 'gemini' ? 'Gemini' : 'Grok') + ' API Key（設定 → 主要）', 4000); return; }
        P.busy = true; P.results = []; for (var i = 0; i < P.count; i++) P.results.push({ state: 'busy', edit: isEdit, ar: ar });
        savePrefs(); render();
        var sc = D.getElementById('nig-scroll'); if (sc) sc.scrollTop = 0;
        var warns = {};
        await Promise.all(P.results.map(function (slot, idx) {
            return (async function () {
                try {
                    var out = m.prov === 'gemini' ? await genGemini(m, key, job) : await genGrok(m, key, job);
                    var item = { state: 'ok', dataUri: out.dataUri, edit: isEdit, before: before, instr: isEdit ? P.editPrompt.trim() : '', ar: ar }; await persist(item); P.results[idx] = item;
                    if (out.warn) warns[out.warn] = 1;
                } catch (e) { P.results[idx] = { state: 'err', edit: isEdit, ar: ar, msg: (e && e.name === 'AbortError') ? '等待逾時，請重試' : (e && e.message) || String(e) }; }
                var box = D.getElementById('nig-results'); if (box) box.innerHTML = resultsHtml();
            })();
        }));
        P.busy = false; render();
        var w = Object.keys(warns)[0]; if (w) toast('ℹ️ ' + w, 4500);
    }

    /* ───────── 結果動作 ───────── */
    function sendToChat(i) {
        var r = P.results[i]; if (!r || r.state !== 'ok') return;
        var f = r.ref ? { category: 'image', __fileRef: r.ref, mimeType: r.mime || 'image/png', name: r.name } : { category: 'image', data: r.dataUri, name: r.name };
        var m = modelOf(P.model);
        if (r.edit) { try { W.addMessage('✏️ **編輯圖片**｜' + (r.instr || '') + '\n\n' + m.name, 'ai', P.model, [], f); toast('已送到目前對話'); close(); } catch (e) { toast('送到對話失敗：' + e.message); } return; }
        try { W.addMessage('🎨 **生圖模式**｜' + (P.prompt.trim() || '（以參考圖生成）') + '\n\n' + m.name + ' · ' + P.ratio + (m.sizes.length > 1 ? ' · ' + SIZE_LABEL[P.size] : '') + (P.style !== 'auto' ? ' · ' + styleOf(P.style).n : ''), 'ai', P.model, [], f); toast('已送到目前對話'); close(); }
        catch (e) { toast('送到對話失敗：' + e.message); }
    }
    async function saveOne(i) {
        var r = P.results[i]; if (!r || r.state !== 'ok') return;
        try { if (typeof W.downloadDataUriFile === 'function') { var o = await W.downloadDataUriFile(r.dataUri, r.name); if (o && o.success === false) throw new Error(o.detail || '儲存失敗'); toast('✅ 已儲存：' + r.name); } else toast('已存在 NOVA_Images：' + r.name); }
        catch (e) { toast('儲存失敗：' + (e.message || e), 4000); }
    }
    function viewer(i) {
        var r = P.results[i]; if (!r) return;
        D.getElementById('nig-layer').innerHTML = '<div class="nig-ov"><button class="nig-ib nv-keep" data-act="vclose" aria-label="關閉"><i class="ph-bold ph-x"></i></button><div class="nig-vimg"><img src="' + r.dataUri + '" alt=""></div></div>';
    }
    var HM = { manage: false, sel: {}, ask: false };
    var thumbQ = [], thumbRun = 0;
    function dropEntry(id) { var h = loadH().filter(function (x) { return x.id !== id; }); saveH(h); sched(); }
    function setRef(id, ref) { var h = loadH(); h.forEach(function (x) { if (x.id === id) x.ref = ref; }); saveH(h); }
    async function loadThumb(el, x) {
        var st = W.NovaImageStore;
        try { if (x.ref && st) { var u = await st.resolveSrc(x.ref); if (u && await probe(u)) { el.src = u; return; } } } catch (e) { /* 試 Drive */ }
        if (!x.did || !gConn()) return;
        try {
            var r = await W.NovaGoogle._raw('https://www.googleapis.com/drive/v3/files/' + x.did + '?alt=media');
            if (r.status === 404) { dropEntry(x.id); var t = el.closest && el.closest('.nig-ht'); if (t) t.style.opacity = '.35'; return; }
            if (!r.ok) return;
            var du = await blobToDataUri(await r.blob()); el.src = du;
            if (st) { try { var sv = await st.save(du, 'r_' + Math.random().toString(36).slice(2, 6) + '_' + (x.name || x.id + '.png')); if (sv && sv.__fileRef) setRef(x.id, sv.__fileRef); } catch (e) { /* 只顯示、不落地 */ } }
        } catch (e) { /* ignore */ }
    }
    function pumpThumbs() {
        while (thumbRun < 2 && thumbQ.length) {
            var job = thumbQ.shift(); thumbRun++;
            (function (j) { loadThumb(j.el, j.x).catch(function () { /* ignore */ }).then(function () { thumbRun--; pumpThumbs(); }); })(job);
        }
    }
    async function histSheet() {
        var h = loadH(); thumbQ = [];
        var nSel = Object.keys(HM.sel).length;
        var g = h.length ? '<div class="nig-hg">' + h.map(function (x, i) {
            var on = HM.manage && HM.sel[x.id];
            return '<div class="nig-ht' + (on ? ' sel' : '') + '" data-act="' + (HM.manage ? 'hsel' : 'hitem') + '" data-i="' + i + '"><img data-i="' + i + '" alt="">' + (HM.manage ? '<span class="nig-chk">' + (on ? '<i class="ph-bold ph-check"></i>' : '') + '</span>' : '') + '</div>';
        }).join('') + '</div>' : '<div class="nig-empty">還沒有生成紀錄</div>';
        var bar = '';
        if (HM.manage) {
            bar = HM.ask
                ? '<div class="nig-hbar"><span>確定刪除 ' + nSel + ' 張？（Drive 備份會移到垃圾桶）</span><button class="nv-keep" data-act="hno">取消</button><button class="nv-keep danger" data-act="hyes">刪除</button></div>'
                : '<div class="nig-hbar"><span>已選 ' + nSel + ' 張</span><button class="nv-keep" data-act="hall">' + (nSel === h.length && h.length ? '取消全選' : '全選') + '</button><button class="nv-keep danger" data-act="hdel"' + (nSel ? '' : ' disabled') + '>刪除</button></div>';
        }
        D.getElementById('nig-layer').innerHTML = '<div class="nig-scrim" data-act="vclose"></div><div class="nig-sheet"><div class="nig-top" style="border:0;background:transparent;padding-top:12px"><div class="nig-title">最近生成' + (h.length ? '（' + h.length + '）' : '') + '</div>' +
            (h.length ? '<button class="nig-ib nv-keep" data-act="hmanage" aria-label="管理" style="width:auto;padding:0 12px;font-size:13px">' + (HM.manage ? '完成' : '管理') + '</button>' : '') +
            '<button class="nig-ib nv-keep" data-act="vclose" aria-label="關閉"><i class="ph-bold ph-x"></i></button></div>' + bar + g + '</div>';
        var imgs = D.querySelectorAll('#nig-layer img[data-i]');
        function enq(el) { var x = h[+el.getAttribute('data-i')]; if (x) { thumbQ.push({ el: el, x: x }); pumpThumbs(); } }
        if ('IntersectionObserver' in W) {
            var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); enq(en.target); } }); }, { root: D.querySelector('#nig-layer .nig-hg'), rootMargin: '200px' });
            for (var k = 0; k < imgs.length; k++) io.observe(imgs[k]);
        } else for (var k2 = 0; k2 < imgs.length; k2++) enq(imgs[k2]);
        if (canDrive()) backfill(6).then(function (n) { if (n) sched(); }).catch(function () { /* ignore */ });
    }
    function histManageAct(a, i) {
        var h = loadH();
        if (a === 'hmanage') { HM.manage = !HM.manage; HM.sel = {}; HM.ask = false; }
        else if (a === 'hsel') { var x = h[i]; if (x) { if (HM.sel[x.id]) delete HM.sel[x.id]; else HM.sel[x.id] = 1; HM.ask = false; } }
        else if (a === 'hall') { if (Object.keys(HM.sel).length === h.length) HM.sel = {}; else { HM.sel = {}; h.forEach(function (x) { HM.sel[x.id] = 1; }); } HM.ask = false; }
        else if (a === 'hdel') { if (Object.keys(HM.sel).length) HM.ask = true; }
        else if (a === 'hno') HM.ask = false;
        else if (a === 'hyes') {
            var ids = Object.keys(HM.sel); HM.sel = {}; HM.ask = false;
            deleteHist(ids).then(function (n) { toast('🗑️ 已刪除 ' + n + ' 張'); if (!loadH().length) HM.manage = false; histSheet(); });
            return;
        }
        histSheet();
    }
    async function histPick(i) {
        var h = loadH();
        var x = h[i]; if (!x) return;
        if (P.mode === 'edit') {   // ★ v1.3.0：編輯模式下，點最近生成＝拿那張來編輯（本機檔不在就從 Drive 抓回）
            try {
                var u = null, st = W.NovaImageStore;
                if (x.ref && st) { try { u = await st.resolveSrc(x.ref); if (u && !(await probe(u))) u = null; } catch (e) { u = null; } }
                if (!u && x.did && gConn()) { var rr = await W.NovaGoogle._raw('https://www.googleapis.com/drive/v3/files/' + x.did + '?alt=media'); if (rr.ok) u = await blobToDataUri(await rr.blob()); }
                if (!u) throw new Error('讀不到這張圖');
                var du = /^data:/.test(u) ? u : await toDataUri(u);
                D.getElementById('nig-layer').innerHTML = ''; setBase(du, x.name); toast('已帶入，用一句話說要怎麼改');
            } catch (e) { toast('帶入失敗：' + ((e && e.message) || e), 4000); }
            return;
        }
        P.prompt = x.prompt || ''; lsSet(DRAFT_KEY, P.prompt);
        if (x.model) P.model = x.model; if (x.ratio) P.ratio = x.ratio; if (x.size) P.size = x.size; if (x.style) P.style = x.style;
        clamp(); savePrefs(); D.getElementById('nig-layer').innerHTML = ''; render(); toast('已帶入這張的描述與設定');
    }
    function asRef(i) {
        var r = P.results[i]; if (!r || r.state !== 'ok') return;
        var m = modelOf(P.model); if (P.refs.length >= m.maxRef) { toast('參考圖已達上限 ' + m.maxRef + ' 張'); return; }
        P.refs.push({ dataUri: r.dataUri, name: r.name }); render(); toast('已加入參考圖，可修改描述後再生成');
    }

    /* ───────── 編輯模式動作（v1.3.0） ───────── */
    function contFrom(i) {
        var r = P.results[i]; if (!r || r.state !== 'ok') return;
        P.vers = P.vers.slice(0, P.vIdx + 1); P.vers.push({ dataUri: r.dataUri, name: r.name, instr: r.instr || '' }); P.vIdx = P.vers.length - 1;
        P.results = []; P.editPrompt = ''; lsSet(EDIT_DRAFT_KEY, ''); render();
        var sc = D.getElementById('nig-scroll'); if (sc) sc.scrollTop = 0;
        var ta = D.getElementById('nig-ta'); if (ta) ta.focus();
        toast('已換成這一版，繼續說要怎麼改');
    }
    function toEdit(i) { var r = P.results[i]; if (!r || r.state !== 'ok') return; setBase(r.dataUri, r.name); toast('已帶入編輯，用一句話說要怎麼改'); }
    function viewBase() { var b = base(); if (!b) return; D.getElementById('nig-layer').innerHTML = '<div class="nig-ov"><button class="nig-ib nv-keep" data-act="vclose" aria-label="關閉"><i class="ph-bold ph-x"></i></button><div class="nig-vimg"><img src="' + b.dataUri + '" alt=""></div></div>'; }
    async function saveBase() {
        var b = base(); if (!b) return;
        var name = 'NOVA_EDIT_' + stamp() + (P.vIdx ? '_v' + P.vIdx : '_orig') + '.' + ((/^data:image\/(\w+)/.exec(b.dataUri) || [0, 'png'])[1].replace('jpeg', 'jpg'));
        try { if (typeof W.downloadDataUriFile === 'function') { var o = await W.downloadDataUriFile(b.dataUri, name); if (o && o.success === false) throw new Error(o.detail || '儲存失敗'); toast('✅ 已儲存：' + name); } }
        catch (e) { toast('儲存失敗：' + (e.message || e), 4000); }
    }
    function quick(q) {
        var ta = D.getElementById('nig-ta'); if (!ta) return;
        var v = ta.value.trim(); ta.value = v ? v + (/[，。、,.]$/.test(v) ? '' : '，') + q : q; P.editPrompt = ta.value; lsSet(EDIT_DRAFT_KEY, P.editPrompt);
        ta.focus(); var pos = ta.value.indexOf('「」') >= 0 ? ta.value.lastIndexOf('「」') + 1 : ta.value.length; ta.setSelectionRange(pos, pos); autosize(ta);
    }

    /* ───────── 事件 ───────── */
    function onClick(e) {
        var t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
        var a = t.getAttribute('data-act'), v = t.getAttribute('data-v'), i = +t.getAttribute('data-i');
        taVal();
        switch (a) {
            case 'mode': if (P.mode !== v) { P.mode = v; P.results = []; savePrefs(); render(); } break;
            case 'pickbase': P.fileFor = 'base'; D.getElementById('nig-file').click(); break;
            case 'quick': quick(v); break;
            case 'ver': P.vIdx = i; P.results = []; render(); break;
            case 'bview': viewBase(); break;
            case 'bsave': saveBase(); break;
            case 'cont': contFrom(i); break;
            case 'cmp': if (P.results[i]) { P.results[i].cmp = !P.results[i].cmp; var bx = D.getElementById('nig-results'); if (bx) bx.innerHTML = resultsHtml(); } break;
            case 'toedit': toEdit(i); break;
            case 'close': close(); break;
            case 'vclose': D.getElementById('nig-layer').innerHTML = ''; break;
            case 'hist': HM.manage = false; HM.sel = {}; HM.ask = false; histSheet(); break;
            case 'hmanage': case 'hsel': case 'hall': case 'hdel': case 'hno': case 'hyes': histManageAct(a, i); break;
            case 'hitem': histPick(i); break;
            case 'go': generate(); break;
            case 'prov': { var cur = modelOf(P.model); if (cur.prov !== v) { P.model = MODELS.filter(function (x) { return x.prov === v; })[0].id; clamp(); savePrefs(); render(); } break; }
            case 'model': P.model = v; clamp(); savePrefs(); render(); break;
            case 'style': P.style = v; savePrefs(); render(); break;
            case 'ratio': P.ratio = v; savePrefs(); render(); break;
            case 'size': P.size = v; savePrefs(); render(); break;
            case 'count': P.count = +v; savePrefs(); render(); break;
            case 'addref': P.fileFor = 'ref'; D.getElementById('nig-file').click(); break;
            case 'rmref': P.refs.splice(i, 1); render(); break;
            case 'view': viewer(i); break;
            case 'save': saveOne(i); break;
            case 'chat': sendToChat(i); break;
            case 'asref': asRef(i); break;
        }
    }

    /* ───────── 開關 ───────── */
    function build() {
        if (root) return;
        injectCss();
        root = D.createElement('div'); root.id = 'nig-root'; root.innerHTML = shell();
        D.body.appendChild(root);
        root.addEventListener('click', onClick);
        root.addEventListener('change', function (e) {
            var t = e.target; if (!t || !t.getAttribute) return; var k = t.getAttribute('data-sel'); if (!k) return;
            taVal();
            if (k === 'eratio') P.eRatio = t.value;
            if (k === 'model') P.model = t.value; else if (k === 'style') P.style = t.value; else if (k === 'ratio') P.ratio = t.value; else if (k === 'size') P.size = t.value; else if (k === 'count') P.count = +t.value;
            clamp(); savePrefs(); render();
        });
        D.getElementById('nig-file').addEventListener('change', function (e) { var f = e.target.files; if (f && f.length) addFiles(f); else P.fileFor = 'ref'; e.target.value = ''; });
    }
    function open() {
        try { if (!P._loaded) { loadPrefs(); P._loaded = true; } build(); P.open = true; root.classList.add('nig-open'); render(); } catch (e) { console.warn('[NOVA][生圖] 開啟失敗', e); toast('生圖模式開啟失敗：' + e.message); }
    }
    function close() { if (!root) return; P.open = false; root.classList.remove('nig-open'); D.getElementById('nig-layer').innerHTML = ''; }

    W.NovaImageGen = { open: open, close: close, version: '1.3.0', _models: MODELS,
        editImage: function (dataUri, name) { open(); setBase(dataUri, name); },   // ★ v1.3.0：其他地方可以直接帶一張圖進來編輯
        _t: { P: P, genJob: genJob, setBase: setBase, contFrom: contFrom } };
    W.openImageGen = open;
})();
