// ==========================================
// 獨立模組：Telegram Bot 雙向通訊 (純前端直連版)
// ==========================================

// 版本紀錄（本檔）：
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

window.pollTelegramLocal = async function() {
    const s = _tgState();
    if (!s || !s.tgToken) return;
    let _toNotify = false;
    try { _toNotify = !!(window.NovaNotify && window.NovaDesk && window.NovaNotify.settings().tgToNotify && window.NovaDesk.enabled()); } catch (e) { _toNotify = false; }
    if (s.isThinking && !_toNotify) return;

    const url = `https://api.telegram.org/bot${s.tgToken}/getUpdates?offset=${tgLastUpdateId}&timeout=5`;
    try {
        const res = await fetch(url);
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
                        try { await window.NovaDesk.handle(String(update.message.text), { from: 'telegram' }); } catch (e) { console.warn('[NOVA][TG] 交辦處理失敗：', e); }
                        continue;
                    }
                    const inputEl = document.getElementById('user-input');
                    if (inputEl) {
                        inputEl.value = update.message.text;
                        if (typeof handleSendMessage === 'function') handleSendMessage();
                    }
                }
            }
        }
    } catch(e) {}
};

setInterval(window.pollTelegramLocal, 5000);
