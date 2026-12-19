// ==========================================
// 獨立模組：Telegram Bot 雙向通訊 (純前端直連版)
// ==========================================

// 版本紀錄（本檔）：
// v2.6.195（2026-12-19；搭配新檔 nova-safety.js v1.0.0-android.1，對標桌面 telegram.js v3.176.0 的①）：
//   處理一則 Telegram 訊息（交給 NovaDesk 或放進輸入框送出）的期間算「沒人在場」（NovaSafety.during('Telegram', …)）：
//   這時要確認的事會推到通知與 Telegram、等不到就不做；高風險工具就算平常免確認也要先確認。放進輸入框那條路改成等送出處理完再讀下一則。
//   手機的 Telegram 沒有 ✅／⛔ 按鈕（桌面有），要開 NOVA 按確認。
// v2.6.191（2026-12-15；搭配 nova-digest.js 的 cloudFine()）：修「連上雲端分身後手機還一直向 Telegram 拿訊息」。
//   ① 手機連上雲端分身、而且 1 小時內同步成功過（NovaDigest.cloudFine()）時不再呼叫 getUpdates：Telegram 由雲端接收
//      （雲端用 webhook，手機再拿一定失敗；萬一雲端沒用 webhook 又會跟雲端搶同一則）。雲端連不上超過 1 小時才恢復手機自己收。
//   ② Telegram 回 409（webhook 開著或有別台在拿）時停 10 分鐘再試，不再每 5 秒失敗一次。
//   ③ 同一時間只跑一個 getUpdates（原本每 5 秒一次、每次最多等 5 秒，會重疊而互相踢掉）。
//   推送（pushToTelegram）照舊。
// v2.6.186（2026-12-12，對標桌面 telegram.js v3.173.0；搭配 nova-desk.js v1.0.0-android.1、nova-notify.js v1.1.0-android.1）：
//   Telegram 傳來的一般文字（不是 / 開頭）改進「📮 NOVA 通知」對話，交給 NovaDesk.handle(文字, { from: 'telegram' })：
//   由分派員判斷直接回答、交給 Bot 在背景做或排時間，回覆同時寫進通知對話並推回 Telegram；不再塞進你當下正在看的對話。
//   / 開頭的指令、或在設定（每日提醒卡片下方）關掉「Telegram 傳來的訊息進通知對話」時，照舊放進輸入框送出。
//   NovaDesk 正在處理上一句時仍會照順序處理（不會因為 isThinking 卡住；isThinking 只擋舊的輸入框路線）。

console.log("Telegram 獨立模組已載入");

let tgLastUpdateId = localStorage.getItem('nova_tg_last_update_id') || 0;

// ★ 安全取得 appState，避免 ReferenceError
function _tgState() {
    return (typeof appState !== 'undefined') ? appState : null;
}

window.pushToTelegram = async function(text) {
    const s = _tgState();
    if (!s || !s.tgToken || !s.tgChatId) return;
    const url = `https://api.telegram.org/bot${s.tgToken}/sendMessage`;
    try {
        await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: s.tgChatId, text: text })
        });
    } catch(e) { console.warn('TG Push Error', e); }
};

// v2.6.195：Telegram 傳來的這一輪算「沒人在場」
function _tgUnattended(fn) { return (window.NovaSafety && typeof window.NovaSafety.during === 'function') ? window.NovaSafety.during('Telegram', fn) : Promise.resolve(fn()); }
let _tgBusy = false, _tgPauseUntil = 0;   // v2.6.191
window.pollTelegramLocal = async function() {
    const s = _tgState();
    if (!s || !s.tgToken) return;
    if (_tgBusy || Date.now() < _tgPauseUntil) return;   // v2.6.191：不重疊；409 後暫停
    try { if (window.NovaDigest && typeof window.NovaDigest.cloudFine === 'function' && window.NovaDigest.cloudFine()) return; } catch (e) { /* */ }   // v2.6.191：雲端分身在收
    let _toNotify = false;
    try { _toNotify = !!(window.NovaNotify && window.NovaDesk && window.NovaNotify.settings().tgToNotify && window.NovaDesk.enabled()); } catch (e) { _toNotify = false; }
    if (s.isThinking && !_toNotify) return;

    const url = `https://api.telegram.org/bot${s.tgToken}/getUpdates?offset=${tgLastUpdateId}&timeout=5`;
    _tgBusy = true;
    try {
        const res = await fetch(url);
        if (res.status === 409) { _tgPauseUntil = Date.now() + 10 * 60000; console.info('[NOVA][TG] Telegram 由別處接收（webhook 或其他裝置），手機 10 分鐘後再試'); return; }
        if (!res.ok) return;
        const data = await res.json();

        if (data.ok && data.result.length > 0) {
            for (const update of data.result) {
                const _t = update.message && update.message.text ? String(update.message.text) : '';
                if (s.isThinking && _t && !(_toNotify && _t.charAt(0) !== '/')) break;   // 回答中：這則留到下次再讀（不前移 offset）
                tgLastUpdateId = update.update_id + 1;
                localStorage.setItem('nova_tg_last_update_id', tgLastUpdateId);

                if (update.message && update.message.text) {
                    if (s.tgChatId && String(update.message.chat.id) !== String(s.tgChatId)) continue;
                    if (_toNotify && String(update.message.text).charAt(0) !== '/') {
                        try { await _tgUnattended(function () { return window.NovaDesk.handle(String(update.message.text), { from: 'telegram' }); }); } catch (e) { console.warn('[NOVA][TG] 交辦處理失敗：', e); }   // v2.6.195
                        continue;
                    }
                    const inputEl = document.getElementById('user-input');
                    if (inputEl) {
                        inputEl.value = update.message.text;
                        if (typeof handleSendMessage === 'function') { try { await _tgUnattended(function () { return handleSendMessage(); }); } catch (e) { console.warn('[NOVA][TG] 送出失敗：', e); } }   // v2.6.195
                    }
                }
            }
        }
    } catch(e) {} finally { _tgBusy = false; }
};

setInterval(window.pollTelegramLocal, 5000);
