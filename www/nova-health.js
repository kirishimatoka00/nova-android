/* ═══════════════════════════════════════════════════════════
   nova-health.js（Android）— 系統健康（一頁看完 NOVA 各部分的狀態）
   目前版本：v1.0.0-android.1（對標桌面設定分類「系統健康」）
   最後更新：2026-12-21

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.0-android.1 (2026-12-21) App v2.6.202。新檔（設定頁照桌面分類細分時新增的「系統健康」分類；搭配主動 NOVA 第一階段）。
            一張卡片（#nova-health-box，設定 › 系統健康）列出，全部只讀、不呼叫模型：
              ・更新後自動檢查（NovaSafety.smoke，上次結果＋「重新檢查」）
              ・雲端分身（有沒有設定、上次連上時間；「測試連線」呼叫 NovaDigest.cloudTest）
              ・模型備援最後一次切換（nova_failover_last）
              ・向量補建最後一次結果（NovaKbBackfill.last()）
              ・🗳 等你決定的件數、自主任務續跑點件數
              ・主動功能今天的 token 用量與上限（NovaProactiveBudget）、💡 主動建議上次結果
              ・🎯 長期目標（NovaGoals 載入時：進行中件數、下一步時間）
              ・App 版本、各檔版本與快取參數不一致的提醒（沿用 smoke 結果）
            【對外】NovaHealth = { VERSION, render, mount }
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaHealth) return;
    var VERSION = '1.0.0-android.1';
    var lsJ = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    var ls = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var when = function (ms) { if (!ms) return '—'; var d = new Date(ms), s = (Date.now() - ms) / 60000; return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + (s < 60 ? '（' + Math.max(0, Math.round(s)) + ' 分鐘前）' : s < 1440 ? '（' + Math.round(s / 60) + ' 小時前）' : ''); };
    var fmtN = function (n) { n = Math.round(+n || 0); return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n); };
    function row(icon, label, text, lvl) {
        var col = lvl === 'bad' ? '#f87171' : lvl === 'warn' ? '#fbbf24' : lvl === 'ok' ? '#34d399' : 'inherit';
        return '<div style="display:flex;gap:8px;font-size:12px;padding:5px 0;border-bottom:1px solid var(--nv-line,#1e293b)"><span style="width:18px">' + icon + '</span><span style="width:96px;opacity:.75;flex:none">' + esc(label) + '</span><span style="flex:1;color:' + col + '">' + text + '</span></div>';
    }
    function collect() {
        var R = [];
        var appV = (W.NOVA_APP_VERSION || ls('nova_app_version', '')) || '';
        R.push(row('📱', 'App 版本', esc('v' + String(appV).replace(/^v/, '')) + (W.NOVA_INDEX_VERSION ? '　index ' + esc(W.NOVA_INDEX_VERSION) : '')));
        var sm = lsJ('nova_smoke_last', null);
        if (sm) R.push(row('🩺', '更新後檢查', when(sm.at) + '　' + (sm.fail && sm.fail.length ? '❌ ' + esc(sm.fail.slice(0, 3).join('；')) : sm.warn && sm.warn.length ? '⚠️ ' + esc(sm.warn.slice(0, 2).join('；')) : '✅ 全部正常'), sm.fail && sm.fail.length ? 'bad' : sm.warn && sm.warn.length ? 'warn' : 'ok'));
        else R.push(row('🩺', '更新後檢查', '還沒跑過'));
        var D = W.NovaDigest, cr = false; try { cr = !!(D && D.cloudApi && D.cloudApi.ready()); } catch (e) { /* */ }
        var cok = +ls('nova_cloud_phone_ok', '0') || 0;
        R.push(row('☁️', '雲端分身', cr ? (cok ? '上次連上 ' + when(cok) : '已設定，還沒連上過') : '沒有設定（設定 › 主動與提醒 › 雲端分身）', cr ? (cok && Date.now() - cok < 3600000 ? 'ok' : 'warn') : ''));
        var fo = lsJ('nova_failover_last', null);
        R.push(row('🔁', '模型備援', fo ? when(fo.at) + '　' + esc(fo.from + ' → ' + fo.to) + (fo.why ? '（' + esc(fo.why.slice(0, 60)) + '）' : '') : '沒有切換過', fo && Date.now() - fo.at < 3600000 ? 'warn' : ''));
        try { var bf = W.NovaKbBackfill && W.NovaKbBackfill.last && W.NovaKbBackfill.last(); R.push(row('🧠', '向量補建', bf ? when(bf.at) + '　補了 ' + (bf.done || 0) + ' 段' + (bf.err ? '　⚠️ ' + esc(String(bf.err).slice(0, 60)) : '') : '這次開 App 還沒跑', bf && bf.err ? 'warn' : '')); } catch (e) { /* */ }
        try { var A = W.NovaApprovals; if (A) { var n = A.pending().length; R.push(row('🗳', '等你決定', n ? n + ' 件　<a href="#nappr:ls:x">打開</a>' : '沒有', n ? 'warn' : 'ok')); } } catch (e) { /* */ }
        try { var S = W.NovaSafety; if (S && S.resumeList) { var rl = S.resumeList(); R.push(row('⏯', '續跑點', rl.length ? rl.length + ' 個沒做完的自主任務' : '沒有', rl.length ? 'warn' : '')); } } catch (e) { /* */ }
        try {
            var P = W.NovaProactiveBudget;
            if (P) {
                var c = P.caps(), t = P.today();
                R.push(row('🪙', '主動功能', (P.on() ? '開' : '<b>關</b>') + (P.inQuiet() ? '（安靜時段）' : '') + '　今天 ' + fmtN(t.total) + (c.total ? '／' + fmtN(c.total) : '') + ' tokens'
                    + '（建議 ' + fmtN(t.ideas) + '、目標 ' + fmtN(t.goals) + '、觸發 ' + fmtN(t.triggers) + '）', c.total && t.total >= c.total ? 'bad' : c.total && t.total > c.total * 0.8 ? 'warn' : ''));
            }
        } catch (e) { /* */ }
        var il = lsJ('nova_ideas_last', null);
        if (W.NovaIdeas) R.push(row('💡', '主動建議', il ? when(il.at) + '　' + (il.err ? '⚠️ ' + esc(il.err.slice(0, 80)) : '提出 ' + (il.n || 0) + ' 條') : '還沒跑過', il && il.err ? 'warn' : ''));
        try {
            var G = W.NovaGoals;
            if (G && G.list) { var gs = G.list().filter(function (g) { return g.status === 'active'; }), nx = gs.map(function (g) { return g.next || 0; }).filter(Boolean).sort()[0];
                R.push(row('🎯', '長期目標', gs.length ? gs.length + ' 個進行中' + (nx ? '，下一步 ' + when(nx).replace(/（.*）/, '') : '') + (G.enabled && !G.enabled() ? '（雲端代跑關閉）' : '') : '沒有進行中的目標')); }
        } catch (e) { /* */ }
        try { var T = W.NovaTriggers; if (T && T.summary) R.push(row('📍', '情境觸發', esc(T.summary()))); } catch (e) { /* */ }
        return R.join('');
    }
    function render() {
        var box = document.getElementById('nova-health-box'); if (!box) return;
        var B = 'padding:6px 12px;border-radius:8px;border:none;font-size:12px;';
        box.innerHTML = collect() + '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" id="nh-smoke" style="' + B + 'background:#0284c7;color:#fff">🩺 重新檢查</button>'
            + '<button type="button" id="nh-cloud" style="' + B + 'background:#334155;color:#fff">☁️ 測試雲端連線</button><button type="button" id="nh-re" style="' + B + 'background:#334155;color:#fff">↻ 重新整理</button></div><pre id="nh-out" style="white-space:pre-wrap;font-size:11px;margin-top:8px;opacity:.85"></pre>';
        var out = box.querySelector('#nh-out');
        box.querySelector('#nh-smoke').onclick = function () { try { var r = W.NovaSafety.smoke(); out.textContent = W.NovaSafety.smokeText ? W.NovaSafety.smokeText(r) : JSON.stringify(r); } catch (e) { out.textContent = '檢查失敗：' + e.message; } setTimeout(function () { var t = out.textContent; render(); var o2 = document.getElementById('nh-out'); if (o2) o2.textContent = t; }, 50); };
        box.querySelector('#nh-cloud').onclick = async function () { out.textContent = '⏳ 測試中…'; try { var r = await W.NovaDigest.cloudTest(); out.textContent = (r.lines || []).join('\n'); } catch (e) { out.textContent = '❌ ' + e.message; } };
        box.querySelector('#nh-re').onclick = function () { render(); };
    }
    function mount() {
        if (document.getElementById('nova-health-box')) { render(); return true; }
        var host = document.getElementById('tab-health'); if (!host) return false;
        var box = document.createElement('div'); box.id = 'nova-health-box'; box.className = 'space-y-2'; host.appendChild(box); render(); return true;
    }
    W.NovaHealth = { VERSION: VERSION, render: render, mount: mount, _collect: collect };
    var n = 0; (function boot() { if (mount() || ++n > 60) return; setTimeout(boot, 500); })();
})(window);
