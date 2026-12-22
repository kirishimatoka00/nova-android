/* ═══════════════════════════════════════════════════════════
   nova-subpage.js（Android）— 向量資料庫、簡報生成改在主畫面上面開，不再整頁跳走
   目前版本：v1.0.3-android.1（對標桌面 nova-keybridge.js v1.0.0＋nova-app-main.js v1.81.0 的 novaOpenSubPage）
   最後更新：2026-12-22

   版本紀錄（只記這個檔案自己的變更）：
   v1.0.3-android.1 (2026-12-22) App v2.6.215。黑夜2 已拿掉，疊層預設底色拿掉 dark2 分支（舊的 dark2 照黑夜 #131a24）。
   v1.0.2-android.1 (2026-12-22) App v2.6.213。疊層開啟時的預設底色支援新主題「🌙 黑夜2」（dark2 → #0b0d14）。
   v1.0.1-android.1 (2026-12-20) App v2.6.199。疊層開啟時的預設底色支援「☀️ 白晝2（ag-light → #fdfdfe）」與現有白晝（#fafbfd）／黑夜（#131a24）。
   v1.0.0-android.1 (2026-12-20) App v2.6.198。新檔。使用者回報（電腦版先遇到、手機也有）：跳到向量資料庫再回主畫面，原本已輸入暗碼解鎖的狀態被解除；
            向量資料庫右上角顯示「尚未設定 Gemini 金鑰」。
            【手機的原因】＋選單的「向量資料庫」「簡報生成」是整頁跳轉（<a href="./knowledgebank.html">），主畫面被關掉、記憶體清空：
              資料保管（nova-vault.js）解開的金鑰只在記憶體，回主畫面時整個 App 重新載入，就回到鎖定；聊天畫面、進行中的工作也一起重來。
              金鑰顯示：手機的 API 金鑰一直是明文存在 localStorage（手機沒有桌面 11 月加的本機資料加密），向量資料庫頁讀的就是那一份，
              照理讀得到；這版仍加上保險（下面 ③），萬一 localStorage 是空的、主畫面記憶體裡有，就用主畫面的。
            【做法】（桌面是另開獨立視窗；手機只有一個 WebView，改成在主畫面上面疊一層全螢幕 iframe，主畫面一直活著）
              ① 主畫面（host）：攔截指到 knowledgebank.html、presentation_generator.html 的連結（＋選單那兩顆），改呼叫 open(網址)：
                 全螢幕 iframe（同源，localStorage／IndexedDB 跟主畫面共用），上下留安全區域；history.pushState 一層，
                 Android 返回鍵（popstate）＝關閉這一層。關閉後重新整理主畫面跟這兩頁有關的狀態（知識庫問答模式按鈕），
                 並請主畫面在背景補算向量（NovaKbBackfill，nova-app-main.js v1.5.57），發出 nova-subpage-closed 事件。
                 對外 window.novaOpenSubPage(網址)（同桌面名稱），之後其他功能要開這兩頁也用它。
              ② 子頁（client，自動）：在 iframe 裡載入這個檔就變成 client。頁面上「返回」（指到 index.html 的連結）改成關閉這一層，
                 不會在 iframe 裡再開一份主畫面。直接開啟（不在 iframe 裡）時照原本的連結。
              ③ 子頁讀 localStorage 的 nova_key_*：本機有值照用；沒有值時改讀主畫面記憶體裡的 appState.keys（只讀，不寫回硬碟）。
            【對外】NovaSubpage = { version, isHost, open(網址), close(), isOpen(), current() }
            【限制】iframe 裡的頁面一樣在這個 WebView 跑，開著時多占一些記憶體；關掉就整個移除。只在桌面 Chrome 測過開關、返回鍵模擬（history.back）
              與暗碼解鎖狀態保留，沒在手機實機上測過。
   ═══════════════════════════════════════════════════════════ */
(function (W) {
    'use strict';
    if (W.NovaSubpage) return;
    var VERSION = '1.0.3-android.1';
    var PAGES = /(^|\/)(knowledgebank|presentation_generator)\.html(\?|#|$)/i;
    var hostApi = null;
    try { var P = W.parent; if (P && P !== W && P.NovaSubpage && P.NovaSubpage.isHost) hostApi = P.NovaSubpage; } catch (e) { hostApi = null; }

    /* ════════ 子頁（在 iframe 裡） ════════ */
    if (hostApi) {
        D_onReady(function () {
            document.addEventListener('click', function (e) {
                var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
                if (!a) return;
                var h = a.getAttribute('href') || '';
                if (/(^|\/)index\.html([?#].*)?$/i.test(h) || h === './' || h === '/') { e.preventDefault(); e.stopPropagation(); try { hostApi.close(); } catch (er) { /* */ } }
            }, true);
        });
        var rawGet = Storage.prototype.getItem;
        Storage.prototype.getItem = function (k) {
            var v = rawGet.call(this, k);
            if ((v === null || v === '') && this === W.localStorage && typeof k === 'string' && k.indexOf('nova_key_') === 0) {
                try { var ks = W.parent.appState && W.parent.appState.keys, n = k.slice(9); if (ks && ks[n]) return String(ks[n]); } catch (e) { /* */ }
            }
            return v;
        };
        W.NovaSubpage = { version: VERSION, isHost: false, close: function () { try { hostApi.close(); } catch (e) { /* */ } }, inOverlay: true };
        return;
    }

    /* ════════ 主畫面 ════════ */
    var S = { ov: null, ifr: null, url: '', hist: false, ignorePop: false };
    function isOpen() { return !!S.ov; }
    function bg() { try { var t = localStorage.getItem('nova_theme') || 'dark'; return t === 'ag-light' ? '#fdfdfe' : (t === 'light' ? '#fafbfd' : '#131a24'); } catch (e) { return '#131a24'; } }
    function open(url) {
        url = String(url || '');
        if (!url) return false;
        if (S.ov) { if (S.url !== url) { S.url = url; S.ifr.src = url; } return true; }
        var ov = document.createElement('div');
        ov.id = 'nova-subpage';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:' + bg() + ';padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box;display:flex;flex-direction:column;';
        var f = document.createElement('iframe');
        f.src = url;
        f.title = /presentation/.test(url) ? '簡報生成' : '向量資料庫';
        f.setAttribute('allow', 'clipboard-read; clipboard-write; microphone; camera; fullscreen');
        f.style.cssText = 'flex:1;width:100%;border:0;display:block;background:' + bg() + ';';
        ov.appendChild(f);
        document.body.appendChild(ov);
        S.ov = ov; S.ifr = f; S.url = url;
        try { history.pushState({ novaSubpage: 1 }, ''); S.hist = true; } catch (e) { S.hist = false; }
        try { document.documentElement.style.overflow = 'hidden'; } catch (e) { /* */ }
        return true;
    }
    function after() {
        try { if (typeof W.updateKbToggleUI === 'function') W.updateKbToggleUI(); } catch (e) { /* */ }
        try { if (W.NovaKbBackfill && W.NovaKbBackfill.kick) W.NovaKbBackfill.kick(3000); } catch (e) { /* */ }
        try { W.dispatchEvent(new CustomEvent('nova-subpage-closed', { detail: { url: S.lastUrl || '' } })); } catch (e) { /* */ }
    }
    function close(fromPop) {
        if (!S.ov) return false;
        S.lastUrl = S.url;
        try { S.ifr.src = 'about:blank'; } catch (e) { /* */ }
        try { S.ov.remove(); } catch (e) { /* */ }
        S.ov = null; S.ifr = null; S.url = '';
        try { document.documentElement.style.overflow = ''; } catch (e) { /* */ }
        if (S.hist && !fromPop) { S.hist = false; S.ignorePop = true; try { history.back(); } catch (e) { S.ignorePop = false; } }
        S.hist = false;
        after();
        return true;
    }
    W.addEventListener('popstate', function () {
        if (S.ignorePop) { S.ignorePop = false; return; }
        if (S.ov) close(true);
    });
    document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        var h = a.getAttribute('href') || '';
        if (!PAGES.test(h) || a.target === '_blank') return;
        e.preventDefault();
        try { if (a.classList.contains('nv-pm') && typeof W.togglePlusMenu === 'function') W.togglePlusMenu(); } catch (er) { /* */ }
        open(h);
    }, true);

    W.NovaSubpage = { version: VERSION, isHost: true, open: open, close: function () { return close(false); }, isOpen: isOpen, current: function () { return S.url; } };
    W.novaOpenSubPage = open;

    function D_onReady(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
})(window);
