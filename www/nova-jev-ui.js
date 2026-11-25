/* ═════════════════════════════════════════════
   nova-jev-ui.js — NOVA Android 的 Jev 設定頁＋與技能／自主任務的銜接（跟 index.html 放同一個資料夾 www/）
   版本：v1.3.0
   版本紀錄：
   v1.3.0 - App v2.6.159：用途開關多一個「Nova Fusion 分派」（jev-f-route，對應 nova-jev.js 原本就有的 route 用途；nova-jev.js 的 loadUI／saveUI 本來就讀寫 jev-f-route，不用改）。
            nova-fusion.js 在分派／自動模式用它判斷專長與難度、驗證分派結果；沒開就用關鍵字規則。校準表（tuneFeatures）也跟著列出這個用途。
   v1.2.0 - App v2.6.130（搭配 nova-jev.js Android v1.7.0，對標桌面 index.html v3.128.0 的設定頁）：
            ① 區塊改名「⚡ 快速判斷（Jev／Gemini Decision）」，新增「判斷供應者」（Jev／Gemini Decision 1／自動）與「影子模式」，附 Gemini 免費方案的隱私提醒；
            ② 「各用途門檻與判斷紀錄」表格（#jev-tune，由 nova-jev.js 產生；只列手機有接上的五個用途）＋「匯出判斷紀錄」（存到手機「文件/NOVA_Jev/」）／「清除紀錄」；
            ③ init 注入：geminiKey（appState.keys.gemini 或 localStorage nova_key_gemini）、showToast、mergeGroups: []（手機只有智慧分派一個訊息題組，
               不夾帶意圖分類／模型分級）、tuneFeatures、saveLog（Capacitor Filesystem；沒有時退回瀏覽器下載）。
            ④ 總開關說明改成「需要 Jev 金鑰或 Gemini 金鑰（依供應者）」。截圖相關的「有截圖時附上」不顯示（手機目前沒有會附截圖的判斷）。
   v1.1.0 - App v2.6.58。設定頁多一個「智慧分派」開關（jev-f-dispatch，對應 nova-jev.js v1.5.0 的 routeTask）。
   v1.0.0 - 批次 7b（App v2.6.31）。① 設定頁「⚡ Jev 快速判斷」區塊（#tab-jev，id 跟 nova-jev.js 的 loadUI／saveUI 對得上：jev-key／jev-enabled／jev-thr／jev-f-*）。
            ② 銜接層 window.NovaJevUI：verifyDone（自主任務宣告完成前複查）。
            ③ 在 window.NovaJev 補上 nova-skill-ui.js 預期的介面：isOn(用途)、matchSkill(goal, [{name,text}])、suggestParams(候選值, goal)、suggestDrop(goal, steps)。
            手機版只顯示已接上的用途開關（verify／skill／params／partial／dispatch）。
   依賴：nova-jev.js（window.NovaJev）。Jev 沒開或任何失敗，一律回 null／false，呼叫端照原本流程。
   ═════════════════════════════════════════════ */
(function (W) {
    'use strict';
    var J = function () { return W.NovaJev; };
    var $ = function (id) { return document.getElementById(id); };
    var WIRED = [['verify', '完成前驗證', 'AI 宣告「任務完成」時用三題機率題複查；只有很有把握不對才退回，同一任務最多退回 2 次。'],
                 ['skill', '技能比對', '/ap 執行前，用 Jev 判斷已存技能能不能套用到這次任務（快、便宜）；不確定才問 AI。'],
                 ['params', '技能參數建議', '存技能設定參數時，「⚡ Jev 建議」會判斷哪些值下次會變。'],
                 ['partial', '半成品步驟篩選', '存成半成品時，建議取消冗餘／試探性的步驟。'],
                 ['route', 'Nova Fusion 分派', '主模型選 Nova Fusion 時，用 Jev 判斷每題需要哪種專長與多難，並驗證分派的回答；不合格自動升級成平行綜合。沒開就用關鍵字判斷。'],
                 ['dispatch', '智慧分派', '一般對話送出前，用 Jev 判斷要不要派專家並行處理（需先在「多專家 → 並行作業」開啟「智慧分派」）；不確定才問 AI。']];

    function mk(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
    function field(label, hint) { var d = mk('div', 'margin-top:12px;'); d.appendChild(mk('div', 'font-size:13px;font-weight:700;', label)); if (hint) d.appendChild(mk('div', 'font-size:11px;opacity:.65;margin:2px 0 6px;', hint)); return d; }
    var INP = 'width:100%;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:var(--nv-card-2,#1e293b);color:inherit;font-size:14px;box-sizing:border-box;';
    function toggle(id, label, hint) {
        var row = mk('label', 'display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--nv-line,#1e293b);');
        var cb = mk('input'); cb.type = 'checkbox'; cb.id = id; cb.style.cssText = 'width:20px;height:20px;flex:none;margin-top:2px;';
        cb.onchange = function () { J().saveUI(true); };
        var tx = mk('div'); tx.appendChild(mk('div', 'font-size:14px;font-weight:600;', label)); if (hint) tx.appendChild(mk('div', 'font-size:11px;opacity:.65;', hint));
        row.append(cb, tx); return row;
    }

    function render() {
        var el = $('tab-jev'); if (!el || !J()) return; el.textContent = '';
        el.appendChild(mk('div', 'font-size:12px;opacity:.75;line-height:1.5;', 'Jev 是 TypeSafe AI 的小決策模型：只回預先定義的選項（選一個／打分／機率），延遲約 0.1～0.5 秒、很便宜；不產生文字，所以只拿來做「判斷」。預設關閉，要填金鑰並打開總開關才會動；任何失敗都會退回原本流程。送出的內容（任務目標、執行紀錄摘要、技能描述）會傳到 TypeSafe AI。'));
        // v1.2.0：判斷供應者／影子模式
        var pv = field('判斷供應者', 'Gemini Decision 1 是 Google 2026-11-11 推出的判斷模型，格式跟 Jev 幾乎一樣，用 NOVA 原本的 Gemini 金鑰；價格約 Jev 的 2.4 倍（一次判斷通常不到 0.001 美元）。注意：Gemini 免費方案送出的內容（訊息文字、任務目標）會被 Google 用來改進產品，付費方案不會。');
        var ps = mk('select', INP); ps.id = 'jev-provider';
        [['jev', 'Jev（TypeSafe AI）'], ['gemini', 'Gemini Decision 1（用 Gemini 金鑰）'], ['auto', '自動（Jev 優先，失敗時改用 Gemini）']].forEach(function (o) { ps.appendChild(new Option(o[1], o[0])); });
        ps.onchange = function () { J().saveUI(true); };
        pv.appendChild(ps); el.appendChild(pv);
        el.appendChild(toggle('jev-shadow', '影子模式', '主要供應者回答後，背景再問另一家（兩把金鑰都要有），只記錄兩邊是否一致、不影響決定；用來在換供應者前比較，會多花另一家的費用。'));
        var f = field('TypeSafe API Key', '存在這支手機的本機儲存，不會同步。'); var key = mk('input', INP); key.id = 'jev-key'; key.type = 'password'; key.autocomplete = 'off'; key.placeholder = 'API Key'; key.onchange = function () { J().saveUI(true); }; f.appendChild(key); el.appendChild(f);
        el.appendChild(toggle('jev-enabled', '啟用快速判斷（總開關）', '需要 Jev 金鑰或 Gemini 金鑰（依上面的供應者）。關閉時下面所有用途都不會呼叫。'));
        var t = field('信心門檻（0.5～0.95）', '越高越保守：只在很有把握時才採用 Jev 的判斷。預設 0.7。'); var thr = mk('input', INP); thr.id = 'jev-thr'; thr.type = 'number'; thr.step = '0.05'; thr.min = '0.5'; thr.max = '0.95'; thr.inputMode = 'decimal'; thr.onchange = function () { J().saveUI(true); }; t.appendChild(thr); el.appendChild(t);
        WIRED.forEach(function (w) { el.appendChild(toggle('jev-f-' + w[0], w[1], w[2])); });
        var row = mk('div', 'display:flex;gap:8px;margin-top:12px;');
        var save = mk('button', 'flex:1;min-height:44px;border-radius:10px;border:0;background:#6366f1;color:#fff;font-weight:700;', '儲存'); save.type = 'button'; save.onclick = function () { J().saveUI(false); };
        var test = mk('button', 'flex:1;min-height:44px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;font-weight:700;', '測試連線'); test.type = 'button'; test.onclick = function () { J().testConnection(); };
        row.append(save, test); el.appendChild(row);
        var out = mk('div', 'font-size:12px;margin-top:8px;word-break:break-all;'); out.id = 'jev-test-result'; el.appendChild(out);
        var st = mk('div', 'font-size:11px;opacity:.7;margin-top:8px;white-space:pre-wrap;line-height:1.5;'); st.id = 'jev-stats'; el.appendChild(st);
        // v1.2.0：各用途門檻與判斷紀錄
        var tf = field('各用途門檻與判斷紀錄', '門檻留空＝用上面的全域門檻。「影子一致」是兩家答案相同的比例；「標註一致」是快速判斷沒把握、改由 AI 決定時兩者相同的比例（目前只有智慧分派有標註）。標註滿 20 筆才會建議門檻。紀錄只存在這支手機，最近 400 筆。');
        var tune = mk('div', 'overflow-x:auto;margin-top:6px;'); tune.id = 'jev-tune'; tf.appendChild(tune); el.appendChild(tf);
        var row2 = mk('div', 'display:flex;gap:8px;margin-top:8px;');
        var exp = mk('button', 'flex:1;min-height:44px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;font-weight:700;', '⬇ 匯出判斷紀錄'); exp.type = 'button'; exp.onclick = function () { J().downloadLog(); };
        var clr = mk('button', 'flex:1;min-height:44px;border-radius:10px;border:1px solid var(--nv-line,#334155);background:transparent;color:inherit;font-weight:700;', '🗑 清除紀錄'); clr.type = 'button'; clr.onclick = function () { J().clearLogUI(); };
        row2.append(exp, clr); el.appendChild(row2);
        J().loadUI();
    }
    W.novaJevRenderSettings = render;

    // ── 銜接 nova-skill-ui.js 預期的介面 ──
    async function saveLog(text) {   // v1.2.0：判斷紀錄存到手機「文件/NOVA_Jev/」
        var name = 'NOVA_Jev_判斷紀錄_' + new Date().toISOString().slice(0, 10) + '.json';
        var FS = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.Filesystem;
        if (FS) {
            await FS.writeFile({ path: 'NOVA_Jev/' + name, data: text, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true });
            toast('✅ 已存到「文件/NOVA_Jev/' + name + '」');
            return;
        }
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function toast(m) { try { if (typeof W.showToast === 'function') W.showToast(m); } catch (e) { /* */ } }
    function install() {
        var j = J(); if (!j || j._androidGlue) return; j._androidGlue = true;
        try {   // v1.2.0
            j.init({
                geminiKey: function () { try { return (W.appState && W.appState.keys && W.appState.keys.gemini) || localStorage.getItem('nova_key_gemini') || ''; } catch (e) { return ''; } },
                showToast: toast, mergeGroups: [], tuneFeatures: WIRED.map(function (w) { return w[0]; }), saveLog: saveLog
            });
        } catch (e) { /* 舊版 nova-jev.js 沒有這些選項也不影響 */ }
        j.isOn = function (use) { try { return !!j.isActive(use); } catch (e) { return false; } };
        j.matchSkill = async function (goal, cands) {
            try { var r = await j.pickSkills(goal, (cands || []).map(function (c) { return { name: c.name, desc: c.text, outline: c.text }; }), 1); return r && r.ok && r.names && r.names[0] ? { name: r.names[0] } : null; } catch (e) { return null; }
        };
        j.suggestParams = async function (cands, goal) {
            try {
                var r = await j.rateParams(goal, (cands || []).map(function (c) { return { value: c.value, where: [c.label || ''] }; })); if (!r || !r.ok) return null;
                var thr = r.threshold || 0.7; return r.probs.map(function (p) { return p == null ? null : (p >= thr ? true : (p <= 1 - thr ? false : null)); });
            } catch (e) { return null; }
        };
        j.suggestDrop = async function (goal, steps) {
            try { var r = await j.rateSteps(goal, (steps || []).map(function (s) { return { label: s.label || '', outcome: s.outcome || '' }; })); return r && r.ok ? r.drop : null; } catch (e) { return null; }
        };
    }

    // 自主任務宣告 done 時複查。回傳 {reject:true, reason} 或 null（放行）
    async function verifyDone(goal, history, summary) {
        try {
            var j = J(); if (!j || !j.isActive('verify')) return null;
            var steps = (history || []).slice(-6).map(function (h) { var a = h.action || {}; return { label: (a.say || a.type || '') + (a.type ? '（' + a.type + '）' : ''), outcome: String(h.result || 'OK') }; });
            var r = await j.verifyCompletion({ goal: goal, steps: steps, summary: summary || '' });
            if (r && r.ok && r.approved === false) return { reject: true, reason: r.reason || '' };
        } catch (e) { /* 任何錯誤一律放行 */ }
        return null;
    }
    W.NovaJevUI = { verifyDone: verifyDone, render: render, install: install };
    install();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else setTimeout(render, 800);
})(window);
