/* ═══════════════════════════════════════════════════════════
   nova-vault.js — NOVA 資料保管的加解密格式（JavaScript 版，給 nova-android 使用；桌面版的同一套格式在 python-engine/nova_vault.py）
   目前版本：v1.0.0
   最後更新：2026-11-21

   版本紀錄：
   v1.0.0 - 新檔（跟 nova_vault.py v1.0.0 同一套格式；tools/vault/vectors.json 是兩邊互相驗證用的測試向量）。
            只用瀏覽器內建的 WebCrypto 與 CompressionStream（Android WebView、Chrome、Node 18+ 都有），不需要任何套件。
            格式（細節見 nova_vault.py 檔頭）：
              本機金庫檔  {fmt:'nova-vault-local', v:1, kdf:{alg,iter,salt}, box:{iv,ct}}   box＝AES-GCM(PBKDF2(暗碼), {sk,dek,kid,rev})，AAD 'nova-vault/local/v1'
              雲端金鑰檔  {fmt:'nova-vault-keyring', v:1, kid, rev, kdf:{alg,iter,salt}, wrap:{iv,ct}}
                          wrap＝AES-GCM(HKDF(PBKDF2(暗碼,salt) ‖ sk, 'nova-vault/keyring/v1|'+kid), dek)，AAD 'nova-vault/keyring/v1|'+kid
              資料檔      {fmt:'nova-vault-data', v:1, kid, z:'gzip', iv, ct}
                          ct＝AES-GCM(HKDF(dek, 'nova-vault/data/v1|'+kid), gzip(內容))，AAD 'nova-vault/data/v1|'+kid+'|'+邏輯檔名
              救援碼      'NV1-' + Crockford Base32(sk)（52 碼）＋ 2 碼檢查碼（SHA-256('nova-vault-rc|'+sk) 前 2 bytes 的 Base32 前 2 碼），每 4 碼一組
            雲端檔名：k00.bin、v01.bin～v08.bin（固定對照），其他 NOVA_*_Sync.json → 'v' + SHA-256(檔名) 前 8 個十六進位字元 + '.bin'。
   ═══════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';
  var KDF_ITER = 600000;
  var CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  var FIXED = {
    'NOVA_Sync_Bundle.json': 'v01.bin', 'NOVA_Memory_Sync.json': 'v02.bin', 'NOVA_Research_Sync.json': 'v03.bin',
    'NOVA_Insight_Sync.json': 'v04.bin', 'NOVA_ImageGen_Sync.json': 'v05.bin', 'NOVA_Bots_Sync.json': 'v06.bin',
    'NOVA_Secrets_Sync.json': 'v07.bin', 'NOVA_Drawio_Sync.json': 'v08.bin'
  };
  var SYNC_RX = /^NOVA_(?:Sync_Bundle|[A-Za-z0-9]+_Sync)\.json$/;
  var te = new TextEncoder(), td = new TextDecoder();

  function C() { var c = root.crypto || (typeof globalThis !== 'undefined' && globalThis.crypto); if (!c || !c.subtle) throw new Error('這個環境沒有 WebCrypto'); return c; }
  function b64e(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function b64d(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function cat(a, b) { var u = new Uint8Array(a.length + b.length); u.set(a, 0); u.set(b, a.length); return u; }
  function rand(n) { return C().getRandomValues(new Uint8Array(n)); }
  function hex(u8) { return Array.prototype.map.call(u8, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }

  async function pbkdf2(pass, salt, iter) {
    var base = await C().subtle.importKey('raw', te.encode(String(pass)), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await C().subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: iter || KDF_ITER, hash: 'SHA-256' }, base, 256));
  }
  async function hkdf(ikm, info) {
    var base = await C().subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await C().subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: te.encode(info) }, base, 256));
  }
  async function aesKey(raw) { return C().subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); }
  async function seal(keyRaw, pt, aad) {
    var iv = rand(12);
    var ct = new Uint8Array(await C().subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: te.encode(aad) }, await aesKey(keyRaw), pt));
    return { iv: b64e(iv), ct: b64e(ct) };
  }
  async function openBox(keyRaw, box, aad) {
    try { return new Uint8Array(await C().subtle.decrypt({ name: 'AES-GCM', iv: b64d(box.iv), additionalData: te.encode(aad) }, await aesKey(keyRaw), b64d(box.ct))); }
    catch (e) { return null; }
  }
  async function pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
  function gzip(u8) { return pipe(u8, new CompressionStream('gzip')); }
  function gunzip(u8) { return pipe(u8, new DecompressionStream('gzip')); }

  /* ── 救援碼 ── */
  function b32enc(u8) { var bits = 0, val = 0, out = ''; for (var i = 0; i < u8.length; i++) { val = (val << 8) | u8[i]; bits += 8; while (bits >= 5) { out += CROCK[(val >>> (bits - 5)) & 31]; bits -= 5; } val &= (1 << bits) - 1; } if (bits) out += CROCK[(val << (5 - bits)) & 31]; return out; }
  function b32dec(s, n) { var val = 0, bits = 0, out = []; for (var i = 0; i < s.length; i++) { val = (val << 5) | CROCK.indexOf(s[i]); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } val &= (1 << bits) - 1; } return new Uint8Array(out.slice(0, n)); }
  async function checksum(sk) { var h = new Uint8Array(await C().subtle.digest('SHA-256', cat(te.encode('nova-vault-rc|'), sk))); return b32enc(h.subarray(0, 2)).slice(0, 2); }
  async function recoveryCode(sk) { var s = b32enc(sk) + await checksum(sk), g = []; for (var i = 0; i < s.length; i += 4) g.push(s.slice(i, i + 4)); return 'NV1-' + g.join('-'); }
  async function parseRecoveryCode(code) {
    var s = String(code || '').toUpperCase().trim();
    if (s.indexOf('NOVA-VAULT:') === 0) s = s.slice(11);
    s = s.replace(/[\s\-]/g, '');
    if (s.length === 57 && s.indexOf('NV1') === 0) s = s.slice(3);
    s = s.replace(/O/g, '0').replace(/[IL]/g, '1');
    if (s.length !== 54 || /[^0-9A-HJKMNP-TV-Z]/.test(s)) throw new Error('救援碼格式不對（應該是 NV1- 開頭、共 54 碼）');
    var sk = b32dec(s.slice(0, 52), 32);
    if (await checksum(sk) !== s.slice(52)) throw new Error('救援碼有打錯的地方（檢查碼不符）');
    return sk;
  }

  /* ── 本機金庫檔 ── */
  async function makeLocal(pass, key) {
    var salt = rand(16), kek = await pbkdf2(pass, salt, KDF_ITER);
    var inner = te.encode(JSON.stringify({ sk: b64e(key.sk), dek: b64e(key.dek), kid: key.kid, rev: key.rev }));
    return { fmt: 'nova-vault-local', v: 1, kdf: { alg: 'PBKDF2-SHA256', iter: KDF_ITER, salt: b64e(salt) }, box: await seal(kek, inner, 'nova-vault/local/v1'), updated: Math.floor(Date.now() / 1000) };
  }
  async function openLocal(doc, pass) {
    if (!doc || doc.fmt !== 'nova-vault-local') throw new Error('本機金庫檔格式不對');
    var kek = await pbkdf2(pass, b64d(doc.kdf.salt), doc.kdf.iter || KDF_ITER), raw = await openBox(kek, doc.box, 'nova-vault/local/v1');
    if (!raw) return null;
    var j = JSON.parse(td.decode(raw));
    return { sk: b64d(j.sk), dek: b64d(j.dek), kid: j.kid, rev: j.rev || 1 };
  }

  /* ── 雲端金鑰檔 ── */
  async function wrapKey(pass, salt, iter, sk, kid) { return hkdf(cat(await pbkdf2(pass, salt, iter), sk), 'nova-vault/keyring/v1|' + kid); }
  async function makeKeyring(pass, key) {
    var salt = rand(16), w = await wrapKey(pass, salt, KDF_ITER, key.sk, key.kid);
    return { fmt: 'nova-vault-keyring', v: 1, kid: key.kid, rev: key.rev, kdf: { alg: 'PBKDF2-SHA256', iter: KDF_ITER, salt: b64e(salt) }, wrap: await seal(w, key.dek, 'nova-vault/keyring/v1|' + key.kid), updated: Math.floor(Date.now() / 1000) };
  }
  async function unwrapKeyring(kr, pass, sk) {
    if (!kr || kr.fmt !== 'nova-vault-keyring') throw new Error('雲端金鑰檔格式不對');
    var w = await wrapKey(pass, b64d(kr.kdf.salt), kr.kdf.iter || KDF_ITER, sk, kr.kid);
    return openBox(w, kr.wrap, 'nova-vault/keyring/v1|' + kr.kid);
  }
  function newKey() { return { sk: rand(32), dek: rand(32), kid: hex(rand(8)), rev: 1 }; }

  /* ── 資料檔 ── */
  async function encryptData(dek, kid, logical, text) {
    var dk = await hkdf(dek, 'nova-vault/data/v1|' + kid);
    var box = await seal(dk, await gzip(te.encode(text)), 'nova-vault/data/v1|' + kid + '|' + logical);
    return JSON.stringify({ fmt: 'nova-vault-data', v: 1, kid: kid, z: 'gzip', iv: box.iv, ct: box.ct });
  }
  async function decryptData(dek, kid, logical, envText) {
    var env; try { env = JSON.parse(envText); } catch (e) { throw new Error('雲端檔案不是資料保管格式（可能損毀）'); }
    if (!env || env.fmt !== 'nova-vault-data') throw new Error('雲端檔案不是資料保管格式');
    if (env.kid !== kid) { var er = new Error('雲端檔案是用另一組金鑰加密的（加密可能在其他裝置被重設過），請重新加入'); er.code = 'need_rejoin'; throw er; }
    var raw = await openBox(await hkdf(dek, 'nova-vault/data/v1|' + kid), env, 'nova-vault/data/v1|' + kid + '|' + logical);
    if (!raw) { var e2 = new Error('解密失敗：檔案可能被竄改或被調換'); e2.code = 'tampered'; throw e2; }
    if (env.z === 'gzip') raw = await gunzip(raw);
    return td.decode(raw);
  }
  function isEnvelope(t) { return typeof t === 'string' && t.slice(0, 200).indexOf('"fmt":"nova-vault-data"') >= 0; }
  function isSyncName(n) { return SYNC_RX.test(String(n || '')); }
  async function appdataName(logical) {
    if (FIXED[logical]) return FIXED[logical];
    var h = new Uint8Array(await C().subtle.digest('SHA-256', te.encode(logical)));
    return 'v' + hex(h).slice(0, 8) + '.bin';
  }

  var API = {
    VERSION: VERSION, KDF_ITER: KDF_ITER, KEYRING_NAME: 'k00.bin', FIXED_NAMES: FIXED,
    b64e: b64e, b64d: b64d, pbkdf2: pbkdf2, hkdf: hkdf, seal: seal, openBox: openBox,
    recoveryCode: recoveryCode, parseRecoveryCode: parseRecoveryCode, newKey: newKey,
    makeLocal: makeLocal, openLocal: openLocal, makeKeyring: makeKeyring, unwrapKeyring: unwrapKeyring,
    encryptData: encryptData, decryptData: decryptData, isEnvelope: isEnvelope, isSyncName: isSyncName, appdataName: appdataName,
    _setIter: function (n) { KDF_ITER = n; API.KDF_ITER = n; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.NovaVault = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
