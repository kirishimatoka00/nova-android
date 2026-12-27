/* nova-google.js — v1.9.3 (2026-12-27)
 * 手機版 Google 整合（階段 1~3）：App 內 OAuth（PKCE，系統瀏覽器＋GitHub Pages 轉址頁＋nova120://oauth 深度連結）、
 *   ① Drive 雙向同步：檔名 NOVA_Sync_Bundle.json，與桌面版同格式（todos／notes／deletedIds 做 last-write-wins 合併，
 *      其餘欄位 documents／folders／chunks 原封不動保留，不會被手機覆蓋）。
 *   ② Gmail 唯讀：列信、讀內文、請 AI 摘要。
 *   ③ Docs：筆記匯出成 Google 文件、把 Google 文件讀回成筆記。
 * 設定：Client ID／Client Secret 沿用桌面版同名設定（localStorage nova_key_google_client_id／_secret，會進備份）。
 *   需要「Web 應用程式」類型的 OAuth 用戶端，並把轉址 URI（預設 https://kirishimatoka00.github.io/nova-android/oauth.html）加進該用戶端。
 * 介面：+選單「Google」鈕、設定頁「Google 整合」鈕 → #nova-google-modal。
 * 版本紀錄
 *   v1.9.3 2026-12-27  App v2.6.220：新增 calendarGet／calendarDelete（刪除 Google 行事曆主行事曆事件；沿用既有 calendar.events 授權，不必重新授權）；
 *                      calendarList 擴充支援物件參數 { range, days, timeMin, timeMax, q }（向後相容字串 'day'/'week'/'month'），方便精準搜尋要刪除的排程；
 *                      授權顯示文字更新為「行事曆（讀／新增／修改／刪除事件）」。VERSION 常數同步更新為 '1.9.3'。
 *   v1.9.2 2026-12-15  App v2.6.192：同步成功時另外記下數字時間 localStorage nova_gsync_last_ms（原本 nova_gsync_last 是給人看的文字），
 *                      給每日提醒判斷「發提醒前的同步有沒有成功」與「手機有幾筆排程改動還沒同步」用（nova-digest.js v2.4.0-android.1）。
 *                      同步流程與格式都沒改。
 *   v1.9.1 2026-11-24  App v2.6.158：資料保管鎖定時，syncNow（含手動「立即同步」與自動排程）一律靜默略過：只把狀態列寫成「🔒 資料保管已鎖定」，
 *                      不再跳 toast、也不再自動打開解鎖視窗（對標桌面 nova-vault-ui.js v1.1.0；解鎖改成連點左上 ∞ 三下，見 nova-vault.js v1.1.0）。其他不變。
 *   v1.9.0 2026-11-22  App v2.6.157：資料保管（對標桌面 main.py v0.8.79＋nova_vault.py；新檔 nova-vault-core.js、nova-vault.js；僅 www，不需重新打包原生）：
 *                      ① 授權多一項 drive.appdata（Drive 隱藏資料夾，Google 歸類為非敏感權限；connect() 一律加上，不必勾選）；has('appdata') 只認這一項（完整 Drive 授權不算，Google 文件沒明說兩者通用）。
 *                         舊的授權不受影響（刷新 token 不帶 scope），只是要等重新連接一次才有隱藏資料夾權限。
 *                      ② Drive 同步檔的讀寫（書包 NOVA_Sync_Bundle.json 的 findFiles／readFile／writeFile，以及給記憶／研發／Insight／生圖／Bot／金鑰／draw.io 用的 NovaGoogle._drive 的
 *                         find／read／write／trash）在這台設定了資料保管之後，先交給 NovaVaultApp 加密讀寫隱藏資料夾；沒設定資料保管時完全照舊。
 *                      ③ 「☁️ Drive 同步」分頁收進新的「🔐 進階」分頁（預設不在分頁列上顯示 sync 字樣）：上面是資料保管（建立／加入／解鎖…），下面才是原本的同步設定卡片；
 *                         資料保管已設定但還沒解鎖時，同步卡片整個不顯示。syncNow／schedule 在鎖定時直接略過並顯示「資料保管尚未解鎖」，也接受只有 appdata 授權（沒有完整 Drive）的同步。
 *                      其餘（Gmail、雲端硬碟、Docs、同步合併規則）不變。設定頁入口鈕的字樣也不再寫「Drive 同步」。對外物件的 VERSION 常數順便從一直沒改的 '1.0.0' 改成 '1.9.0'。
 *   v1.8.0 2026-11-18  App v2.6.150：「Drive 同步」分頁新增「其他資料同步」：列出 NovaDataSync 中研發／Insight／金鑰以外的供應者——draw.io 圖表（NOVA_Drawio_Sync.json）、之後的 Canvas 作品庫，以及原本就有同步、但沒有開關介面的生圖歷史、專家與 Bot，
 *                      每個一個子開關（nova_dsync_<id>_on，預設開）與上次同步結果；跟著「立即同步」一起跑（對標桌面設定頁「跨裝置同步」的子開關）。
 *   v1.7.0 2026-11-09  App v2.6.125：「Drive 同步」分頁新增「🔐 同步密語」（設定／更換／移除，顯示金鑰加密同步的最後結果）；搭配 nova-datasync.js v1.4.0，與桌面 v3.121.0 同一把密語即可互通。
 *   v1.6.0 2026-11-08  App v2.6.124：新增授權項目「行事曆」（calendar.events：讀、新增、修改事件；不能刪事件、不碰行事曆本身）與 calendarList／calendarCreate／calendarUpdate；新增 docsWrite（Google 文件附加／取代全文，用既有的 Docs 授權）。給多 Bot 的 calendar_list／calendar_create／calendar_update／docs_write 用。Google Cloud 要先「啟用 Google Calendar API」並在「資料存取權」加 calendar.events，之後在『連接』分頁勾選「行事曆」並重新連接。
 *   v1.5.0 2026-11-07  App v2.6.122：新增授權項目「Gmail 寫入」（gmail.modify：建草稿、寄信、移到垃圾桶；不能永久刪除）。選了它就不必再勾「Gmail 唯讀」（has('gmail') 兩者任一都算）；新增 gmailDraft／gmailSend／gmailTrash（RFC822＋UTF-8 base64，標頭擋換行注入、收件者驗證格式）；『連接』分頁新增「目前實際拿到的授權」清單（讀 token 裡的 scope，不用去 Google 後台猜）。舊 token 不會自動升級，要勾選後重新按「連接 Google」。
 *   v1.4.0 2026-11-01  App v2.6.108：Drive 同步在記憶同步後接著呼叫 NovaDataSync.run（NovaResearch 研發資料 NOVA_Research_Sync.json；階段 3 起加 Insight 的 NOVA_Insight_Sync.json）；失敗只顯示提示，不影響筆記／記憶同步
 *   v1.3.0 2026-10-17  App v2.6.63：Gmail 信件改用 HTML 渲染（沙盒 iframe：無腳本、CSP 擋表單與框架；做法同桌面版）：cid 內嵌圖換成 data URI 永遠顯示、遠端圖片預設封鎖並可按「顯示圖片」放行、可切換純文字；連結用系統瀏覽器開。雲端硬碟清單（.ngd-row／對話框）補白晝模式配色。
 *   v1.2.1 2026-10-17  App v2.6.63：Google 整合頁加白晝模式（html.theme-light 下改用 --nv-* 色票：分頁、按鈕無框無底、輸入框、清單、文字色）
 *   v1.2.0 2026-10-11  「Docs」分頁改為「📁 雲端硬碟」（由 nova-gdrive.js 提供瀏覽／讀寫）；匯出內部存取點 _raw／_token／_has／_connected 給 nova-gdrive.js
 *   v1.1.0 2026-10-11  Drive 同步新增：知識庫（documents／folders／chunks，向量不上傳、收到端用 Gemini 補算）、AI 記憶（呼叫 nova-memsync.js，與桌面版共用 NOVA_Memory_Sync.json）；合併知識庫頁記下的刪除墓碑
 *   v1.0.2 2026-10-11  Docs：筆記匯出／文件轉筆記改走 Drive 轉檔與 export（只需 Drive 權限，不需啟用 Docs API）；錯誤提示不再被視窗蓋住（toast 層級提高）
 *   v1.0.1 2026-10-11  修正介面顯示：專案 Tailwind 為預編譯，新類別不生效，導致視窗背景透明、按鈕無樣式；改為自帶 <style>（#nova-google-modal 範圍）＋實心背景，並修正設定頁按鈕樣式
 *   v1.0.0 2026-10-11  首版。誠實聲明：OAuth 與 Google API 全程只在沙盒用模擬回應驗證流程，沒有連過真實 Google，需真機實測。
 */
(function () {
  'use strict';
  var W = window, D = document, LS = localStorage;
  var DEFAULT_REDIR = 'https://kirishimatoka00.github.io/nova-android/oauth.html';
  var SCHEME = 'nova120://oauth';
  var SYNC_NAME = 'NOVA_Sync_Bundle.json';
  var SCOPES = { drive: 'https://www.googleapis.com/auth/drive', gmail: 'https://www.googleapis.com/auth/gmail.readonly', docs: 'https://www.googleapis.com/auth/documents', gmailmod: 'https://www.googleapis.com/auth/gmail.modify', calendar: 'https://www.googleapis.com/auth/calendar.events', appdata: 'https://www.googleapis.com/auth/drive.appdata' };
  function g(k, d) { try { var v = LS.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function s(k, v) { try { LS.setItem(k, v); } catch (e) {} }
  function toast(m, d) { try { W.showToast(m, d); } catch (e) {} }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cfg() { return { id: g('nova_key_google_client_id', ''), secret: g('nova_key_google_client_secret', ''), redir: g('nova_google_redirect', DEFAULT_REDIR) }; }
  function tokens() { try { return JSON.parse(g('nova_google_tokens', 'null')); } catch (e) { return null; } }
  function saveTokens(t) { s('nova_google_tokens', JSON.stringify(t)); }
  function scopesSel() { try { return JSON.parse(g('nova_google_scopes', '["drive","gmail","docs"]')); } catch (e) { return ['drive', 'gmail', 'docs']; } }
  function connected() { var t = tokens(); return !!(t && (t.refresh_token || t.access_token)); }
  function has(sc) { var t = tokens(); if (!t) return false; var sp = (t.scope || '').split(/\s+/); if (sc === 'gmail') return sp.indexOf(SCOPES.gmail) !== -1 || sp.indexOf(SCOPES.gmailmod) !== -1; return sp.indexOf(SCOPES[sc]) !== -1; }
  var SC_NAMES = { 'https://www.googleapis.com/auth/drive': 'Drive（完整）', 'https://www.googleapis.com/auth/gmail.readonly': 'Gmail 唯讀', 'https://www.googleapis.com/auth/gmail.modify': 'Gmail 寫入（草稿／寄信／垃圾桶）', 'https://www.googleapis.com/auth/documents': 'Docs', 'https://www.googleapis.com/auth/calendar.events': '行事曆（讀／新增／修改／刪除事件）', 'https://www.googleapis.com/auth/drive.appdata': 'Drive 隱藏資料夾（資料保管）', openid: '身分（openid）', email: '電子郵件地址' };
  function grantedList() { var t = tokens(); return t ? (t.scope || '').split(/\s+/).filter(Boolean).map(function (x) { return SC_NAMES[x] || x; }) : []; }

  /* ───────── OAuth（PKCE） ───────── */
  function b64url(buf) { var b = ''; new Uint8Array(buf).forEach(function (x) { b += String.fromCharCode(x); }); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function rand(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); }
  async function connect() {
    var c = cfg(); if (!c.id) { toast('⚠️ 請先填 Google Client ID'); return; }
    var sel = scopesSel(); if (!sel.length) { toast('⚠️ 請至少勾一項功能'); return; }
    var ver = rand(48), state = rand(16);
    var ch = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)));
    s('nova_google_pkce', JSON.stringify({ ver: ver, state: state, t: Date.now() }));
    var scope = ['openid', 'email'].concat(sel.concat(sel.indexOf('appdata') === -1 ? ['appdata'] : []).map(function (k) { return SCOPES[k]; })).join(' ');   // v1.9.0：一律多要 drive.appdata（資料保管用，非敏感權限）
    var url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(c.id) + '&redirect_uri=' + encodeURIComponent(c.redir) + '&response_type=code&scope=' + encodeURIComponent(scope) +
      '&code_challenge=' + ch + '&code_challenge_method=S256&access_type=offline&prompt=consent&state=' + state;
    try { var B = W.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Browser; if (B && B.open) { await B.open({ url: url }); return; } } catch (e) {}
    W.open(url, '_system');
  }
  async function tokenPost(params) {
    var c = cfg(); params.client_id = c.id; if (c.secret) params.client_secret = c.secret;
    var body = Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    var r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body });
    var j = await r.json(); if (!r.ok) throw new Error(j.error_description || j.error || ('HTTP ' + r.status)); return j;
  }
  async function handleRedirect(urlStr) {
    try {
      var q = urlStr.indexOf('?') >= 0 ? urlStr.slice(urlStr.indexOf('?') + 1) : urlStr, p = new URLSearchParams(q.replace(/#.*$/, ''));
      var err = p.get('error'); if (err) { toast('❌ Google 授權失敗：' + err); return false; }
      var code = p.get('code'); if (!code) return false;
      var pk; try { pk = JSON.parse(g('nova_google_pkce', 'null')); } catch (e) {}
      if (!pk) { toast('⚠️ 找不到授權前的驗證資料，請重新按「連接」'); return false; }
      if (p.get('state') && p.get('state') !== pk.state) { toast('⚠️ 授權狀態不符，已拒絕'); return false; }
      var j = await tokenPost({ grant_type: 'authorization_code', code: code, code_verifier: pk.ver, redirect_uri: cfg().redir });
      var old = tokens() || {};
      saveTokens({ access_token: j.access_token, refresh_token: j.refresh_token || old.refresh_token, scope: j.scope || '', exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000 });
      try { LS.removeItem('nova_google_pkce'); } catch (e) {}
      try { var ui = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + j.access_token } })).json(); if (ui.email) s('nova_google_email', ui.email); } catch (e) {}
      toast('✅ 已連接 Google 帳號'); render(); return true;
    } catch (e) { toast('❌ 連接失敗：' + (e.message || e), 5000); return false; }
  }
  async function accessToken() {
    var t = tokens(); if (!t) throw new Error('尚未連接 Google 帳號');
    if (t.access_token && t.exp && Date.now() < t.exp) return t.access_token;
    if (!t.refresh_token) throw new Error('授權已失效，請重新連接');
    var j = await tokenPost({ grant_type: 'refresh_token', refresh_token: t.refresh_token });
    t.access_token = j.access_token; t.exp = Date.now() + (j.expires_in || 3600) * 1000 - 60000; if (j.scope) t.scope = j.scope; saveTokens(t); return t.access_token;
  }
  async function api(url, opts) {
    opts = opts || {}; var tk = await accessToken();
    opts.headers = Object.assign({ Authorization: 'Bearer ' + tk }, opts.headers || {});
    var r = await fetch(url, opts);
    if (r.status === 401) { var t = tokens(); t.exp = 0; saveTokens(t); tk = await accessToken(); opts.headers.Authorization = 'Bearer ' + tk; r = await fetch(url, opts); }
    return r;
  }
  async function apiJson(url, opts) { var r = await api(url, opts); var txt = await r.text(); var j; try { j = JSON.parse(txt); } catch (e) { j = { raw: txt }; } if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || ('HTTP ' + r.status)); return j; }
  function disconnect() {
    var t = tokens(); try { if (t && (t.refresh_token || t.access_token)) fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(t.refresh_token || t.access_token) }); } catch (e) {}
    ['nova_google_tokens', 'nova_google_email', 'nova_drive_sync_file_id'].forEach(function (k) { try { LS.removeItem(k); } catch (e) {} });
    toast('已中斷 Google 連接'); render();
  }

  /* ───────── ① Drive 同步 ───────── */
  var syncing = false, debTimer = null;
  function syncOn() { return g('nova_gsync_enabled', '0') === '1'; }
  function vaultBlocked() { var V = W.NovaVaultApp; return !!(V && V.blocked && V.blocked()); }
  function mergeById(a, b, ts, del) {
    var m = {}; (a || []).forEach(function (x) { m[String(x.id)] = x; });
    (b || []).forEach(function (x) { var k = String(x.id), e = m[k]; if (!e || (x[ts] || 0) > (e[ts] || 0)) m[k] = x; });
    return Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { var d = del[String(x.id)]; return !(d && d >= (x[ts] || 0)); });
  }
  function mergeDel(a, b) { var m = Object.assign({}, a || {}); Object.keys(b || {}).forEach(function (k) { if (!m[k] || b[k] > m[k]) m[k] = b[k]; }); return m; }
  /* v1.9.0：資料保管（nova-vault.js）。這台設定了資料保管、而且是同步檔（NOVA_Sync_Bundle.json／NOVA_*_Sync.json）→ 交給 NovaVaultApp 加密讀寫隱藏資料夾 */
  function vh(name) { var V = W.NovaVaultApp; return V && V.handles && V.handles(name) ? V : null; }
  function vaultAny() { var V = W.NovaVaultApp; return !!(V && V.configured && V.configured()); }
  function canSync() { return has('drive') || (vaultAny() && has('appdata')); }
  async function findFiles() {
    var V0 = vh(SYNC_NAME); if (V0) return await V0.find(SYNC_NAME);
    var q = "name='" + SYNC_NAME + "' and trashed=false";
    var j = await apiJson('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=files(id,name,modifiedTime)&pageSize=10&orderBy=modifiedTime');
    return j.files || [];
  }
  async function readFile(id) { var V0 = vh(SYNC_NAME); if (V0) { var o0 = await V0.read(id, false); if (o0 == null) throw new Error('讀取同步檔失敗：內容是空的'); return o0; } var r = await api('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media'); if (!r.ok) throw new Error('讀取同步檔失敗 HTTP ' + r.status); return JSON.parse(await r.text()); }
  async function writeFile(id, bundle) {
    var V0 = vh(SYNC_NAME); if (V0) return await V0.write(id, SYNC_NAME, bundle);
    var body = JSON.stringify(bundle);
    if (id) { var r = await api('https://www.googleapis.com/upload/drive/v3/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: body }); if (!r.ok) throw new Error('寫入同步檔失敗 HTTP ' + r.status); return id; }
    var bd = 'nova' + rand(8), meta = JSON.stringify({ name: SYNC_NAME, mimeType: 'application/json' });
    var multi = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + bd + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + bd + '--';
    var r2 = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: multi });
    var j = await r2.json(); if (!r2.ok) throw new Error('建立同步檔失敗 HTTP ' + r2.status); return j.id;
  }
  async function putLocal(store, item) {
    try { if (typeof db !== 'undefined' && db) { await new Promise(function (res) { var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(item); tx.oncomplete = res; tx.onerror = res; }); return; } } catch (e) {}
    W.saveToDB(store, item);
  }
  /* v1.1.0：通用 Drive 檔案存取（給 nova-memsync.js 用；NOVA_Memory_Sync.json 與桌面版同名同格式） */
  async function findByName(name) {
    var V0 = vh(name); if (V0) return await V0.find(name);
    var q = "name='" + name + "' and trashed=false";
    var j = await apiJson('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=files(id,name,modifiedTime)&pageSize=10&orderBy=modifiedTime');
    return j.files || [];
  }
  async function readJsonFile(id, soft) {
    if (vaultAny()) { var V0 = W.NovaVaultApp; return await V0.read(id, soft); }   // v1.9.0：設定了資料保管後，這條只用在同步檔（記憶／研發／Insight…）→ 一律走加密
    var r = await api('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media'); var tx = await r.text();
    if (!r.ok) { if (soft && r.status === 404) return null; throw new Error('讀取 Drive 檔案失敗 HTTP ' + r.status); }
    if (!tx.trim()) return null;
    try { return JSON.parse(tx); } catch (e) { throw new Error('Drive 上的同步檔不是合法 JSON（可能上次寫到一半），為避免覆蓋，這次中止'); }
  }
  async function writeNamed(id, name, obj) {
    var V0 = vh(name); if (V0) return await V0.write(id, name, obj);
    var body = JSON.stringify(obj);
    if (id) { var r = await api('https://www.googleapis.com/upload/drive/v3/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: body }); if (!r.ok) throw new Error('寫入 Drive 檔案失敗 HTTP ' + r.status); return id; }
    var bd = 'nova' + rand(8), meta = JSON.stringify({ name: name, mimeType: 'application/json' });
    var multi = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + bd + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + bd + '--';
    var r2 = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: multi });
    var j = await r2.json(); if (!r2.ok) throw new Error('建立 Drive 檔案失敗 HTTP ' + r2.status); return j.id;
  }
  async function trashFile(id) { if (vaultAny()) { await W.NovaVaultApp.trash(id); return; } await api('https://www.googleapis.com/drive/v3/files/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }); }

  /* v1.1.0：知識庫（向量資料庫）同步 — 與桌面版同格式：documents／folders 以 _syncTs（沒有就用 addedAt／createdAt）last-write-wins，
   * chunks 只帶文字（不含向量），本機沒有的 chunk 收進來後標 pendingEmbed，由手機用 Gemini 嵌入補算向量 */
  function kbOn() { return g('nova_gsync_kb', '1') !== '0' && typeof W.novaKbGetAllDocs === 'function' && typeof W.novaKbPut === 'function'; }
  function memOn() { return !!(W.NovaMemSync && W.NovaMemSync.isEnabled()); }
  function stripChunk(c) { return { id: c.id, docId: c.docId, docName: c.docName, text: c.text, folderId: c.folderId }; }
  async function kbDelete(store, key) { var d = await W.novaKbOpenDb(); await new Promise(function (res) { var tx = d.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = res; tx.onerror = res; }); }
  async function kbCollect() {
    var docs = (await W.novaKbGetAllDocs()).map(function (d) { return Object.assign({}, d, { _syncTs: d._syncTs || d.addedAt || 0 }); });
    var folders = (await W.novaKbGetAllFolders()).map(function (f) { return Object.assign({}, f, { _syncTs: f._syncTs || f.createdAt || 0 }); });
    var chunks = await W.novaKbGetAllChunks();
    return { docs: docs, folders: folders, chunks: chunks };
  }
  function kbMerge(kb, remote, del) {
    var mdocs = mergeById(kb.docs, remote.documents, '_syncTs', del), mfold = mergeById(kb.folders, remote.folders, '_syncTs', del);
    var docIds = {}; mdocs.forEach(function (d) { docIds[String(d.id)] = 1; });
    var dead = function (c) { var k = String(c.docId); return !!(del[k] && !docIds[k]); };
    var rc = {}; (remote.chunks || []).forEach(function (c) { rc[String(c.id)] = 1; });
    var out = (remote.chunks || []).filter(function (c) { return !dead(c); });
    kb.chunks.forEach(function (c) { if (!rc[String(c.id)] && !dead(c)) out.push(stripChunk(c)); });
    return { docs: mdocs, folders: mfold, chunks: out };
  }
  async function kbApply(kb, m) {
    var r = { docs: 0, chunks: 0, removed: 0 };
    var ld = {}, lf = {}, lc = {}; kb.docs.forEach(function (d) { ld[String(d.id)] = d; }); kb.folders.forEach(function (f) { lf[String(f.id)] = f; }); kb.chunks.forEach(function (c) { lc[String(c.id)] = c; });
    var keepD = {}, keepF = {};
    for (var i = 0; i < m.folders.length; i++) { var f = m.folders[i]; keepF[String(f.id)] = 1; var l = lf[String(f.id)]; if (!l || (f._syncTs || 0) > (l._syncTs || 0)) await W.novaKbPut('folders', f); }
    for (var j = 0; j < m.docs.length; j++) { var d = m.docs[j]; keepD[String(d.id)] = 1; var l2 = ld[String(d.id)]; if (!l2 || (d._syncTs || 0) > (l2._syncTs || 0)) { await W.novaKbPut('documents', d); r.docs++; } }
    for (var k = 0; k < m.chunks.length; k++) { var c = m.chunks[k]; if (!lc[String(c.id)]) { await W.novaKbPut('chunks', Object.assign({}, c, { pendingEmbed: true })); r.chunks++; } }
    for (var q = 0; q < kb.docs.length; q++) { var od = kb.docs[q]; if (!keepD[String(od.id)]) { try { if (typeof W.novaKbDeleteChunksByDocId === 'function') await W.novaKbDeleteChunksByDocId(od.id); } catch (e) {} await kbDelete('documents', od.id); r.removed++; } }
    for (var w = 0; w < kb.folders.length; w++) { var of = kb.folders[w]; if (!keepF[String(of.id)] && String(of.id) !== 'uncat' && !of._protected) await kbDelete('folders', of.id); }
    return r;
  }
  async function kbEmbedPending(max) {
    if (typeof W.novaKbEmbedDocumentBatch !== 'function' || !(appState.keys && appState.keys.gemini)) return { done: 0, left: -1 };
    var all = await W.novaKbGetAllChunks(), pend = all.filter(function (c) { return !c.vector || !c.vector.length; }), done = 0;
    for (var i = 0; i < pend.length && done < max; i += 20) {
      var batch = pend.slice(i, i + 20);
      try { var vs = await W.novaKbEmbedDocumentBatch(batch.map(function (c) { return 'title: ' + (c.docName || 'none') + ' | text: ' + (c.text || ''); })); }
      catch (e) { break; }
      for (var j = 0; j < batch.length; j++) { if (!vs[j]) continue; var u = Object.assign({}, batch[j], { vector: vs[j] }); delete u.pendingEmbed; await W.novaKbPut('chunks', u); done++; }
    }
    return { done: done, left: pend.length - done };
  }

  async function syncNow(manual) {
    if (syncing) return; if (!connected() || !canSync()) { if (manual) toast('⚠️ 請先連接 Google 並勾選 Drive'); return; }
    if (vaultBlocked()) { setStatus('🔒 資料保管已鎖定'); return; }   // v1.9.1：鎖定時一律靜默略過（不跳提示、不開解鎖框；對標桌面 nova-vault-ui.js v1.1.0）
    syncing = true; setStatus('同步中…');
    try {
      var todos = (await W.loadStoreFromDB('todos')).map(function (t) { return Object.assign({}, t, { _syncTs: t._syncTs || t.id || 0 }); });
      var notes = (await W.loadStoreFromDB('notes')).map(function (n) { return Object.assign({}, n, { _syncTs: n._syncTs || n.id || 0 }); });
      var localDel = Object.assign({}, (function () { try { return JSON.parse(g('nova_deleted_ids', '{}')); } catch (e) { return {}; } })(), appState.deletedIds || {});   // 含知識庫頁（另一頁）記下的墓碑
      var files = await findFiles(), id = files.length ? files[0].id : null, remote = {};
      if (files.length > 1) { /* 多份同名：依修改時間由舊到新合併，保留最舊那份當正本 */
        for (var i = 0; i < files.length; i++) { try { var r = await readFile(files[i].id); remote = remote.todos ? Object.assign(remote, { todos: mergeById(remote.todos, r.todos, '_syncTs', {}), notes: mergeById(remote.notes, r.notes, '_syncTs', {}), documents: mergeById(remote.documents, r.documents, '_syncTs', {}), folders: mergeById(remote.folders, r.folders, '_syncTs', {}), chunks: (remote.chunks || []).concat((r.chunks || []).filter(function (c) { return !(remote.chunks || []).some(function (x) { return String(x.id) === String(c.id); }); })), deletedIds: mergeDel(remote.deletedIds, r.deletedIds) }) : r; } catch (e) { throw new Error('偵測到重複的同步檔，但其中一份讀不到，為避免遺失資料先中止，請到 Google Drive 檢查 ' + SYNC_NAME); } }
      } else if (id) remote = await readFile(id);
      var del = mergeDel(localDel, remote.deletedIds);
      var mt = mergeById(todos, remote.todos, '_syncTs', del), mn = mergeById(notes, remote.notes, '_syncTs', del);
      var out = Object.assign({}, remote, { todos: mt, notes: mn, deletedIds: del });
      var kbInfo = '';
      if (kbOn()) {
        try {
          var kb = await kbCollect(), km = kbMerge(kb, remote, del);
          out.documents = km.docs; out.folders = km.folders; out.chunks = km.chunks;
          var ar = await kbApply(kb, km);
          kbInfo = '／文件 ' + km.docs.length + '・片段 ' + km.chunks.length + (ar.docs || ar.chunks ? '（↓ 新收 文件 ' + ar.docs + '・片段 ' + ar.chunks + '）' : '');
        } catch (e) { kbInfo = '／知識庫略過：' + (e.message || e); }
      }
      for (var a = 0; a < mt.length; a++) await putLocal('todos', mt[a]);
      for (var b = 0; b < mn.length; b++) await putLocal('notes', mn[b]);
      var keepT = {}, keepN = {}; mt.forEach(function (x) { keepT[String(x.id)] = 1; }); mn.forEach(function (x) { keepN[String(x.id)] = 1; });
      todos.forEach(function (x) { if (!keepT[String(x.id)]) W.deleteFromDB('todos', x.id); }); notes.forEach(function (x) { if (!keepN[String(x.id)]) W.deleteFromDB('notes', x.id); });
      appState.todos = mt.slice().sort(function (x, y) { return y.id - x.id; }); appState.notes = mn.slice().sort(function (x, y) { return y.id - x.id; });
      appState.deletedIds = del; s('nova_deleted_ids', JSON.stringify(del));
      try { W.renderTodos(); W.renderNotes(); } catch (e) {}
      var fid = await writeFile(id, out); s('nova_drive_sync_file_id', fid);
      var now = new Date().toLocaleString('zh-TW'); s('nova_gsync_last', now); s('nova_gsync_last_ms', String(Date.now()));   // v1.9.2 setStatus('✅ 已同步 ' + now + '（任務 ' + mt.length + '／筆記 ' + mn.length + kbInfo + '）');
      if (kbOn()) { try { var ep = await kbEmbedPending(200); if (ep.done || ep.left > 0) { var st0 = g('nova_gsync_status', ''); setStatus(st0 + (ep.done ? '；補算向量 ' + ep.done + ' 段' : '') + (ep.left > 0 ? '；尚有 ' + ep.left + ' 段待補向量' + (ep.left === -1 ? '' : '（下次同步繼續）') : '')); } } catch (e) {} }
      if (memOn()) {
        try { var mr = await W.NovaMemSync.sync({ interactive: !!manual }); if (!mr.skipped) { var d = W.NovaMemSync.describe(mr); s('nova_gmem_status', '🧠 記憶：✅ ' + now + (d ? '（' + d + '）' : '')); if (manual && d && d !== '沒有變動') toast('🧠 記憶同步：' + d, 6000); } }
        catch (e) { s('nova_gmem_status', '🧠 記憶：❌ ' + (e.message || e)); if (manual) toast('❌ 記憶同步失敗（筆記已同步）：' + (e.message || e), 6000); }
        var me = D.getElementById('ng-mem-status'); if (me) me.textContent = g('nova_gmem_status', '');
      }
      if (W.NovaDataSync && W.NovaDataSync.run) {
        try { var dsr = await W.NovaDataSync.run(!!manual); if (dsr) { Object.keys(dsr).forEach(function (id) { var r = dsr[id] || {}; if (r.error) { if (manual) toast('❌ ' + id + ' 同步失敗：' + r.error, 6000); } else if (!r.skipped && r.text && r.text !== '沒有變動' && manual) toast('🔬 ' + id + ' 同步：' + r.text, 6000); }); } }
        catch (e) { if (manual) toast('❌ 研發資料同步失敗（筆記已同步）：' + (e.message || e), 6000); }
      }
      if (manual) toast('☁️ 同步完成');
    } catch (e) { setStatus('❌ 同步失敗：' + (e.message || e)); if (manual) toast('❌ 同步失敗：' + (e.message || e), 5000); }
    finally { syncing = false; }
  }
  function schedule() { if (!syncOn() || !connected() || !canSync() || vaultBlocked()) return; clearTimeout(debTimer); debTimer = setTimeout(function () { syncNow(false); }, 4000); }
  (function hookSave() {   // 蓋 _syncTs，並在有變更時排程同步
    var o = W.saveToDB; if (typeof o !== 'function' || o._gHooked) return;
    var w = function (store, item) { if ((store === 'todos' || store === 'notes') && item && typeof item === 'object') { item._syncTs = Date.now(); schedule(); } return o.apply(this, arguments); };
    w._gHooked = true; W.saveToDB = w;
    var od = W.deleteFromDB; if (typeof od === 'function') { var wd = function (store) { if (store === 'todos' || store === 'notes') schedule(); return od.apply(this, arguments); }; wd._gHooked = true; W.deleteFromDB = wd; }
  })();

  /* ───────── ② Gmail ───────── */
  function hdr(m, n) { var h = ((m.payload && m.payload.headers) || []).find(function (x) { return x.name.toLowerCase() === n.toLowerCase(); }); return h ? h.value : ''; }
  async function gmailList(q, max) {
    var j = await apiJson('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=' + (max || 15) + (q ? '&q=' + encodeURIComponent(q) : ''));
    var ids = (j.messages || []).map(function (m) { return m.id; });
    return await Promise.all(ids.map(function (id) { return apiJson('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date'); }));
  }

  /* Gmail 寫入（需要「Gmail 寫入」授權 gmail.modify）*/
  function needMod() { if (!has('gmailmod')) throw new Error('目前的 Google 授權不含「Gmail 寫入」。請到 Google 整合 → 連接，勾選「Gmail 寫入」後重新按「連接 Google」。'); }
  function cleanHdr(v) { return String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim(); }
  function addrList(v, label, req) {
    var arr = String(v || '').split(/[,;，；]/).map(cleanHdr).filter(Boolean);
    if (req && !arr.length) throw new Error('需要' + label);
    arr.forEach(function (x) { var m = x.match(/<([^<>]+)>\s*$/), a = m ? m[1] : x; if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(a)) throw new Error(label + '格式不對：' + x); });
    return arr.join(', ');
  }
  function b64urlStr(str) { var by = new TextEncoder().encode(str), b = ''; by.forEach(function (x) { b += String.fromCharCode(x); }); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64std(str) { var by = new TextEncoder().encode(str), b = ''; by.forEach(function (x) { b += String.fromCharCode(x); }); return btoa(b).replace(/(.{76})/g, '$1\r\n'); }
  function buildRaw(o) {
    var to = addrList(o.to, '收件者', true), cc = addrList(o.cc, '副本', false), bcc = addrList(o.bcc, '密件副本', false), sub = cleanHdr(o.subject);
    var h = ['To: ' + to]; if (cc) h.push('Cc: ' + cc); if (bcc) h.push('Bcc: ' + bcc);
    h.push('Subject: ' + (sub ? '=?UTF-8?B?' + b64std(sub).replace(/\r\n/g, '') + '?=' : ''));
    h.push('MIME-Version: 1.0', 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64');
    return b64urlStr(h.join('\r\n') + '\r\n\r\n' + b64std(String(o.body || '')));
  }
  async function gmailDraft(o) {
    needMod(); var j = await apiJson('https://gmail.googleapis.com/gmail/v1/users/me/drafts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { raw: buildRaw(o) } }) });
    return { id: j.id, messageId: j.message && j.message.id };
  }
  async function gmailSend(o) {
    needMod(); var j = await apiJson('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: buildRaw(o) }) });
    return { id: j.id, threadId: j.threadId };
  }
  async function gmailTrash(id) {
    needMod(); id = String(id || '').trim(); if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw new Error('信件 id 格式不對');
    var j = await apiJson('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '/trash', { method: 'POST' }); return { id: j.id };
  }

  /* 行事曆（需要「行事曆」授權 calendar.events；預設主行事曆）與 Google 文件寫入 */
  function needScope(k, label) { if (!has(k)) throw new Error('目前的 Google 授權不含「' + label + '」。請到 Google 整合 → 連接，勾選「' + label + '」後重新按「連接 Google」。'); }
  function calEvt(e) { return { id: e.id, summary: e.summary || '（無標題）', start: (e.start && (e.start.dateTime || e.start.date)) || '', end: (e.end && (e.end.dateTime || e.end.date)) || '', location: e.location || '', description: e.description ? String(e.description).slice(0, 300) : '', status: e.status || '' }; }
  async function calendarList(arg) {
    needScope('calendar', '行事曆');
    var opts = (arg && typeof arg === 'object') ? arg : { range: arg };
    var rg = String(opts.range || 'week').toLowerCase();
    var days = opts.days ? Math.min(90, Math.max(1, parseInt(opts.days, 10) || 7)) : (rg === 'month' ? 30 : rg === 'week' ? 7 : 1);
    var now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), t1 = new Date(t0.getTime() + days * 86400000);
    var normT = function (v, endOfDay) {
      v = String(v || '').trim(); if (!v) return '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v + (endOfDay ? 'T23:59:59+08:00' : 'T00:00:00+08:00');
      if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(v)) return v;
      return (v.length === 16 ? v + ':00' : v) + '+08:00';
    };
    var tMin = normT(opts.timeMin || opts.time_min, false) || t0.toISOString();
    var tMax = normT(opts.timeMax || opts.time_max, true) || t1.toISOString();
    var url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=' + encodeURIComponent(tMin) + '&timeMax=' + encodeURIComponent(tMax);
    var q = String(opts.q || '').trim();
    if (q) url += '&q=' + encodeURIComponent(q);
    var j = await apiJson(url);
    return (j.items || []).map(calEvt);
  }
  function calTime(v, endOf) {
    v = String(v || '').trim(); if (!v) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return { date: v };
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(v)) return { dateTime: v };
    return { dateTime: v.length === 16 ? v + ':00' : v, timeZone: 'Asia/Taipei' };   // 沒帶時區 → 當台灣時間
  }
  function calBody(a, create) {
    var b = {};
    if (a.summary != null) b.summary = String(a.summary);
    if (a.location != null) b.location = String(a.location);
    if (a.description != null) b.description = String(a.description);
    if (a.start) b.start = calTime(a.start);
    if (a.end) b.end = calTime(a.end);
    if (create) {
      if (!b.start) throw new Error('需要 start（ISO 8601，例如 2026-11-20T09:00:00+08:00，或整天 2026-11-20）');
      if (!b.end) {   // 沒給結束：整天事件＝同一天；有時間＝開始後一小時
        if (b.start.date) b.end = { date: b.start.date };
        else {
          var st = String(b.start.dateTime), hasTz = /([zZ]|[+-]\d\d:?\d\d)$/.test(st), d = new Date(hasTz ? st : st + '+08:00');
          b.end = isNaN(d.getTime()) ? Object.assign({}, b.start) : { dateTime: new Date(d.getTime() + 3600000).toISOString() };
        }
      }
      if (b.start.date && b.end.date && b.end.date === b.start.date) { var nd = new Date(b.start.date + 'T00:00:00Z'); nd.setUTCDate(nd.getUTCDate() + 1); b.end = { date: nd.toISOString().slice(0, 10) }; }   // 整天事件的結束日是「不含」
    }
    return b;
  }
  async function calendarCreate(a) {
    needScope('calendar', '行事曆'); a = a || {};
    var j = await apiJson('https://www.googleapis.com/calendar/v3/calendars/primary/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(calBody(a, true)) });
    return calEvt(j);
  }
  function validCalId(id) {
    id = String(id || '').trim();
    if (!/^[A-Za-z0-9_.\-@]{4,1024}$/.test(id) || id.indexOf('..') !== -1) throw new Error('event_id 格式不對');
    return id;
  }
  async function calendarGet(eventId) {
    needScope('calendar', '行事曆');
    var id = validCalId(eventId);
    var j = await apiJson('https://www.googleapis.com/calendar/v3/calendars/primary/events/' + encodeURIComponent(id));
    return calEvt(j);
  }
  async function calendarUpdate(a) {
    needScope('calendar', '行事曆'); a = a || {}; var id = validCalId(a.event_id);
    var j = await apiJson('https://www.googleapis.com/calendar/v3/calendars/primary/events/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(calBody(a, false)) });
    return calEvt(j);
  }
  async function calendarDelete(eventId) {
    needScope('calendar', '行事曆');
    var id = validCalId(typeof eventId === 'object' && eventId ? eventId.event_id || eventId.id : eventId);
    var info = null;
    try { info = await calendarGet(id); } catch (e) { /* 無法預先讀取細節仍可嘗試刪除 */ }
    await apiJson('https://www.googleapis.com/calendar/v3/calendars/primary/events/' + encodeURIComponent(id), { method: 'DELETE' });
    return { id: id, deleted: true, summary: (info && info.summary) || '', start: (info && info.start) || '', end: (info && info.end) || '' };
  }
  async function docsWrite(docId, text, mode) {
    needScope('docs', 'Docs'); docId = String(docId || '').trim();
    if (!/^[A-Za-z0-9_-]{10,200}$/.test(docId)) throw new Error('doc_id 格式不對');
    var d = await apiJson('https://docs.googleapis.com/v1/documents/' + docId + '?fields=title,body(content(endIndex))');
    var cs = (d.body && d.body.content) || [], end = cs.length ? (cs[cs.length - 1].endIndex || 2) : 2, reqs = [], t = String(text == null ? '' : text);
    if (mode === 'replace') { if (end > 2) reqs.push({ deleteContentRange: { range: { startIndex: 1, endIndex: end - 1 } } }); reqs.push({ insertText: { location: { index: 1 }, text: t } }); }
    else reqs.push({ insertText: { location: { index: end - 1 }, text: (end > 2 ? '\n' : '') + t } });
    await apiJson('https://docs.googleapis.com/v1/documents/' + docId + ':batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: reqs }) });
    return { title: d.title || '', mode: mode === 'replace' ? 'replace' : 'append' };
  }
  function b64dec(x) { try { var b = atob(x.replace(/-/g, '+').replace(/_/g, '/')); return decodeURIComponent(escape(b)); } catch (e) { try { return atob(x.replace(/-/g, '+').replace(/_/g, '/')); } catch (e2) { return ''; } } }
  function bodyOf(p) {
    if (!p) return ''; var plain = '', html = '';
    (function walk(x) { if (!x) return; if (x.mimeType === 'text/plain' && x.body && x.body.data) plain += b64dec(x.body.data); else if (x.mimeType === 'text/html' && x.body && x.body.data) html += b64dec(x.body.data); (x.parts || []).forEach(walk); })(p);
    if (plain) return plain; var d = D.createElement('div'); d.innerHTML = html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n'); return d.textContent || '';
  }
  async function gmailRead(id) {
    var m = await apiJson('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '?format=full');
    var html = '', inl = [];
    (function walk(x) {
      if (!x) return; var mt = x.mimeType || '';
      if (mt === 'text/html' && x.body && x.body.data) html += b64dec(x.body.data);
      else if (/^image\//.test(mt) && x.headers) {
        var h = x.headers.filter(function (k) { return /^content-id$/i.test(k.name); })[0];
        if (h && h.value) inl.push({ cid: String(h.value).replace(/^\s*<|>\s*$/g, ''), mime: mt, attId: x.body && x.body.attachmentId, data: x.body && x.body.data, size: (x.body && x.body.size) || 0 });
      }
      (x.parts || []).forEach(walk);
    })(m.payload);
    return { id: id, from: hdr(m, 'From'), subject: hdr(m, 'Subject'), date: hdr(m, 'Date'), body: bodyOf(m.payload).trim(), html: html, inl: inl };
  }
  // 內嵌圖（cid:）換成 data URI，永遠顯示（跟桌面版一樣）；最多 20 張、單張 ≤ 2MB
  async function resolveCid(mail) {
    if (!mail.html || mail._cidDone) return; mail._cidDone = true;
    var used = mail.inl.filter(function (x) { return mail.html.toLowerCase().indexOf('cid:' + x.cid.toLowerCase()) >= 0 && x.size <= 2 * 1024 * 1024; }).slice(0, 20);
    await Promise.all(used.map(async function (x) {
      try {
        var d = x.data; if (!d && x.attId) { var a = await apiJson('https://gmail.googleapis.com/gmail/v1/users/me/messages/' + mail.id + '/attachments/' + x.attId); d = a.data; }
        if (!d) return;
        var uri = 'data:' + x.mime + ';base64,' + d.replace(/-/g, '+').replace(/_/g, '/');
        mail.html = mail.html.replace(new RegExp('cid:' + x.cid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), uri);
      } catch (e) { /* 單張失敗就略過 */ }
    }));
  }
  function hasRemoteImg(h) { return /<img\b[^>]*\bsrc\s*=\s*["']?\s*https?:/i.test(h) || /url\(\s*["']?https?:/i.test(h) || /\bbackground\s*=\s*["']?https?:/i.test(h); }
  // 信件 HTML 放進沙盒 iframe：不給 allow-scripts、CSP 擋腳本／表單／內嵌框架；遠端圖片預設封鎖，按「顯示圖片」才放行（隱私，避免追蹤像素）
  function mailFrameDoc(html, allowImg) {
    var clean = String(html || '').replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<(meta|base)\b[^>]*>/gi, '').replace(/<\/?(iframe|object|embed|applet|frame|frameset|form)\b[^>]*>/gi, '');
    var rem = allowImg ? ' https: http:' : '';
    var csp = "default-src 'none'; form-action 'none'; img-src data:" + rem + "; style-src 'unsafe-inline'" + rem + "; font-src data:" + rem;
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="' + csp + '">' +
      '<style>html,body{margin:0;background:#fff;color:#202124}body{padding:12px 14px;font:14px/1.55 Arial,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}a{color:#1a0dab}blockquote{margin:0 0 0 .8ex;padding-left:1ex;border-left:1px solid #ccc}pre{white-space:pre-wrap}</style></head><body>' + clean + '</body></html>';
  }
  function openExt(u) { try { var B = W.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Browser; if (B && B.open) { B.open({ url: u }); return; } } catch (e) {} W.open(u, '_system'); }
  function mountMailFrame(host, html, allowImg) {
    host.innerHTML = '';
    var fr = D.createElement('iframe'); fr.className = 'ng-mframe'; fr.setAttribute('sandbox', 'allow-same-origin'); fr.setAttribute('referrerpolicy', 'no-referrer');
    fr.style.cssText = 'width:100%;border:0;border-radius:8px;background:#fff;height:160px;display:block';
    fr.srcdoc = mailFrameDoc(html, allowImg);
    fr.onload = function () {
      var d; try { d = fr.contentDocument; } catch (e) { return; } if (!d || !d.body) return;
      var fit = function () { try { fr.style.height = Math.max(120, d.documentElement.scrollHeight) + 'px'; } catch (e) {} };
      fit();
      d.addEventListener('click', function (ev) { var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null; if (!a) return; ev.preventDefault(); var h = a.getAttribute('href') || ''; if (/^https?:/i.test(h)) openExt(h); });
      d.querySelectorAll('img').forEach(function (im) { im.addEventListener('load', fit); im.addEventListener('error', fit); });
      try { if (W.ResizeObserver) new ResizeObserver(fit).observe(d.body); } catch (e) {}
      setTimeout(fit, 300); setTimeout(fit, 1200);
    };
    host.appendChild(fr);
  }

  /* ───────── ③ Docs ───────── */
  function docText(doc) { var out = ''; ((doc.body && doc.body.content) || []).forEach(function (el) { if (el.paragraph) (el.paragraph.elements || []).forEach(function (e) { if (e.textRun) out += e.textRun.content; }); else if (el.table) (el.table.tableRows || []).forEach(function (r) { var cells = []; (r.tableCells || []).forEach(function (c) { var t = ''; (c.content || []).forEach(function (cc) { if (cc.paragraph) (cc.paragraph.elements || []).forEach(function (e) { if (e.textRun) t += e.textRun.content.replace(/\n/g, ' '); }); }); cells.push(t.trim()); }); out += cells.join(' | ') + '\n'; }); }); return out; }
  function noteText(n) { var t = n.isHtml ? (function () { var d = D.createElement('div'); d.innerHTML = String(n.content || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d)>/gi, '\n'); return d.textContent; })() : String(n.content || ''); return t; }
  function escH(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  async function noteToDoc(id) {
    var n = appState.notes.find(function (x) { return String(x.id) === String(id); }); if (!n) throw new Error('找不到筆記');
    var title = n.title || '未命名筆記', docId;
    if (has('drive')) {
      /* v1.0.2：優先走 Drive 轉檔（text/html → Google 文件），只需 Drive 權限，不需在 Google Cloud 另外啟用 Docs API */
      var html = '<html><head><meta charset="utf-8"></head><body>' + (n.isHtml ? String(n.content || '') : '<p>' + escH(noteText(n)).replace(/\n/g, '<br>') + '</p>') + '</body></html>';
      var bd = 'novaB' + Date.now();
      var body = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: title, mimeType: 'application/vnd.google-apps.document' }) + '\r\n--' + bd + '\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n' + html + '\r\n--' + bd + '--';
      var j = await apiJson('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: body });
      docId = j.id;
    } else {
      var doc = await apiJson('https://docs.googleapis.com/v1/documents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title }) });
      var text = noteText(n); if (text) await apiJson('https://docs.googleapis.com/v1/documents/' + doc.documentId + ':batchUpdate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: [{ insertText: { location: { index: 1 }, text: text } }] }) });
      docId = doc.documentId;
    }
    n.driveUrl = 'https://docs.google.com/document/d/' + docId + '/edit'; W.saveToDB('notes', n); try { W.renderNotes(); } catch (e) {}
    return n.driveUrl;
  }
  async function docsList() { var j = await apiJson('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("mimeType='application/vnd.google-apps.document' and trashed=false") + '&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name,modifiedTime)'); return j.files || []; }
  async function docToNote(id, name) {
    var title = name, text;
    if (has('drive')) {
      /* v1.0.2：走 Drive export（text/plain），不需 Docs API */
      var r = await api('https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=' + encodeURIComponent('text/plain')); var tx = await r.text();
      if (!r.ok) { var jj = {}; try { jj = JSON.parse(tx); } catch (e) {} throw new Error((jj.error && jj.error.message) || ('HTTP ' + r.status)); }
      text = tx.replace(/^\uFEFF/, '').trim();
      if (!title) { try { title = (await apiJson('https://www.googleapis.com/drive/v3/files/' + id + '?fields=name')).name; } catch (e) {} }
    } else { var doc = await apiJson('https://docs.googleapis.com/v1/documents/' + id); text = docText(doc).trim(); title = doc.title; }
    var doc = { title: title };
    var note = { id: Date.now(), title: doc.title || name || 'Google 文件', content: text, isHtml: false, date: new Date().toLocaleString(), type: 'text', images: [], folder: '未分類', driveUrl: 'https://docs.google.com/document/d/' + id + '/edit' };
    appState.notes.unshift(note); W.saveToDB('notes', note); try { W.renderNotes(); } catch (e) {}
    return note;
  }

  /* ───────── 介面 ───────── */
  function setStatus(t) { s('nova_gsync_status', t); var e = D.getElementById('ng-sync-status'); if (e) e.textContent = t; }
  var tab = 'main';
  function ensureModal() {
    if (D.getElementById('nova-google-modal')) return;
    if (!D.getElementById('ng-style')) { var st = D.createElement('style'); st.id = 'ng-style'; st.textContent = CSS; D.head.appendChild(st); }
    var m = D.createElement('div'); m.id = 'nova-google-modal'; m.style.cssText = 'display:none;position:fixed;top:0;right:0;bottom:0;left:0;background:#020617;z-index:100000;flex-direction:column;color:#e2e8f0';
    m.innerHTML = '<div class="ng-head"><h3><i class="ph-bold ph-google-logo" style="color:#38bdf8"></i> Google 整合</h3><button onclick="NovaGoogle.close()" class="ng-x"><i class="ph-bold ph-x" style="font-size:20px"></i></button></div>' +
      '<div id="ng-tabs" class="ng-tabs"></div><div id="ng-body" class="ng-body"></div>';
    D.body.appendChild(m);
  }

  var CSS = '#nova-google-modal *{box-sizing:border-box}' +
    '#nova-google-modal .ng-head{display:flex;align-items:center;justify-content:space-between;padding:calc(env(safe-area-inset-top,0px) + 12px) 16px 12px;background:#0f172a;border-bottom:1px solid #1e293b;flex-shrink:0}' +
    '#nova-google-modal .ng-head h3{margin:0;font-size:16px;font-weight:700;color:#fff;display:flex;align-items:center;gap:8px}' +
    '#nova-google-modal .ng-x{background:#1e293b;color:#94a3b8;border:0;border-radius:8px;padding:6px;display:flex}' +
    '#nova-google-modal .ng-tabs{display:flex;gap:4px;padding:8px;background:#0f172a;border-bottom:1px solid #1e293b;flex-shrink:0;font-size:12px}' +
    '#nova-google-modal .ng-tab{flex:1;padding:8px 2px;border:0;border-radius:8px;font-weight:700;background:#1e293b;color:#94a3b8;font-size:12px}' +
    '#nova-google-modal .ng-tab.on{background:#0284c7;color:#fff}' +
    '#nova-google-modal .ng-body{flex:1;overflow-y:auto;padding:16px;font-size:14px;color:#e2e8f0;display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch}' +
    '#nova-google-modal .ng-body>*{flex-shrink:0}' +
    '#nova-google-modal .ng-in{display:block;width:100%;background:#020617;border:1px solid #334155;border-radius:8px;padding:8px;font-size:13px;color:#fff;outline:none}' +
    '#nova-google-modal .ng-in:focus{border-color:#0ea5e9}' +
    '#nova-google-modal .ng-btn{padding:8px 12px;border:0;border-radius:8px;font-size:12px;font-weight:700;color:#fff;background:#334155}' +
    '#nova-google-modal .ng-sky{background:#0284c7;color:#fff}#nova-google-modal .ng-gray{background:#334155;color:#e2e8f0}#nova-google-modal .ng-green{background:#059669;color:#fff}#nova-google-modal .ng-purple{background:#9333ea;color:#fff}' +
    '#nova-google-modal label{display:block}#nova-google-modal label:has(input[type=checkbox]){display:flex;align-items:center;gap:6px}' +
    '#nova-google-modal input[type=checkbox]{width:16px;height:16px;flex-shrink:0}' +
    '#nova-google-modal .flex{display:flex}#nova-google-modal .flex-wrap{flex-wrap:wrap}#nova-google-modal .gap-1{gap:4px}#nova-google-modal .gap-2{gap:8px}#nova-google-modal .gap-3{gap:12px}' +
    '#nova-google-modal .items-center{align-items:center}#nova-google-modal .justify-between{justify-content:space-between}#nova-google-modal .shrink-0{flex-shrink:0}' +
    '#nova-google-modal .space-y-2>*+*{margin-top:8px}#nova-google-modal .mt-2{margin-top:8px}#nova-google-modal .mt-3{margin-top:12px}#nova-google-modal .mb-2{margin-bottom:8px}#nova-google-modal .my-1{margin:4px 0}#nova-google-modal .my-2{margin:8px 0}#nova-google-modal .mr-2{margin-right:8px}' +
    '#nova-google-modal .text-xs{font-size:12px}#nova-google-modal .text-sm{font-size:14px}#nova-google-modal .font-bold,#nova-google-modal b{font-weight:700}' +
    '#nova-google-modal .text-slate-400{color:#94a3b8}#nova-google-modal .text-slate-300{color:#cbd5e1}#nova-google-modal .text-slate-500{color:#64748b}#nova-google-modal .text-amber-400{color:#fbbf24}#nova-google-modal .text-red-400{color:#f87171}#nova-google-modal .text-sky-400{color:#38bdf8}' +
    '#nova-google-modal .truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}#nova-google-modal .text-left{text-align:left}#nova-google-modal .w-full{width:100%}' +
    '#nova-google-modal .p-2{padding:8px}#nova-google-modal .p-3{padding:12px}#nova-google-modal .rounded-lg{border-radius:8px}#nova-google-modal .rounded-xl{border-radius:12px}' +
    '#nova-google-modal .border{border:1px solid #334155}#nova-google-modal .bg-slate-900{background:#0f172a}' +
    '#nova-google-modal .border-slate-800{border-color:#1e293b}#nova-google-modal .border-slate-700{border-color:#334155}#nova-google-modal .border-sky-600\\/60{border-color:rgba(2,132,199,.6)}#nova-google-modal .border-emerald-600\\/50{border-color:rgba(5,150,105,.5)}#nova-google-modal .bg-emerald-900\\/20{background:rgba(6,78,59,.2)}' +
    '#nova-google-modal button.w-full{display:block;background:#0f172a;color:#e2e8f0;border-width:1px;border-style:solid}' +
    '#nova-google-modal pre{white-space:pre-wrap;word-break:break-word;margin:0;max-height:40vh;overflow-y:auto;background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:8px;font-size:12px}' +
    '#nova-google-modal details{font-size:12px;color:#94a3b8}#nova-google-modal summary{cursor:pointer}' +
    '#nova-google-modal p{margin:0}#nova-google-modal .text-\\[11px\\]{font-size:11px}#nova-google-modal .text-\\[10px\\]{font-size:10px}' +
    'html.theme-light:root body #nova-google-modal{background:var(--nv-canvas) !important;color:var(--nv-text) !important}html.theme-light:root body #nova-google-modal .ng-head{background:var(--nv-card) !important;border-bottom-color:var(--nv-line) !important}html.theme-light:root body #nova-google-modal .ng-head h3{color:var(--nv-text) !important}html.theme-light:root body #nova-google-modal .ng-x{background:transparent !important;color:var(--nv-muted) !important}html.theme-light:root body #nova-google-modal .ng-tabs{background:var(--nv-card) !important;border-bottom-color:var(--nv-line) !important}html.theme-light:root body #nova-google-modal .ng-tab{background:transparent !important;color:var(--nv-muted) !important}html.theme-light:root body #nova-google-modal .ng-tab.on{background:var(--nv-card-2) !important;color:var(--nv-accent) !important;box-shadow:inset 0 -2px 0 var(--nv-accent)}html.theme-light:root body #nova-google-modal .ng-body{color:var(--nv-text) !important}html.theme-light:root body #nova-google-modal .ng-in{background:var(--nv-card) !important;border-color:var(--nv-line-strong) !important;color:var(--nv-text) !important}html.theme-light:root body #nova-google-modal .ng-btn,html.theme-light:root body #nova-google-modal .ng-gray{background:transparent !important;color:var(--nv-text-2) !important;box-shadow:none !important}html.theme-light:root body #nova-google-modal .ng-sky,html.theme-light:root body #nova-google-modal .ng-green,html.theme-light:root body #nova-google-modal .ng-purple{background:transparent !important;color:var(--nv-accent) !important}html.theme-light:root body #nova-google-modal .ng-btn:active{background:var(--nv-active,rgba(15,23,42,.07)) !important}html.theme-light:root body #nova-google-modal .text-slate-400,html.theme-light:root body #nova-google-modal .text-slate-500{color:var(--nv-muted) !important}html.theme-light:root body #nova-google-modal .text-slate-300{color:var(--nv-text-2) !important}html.theme-light:root body #nova-google-modal .text-sky-400{color:var(--nv-accent) !important}html.theme-light:root body #nova-google-modal .text-amber-400{color:#a16207 !important}html.theme-light:root body #nova-google-modal .text-red-400{color:#b91c1c !important}html.theme-light:root body #nova-google-modal .border,html.theme-light:root body #nova-google-modal .border-slate-800,html.theme-light:root body #nova-google-modal .border-slate-700{border-color:var(--nv-line) !important}html.theme-light:root body #nova-google-modal .bg-slate-900,html.theme-light:root body #nova-google-modal button.w-full,html.theme-light:root body #nova-google-modal pre{background:var(--nv-card) !important;color:var(--nv-text) !important;border-color:var(--nv-line) !important}html.theme-light:root body #nova-google-modal .bg-emerald-900\\/20{background:rgba(5,150,105,.08) !important}html.theme-light:root body #nova-google-modal details{color:var(--nv-muted) !important}html.theme-light:root body #nova-google-modal a{color:var(--nv-accent) !important}html.theme-light:root body #ng-settings-btn button{background:transparent !important;color:var(--nv-text-2) !important}' +
    'html.theme-light:root body #nova-google-modal .ngd-row{background:var(--nv-card) !important;border-color:var(--nv-line) !important}html.theme-light:root body #nova-google-modal .ngd-nm b{color:var(--nv-text) !important}html.theme-light:root body #nova-google-modal .ngd-nm small{color:var(--nv-muted) !important}html.theme-light:root body #nova-google-modal .ngd-dlg{background:rgba(250,249,245,.88) !important}html.theme-light:root body #nova-google-modal .ngd-box{background:var(--nv-card) !important;border-color:var(--nv-line-strong) !important;color:var(--nv-text) !important}html.theme-light:root body #nova-google-modal .ng-imgbar{background:var(--nv-card-2) !important}' +
    '#ng-settings-btn button{padding:10px 14px;border:0;border-radius:10px;font-size:13px;font-weight:700;background:#0369a1;color:#fff;display:inline-flex;align-items:center;gap:6px}';
  var IN = 'ng-in';
  var BTN = 'ng-btn ';
  // v1.7.0：同步密語（對標桌面 v3.121.0「系統健康 → 同步密語」）。只存在這台（localStorage nova_sync_passphrase），不上傳、不進備份
  function passBlock() {
    var on = !!g('nova_sync_passphrase', ''), li = null;
    try { li = W.NovaDataSync && W.NovaDataSync.lastInfo ? W.NovaDataSync.lastInfo('secrets') : null; } catch (e) { li = null; }
    return '<div class="p-2 rounded-lg border ' + (on ? 'border-emerald-700/50' : 'border-amber-700/50') + ' text-xs space-y-1">' +
      '<div><b>🔐 同步密語</b>：' + (on ? '✅ 已設定（研發／TDX／Jev／Insight 金鑰以加密檔 NOVA_Secrets_Sync.json 同步）' : '未設定：研發／Insight／TDX／Jev 等金鑰仍以明文寫在 Drive 同步檔裡') + '</div>' +
      (on && li ? '<div class="text-slate-400">金鑰同步：' + esc(new Date(li.at).toLocaleString('zh-TW')) + '　' + esc(li.text || '') + '</div>' : '') +
      '<div class="text-slate-500">兩台（手機與電腦）要設定一模一樣的密語；密語只存在這台，不會上傳。</div>' +
      '<div class="flex gap-2"><button class="' + BTN + 'ng-sky" onclick="NovaGoogle._passSet()">' + (on ? '更換同步密語' : '設定同步密語') + '</button>' +
      (on ? '<button class="' + BTN + 'ng-gray" onclick="NovaGoogle._passClear()">移除同步密語</button>' : '') + '</div></div>';
  }
  async function _passSet() {
    var ask = W.novaPrompt || function (t) { return Promise.resolve(W.prompt(t)); };
    var v = await ask('輸入同步密語（手機與電腦要設定一模一樣的密語；至少 8 個字。密語只存在這台，不會上傳。忘記的話兩台重新設定同一組新密語即可）', '');
    v = String(v || '').trim(); if (!v) return;
    if (v.length < 8) { toast('同步密語至少要 8 個字'); return; }
    if (!(W.crypto && W.crypto.subtle)) { toast('這個環境沒有 WebCrypto，無法加密同步', 5000); return; }
    s('nova_sync_passphrase', v);
    toast('🔐 已設定同步密語；下次同步時金鑰會改用加密檔，雲端的明文金鑰會一併移除', 6000);
    render(); schedule();
  }
  async function _passClear() {
    var ok = await (W.showConfirm ? W.showConfirm('移除後，金鑰會改回以明文同步（舊方式）。確定要移除嗎？') : Promise.resolve(W.confirm('移除同步密語？')));
    if (!ok) return;
    try { localStorage.removeItem('nova_sync_passphrase'); } catch (e) { /* */ }
    render();
  }
  // v1.8.0：其他資料同步（draw.io 圖表、Canvas 作品庫…）的子開關。研發／Insight 的開關在各自的設定裡，金鑰走同步密語，這裡不重複列。
  function dsBlock() {
    var ds = W.NovaDataSync; if (!ds || !ds.providers) return '';
    var list = ds.providers().filter(function (p) { return ['research', 'insight', 'secrets'].indexOf(p.id) < 0; });
    if (!list.length) return '';
    return '<div class="p-2 rounded-lg border border-slate-700 text-xs space-y-1"><div><b>🧩 其他資料同步</b>（與桌面版共用同名檔案）</div>' + list.map(function (p) {
      var li = null; try { li = ds.lastInfo(p.id); } catch (e) { li = null; }
      return '<label class="flex items-center gap-2"><input type="checkbox" ' + (ds.isEnabled(p.id) ? 'checked' : '') + ' onchange="NovaDataSync.setEnabled(\'' + p.id + '\',this.checked)"> ' + esc(p.label || p.id) + '</label>' +
        (li ? '<div class="text-slate-500" style="margin-left:22px">' + esc(new Date(li.at).toLocaleString('zh-TW')) + '　' + esc(li.text || '') + '</div>' : '');
    }).join('') + '</div>';
  }
  /* v1.9.0：原本「Drive 同步」分頁的內容（同步開關、同步密語、其他資料同步、立即同步與狀態）。改由「進階」分頁在資料保管未設定或已解鎖時才放進畫面 */
  function driveCardHtml() {
    return (has('drive') ? '' : '<p class="text-amber-400 text-xs">目前授權不含 Drive（完整），請到「連接」勾選 Drive 後重新連接；只用資料保管的話不需要。</p>') +
        '<p class="text-xs text-slate-400">與桌面版共用 Drive 內的 <b>' + SYNC_NAME + '</b>：任務與筆記雙向合併（較新者為準，含刪除）。桌面版的知識庫文件、資料夾、向量片段會原封保留，不會被手機覆蓋。</p>' +
        '<label class="flex items-center gap-2 text-xs"><input type="checkbox" id="ng-auto" ' + (syncOn() ? 'checked' : '') + ' onchange="localStorage.setItem(\'nova_gsync_enabled\',this.checked?\'1\':\'0\')"> 變更後自動同步（約 4 秒後）</label>' +
        '<label class="flex items-center gap-2 text-xs"><input type="checkbox" ' + (g('nova_gsync_kb', '1') !== '0' ? 'checked' : '') + ' onchange="localStorage.setItem(\'nova_gsync_kb\',this.checked?\'1\':\'0\')"> 同步知識庫（向量資料庫：文件／資料夾／片段；向量由收到端重算）</label>' +
        '<label class="flex items-center gap-2 text-xs"><input type="checkbox" ' + (g('nova_mem_sync_enabled', '1') !== '0' ? 'checked' : '') + ' onchange="localStorage.setItem(\'nova_mem_sync_enabled\',this.checked?\'1\':\'0\')"> 同步 AI 記憶（長期事實／對話摘要，檔案 NOVA_Memory_Sync.json，與桌面版共用）</label>' +
        passBlock() + dsBlock() +
        '<button class="' + BTN + 'ng-green" onclick="NovaGoogle.sync(true)">立即同步</button>' +
        '<div id="ng-mem-status" class="text-xs text-slate-400">' + esc(g('nova_gmem_status', '')) + '</div>' +
        '<div id="ng-sync-status" class="text-xs text-slate-400">' + esc(g('nova_gsync_status', g('nova_gsync_last', '尚未同步'))) + '</div>';
  }
  function render() {
    var m = D.getElementById('nova-google-modal'); if (!m || m.style.display === 'none') return;
    var tabs = [['main', '連接'], ['gmail', '✉️ Gmail'], ['docs', '📁 雲端硬碟'], ['adv', '🔐 進階']];   // v1.9.0：「Drive 同步」收進「進階」
    D.getElementById('ng-tabs').innerHTML = tabs.map(function (t) { return '<button onclick="NovaGoogle.tab(\'' + t[0] + '\')" class="ng-tab ' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('');
    var b = D.getElementById('ng-body'), c = cfg();
    if (tab === 'main') {
      var sel = scopesSel();
      b.innerHTML = '<div class="p-3 rounded-xl border ' + (connected() ? 'border-emerald-600/50 bg-emerald-900/20' : 'border-slate-700 bg-slate-900') + '">' + (connected() ? '✅ 已連接：' + esc(g('nova_google_email', '(帳號)')) + '<div class="text-[11px] mt-1 text-slate-400">目前實際拿到的授權：' + (grantedList().map(esc).join('、') || '（沒有記錄）') + '</div>' : '尚未連接 Google 帳號') + '</div>' +
        '<label class="block text-xs text-slate-400">Client ID（Web 應用程式類型）</label><input id="ng-cid" class="' + IN + '" value="' + esc(c.id) + '" placeholder="xxxx.apps.googleusercontent.com">' +
        '<label class="block text-xs text-slate-400">Client Secret</label><input id="ng-sec" type="password" class="' + IN + '" value="' + esc(c.secret) + '">' +
        '<label class="block text-xs text-slate-400">轉址 URI（需先登錄到該用戶端的「已授權的重新導向 URI」）</label><input id="ng-red" class="' + IN + '" value="' + esc(c.redir) + '">' +
        '<div class="flex flex-wrap gap-3 text-xs">' + ['drive', 'gmail', 'gmailmod', 'calendar', 'docs'].map(function (k) { return '<label class="flex items-center gap-1"><input type="checkbox" class="ng-sc" value="' + k + '"' + (sel.indexOf(k) !== -1 ? ' checked' : '') + '> ' + { drive: 'Drive（完整，才能讀到桌面版建立的同步檔）', gmail: 'Gmail 唯讀', gmailmod: 'Gmail 寫入（草稿／寄信／垃圾桶；含讀取）', calendar: '行事曆（讀／新增／修改／刪除事件）', docs: 'Docs' }[k] + '</label>'; }).join('') + '</div>' +
        '<div class="flex gap-2"><button class="' + BTN + 'ng-sky" onclick="NovaGoogle._saveCfg();NovaGoogle.connect()">連接 Google</button>' + (connected() ? '<button class="' + BTN + 'ng-gray" onclick="NovaGoogle.disconnect()">中斷連接</button>' : '') + '</div>' +
        '<details class="text-xs text-slate-400"><summary>授權後沒有自動跳回 App？</summary><p class="my-2">轉址頁會顯示一串網址；複製整串貼到下面按「完成連接」。</p><input id="ng-paste" class="' + IN + '" placeholder="貼上轉址後的完整網址或 code"><button class="' + BTN + 'ng-gray mt-2" onclick="NovaGoogle._paste()">完成連接</button></details>' +
        '<p class="text-[11px] text-slate-500">個人自用提示：OAuth 同意畫面若維持「測試中」，授權每 7 天會過期；切到「正式版」（不必送審）會出現未驗證警告但可繼續，授權不會過期。Gmail／Drive 完整權限屬 Google 的「受限範圍」。</p>';
    } else if (!connected() && tab !== 'adv' && tab !== 'drive') { b.innerHTML = '<p class="text-slate-400">請先到「連接」分頁完成 Google 授權。</p>'; }
    else if (tab === 'adv' || tab === 'drive') {   // v1.9.0：資料保管＋（解鎖後才有的）跨裝置同步設定
      var V = W.NovaVaultApp, hostEl = D.createElement('div'); b.textContent = ''; b.appendChild(hostEl);
      if (V && W.NovaVault) V.renderPanel(hostEl, { cardHtml: function () { return (!V.configured() || V.unlocked()) ? driveCardHtml() : ''; } });
      else hostEl.innerHTML = driveCardHtml();
    } else if (tab === 'gmail') {
      b.innerHTML = (has('gmail') ? '' : '<p class="text-amber-400 text-xs">目前授權不含 Gmail。</p>') +
        '<div class="flex gap-2"><input id="ng-gq" class="' + IN + '" placeholder="搜尋（Gmail 語法，例如 is:unread newer_than:2d）"><button class="' + BTN + 'ng-sky shrink-0" onclick="NovaGoogle._gmailLoad()">列出</button></div><div id="ng-gl" class="space-y-2"></div><div id="ng-gr" style="display:none"></div>';
      if (has('gmail')) _gmailLoad();
    } else if (tab === 'docs') {
      if (W.NovaGDrive) { W.NovaGDrive.render(b); return; }
      b.innerHTML = (has('docs') ? '' : '<p class="text-amber-400 text-xs">目前授權不含 Docs。</p>') +
        '<p class="text-xs text-slate-400">筆記 → Google 文件：到筆記中心，於下方選擇筆記。Google 文件 → 筆記：點下方文件。</p>' +
        '<div class="text-xs font-bold text-slate-300">匯出筆記為 Google 文件</div><div class="flex gap-2"><select id="ng-nsel" class="' + IN + '">' + appState.notes.slice(0, 80).map(function (n) { return '<option value="' + n.id + '">' + esc(n.title || '(無標題)') + '</option>'; }).join('') + '</select><button class="' + BTN + 'ng-green shrink-0" onclick="NovaGoogle._n2d()">匯出</button></div>' +
        '<div class="text-xs font-bold text-slate-300 mt-3">我的 Google 文件（最近 20 份）</div><div id="ng-dl" class="space-y-2 text-xs">載入中…</div>';
      if (has('docs') || has('drive')) docsList().then(function (fs) { var e = D.getElementById('ng-dl'); if (e) e.innerHTML = fs.map(function (f) { return '<div class="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg p-2"><span class="truncate mr-2">' + esc(f.name) + '</span><button class="' + BTN + 'ng-gray shrink-0" onclick="NovaGoogle._d2n(\'' + f.id + '\',this)">轉成筆記</button></div>'; }).join('') || '沒有文件'; }).catch(function (e) { var x = D.getElementById('ng-dl'); if (x) x.textContent = '讀取失敗：' + e.message; });
    }
  }
  async function _gmailLoad() {
    var l = D.getElementById('ng-gl'); if (!l) return; l.innerHTML = '<p class="text-slate-400 text-xs">載入中…</p>';
    try { var ms = await gmailList((D.getElementById('ng-gq') || {}).value || '', 15); l.innerHTML = ms.map(function (m) { var unread = (m.labelIds || []).indexOf('UNREAD') !== -1; return '<button class="w-full text-left bg-slate-900 border ' + (unread ? 'border-sky-600/60' : 'border-slate-800') + ' rounded-lg p-2" onclick="NovaGoogle._gmailOpen(\'' + m.id + '\')"><div class="text-xs text-slate-400 truncate">' + esc(hdr(m, 'From')) + '</div><div class="text-sm ' + (unread ? 'font-bold' : '') + ' truncate">' + esc(hdr(m, 'Subject') || '(無主旨)') + '</div><div class="text-[10px] text-slate-500">' + esc(hdr(m, 'Date')) + '</div></button>'; }).join('') || '<p class="text-slate-400 text-xs">沒有符合的信件</p>'; }
    catch (e) { l.innerHTML = '<p class="text-red-400 text-xs">讀取失敗：' + esc(e.message) + '</p>'; }
  }
  var curMail = null;
  async function _gmailOpen(id) {
    var r = D.getElementById('ng-gr'), l = D.getElementById('ng-gl'); if (!r) return; l.style.display = 'none'; r.style.display = 'block'; r.innerHTML = '<p class="text-xs text-slate-400">讀取中…</p>';
    try {
      curMail = await gmailRead(id); var mail = curMail, hasHtml = !!(mail.html && mail.html.trim()), showPlain = !hasHtml, imgOn = false;
      r.innerHTML = '<button class="text-xs text-sky-400 mb-2" onclick="NovaGoogle._gmailBack()">← 返回列表</button><div class="text-xs text-slate-400">' + esc(mail.from) + '<br>' + esc(mail.date) + '</div><div class="font-bold my-1">' + esc(mail.subject) + '</div>' +
        '<div class="flex flex-wrap gap-2 mb-2">' + (hasHtml ? '<button class="' + BTN + 'ng-gray" id="ng-mfmt">顯示純文字</button>' : '') + '</div><div id="ng-mimg"></div><div id="ng-mbody"></div>' +
        '<div class="flex gap-2 mt-2"><button class="' + BTN + 'ng-purple" onclick="NovaGoogle._gmailAI()">請 AI 摘要</button><button class="' + BTN + 'ng-gray" onclick="NovaGoogle._gmailNote()">存成筆記</button></div><div id="ng-ai" class="text-xs mt-2 whitespace-pre-wrap"></div>';
      var host = D.getElementById('ng-mbody'), bar = D.getElementById('ng-mimg'), fmt = D.getElementById('ng-mfmt');
      var paint = function () {
        bar.innerHTML = '';
        if (showPlain) { host.innerHTML = '<pre class="whitespace-pre-wrap text-xs bg-slate-900 border border-slate-800 rounded-lg p-2" style="max-height:none"></pre>'; host.firstChild.textContent = mail.body.slice(0, 20000) || '（這封信沒有可顯示的文字內容）'; return; }
        if (!imgOn && hasRemoteImg(mail.html)) { bar.innerHTML = '<div class="ng-imgbar text-xs flex items-center gap-2 mb-2 p-2 rounded-lg border border-slate-800"><span style="flex:1">🖼 為保護隱私，遠端圖片已先封鎖。</span><button class="' + BTN + 'ng-sky" id="ng-mshow">顯示圖片</button></div>'; D.getElementById('ng-mshow').onclick = function () { imgOn = true; paint(); }; }
        mountMailFrame(host, mail.html, imgOn);
      };
      if (hasHtml) { host.innerHTML = '<p class="text-xs text-slate-400">載入內嵌圖片…</p>'; await resolveCid(mail); }
      paint();
      if (fmt) fmt.onclick = function () { showPlain = !showPlain; fmt.textContent = showPlain ? '顯示 HTML 版' : '顯示純文字'; paint(); };
    }
    catch (e) { r.innerHTML = '<p class="text-red-400 text-xs">讀取失敗：' + esc(e.message) + '</p>'; }
  }
  function _gmailBack() { D.getElementById('ng-gr').style.display = 'none'; D.getElementById('ng-gl').style.display = 'block'; }
  async function _gmailAI() {
    var o = D.getElementById('ng-ai'); if (!curMail || !o) return; o.textContent = 'AI 摘要中…';
    try { var res = await W.fetchAIResponse('請用繁體中文摘要下面這封信（重點、需要我做的事、期限）：\n\n寄件者：' + curMail.from + '\n主旨：' + curMail.subject + '\n\n' + curMail.body.slice(0, 12000), appState.currentModel, { enableSearch: false }); o.textContent = typeof res === 'string' ? res : (res.text || '(無回應)'); }
    catch (e) { o.textContent = '摘要失敗：' + e.message; }
  }
  function _gmailNote() { if (!curMail) return; var n = { id: Date.now(), title: '信件：' + (curMail.subject || '(無主旨)'), content: '寄件者：' + curMail.from + '\n日期：' + curMail.date + '\n\n' + curMail.body, isHtml: false, date: new Date().toLocaleString(), type: 'text', images: [], folder: '未分類' }; appState.notes.unshift(n); W.saveToDB('notes', n); try { W.renderNotes(); } catch (e) {} toast('✅ 已存成筆記'); }
  async function _n2d() { var sel = D.getElementById('ng-nsel'); if (!sel) return; toast('⏳ 匯出中…'); try { var u = await noteToDoc(sel.value); toast('✅ 已建立 Google 文件'); if (u) W.open(u, '_system'); } catch (e) { toast('❌ 匯出失敗：' + e.message, 5000); } }
  async function _d2n(id, btn) { if (btn) btn.disabled = true; try { var n = await docToNote(id); toast('✅ 已轉成筆記「' + n.title + '」'); } catch (e) { toast('❌ ' + e.message, 5000); if (btn) btn.disabled = false; } }
  function _saveCfg() {
    var v = function (id) { var e = D.getElementById(id); return e ? e.value.trim() : ''; };
    s('nova_key_google_client_id', v('ng-cid')); s('nova_key_google_client_secret', v('ng-sec')); s('nova_google_redirect', v('ng-red') || DEFAULT_REDIR);
    try { if (W.appState && appState.keys) { appState.keys.google_client_id = v('ng-cid'); appState.keys.google_client_secret = v('ng-sec'); } } catch (e) {}
    var sel = []; D.querySelectorAll('.ng-sc').forEach(function (x) { if (x.checked) sel.push(x.value); }); s('nova_google_scopes', JSON.stringify(sel));
  }
  function _paste() { var e = D.getElementById('ng-paste'); if (!e || !e.value.trim()) return; var v = e.value.trim(); handleRedirect(/^https?:|^nova120:|\?/.test(v) ? v : ('?code=' + encodeURIComponent(v))); }
  function open(t) { ensureModal(); if (t) tab = t; var m = D.getElementById('nova-google-modal'); m.style.display = 'flex'; render(); }
  function close() { var m = D.getElementById('nova-google-modal'); if (m) m.style.display = 'none'; }
  W.NovaGoogle = { _raw: api, _token: accessToken, _has: has, _connected: connected, _drive: { find: async function (n) { return await findByName(n); }, read: readJsonFile, write: writeNamed, trash: trashFile }, schedule: schedule, open: open, close: close, tab: function (t) { tab = t; render(); }, connect: connect, disconnect: disconnect, sync: syncNow, isConnected: connected, api: apiJson,
    gmailList: gmailList, gmailRead: gmailRead, gmailDraft: gmailDraft, gmailSend: gmailSend, gmailTrash: gmailTrash, calendarList: calendarList, calendarGet: calendarGet, calendarCreate: calendarCreate, calendarUpdate: calendarUpdate, calendarDelete: calendarDelete, docsWrite: docsWrite, grantedList: grantedList, _buildRaw: buildRaw, noteToDoc: noteToDoc, docToNote: docToNote, handleRedirect: handleRedirect,
    _saveCfg: _saveCfg, _paste: _paste, _gmailLoad: _gmailLoad, _gmailOpen: _gmailOpen, _gmailBack: _gmailBack, _gmailAI: _gmailAI, _gmailNote: _gmailNote, _n2d: _n2d, _d2n: _d2n, _passSet: _passSet, _passClear: _passClear, VERSION: '1.9.3' };

  /* 入口：+選單按鈕、設定頁按鈕、深度連結 */
  function addEntries() {
    var grid = D.getElementById('plus-menu'); if (grid && !D.getElementById('nv-google-btn')) {
      var ref = grid.querySelector('button.nv-pm'); if (ref && ref.parentNode) {
        var b = D.createElement('button'); b.id = 'nv-google-btn'; b.className = 'nv-pm flex flex-col items-center justify-center gap-2 p-2 rounded-xl bg-slate-800 border border-sky-500/50 hover:bg-slate-700 text-sky-400 transition-colors active:scale-95'; b.style.setProperty('--pc', '#38bdf8');
        b.innerHTML = '<i class="ph-bold ph-google-logo text-xl"></i><span class="text-[10px] font-bold whitespace-nowrap">Google</span>'; b.onclick = function () { try { W.togglePlusMenu(); } catch (e) {} open('main'); };
        ref.parentNode.appendChild(b);
      }
    }
    var drv = D.getElementById('key-drive-url'); if (drv && !D.getElementById('ng-settings-btn')) {
      var holder = drv.parentNode; var sb = D.createElement('div'); sb.id = 'ng-settings-btn'; sb.className = 'mt-2';
      sb.innerHTML = '<button type="button" onclick="NovaGoogle.open(\'main\')"><i class="ph-bold ph-google-logo"></i> Google 整合（Gmail／Docs／雲端硬碟）</button>'; holder.parentNode.insertBefore(sb, holder.nextSibling);
    }
  }
  function boot() {
    addEntries(); setInterval(addEntries, 3000);
    try { var A = W.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App; if (A && A.addListener) A.addListener('appUrlOpen', function (e) { if (e && e.url && /^nova120:\/\/oauth/.test(e.url)) { try { var B = Capacitor.Plugins.Browser; if (B && B.close) B.close(); } catch (x) {} open('main'); handleRedirect(e.url); } }); } catch (e) {}
    if (connected() && canSync() && syncOn()) setTimeout(function () { syncNow(false); }, 6000);
    D.addEventListener('visibilitychange', function () { if (!D.hidden && connected() && canSync() && syncOn()) syncNow(false); });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
