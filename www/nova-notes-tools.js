/* ═══════════════════════════════════════════════════════════════════
 * nova-notes-tools.js — 讓 AI 讀寫 NOVA 筆記的工具
 *   目前版本：v1.1.0-android.1（對標桌面 v1.1.0）
 *   最後更新：2026-12-09
 *
 * 版本紀錄（只記這個檔案自己的變更）：
 *   v1.1.0-android.1 (2026-12-09，App v2.6.184) 移植自桌面 nova-notes-tools.js v1.1.0（工具邏輯、Markdown 轉換、版本碼、復原、確認內容逐字相同）。
 *     與桌面版的差異：① 手機沒有 Python 引擎，主聊天走 nova-fc.js 的工具迴圈（nova-app-main.js v1.5.43 把九個工具註冊成「筆記」來源，
 *        訊息提到筆記時自動走工具迴圈）；多 Bot 由 nova-experts-glue.js v1.11.2 接上（讀取 deps.notesTool、寫入 botWrite 帶 preApproved）。
 *     ② 確認視窗改成手機排版：從底部彈出、按鈕加大；「↶ 復原」提示放在輸入區上方、置中。③ 手機沒有本機加密（NovaLocalVault），locked() 永遠是 false。
 *   v1.1.0 (2026-12-09) 子代理、多 Bot、常駐大腦也能用（使用者要求；搭配 nova-app-main.js v1.64.0、nova-subagent.js v1.1.0、nova-bots.js v1.8.0）。
 *     ① execute 的 ctx 多 preApproved：true＝呼叫端已經自己問過使用者（多 Bot 的寫入把關：確認視窗、或沒人在場時的「待批准」被批准後執行），
 *        這裡就不再跳第二次確認視窗。其他呼叫端（主聊天、子代理、自主任務）照舊：改到原有內容時由這裡跳確認。
 *     ② 新增 titleOf(id)：給多 Bot 的確認視窗與待批准說明顯示筆記標題。
 *   v1.0.0 (2026-12-09) 新檔（使用者要求；搭配 nova-app-main.js v1.63.0、index.html desktop-patch v3.167.0、
 *     nova-auto-loop.js v1.9.0、nova-auto-plan.js v1.6.0；引擎不用換）。
 *     【為什麼在前端執行】筆記存在前端 IndexedDB（NovaDB 的 notes），而且被 nova-localvault.js 加密，引擎讀不到；
 *       把筆記明文同步給引擎等於讓加密失效。所以工具做在瀏覽器端，跟「派子代理」一樣由主聊天迴圈在前端處理，
 *       透過 nova-app-main.js 提供的 window._novaNotesBridge 讀寫 appState.notes（存檔走 saveToDB，會自動更新同步時間戳記 _syncTs）。
 *     【八個工具】
 *       唯讀：notes_search（關鍵字搜尋標題與內文，回傳摘錄）、notes_list（依資料夾／標籤列出）、notes_folders（資料夾與標籤清單）、
 *             notes_read（讀全文，轉成 Markdown；公式 → $…$、圖片 → [圖片 n]；附版本碼 rev；長文用 offset 分段讀）。
 *       直接執行（使用者選的權限）：notes_create（新增筆記；資料夾不存在會自動建立）、notes_append（加在最後／最前／某個標題那一段的最後）。
 *       先問使用者：notes_replace（精確取代一段文字，原文要剛好出現一次；只改文字節點，圖片與格式保留）、
 *                   notes_update_meta（改標題／資料夾／標籤）、notes_rewrite（整篇改寫，[圖片 n] 會換回原本的圖片）。
 *       不提供刪除。
 *     【保護】① 版本碼：修改類工具可以帶 notes_read 拿到的 rev，筆記已經被改過就拒絕（請 AI 重讀）；notes_rewrite 一定要帶。
 *       ② 使用者正在編輯器裡開著那篇筆記時，不寫入（避免編輯器存檔時蓋掉）。③ 本機加密鎖定時一律回覆「筆記已鎖定」。
 *       ④ 每次寫入前把舊版留在記憶體（每篇最近 5 版，最多 30 篇；重開 NOVA 後清空），寫入後右下角出現「↶ 復原」（15 秒），
 *          之後也可以用 NovaNotesTools.undo(筆記 id) 復原。⑤ 寫入過的筆記標上 aiEditedAt／aiEditedBy。⑥ 錄音筆記（type audio）唯讀。
 *       ⑦ 確認視窗顯示要改的內容（取代前後、改寫前後的字數與開頭、標題／資料夾／標籤的變化）；5 分鐘沒回應＝拒絕；多個依序排隊。
 *     【限制】只在 jsdom 驗證（tools 沒有真實模型測試）；Markdown 轉換只支援常用語法（標題、清單、引用、程式碼、表格、粗斜體、刪除線、連結）；
 *       子代理、多 Bot、常駐大腦、Python 端的 Function Calling 迴圈看不到這些工具（主聊天提到筆記時會改走瀏覽器端迴圈）。
 * ═══════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  var VERSION = '1.1.0-android.1';
  var READ_MAX = 20000, READ_DEFAULT = 8000;

  function B() { return global._novaNotesBridge || null; }
  function S(v) { return v == null ? '' : String(v); }
  function clip(s, n) { s = S(s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function esc(s) { return S(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fail(t) { return { success: false, text: t }; }
  function ok(t, extra) { return Object.assign({ success: true, text: t }, extra || {}); }

  // ───────────────────────── 資料存取 ─────────────────────────
  function notes() { var b = B(); try { return (b && b.notes()) || []; } catch (e) { return []; } }
  function findNote(id) {
    var k = S(id).trim(); if (!k) return null;
    var ns = notes();
    for (var i = 0; i < ns.length; i++) if (S(ns[i].id) === k) return ns[i];
    return null;
  }
  function locked() { var b = B(); try { return !!(b && b.locked && b.locked()); } catch (e) { return false; } }
  function editingId() { var b = B(); try { return b && b.editingId ? S(b.editingId()) : ''; } catch (e) { return ''; } }
  function hash(s) {   // FNV-1a 32 位元，轉 36 進位
    s = S(s); var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return h.toString(36);
  }
  function revOf(n) { return hash([S(n.title), S(n.folder), (n.tags || []).join('\u0001'), S(n.content)].join('\u0002')); }
  function tagsOf(n) { return Array.isArray(n.tags) ? n.tags.map(S) : []; }
  function folderOf(n) { return S(n.folder) || '未分類'; }
  function timeOf(n) { var t = Number(n._syncTs) || Number(n.aiEditedAt) || Number(n.id) || 0; return t; }
  function fmtTime(t) { if (!t) return ''; try { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } catch (e) { return ''; } }

  function parse(html) { return new DOMParser().parseFromString('<body>' + S(html) + '</body>', 'text/html'); }

  // 純文字（搜尋用）：公式還原成 $tex$；有快取（依 id＋版本碼）
  var plainCache = new Map();
  function plainOf(n) {
    var key = S(n.id), rv = revOf(n), c = plainCache.get(key);
    if (c && c.rev === rv) return c.text;
    var text = '';
    try {
      if (n.isHtml === false || !/[<&]/.test(S(n.content))) text = S(n.content);
      else {
        var b = parse(n.content).body;
        b.querySelectorAll('script,style').forEach(function (x) { x.remove(); });
        b.querySelectorAll('.nova-math[data-tex]').forEach(function (m) { m.textContent = '$' + m.getAttribute('data-tex') + '$'; });
        b.querySelectorAll('br').forEach(function (x) { x.replaceWith('\n'); });
        b.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6,tr,blockquote,pre').forEach(function (x) { x.append('\n'); });
        text = b.textContent.replace(/\n{3,}/g, '\n\n');
      }
    } catch (e) { text = S(n.content).replace(/<[^>]+>/g, ' '); }
    if (plainCache.size > 3000) plainCache.clear();
    plainCache.set(key, { rev: rv, text: text });
    return text;
  }

  // ───────────────────────── HTML → Markdown（給 AI 讀） ─────────────────────────
  function htmlToMd(html) {
    var doc = parse(html), imgN = 0;
    function inline(node) {
      var out = '';
      node.childNodes.forEach(function (c) { out += walk(c, true); });
      return out;
    }
    function walk(n, inl) {
      if (n.nodeType === 3) return n.nodeValue.replace(/\s+/g, ' ');
      if (n.nodeType !== 1) return '';
      var t = n.tagName.toLowerCase();
      if (t === 'script' || t === 'style') return '';
      if (n.classList && n.classList.contains('nova-math') && n.hasAttribute('data-tex')) {
        var tex = n.getAttribute('data-tex'), disp = n.getAttribute('data-display') === 'true' || n.getAttribute('data-display') === '1';
        return disp ? '$$' + tex + '$$' : '$' + tex + '$';
      }
      switch (t) {
        case 'br': return '\n';
        case 'img': imgN++; return '[圖片 ' + imgN + ']';
        case 'iframe': case 'video': return '[影片]';
        case 'strong': case 'b': { var x = inline(n).trim(); return x ? '**' + x + '**' : ''; }
        case 'em': case 'i': { var y = inline(n).trim(); return y ? '*' + y + '*' : ''; }
        case 's': case 'del': case 'strike': { var z = inline(n).trim(); return z ? '~~' + z + '~~' : ''; }
        case 'code': return n.parentNode && n.parentNode.tagName && n.parentNode.tagName.toLowerCase() === 'pre' ? n.textContent : '`' + n.textContent + '`';
        case 'a': { var tx = inline(n).trim(), href = n.getAttribute('href') || ''; return href && /^(https?:|mailto:)/i.test(href) ? '[' + (tx || href) + '](' + href + ')' : tx; }
        case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': return '\n\n' + '######'.slice(0, +t[1]) + ' ' + inline(n).trim() + '\n\n';
        case 'p': return '\n\n' + inline(n).trim() + '\n\n';
        case 'blockquote': return '\n\n' + block(n).trim().split('\n').map(function (l) { return '> ' + l; }).join('\n') + '\n\n';
        case 'pre': return '\n\n```\n' + n.textContent.replace(/\n$/, '') + '\n```\n\n';
        case 'hr': return '\n\n---\n\n';
        case 'ul': case 'ol': return '\n\n' + list(n, 0) + '\n\n';
        case 'table': return '\n\n' + table(n) + '\n\n';
        case 'details': return '\n\n' + block(n) + '\n\n';
        default:
          if (/^(div|section|article|header|footer|figure|figcaption|summary|main|aside)$/.test(t)) return inl ? inline(n) : '\n' + block(n) + '\n';
          return inline(n);
      }
    }
    function block(n) { var out = ''; n.childNodes.forEach(function (c) { out += walk(c, false); }); return out; }
    function list(n, depth) {
      var ordered = n.tagName.toLowerCase() === 'ol', k = 0, lines = [];
      Array.prototype.forEach.call(n.children, function (li) {
        if (li.tagName.toLowerCase() !== 'li') return;
        k++;
        var own = '', subs = '';
        li.childNodes.forEach(function (c) {
          if (c.nodeType === 1 && /^(ul|ol)$/i.test(c.tagName)) subs += '\n' + list(c, depth + 1);
          else own += walk(c, true);
        });
        lines.push('  '.repeat(depth) + (ordered ? k + '. ' : '- ') + own.replace(/\s*\n+\s*/g, ' ').trim() + subs);
      });
      return lines.join('\n');
    }
    function table(n) {
      var rows = Array.prototype.slice.call(n.querySelectorAll('tr'));
      if (!rows.length) return '';
      var cells = rows.map(function (r) {
        return Array.prototype.slice.call(r.children).filter(function (c) { return /^(td|th)$/i.test(c.tagName); })
          .map(function (c) { return inline(c).replace(/\s*\n+\s*/g, ' ').replace(/\|/g, '\\|').trim(); });
      });
      var w = Math.max.apply(null, cells.map(function (r) { return r.length; }));
      if (!w) return '';
      cells.forEach(function (r) { while (r.length < w) r.push(''); });
      var out = ['| ' + cells[0].join(' | ') + ' |', '|' + new Array(w + 1).join(' --- |')];
      for (var i = 1; i < cells.length; i++) out.push('| ' + cells[i].join(' | ') + ' |');
      return out.join('\n');
    }
    var md = block(doc.body);
    return { md: md.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), images: imgN };
  }

  // ───────────────────────── Markdown → HTML（AI 寫的內容） ─────────────────────────
  function safeUrl(u) { u = S(u).trim(); return /^(https?:|mailto:)/i.test(u) ? u : ''; }
  function mdInline(s) {
    var codes = [];
    s = S(s).replace(/`([^`\n]+)`/g, function (_, c) { codes.push(c); return '\u0000C' + (codes.length - 1) + '\u0000'; });
    s = esc(s);
    s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, function (m, tx, url) {
      var u = safeUrl(url.replace(/&amp;/g, '&'));
      return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + tx + '</a>' : tx;
    });
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+?)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~\n]+?)~~/g, '<del>$1</del>');
    s = s.replace(/\u0000C(\d+)\u0000/g, function (_, i) { return '<code>' + esc(codes[+i]) + '</code>'; });
    return s;
  }
  function mdToHtml(md, imgs) {
    imgs = imgs || [];
    var lines = S(md).replace(/\r\n?/g, '\n').split('\n'), out = [], i = 0;
    function isTableSep(l) { return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l); }
    function splitRow(l) { return l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(function (c) { return mdInline(c.replace(/\\\|/g, '|').trim()); }); }
    function imgLine(l) {
      var m = l.trim().match(/^\[圖片 (\d+)\]$/);
      return m && imgs[+m[1] - 1] ? imgs[+m[1] - 1] : null;
    }
    while (i < lines.length) {
      var l = lines[i];
      if (!l.trim()) { i++; continue; }
      var fence = l.match(/^\s*```(.*)$/);
      if (fence) {
        var buf = []; i++;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      var h = l.match(/^\s*(#{1,6})\s+(.*)$/);
      if (h) { out.push('<h' + h[1].length + '>' + mdInline(h[2].replace(/\s*#+\s*$/, '')) + '</h' + h[1].length + '>'); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      var img = imgLine(l);
      if (img) { out.push('<p>' + img + '</p>'); i++; continue; }
      if (/^\s*>/.test(l)) {
        var q = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        out.push('<blockquote>' + mdToHtml(q.join('\n'), imgs) + '</blockquote>');
        continue;
      }
      if (/\|/.test(l) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        var head = splitRow(l), rows = []; i += 2;
        while (i < lines.length && /\|/.test(lines[i]) && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        out.push('<table><tbody><tr>' + head.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>'
          + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>');
        continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        var stack = [], html = '';
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          var m = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
          var depth = Math.floor(m[1].replace(/\t/g, '  ').length / 2), tag = /\d/.test(m[2]) ? 'ol' : 'ul';
          while (stack.length > depth + 1) html += '</li></' + stack.pop() + '>';
          if (stack.length === depth + 1 && stack[depth] !== tag) html += '</li></' + stack.pop() + '>';
          if (stack.length < depth + 1) { while (stack.length < depth + 1) { stack.push(tag); html += '<' + tag + '><li>'; } }
          else html += '</li><li>';
          html += mdInline(m[3]);
          i++;
        }
        while (stack.length) html += '</li></' + stack.pop() + '>';
        out.push(html);
        continue;
      }
      var para = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(#{1,6}\s|```|>|([-*+]|\d+[.)])\s+)/.test(lines[i]) && !imgLine(lines[i])
        && !(/\|/.test(lines[i]) && i + 1 < lines.length && isTableSep(lines[i + 1]))) { para.push(mdInline(lines[i])); i++; }
      if (para.length) out.push('<p>' + para.join('<br>') + '</p>');
      else { out.push('<p>' + mdInline(l) + '</p>'); i++; }
    }
    var result = out.join('');
    try { if (typeof global.novaSanitizeHtml === 'function') result = global.novaSanitizeHtml(result); } catch (e) { /* 消毒失敗就用原本（已跳脫） */ }
    try { var NE = global.NovaNotesEditor; if (NE && NE._t && typeof NE._t.prep === 'function') result = NE._t.prep(result) || result; } catch (e) { /* $…$ 開啟筆記時編輯器會再轉一次 */ }
    return result;
  }
  function imagesOf(html) { try { return Array.prototype.map.call(parse(html).body.querySelectorAll('img'), function (x) { return x.outerHTML; }); } catch (e) { return []; } }

  // ───────────────────────── 在 HTML 的文字裡精確取代 ─────────────────────────
  function stripMd(s) { return S(s).replace(/\*\*|__|~~|`/g, '').replace(/^\s{0,3}(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s?)/gm, ''); }
  function reEscape(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function replaceInHtml(html, find, repl) {
    var doc = parse(html), b = doc.body, nodes = [], all = '';
    var w = doc.createTreeWalker(b, 4 /* SHOW_TEXT */), t;
    while ((t = w.nextNode())) {
      var p = t.parentNode, skip = false;
      while (p && p !== b) { if (p.nodeType === 1 && (p.classList.contains('nova-math') || /^(script|style)$/i.test(p.tagName))) { skip = true; break; } p = p.parentNode; }
      if (skip) continue;
      nodes.push({ node: t, start: all.length }); all += t.nodeValue;
    }
    function locate(f) {
      f = S(f); if (!f.trim()) return null;
      var re = new RegExp(reEscape(f.trim()).replace(/\s+/g, '\\s+'), 'g'), m, hits = [];
      while ((m = re.exec(all))) { hits.push({ i: m.index, len: m[0].length }); if (hits.length > 1) break; if (!m[0].length) re.lastIndex++; }
      return hits;
    }
    var hits = locate(find);
    if (hits && !hits.length && stripMd(find) !== find) hits = locate(stripMd(find));
    if (!hits || !hits.length) return { err: 'notfound' };
    if (hits.length > 1) return { err: 'multiple' };
    var st = hits[0].i, en = st + hits[0].len, first = true;
    nodes.forEach(function (x) {
      var a = x.start, z = a + x.node.nodeValue.length;
      if (z <= st || a >= en) return;
      var v = x.node.nodeValue, ls = Math.max(st, a) - a, le = Math.min(en, z) - a;
      x.node.nodeValue = v.slice(0, ls) + (first ? S(repl) : '') + v.slice(le);
      first = false;
    });
    // 取代時跨過格式（例如一部分是粗體）會留下空的 <strong></strong>，清掉
    b.querySelectorAll('strong,b,em,i,u,s,del,strike,mark,code,span:not(.nova-math)').forEach(function (e) {
      if (!e.textContent && !e.querySelector('img,br,iframe,video,.nova-math')) e.remove();
    });
    return { html: b.innerHTML, before: all.slice(Math.max(0, st - 60), Math.min(all.length, en + 60)), matched: all.slice(st, en) };
  }

  // 在某個標題那一段的最後插入（下一個同級或更高級的標題之前）
  function appendAfterHeading(html, heading, addHtml) {
    var doc = parse(html), b = doc.body, want = S(heading).replace(/^#+\s*/, '').trim().toLowerCase();
    var hs = Array.prototype.slice.call(b.querySelectorAll('h1,h2,h3,h4,h5,h6'));
    var target = null;
    for (var i = 0; i < hs.length; i++) { if (hs[i].textContent.trim().toLowerCase() === want) { target = hs[i]; break; } }
    if (!target) for (var j = 0; j < hs.length; j++) { if (hs[j].textContent.toLowerCase().indexOf(want) >= 0) { target = hs[j]; break; } }
    if (!target) return null;
    var lv = +target.tagName[1], anchor = target, nx = target.nextSibling;
    while (nx) {
      if (nx.nodeType === 1 && /^H[1-6]$/.test(nx.tagName) && +nx.tagName[1] <= lv) break;
      anchor = nx; nx = nx.nextSibling;
    }
    var tmp = doc.createElement('div'); tmp.innerHTML = addHtml;
    var frag = doc.createDocumentFragment(); while (tmp.firstChild) frag.appendChild(tmp.firstChild);
    if (anchor.parentNode === b || anchor === target) anchor.parentNode.insertBefore(frag, anchor.nextSibling);
    else b.appendChild(frag);
    return b.innerHTML;
  }

  // ───────────────────────── 復原（記憶體） ─────────────────────────
  var history = new Map();   // id → [{ at, op, snap }]
  function snapshot(n) { return { title: n.title, content: n.content, folder: n.folder, tags: tagsOf(n).slice(), isHtml: n.isHtml }; }
  function remember(n, op) {
    var k = S(n.id), arr = history.get(k) || [];
    arr.push({ at: Date.now(), op: op, snap: snapshot(n) });
    while (arr.length > 5) arr.shift();
    history.delete(k); history.set(k, arr);
    while (history.size > 30) history.delete(history.keys().next().value);
  }
  function undo(id) {
    var k = S(id), arr = history.get(k), n = findNote(k);
    if (!arr || !arr.length) return fail('這篇筆記沒有可以復原的 AI 修改（重開 NOVA 後會清空）。');
    if (!n) return fail('找不到這篇筆記（可能已經被刪除）。');
    if (locked()) return fail('筆記已鎖定（本機加密），請先解鎖。');
    if (editingId() === k) return fail('這篇筆記正在編輯中，請先關閉編輯視窗再復原。');
    var last = arr.pop();
    Object.assign(n, last.snap);
    persist(n, { render: true });
    toast('↶ 已復原「' + clip(n.title, 30) + '」的 AI 修改（' + last.op + '）');
    return ok('已復原。');
  }
  function persist(n, o) {
    var b = B(); if (!b) throw new Error('筆記模組還沒準備好');
    b.save(n);
    if (!o || o.render !== false) { try { b.render(); } catch (e) { /* */ } }
    try { if (b.backup) b.backup(); } catch (e) { /* */ }
  }

  // ───────────────────────── 介面：提示（可復原）與確認視窗 ─────────────────────────
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function isDark() { return !document.documentElement.classList.contains('theme-light'); }
  function toast(msg, undoId) {
    try {
      var old = document.getElementById('nova-notes-tools-toast'); if (old) old.remove();
      var dark = isDark();
      var t = el('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:2147483390;width:max-content;max-width:calc(100vw - 24px);display:flex;gap:10px;align-items:center;'   // 手機：輸入區上方、置中
        + 'padding:10px 12px;border-radius:12px;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.35);'
        + (dark ? 'background:#1e293b;color:#e2e8f0;border:1px solid #334155;' : 'background:#fff;color:#0f172a;border:1px solid #cbd5e1;'));
      t.id = 'nova-notes-tools-toast';
      t.appendChild(el('div', 'flex:1;line-height:1.5;', msg));
      if (undoId != null) {
        var u = el('button', 'flex:none;min-height:36px;padding:6px 12px;border-radius:8px;border:1px solid #6366f1;background:transparent;color:#818cf8;cursor:pointer;font-weight:600;', '↶ 復原');
        u.type = 'button';
        u.onclick = function () { t.remove(); undo(undoId); };
        t.appendChild(u);
      }
      var x = el('button', 'flex:none;border:none;background:transparent;color:inherit;opacity:.6;cursor:pointer;font-size:15px;', '✕');
      x.type = 'button'; x.onclick = function () { t.remove(); };
      t.appendChild(x);
      document.body.appendChild(t);
      setTimeout(function () { if (t.isConnected) t.remove(); }, undoId != null ? 15000 : 5000);
    } catch (e) { /* 提示失敗不影響寫入 */ }
  }
  var askQueue = Promise.resolve();
  function askUser(info) {
    var hook = global._novaNotesToolsAsk;   // 測試用
    if (typeof hook === 'function') return Promise.resolve(hook(info));
    var p = askQueue.then(function () {
      return new Promise(function (resolve) {
        var dark = isDark(), bg = dark ? '#1f2937' : '#ffffff', fg = dark ? '#f3f4f6' : '#111827', mu = dark ? '#9ca3af' : '#6b7280', bd = dark ? '#374151' : '#e5e7eb';
        var ov = el('div', 'position:fixed;inset:0;z-index:2147483350;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));');   // 手機：底部彈出
        ov.id = 'nova-notes-tools-confirm';
        var card = el('div', 'width:min(680px,100%);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;background:' + bg + ';color:' + fg + ';border:2px solid #f59e0b;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden;');
        var head = el('div', 'padding:12px 16px;border-bottom:1px solid ' + bd + ';');
        head.appendChild(el('b', 'font-size:15px;color:#f59e0b;', '📝 AI 要修改筆記：' + info.title));
        head.appendChild(el('div', 'font-size:12px;color:' + mu + ';margin-top:3px;', info.what + '（改到原有內容都會先問你；允許後可以按「↶ 復原」）'));
        var body = el('div', 'padding:12px 16px;overflow:auto;flex:1;font-size:13px;line-height:1.6;');
        (info.blocks || []).forEach(function (bl) {
          body.appendChild(el('div', 'font-size:12px;color:' + mu + ';margin:6px 0 3px;', bl.label));
          body.appendChild(el('pre', 'margin:0;padding:8px 10px;border-radius:8px;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,Consolas,monospace;font-size:12.5px;'
            + 'background:' + (bl.tone === 'old' ? 'rgba(239,68,68,.12)' : bl.tone === 'new' ? 'rgba(34,197,94,.14)' : (dark ? '#111827' : '#f8fafc')) + ';', bl.text));
        });
        var foot = el('div', 'display:flex;gap:10px;justify-content:flex-end;padding:10px 16px;border-top:1px solid ' + bd + ';');
        var no = el('button', 'min-height:44px;padding:8px 20px;font-size:15px;border-radius:10px;border:1px solid ' + bd + ';background:transparent;color:' + fg + ';cursor:pointer;', '拒絕');
        var yes = el('button', 'min-height:44px;padding:8px 20px;font-size:15px;border-radius:10px;border:none;background:#f59e0b;color:#111827;cursor:pointer;font-weight:700;', '允許修改');
        no.type = yes.type = 'button';
        var done = false, timer = null;
        function finish(v) { if (done) return; done = true; clearTimeout(timer); ov.remove(); resolve(v); }
        no.onclick = function () { finish(false); };
        yes.onclick = function () { finish(true); };
        ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') finish(false); });
        timer = setTimeout(function () { finish(false); }, 5 * 60 * 1000);
        foot.append(no, yes); card.append(head, body, foot); ov.appendChild(card); document.body.appendChild(ov);
        try { no.focus(); } catch (e) { /* */ }
      });
    });
    askQueue = p.catch(function () { return false; });
    return p;
  }
  var CHANGED = '等待使用者確認的期間，這篇筆記又被修改了（可能是同時進行的其他修改），這次沒有寫入。請重新 notes_read 後再決定怎麼改。';
  function confirmFor(ctx, info) { return ctx && ctx.preApproved ? Promise.resolve(true) : askUser(info); }   // v1.1.0：呼叫端已確認過就不再問
  var DENIED = '使用者拒絕了這次修改，筆記沒有變動。不要重試同一個修改，也不要換別的工具繞過；請告訴使用者你原本要改什麼，問他要怎麼處理。';

  // ───────────────────────── 共用檢查 ─────────────────────────
  function needWritable(n, args, needRev) {
    if (!n) return fail('找不到這篇筆記（id：' + S(args.id) + '）。請先用 notes_search 或 notes_list 找到正確的 id。');
    if (S(n.type) === 'audio') return fail('「' + clip(n.title, 40) + '」是錄音筆記，AI 只能讀不能改。');
    if (editingId() === S(n.id)) return fail('使用者正在編輯器裡開著「' + clip(n.title, 40) + '」，現在不能寫入（避免互相覆蓋）。請告訴使用者要改什麼，等他關閉編輯視窗後再試。');
    var r = S(args.rev).trim();
    if (needRev && !r) return fail('這個工具一定要帶 rev（notes_read 回傳的版本碼），請先 notes_read 讀這篇筆記。');
    if (r && r !== revOf(n)) return fail('筆記在你讀取之後已經被修改過（rev 不符），沒有寫入。請重新 notes_read 取得最新內容與 rev 後再決定怎麼改。');
    return null;
  }
  function markAi(n, ctx) { n.aiEditedAt = Date.now(); n.aiEditedBy = S(ctx && ctx.model) || 'AI'; }
  function normTags(v) {
    if (v == null) return null;
    var a = Array.isArray(v) ? v : S(v).split(/[,，、]/);
    var seen = {}, out = [];
    a.forEach(function (x) { x = S(x).replace(/^#/, '').trim(); if (x && !seen[x.toLowerCase()]) { seen[x.toLowerCase()] = 1; out.push(x.slice(0, 40)); } });
    return out.slice(0, 30);
  }
  function ensureFolder(name) {
    var b = B(); name = S(name).trim() || '未分類';
    try { if (b && b.folders && b.folders().indexOf(name) < 0 && b.addFolder) b.addFolder(name); } catch (e) { /* */ }
    return name;
  }
  function header(n) {
    return '筆記 id：' + n.id + '\n標題：' + S(n.title) + '\n資料夾：' + folderOf(n) + '\n標籤：' + (tagsOf(n).join('、') || '（無）')
      + '\n最後修改：' + (fmtTime(timeOf(n)) || S(n.date)) + (n.aiEditedAt ? '（AI 修改過）' : '') + '\nrev：' + revOf(n);
  }

  // ───────────────────────── 工具實作 ─────────────────────────
  var IMPL = {
    notes_search: function (a) {
      var q = S(a.query).trim();
      if (!q) return fail('query 不能是空的。');
      var limit = Math.max(1, Math.min(30, Number(a.limit) || 10));
      var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      var pool = notes().filter(function (n) {
        if (a.folder && folderOf(n) !== S(a.folder)) return false;
        if (a.tag && tagsOf(n).map(function (x) { return x.toLowerCase(); }).indexOf(S(a.tag).toLowerCase().replace(/^#/, '')) < 0) return false;
        return true;
      });
      function score(n, need) {
        var title = S(n.title).toLowerCase(), body = plainOf(n).toLowerCase(), tags = tagsOf(n).join(' ').toLowerCase(), s = 0, hitAll = true;
        terms.forEach(function (t) {
          var c = 0, k = body.indexOf(t); while (k >= 0 && c < 20) { c++; k = body.indexOf(t, k + t.length); }
          var inT = title.indexOf(t) >= 0, inG = tags.indexOf(t) >= 0;
          if (!c && !inT && !inG) hitAll = false;
          s += c + (inT ? 8 : 0) + (inG ? 4 : 0);
        });
        return need && !hitAll ? 0 : s;
      }
      var scored = pool.map(function (n) { return { n: n, s: score(n, true) }; }).filter(function (x) { return x.s > 0; });
      var mode = '全部關鍵字';
      if (!scored.length && terms.length > 1) { scored = pool.map(function (n) { return { n: n, s: score(n, false) }; }).filter(function (x) { return x.s > 0; }); mode = '任一關鍵字'; }
      if (!scored.length) return ok('找不到符合「' + q + '」的筆記（共搜尋 ' + pool.length + ' 篇）。可以換個關鍵字，或用 notes_list 依資料夾瀏覽。');
      scored.sort(function (x, y) { return (y.s - x.s) || (timeOf(y.n) - timeOf(x.n)); });
      var lines = scored.slice(0, limit).map(function (x, i) {
        var n = x.n, body = plainOf(n), low = body.toLowerCase(), pos = -1;
        terms.some(function (t) { pos = low.indexOf(t); return pos >= 0; });
        var snip = pos >= 0 ? body.slice(Math.max(0, pos - 60), pos + 100) : body.slice(0, 140);
        return (i + 1) + '. 「' + clip(n.title, 60) + '」 id=' + n.id + '｜' + folderOf(n) + (tagsOf(n).length ? '｜#' + tagsOf(n).slice(0, 5).join(' #') : '')
          + '｜' + (fmtTime(timeOf(n)) || S(n.date)) + '\n   …' + snip.replace(/\s+/g, ' ').trim() + '…';
      });
      return ok('符合「' + q + '」（' + mode + '）的筆記共 ' + scored.length + ' 篇，列出前 ' + lines.length + ' 篇：\n' + lines.join('\n') + '\n要看全文請用 notes_read(id)。');
    },
    notes_list: function (a) {
      var limit = Math.max(1, Math.min(100, Number(a.limit) || 30));
      var list = notes().filter(function (n) {
        if (a.folder && folderOf(n) !== S(a.folder)) return false;
        if (a.tag && tagsOf(n).map(function (x) { return x.toLowerCase(); }).indexOf(S(a.tag).toLowerCase().replace(/^#/, '')) < 0) return false;
        return true;
      });
      if (a.sort === 'title') list.sort(function (x, y) { return S(x.title).localeCompare(S(y.title), 'zh-Hant'); });
      else list.sort(function (x, y) { return timeOf(y) - timeOf(x); });
      if (!list.length) return ok('沒有符合條件的筆記。' + (a.folder ? '（資料夾「' + a.folder + '」）' : '') + ' 可以用 notes_folders 看有哪些資料夾與標籤。');
      return ok('共 ' + list.length + ' 篇，列出 ' + Math.min(limit, list.length) + ' 篇：\n' + list.slice(0, limit).map(function (n, i) {
        return (i + 1) + '. 「' + clip(n.title, 60) + '」 id=' + n.id + '｜' + folderOf(n) + (tagsOf(n).length ? '｜#' + tagsOf(n).slice(0, 5).join(' #') : '')
          + '｜' + plainOf(n).length + ' 字｜' + (fmtTime(timeOf(n)) || S(n.date)) + (S(n.type) === 'audio' ? '｜錄音（唯讀）' : '');
      }).join('\n'));
    },
    notes_folders: function () {
      var b = B(), fc = {}, tc = {};
      notes().forEach(function (n) { fc[folderOf(n)] = (fc[folderOf(n)] || 0) + 1; tagsOf(n).forEach(function (t) { tc[t] = (tc[t] || 0) + 1; }); });
      var fl = []; try { fl = (b && b.folders && b.folders()) || []; } catch (e) { /* */ }
      Object.keys(fc).forEach(function (f) { if (fl.indexOf(f) < 0) fl.push(f); });
      var tags = Object.keys(tc).sort(function (x, y) { return tc[y] - tc[x]; }).slice(0, 80);
      return ok('筆記共 ' + notes().length + ' 篇。\n資料夾：' + fl.map(function (f) { return f + '（' + (fc[f] || 0) + '）'; }).join('、')
        + '\n常用標籤：' + (tags.length ? tags.map(function (t) { return '#' + t + '（' + tc[t] + '）'; }).join(' ') : '（沒有）'));
    },
    notes_read: function (a) {
      var n = findNote(a.id);
      if (!n) return fail('找不到這篇筆記（id：' + S(a.id) + '）。請先用 notes_search 或 notes_list 找到正確的 id。');
      var conv = n.isHtml === false ? { md: S(n.content), images: 0 } : htmlToMd(n.content);
      var md = conv.md, off = Math.max(0, Number(a.offset) || 0), max = Math.max(500, Math.min(READ_MAX, Number(a.max_chars) || READ_DEFAULT));
      var part = md.slice(off, off + max), rest = md.length - off - part.length;
      var att = Array.isArray(n.images) ? n.images.length : 0;
      var links = Array.isArray(n.links) && n.links.length ? '\n雙向連結：' + n.links.map(function (l) { return '「' + S(l.title || l.name || l.id) + '」(id=' + S(l.id) + ')'; }).join('、') : '';
      return ok(header(n) + links + (conv.images ? '\n內文圖片：' + conv.images + ' 張（以 [圖片 n] 表示，改寫時保留這些標記圖片才不會不見）' : '')
        + (att ? '\n附加圖片：' + att + ' 張（AI 看不到內容）' : '') + (S(n.type) === 'audio' ? '\n這是錄音筆記，唯讀。' : '')
        + '\n內文（Markdown，第 ' + off + '～' + (off + part.length) + ' 字，共 ' + md.length + ' 字）：\n────────\n' + (part || '（空白）') + '\n────────'
        + (rest > 0 ? '\n還有 ' + rest + ' 字沒讀，用 notes_read(id, offset=' + (off + part.length) + ') 繼續。' : ''), { rev: revOf(n) });
    },
    notes_create: function (a, ctx) {
      if (locked()) return fail('筆記已鎖定（本機加密），請使用者先解鎖。');
      var title = S(a.title).trim().slice(0, 200);
      if (!title) return fail('title 不能是空的。');
      var b = B(); if (!b) return fail('筆記模組還沒準備好。');
      var ns = notes(), id = Date.now();
      while (ns.some(function (x) { return S(x.id) === S(id); })) id++;
      var n = { id: id, title: title, content: mdToHtml(a.markdown || a.content || ''), isHtml: true, date: new Date().toLocaleString(), type: 'text', images: [],
        folder: ensureFolder(a.folder), tags: normTags(a.tags) || [], links: [] };
      markAi(n, ctx);
      ns.unshift(n);
      persist(n);
      toast('📝 AI 新增了筆記「' + clip(title, 30) + '」（' + n.folder + '）');
      return ok('已新增筆記「' + title + '」，id=' + id + '，資料夾「' + n.folder + '」。', { rev: revOf(n), id: id });
    },
    notes_append: function (a, ctx) {
      if (locked()) return fail('筆記已鎖定（本機加密），請使用者先解鎖。');
      var n = findNote(a.id), bad = needWritable(n, a, false); if (bad) return bad;
      if (!S(a.markdown || a.content).trim()) return fail('markdown 不能是空的。');
      var add = mdToHtml(a.markdown || a.content), where = S(a.where || 'end'), html;
      if (where === 'start') html = add + S(n.content);
      else if (where === 'after_heading') {
        if (!S(a.heading).trim()) return fail('where=after_heading 時要給 heading（標題文字）。');
        html = appendAfterHeading(n.content, a.heading, add);
        if (html == null) return fail('筆記裡找不到標題「' + S(a.heading) + '」。可以先 notes_read 看有哪些標題，或改用 where=end。');
      } else html = S(n.content) + add;
      remember(n, '附加內容');
      n.content = html; n.isHtml = true; markAi(n, ctx);
      persist(n);
      toast('📝 AI 在「' + clip(n.title, 30) + '」' + (where === 'start' ? '最前面' : where === 'after_heading' ? '「' + clip(a.heading, 16) + '」那段' : '最後') + '加了內容', n.id);
      return ok('已加入「' + n.title + '」（' + (where === 'start' ? '最前面' : where === 'after_heading' ? '標題「' + a.heading + '」那一段的最後' : '最後') + '）。使用者可以按「↶ 復原」撤銷。', { rev: revOf(n) });
    },
    notes_replace: async function (a, ctx) {
      if (locked()) return fail('筆記已鎖定（本機加密），請使用者先解鎖。');
      var n = findNote(a.id), bad = needWritable(n, a, false); if (bad) return bad;
      if (!S(a.find).trim()) return fail('find 不能是空的。');
      var r = n.isHtml === false ? null : replaceInHtml(n.content, a.find, a.replace);
      if (n.isHtml === false) {
        var c = S(n.content), k = c.indexOf(S(a.find));
        if (k < 0) r = { err: 'notfound' }; else if (c.indexOf(S(a.find), k + 1) >= 0) r = { err: 'multiple' };
        else r = { html: c.slice(0, k) + S(a.replace) + c.slice(k + S(a.find).length), before: c.slice(Math.max(0, k - 60), k + S(a.find).length + 60), matched: S(a.find) };
      }
      if (r.err === 'notfound') return fail('在「' + n.title + '」裡找不到要取代的文字。find 要用筆記裡的原文（純文字，不含 **、# 這類 Markdown 符號），請先 notes_read 確認。');
      if (r.err === 'multiple') return fail('要取代的文字在筆記裡出現不只一次，請把 find 加長一點（多帶前後文），讓它只出現一次。');
      var rev0 = revOf(n);
      var okGo = await confirmFor(ctx, { title: S(n.title), what: '取代一段文字', blocks: [
        { label: '原文（前後文）', text: r.before, tone: '' },
        { label: '刪除', text: r.matched, tone: 'old' },
        { label: '改成', text: S(a.replace) || '（刪掉，不放新文字）', tone: 'new' }] });
      if (!okGo) return Object.assign(fail(DENIED), { novaDenied: true });
      var bad2 = needWritable(findNote(a.id), a, false); if (bad2) return bad2;   // 等確認的期間可能被改
      if (revOf(n) !== rev0) return fail(CHANGED);
      remember(n, '取代文字');
      n.content = r.html; markAi(n, ctx);
      persist(n);
      toast('📝 已修改「' + clip(n.title, 30) + '」', n.id);
      return ok('已取代。使用者可以按「↶ 復原」撤銷。', { rev: revOf(n) });
    },
    notes_update_meta: async function (a, ctx) {
      if (locked()) return fail('筆記已鎖定（本機加密），請使用者先解鎖。');
      var n = findNote(a.id), bad = needWritable(n, a, false); if (bad) return bad;
      var next = { title: n.title, folder: folderOf(n), tags: tagsOf(n).slice() };
      if (a.title != null && S(a.title).trim()) next.title = S(a.title).trim().slice(0, 200);
      if (a.folder != null && S(a.folder).trim()) next.folder = S(a.folder).trim();
      var setTags = normTags(a.tags);
      if (setTags) next.tags = setTags;
      (normTags(a.add_tags) || []).forEach(function (t) { if (next.tags.map(function (x) { return x.toLowerCase(); }).indexOf(t.toLowerCase()) < 0) next.tags.push(t); });
      var rm = (normTags(a.remove_tags) || []).map(function (t) { return t.toLowerCase(); });
      next.tags = next.tags.filter(function (t) { return rm.indexOf(t.toLowerCase()) < 0; });
      var diff = [];
      if (next.title !== n.title) diff.push({ label: '標題', text: S(n.title) + '\n→ ' + next.title });
      if (next.folder !== folderOf(n)) diff.push({ label: '資料夾', text: folderOf(n) + ' → ' + next.folder });
      if (next.tags.join('\u0001') !== tagsOf(n).join('\u0001')) diff.push({ label: '標籤', text: (tagsOf(n).join('、') || '（無）') + '\n→ ' + (next.tags.join('、') || '（無）') });
      if (!diff.length) return ok('沒有要改的地方（標題、資料夾、標籤都跟原本一樣）。');
      var rev0 = revOf(n);
      var okGo = await confirmFor(ctx, { title: S(n.title), what: '修改標題／資料夾／標籤', blocks: diff });
      if (!okGo) return Object.assign(fail(DENIED), { novaDenied: true });
      var bad2 = needWritable(findNote(a.id), a, false); if (bad2) return bad2;
      if (revOf(n) !== rev0) return fail(CHANGED);
      remember(n, '修改標題／資料夾／標籤');
      n.title = next.title; n.folder = ensureFolder(next.folder); n.tags = next.tags; markAi(n, ctx);
      persist(n);
      toast('📝 已更新「' + clip(n.title, 30) + '」的標題／資料夾／標籤', n.id);
      return ok('已更新：' + diff.map(function (d) { return d.label; }).join('、') + '。使用者可以按「↶ 復原」撤銷。', { rev: revOf(n) });
    },
    notes_rewrite: async function (a, ctx) {
      if (locked()) return fail('筆記已鎖定（本機加密），請使用者先解鎖。');
      var n = findNote(a.id), bad = needWritable(n, a, true); if (bad) return bad;
      var md = S(a.markdown || a.content);
      if (!md.trim()) return fail('markdown 不能是空的（不能用改寫清空筆記）。');
      var oldMd = n.isHtml === false ? S(n.content) : htmlToMd(n.content).md;
      var imgs = imagesOf(n.content), kept = (md.match(/\[圖片 \d+\]/g) || []).length;
      var rev0 = revOf(n);
      var okGo = await confirmFor(ctx, { title: S(n.title), what: '整篇改寫', blocks: [
        { label: '原本（' + oldMd.length + ' 字' + (imgs.length ? '、' + imgs.length + ' 張圖' : '') + '）開頭', text: clip(oldMd, 600), tone: 'old' },
        { label: '改寫後（' + md.length + ' 字' + (imgs.length ? '、保留 ' + kept + ' 張圖' : '') + '）開頭', text: clip(md, 600), tone: 'new' }] });
      if (!okGo) return Object.assign(fail(DENIED), { novaDenied: true });
      var bad2 = needWritable(findNote(a.id), a, true); if (bad2) return bad2;
      if (revOf(n) !== rev0) return fail(CHANGED);
      remember(n, '整篇改寫');
      n.content = mdToHtml(md, imgs); n.isHtml = true; markAi(n, ctx);
      persist(n);
      toast('📝 已改寫「' + clip(n.title, 30) + '」', n.id);
      return ok('已改寫「' + n.title + '」' + (imgs.length && kept < imgs.length ? '（注意：原本 ' + imgs.length + ' 張圖，改寫後只保留 ' + kept + ' 張）' : '') + '。使用者可以按「↶ 復原」撤銷。', { rev: revOf(n) });
    },
  };

  // ───────────────────────── 工具宣告（Gemini 與 OpenAI 相容格式共用） ─────────────────────────
  function P(props, req) { var o = { type: 'object', properties: props }; if (req && req.length) o.required = req; return o; }   // 沒有必填就不放 required
  var str = function (d) { return { type: 'string', description: d }; };
  var num = function (d) { return { type: 'number', description: d }; };
  var arr = function (d) { return { type: 'array', items: { type: 'string' }, description: d }; };
  var DECL = [
    { name: 'notes_search', description: '搜尋使用者在 NOVA 筆記本裡的筆記（標題、內文、標籤的關鍵字，多個關鍵字用空白分開）。回傳 id、標題、資料夾、標籤、摘錄。使用者提到「我的筆記」「筆記裡」或問的事可能記在筆記裡時使用。',
      parameters: P({ query: str('關鍵字'), folder: str('只搜這個資料夾（可省略）'), tag: str('只搜有這個標籤的（可省略）'), limit: num('最多幾篇，預設 10、最多 30') }, ['query']) },
    { name: 'notes_list', description: '列出筆記（可依資料夾或標籤篩選），預設最近修改的在前。',
      parameters: P({ folder: str('資料夾名稱（可省略）'), tag: str('標籤（可省略）'), sort: str('recent（預設）或 title'), limit: num('最多幾篇，預設 30、最多 100') }) },
    { name: 'notes_folders', description: '列出筆記的資料夾（含篇數）與常用標籤。' },   // 沒有參數：不放 parameters（Gemini 不接受 properties 是空的 OBJECT）
    { name: 'notes_read', description: '讀一篇筆記的全文（轉成 Markdown；公式是 $…$、內文圖片是 [圖片 n]）。回傳的 rev 是版本碼，修改筆記時帶上可以避免蓋掉別人剛改的內容。長筆記用 offset 分段讀。',
      parameters: P({ id: str('筆記 id'), offset: num('從第幾個字開始（預設 0）'), max_chars: num('最多讀幾個字，預設 8000、最多 20000') }, ['id']) },
    { name: 'notes_create', description: '新增一篇筆記（直接執行，不用確認）。內容用 Markdown（標題、清單、表格、粗體、連結、程式碼、$公式$）。資料夾不存在會自動建立。',
      parameters: P({ title: str('標題'), markdown: str('內文（Markdown）'), folder: str('資料夾（預設「未分類」）'), tags: arr('標籤（可省略）') }, ['title', 'markdown']) },
    { name: 'notes_append', description: '在既有筆記加入內容（直接執行，不用確認，使用者可復原）。where：end（最後，預設）、start（最前面）、after_heading（加在 heading 那個標題那一段的最後）。不會改動原有內容。',
      parameters: P({ id: str('筆記 id'), markdown: str('要加入的內容（Markdown）'), where: str('end／start／after_heading'), heading: str('where=after_heading 時的標題文字'), rev: str('notes_read 回傳的版本碼（可省略）') }, ['id', 'markdown']) },
    { name: 'notes_replace', description: '把筆記裡的一段文字換成新文字（會先請使用者確認）。find 要用筆記原文的純文字（不含 Markdown 符號），而且在筆記裡只能出現一次；replace 是純文字。圖片與格式會保留。小幅修改優先用這個，不要整篇改寫。',
      parameters: P({ id: str('筆記 id'), find: str('要被取代的原文（只出現一次）'), replace: str('新的文字（空字串＝刪掉）'), rev: str('notes_read 回傳的版本碼（建議帶上）') }, ['id', 'find', 'replace']) },
    { name: 'notes_update_meta', description: '修改筆記的標題、資料夾或標籤（會先請使用者確認）。tags＝整組換掉；add_tags／remove_tags＝加減。',
      parameters: P({ id: str('筆記 id'), title: str('新標題（可省略）'), folder: str('新資料夾（可省略，不存在會自動建立）'), tags: arr('整組標籤（可省略）'), add_tags: arr('要加的標籤'), remove_tags: arr('要移除的標籤'), rev: str('版本碼（可省略）') }, ['id']) },
    { name: 'notes_rewrite', description: '整篇改寫筆記內文（會先請使用者確認，一定要帶 notes_read 拿到的 rev）。原文裡的 [圖片 n] 標記要保留在適當位置，圖片才不會不見。只有使用者要求重寫／重整整篇時才用；小改用 notes_replace，加內容用 notes_append。',
      parameters: P({ id: str('筆記 id'), markdown: str('改寫後的完整內文（Markdown）'), rev: str('notes_read 回傳的版本碼') }, ['id', 'markdown', 'rev']) },
  ];
  var NAMES = DECL.map(function (d) { return d.name; });
  var READ_ONLY = ['notes_search', 'notes_list', 'notes_folders', 'notes_read'];

  var LABEL = { notes_search: '🔎 搜尋筆記', notes_list: '📒 列出筆記', notes_folders: '📂 筆記資料夾', notes_read: '📖 讀筆記', notes_create: '📝 新增筆記',
    notes_append: '📝 加入筆記內容', notes_replace: '✏️ 修改筆記', notes_update_meta: '🏷️ 修改筆記標題／資料夾／標籤', notes_rewrite: '✏️ 改寫筆記' };

  async function execute(name, args, ctx) {
    if (NAMES.indexOf(name) < 0) return fail('沒有這個筆記工具：' + name);
    if (!B()) return fail('筆記模組還沒準備好（NOVA 還在啟動），請稍後再試。');
    if (READ_ONLY.indexOf(name) >= 0 && locked()) return fail('筆記已鎖定（本機加密），請使用者先解鎖。');
    var a = args && typeof args === 'object' ? args : {};
    try { return await IMPL[name](a, ctx || {}); }
    catch (e) { return fail('筆記工具執行失敗：' + (e && e.message || e)); }
  }

  global.NovaNotesTools = {
    VERSION: VERSION,
    ready: function () { return !!B(); },
    has: function (name) { return NAMES.indexOf(name) >= 0; },
    titleOf: function (id) { var n = findNote(id); return n ? S(n.title) : ''; },   // v1.1.0
    names: function () { return NAMES.slice(); },
    isReadOnly: function (name) { return READ_ONLY.indexOf(name) >= 0; },
    declarations: function () { return JSON.parse(JSON.stringify(DECL)); },
    label: function (name, args) { var l = LABEL[name] || name; var t = args && (args.title || args.query || ''); return l + (t ? '：' + clip(t, 30) : ''); },
    // 訊息是否跟筆記有關：主聊天用來決定走瀏覽器端迴圈（Python 端迴圈看不到筆記工具）、跳過工具分類器
    wanted: function (text) { return /筆記|記事本|備忘錄|\bnotes?\b|notebook/i.test(S(text)); },
    execute: execute,
    undo: undo,
    _t: { htmlToMd: htmlToMd, mdToHtml: mdToHtml, replaceInHtml: replaceInHtml, appendAfterHeading: appendAfterHeading, revOf: revOf, plainOf: plainOf, history: history },
  };
})(typeof window !== 'undefined' ? window : this);
