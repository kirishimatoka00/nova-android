/*
  ════════════════════════════════════════════════════════════════
  nova-light-contrast.js（Android）— 白晝模式文字對比自動修正
  ════════════════════════════════════════════════════════════════
  目前版本：v1.0.0-android.1（對標桌面 nova-light-contrast.js v1.0.0）
  最後更新：2026-12-22

  版本紀錄：
  v1.0.0-android.1 - App v2.6.214。新檔，原樣移植桌面 nova-light-contrast.js v1.0.0（使用者要求「白晝模式的文字對比自動修正，只移植對比修正、手機保留白晝2」）。
           程式邏輯沒有改，只改這段版本紀錄與 VERSION。作用範圍：<html> 有 theme-light 時——也就是「☀️ 白晝」與「☀️ 白晝2」都會調深看不清楚的字；
           黑夜、黑夜2 不作用（切回黑夜時把改過的顏色全部還原）。下面是桌面版的說明：
  v1.0.0 - 新檔（使用者要求「白晝模式有許多外觀問題，大都為文字對比問題，請修正」；搭配 index.html desktop-patch v3.187.0、新檔 nova-light-fix.css v1.0.0）。
           很多模組的文字顏色是為黑夜寫死在行內 style（例如淺灰 #94a3b8、近白 #e2e8f0、淺綠 #4ade80、淺紫 #c4b5fd、黃 #fbbf24），
           或用了白晝換色表沒涵蓋的強調色 class，在白底上幾乎看不清楚。逐一改每個模組容易漏，這裡改成在畫面上直接檢查：
           ① 只在 <html> 有 theme-light 時作用：找出看得到、有文字（或 Phosphor 圖示）的元素，算出它實際的文字顏色與背後的底色
              （往上找第一個不透明的底色，連同元素與上層的透明度一起算），白／淺底上對比不到 4.5:1 的，保留原本色相把顏色調深到剛好 4.5:1。
           ② 深色底（例如藍色按鈕上的白字、程式碼區塊）不動；有漸層背景、輸入中的編輯器（contenteditable）、程式碼、canvas 也不動。
           ③ 改過的元素記下原本的行內顏色（data-nlc），切回黑夜時全部還原；元素的 class／style 變了（例如切換分頁、按鈕變成選取狀態）會先還原再重新判斷，
              不會把選取狀態的白字蓋成深色。
           ④ 畫面有變動時（新訊息、打開設定、切換分類…）只檢查變動的那一塊，0.25 秒合併一次、分批處理，不卡畫面。
  ════════════════════════════════════════════════════════════════
*/
(function (W, D) {
    'use strict';
    if (W.NovaLightContrast) return;
    var VERSION = '1.0.0-android.1', TARGET = 4.5, ATTR = 'data-nlc';
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CANVAS: 1, IFRAME: 1, SVG: 1, PATH: 1, IMG: 1, VIDEO: 1, AUDIO: 1, BR: 1, HR: 1, OPTION: 1, TEMPLATE: 1, HEAD: 1, META: 1, LINK: 1 };
    var SKIP_SEL = '[contenteditable=""],[contenteditable="true"],pre,code,.hljs,.cm-editor,.monaco-editor,#nova-canvas-source,[data-nlc-skip]';

    function light() { return D.documentElement.classList.contains('theme-light'); }
    function parse(c) {
        var m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/.exec(c || '');
        if (!m) return null;
        var a = m[4] == null ? 1 : (String(m[4]).slice(-1) === '%' ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
        return [+m[1], +m[2], +m[3], a];
    }
    function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    function lum(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
    function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
    function blend(fg, bg, a) { return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)]; }
    function toHsl(c) {
        var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
        if (mx !== mn) { var d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
        return [h, s, l];
    }
    function toRgb(h, s, l) {
        function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
        if (!s) return [l * 255, l * 255, l * 255];
        var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
        return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
    }

    // 背後實際的底色：往上找第一個夠不透明的底色；遇到漸層／背景圖就放棄（不知道底色）
    var bgCache = new Map();
    function bgOf(el) {
        var chain = [], cur = el, res = null;
        while (cur && cur.nodeType === 1) {
            if (bgCache.has(cur)) { res = bgCache.get(cur); break; }
            chain.push(cur);
            var cs = W.getComputedStyle(cur);
            if (cs.backgroundImage && cs.backgroundImage !== 'none' && /gradient|url\(/.test(cs.backgroundImage)) { res = false; break; }
            var b = parse(cs.backgroundColor);
            if (b && b[3] >= 0.6) { res = b; break; }
            cur = cur.parentElement;
        }
        if (res === null) res = [255, 255, 255, 1];
        chain.forEach(function (n) { bgCache.set(n, res); });
        return res;
    }
    function opacityOf(el) { var o = 1, n = el, i = 0; while (n && n.nodeType === 1 && i < 12) { var v = parseFloat(W.getComputedStyle(n).opacity); if (v < 1) o *= v; n = n.parentElement; i++; } return o; }
    function hasText(el) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
        if (el.tagName === 'I' && /\bph(-[a-z]+)?\b/.test(el.className || '')) return true;
        for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) return true;
        return false;
    }
    function visible(el) { return el.getClientRects().length > 0; }

    function restore(el) {
        var o = el.getAttribute(ATTR); if (o === null) return;
        var i = o.lastIndexOf('|'), v = o.slice(0, i), p = o.slice(i + 1);
        if (v) el.style.setProperty('color', v, p); else el.style.removeProperty('color');
        el.removeAttribute(ATTR);
    }
    function fix(el) {
        if (SKIP_TAGS[el.tagName.toUpperCase()] || !hasText(el) || !visible(el)) return;
        if (el.closest(SKIP_SEL)) return;
        var cs = W.getComputedStyle(el), fg = parse(cs.color); if (!fg || fg[3] < 0.15) return;
        if (cs.webkitTextFillColor && /transparent|rgba\(0, 0, 0, 0\)/.test(cs.webkitTextFillColor)) return;
        var bg = bgOf(el); if (!bg || lum(bg) < 0.45) return;               // 深色底：不動
        var op = opacityOf(el) * fg[3];
        var eff = blend(fg, bg, op);
        if (ratio(eff, bg) >= TARGET) return;
        var hsl = toHsl(fg), best = null;
        for (var l = hsl[2]; l >= 0; l -= 0.02) {
            var c = toRgb(hsl[0], Math.min(1, hsl[1] * 1.05), l);
            best = c;
            if (ratio(blend(c, bg, op), bg) >= TARGET) break;
        }
        if (!best) return;
        if (!el.hasAttribute(ATTR)) el.setAttribute(ATTR, el.style.getPropertyValue('color') + '|' + el.style.getPropertyPriority('color'));
        el.style.setProperty('color', 'rgb(' + Math.round(best[0]) + ',' + Math.round(best[1]) + ',' + Math.round(best[2]) + ')', 'important');
    }

    // ── 排程：變動的區塊合併後分批處理 ──
    var pending = new Set(), timer = null, running = false, obs = null;
    function queue(n) { if (n && n.nodeType === 1) pending.add(n); if (!timer) timer = setTimeout(flush, 250); }
    function flush() {
        timer = null; if (running) { timer = setTimeout(flush, 120); return; }
        if (!light()) { pending.clear(); return; }
        var roots = Array.from(pending); pending.clear();
        roots = roots.filter(function (r) { return r.isConnected && !roots.some(function (o) { return o !== r && o.contains(r); }); });
        var list = [];
        roots.forEach(function (r) { list.push(r); var a = r.getElementsByTagName('*'); for (var i = 0; i < a.length; i++) list.push(a[i]); });
        if (!list.length) return;
        running = true; bgCache = new Map();
        var i = 0;
        (function step() {
            if (!light()) { running = false; return; }
            var end = Math.min(list.length, i + 400);
            for (; i < end; i++) { var el = list[i]; try { if (el.isConnected) { restore(el); fix(el); } } catch (e) { /* */ } }
            if (obs) obs.takeRecords();   // 自己改的 style 不要再觸發一次
            if (i < list.length) setTimeout(step, 0); else { running = false; bgCache = new Map(); }
        })();
    }
    function restoreAll() { Array.prototype.forEach.call(D.querySelectorAll('[' + ATTR + ']'), restore); if (obs) obs.takeRecords(); }
    var wasLight = null;
    function onTheme() {
        var l = light(); if (l === wasLight) return; wasLight = l;
        if (l) queue(D.body); else { pending.clear(); restoreAll(); }
    }
    function start() {
        if (!D.body) { setTimeout(start, 100); return; }
        obs = new MutationObserver(function (recs) {
            var themeChanged = false;
            for (var k = 0; k < recs.length; k++) {
                var r = recs[k];
                if (r.target === D.documentElement) { themeChanged = true; continue; }
                if (!light()) continue;
                if (r.type === 'childList') { for (var j = 0; j < r.addedNodes.length; j++) queue(r.addedNodes[j].nodeType === 1 ? r.addedNodes[j] : r.target); }
                else if (r.type === 'characterData') queue(r.target.parentElement);
                else queue(r.target);
            }
            if (themeChanged) onTheme();
        });
        obs.observe(D.documentElement, { attributes: true, attributeFilter: ['class'] });
        obs.observe(D.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
        onTheme();
    }
    W.NovaLightContrast = { VERSION: VERSION, rescan: function () { if (light()) queue(D.body); }, restoreAll: restoreAll, _t: { ratio: ratio, parse: parse, fix: fix } };
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})(window, document);
