/* ═══════════════════════════════════════════════════════════
   nova-pbudget.js（Android）— 主動功能的總開關、安靜時段、每天 token 用量上限與共用的模型呼叫
   目前版本：v1.0.6-android.1
   最後更新：2026-12-22

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.6-android.1 (2026-12-22) App v2.6.219。對齊桌面 nova-pbudget.js v1.0.2（使用者要求「照同樣的方式修手機版」）：
            v1.0.3-android.1 已經會救回被切斷的 JSON、一條都救不回來才放大重試，但送出的輸出上限仍是呼叫端給的值（主動建議 4096、主動觸發 2048／3000），
            思考吃掉大半後還是常常被切斷，只拿到一部分建議。現在送出時上限一律放大成 max(8192, 呼叫端的值×4)（最多 65,536）——
            只算實際用到的 token，不會因此多花；預估用量與每天上限的檢查仍用呼叫端原本的值。
            被切斷時的重試也改成：只要被切斷（就算救回了一部分）就用兩倍上限（最多 65,536）再試一次、提示寫精簡一點；重試仍失敗才用救回的部分。
   v1.0.5-android.1 (2026-12-22) App v2.6.218。對齊桌面 nova-pbudget.js v1.0.1：用量項目 watch 改名「⚡ 主動觸發」，預設每天上限 60,000 → 40,000 tokens（跟桌面的主動觸發一樣；
            已經自己改過的上限照舊）。手機的 triggers 仍是「📍 情境觸發」，所以主動觸發用 watch 這個名字記帳。
   v1.0.4-android.1 (2026-12-22) App v2.6.217。用量多一個項目「📡 主動回應」（feature 'watch'，給新檔 nova-watch.js；每天上限預設 60k tokens，卡片上可改），
            一樣算進主動功能合計、受總開關與安靜時段管。
   v1.0.3-android.1 (2026-12-22) App v2.6.216。修正「💡 主動建議」出現「⚠️ 模型回的不是 JSON」：模型其實有回 JSON，只是寫到一半被輸出上限切斷
            （Gemini 的思考也算在 maxOutputTokens 裡，2048 不夠用），整段解析失敗就整次作廢。
            現在 llm(…json) 改成：① 先去掉 ``` 包裝、只取第一個 { 或 [ 到最後一個 } 或 ] 之間；② 還是解析不了，就把被切斷的尾巴退回到最後一個完整的項目、自動補上結尾括號
            （例如 3 條建議只寫完 2 條，就用那 2 條）；③ 若模型回報是因為輸出上限被切斷（finishReason MAX_TOKENS）且連一條都救不回來，用兩倍上限（最多 8192）再試一次，
            重試一樣受每天 token 上限管制；④ 真的失敗時，錯誤訊息會註明「回到一半被切斷」。
   v1.0.2-android.1 (2026-12-21) App v2.6.207。更正 v1.0.1-android.1 的說法：--nv-input 在 nova-ui.css（黑夜 #0f141c、白晝 #ffffff）與 nova-ag-theme.css（#ffffff）都有定義，
            當時改成 --nv-card 不必要。輸入框改回 --nv-input，底部小視窗維持 --nv-card。
            設定頁卡片裡的輸入框本來就被 nova-ui.css 的 #settings-modal .ns-sec-body 規則統一成 --nv-card（!important），兩種寫法畫面上一樣；這個檔只有設定卡片裡的輸入框，改回 --nv-input 只是讓寫法與其他檔一致，畫面不變。
   v1.0.1-android.1 (2026-12-21) App v2.6.205。合併「☀️ 白晝2」主題時把輸入框與底部小視窗的顏色變數 --nv-input／--nv-elev 改成 --nv-card。
            （更正：當時說兩個都「全站沒有定義」有誤——--nv-elev 確實沒定義，小視窗的修正有效；--nv-input 其實有定義，見 v1.0.2-android.1。）
   v1.0.0-android.1 (2026-12-21) App v2.6.202。新檔（使用者要求讓 NOVA 像 Meta 的 Muse 一樣主動；三階段都做，長期目標要有開關與 token 上限）。
            給 nova-ideas.js（主動建議、提過一次就記下）、nova-goals.js（長期目標）、nova-triggers.js（情境觸發）共用：
            ① 總開關 nova_pro_on（預設開；關掉＝這三個功能都不主動做事，手動按「現在…」照樣可以）。
            ② 安靜時段 nova_pro_quiet（"22:00-08:00"，空字串＝不限）：這段時間不主動通知、不主動呼叫模型（長期目標另有自己的活動時段）。
            ③ 用量上限（每天，以手機時間 00:00 換日）：nova_pro_cap_total（全部主動功能合計，預設 300,000 tokens）、
               nova_pro_cap_ideas（預設 60,000）、nova_pro_cap_goals（預設 200,000）、nova_pro_cap_triggers（預設 40,000）；0＝不限。
               allow(功能, 預估) 會先看：總開關、該功能今天用量＋預估 ≤ 上限、合計 ≤ 總上限。超過就不做，並在卡片與系統健康顯示。
            ④ 用量紀錄 nova_pro_usage（最近 14 天，每天 {功能: tokens, 功能_est: 估計的部分}）：本機呼叫模型的用量取 API 回應的 usageMetadata；
               雲端分身代跑的長期目標拿不到實際用量，用「送出＋傳回的字數」估算（約 1.6 字/token），在畫面上標「估」。
            ⑤ llm(提示, {feature, json, maxOut, model})：共用的 Gemini 呼叫（模型預設 gemini-helium，可在卡片改；找不到模型 404 時退回 gemini-3.6-flash），
               經過 nova-interactions.js 與 nova-failover.js（模型備援照常）；呼叫前 allow()、呼叫後記用量。私密對話的內容不會由這個檔送出（呼叫端負責）。
            ⑥ 卡片「🪙 主動功能總開關與用量上限」掛在 設定 › 主動與提醒（#nova-proactive-budget-box）。
            【對外】NovaProactiveBudget = { VERSION, on, quiet, inQuiet, caps, usage, today, allow, add, llm, model, renderSettings, mount }
            【限制】用量是 NOVA 自己記的近似值（不含其他功能、也不含雲端分身其他工作）；跟 Google 帳單不一定一致。
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaProactiveBudget) return;
    var VERSION = '1.0.6-android.1';
    var FEATS = { ideas: '主動建議', watch: '主動觸發', goals: '長期目標', triggers: '情境觸發' };
    var DEF_CAP = { total: 300000, ideas: 60000, watch: 40000, goals: 200000, triggers: 40000 };
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var lsSet = function (k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* */ } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var fmtN = function (n) { n = Math.round(+n || 0); return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : String(n); };
    function dayKey(d) { d = d || new Date(); var p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
    function on() { return ls('nova_pro_on', '1') !== '0'; }
    function quiet() { var q = ls('nova_pro_quiet', '22:00-08:00'); return /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(q) ? q : ''; }
    function mins(hm) { var a = String(hm).split(':'); return (+a[0]) * 60 + (+a[1]); }
    function inQuiet(d) {
        var q = quiet(); if (!q) return false;
        d = d || new Date(); var m = d.getHours() * 60 + d.getMinutes(), ab = q.split('-'), a = mins(ab[0]), b = mins(ab[1]);
        return a <= b ? (m >= a && m < b) : (m >= a || m < b);
    }
    function caps() { var o = {}; Object.keys(DEF_CAP).forEach(function (k) { var v = parseInt(ls('nova_pro_cap_' + k, String(DEF_CAP[k])), 10); o[k] = isFinite(v) && v >= 0 ? v : DEF_CAP[k]; }); return o; }
    function usageAll() { try { var u = JSON.parse(ls('nova_pro_usage', '{}')); return u && typeof u === 'object' ? u : {}; } catch (e) { return {}; } }
    function today() { var u = usageAll()[dayKey()] || {}; var o = { total: 0 }; Object.keys(FEATS).forEach(function (k) { o[k] = +u[k] || 0; o[k + '_est'] = +u[k + '_est'] || 0; o.total += o[k]; }); return o; }
    function add(feat, tokens, est) {
        tokens = Math.max(0, Math.round(+tokens || 0)); if (!tokens) return;
        var u = usageAll(), k = dayKey(), d = u[k] || {};
        d[feat] = (+d[feat] || 0) + tokens; if (est) d[feat + '_est'] = (+d[feat + '_est'] || 0) + tokens;
        u[k] = d;
        var keep = Object.keys(u).sort().slice(-14), o = {}; keep.forEach(function (x) { o[x] = u[x]; });
        lsSet('nova_pro_usage', JSON.stringify(o));
        try { renderSettings(); } catch (e) { /* */ }
    }
    function allow(feat, est, opts) {
        opts = opts || {};
        if (!opts.manual && !on()) return { ok: false, reason: '主動功能總開關是關的' };
        if (!opts.manual && !opts.ignoreQuiet && inQuiet()) return { ok: false, reason: '安靜時段（' + quiet() + '）' };
        var c = caps(), t = today(), e = Math.max(0, +est || 0);
        if (c[feat] && t[feat] + e > c[feat]) return { ok: false, reason: (FEATS[feat] || feat) + '今天的用量已到上限（' + fmtN(t[feat]) + '／' + fmtN(c[feat]) + ' tokens）' };
        if (c.total && t.total + e > c.total) return { ok: false, reason: '主動功能今天合計已到上限（' + fmtN(t.total) + '／' + fmtN(c.total) + ' tokens）' };
        return { ok: true };
    }
    function model() { var m = ls('nova_pro_model', 'gemini-helium'); return /^gemini-[\w.\-]+$/.test(m) ? m : 'gemini-helium'; }
    function key() { try { return (W.appState && W.appState.keys && W.appState.keys.gemini) || ls('nova_key_gemini', '') || ''; } catch (e) { return ''; } }
    async function call(m, body, k) {
        var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(k), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        var j = await r.json().catch(function () { return {}; });
        return { status: r.status, j: j };
    }
    // v1.0.3：解析模型回的 JSON；寫到一半被切斷時退回到最後一個完整的項目再補上結尾括號
    function parseJson(text) {
        var t = String(text || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
        var a = t.search(/[\[{]/); if (a < 0) throw new Error('no json');
        t = t.slice(a);
        try { return JSON.parse(t); } catch (e) { /* 往下試 */ }
        var b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
        if (b > 0) { try { return JSON.parse(t.slice(0, b + 1)); } catch (e) { /* 往下試 */ } }
        // 掃一遍：記下每個「值剛結束」的位置，從後面往前試，補上當時還沒關的括號
        var stack = [], inStr = false, esc = false, cuts = [];
        for (var i = 0; i < t.length; i++) {
            var ch = t[i];
            if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
            if (ch === '"') { inStr = true; continue; }
            if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
            else if (ch === '}' || ch === ']') { stack.pop(); if (stack.length) cuts.push({ i: i, close: stack.slice().reverse().join('') }); }
        }
        for (var k = cuts.length - 1; k >= 0 && k >= cuts.length - 40; k--) {
            try { var v = JSON.parse(t.slice(0, cuts[k].i + 1) + cuts[k].close); v && typeof v === 'object' && Object.defineProperty(v, '_salvaged', { value: true }); return v; } catch (e) { /* 再往前 */ }
        }
        throw new Error('bad json');
    }
    async function llm(prompt, o) {
        o = o || {};
        var feat = o.feature || 'ideas', k = key();
        if (!k) throw new Error('沒有 Gemini 金鑰（設定 › 模型與金鑰）');
        var est = Math.ceil(String(prompt).length / 1.6) + (o.maxOut || 2048);
        var al = allow(feat, est, o); if (!al.ok) { var er = new Error(al.reason); er.budget = true; throw er; }
        var cap = o._cap || Math.min(65536, Math.max(8192, (o.maxOut || 2048) * 4));   // v1.0.6：思考也算在上限裡，送出時給足空間（只算實際用量）
        var ptxt = String(prompt) + (o._retried ? '\n\n（上一次回應太長被截斷了：這次請寫精簡一點，只回 JSON。）' : '');
        var body = { contents: [{ role: 'user', parts: [{ text: ptxt }] }], generationConfig: { maxOutputTokens: cap } };
        if (o.json) body.generationConfig.responseMimeType = 'application/json';
        if (o.system) body.systemInstruction = { parts: [{ text: String(o.system) }] };
        var m = o.model || model(), r = await call(m, body, k);
        if (r.status === 404 && m !== 'gemini-3.6-flash') { m = 'gemini-3.6-flash'; r = await call(m, body, k); }
        if (r.status !== 200) throw new Error('模型呼叫失敗（HTTP ' + r.status + '）：' + String((r.j && r.j.error && r.j.error.message) || '').slice(0, 160));
        var c = r.j.candidates && r.j.candidates[0], text = ((c && c.content && c.content.parts) || []).filter(function (p) { return p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
        var used = (r.j.usageMetadata && (+r.j.usageMetadata.totalTokenCount || 0)) || Math.ceil((ptxt.length + text.length) / 1.6);
        add(feat, used, !(r.j.usageMetadata && r.j.usageMetadata.totalTokenCount));
        if (o.json) {
            var cut = c && c.finishReason === 'MAX_TOKENS', d = null;
            try { d = parseJson(text); } catch (e) { d = null; }
            if (d && !cut && !d._salvaged) return { data: d, text: text, tokens: used + (o._prevTokens || 0), model: m, truncated: false };
            if (cut && !o._retried && cap < 65536) {   // v1.0.6：被切斷（就算救回一部分）→ 兩倍上限重試一次
                try { return await llm(prompt, Object.assign({}, o, { _cap: Math.min(65536, cap * 2), _retried: true, _prevTokens: used, _salvage: d, _salvageText: text })); }
                catch (e2) { if (d) return { data: d, text: text, tokens: used, model: m, truncated: true }; throw e2; }
            }
            if (d) return { data: d, text: text, tokens: used + (o._prevTokens || 0), model: m, truncated: true };
            if (o._salvage) return { data: o._salvage, text: o._salvageText || '', tokens: used + (o._prevTokens || 0), model: m, truncated: true };
            throw new Error((cut ? '模型回到一半被切斷（輸出上限）：' : '模型回的不是 JSON：') + text.slice(0, 120));
        }
        return { text: text, tokens: used, model: m };
    }

    /* ── 設定卡片 ── */
    function renderSettings() {
        var box = document.getElementById('nova-proactive-budget-box'); if (!box) return;
        var ae = document.activeElement; if (ae && box.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) return;
        var c = caps(), t = today();
        var IN = 'width:110px;background:var(--nv-input,#0f172a);border:1px solid var(--nv-line,#334155);border-radius:8px;padding:4px 6px;font-size:12px;color:inherit';
        var row = function (k, label) {
            var pct = c[k] ? Math.min(100, Math.round((k === 'total' ? t.total : t[k]) * 100 / c[k])) : 0;
            return '<div style="display:flex;align-items:center;gap:8px;font-size:12px;margin:4px 0"><span style="flex:1">' + label + '：今天 ' + fmtN(k === 'total' ? t.total : t[k]) + (k !== 'total' && t[k + '_est'] ? '（其中估 ' + fmtN(t[k + '_est']) + '）' : '')
                + (c[k] ? '／' + fmtN(c[k]) + '（' + pct + '%）' : '／不限') + '</span><input type="number" min="0" step="10000" data-pb-cap="' + k + '" value="' + c[k] + '" style="' + IN + '" title="0＝不限"></div>';
        };
        box.innerHTML = '<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" id="pb-on"' + (on() ? ' checked' : '') + ' style="width:18px;height:18px"> 讓 NOVA 主動做事（主動建議、長期目標、情境觸發）</label>'
            + '<div style="display:flex;align-items:center;gap:8px;font-size:12px;margin-top:6px">安靜時段 <input id="pb-quiet" value="' + esc(quiet()) + '" placeholder="22:00-08:00" style="' + IN + '"> <span style="opacity:.7">（這段時間不主動通知；空白＝不限）</span></div>'
            + '<div style="display:flex;align-items:center;gap:8px;font-size:12px;margin-top:6px">主動功能用的模型 <select id="pb-model" style="' + IN + ';width:auto">'
            + ['gemini-helium', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen'].map(function (m) { return '<option value="' + m + '"' + (m === model() ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></div>'
            + '<div style="margin-top:8px;font-size:12px;font-weight:600">每天 token 用量上限（0＝不限）</div>'
            + row('total', '合計') + row('ideas', '💡 主動建議') + row('watch', '⚡ 主動觸發') + row('goals', '🎯 長期目標') + row('triggers', '📍 情境觸發')
            + '<p style="font-size:10px;opacity:.7;margin-top:4px">用量是 NOVA 自己記的近似值；雲端分身代跑長期目標拿不到實際用量，用字數估算（標「估」）。超過上限當天就不再主動做，手動按「現在…」也會被擋。</p>';
        var g = function (id) { return box.querySelector('#' + id); };
        g('pb-on').onchange = function () { lsSet('nova_pro_on', this.checked ? '1' : '0'); };
        g('pb-quiet').onchange = function () { var v = this.value.replace(/\s/g, ''); if (v && !/^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(v)) { this.value = quiet(); return; } lsSet('nova_pro_quiet', v); };
        g('pb-model').onchange = function () { lsSet('nova_pro_model', this.value); };
        Array.prototype.forEach.call(box.querySelectorAll('[data-pb-cap]'), function (i) { i.onchange = function () { var v = Math.max(0, parseInt(i.value, 10) || 0); lsSet('nova_pro_cap_' + i.getAttribute('data-pb-cap'), v); i.blur(); renderSettings(); }; });
    }
    function mount() {
        if (document.getElementById('nova-proactive-budget-box')) { renderSettings(); return true; }
        var host = document.getElementById('tab-pbudget') || document.getElementById('tab-autotask'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-proactive-budget-box'; box.className = 'space-y-2';
        host.appendChild(box); renderSettings(); return true;
    }
    W.NovaProactiveBudget = { VERSION: VERSION, FEATS: FEATS, on: on, quiet: quiet, inQuiet: inQuiet, caps: caps, usage: usageAll, today: today, allow: allow, add: add, llm: llm, _parseJson: parseJson, model: model, renderSettings: renderSettings, mount: mount, _dayKey: dayKey };
    var n = 0; (function boot() { if (mount() || ++n > 60) return; setTimeout(boot, 500); })();
})(window);
