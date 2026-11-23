/* nova-vault.js — v1.1.0 (2026-11-24)
 * 手機版「資料保管」：跨裝置同步檔加密後放進 Google Drive 的隱藏資料夾（appDataFolder）。對標桌面 nova_vault.py v1.0.0＋nova-vault-ui.js v1.0.0，
 *   加解密格式與桌面完全相同（nova-vault-core.js＝桌面 tools/vault/nova-vault.js 原檔，兩邊的測試向量互相驗證過）。
 * 做什麼：
 *   ① 攔截 nova-google.js 的 Drive 同步讀寫：NOVA_Sync_Bundle.json 與 NOVA_*_Sync.json（記憶、研發、Insight、生圖、Bot、金鑰、draw.io…）
 *      在這台設定了資料保管之後，改成加密讀寫隱藏資料夾；各個同步模組（nova-memsync.js／nova-datasync.js…）不用改，因為 NovaGoogle._drive 的回應形狀不變。
 *      還沒解鎖 → 丟出「資料保管尚未解鎖」（_novaSkip＝true，datasync 當成略過），這次不同步；舊的明文檔 id 一律不讀不寫。
 *   ② 「Google 整合 → 🔐 進階」分頁：建立／加入／解鎖／鎖定／更改暗碼／顯示救援碼／雲端檔案清單／把舊明文檔加密搬入／重設加密／移除這台設定。
 *      跨裝置同步的設定卡片只在「還沒設定資料保管」或「已解鎖」時才放進畫面（由 nova-google.js 傳 cardHtml 進來）。
 *   ③ （v1.1.0 起）開 App 不再跳解鎖視窗，預設鎖定＝不同步；要同步就連點頂列左上的 ∞ 三下輸入暗碼，或到「Google 整合 → 🔐 進階」解鎖。
 * 原則：暗碼與救援碼不存進 localStorage、不進 console；本機只存「用暗碼加密過的金庫檔」(nova_vault_loc)，解開後的金鑰只在記憶體，鎖定或關 App 就消失。
 *   localStorage 鍵：nova_vault_loc（本機金庫檔）、nova_vault_ids（隱藏資料夾檔案 id → 邏輯檔名）、nova_vault_fail（暗碼輸錯計數）。名稱避開 sync 字樣。
 * 不做：圖片（仍在「NOVA 圖片」資料夾）；永久刪除舊明文檔（請在電腦版做，避免手機誤刪）；QR 掃描只在 WebView 有 BarcodeDetector 時才出現（沒有就用貼上／輸入救援碼）。
 * 依賴：nova-vault-core.js（window.NovaVault）、nova-google.js（NovaGoogle._raw／_has／_connected）。
 * 對外：window.NovaVaultApp = { version, configured, unlocked, blocked, state, handles, find, read, write, trash, renderPanel, openUnlock, lockNow, glow }
 * 版本紀錄
 *   v1.1.0 2026-11-24  App v2.6.158：隱藏式解鎖（對標桌面 nova-vault-ui.js v1.1.0；只改這個檔＋nova-google.js v1.9.1，僅 www，不需重新打包原生）：
 *                      ① 開 App 不再跳出「🔒 NOVA 資料保管」解鎖視窗：一開預設就是鎖定（不同步）。解鎖後維持到 App 被關掉（金鑰只在記憶體）。
 *                      ② 頂列左上的 ∞（#nv-top-logo，原本是沒有功能的圖示）連點三下（每兩下間隔 ≤ 400ms）：
 *                         鎖定中 → 在 ∞ 下方跳出只有一格暗碼的小輸入框（鍵盤的 Enter／前往＝解鎖，點框外面關閉；暗碼錯誤只讓框變紅、輕晃，不跳訊息）；
 *                         已解鎖 → 立刻鎖定。沒設定資料保管時三連擊不做任何事。手機的 ∞ 原本沒有點擊功能，所以單擊不需要像桌面延遲 0.4 秒。
 *                         跟桌面不同：手機鍵盤彈出會觸發 resize，所以小輸入框不會因為 resize 關閉。
 *                      ③ 已解鎖時 ∞ 中央出現微微的黃色光暈（放射漸層圓點，墊在圖示底下，0.6 秒淡入淡出；白晝模式略強）。鎖定或沒設定時沒有光暈。
 *                      ④ 兩種模式切換一律不跳提示：拿掉「🔓 資料保管已解鎖」「🔒 已鎖定，同步暫停」「🔐 已加入保管庫並解鎖」「已解鎖（目前連不上 Google…）」
 *                         等 toast；鎖定時觸發同步也改成靜默略過（nova-google.js v1.9.1）。進階分頁裡的錯誤訊息（例如暗碼不對）照舊顯示。
 *                      【已知限制】Android 系統在背景把 App 回收後，記憶體裡的金鑰會消失、回到鎖定（光暈跟著消失），需再解鎖一次；刻意不把暗碼存起來自動重解。
 *   v1.0.1 2026-11-22  App v2.6.157（同版補丁）：進階分頁鎖定時的提示文字精簡為「🔒 資料保管已鎖定」（原本後面還有「跨裝置同步暫停中，解鎖後才會出現同步設定。」）；其他不變。
 *   v1.0.0 2026-11-22  App v2.6.157：新檔。誠實聲明：加解密在 node（WebCrypto）與桌面 Python 互相驗證過；Drive 隱藏資料夾的 REST 呼叫、解鎖視窗、進階分頁只在沙盒用模擬的 Drive 與 jsdom 驗證，
 *                      沒有連過真實 Google，也沒在真機實測（含 PBKDF2 60 萬次在手機上的耗時、QR 掃描），需真機確認。
 */
(function () {
  'use strict';
  var W = window, D = document, LS = W.localStorage;
  var VERSION = '1.1.0', MIN_PASS = 10, K_LOC = 'nova_vault_loc', K_IDS = 'nova_vault_ids', K_FAIL = 'nova_vault_fail';
  var API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  var key = null, flags = { need_new_pass: false, need_rejoin: false }, hint = {}, ids = loadIds(), modal = null;

  function C() { if (!W.NovaVault) throw new Error('nova-vault-core.js 沒有載入'); return W.NovaVault; }
  function toast(t, ms) { try { W.showToast(t, ms); } catch (e) { /* */ } }
  function enc(x) { return encodeURIComponent(x); }
  function loadIds() { try { return JSON.parse(LS.getItem(K_IDS) || '{}') || {}; } catch (e) { return {}; } }
  function saveIds() { try { LS.setItem(K_IDS, JSON.stringify(ids)); } catch (e) { /* */ } }
  function rememberId(id, logical) { if (id && ids[id] !== logical) { ids[id] = logical; saveIds(); } }
  function verr(msg, code, status) { var e = new Error(msg); e.code = code || ''; e.status = status || 0; return e; }
  function lockedErr(msg, code) { var e = verr(msg, code || 'locked', 423); e.vaultLocked = true; e._novaSkip = true; return e; }

  /* ── 狀態 ── */
  function localDoc() { try { var d = JSON.parse(LS.getItem(K_LOC) || 'null'); return d && d.fmt === 'nova-vault-local' ? d : null; } catch (e) { return null; } }
  function configured() { return !!localDoc(); }
  function unlocked() { return !!key && !flags.need_new_pass && !flags.need_rejoin; }
  function blocked() { return configured() && !unlocked(); }   // 已設定但沒解鎖：同步要暫停
  function needUnlocked() {
    if (!key) throw lockedErr('資料保管尚未解鎖，這次不同步');
    if (flags.need_rejoin) throw lockedErr('加密已在其他裝置重設過，請用新的救援碼重新加入', 'need_rejoin');
    if (flags.need_new_pass) throw lockedErr('暗碼已在其他裝置改過，請輸入新暗碼', 'need_new_pass');
  }
  function state() { return { configured: configured(), unlocked: unlocked(), need_new_pass: flags.need_new_pass, need_rejoin: flags.need_rejoin }; }
  function throttle() {
    var f; try { f = JSON.parse(LS.getItem(K_FAIL) || '{}') || {}; } catch (e) { f = {}; }
    if (f.until && Date.now() < f.until) throw verr('暗碼輸錯太多次，請 ' + Math.ceil((f.until - Date.now()) / 1000) + ' 秒後再試', 'throttled', 429);
  }
  function badPass() {
    var f; try { f = JSON.parse(LS.getItem(K_FAIL) || '{}') || {}; } catch (e) { f = {}; }
    f.n = (f.n || 0) + 1; if (f.n >= 3) f.until = Date.now() + Math.min(300, Math.pow(2, f.n - 2)) * 1000;
    try { LS.setItem(K_FAIL, JSON.stringify(f)); } catch (e) { /* */ }
  }
  function goodPass() { try { LS.removeItem(K_FAIL); } catch (e) { /* */ } }
  function checkPassRule(p) { if (typeof p !== 'string' || p.length < MIN_PASS) throw verr('暗碼至少要 ' + MIN_PASS + ' 個字元（建議用 4 個以上不相關的詞，或 12 碼以上）', 'weak', 400); }
  async function saveLocal(pass, k) { LS.setItem(K_LOC, JSON.stringify(await C().makeLocal(pass, k))); }

  /* ── Drive 隱藏資料夾（走 NovaGoogle 的已授權請求） ── */
  function raw(url, opts) { var G = W.NovaGoogle; if (!G || !G._raw) throw verr('Google 整合還沒載入', 'no_google', 0); return G._raw(url, opts || {}); }
  async function jfetch(url, opts) {
    var r = await raw(url, opts), t = await r.text(), j; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { raw: t }; }
    if (!r.ok) { var er = verr((j.error && (j.error.message || j.error)) || ('HTTP ' + r.status), 'http', r.status); throw er; }
    return j;
  }
  function requireDrive() {
    var G = W.NovaGoogle;
    if (!G || !G._connected || !G._connected()) throw verr('還沒連接 Google 帳號', 'no_google', 401);
    if (!G._has || !G._has('appdata')) throw verr('Google 授權還沒包含「隱藏資料夾」權限，請到「連接」分頁中斷連接後重新連接 Google 一次', 'need_scope', 403);
  }
  async function listAppdata(name) {
    var q = name ? "name='" + name + "' and trashed=false" : 'trashed=false', out = [], tok = '';
    do {
      var j = await jfetch(API + '?spaces=appDataFolder&q=' + enc(q) + '&fields=' + enc('nextPageToken,files(id,name,modifiedTime,size)') + '&pageSize=100' + (tok ? '&pageToken=' + enc(tok) : ''));
      out = out.concat(j.files || []); tok = j.nextPageToken || '';
    } while (tok);
    return out;
  }
  async function listPlain(name) { var j = await jfetch(API + '?q=' + enc("name='" + name + "' and trashed=false") + '&fields=' + enc('files(id,name,modifiedTime,size)') + '&pageSize=10'); return j.files || []; }
  async function readText(id) { var r = await raw(API + '/' + id + '?alt=media'); if (!r.ok) throw verr('讀取 Drive 檔案失敗 HTTP ' + r.status, 'http', r.status); return await r.text(); }
  async function createAppdata(name, text) {
    var bd = 'nova' + Math.random().toString(36).slice(2, 10), meta = JSON.stringify({ name: name, parents: ['appDataFolder'], mimeType: 'application/json' });
    var multi = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + bd + '\r\nContent-Type: application/json\r\n\r\n' + text + '\r\n--' + bd + '--';
    var j = await jfetch(UP + '?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: multi });
    return j.id;
  }
  async function updateFile(id, text) { var r = await raw(UP + '/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: text }); if (!r.ok) throw verr('寫入 Drive 檔案失敗 HTTP ' + r.status, 'http', r.status); return id; }
  async function deletePermanent(id) { var r = await raw(API + '/' + id, { method: 'DELETE' }); if (!r.ok && r.status !== 404) throw verr('刪除失敗 HTTP ' + r.status, 'http', r.status); }
  function byTime(a, b) { return String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')); }

  async function readKeyring() {
    var fs = await listAppdata(C().KEYRING_NAME); if (!fs.length) return { kr: null, id: null };
    fs.sort(byTime); var f = fs[fs.length - 1];
    try { return { kr: JSON.parse(await readText(f.id)), id: f.id }; } catch (e) { throw verr('雲端的金鑰檔讀不到或已損毀', 'keyring_broken', 502); }
  }

  /* ── 公開動作 ── */
  async function create(pass) {
    checkPassRule(pass); if (configured()) throw verr('這台已經設定過資料保管', 'exists', 409); requireDrive();
    var ex = await readKeyring(); if (ex.kr) throw verr('雲端已經有保管庫（另一台裝置建立的），請改用「加入既有保管庫」', 'keyring_exists', 409);
    var k = C().newKey();
    await createAppdata(C().KEYRING_NAME, JSON.stringify(await C().makeKeyring(pass, k)));
    await saveLocal(pass, k); key = k; flags = { need_new_pass: false, need_rejoin: false };
    return await C().recoveryCode(k.sk);
  }
  async function join(code, pass) {
    throttle(); var sk = await C().parseRecoveryCode(code); requireDrive();
    var r = await readKeyring(); if (!r.kr) throw verr('雲端還沒有保管庫，請在第一台裝置先建立', 'no_keyring', 404);
    var dek = await C().unwrapKeyring(r.kr, pass, sk);
    if (!dek) { badPass(); throw verr('救援碼或暗碼不對', 'bad_secret', 403); }
    goodPass(); var k = { sk: sk, dek: dek, kid: r.kr.kid, rev: parseInt(r.kr.rev || 1, 10) };
    await saveLocal(pass, k); key = k; flags = { need_new_pass: false, need_rejoin: false };
    return true;
  }
  async function unlock(pass, newPass) {
    throttle(); var doc = localDoc(); if (!doc) throw verr('這台還沒設定資料保管', 'not_configured', 404);
    var k = await C().openLocal(doc, pass);
    if (!k) { badPass(); throw verr('暗碼不對。如果剛在其他裝置改過暗碼，請輸入「舊暗碼」，接著會請你輸入新暗碼', 'bad_pass', 403); }
    goodPass(); key = k; flags = { need_new_pass: false, need_rejoin: false };
    var r; try { requireDrive(); r = await readKeyring(); } catch (e) { return { online: false }; }
    if (!r.kr) return { online: true, note: '雲端沒有金鑰檔（可能被刪除），請到電腦版確認' };
    if (r.kr.kid !== k.kid) { flags.need_rejoin = true; return { online: true, need_rejoin: true }; }
    if (parseInt(r.kr.rev || 1, 10) !== k.rev || !(await C().unwrapKeyring(r.kr, pass, k.sk))) {
      if (!newPass) { flags.need_new_pass = true; return { online: true, need_new_pass: true }; }
      var dek = await C().unwrapKeyring(r.kr, newPass, k.sk);
      if (!dek) { flags.need_new_pass = true; badPass(); throw verr('新暗碼不對', 'bad_new_pass', 403); }
      k.rev = parseInt(r.kr.rev || 1, 10); k.dek = dek; await saveLocal(newPass, k); key = k;
    }
    return { online: true };
  }
  function lock() { key = null; flags = { need_new_pass: false, need_rejoin: false }; glow(); }
  async function verifyPass(pass) { throttle(); var k = await C().openLocal(localDoc(), pass); if (!k) { badPass(); throw verr('暗碼不對', 'bad_pass', 403); } goodPass(); return k; }
  async function recovery(pass) { return await C().recoveryCode((await verifyPass(pass)).sk); }
  async function changePass(oldPass, newPass) {
    if (!unlocked()) throw lockedErr('請先解鎖'); checkPassRule(newPass); await verifyPass(oldPass); requireDrive();
    var k = { sk: key.sk, dek: key.dek, kid: key.kid, rev: key.rev + 1 }, doc = await C().makeKeyring(newPass, k), fs = await listAppdata(C().KEYRING_NAME);
    if (fs.length) { fs.sort(byTime); await updateFile(fs[fs.length - 1].id, JSON.stringify(doc)); for (var i = 0; i < fs.length - 1; i++) { try { await deletePermanent(fs[i].id); } catch (e) { /* */ } } }
    else await createAppdata(C().KEYRING_NAME, JSON.stringify(doc));
    await saveLocal(newPass, k); key = k; return true;
  }
  async function reset(newPass) {
    checkPassRule(newPass); requireDrive();
    var fs = await listAppdata(); for (var i = 0; i < fs.length; i++) { try { await deletePermanent(fs[i].id); } catch (e) { /* */ } }
    ids = {}; saveIds();
    var k = C().newKey(); await createAppdata(C().KEYRING_NAME, JSON.stringify(await C().makeKeyring(newPass, k)));
    await saveLocal(newPass, k); key = k; flags = { need_new_pass: false, need_rejoin: false };
    return await C().recoveryCode(k.sk);
  }
  function forgetLocal() { key = null; flags = { need_new_pass: false, need_rejoin: false }; try { LS.removeItem(K_LOC); LS.removeItem(K_IDS); } catch (e) { /* */ } ids = {}; glow(); }
  async function files() {
    needUnlocked(); var fs = await listAppdata(), fixed = C().FIXED_NAMES, rev = {}; Object.keys(fixed).forEach(function (n) { rev[fixed[n]] = n; });
    return fs.map(function (f) { return { name: f.name, purpose: f.name === C().KEYRING_NAME ? '金鑰檔' : (rev[f.name] || ids[f.id] || hint[f.name] || '其他同步檔'), size: f.size, modified: f.modifiedTime }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  }

  /* ── 同步檔讀寫（給 nova-google.js 的 Drive 函式呼叫；回傳形狀跟原本一樣） ── */
  function handles(name) { return configured() && C().isSyncName(name); }
  async function find(name) {
    needUnlocked(); var an = await C().appdataName(name); hint[an] = name;
    var fs = await listAppdata(an); fs.sort(byTime);
    return fs.map(function (f) { rememberId(f.id, name); return { id: f.id, name: name, modifiedTime: f.modifiedTime }; });
  }
  async function read(id, soft) {
    needUnlocked(); var logical = ids[id];
    if (!logical) { var e = verr('這是舊的明文同步檔（資料保管啟用後不再讀寫）；請再同步一次讓 NOVA 改用加密版本', 'plain_id', 409); e._novaSkip = true; throw e; }
    var r = await raw(API + '/' + id + '?alt=media'), tx = await r.text();
    if (!r.ok) { if (soft && r.status === 404) return null; throw verr('讀取 Drive 檔案失敗 HTTP ' + r.status, 'http', r.status); }
    if (!tx.trim()) return null;
    var plain;
    try { plain = await C().decryptData(key.dek, key.kid, logical, tx); }
    catch (e2) { if (e2 && e2.code === 'need_rejoin') flags.need_rejoin = true; throw e2; }
    try { return JSON.parse(plain); } catch (e3) { throw verr('Drive 上的同步檔不是合法 JSON，為避免覆蓋，這次中止', 'bad_json', 422); }
  }
  async function write(id, name, obj) {
    needUnlocked(); var an = await C().appdataName(name), text = await C().encryptData(key.dek, key.kid, name, JSON.stringify(obj)), target = (id && ids[id] === name) ? id : null;
    if (!target) { var fs = await listAppdata(an); if (fs.length) { fs.sort(byTime); target = fs[fs.length - 1].id; } }
    if (target) {
      try { await updateFile(target, text); }
      catch (e) { if (e && e.status === 404) { delete ids[target]; saveIds(); target = null; } else throw e; }
    }
    if (!target) target = await createAppdata(an, text);
    rememberId(target, name); return target;
  }
  async function trash(id) { if (!ids[id]) return; needUnlocked(); await deletePermanent(id); delete ids[id]; saveIds(); }

  async function migrate() {
    needUnlocked(); requireDrive(); var report = [], names = Object.keys(C().FIXED_NAMES);
    for (var i = 0; i < names.length; i++) {
      var logical = names[i], an = await C().appdataName(logical);
      if ((await listAppdata(an)).length) { report.push({ name: logical, result: '已存在，略過' }); continue; }
      var plains = await listPlain(logical);
      if (!plains.length) { report.push({ name: logical, result: '沒有舊檔' }); continue; }
      if (plains.length > 1) throw verr('「' + logical + '」在雲端有 ' + plains.length + ' 份重複檔案；請先到電腦版或 Drive 處理掉多的那份', 'dup', 409);
      var text = await readText(plains[0].id), obj; try { obj = JSON.parse(text); } catch (e) { throw verr('「' + logical + '」內容不是完整的 JSON，先不搬移', 'bad_json', 422); }
      await write(null, logical, obj); report.push({ name: logical, result: '已加密搬入（' + Math.max(1, Math.round(text.length / 1024)) + ' KB）' });
    }
    return report;
  }

  /* ── 介面 ── */
  function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
  function hintP(t, cls) { return el('p', 'text-xs ' + (cls || 'text-slate-400'), t); }
  function pw(ph) { var i = el('input', 'ng-in'); i.type = 'password'; i.placeholder = ph; i.autocomplete = 'off'; i.setAttribute('spellcheck', 'false'); return i; }
  function txt(ph) { var i = el('input', 'ng-in'); i.type = 'text'; i.placeholder = ph; i.autocomplete = 'off'; i.setAttribute('spellcheck', 'false'); i.setAttribute('autocapitalize', 'characters'); return i; }
  function btn(label, color, fn) {
    var b = el('button', 'ng-btn ng-' + (color || 'gray'), label); b.type = 'button';
    b.addEventListener('click', async function () { if (b.disabled) return; b.disabled = true; try { await fn(b); } catch (e) { toast('❌ ' + (e && e.message || e), 7000); } finally { b.disabled = false; glow(); } });
    return b;
  }
  function rowOf() { var d = el('div', 'flex gap-2 flex-wrap items-center'); for (var i = 0; i < arguments.length; i++) if (arguments[i]) d.appendChild(arguments[i]); return d; }
  function codeBox(code) {
    var box = el('div', 'p-3 rounded-xl border border-slate-700 space-y-2');
    box.appendChild(el('div', 'text-sm font-bold', '救援碼'));
    var c = el('div', '', code); c.style.cssText = 'font-family:ui-monospace,monospace;font-size:14px;word-break:break-all;user-select:all;'; box.appendChild(c);
    box.appendChild(rowOf(btn('複製', 'sky', async function () { await navigator.clipboard.writeText(code); toast('已複製（貼到安全的地方後記得清掉剪貼簿）'); })));
    box.appendChild(hintP('救援碼＋暗碼＝打開保管庫的兩把鑰匙。換手機、重裝 App 或加入其他裝置都要用到。請抄在紙上或存在密碼管理器，不要跟暗碼放在一起。', 'text-amber-400'));
    return box;
  }
  function scanSupported() { return !!(W.BarcodeDetector && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  async function scanQr(into) {
    var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }), v = el('video'); v.setAttribute('playsinline', ''); v.muted = true; v.srcObject = stream; v.style.cssText = 'width:100%;border-radius:8px;';
    var holder = into.parentNode; holder.insertBefore(v, into.nextSibling); await v.play();
    var det = new W.BarcodeDetector({ formats: ['qr_code'] }), stop = false, t0 = Date.now();
    function done() { stop = true; try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* */ } if (v.parentNode) v.parentNode.removeChild(v); }
    var cancel = btn('取消掃描', 'gray', function () { done(); if (cancel.parentNode) cancel.parentNode.removeChild(cancel); }); holder.insertBefore(cancel, v.nextSibling);
    (async function loop() {
      while (!stop && Date.now() - t0 < 60000) {
        try { var r = await det.detect(v); if (r && r.length && r[0].rawValue) { into.value = r[0].rawValue; done(); if (cancel.parentNode) cancel.parentNode.removeChild(cancel); toast('已讀到救援碼，請輸入暗碼後按「加入」'); return; } } catch (e) { /* */ }
        await new Promise(function (res) { setTimeout(res, 250); });
      }
      done(); if (cancel.parentNode) cancel.parentNode.removeChild(cancel);
    })();
  }

  function unlockForm(done) {
    var box = el('div', 'space-y-2'), st = state(), mode = st.need_rejoin ? 'rejoin' : (st.need_new_pass ? 'newpass' : ''), p = pw('暗碼'), extra = el('div', 'space-y-2'), np = null, code = null;
    box.appendChild(p); box.appendChild(extra);
    function draw() {
      extra.textContent = '';
      if (mode === 'newpass') { extra.appendChild(hintP('暗碼在其他裝置改過：上面輸入這台「舊的」暗碼，這裡輸入「新的」暗碼。', 'text-amber-400')); np = pw('新暗碼'); extra.appendChild(np); }
      else if (mode === 'rejoin') { extra.appendChild(hintP('保管庫在其他裝置重設過：請輸入新的救援碼與暗碼重新加入。', 'text-amber-400')); code = txt('新的救援碼（NV1- 開頭）'); extra.appendChild(code); }
    }
    draw();
    var ub = btn('解鎖', 'sky', async function () {
      if (mode === 'rejoin') await join(code.value, p.value);
      else {
        var r = await unlock(p.value, np ? np.value : null);
        if (r.need_new_pass) { mode = 'newpass'; draw(); throw new Error('暗碼在其他裝置改過，請再輸入新暗碼'); }
        if (r.need_rejoin) { mode = 'rejoin'; draw(); throw new Error('需要重新加入（保管庫在其他裝置重設過）'); }
      }
      p.value = ''; if (np) np.value = ''; if (code) code.value = '';
      glow(); afterUnlock(); if (done) done();   // v1.1.0：不跳提示
    });
    p.addEventListener('keydown', function (e) { if (e.key === 'Enter') ub.click(); });
    box.appendChild(rowOf(ub)); return box;
  }
  function afterUnlock() { try { if (W.NovaGoogle && W.NovaGoogle.sync && LS.getItem('nova_gsync_enabled') === '1') W.NovaGoogle.sync(false); } catch (e) { /* */ } }

  /* ── ★ v1.1.0：頂列左上 ∞ 的黃色光暈（已解鎖＝可同步） ── */
  var LOGO_ID = 'nv-top-logo';
  function logoBox() {
    var b = D.getElementById(LOGO_ID); if (b) return b;
    var i = D.querySelector('#nova-mobile-topbar i.ph-infinity') || D.querySelector('main > .md\\:hidden.flex.items-center.justify-between i.ph-infinity');
    if (!i || !i.parentNode) return null;
    b = i.parentNode; b.id = LOGO_ID; b.style.position = 'relative'; b.style.userSelect = 'none'; b.style.webkitUserSelect = 'none'; b.style.webkitTapHighlightColor = 'transparent';
    i.style.position = 'relative'; i.style.zIndex = '1';
    return b;
  }
  function glowEl() {
    var b = logoBox(); if (!b) return null;
    var c = b.querySelector('.nv-vglow'); if (c) return c;
    c = D.createElement('span'); c.className = 'nv-vglow'; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;pointer-events:none;z-index:0;opacity:0;transition:opacity .6s ease;' +
      'background:radial-gradient(circle,rgba(254,240,138,.95) 0%,rgba(250,204,21,.4) 45%,rgba(250,204,21,0) 100%);';
    b.insertBefore(c, b.firstChild);   // 墊在 ∞ 圖示底下
    return c;
  }
  function glow() {
    try {
      var c = glowEl(); if (!c) return;
      var light = D.documentElement.classList.contains('theme-light');
      c.style.opacity = (configured() && unlocked()) ? (light ? '0.85' : '0.6') : '0';
    } catch (e) { /* */ }
  }

  /* ── ★ v1.1.0：∞ 下方的小暗碼框（取代原本開 App 時的解鎖視窗；沒有標題、沒有說明文字） ── */
  var modalOff = null;
  function closeUnlock() {
    if (modalOff) { modalOff(); modalOff = null; }
    if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
    modal = null;
  }
  function shake(i) {
    i.style.borderColor = '#ef4444';
    try { i.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 260 }); } catch (e) { /* */ }
  }
  function openUnlock() {
    if (modal || !blocked()) return;
    var b = logoBox(), r = b ? b.getBoundingClientRect() : { left: 12, bottom: 44 };
    var IN = 'display:block;width:100%;box-sizing:border-box;padding:9px 10px;border-radius:8px;border:1px solid var(--nv-border,#334155);background:var(--nv-bg,#0f172a);color:var(--nv-text,#e2e8f0);font-size:15px;outline:none;';
    modal = el('div'); modal.id = 'nv-vault-mini';
    modal.style.cssText = 'position:fixed;z-index:100010;width:220px;max-width:calc(100vw - 16px);padding:8px;border-radius:10px;display:flex;flex-direction:column;gap:6px;' +
      'background:var(--nv-card,#1e293b);border:1px solid var(--nv-border,#334155);box-shadow:0 8px 24px rgba(0,0,0,.35);' +
      'left:' + Math.max(8, Math.round(r.left)) + 'px;top:' + Math.round(r.bottom + 6) + 'px;';
    function inp(type, ph, ac) { var i = el('input'); i.type = type; i.placeholder = ph; i.autocomplete = ac; i.setAttribute('spellcheck', 'false'); i.setAttribute('enterkeyhint', 'go'); i.style.cssText = IN; return i; }
    var p = inp('password', '暗碼', 'current-password'); modal.appendChild(p);
    var st = state(), mode = st.need_rejoin ? 'rejoin' : (st.need_new_pass ? 'newpass' : ''), np = null, code = null, busy = false;
    function drawExtra() {   // 其他裝置改過暗碼／重設過加密時，多一格（只有 placeholder）
      if (mode === 'newpass' && !np) { np = inp('password', '新暗碼', 'new-password'); hook(np); modal.appendChild(np); }
      if (mode === 'rejoin' && !code) { code = inp('text', '新的救援碼', 'off'); code.setAttribute('autocapitalize', 'characters'); hook(code); modal.appendChild(code); }
    }
    async function go() {
      if (busy || !p.value) return;
      busy = true; modal.style.opacity = '0.7';   // 暗碼運算在手機上可能要幾秒
      try {
        if (mode === 'rejoin') await join(code ? code.value : '', p.value);
        else {
          var x = await unlock(p.value, np ? np.value : null);
          if (x.need_new_pass) { mode = 'newpass'; drawExtra(); np.focus(); return; }
          if (x.need_rejoin) { mode = 'rejoin'; drawExtra(); code.focus(); return; }
        }
        p.value = ''; if (np) np.value = ''; if (code) code.value = '';
        closeUnlock(); glow(); afterUnlock();
        try { if (W.NovaGoogle && W.NovaGoogle.tab && D.getElementById('nova-google-modal') && D.getElementById('nova-google-modal').offsetParent) W.NovaGoogle.tab('adv'); } catch (e) { /* */ }
      } catch (e) {
        console.warn('[資料保管] 解鎖失敗', e && e.code);
        var t = (mode === 'newpass' && np && e && e.code === 'bad_new_pass') ? np : (mode === 'rejoin' && code && e && e.status !== 403 ? code : p);
        t.value = ''; shake(t); t.focus();
      } finally { busy = false; if (modal) modal.style.opacity = ''; glow(); }
    }
    function hook(i) {
      i.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); go(); }
        else if (e.key === 'Escape') { e.preventDefault(); closeUnlock(); }
      });
      i.addEventListener('input', function () { i.style.borderColor = ''; });
    }
    hook(p); drawExtra();
    D.body.appendChild(modal);
    var outside = function (e) { if (modal && !modal.contains(e.target) && !(logoBox() && logoBox().contains(e.target))) closeUnlock(); };
    setTimeout(function () { D.addEventListener('pointerdown', outside, true); }, 0);
    modalOff = function () { D.removeEventListener('pointerdown', outside, true); };   // 手機鍵盤彈出會 resize，所以不因 resize 關閉
    setTimeout(function () { try { p.focus(); } catch (e) { /* */ } }, 30);
  }
  function lockNow() { closeUnlock(); lock(); try { if (W.NovaGoogle && W.NovaGoogle.tab && D.getElementById('nova-google-modal') && D.getElementById('nova-google-modal').offsetParent) W.NovaGoogle.tab('adv'); } catch (e) { /* */ } }

  /* ── ★ v1.1.0：頂列 ∞ 連點三下＝解鎖／鎖定（∞ 原本沒有點擊功能，單擊、雙擊都不做事） ── */
  var GAP = 400, tc = { n: 0, last: 0 };
  function onLogoClick(e) {
    var b = logoBox(); if (!b || !b.contains(e.target)) return;
    var now = Date.now();
    if (tc.n && now - tc.last > GAP) tc.n = 0;
    tc.n += 1; tc.last = now;
    if (tc.n < 3) return;
    tc.n = 0;
    if (!configured()) return;   // 沒設定資料保管：不做任何事
    if (modal) { closeUnlock(); return; }
    if (blocked()) openUnlock(); else lockNow();
  }
  D.addEventListener('click', onLogoClick, true);
  D.addEventListener('dblclick', function (e) { var b = logoBox(); if (b && b.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);

  function renderPanel(host, opts) {
    opts = opts || {}; host.textContent = '';
    var G = W.NovaGoogle, st = state();
    function again() { renderPanel(host, opts); }
    if (!W.NovaVault) { host.appendChild(hintP('資料保管元件沒有載入（nova-vault-core.js）。', 'text-red-400')); return; }
    var top = el('div', 'space-y-2'); host.appendChild(top);
    var cardSlot = el('div', 'space-y-2'); host.appendChild(cardSlot);
    function showCard() { if (opts.cardHtml) cardSlot.innerHTML = opts.cardHtml(); }
    var area = el('div', 'space-y-2');
    if (!st.configured) {
      top.appendChild(hintP('把跨裝置同步的檔案加密後放進 Google Drive 的隱藏資料夾：雲端只看得到亂碼，沒有暗碼＋救援碼打不開。開 NOVA 預設是鎖定（不同步）；要同步時連點左上 ∞ 三下輸入暗碼，或在這裡解鎖，解鎖後 ∞ 中央會微微發黃光。圖片不在這裡（仍在「NOVA 圖片」資料夾）。'));
      if (!G || !G._connected || !G._connected()) { top.appendChild(hintP('請先到「連接」分頁連接 Google 帳號。', 'text-amber-400')); showCard(); return; }
      if (!G._has('appdata')) {
        top.appendChild(hintP('需要重新授權 Google 一次（多一項「應用程式專用的隱藏資料夾」權限；Google Cloud Console 的同意畫面也要加入 drive.appdata 範圍）。到「連接」分頁按「中斷連接」再「連接 Google」。', 'text-amber-400'));
        showCard(); return;
      }
      top.appendChild(rowOf(btn('建立保管庫（第一台）', 'sky', function () { drawCreate(area); }), btn('加入既有保管庫（輸入救援碼）', 'gray', function () { drawJoin(area); })));
      top.appendChild(area); showCard(); return;
    }
    if (!st.unlocked) {
      top.appendChild(hintP('🔒 資料保管已鎖定'));
      top.appendChild(unlockForm(again)); return;
    }
    top.appendChild(hintP('🔓 已解鎖：同步檔以 AES-256-GCM 加密，存在 Google Drive 的隱藏資料夾（Drive 網頁看不到）。'));
    top.appendChild(rowOf(
      btn('立即鎖定', 'gray', function () { lock(); again(); }),
      btn('顯示救援碼', 'gray', function () { area.textContent = ''; var p = pw('再輸入一次暗碼'); area.appendChild(p); area.appendChild(rowOf(btn('顯示', 'sky', async function () { var c = await recovery(p.value); p.value = ''; area.textContent = ''; area.appendChild(codeBox(c)); }))); }),
      btn('更改暗碼', 'gray', function () {
        area.textContent = ''; var o = pw('目前的暗碼'), n1 = pw('新暗碼'), n2 = pw('再輸入一次新暗碼'); area.appendChild(o); area.appendChild(n1); area.appendChild(n2);
        area.appendChild(hintP('改完後，其他裝置下次解鎖時會先輸入舊暗碼、再輸入新暗碼。救援碼不變。'));
        area.appendChild(rowOf(btn('更改', 'sky', async function () { if (n1.value !== n2.value) throw new Error('兩次輸入的暗碼不一樣'); await changePass(o.value, n1.value); o.value = n1.value = n2.value = ''; area.textContent = ''; toast('✅ 暗碼已更改', 5000); })));
      }),
      btn('雲端檔案', 'gray', async function () {
        area.textContent = ''; area.appendChild(hintP('讀取中…')); var fs = await files(); area.textContent = '';
        var b = el('div', 'p-3 rounded-xl border border-slate-700 space-y-2'); b.appendChild(el('div', 'text-sm font-bold', '隱藏資料夾裡的檔案（' + fs.length + '）'));
        fs.forEach(function (f) { b.appendChild(hintP(f.name + '　' + f.purpose + '　' + (f.size ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : '') + '　' + (f.modified ? new Date(f.modified).toLocaleString('zh-TW') : ''))); }); area.appendChild(b);
      }),
      btn('搬入舊同步檔', 'gray', async function () {
        area.textContent = ''; area.appendChild(hintP('把「我的雲端硬碟」裡舊的明文同步檔加密複製進隱藏資料夾（已有的略過、舊檔不刪）…')); var rp = await migrate(); area.textContent = '';
        var b = el('div', 'p-3 rounded-xl border border-slate-700 space-y-1'); b.appendChild(el('div', 'text-sm font-bold', '搬移結果')); rp.forEach(function (x) { b.appendChild(hintP(x.name + '：' + x.result)); }); b.appendChild(hintP('舊的明文檔請在電腦版「進階 › 資料保管」確認所有裝置都解得開後再永久刪除。', 'text-amber-400')); area.appendChild(b);
      })));
    top.appendChild(area);
    showCard();
    var dz = D.createElement('details'); dz.className = 'p-2 rounded-lg border border-slate-700'; var sm = el('summary', 'text-xs font-bold', '危險操作'); dz.appendChild(sm);
    var dzb = el('div', 'space-y-2 mt-2'); dz.appendChild(dzb);
    dzb.appendChild(hintP('重設加密：刪除隱藏資料夾裡全部加密檔，換一組新的金鑰與救援碼（本機資料不受影響，下次同步會重新上傳）。其他裝置都要用新救援碼重新加入。'));
    var rc = txt('輸入「重設加密」確認'), r1 = pw('新暗碼'), r2 = pw('再輸入一次新暗碼'); dzb.appendChild(rc); dzb.appendChild(r1); dzb.appendChild(r2);
    dzb.appendChild(rowOf(btn('重設加密', 'purple', async function () {
      if (rc.value.trim() !== '重設加密') throw new Error('請輸入「重設加密」確認'); if (r1.value !== r2.value) throw new Error('兩次輸入的暗碼不一樣');
      var c = await reset(r1.value); rc.value = r1.value = r2.value = ''; area.textContent = ''; area.appendChild(codeBox(c)); toast('已重設；請用新的救援碼讓其他裝置重新加入', 8000);
    })));
    dzb.appendChild(hintP('移除這台的設定：只刪掉這支手機的金庫檔，雲端不動；之後可以用救援碼＋暗碼重新加入。'));
    var fc = txt('輸入「移除本機」確認'); dzb.appendChild(fc);
    dzb.appendChild(rowOf(btn('移除這台的設定', 'purple', function () { if (fc.value.trim() !== '移除本機') throw new Error('請輸入「移除本機」確認'); forgetLocal(); toast('已移除這台的資料保管設定'); again(); })));
    host.appendChild(dz);
  }
  function drawCreate(area) {
    area.textContent = ''; var p1 = pw('暗碼（至少 ' + MIN_PASS + ' 個字元，建議 4 個以上不相關的詞）'), p2 = pw('再輸入一次暗碼'); area.appendChild(p1); area.appendChild(p2);
    area.appendChild(hintP('暗碼不會存在任何地方，忘記暗碼就打不開（救援碼也救不回來）。建議第一台在電腦版建立；手機版建立後，記得到電腦版「加入」。'));
    area.appendChild(rowOf(btn('建立', 'sky', async function () {
      if (p1.value !== p2.value) throw new Error('兩次輸入的暗碼不一樣');
      var code = await create(p1.value); p1.value = p2.value = ''; area.textContent = ''; area.appendChild(codeBox(code));
      var ok = D.createElement('input'); ok.type = 'checkbox'; var lab = el('label', 'text-xs'); lab.appendChild(ok); lab.appendChild(D.createTextNode(' 我已經把救援碼存好了')); area.appendChild(lab);
      area.appendChild(rowOf(btn('完成', 'green', function () { if (!ok.checked) throw new Error('請先把救援碼存好再勾選'); if (W.NovaGoogle) W.NovaGoogle.tab('adv'); })));
    }), btn('取消', 'gray', function () { area.textContent = ''; })));
  }
  function drawJoin(area) {
    area.textContent = ''; var code = txt('救援碼（NV1- 開頭，大小寫、空白、連字號都可以）'), p = pw('暗碼（跟建立保管庫時同一組）'); area.appendChild(code);
    if (scanSupported()) area.appendChild(rowOf(btn('📷 掃 QR', 'gray', function () { return scanQr(code); })));
    area.appendChild(p);
    area.appendChild(rowOf(btn('加入', 'sky', async function () { await join(code.value, p.value); code.value = p.value = ''; glow(); afterUnlock(); if (W.NovaGoogle) W.NovaGoogle.tab('adv'); }), btn('取消', 'gray', function () { area.textContent = ''; })));
  }

  W.NovaVaultApp = { version: VERSION, configured: configured, unlocked: unlocked, blocked: blocked, state: state, handles: handles, find: find, read: read, write: write, trash: trash, renderPanel: renderPanel, openUnlock: openUnlock, lockNow: lockNow, glow: glow,
    _ops: { create: create, join: join, unlock: unlock, lock: lock, recovery: recovery, changePass: changePass, reset: reset, forgetLocal: forgetLocal, files: files, migrate: migrate } };
  // v1.1.0：開 App 不再跳解鎖視窗（預設鎖定＝不同步）；只把光暈狀態放好，白晝／黑夜切換時跟著調整強度
  function boot() { glow(); setTimeout(glow, 1500); try { new MutationObserver(glow).observe(D.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* */ } }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
