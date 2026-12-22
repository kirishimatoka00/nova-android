/*
 * nova-ns-info.js（Android）— 設定頁的長說明收進 ⓘ，點了才顯示
 *   目前版本：v1.0.0-android.1（對標桌面 nova-ns-info.js v1.0.0）
 *   最後更新：2026-12-22
 *
 * 版本紀錄（只記這個檔案自己的變更）：
 *   v1.0.0-android.1 (2026-12-22) App v2.6.214。新檔，移植桌面 nova-ns-info.js v1.0.0（使用者要求「設定頁長說明收成 ⓘ」）。
 *            ① 設定視窗各小節裡較長的純說明（≥ 36 字、字級 ≤ 12px）收起來，在該項目的標題旁放一個 ⓘ，點了用小浮窗顯示原本的說明；再點一次或點別處關掉。
 *            ② 不會收的：有 id 的（多半是狀態列）、裡面有按鈕／輸入框／連結／區塊元素的、加了 ns-hint-keep 或 data-ns-info-off 的、
 *               「讀取中／載入中／檢查中…」這種暫時文字、收起後文字又被程式改掉的（當成狀態文字，自動放回原位並不再收）。
 *            ③ 找不到標題時，原地留一個「ⓘ 說明」小鈕。
 *            ④ 設定頁上方搜尋時，收起來的說明照常顯示（搜得到）。
 *            ⑤ 設定 › 一般與外觀 › 外觀與主題 最下面可以關掉（localStorage nova_ns_info_fold = '0'），關掉後全部說明照舊直接顯示。
 *            【手機版調整】手機的設定頁沒有桌面的 .ns-hint class，說明多半是 Tailwind 的 text-[10px]／text-[11px]／text-xs 灰字段落，
 *              或模組卡片裡行內 font-size 10～12px 的段落——改成依「純文字、字級 ≤ 12px、夠長」判斷；ⓘ 按鈕與浮窗的樣式由這個檔自己插入
 *              （不改 nova-ui.css）；ⓘ 觸控區 28×28。
 */
(function () {
  'use strict';
  if (window.NovaNsInfo) return;
  var VERSION = '1.0.0-android.1';
  var KEY = 'nova_ns_info_fold';
  var MIN_LEN = 36, MAX_FS = 12.6;
  var TITLE_SEL = 'label, h3, h4, b, strong, .font-bold, .font-semibold, .ns-row-title, .ns-title';
  var BLOCK_KIDS = 'input,select,textarea,button,a,p,div,ul,ol,table,pre,img,canvas,svg,[id],.nsi-btn';

  function on() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function modal() { return document.getElementById('settings-modal'); }
  function txt(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }

  function css() {
    if (document.getElementById('nsi-style')) return;
    var st = document.createElement('style'); st.id = 'nsi-style';
    st.textContent =
      'html:root body #settings-modal .ns-hint-folded{display:none !important}' +
      'html:root body #settings-modal .ns-searching .ns-hint-folded,html:root body #settings-modal.ns-searching .ns-hint-folded{display:block !important}' +
      'html:root body #settings-modal .nsi-btn{display:inline-flex !important;align-items:center;justify-content:center;width:28px;height:28px;min-height:0 !important;margin:-6px -4px -6px 2px;padding:0 !important;' +
        'border:0 !important;background:transparent !important;box-shadow:none !important;color:var(--nv-muted,#94a3b8) !important;font-size:15px;vertical-align:middle;cursor:pointer;border-radius:50%}' +
      'html:root body #settings-modal .nsi-btn i{color:inherit !important;font-size:15px}' +
      'html:root body #settings-modal .nsi-btn:active{color:var(--nv-accent-text,#60a5fa) !important}' +
      'html:root body #settings-modal .nsi-btn.nsi-btn-txt{width:auto;height:26px;margin:2px 0;padding:0 6px 0 2px !important;gap:3px;font-size:12px}' +
      'html:root body #settings-modal .nsi-btn.nsi-btn-txt span{color:inherit !important}' +
      '.nsi-pop{position:fixed;z-index:2147483200;padding:10px 12px;border-radius:10px;font-size:12.5px;line-height:1.65;' +
        'background:var(--nv-card,#1e293b);color:var(--nv-text-2,#cbd5e1);border:1px solid var(--nv-line-strong,rgba(148,163,184,.35));' +
        'box-shadow:var(--nv-shadow,0 10px 30px rgba(0,0,0,.35));white-space:normal;word-break:break-word}' +
      '.nsi-pop b,.nsi-pop strong{color:var(--nv-text,#f1f5f9)}' +
      'html.theme-light .nsi-pop{background:#ffffff;color:#334155;border-color:#cdd5e1}';
    document.head.appendChild(st);
  }

  function eligible(p) {
    if (!p || p.nodeType !== 1 || p.dataset.nsi) return false;
    if (!/^(P|DIV|SPAN|SMALL)$/.test(p.tagName)) return false;
    if (p.id || p.classList.contains('ns-hint-keep') || p.classList.contains('ns-hint-folded')) return false;
    if (!p.closest('.ns-sec-body')) return false;
    if (p.closest('[data-ns-info-off], .ns-hint-keep, .nsi-pop, #nova-health-box, .ns-sec-head, [contenteditable="true"]')) return false;
    if (p.querySelector(BLOCK_KIDS)) return false;
    if (p.style && p.style.display === 'none') return false;
    var t = txt(p);
    if (t.length < MIN_LEN) return false;
    if (/^(讀取中|載入中|正在|檢查中|⏳)/.test(t)) return false;   // 暫時文字，等等就會被換掉
    var fs = parseFloat(window.getComputedStyle(p).fontSize) || 14;
    if (fs > MAX_FS) return false;
    if (p.getClientRects().length === 0) return false;   // 看不到的（其他分類）先不處理，切到那裡時再收
    return true;
  }

  // 找這段說明所屬的標題：往前找兄弟，再往上一層找（最多三層）
  function findTitle(p) {
    var node = p, m = modal();
    for (var depth = 0; depth < 3 && node && node !== m; depth++) {
      var s = node.previousElementSibling, steps = 0;
      while (s && steps < 4) {
        if (s.dataset && s.dataset.nsi) { s = s.previousElementSibling; steps++; continue; }
        if (s.matches && s.matches(TITLE_SEL) && txt(s).length && txt(s).length <= 40) return pick(s);
        var inner = s.querySelector && s.querySelector('label, h3, h4, b, strong, .font-bold');
        if (inner && txt(inner).length <= 40 && !inner.closest('[data-nsi]')) return pick(inner);
        if (s.matches && s.matches('input,select,textarea,br,hr')) { s = s.previousElementSibling; steps++; continue; }
        break;
      }
      node = node.parentElement;
      if (!node || (node.classList && (node.classList.contains('ns-sec-body') || node.classList.contains('ns-cat')))) break;
    }
    return null;
  }
  function pick(t) {
    // label 裡面有核取方塊時，ⓘ 放進文字 span，避免點 ⓘ 時勾選到
    if (t.tagName === 'LABEL') { var span = t.querySelector(':scope > span'); if (span) { var b = span.querySelector('b, strong'); return b || span; } }
    return t;
  }

  function mkBtn(label) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'nsi-btn' + (label ? ' nsi-btn-txt' : '');
    b.setAttribute('aria-label', '說明'); b.title = '說明';
    b.innerHTML = '<i class="ph-bold ph-info"></i>' + (label ? '<span>說明</span>' : '');
    return b;
  }

  var _id = 0;
  function fold(p) {
    if (!eligible(p)) return;
    var id = 'nsi' + (++_id);
    p.dataset.nsi = id;
    var title = findTitle(p);
    var btn = mkBtn(!title);
    btn.dataset.nsiFor = id;
    if (title) title.appendChild(btn); else p.parentNode.insertBefore(btn, p);
    p.classList.add('ns-hint-folded');
    p._nsiText = txt(p);
    try {   // 收起來之後文字被程式改掉 → 是狀態文字，放回去
      var mo = new MutationObserver(function () { if (txt(p) !== p._nsiText) { unfold(p, true); mo.disconnect(); } });
      mo.observe(p, { childList: true, characterData: true, subtree: true });
      p._nsiMo = mo;
    } catch (e) { /* ignore */ }
  }
  function unfold(p, keep) {
    var id = p.dataset.nsi; if (!id) return;
    var b = document.querySelector('.nsi-btn[data-nsi-for="' + id + '"]'); if (b) b.remove();
    p.classList.remove('ns-hint-folded');
    if (keep) p.classList.add('ns-hint-keep');
    delete p.dataset.nsi;
    try { if (p._nsiMo) p._nsiMo.disconnect(); } catch (e) { /* ignore */ }
    if (pop && pop._for === p) closePop();
  }

  // ── 浮窗 ──
  var pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } }
  function openPop(btn) {
    var p = document.querySelector('[data-nsi="' + btn.dataset.nsiFor + '"]');
    if (!p) return;
    if (pop && pop._for === p) { closePop(); return; }
    closePop();
    pop = document.createElement('div');
    pop.className = 'nsi-pop'; pop.setAttribute('role', 'tooltip');
    pop.textContent = p.textContent.replace(/\s+/g, ' ').trim();
    pop._for = p;
    document.body.appendChild(pop);
    var r = btn.getBoundingClientRect(), w = Math.min(360, window.innerWidth - 24);
    pop.style.maxWidth = w + 'px';
    var left = Math.max(12, Math.min(r.left - 12, window.innerWidth - w - 12));
    pop.style.left = left + 'px';
    var h = pop.offsetHeight, top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    pop.style.top = top + 'px';
  }

  function scan() {
    if (!on()) return;
    var m = modal(); if (!m) return;
    var bs = m.querySelectorAll('.nsi-btn');   // 說明本身被重畫掉了 → 把留下來的 ⓘ 拿掉
    for (var k = 0; k < bs.length; k++) { if (!m.querySelector('[data-nsi="' + bs[k].dataset.nsiFor + '"]')) bs[k].remove(); }
    var list = m.querySelectorAll('.ns-sec-body p, .ns-sec-body div, .ns-sec-body span, .ns-sec-body small');
    for (var i = 0; i < list.length; i++) { try { fold(list[i]); } catch (e) { /* ignore */ } }
  }
  function unfoldAll() {
    var list = document.querySelectorAll('#settings-modal [data-nsi]');
    for (var i = 0; i < list.length; i++) unfold(list[i]);
  }
  function setFold(v) {
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* ignore */ }
    if (v) scan(); else unfoldAll();
  }

  // 「一般與外觀 › 外觀與主題」最下面加一個開關
  function addToggle() {
    if (document.getElementById('nova-nsi-toggle')) return true;
    var host = document.getElementById('tab-ui'); if (!host) return false;
    var row = document.createElement('label');
    row.className = 'ns-hint-keep'; row.setAttribute('data-ns-info-off', '1');
    row.style.cssText = 'display:flex;align-items:flex-start;gap:8px;margin-top:12px;font-size:13px;cursor:pointer';
    row.innerHTML = '<input type="checkbox" id="nova-nsi-toggle" style="width:18px;height:18px;margin-top:2px;flex:none"><span><b>設定頁的說明文字收進 ⓘ</b>'
      + '<span style="display:block;font-size:12px;opacity:.75;margin-top:2px">勾選後，較長的說明改成點旁邊的 ⓘ 才顯示；取消就全部直接顯示。</span></span>';
    host.appendChild(row);
    var cb = row.querySelector('input'); cb.checked = on();
    cb.addEventListener('change', function () { setFold(cb.checked); });
    return true;
  }

  var timer = null;
  function schedule() { if (timer) return; timer = setTimeout(function () { timer = null; scan(); }, 150); }

  var inited = false;
  function init() {
    var m = modal(); if (!m) return false;
    if (inited) return true; inited = true;
    css(); addToggle(); scan();
    try {
      new MutationObserver(function (recs) {
        for (var i = 0; i < recs.length; i++) {
          var r = recs[i];
          if (r.type === 'attributes') { schedule(); return; }   // 打開設定、切換分類（class／style 改變）
          if (r.type === 'childList' && r.addedNodes.length) {
            for (var j = 0; j < r.addedNodes.length; j++) {
              var n = r.addedNodes[j];
              if (n.nodeType === 1 && !(n.classList && n.classList.contains('nsi-btn'))) { schedule(); return; }
            }
          }
        }
      }).observe(m, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    } catch (e) { /* ignore */ }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.nsi-btn');
      if (b) { e.preventDefault(); e.stopPropagation(); openPop(b); return; }
      if (pop && !(e.target.closest && e.target.closest('.nsi-pop'))) closePop();
    }, true);
    window.addEventListener('resize', closePop);
    m.addEventListener('scroll', closePop, true);
    var t = 0; (function tg() { if (addToggle() || ++t > 40) return; setTimeout(tg, 500); })();
    return true;
  }

  window.NovaNsInfo = {
    VERSION: VERSION, scan: scan, setFold: setFold, enabled: on,
    stats: function () { return { folded: document.querySelectorAll('#settings-modal [data-nsi]').length, buttons: document.querySelectorAll('#settings-modal .nsi-btn').length, on: on() }; },
    _eligible: eligible, _findTitle: findTitle
  };
  var n = 0; (function boot() { if (init() || ++n > 60) return; setTimeout(boot, 500); })();
})();
