/*
  ════════════════════════════════════════════════════════════════
  nova-digest.js — 每日提醒（手機版）：收到的信＋寄出的信＋排程管理未完成事項，定時整理成一則提醒
  ════════════════════════════════════════════════════════════════
  目前版本：v2.8.0-android.1（對標桌面 nova-digest.js v2.3.1；雲端記憶對標桌面 nova-cloud-sync.js v1.8.0；交辦廣播對標 v1.9.0）
  最後更新：2027-01-02

  版本紀錄：
  v2.8.0-android.1 - App v2.6.221。串接獨立常駐 App（OWA 常駐同步器）產出的手機本機 outlook_sync.md（搭配新檔 nova-outlook-md.js v1.0.0-android.1）：
           ① 雲端分身統合（路線 2）：phoneSync() 每 14 分鐘（或強制同步／檔案有新快照時）透過 NovaOutlookMd.readSnapshot() 讀取
              Download/NOVA_Outlook/outlook_sync.md，將收件匣與寄件備份以 POST /sync/source（outlook_mail）上傳給 Oracle Cloud 雲端分身
              （nova-cloud v0.10.1+ 收到後自動以 Gmail＋Outlook 彙整發出統一提醒並推播 Telegram），並將 .md 內的 OWA 行事曆合併進
              /sync/phone 的 ocal.events 去重上傳；雲端分身卡片新增本機 .md 開關、路徑、授權按鈕、立即上傳與測試連線狀態。
           ② 本機每日提醒對齊桌面版與雲端分身 8 大區塊（雲端斷線備援或手動「現在提醒一次」時）：信箱支援 Gmail＋Outlook (.md)，
              段落完整涵蓋「🔔 現在就要處理、📅 今日行程、📆 明日行程、📬 需要你處理的來信、⏳ 等對方回覆、🤝 你答應要做的事、📤 昨天寄出、
              ✅ 未完成事項、🎯 今天建議做」。
  v2.7.0-android.1 - App v2.6.196。配合雲端分身大更新（nova-cloud v0.13.0～v0.16.0：金鑰代理、引擎分身、向量資料庫、Python 隔離環境）。
           使用者要求確保手機連得上雲端：手機用到的端點（/sync/phone、desk-fan、memory、rem-act、rem-now、task(s)）與同步金鑰驗證都沒變，所以連線不用改；
           這版讓你在手機上確認（對標桌面 nova-cloud-engine.js v1.1.0 的狀態列）：
           ① 雲端分身卡片多「🩺 測試雲端連線」（cloudTest）：/health（網址連不連得上、雲端版本、太舊提醒）→ /engine/status（同步金鑰對不對、
              金鑰代理有沒有鎖定、引擎分身與可用工具數、雲端向量資料庫與 /kb 開關；v0.15.0 以前的雲端改用 /sync/tasks 驗證金鑰）→
              /exec/status（雲端 Python 隔離環境能不能用）→ 實際同步一次。結果逐行顯示在卡片上。
           ② 同步時記下雲端版本（/sync/phone 回的 version），「上次同步」那行多顯示「雲端 vX」。
           ③ 對外多 cloudApi（{ready, post, get}，給 nova-termux.js v1.2.0 的雲端 Python 用）與 cloudTest；雲端連線開關改變時一併更新 Python 卡片。
  v2.6.0-android.1 - App v2.6.194。提醒設定全部裝置共用一份、卡片照實顯示、手機自己發也推 Telegram（使用者回報：12/18 早上手機有提醒、
           Telegram 沒有——主力電腦的「定時提醒」是關的，雲端沒發；手機超過 1 小時沒連上雲端，自己發了一則，但手機自己發的每日提醒
           寫死不推 Telegram。搭配雲端 nova-cloud v0.11.0、桌面 nova-digest.js v2.3.0、原生 NovaAway v2.6.194〔要重新編譯 APK〕）：
           ① 共用設定：手機的欄位對應到電腦的統一提醒——開啟每日提醒↔enabled、第一個提醒時間↔start、「需要你注意」的間隔／結束時間
              ↔every／until、「也推到 Telegram」↔tg、星期、補發、各段內容開關、寄出幾天。save() 發現這些欄位改了（卡片或 AI 用
              「NOVA 功能」改都算）就把改過的欄位記成待送的修改（nova_rem_patch，帶時間），下一次跟雲端同步時送出（/sync/phone 的
              rem_cfg）；雲端以最新改的為準。手機只送真的改過的欄位，不會用手機沒有的選項（例如 0.5 小時間隔、以天為間距）蓋掉電腦的設定。
           ② 雲端回的 rem_cfg 比手機新就套用（applyShared；換算成手機的欄位：「需要你注意」的啟用跟著開關、間隔取最接近的 2／3／4／6 小時），
              不算手機的修改。App 關著時原生端同步到的共用設定，打開 App 後由 pullAway() 套用。信箱、App 關掉時也提醒是手機自己的設定。
           ③ 卡片照實顯示：雲端提醒是關的 →「⚠️ 雲端提醒目前是關的：雲端不發，手機也不自己發」；「提醒設定」那行改成共用設定的說明
              與上次是哪台、幾點改的。
           ④ 手機自己發每日提醒（雲端超過 1 小時沒連上）時，「也推到 Telegram」有勾就推到 Telegram（比照電腦：雲端在發時不推，避免重複）；
              交給原生端的 digest 多 tg，原生端照做。
  v2.5.0-android.1 - App v2.6.193。排程管理項目以發提醒當下的時間重算、時間已過的單次項目只帶數量（使用者要求：照電腦與雲端統一；
           對標桌面 nova-digest.js v2.2.0、雲端 triage.fresh_todos；搭配原生 NovaAway v2.6.193〔要重新編譯 APK〕）：
           ① 新增 recalcTodos(todos, now)（逐字照桌面的 freshTodos；手機已經有同名的「發提醒前先同步」，所以換名字）：重複的項目時間已過就推到下一次（App 關掉一陣子、排程管理還沒把時間往後推時，
              不會再被當成已逾期）；單次的項目時間已過標 overdue。
           ② 每日提醒的「✅ 未完成事項」只列還沒到時間或沒設時間的，依時間排；時間已過、還沒勾完成的單次項目不列出，最後一行帶過
              「另有 N 項時間已過、還沒勾完成（到排程管理整理）」（AI 版與不經 AI 的條列版都一樣）。手機推播摘要的「未完成 N 項」也改成只算還沒過的。
           ③「需要你注意」的待辦：重複的看下一次；過時超過 24 小時的不再提（以前每天都會再提一次）。
           ④ 交給原生端（App 關掉時）的清單每項多帶 rep（重複間隔毫秒），原生端照同樣規則重算。
           （取代 v2.6.191 時「已響過、沒勾完成的單次提醒一直列為已逾期」的做法——使用者改選跟電腦、雲端一樣。）
  v2.4.0-android.1 - App v2.6.192。每日提醒先拿到最新的排程管理再發（使用者要求：避免每日提醒列出已過時的排程管理項目；
           搭配 nova-google.js v1.9.2、原生 NovaAway〔要重新編譯 APK〕）：
           ① freshTodos()：手機要自己發每日提醒（雲端連不上或沒設雲端）或做「需要你注意」之前，有開 Drive 同步就先跑一次同步
              （NovaGoogle.sync，把電腦那邊勾完成、刪掉、改過的排程合併進來），等它完成（每日提醒最多 20 秒、需要你注意最多 10 秒）再整理。
              同步失敗、逾時或資料保管鎖定中時照常發，但提醒最後一行標「排程清單可能不是最新（原因，上次同步 M/D HH:MM）」。沒開 Drive 同步就不等。
           ② 每日提醒卡片的「✅ 排程管理裡的未完成事項」底下：有開 Drive 同步、而且手機有還沒同步出去的排程改動時，顯示
              「⚠️ 手機有 N 筆排程改動還沒同步」與上次同步時間（資料保管鎖定時不會同步，電腦與雲端就看不到這些改動）。
           ③ 交給原生端（App 關掉時）的清單多帶 todosAt（這份清單的時間）：原生端在提醒裡標「未完成事項是 M/D HH:MM 時的清單」，
              超過 24 小時的舊清單就不列未完成事項、「需要你注意」也不拿它判斷逾期（NovaAway.java）。
           「已經響過、還沒勾完成的單次提醒」照舊一直列為已逾期，直到勾完成（使用者選擇）。
  v2.3.0-android.1 - App v2.6.190。（使用者要求：在任何一台的「📮 NOVA 通知」對話打字交辦，結果要送到所有開著的裝置與 Telegram，
           發起的那台不用再收；另外手機開著也收不到廣播——查到是資料保管還沒解鎖〔暗碼〕時手機刻意不取提醒，但畫面上看不出來。
           搭配 nova-desk.js v1.1.0-android.1、雲端 nova-cloud v0.9.0）：
           ① deskFan({cmd, body, from})：POST /sync/desk-fan（phone: true），雲端送到所有電腦與 Telegram（靜音），不送回這支手機。
              沒連上雲端時先排著，每分鐘重試，30 分鐘內送不出去就放棄。
           ② 收到的廣播多了電腦分享的通知與別台的交辦結果（雲端 v0.9.0 起不再只給雲端自己的提醒）：交辦結果照「交辦」顯示，
              並標明來自哪台；電腦分享的通知也標明來自哪台。
           ③ 鎖定時看得出來：雲端回 held（有幾則等這支手機解鎖），卡片狀態列顯示「🔒 尚未輸入暗碼：雲端有 N 則等你解鎖後顯示」，
              N 增加時跳一則不含內容的提示（toast），提醒你連點頂列 ∞ 三下輸入暗碼。
  v2.2.0-android.1 - App v2.6.189。手機也上傳雲端記憶（使用者要求：手機照電腦同樣的格式整理、加密上傳，雲端一樣只留最新的那份；搭配雲端 nova-cloud v0.8.0）：
           ① 整理規則與桌面 nova-cloud-sync.js v1.8.0 的 buildMemory() 相同：主記憶（NovaMemory，不含私密記憶）的長期事實，每個主題只取目前有效的事實，
              依釘選、類型、用過幾次與多新排序，最多 300 個主題、約 3 萬字；加上最近 30 天、最多 40 則對話摘要；像密碼、金鑰、卡號、身分證字號的不帶。
           ② 加密格式相同（HKDF-SHA256（同步金鑰）→ AES-256-GCM，AAD「nova-cloud-memory/v1」），只把密文送到 POST /sync/memory；
              雲端只留整理時間最新的那份（電腦和手機誰新用誰）。
           ③ 時機：連上雲端、資料保管已解鎖（有設定的話）、「雲端記憶」開著、App 開著時；打開 App 1 分鐘後與之後每 30 分鐘檢查，內容有變或超過 24 小時才重傳。
              App 關著時不上傳（記憶在 App 的資料庫裡，背景讀不到）。
           ④ 「☁️ 雲端分身」卡片多「🧠 雲端記憶」：開關、雲端版本與筆數、立即更新、清除雲端記憶。
  v2.1.0-android.1 - App v2.6.188（搭配 nova-notify.js v1.3.0-android.1、nova-app-main.js v1.5.47、原生 NovaAway v2.6.188〔要重新編譯 APK〕、雲端 nova-cloud v0.7.0）：
           ① 鎖定時不顯示提醒（使用者要求，同桌面）：這支手機設定了資料保管而且還沒解鎖時，跟雲端同步帶 hold——照樣上傳 Outlook 行事曆，
              但不取回提醒（留在雲端、進度不前進）；也不自己發每日提醒與需要你注意。解鎖（∞ 連點三下）後 2 秒內同步取回並顯示。
              App 關著時資料保管一定是鎖定的（金鑰只在記憶體），所以背景同步一律帶 hold、不跳任何提醒通知（Telegram 照常）。
           ② 雲端任務（使用者要求：手機跟電腦版一樣能把網頁任務交給雲端，並看到雲端的操作畫面）：「☁️ 雲端分身」卡片多「雲端任務」——
              輸入要雲端做的事 → POST /sync/task（標「手機」）；清單（GET /sync/tasks，進行中每 10 秒更新）有 👀 即時畫面（用系統瀏覽器打開
              雲端瀏覽器的即時畫面）、⏹ 停止與結果。聊天輸入框打「/cloud 任務內容」或「雲端：任務內容」也是交給雲端（nova-app-main.js v1.5.47）；
              只打 /cloud 打開這張卡片。交了任務後 3 分鐘內一出現即時畫面就跳提示。結果照樣回到「📮 NOVA 通知」與 Telegram，送出類照樣在 Telegram 核准。
  v2.0.0-android.1 - App v2.6.187。手機改當統一提醒的資料來源＋接收（使用者要求：提醒由雲端分身彙整兩台電腦與手機的資料後發出，三台都收到；
           手機看得到 Outlook 行事曆〔手機行事曆整合〕但看不到 Outlook 信件；手機上 Telegram 與 App 通知都響；雲端連不上時手機才自己發。
           對標桌面 v2.0.0；搭配 nova-notify.js v1.2.0-android.1、原生 NovaAway／NovaAwayPlugin v2.6.187〔★ 要重新編譯 APK〕、雲端 nova-cloud v0.6.0）：
           ① 設定卡片最上面多「☁️ 雲端分身」：雲端網址、同步金鑰（跟電腦版同一組）、手機名稱、要上傳的 Outlook 行事曆（從手機行事曆帳號勾選，
              第一次預設勾所有 Outlook／Exchange 帳號；Google 行事曆雲端自己讀得到，不用勾）、立即同步、請雲端發一則完整提醒，
              並顯示電腦上的提醒設定（時間與內容統一在電腦的「🔔 提醒」設定）。
           ② App 開著時每分鐘跟雲端同步（POST /sync/phone）：上傳 Outlook 行事曆（14 分鐘一次，原生 readCal 讀今天起 7 天）、
              取回提醒（寫進「📮 NOVA 通知」並跳手機通知）與已處理狀態（rem_ack → NovaNotify.remAck）。
              App 關著時交給原生端每 15 分鐘同步一次（設定裡的 cloud；pullAway() 取回時合併進度、處理 rem_ack）。
           ③ 雲端 1 小時內同步成功過（cloudFine）就不自己發每日提醒與需要你注意、也不推 Telegram；連不上超過 1 小時才照原本的設定自己發。
           ④ cloudAct()：通知對話裡提醒項目的動作連結 → POST /sync/rem-act。
  v1.1.0-android.1 - App v2.6.186。「需要你注意」＋App 關掉時也能提醒（使用者要求：像 Claude Duet 一樣沒事不吵、有事才找你，且 App 關掉也能跑；
           對標桌面 v1.1.0；搭配 nova-desk.js v1.0.0-android.1、nova-notify.js v1.1.0-android.1、原生 NovaAway.java〔★ 要重新編譯 APK〕）。
           ① 需要你注意（預設開，每 3 小時，只在 08:00–22:00；間隔 2／3／4／6 小時與時段都可改）：看上次檢查之後的新信（略過廣告／社群分類）、
              接下來 3 小時的 Google 行事曆行程（有「行事曆」授權才看）、排程管理裡 3 小時內到期或已逾期的待辦。沒有新東西就不呼叫 AI。
              AI 分三級：now 現在就要知道（寫進通知對話、跳手機通知，並推到 Telegram——可關）；later 不急（留到下一次每日提醒，
              每日提醒會多一段「📌 之前累積的次要事項」）；ignore 不用管。同一封信、同一個行程只提醒一次（nova_triage_seen）。
              AI 失敗時，重要的信、即將開始的行程、已逾期的待辦直接當 now，其餘放 later。通知對話上方的「🔎 檢查需要注意的事」可手動跑。
              （純邏輯 triageCandidates／triagePrompt／triageDue／inHours 逐字照桌面；手機沒有「等你決定」與長期目標，所以沒有必報項目。）
           ② App 關掉時也能跑（新 APK 才有原生外掛 NovaAway；舊 APK 照舊只在 App 開著時跑）：App 進背景時把設定、上次執行的狀態、
              未完成事項的清單與 Gmail／Gemini／Telegram 的連線資料交給原生端；原生端用鬧鐘＋系統排程工作（JobScheduler，有網路才跑）在
              每日提醒時間與「需要你注意」的檢查時間醒來，自己讀 Gmail（收件匣、寄件備份與對方是否已回）、Google 行事曆，呼叫 Gemini 整理，
              發手機通知（可推 Telegram）。結果先放在原生端，下次打開 App 時寫進「📮 NOVA 通知」對話（不再重複跳通知），並合併已提醒過的項目。
              App 在前景時原生端不跑（由這裡跑）；App 在背景但還活著時，這裡的計時器暫停，交給原生端，避免重複。
              設定卡片多一段「📴 App 關掉時」：開關、狀態（精確鬧鐘、電池不限制、下次時間、上次結果）與兩個系統設定捷徑。
           ③ gmailDigest() 多 opts.noSent（「需要你注意」只看收件匣）。
           【限制】手機重新開機後要等鬧鐘重新排（開機廣播會處理）；省電模式或廠商的背景限制可能讓時間延後；原生端的每日提醒用的是信件摘要
           （snippet）而不是全文，「答應要做的事」可能比 App 開著時少。連線資料（Google 更新權杖、Gemini 金鑰、Telegram 權杖）存在 App 私有的
           SharedPreferences（跟 App 內的 localStorage 同樣只有 NOVA 讀得到）；關掉「App 關掉時」就會清掉。
  v1.0.0-android.1 - App v2.6.185。新檔，移植桌面 nova-digest.js v1.0.0（排程判斷、整理規則、提示詞、不經 AI 的條列版與桌面相同）。
           與桌面版的差異：
           ① 只有 Gmail（使用者的 Outlook 是公司信箱，手機不串；之後若由電腦轉傳再另外處理）。信件不經 Python 引擎，
              直接用「Google 整合」已連接的 Gmail 唯讀授權在手機上讀（nova-google.js 的 _raw）：收件匣（上次提醒之後，至少 12 小時、
              最多 72 小時，最多 40 封）、寄件備份（followDays×2+1 天、3～14 天，最多 40 封），寄出的信再查同一串有沒有對方回覆
              （規則同桌面 main.py v0.8.93 的 _gmail_digest_core：我後來又在同一串寄過就以最後那封為準）；整體時間上限 45 秒，超過標「信件太多」。
           ② AI：有 Gemini 金鑰就直接呼叫最高級的已啟用 Gemini Flash（thinking low，不帶工具），沒有金鑰才用主程式的 fetchAIResponse
              配目前選的模型；都失敗就發不經 AI 的條列版。AI 只拿到每封信的前 500 字。
           ③ 寫進「📮 NOVA 通知」對話（nova-notify.js）並跳手機通知；點通知直接打開通知對話。
           ④ 設定卡片放在 設定 → Agent 與自主任務 → AI 自主任務 分頁最下方（#tab-autotask，「主動研究」卡片後面），下方也有「📮 NOVA 通知」的兩個開關。
           ⑤ 排程：NOVA 開著時每 30 秒檢查一次，App 回到前景時也立刻檢查；每個提醒時間每天最多跑一次（nova_digest_last），失敗 5 分鐘後重試。
           【只提醒，不動信箱】不寄信、不建草稿、不改已讀狀態。
           【限制】App 完全關閉時不會提醒（打開後在補提醒期限〔6 小時〕內補上）；「等對方回覆」與「答應要做的事」依信件內容判斷，可能漏掉或誤判。
  ════════════════════════════════════════════════════════════════
*/
(function () {
    'use strict';
    if (window.NovaDigest) return;

    var LS = 'nova_digest_v1', K_LAST = 'nova_digest_last', K_LAST_AT = 'nova_digest_last_at';
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var toast = function (m, d) { try { if (typeof window.showToast === 'function') window.showToast(m, d); } catch (e) { /* */ } };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var dayKey = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var lsGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var lsRemove = function (k) { try { localStorage.removeItem(k); } catch (e) { /* */ } };   // v2.6.0-android.1
    var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } };
    var WD = ['日', '一', '二', '三', '四', '五', '六'];
    var CATCHUP_H = 6;

    var DEF = { enabled: false, times: ['08:30'], freq: 'daily', days: [1, 2, 3, 4, 5], mail: 'gmail', events: true,
        inbox: true, follow: true, followDays: 3, commit: true, sentSum: true, todos: true, catchup: true,
        triOn: true, triEvery: 3, triFrom: '08:00', triTo: '22:00', triTg: true, away: true };   // v1.1.0 需要你注意＋App 關掉時；v2.8.0 events

    // ───────────── 純邏輯 ─────────────
    function normTimes(v) {
        var arr = Array.isArray(v) ? v : String(v || '').split(/[,，、\s]+/);
        var out = [];
        arr.forEach(function (x) {
            var m = String(x || '').trim().match(/^(\d{1,2})[:：](\d{2})$/);
            if (!m) return;
            var h = +m[1], mi = +m[2];
            if (h > 23 || mi > 59) return;
            var t = pad(h) + ':' + pad(mi);
            if (out.indexOf(t) < 0) out.push(t);
        });
        return out.sort().slice(0, 6);
    }
    function norm(s) {
        s = s || {};
        var d = {};
        Object.keys(DEF).forEach(function (k) { d[k] = s[k] === undefined ? DEF[k] : s[k]; });
        d.enabled = !!d.enabled;
        d.times = normTimes(d.times); if (!d.times.length) d.times = DEF.times.slice();
        d.freq = ['daily', 'weekdays', 'custom'].indexOf(d.freq) >= 0 ? d.freq : 'daily';
        d.days = (Array.isArray(d.days) ? d.days : []).map(Number).filter(function (x) { return x >= 0 && x <= 6; });
        d.mail = ['gmail', 'outlook', 'both', 'gmail_only', 'none'].indexOf(d.mail) >= 0 ? d.mail : 'gmail';   // v2.8.0：支援本機 OWA .md（gmail 在啟用 OWA .md 時自動併入 Outlook）
        var fd = parseInt(d.followDays, 10); d.followDays = isFinite(fd) ? Math.max(1, Math.min(fd, 14)) : 3;
        ['events', 'inbox', 'follow', 'commit', 'sentSum', 'todos', 'catchup', 'triOn', 'triTg', 'away'].forEach(function (k) { d[k] = !!d[k]; });
        d.triEvery = [2, 3, 4, 6].indexOf(+d.triEvery) >= 0 ? +d.triEvery : 3;
        d.triFrom = normTimes([d.triFrom])[0] || '08:00'; d.triTo = normTimes([d.triTo])[0] || '22:00';
        return d;
    }
    function load() { try { return norm(JSON.parse(lsGet(LS) || '{}')); } catch (e) { return norm({}); } }
    // ★ v2.6.0-android.1：提醒設定全部裝置共用一份（對應電腦統一提醒的欄位；信箱、App 關掉時也提醒是手機自己的）
    var K_REM_AT = 'nova_rem_cfg_at', K_REM_BY = 'nova_rem_cfg_by', K_REM_PATCH = 'nova_rem_patch';
    var REM_APPLYING = false, remKickT = null;
    var REM_MAP = { enabled: 'enabled', freq: 'freq', days: 'days', catchup: 'catchup', inbox: 'inbox', follow: 'follow', followDays: 'followDays',
        commit: 'commit', sentSum: 'sentSum', todos: 'todos', triTg: 'tg', triTo: 'until', triEvery: 'every' };   // 手機欄位 → 共用欄位（times 另外處理）
    function remPhone(st) {   // 手機設定裡會共用的部分（換成共用欄位的名字）
        var o = {};
        Object.keys(REM_MAP).forEach(function (k) { o[REM_MAP[k]] = Array.isArray(st[k]) ? st[k].slice() : st[k]; });
        o.start = (st.times && st.times[0]) || '08:00';
        return o;
    }
    function remAt() { return parseInt(lsGet(K_REM_AT) || '0', 10) || 0; }
    function remPatch() { try { var p = JSON.parse(lsGet(K_REM_PATCH) || 'null'); return p && p.cfg && +p.at > 0 ? p : null; } catch (e) { return null; } }
    function save(d) {
        var prev = remPhone(load());
        lsSet(LS, JSON.stringify(norm(d)));
        if (REM_APPLYING) return;
        var now = remPhone(load()), ch = {};
        Object.keys(now).forEach(function (k) { if (JSON.stringify(now[k]) !== JSON.stringify(prev[k])) ch[k] = now[k]; });
        if (!Object.keys(ch).length) return;
        if (ch.every !== undefined) ch.unit = 'h';   // 手機只有「每 N 小時」
        var p = remPatch() || { at: 0, cfg: {} };
        Object.keys(ch).forEach(function (k) { p.cfg[k] = ch[k]; });
        p.at = Date.now();
        lsSet(K_REM_PATCH, JSON.stringify(p)); lsSet(K_REM_AT, String(p.at)); lsSet(K_REM_BY, '這支手機');
        clearTimeout(remKickT);
        remKickT = setTimeout(function () { try { if (cloudReady()) phoneSync(false); syncAway(); } catch (e) { /* */ } }, 1500);
    }
    function applyShared(rc) {   // 雲端那份比手機新 → 換算成手機的欄位套用（不算手機的修改）
        if (!rc || typeof rc !== 'object' || !rc.cfg || typeof rc.cfg !== 'object') return false;
        var at = +rc.at || 0, p = remPatch();
        if (p && at >= p.at) lsRemove(K_REM_PATCH);   // 雲端已經收下（或有更新的）→ 不用再送
        if (at <= 0 || at <= remAt()) return false;
        var c = rc.cfg, st = load(), before = JSON.stringify(remPhone(st));
        Object.keys(REM_MAP).forEach(function (k) { var v = c[REM_MAP[k]]; if (v !== undefined && v !== null && k !== 'triEvery') st[k] = v; });
        if (c.enabled !== undefined) st.triOn = !!c.enabled;   // 統一提醒只有一個開關
        if (c.start) { st.times = [c.start]; st.triFrom = c.start; }
        if (c.every !== undefined && c.unit !== 'd') { var ev = +c.every || 3; st.triEvery = [2, 3, 4, 6].reduce(function (b, x) { return Math.abs(x - ev) < Math.abs(b - ev) ? x : b; }, 3); }
        REM_APPLYING = true;
        try { save(st); } finally { REM_APPLYING = false; }
        lsSet(K_REM_AT, String(at)); lsSet(K_REM_BY, String(rc.name || '雲端'));
        if (JSON.stringify(remPhone(load())) !== before) { if (load().enabled) start(); syncAway(); renderSettings(); }
        return true;
    }
    function remByText() {
        var at = remAt(), by = lsGet(K_REM_BY) || '';
        if (at <= 1) return by ? '目前沿用 ' + by + ' 的設定。' : '';
        return '上次由 ' + by + ' 於 ' + fmtDate(new Date(at)) + ' 修改。';
    }
    function dayAllowed(st, d) {
        var w = d.getDay();
        if (st.freq === 'weekdays') return w >= 1 && w <= 5;
        if (st.freq === 'custom') return st.days.indexOf(w) >= 0;
        return true;
    }
    // 回傳現在該跑的提醒時間（'HH:MM'），以及錯過太久要標記跳過的時間
    function dueSlots(st, now, last) {
        var today = dayKey(now), run = null, skip = [];
        if (!dayAllowed(st, now)) return { run: null, skip: [] };
        st.times.forEach(function (t) {
            if (run || (last[t] === today)) return;
            var p = t.split(':'), due = new Date(now); due.setHours(+p[0], +p[1], 0, 0);
            if (now < due) return;
            var limit = st.catchup ? Math.min(due.getTime() + CATCHUP_H * 3600000, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).getTime()) : due.getTime() + 15 * 60000;
            if (now.getTime() > limit) skip.push(t); else run = t;
        });
        return { run: run, skip: skip };
    }
    function nextRun(st, now, last) {
        for (var i = 0; i < 8; i++) {
            var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
            if (!dayAllowed(st, d)) continue;
            for (var j = 0; j < st.times.length; j++) {
                var p = st.times[j].split(':'), due = new Date(d); due.setHours(+p[0], +p[1], 0, 0);
                if (i === 0 && (due < now || last[st.times[j]] === dayKey(now))) continue;
                return due;
            }
        }
        return null;
    }
    // 去掉回信裡引用的舊信
    function stripQuoted(t) {
        var lines = String(t || '').split(/\r?\n/), out = [];
        for (var i = 0; i < lines.length; i++) {
            var l = lines[i];
            if (/^\s*>/.test(l)) continue;
            if (/^\s*(On .+wrote:|.+於.+寫道[:：]|-{2,}\s*Original Message\s*-{2,}|-{2,}\s*原始郵件\s*-{2,}|寄件者[:：]|From:\s)/i.test(l)) break;
            out.push(l);
        }
        return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    function daysAgo(iso, now) { var t = new Date(iso).getTime(); return isNaN(t) ? null : (now.getTime() - t) / 86400000; }
    function md(iso) { var d = new Date(iso); return isNaN(d) ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    var clip = function (s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
    var AD_CATS = ['promotions', 'social', 'forums'];

    // 整理成交給 AI 的資料（同時算出不靠 AI 也能列的部分）
    // v2.5.0：以現在時間重算排程管理項目（同桌面 v2.2.0 freshTodos／雲端 triage.fresh_todos）：重複的推到下一次，單次的時間已過標 overdue
    function recalcTodos(todos, now) {   // 桌面叫 freshTodos；手機的 freshTodos 是 v2.4.0「發提醒前先同步」，所以換名字
        var isAI = window._novaTodoIsAI || function (t) { return !!(t && (t.isAutoTask || t.isAutoSearch)); };
        var isDone = window._novaTodoIsDone || function (t) { return !!t.done; };
        var nowMs = now.getTime();
        return (todos || []).filter(function (t) { return t && !isAI(t) && !isDone(t); }).map(function (t) {
            var due = t.alertTime ? new Date(t.alertTime).getTime() : 0, rep = +t.repeatInterval || 0;
            if (isNaN(due)) due = 0;
            if (due && rep > 0 && due <= nowMs) due += (Math.floor((nowMs - due) / rep) + 1) * rep;
            return { id: t.id, text: t.text, due_ms: due, overdue: !!(due && due < nowMs) };
        });
    }
    // v2.8.0：整理今天接下來與明天的行程（對齊桌面 nova-digest.js／雲端 digest.shape_events）
    function shapeEvents(events, now) {
        var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();
        var t1 = t0 + 86400000, t2 = t0 + 2 * 86400000, nowMs = now.getTime();
        var today = [], tomorrow = [], seen = {};
        (events || []).forEach(function (e) {
            if (!e || e.meeting_status === 5 || e.meeting_status === 7 || e.response === 4 || e.response === 'declined') return;
            var ad = !!e.all_day;
            var s = ad ? new Date(String(e.start || '').slice(0, 10) + 'T00:00:00').getTime() : new Date(e.start).getTime();
            if (isNaN(s)) return;
            var en = e.end ? (ad ? new Date(String(e.end).slice(0, 10) + 'T00:00:00').getTime() : new Date(e.end).getTime()) : s;
            if (isNaN(en) || (ad && en <= s)) en = ad ? s + 86400000 : s;
            if (en <= nowMs && !(ad && s >= t0 && s < t1)) return;
            var sig = String(e.summary || '').trim().toLowerCase() + '@' + (ad ? String(e.start || '').slice(0, 10) : String(s));
            if (seen[sig]) return;
            seen[sig] = 1;
            var ds = new Date(s), de = new Date(en);
            var timeStr = ad ? '整天' : (pad(ds.getHours()) + ':' + pad(ds.getMinutes()) + (en > s ? '–' + pad(de.getHours()) + ':' + pad(de.getMinutes()) : ''));
            var row = { summary: e.summary || '(無標題)', time: timeStr, place: e.location || '', _s: s };
            if (s < t1 && en > t0) {
                if (!ad) row.in_min = Math.round((s - nowMs) / 60000);
                today.push(row);
            } else if (s >= t1 && s < t2) {
                tomorrow.push(row);
            }
        });
        today.sort(function (a, b) { return a._s - b._s; });
        tomorrow.sort(function (a, b) { return a._s - b._s; });
        today.forEach(function (x) { delete x._s; });
        tomorrow.forEach(function (x) { delete x._s; });
        return { today: today, tomorrow: tomorrow };
    }
    function effectiveMailMode(st) {
        var m = (st && st.mail) || 'gmail';
        if (m === 'none') return 'none';
        if (m === 'gmail_only') return 'gmail';
        var owaOn = !!(window.NovaOutlookMd && window.NovaOutlookMd.enabled && window.NovaOutlookMd.enabled());
        if (m === 'gmail' && owaOn) return 'both';
        return m;
    }
    async function outlookMdDigest(hours, sentDays) {
        var M = window.NovaOutlookMd;
        if (!M || !M.enabled()) throw new Error('尚未啟用本機 OWA Markdown 讀取');
        var snap = await M.readSnapshot();
        var nowMs = Date.now(), inCut = nowMs - hours * 3600000, sentCut = nowMs - Math.max(1, sentDays) * 86400000;
        var inbox = (snap.inbox || []).filter(function (x) { var t = new Date(x.received).getTime(); return isNaN(t) || t >= inCut; });
        var sent = sentDays > 0 ? (snap.sent || []).filter(function (x) { var t = new Date(x.sent).getTime(); return isNaN(t) || t >= sentCut; }) : [];
        return { source: 'outlook', inbox: inbox, sent: sent, events: snap.events || [], updatedAt: snap.updatedAt, updatedIso: snap.updatedIso };
    }
    function buildData(st, mails, todos, now, events, urgent) {
        var y0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1), y1 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        var inbox = [], follow = [], sentY = [], sentAll = [];
        mails.forEach(function (m) {
            var tag = mails.length > 1 ? (m.source === 'gmail' ? 'Gmail' : 'Outlook') : (m.source === 'outlook' ? 'Outlook' : '');
            (m.inbox || []).forEach(function (x) {
                var fromDisp = x.from + (tag === 'Outlook' && String(x.from || '').indexOf('Outlook') < 0 ? '（Outlook）' : '');
                inbox.push({ src: tag, from: fromDisp, subject: x.subject, at: md(x.received), unread: !!x.unread, important: !!x.important,
                    ad: AD_CATS.indexOf(x.category) >= 0, text: clip(stripQuoted(x.body || x.snippet), 500), att: (x.attachments || []).slice(0, 5) });
            });
            (m.sent || []).forEach(function (x) {
                var age = daysAgo(x.sent, now), body = clip(stripQuoted(x.body || x.snippet), 500);
                var row = { src: tag, to: x.to, subject: x.subject, at: md(x.sent), days: age == null ? null : Math.round(age), text: body };
                sentAll.push(row);
                var t = new Date(x.sent);
                if (t >= y0 && t < y1) sentY.push(row);
                if (x.latest_in_thread !== false && x.replied === false && age != null && age >= st.followDays && x.to) follow.push(row);
            });
        });
        // v2.5.0：時間已過的單次項目不列，只算數量；依時間排，沒設時間的放最後
        var fr = recalcTodos(todos, now), live = fr.filter(function (t) { return !t.overdue; }), pastN = fr.length - live.length;
        var td = live.sort(function (a, b) { return (a.due_ms || 1e15) - (b.due_ms || 1e15); }).slice(0, 40).map(function (t) {
            return { text: clip(t.text, 200), due: t.due_ms ? md(new Date(t.due_ms).toISOString()) : '' };
        });
        var evs = st.events !== false ? shapeEvents(events || [], now) : { today: [], tomorrow: [] };
        var urg = Array.isArray(urgent) ? urgent.filter(Boolean).slice(0, 12) : [];
        if (!urg.length && st.inbox) {
            // 挑出明確緊急／未讀且重要的來信或 60 分鐘內開始的行程作為「現在就要處理」候選
            evs.today.forEach(function (e) { if (typeof e.in_min === 'number' && e.in_min >= -5 && e.in_min <= 60) urg.push('⏰ ' + e.time + ' ' + e.summary + (e.place ? '（' + e.place + '）' : '')); });
            inbox.forEach(function (x) { if (!x.ad && x.important && x.unread && urg.length < 8) urg.push(x.from + '・' + x.subject); });
        }
        return { urgent: urg, evToday: evs.today, evTomorrow: evs.tomorrow, events: evs.today.concat(evs.tomorrow),
            inbox: st.inbox ? inbox : [], follow: st.follow ? follow : [], sentY: st.sentSum ? sentY : [], sentAll: st.commit ? sentAll : [], todos: st.todos ? td : [], pastN: st.todos ? pastN : 0 };
    }

    function buildPrompt(st, data, errs, now, slot) {
        var parts = [];
        parts.push('你是使用者的私人助理，現在要寫「每日提醒」。只做整理，不執行任何動作（不寄信、不建草稿、不改任何東西）。');
        parts.push('現在時間：' + now.toLocaleString('zh-TW', { hour12: false }) + '（' + slot + ' 的提醒；彙整 Gmail／Outlook 信件、Google／Outlook 行事曆與未完成事項；寄件人標（Outlook）的是公司 Outlook 信箱）');
        parts.push('請用繁體中文（台灣）、Markdown、手機上好讀。只根據下面的資料寫，不要編造；沒有內容的段落整段省略（不要寫「無」）。'
            + '提到信件時寫出寄件人／收件人與主旨，讓使用者找得到。總長度盡量在 650 字內。段落順序（對齊桌面版）：');
        var secs = [];
        if (data.urgent && data.urgent.length) secs.push('### 🔔 現在就要處理 —— 「現在就要處理」的急件或即將開始的會議，每項一行簡短列出');
        if (data.evToday && data.evToday.length) secs.push('### 📅 今日行程 —— 「今天接下來的行程」依時間列出（時間・名稱・地點）；30 分鐘內開始的標「⏰ 快開始了」');
        if (data.evTomorrow && data.evTomorrow.length) secs.push('### 📆 明日行程 —— 「明天的行程」依時間列出（時間・名稱・地點）');
        if (st.inbox) secs.push('### 📬 需要你處理的來信 —— 從「收件匣」挑出需要回覆、決定或有期限的信（每封一行：誰・主旨・要你做什麼）；廣告、電子報、通知類（ad=true 或明顯是自動通知）不要列，最後用一句話帶過其餘封數');
        if (st.follow) secs.push('### ⏳ 等對方回覆 —— 「等回覆候選」裡的信都是你寄出超過 ' + st.followDays + ' 天、對方還沒回的；列出值得追的（收件人・主旨・寄出幾天），明顯不需要回的（例如純通知、謝謝信）不要列');
        if (st.commit) secs.push('### 🤝 你答應要做的事 —— 從「你寄出的信」找出你承諾要做的事（例如「我週五前寄給你」），寫出事項、對象、期限（信裡有的話），只列明確的承諾');
        if (st.sentSum) secs.push('### 📤 昨天寄出 —— 用 1～4 行概括昨天寄了哪些信');
        if (st.todos) secs.push('### ✅ 未完成事項 —— 「未完成事項」依時間列出（都是還沒到時間或沒設時間的）' + (data.pastN ? '；最後一行寫「另有 ' + data.pastN + ' 項時間已過、還沒勾完成（到排程管理整理）」' : ''));   // v2.5.0
        if (data.later && data.later.length) secs.push('### 📌 之前累積的次要事項 —— 「之前累積的次要事項」是這段時間檢查時判斷不急的事，挑還值得注意的列出（最多 6 項），已經過時或重複的略過');
        secs.push('### 🎯 今天建議做 —— 綜合以上，最多 3 件，最重要的放第一');
        parts.push(secs.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n'));
        if (errs.length) parts.push('資料讀取問題（在最後用一行提醒使用者）：' + errs.join('；'));
        var payload = {};
        if (data.urgent && data.urgent.length) payload['現在就要處理'] = data.urgent;
        if (data.evToday && data.evToday.length) payload['今天接下來的行程'] = data.evToday;
        if (data.evTomorrow && data.evTomorrow.length) payload['明天的行程'] = data.evTomorrow;
        if (st.inbox) payload['收件匣'] = data.inbox;
        if (st.follow) payload['等回覆候選'] = data.follow;
        if (st.commit) payload['你寄出的信'] = data.sentAll.slice(0, 30);
        if (st.sentSum) payload['昨天寄出'] = data.sentY.map(function (x) { return { to: x.to, subject: x.subject, at: x.at }; });
        if (st.todos) payload['未完成事項'] = data.todos;
        if (data.later && data.later.length) payload['之前累積的次要事項'] = data.later;   // ★ v1.1.0
        parts.push('資料（JSON）：\n' + JSON.stringify(payload));
        return parts.join('\n\n');
    }

    // 不經 AI 的條列版（AI 失敗時用）
    function fallbackText(st, data, errs) {
        var out = [];
        var evLine = function (e) { return '- ' + e.time + ' ' + e.summary + (e.place ? '（' + e.place + '）' : ''); };
        if (data.urgent && data.urgent.length) out.push('### 🔔 現在就要處理\n' + data.urgent.map(function (x) { return '- ' + x; }).join('\n'));
        if (data.evToday && data.evToday.length) out.push('### 📅 今日行程\n' + data.evToday.map(evLine).join('\n'));
        if (data.evTomorrow && data.evTomorrow.length) out.push('### 📆 明日行程\n' + data.evTomorrow.map(evLine).join('\n'));
        if (st.inbox) {
            var keep = data.inbox.filter(function (x) { return !x.ad; });
            if (keep.length) out.push('### 📬 需要你處理的來信（' + keep.length + ' 封' + (data.inbox.length > keep.length ? '，另有 ' + (data.inbox.length - keep.length) + ' 封廣告／社群' : '') + '）\n'
                + keep.slice(0, 15).map(function (x) { return '- ' + (x.unread ? '🔵 ' : '') + x.from + '・' + x.subject + (x.at ? '（' + x.at + '）' : ''); }).join('\n'));
        }
        if (st.follow && data.follow.length) out.push('### ⏳ 等對方回覆\n' + data.follow.slice(0, 12).map(function (x) { return '- ' + x.to + '・' + x.subject + '（' + x.days + ' 天前寄出）'; }).join('\n'));
        if (st.sentSum && data.sentY.length) out.push('### 📤 昨天寄出（' + data.sentY.length + ' 封）\n' + data.sentY.slice(0, 10).map(function (x) { return '- ' + x.to + '・' + x.subject; }).join('\n'));
        if (st.todos && (data.todos.length || data.pastN)) out.push('### ✅ 未完成事項' + data.todos.map(function (x) { return '\n- ' + x.text + (x.due ? '（' + x.due + '）' : ''); }).join('')
            + (data.pastN ? '\n（另有 ' + data.pastN + ' 項時間已過、還沒勾完成，到排程管理整理）' : ''));   // v2.5.0
        if (st.commit) out.push('_（「你答應要做的事」需要 AI 判讀，這次 AI 沒有回應所以略過）_');
        if (!out.length) out.push('今天沒有需要提醒的事 🎉');
        if (errs.length) out.push('⚠️ ' + errs.join('；'));
        return out.join('\n\n');
    }

    // ───────────── Gmail（手機直接讀；對應桌面 main.py 的 _gmail_digest_core）─────────────
    function b64dec(s) {
        try { var bin = atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')); var by = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(by); } catch (e) { return ''; }
    }
    function htmlToText(h) {
        return String(h || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
            .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n');
    }
    function parseMsg(m, bodyChars) {
        var H = {}; ((m.payload && m.payload.headers) || []).forEach(function (h) { var k = String(h.name || '').toLowerCase(); if (!(k in H)) H[k] = h.value || ''; });
        var plainT = '', htmlT = '', att = [];
        (function walk(p) {
            if (!p) return; var mt = p.mimeType || '';
            if (p.filename && p.body && (p.body.attachmentId || p.body.size)) att.push(p.filename);
            else if (mt === 'text/plain' && p.body && p.body.data && !plainT) plainT = b64dec(p.body.data);
            else if (mt === 'text/html' && p.body && p.body.data && !htmlT) htmlT = b64dec(p.body.data);
            (p.parts || []).forEach(walk);
        })(m.payload);
        var body = (plainT || htmlToText(htmlT) || '').replace(/\r/g, '').trim();
        var ms = parseInt(m.internalDate, 10) || 0;
        var labels = m.labelIds || [];
        return { id: m.id, thread_id: m.threadId || '', from: H.from || '', to: H.to || '', cc: H.cc || '', subject: H.subject || '（無主旨）',
            at: ms ? new Date(ms).toISOString() : '', ms: ms, labels: labels, unread: labels.indexOf('UNREAD') >= 0, snippet: m.snippet || '',
            body: body.slice(0, Math.max(bodyChars, 1)), attachments: att.slice(0, 8) };
    }
    async function gget(url) {
        var G = window.NovaGoogle; if (!G || !G._raw) throw new Error('Google 整合模組沒有載入');
        var r = await G._raw(url), t = await r.text(), j = null;
        try { j = JSON.parse(t); } catch (e) { j = null; }
        if (!r.ok) throw new Error(((j && j.error && (j.error.message || j.error)) || ('HTTP ' + r.status)) + '');
        return j || {};
    }
    async function pool(items, n, fn, deadline) {
        var out = new Array(items.length), i = 0, cut = false;
        async function worker() { while (i < items.length) { if (Date.now() > deadline) { cut = true; return; } var k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } } }
        var ws = []; for (var w = 0; w < Math.min(n, items.length); w++) ws.push(worker());
        await Promise.all(ws);
        return { out: out, cut: cut || i < items.length };
    }
    async function gmailDigest(hours, sentDays, opts) {
        opts = opts || {};
        var G = window.NovaGoogle;
        if (!G || !G._connected || !G._connected()) throw new Error('還沒連接 Google（請到 Google 整合 → 連接，勾選「Gmail 唯讀」）');
        if (G._has && !G._has('gmail')) throw new Error('目前的 Google 授權不含 Gmail（請到 Google 整合重新連接並勾選「Gmail 唯讀」）');
        var now = opts.now || new Date(), deadline = Date.now() + (opts.budgetMs || 45000), max = opts.max || 40, bodyChars = opts.bodyChars || 600, truncated = false;
        var BASEU = 'https://gmail.googleapis.com/gmail/v1/users/me/';
        async function ids(label, afterMs) {
            var q = 'after:' + Math.floor(afterMs / 1000), out = [], tok = '';
            while (out.length < max) {
                var j = await gget(BASEU + 'messages?labelIds=' + label + '&maxResults=' + Math.min(100, max - out.length) + '&q=' + encodeURIComponent(q) + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
                out = out.concat((j.messages || []).map(function (m) { return m.id; }));
                tok = j.nextPageToken || ''; if (!tok) break;
            }
            return out.slice(0, max);
        }
        var inIds = await ids('INBOX', now.getTime() - hours * 3600000);
        var r1 = await pool(inIds, 6, async function (id) { return parseMsg(await gget(BASEU + 'messages/' + id + '?format=full'), bodyChars); }, deadline);
        if (r1.cut) truncated = true;
        var inbox = r1.out.filter(Boolean).filter(function (p) { return p.labels.indexOf('SENT') < 0 && p.labels.indexOf('DRAFT') < 0; }).map(function (p) {
            var cat = (p.labels.filter(function (x) { return /^CATEGORY_/.test(x); })[0] || '').slice(9).toLowerCase();
            return { id: p.id, thread_id: p.thread_id, from: p.from, to: p.to, subject: p.subject, received: p.at, unread: p.unread, category: cat,
                important: p.labels.indexOf('IMPORTANT') >= 0, snippet: p.snippet, body: p.body, attachments: p.attachments };
        });
        var sent = [];
        if (opts.noSent) { /* 「需要你注意」只看收件匣 */ }
        else if (Date.now() < deadline) {
            var sIds = await ids('SENT', now.getTime() - sentDays * 86400000);
            var r2 = await pool(sIds, 6, async function (id) { return parseMsg(await gget(BASEU + 'messages/' + id + '?format=full'), bodyChars); }, deadline);
            if (r2.cut) truncated = true;
            var thCache = {};
            var list = r2.out.filter(Boolean).filter(function (p) { return p.labels.indexOf('DRAFT') < 0; });
            var tids = []; list.forEach(function (p) { if (p.thread_id && tids.indexOf(p.thread_id) < 0) tids.push(p.thread_id); });
            var r3 = await pool(tids, 6, async function (tid) { thCache[tid] = await gget(BASEU + 'threads/' + tid + '?format=metadata&metadataHeaders=From'); return 1; }, deadline);
            if (r3.cut) truncated = true;
            sent = list.map(function (p) {
                var replied = null, replyFrom = '', latestMine = true, th = thCache[p.thread_id], tm = (th && th.messages) || [];
                if (tm.length) {
                    replied = false;
                    tm.forEach(function (m) {
                        var mms = parseInt(m.internalDate, 10); if (!isFinite(mms)) return;
                        var labs = m.labelIds || [];
                        if (mms <= p.ms || labs.indexOf('DRAFT') >= 0) return;
                        if (labs.indexOf('SENT') >= 0) latestMine = false;
                        else { replied = true; var h = ((m.payload && m.payload.headers) || []).filter(function (x) { return String(x.name).toLowerCase() === 'from'; })[0]; if (h) replyFrom = h.value || replyFrom; }
                    });
                }
                return { id: p.id, thread_id: p.thread_id, to: p.to, cc: p.cc, subject: p.subject, sent: p.at, snippet: p.snippet, body: p.body, attachments: p.attachments,
                    replied: replied, reply_from: replyFrom, latest_in_thread: latestMine };
            });
        } else truncated = true;
        return { source: 'gmail', inbox: inbox, sent: sent, inbox_hours: hours, sent_days: sentDays, truncated: truncated, generated: now.toISOString() };
    }

    // ───────────── AI 整理 ─────────────
    function geminiKey() { try { return (window.appState && appState.keys && appState.keys.gemini) || lsGet('nova_key_gemini') || ''; } catch (e) { return ''; } }
    function flashModel() {
        var list = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
        for (var i = 0; i < list.length; i++) { try { if (!window.novaModelEnabled || window.novaModelEnabled(list[i])) return list[i]; } catch (e) { return list[i]; } }
        return window.NOVA_GEMINI_MODEL_DEFAULT || 'gemini-3.6-flash';
    }
    async function callGemini(prompt) {
        var key = geminiKey(), model = flashModel(), ver = (typeof window._novaDrGeminiApiVer === 'function') ? window._novaDrGeminiApiVer(model) : 'v1beta';
        var gen = { maxOutputTokens: 4096 };
        try { var th = window._novaDrThinkingConfig && window._novaDrThinkingConfig(model, 'low'); if (th) gen.thinkingConfig = th; } catch (e) { /* */ }
        var ctl = new AbortController(), timer = setTimeout(function () { try { ctl.abort(); } catch (e) { /* */ } }, 120000), res;
        try {
            res = await fetch('https://generativelanguage.googleapis.com/' + ver + '/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
                body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gen }) });
        } finally { clearTimeout(timer); }
        var raw = await res.text(), data = null; try { data = JSON.parse(raw); } catch (e) { data = null; }
        if (!res.ok) throw new Error('Gemini 錯誤 ' + res.status + '：' + (((data && data.error && data.error.message) || raw) + '').slice(0, 120));
        var cand = ((data && data.candidates) || [])[0] || {};
        return ((cand.content && cand.content.parts) || []).filter(function (p) { return p && p.text && !p.thought; }).map(function (p) { return p.text; }).join('');
    }
    async function summarize(prompt) {
        var text;
        if (geminiKey()) text = await callGemini(prompt);
        else if (typeof window.fetchAIResponse === 'function') {
            var res = await window.fetchAIResponse(prompt, (window.appState && appState.currentModel) || 'gemini', { enableSearch: false, isAnalysis: true, noChatDecor: true, rawUserText: '' });
            text = typeof res === 'string' ? res : (res && res.text);
        } else throw new Error('沒有可用的 AI（請設定 Gemini 金鑰）');
        text = String(text || '').replace(/^```(?:markdown|md)?\s*/i, '').replace(/```\s*$/, '').trim();
        if (!text || text === '(無文字)') throw new Error('AI 沒有回應內容');
        return text;
    }

    var S = { busy: false, lastTry: 0, timer: null, lastErr: '' };
    // v2.4.0：發提醒前先同步排程管理（Drive），拿到電腦那邊最新的勾選／刪除／修改
    function gsyncInfo() {
        var G = window.NovaGoogle;
        var on = lsGet('nova_gsync_enabled') === '1' && !!(G && G._connected && G._connected() && typeof G.sync === 'function');
        return { on: on, last: parseInt(lsGet('nova_gsync_last_ms') || '0', 10) || 0 };
    }
    function pendingTodoChanges() {
        var gi = gsyncInfo(); if (!gi.on) return 0;
        try { return ((window.appState && appState.todos) || []).filter(function (t) { return t && (+t._syncTs || 0) > gi.last; }).length; } catch (e) { return 0; }
    }
    async function freshTodos(maxWait) {
        var gi = gsyncInfo();
        if (!gi.on) return { ok: true, skipped: true };
        if (phoneLocked()) return { ok: false, why: '資料保管鎖定中', last: gi.last };
        var start = Date.now(), st0 = lsGet('nova_gsync_status') || '';
        try { window.NovaGoogle.sync(false); } catch (e) { return { ok: false, why: '同步沒有啟動', last: gi.last }; }
        while (Date.now() - start < maxWait) {
            await new Promise(function (r) { setTimeout(r, 500); });
            if (gsyncInfo().last >= start) return { ok: true };
            var st1 = lsGet('nova_gsync_status') || '';
            if (st1 !== st0 && /^❌/.test(st1)) return { ok: false, why: st1.replace(/^❌\s*/, '').slice(0, 60), last: gi.last };
        }
        return { ok: false, why: '同步逾時', last: gsyncInfo().last };
    }
    function staleNote(fr) { return '排程清單可能不是最新（' + fr.why + (fr.last ? '，上次同步 ' + fmtDate(new Date(fr.last)) : '') + '）'; }

    async function run(slot, manual) {
        if (S.busy) return { skipped: 'busy' };
        S.busy = true;
        var st = load(), now = new Date(), errs = [];
        try {
            var lastAt = parseInt(lsGet(K_LAST_AT) || '0', 10) || 0;
            var hours = lastAt ? Math.ceil((now.getTime() - lastAt) / 3600000) : 24;
            hours = Math.max(manual ? 24 : 12, Math.min(hours, 72));
            var sentDays = Math.max(3, Math.min(st.followDays * 2 + 1, 14));
            var mMode = effectiveMailMode(st);
            var needMail = mMode !== 'none' && (st.inbox || st.follow || st.commit || st.sentSum);
            var mails = [], events = [];
            if (needMail && (mMode === 'gmail' || mMode === 'both')) {
                try { mails.push(await gmailDigest(hours, sentDays)); }
                catch (e) { errs.push('Gmail 讀取失敗：' + String((e && e.message) || e).slice(0, 160)); }
            }
            if ((needMail && (mMode === 'outlook' || mMode === 'both')) || st.events !== false) {
                if (window.NovaOutlookMd && window.NovaOutlookMd.enabled()) {
                    try {
                        var om = await outlookMdDigest(hours, sentDays);
                        if (needMail && (mMode === 'outlook' || mMode === 'both')) mails.push(om);
                        if (st.events !== false && om.events && om.events.length) events = events.concat(om.events);
                    } catch (e) {
                        if (mMode === 'outlook' || mMode === 'both') errs.push('Outlook (.md) 讀取失敗：' + String((e && e.message) || e).slice(0, 140));
                    }
                }
            }
            if (st.events !== false) {
                try { events = events.concat(await fetchEvents(48)); } catch (e) { /* Google 行事曆未授權時略過 */ }
                try {
                    var c0 = clGet(), na0 = NA();
                    if (c0.calIds && c0.calIds.length && na0 && na0.readCal) {
                        var rc0 = await na0.readCal({ ids: c0.calIds, days: 2 });
                        if (rc0 && rc0.events) events = events.concat(rc0.events);
                    }
                } catch (e) { /* */ }
            }
            mails.forEach(function (m) { if (m.truncated) errs.push((m.source === 'outlook' ? 'Outlook' : 'Gmail') + ' 信件太多，這次只看了一部分'); });
            if (needMail && !mails.length && !st.todos && !events.length) throw new Error(errs.join('；'));
            if (st.todos) { var fr = await freshTodos(20000); if (!fr.ok) errs.push(staleNote(fr)); }   // v2.4.0：先拿最新的排程管理
            var data = buildData(st, mails, (window.appState && appState.todos) || [], now, events);
            var laterNow = laterList(); data.later = laterNow.slice(-20).map(function (x) { return x.line; });   // v1.1.0
            var body, viaAI = true;
            try { body = await summarize(buildPrompt(st, data, errs, now, slot || '手動')); }
            catch (e) { viaAI = false; body = fallbackText(st, data, errs.concat(['AI 整理失敗（' + String((e && e.message) || e).slice(0, 80) + '），以下是原始條列'])); }
            var keepIn = data.inbox.filter(function (x) { return !x.ad; }).length;
            var osBody = [st.inbox && needMail ? '新信 ' + keepIn + ' 封' : '', st.follow && needMail ? '等回覆 ' + data.follow.length + ' 封' : '',
                st.todos ? '未完成 ' + data.todos.length + ' 項' : ''].filter(Boolean).join('、') || '點開 NOVA 查看';
            var title = '☀️ 每日提醒（' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' + (slot || pad(now.getHours()) + ':' + pad(now.getMinutes())) + (manual ? '・手動' : '') + '）';
            if (window.NovaNotify) window.NovaNotify.post({ source: 'digest', title: title, body: body, osBody: osBody, tg: !!st.triTg && !cloudFine() });   // v2.6.0-android.1：手機自己發也推 Telegram
            else if (typeof window.addMessage === 'function') window.addMessage('**' + title + '**\n\n' + body, 'ai');
            if (!manual || !lastAt) lsSet(K_LAST_AT, String(now.getTime()));
            if (laterNow.length) { var keep = laterList().filter(function (x) { return x.at > now.getTime(); }); lsSet(K_LATER, JSON.stringify(keep)); }   // 已放進這次提醒的次要事項清掉
            S.lastErr = '';
            return { ok: true, viaAI: viaAI, errors: errs };
        } catch (e) {
            S.lastErr = String((e && e.message) || e);
            return { ok: false, error: S.lastErr };
        } finally { S.busy = false; }
    }

    function getLast() { try { return JSON.parse(lsGet(K_LAST) || '{}') || {}; } catch (e) { return {}; } }
    async function tick() {
        if (awayActive() && document.hidden) return;   // v1.1.0：App 在背景時交給原生端（NovaAway），避免兩邊都跑
        if (cloudFine()) return;   // v2.0.0：雲端在發提醒，手機不自己發
        if (phoneLocked()) return;   // v2.1.0：鎖定時不自己發
        var st = load(), now = new Date();
        if (st.enabled && !S.busy) {
            var last = getLast(), today = dayKey(now);
            var r = dueSlots(st, now, last);
            if (r.skip.length) { r.skip.forEach(function (t) { last[t] = today; }); lsSet(K_LAST, JSON.stringify(last)); }
            if (r.run && Date.now() - S.lastTry >= 5 * 60000) {   // 失敗後 5 分鐘再試（手動執行不算）
                S.lastTry = Date.now();
                var res = await run(r.run, false);
                if (res && res.ok) { last = getLast(); last[r.run] = today; lsSet(K_LAST, JSON.stringify(last)); syncAway(); }
                renderSettings();
                return;   // 一次 tick 只做一件事
            }
        }
        // v1.1.0：需要你注意
        if (!S.busy && !T.busy && triageDue(st, now) && Date.now() - T.lastTry >= 10 * 60000) {
            T.lastTry = Date.now();
            await triage(false);
            syncAway();
            renderSettings();
        }
    }
    function start() {
        if (S.timer) return;
        S.timer = setInterval(tick, 30000);
        setTimeout(function () { pullAway().then(function () { return phoneSync(true); }).then(tick); }, 20000);
        CL.timer = setInterval(function () { if (!document.hidden) phoneSync(false); }, 60000);   // v2.0.0：App 開著時每分鐘跟雲端同步
        setTimeout(function () { memTick(false); }, 60000); setInterval(function () { if (!document.hidden) memTick(false); }, 10 * 60000);   // v2.2.0 雲端記憶
        var wasLocked = phoneLocked();   // v2.1.0：解鎖 → 馬上取回鎖定期間的提醒
        setInterval(function () { var l = phoneLocked(); if (wasLocked && !l) phoneSync(false); wasLocked = l; }, 2000);
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') setTimeout(function () { pullAway().then(function () { return phoneSync(false); }).then(tick); }, 1500);   // 手機：回到前景先取回原生端的結果再檢查
            else syncAway();   // 進背景：把最新狀態交給原生端
        });
    }

    // ════════════════ v1.1.0：需要你注意（定期判斷，三級；純邏輯照桌面） ════════════════
    var K_TRI_LAST = 'nova_triage_last', K_TRI_SEEN = 'nova_triage_seen', K_LATER = 'nova_digest_later';
    var T = { busy: false, lastTry: 0, lastErr: '', lastNote: '' };
    function inHours(st, d) {
        var m = d.getHours() * 60 + d.getMinutes();
        var a = st.triFrom.split(':'), b = st.triTo.split(':');
        var s0 = +a[0] * 60 + +a[1], s1 = +b[0] * 60 + +b[1];
        return s0 <= s1 ? (m >= s0 && m < s1) : (m >= s0 || m < s1);
    }
    function seenList() { try { var a = JSON.parse(lsGet(K_TRI_SEEN) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function laterList() { try { var a = JSON.parse(lsGet(K_LATER) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    // Google 行事曆：接下來 hours 小時（含 10 分鐘前開始的）；沒有「行事曆」授權就回空陣列
    async function fetchEvents(hours) {
        var G = window.NovaGoogle;
        if (!G || !G._connected || !G._connected() || (G._has && !G._has('calendar'))) return [];
        var now = Date.now(), t0 = new Date(now - 10 * 60000).toISOString(), t1 = new Date(now + hours * 3600000).toISOString();
        var j = await gget('https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=30&timeMin=' + encodeURIComponent(t0) + '&timeMax=' + encodeURIComponent(t1));
        return (j.items || []).map(function (e) {
            var st0 = (e.start && (e.start.dateTime || e.start.date)) || '';
            return { id: e.id, summary: e.summary || '（無標題）', start: st0, all_day: !!(e.start && e.start.date && !e.start.dateTime), location: e.location || '' };
        });
    }
    // 收集候選（純邏輯可測：給 mails/events/desk/todos，回傳候選與必報）
    function triageCandidates(o) {
        var seen = o.seen || [], now = o.now || new Date(), cand = [], must = [];
        var has = function (k) { return seen.indexOf(k) >= 0; };
        (o.mails || []).forEach(function (m) {
            (m.inbox || []).forEach(function (x) {
                var k = 'm:' + (x.id || x.subject);
                if (has(k)) return;
                if (o.since && new Date(x.received).getTime() < o.since - 60000) return;
                if (AD_CATS.indexOf(x.category) >= 0) return;
                cand.push({ key: k, kind: '信件', from: x.from, subject: x.subject, at: md(x.received), important: !!x.important, text: clip(stripQuoted(x.body || x.snippet), 300) });
            });
        });
        (o.events || []).forEach(function (e) {
            var k = 'e:' + (e.id || e.summary) + '@' + e.start;
            if (has(k)) return;
            var t = new Date(e.start).getTime();
            if (isNaN(t) || e.all_day) return;
            var mins = Math.round((t - now.getTime()) / 60000);
            if (mins < -10 || mins > o.calHours * 60) return;
            cand.push({ key: k, kind: '行程', subject: e.summary, at: md(e.start), in_min: mins, place: e.location || '' });
        });
        var d = o.desk || { approvals: [], waitingGoals: [] };
        (d.approvals || []).forEach(function (a, i) {
            var k = 'a:' + a.id; if (has(k)) return;
            must.push({ key: k, line: '⏳ **等你決定 ' + (i + 1) + '**：' + clip(a.label || a.tool, 80) + (a.bot_name ? '（' + a.bot_name + '）' : '') });
        });
        (d.waitingGoals || []).forEach(function (g) {
            var k = 'g:' + g.id + ':' + clip(g.need_user, 40); if (has(k)) return;
            must.push({ key: k, line: '🎯 目標「' + g.title + '」在等你回覆：' + clip(g.need_user, 160) });
        });
        var isAI = window._novaTodoIsAI || function (t) { return !!(t && (t.isAutoTask || t.isAutoSearch)); };
        var isDone = window._novaTodoIsDone || function (t) { return !!t.done; };
        var day = dayKey(now);
        (o.todos || []).forEach(function (t) {
            if (!t || isAI(t) || isDone(t) || !t.alertTime) return;
            var due = new Date(t.alertTime), mins = Math.round((due.getTime() - now.getTime()) / 60000);
            var rp = +t.repeatInterval || 0;   // v2.5.0：重複的項目時間已過 → 看下一次（同桌面 v2.2.0）
            if (rp > 0 && due.getTime() <= now.getTime()) { due = new Date(due.getTime() + (Math.floor((now.getTime() - due.getTime()) / rp) + 1) * rp); mins = Math.round((due.getTime() - now.getTime()) / 60000); }
            if (isNaN(mins) || mins > o.calHours * 60 || mins < -24 * 60) return;   // v2.5.0：過時超過 24 小時的不再提
            var k = 'td:' + t.id + ':' + (mins < 0 ? day : 'soon'); if (has(k)) return;
            cand.push({ key: k, kind: '待辦', subject: clip(t.text, 120), at: md(due.toISOString()), overdue: mins < 0 });
        });
        return { cand: cand.slice(0, 40), must: must };
    }
    function triagePrompt(cand, now) {
        return ['你是使用者的私人助理，負責決定哪些事情「現在就要打擾使用者」。只回 JSON，不要其他文字。',
            '現在時間：' + now.toLocaleString('zh-TW', { hour12: false }),
            '把每一項分成三級：now＝現在就要知道（有期限、需要回覆或決定、重要的人、即將開始的會議、已逾期的待辦）；later＝不急，放進下一次每日提醒；ignore＝不用管（通知信、自動信、已處理）。寧可少打擾：不確定就放 later。',
            '每一項寫一行繁體中文 line（誰・什麼事・要你做什麼，30 字內）。',
            '回傳：{"now":[{"key":"","line":""}],"later":[{"key":"","line":""}]}',
            '資料：' + JSON.stringify(cand)].join('\n');
    }
    async function triage(manual) {
        if (T.busy) return { ok: false, error: 'busy' };
        T.busy = true;
        var st = load(), now = new Date(), errs = [];
        try {
            var last = parseInt(lsGet(K_TRI_LAST) || '0', 10) || 0;
            var hours = last ? Math.max(1, Math.min(Math.ceil((now.getTime() - last) / 3600000), 24)) : st.triEvery;
            var mails = [], events = [];
            var frT = await freshTodos(10000); if (!frT.ok) errs.push(staleNote(frT));   // v2.4.0
            var mModeT = effectiveMailMode(st);
            if (mModeT !== 'none') {
                if (mModeT === 'gmail' || mModeT === 'both') {
                    try { mails.push(await gmailDigest(hours, 0, { noSent: true, max: 30, bodyChars: 400, budgetMs: 30000 })); } catch (e) { errs.push('Gmail：' + String(e.message || e).slice(0, 80)); }
                }
                if ((mModeT === 'outlook' || mModeT === 'both') && window.NovaOutlookMd && window.NovaOutlookMd.enabled()) {
                    try {
                        var omT = await outlookMdDigest(hours, 0);
                        mails.push(omT);
                        if (omT.events && omT.events.length) events = events.concat(omT.events);
                    } catch (e) { errs.push('Outlook(.md)：' + String(e.message || e).slice(0, 80)); }
                }
                try { events = events.concat(await fetchEvents(3)); } catch (e) { /* 行事曆讀不到就略過 */ }
            }
            var seen = seenList();
            var c = triageCandidates({ mails: mails, events: events, desk: null, todos: (window.appState && appState.todos) || [], seen: seen, now: now, since: last, calHours: 3 });
            var nowLines = c.must.map(function (x) { return x.line; }), later = [];
            if (c.cand.length) {
                try {
                    var txt = await summarize(triagePrompt(c.cand, now));
                    var a = txt.indexOf('{'), b = txt.lastIndexOf('}');
                    var j = JSON.parse(txt.slice(a, b + 1));
                    (j.now || []).forEach(function (x) { if (x && x.line) nowLines.push('🔔 ' + String(x.line).slice(0, 120)); });
                    (j.later || []).forEach(function (x) { if (x && x.line) later.push(String(x.line).slice(0, 120)); });
                } catch (e) {
                    // AI 失敗：重要的信與即將開始的行程、已逾期的待辦直接當 now，其餘放 later
                    c.cand.forEach(function (x) {
                        var line = (x.kind === '信件' ? x.from + '・' + x.subject : x.kind === '行程' ? x.subject + '（' + x.in_min + ' 分鐘後）' : x.subject + (x.overdue ? '（已逾期）' : ''));
                        if (x.important || x.kind === '行程' || x.overdue) nowLines.push('🔔 ' + line); else later.push(line);
                    });
                }
            }
            if (later.length) { var L = laterList().concat(later.map(function (x) { return { line: x, at: now.getTime() }; })); lsSet(K_LATER, JSON.stringify(L.slice(-60))); }
            seen = seen.concat(c.cand.map(function (x) { return x.key; }), c.must.map(function (x) { return x.key; }));
            lsSet(K_TRI_SEEN, JSON.stringify(seen.slice(-400)));
            lsSet(K_TRI_LAST, String(now.getTime()));
            var posted = false;
            if (nowLines.length && window.NovaNotify) {
                window.NovaNotify.post({ source: 'attention', title: '🔔 需要你注意（' + nowLines.length + '）', os: true, tg: !!st.triTg && !cloudFine(),
                    body: nowLines.map(function (x) { return '- ' + x; }).join('\n') + (errs.length ? '\n\n⚠️ ' + errs.join('；') : ''),
                    osBody: nowLines.slice(0, 3).map(function (x) { return x.replace(/[*🔔⏳🎯]/g, '').trim(); }).join('；') });
                posted = true;
            }
            T.lastErr = errs.join('；'); T.lastNote = '現在要知道 ' + nowLines.length + '、留到每日提醒 ' + later.length;
            return { ok: true, posted: posted, now: nowLines.length, later: later.length, errors: errs };
        } catch (e) {
            T.lastErr = String((e && e.message) || e);
            return { ok: false, error: T.lastErr };
        } finally { T.busy = false; }
    }
    function triageDue(st, now) {
        if (!st.triOn || !inHours(st, now)) return false;
        var last = parseInt(lsGet(K_TRI_LAST) || '0', 10) || 0;
        return !last || now.getTime() - last >= st.triEvery * 3600000 - 60000;
    }

    // ════════════════ v1.1.0：App 關掉時（原生 NovaAway：鬧鐘＋JobScheduler） ════════════════
    function NA() { try { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NovaAway; } catch (e) { return null; } }
    function awayActive() { return !!NA() && load().away && (load().enabled || load().triOn || cloudReady()); }
    var AW = { status: null, lastSync: 0 };
    function awayConfig() {
        var st = load(), tok = null;
        try { tok = JSON.parse(lsGet('nova_google_tokens') || 'null'); } catch (e) { tok = null; }
        var G = window.NovaGoogle, gm = !!(G && G._has && G._has('gmail')), cal = !!(G && G._has && G._has('calendar'));
        var isAI = window._novaTodoIsAI || function (t) { return !!(t && (t.isAutoTask || t.isAutoSearch)); };
        var isDone = window._novaTodoIsDone || function (t) { return !!t.done; };
        var todos = ((window.appState && appState.todos) || []).filter(function (t) { return t && !isAI(t) && !isDone(t); }).slice(0, 60)
            .map(function (t) { return { id: String(t.id), text: String(t.text || '').slice(0, 200), alertTime: t.alertTime ? new Date(t.alertTime).getTime() || 0 : 0, rep: +t.repeatInterval || 0 }; });   // v2.5.0：多帶 rep（重複間隔）給原生端重算
        var ns = window.NovaNotify ? window.NovaNotify.settings() : { os: true };
        return {
            on: !!(st.away && (st.enabled || st.triOn || cloudReady())),
            cloud: (function () { var c = clGet(); return { on: cloudReady(), url: c.url, key: c.key, device: c.device, name: c.name, cursor: c.cursor === null ? -1 : c.cursor, calIds: c.calIds || [], hold: vaultSet(), remPatch: remPatch() }; })(),   // v2.0.0；v2.1.0 hold
            lockHide: vaultSet(),   // v2.1.0：設定了資料保管 → App 關著時（一定是鎖定）不跳提醒通知
            model: (function () { var list = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash']; for (var i = 0; i < list.length; i++) { try { if (!window.novaModelEnabled || window.novaModelEnabled(list[i])) return list[i]; } catch (e) { return list[i]; } } return 'gemini-3.6-flash'; })(),
            geminiKey: geminiKey(),
            google: { clientId: lsGet('nova_key_google_client_id') || '', secret: lsGet('nova_key_google_client_secret') || '', refresh: (tok && tok.refresh_token) || '', gmail: gm && st.mail !== 'none', calendar: cal && st.mail !== 'none' },
            tg: { token: (window.appState && appState.tgToken) || '', chat: (window.appState && appState.tgChatId) || '' },
            os: ns.os !== false,
            digest: { enabled: st.enabled, tg: !!st.triTg, remAt: remAt(), times: st.times, freq: st.freq, days: st.days, catchup: st.catchup, inbox: st.inbox, follow: st.follow, followDays: st.followDays,
                commit: st.commit, sentSum: st.sentSum, todos: st.todos, slots: getLast(), lastAt: parseInt(lsGet(K_LAST_AT) || '0', 10) || 0 },
            triage: { on: st.triOn, every: st.triEvery, from: st.triFrom, to: st.triTo, tg: st.triTg, last: parseInt(lsGet(K_TRI_LAST) || '0', 10) || 0, seen: seenList().slice(-400) },
            todos: todos, todosAt: Date.now(),   // v2.4.0：這份清單的時間（原生端標示／太舊就不用）
            later: laterList().slice(-20).map(function (x) { return x.line; })
        };
    }
    async function syncAway() {
        var na = NA(); if (!na) return null;
        try {
            var cfg = awayConfig();
            if (!cfg.on) { await na.configure({ config: { on: false } }); AW.lastSync = Date.now(); return { ok: true, off: true }; }
            var r = await na.configure({ config: cfg }); AW.lastSync = Date.now(); return r;
        } catch (e) { console.warn('[NovaDigest] 原生端同步失敗', e); return null; }
    }
    // 取回原生端在 App 關著時做的事：寫進通知對話（不再跳通知）、合併已提醒過的項目與次要事項
    var pulling = null;
    function pullAway() {
        var na = NA(); if (!na) return Promise.resolve(null);
        if (pulling) return pulling;
        pulling = (async function () {
            try {
                var r = await na.pull();
                var stn = (r && r.state) || {};
                var last = getLast(), slots = stn.slots || {};
                Object.keys(slots).forEach(function (k) { if (!last[k] || String(slots[k]) > String(last[k])) last[k] = slots[k]; });
                lsSet(K_LAST, JSON.stringify(last));
                if ((+stn.lastAt || 0) > (parseInt(lsGet(K_LAST_AT) || '0', 10) || 0)) lsSet(K_LAST_AT, String(+stn.lastAt));
                if ((+stn.triLast || 0) > (parseInt(lsGet(K_TRI_LAST) || '0', 10) || 0)) lsSet(K_TRI_LAST, String(+stn.triLast));
                if (Array.isArray(stn.seen) && stn.seen.length) { var sn = seenList(); stn.seen.forEach(function (k) { if (sn.indexOf(k) < 0) sn.push(k); }); lsSet(K_TRI_SEEN, JSON.stringify(sn.slice(-400))); }
                if (stn.laterClear) { lsSet(K_LATER, JSON.stringify(laterList().filter(function (x) { return x.at > +stn.laterClear; }))); }
                if (Array.isArray(stn.later) && stn.later.length) { var L = laterList().concat(stn.later.map(function (x) { return { line: String(x.line || x), at: +x.at || Date.now() }; })); lsSet(K_LATER, JSON.stringify(L.slice(-60))); }
                if (stn.cloudCursor !== undefined && +stn.cloudCursor > (clGet().cursor === null ? -1 : clGet().cursor)) clSet({ cursor: +stn.cloudCursor });   // v2.0.0
                if ((+stn.cloudOk || 0) > cloudOkAt()) lsSet(K_CLOUD_OK, String(+stn.cloudOk));
                if (stn.cloudDigest) clSet({ digest: stn.cloudDigest });
                if (stn.remCfg) { applyShared(stn.remCfg); if (typeof stn.remOn === 'boolean') clSet({ remOn: stn.remOn }); }   // v2.6.0-android.1
                (r && r.items || []).forEach(function (it) {
                    if (it.kind === 'rem_ack') { if (window.NovaNotify && window.NovaNotify.remAck) window.NovaNotify.remAck(it.payload || {}); return; }   // v2.0.0
                    if (it.cloud) { if (window.NovaNotify) window.NovaNotify.post({ source: it.kind === 'digest' ? 'digest' : 'attention', title: String(it.title || '').slice(0, 160), body: String(it.body || ''), os: false, tg: false, rem: it.rem }); return; }
                    if (window.NovaNotify) window.NovaNotify.post({ source: it.kind === 'attention' ? 'attention' : 'digest', title: String(it.title || '').slice(0, 160),
                        body: String(it.body || '') + '\n\n<sub>📴 App 關著時由背景執行（' + fmtDate(new Date(+it.at || Date.now())) + '）</sub>', os: false });
                });
                AW.status = r && r.status || AW.status;
                if (r && r.openNotify && window.NovaNotify) setTimeout(function () { window.NovaNotify.open(); }, 400);
                if (r && r.items && r.items.length) syncAway();
                return r;
            } catch (e) { console.warn('[NovaDigest] 取回原生端結果失敗', e); return null; }
            finally { pulling = null; }
        })();
        return pulling;
    }
    // ════════════════ v2.0.0：雲端分身（統一提醒）——手機當資料來源＋接收 ════════════════
    var K_CLOUD = 'nova_cloud_phone_v1', K_CLOUD_OK = 'nova_cloud_phone_ok';
    var CL = { held: 0, busy: false, lastErr: '', lastCalAt: 0, lastOwaAt: 0, lastOwaFileAt: 0, lastOwaNote: '', lastOwaErr: '', owaPerm: null, cals: null, calGranted: null, timer: null };
    function clRaw() { try { var d = JSON.parse(lsGet(K_CLOUD) || '{}'); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; } }
    function clGet() {
        var d = clRaw();
        if (!d.device) { d.device = 'a' + Math.random().toString(36).slice(2, 12); lsSet(K_CLOUD, JSON.stringify(d)); }
        return { on: !!d.on, url: String(d.url || '').trim().replace(/\/+$/, ''), key: String(d.key || '').trim(), device: d.device, name: String(d.name || '手機'),
            calIds: Array.isArray(d.calIds) ? d.calIds.map(String) : null, cursor: (d.cursor === undefined || d.cursor === null) ? null : +d.cursor, digest: d.digest || null,
            remOn: typeof d.remOn === 'boolean' ? d.remOn : null, ver: d.ver ? String(d.ver) : null };
    }
    function clSet(patch) { var d = clRaw(); Object.keys(patch).forEach(function (k) { d[k] = patch[k]; }); lsSet(K_CLOUD, JSON.stringify(d)); }
    function cloudReady() { var c = clGet(); return c.on && /^https?:\/\//.test(c.url) && !!c.key; }
    function cloudOkAt() { return parseInt(lsGet(K_CLOUD_OK) || '0', 10) || 0; }
    // 雲端 1 小時內同步成功過＝雲端在發提醒，這支手機不自己發
    function cloudFine() { return cloudReady() && Date.now() - cloudOkAt() < 60 * 60000; }
    function cloudPost(path, body, ms) {
        var c = clGet(), ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, ms || 30000);
        return fetch(c.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + c.key }, body: JSON.stringify(body || {}), signal: ctl.signal })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw new Error((j && j.detail) || ('HTTP ' + r.status)); return j || {}; }); })
            .finally(function () { clearTimeout(to); });
    }
    function cloudItem(it, os) {
        var p = it.payload || {};
        if (it.kind === 'rem_ack') { if (window.NovaNotify && window.NovaNotify.remAck) window.NovaNotify.remAck(p); return; }
        if (it.kind === 'notify' && window.NovaNotify) {
            // ★ v2.3.0：交辦結果（desk）與電腦分享的通知也收；來自別台的標明出處，不跳手機通知（避免每台都響）
            var src = p.source === 'digest' ? 'digest' : (p.source === 'desk' ? 'desk' : 'attention');
            var from = p.from_device ? '\n\n_（來自 ' + String(p.from_device) + '）_' : '';
            window.NovaNotify.post({ source: src, title: String(p.title || '☁️ 雲端分身').slice(0, 160), body: String(p.body || '') + from,
                os: p.from_device ? false : os, tg: false, rem: p.rem, osBody: String(p.body || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '').replace(/[*#]/g, '').replace(/\s+/g, ' ').slice(0, 200) });
        }
    }
    // ★ v2.3.0：通知對話交辦的結果交給雲端廣播（不送回這支手機）
    var FAN_Q = [], fanTimer = null, fanBusy = false;
    function deskFan(o) {
        o = o || {};
        var body = String(o.body || '').trim();
        if (!body || !cloudReady()) return false;
        FAN_Q.push({ cmd: String(o.cmd || '').slice(0, 200), body: body.slice(0, 20000), from: String(o.from || 'desk'), at: Date.now() });
        if (FAN_Q.length > 40) FAN_Q = FAN_Q.slice(-40);
        flushFan();
        return true;
    }
    async function flushFan() {
        if (fanBusy) return;
        fanBusy = true;
        try {
            while (FAN_Q.length) {
                var x = FAN_Q[0], c = clGet();
                if (Date.now() - x.at > 30 * 60000) { FAN_Q.shift(); continue; }
                try { await cloudPost('/sync/desk-fan', { device_id: c.device, phone: true, device_name: c.name, cmd: x.cmd, body: x.body, from: x.from }, 15000); FAN_Q.shift(); }
                catch (e) { break; }
            }
        } finally { fanBusy = false; }
        if (FAN_Q.length && !fanTimer) fanTimer = setTimeout(function () { fanTimer = null; flushFan(); }, 60000);
    }
    // v2.8.0：去重合併手機系統行事曆與本機 outlook_sync.md 內的 OWA 行事曆
    function mergeOcalEvents(sysEvs, mdEvs) {
        var out = [], seen = {};
        var add = function (e) {
            if (!e) return;
            var k = String(e.summary || '').trim().toLowerCase() + '@' + (e.all_day ? String(e.start || '').slice(0, 10) : String(e.start || '').slice(0, 16));
            if (seen[k]) return;
            seen[k] = 1;
            out.push(e);
        };
        (sysEvs || []).forEach(add);
        (mdEvs || []).forEach(add);
        return out.slice(0, 400);
    }
    // 上傳 Outlook 行事曆＋本機 OWA Markdown 信件（14 分鐘內送過且檔案沒更新就不重送）並取回提醒與已處理狀態
    async function phoneSync(force) {
        if (!cloudReady() || CL.busy) return null;
        CL.busy = true;
        try {
            var c = clGet(), body = { device_id: c.device, device_name: c.name }, calNote = '';
            if (c.cursor !== null) body.cursor = c.cursor;
            var rp = remPatch(); if (rp) body.rem_cfg = rp;   // v2.6.0-android.1：手機改過的共用提醒設定
            var hold = phoneLocked();   // v2.1.0：鎖定中不取回提醒
            if (hold) body.hold = true;

            var due14 = force || (Date.now() - CL.lastCalAt >= 14 * 60000);
            var sysEvs = [], mdSnap = null;
            var owaMod = window.NovaOutlookMd;
            if (owaMod && owaMod.enabled && owaMod.enabled() && (force || Date.now() - CL.lastOwaAt >= 14 * 60000)) {
                try {
                    mdSnap = await owaMod.readSnapshot();
                    CL.owaPerm = true;
                    var ageMs = Date.now() - (+mdSnap.updatedAt || 0);
                    if (ageMs <= 36 * 3600000 && (force || mdSnap.updatedAt !== CL.lastOwaFileAt || Date.now() - CL.lastOwaAt >= 14 * 60000)) {
                        await cloudPost('/sync/source', {
                            device_id: 'phone-' + c.device,
                            device_name: c.name + ' (OWA)',
                            outlook_mail: { inbox: mdSnap.inbox || [], sent: mdSnap.sent || [] }
                        }, 30000);
                        CL.lastOwaAt = Date.now();
                        CL.lastOwaFileAt = mdSnap.updatedAt;
                        CL.lastOwaNote = '已上傳雲端 ' + fmtDate(new Date(CL.lastOwaAt)) + '（收件 ' + mdSnap.inbox.length + '・未讀 ' + mdSnap.unreadCount + '・寄件 ' + mdSnap.sent.length + '・行程 ' + (mdSnap.events || []).length + '，快照 ' + String(mdSnap.updatedIso || '').slice(5, 16) + '）';
                        CL.lastOwaErr = '';
                    } else if (ageMs > 36 * 3600000) {
                        CL.lastOwaErr = 'outlook_sync.md 快照已超過 36 小時未更新（請檢查「OWA 常駐同步」App 是否仍在常駐）';
                    }
                } catch (oe) {
                    CL.lastOwaErr = String((oe && oe.message) || oe).slice(0, 120);
                    try { var acc = await owaMod.accessInfo(); CL.owaPerm = !!(acc && acc.granted); } catch (e2) { /* */ }
                }
            }

            var na = NA();
            if (c.calIds && c.calIds.length && na && na.readCal && due14) {
                try { var rc = await na.readCal({ ids: c.calIds, days: 7 }); sysEvs = (rc && rc.events) || []; }
                catch (e) { calNote = '讀手機行事曆失敗：' + String((e && e.message) || e).slice(0, 80); }
            }
            if ((due14 && c.calIds && c.calIds.length) || (mdSnap && mdSnap.events && mdSnap.events.length)) {
                body.ocal = { events: mergeOcalEvents(sysEvs, mdSnap ? mdSnap.events : []) };
            }

            var j = await cloudPost('/sync/phone', body, 30000);
            if (body.ocal) CL.lastCalAt = Date.now();
            if (!hold) { (j.items || []).forEach(function (it) { cloudItem(it, true); }); clSet({ cursor: j.cursor }); }
            var held = hold ? (+j.held || 0) : 0;   // ★ v2.3.0
            if (held > CL.held) { try { if (typeof window.showToast === 'function') window.showToast('🔒 有 ' + held + ' 則提醒等你解鎖：連點頂列 ∞ 三下輸入暗碼', 6000); } catch (e) { /* */ } }
            CL.held = held;
            clSet({ digest: j.digest || null, remOn: typeof j.rem_on === 'boolean' ? j.rem_on : null, ver: j.version ? String(j.version) : null });   // v2.7.0：記下雲端版本
            if (j.rem_cfg) applyShared(j.rem_cfg);   // v2.6.0-android.1
            if (j.cloud_memory) MM.cloud = j.cloud_memory;   // v2.2.0
            lsSet(K_CLOUD_OK, String(Date.now()));
            CL.lastErr = calNote;
            return j;
        } catch (e) { CL.lastErr = String((e && e.message) || e).slice(0, 160); return null; }
        finally { CL.busy = false; }
    }
    function phoneLocked() { try { return !!(window.NovaVaultApp && window.NovaVaultApp.blocked && window.NovaVaultApp.blocked()); } catch (e) { return false; } }
    function vaultSet() { try { return !!(window.NovaVaultApp && window.NovaVaultApp.configured && window.NovaVaultApp.configured()); } catch (e) { return false; } }
    function cloudGet(path, ms) {
        var c = clGet(), ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, ms || 20000);
        return fetch(c.url + path, { method: 'GET', headers: { 'Authorization': 'Bearer ' + c.key }, signal: ctl.signal })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw new Error((j && j.detail) || ('HTTP ' + r.status)); return j || {}; }); })
            .finally(function () { clearTimeout(to); });
    }
    // ═══ v2.1.0：雲端任務（網頁任務交給雲端、看即時畫面） ═══
    var TK = { list: null, err: '', timer: null, watch: null };
    function openExt(u) { try { var B = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Browser; if (B && B.open) { B.open({ url: u }); return; } } catch (e) { /* */ } window.open(u, '_system'); }
    async function loadTasks() {
        if (!cloudReady()) return;
        try { var r = await cloudGet('/sync/tasks', 15000); TK.list = r.tasks || []; TK.err = ''; }
        catch (e) { TK.err = String((e && e.message) || e).slice(0, 120); TK.list = TK.list || []; }
        var running = (TK.list || []).some(function (t) { return t.status === 'running' || t.status === 'queued'; });
        clearTimeout(TK.timer);
        if (running) TK.timer = setTimeout(function () { var box = document.getElementById('cl-tasks'); if (box) loadTasks().then(renderTasks); }, 10000);
    }
    async function cloudTask(text) {
        text = String(text || '').trim();
        if (!text) throw new Error('請寫要雲端做什麼');
        if (!cloudReady()) throw new Error('還沒連上雲端分身（設定 → AI 自主任務 → 最下方「☁️ 雲端分身」）');
        var r = await cloudPost('/sync/task', { text: text, device_id: clGet().device, device_name: clGet().name, source: '手機' }, 20000);
        var id = r && r.task && r.task.id, until = Date.now() + 3 * 60000;
        clearInterval(TK.watch);
        if (id) TK.watch = setInterval(async function () {   // 3 分鐘內一出現即時畫面就提示
            if (Date.now() > until) { clearInterval(TK.watch); return; }
            await loadTasks();
            var t = (TK.list || []).filter(function (x) { return x.id === id; })[0];
            if (!t || t.status === 'done' || t.status === 'failed' || t.status === 'stopped') { clearInterval(TK.watch); return; }
            if (t.live_url) { clearInterval(TK.watch); toast('👀 雲端開了瀏覽器：到「☁️ 雲端分身 → 雲端任務」按「即時畫面」觀看', 8000); renderTasks(); }
        }, 8000);
        loadTasks().then(renderTasks);
        return r;
    }
    async function cloudSlash(v) {
        var text = String(v || '').replace(/^\s*(\/cloud|雲端\s*[:：])/i, '').trim();
        if (!text) {
            try { if (typeof window.openSettings === 'function') window.openSettings(); if (typeof window.switchSettingsTab === 'function') window.switchSettingsTab('tab-autotask'); } catch (e) { /* */ }
            setTimeout(function () { var el = document.getElementById('cl-tasks'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 400);
            return;
        }
        try { await cloudTask(text); toast('☁️ 已交給雲端：' + text.slice(0, 30) + '（結果會在「📮 NOVA 通知」）', 6000); }
        catch (e) { toast('⚠️ 交給雲端失敗：' + ((e && e.message) || e), 7000); }
    }
    function tasksHtml() {
        var ST = { queued: '⏳ 排隊中', running: '▶ 進行中', done: '✅ 完成', failed: '⚠️ 失敗', stopped: '⏹ 已停止' };
        var ft = function (ms) { try { return ms ? new Date(ms).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; } catch (e) { return ''; } };
        var rows = (TK.list || []).slice(0, 10).map(function (t) {
            return '<div style="padding:4px 0;border-bottom:1px solid rgba(148,163,184,.15);font-size:12px;color:#cbd5e1">'
                + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b>' + (ST[t.status] || esc(t.status)) + '</b><span>' + esc(String(t.text || '').slice(0, 80)) + '</span>'
                + '<span class="text-[10px] text-slate-500">' + esc(t.source || '') + (t.device ? '・' + esc(t.device) : '') + '・' + ft(t.created) + '</span>'
                + (t.live_url ? '<button type="button" data-cl-live="' + esc(t.live_url) + '" class="px-2 py-1 rounded bg-sky-700 text-white text-xs">👀 即時畫面</button>' : '')
                + ((t.status === 'running' || t.status === 'queued') ? '<button type="button" data-cl-stop="' + esc(t.id) + '" class="px-2 py-1 rounded bg-slate-700 text-slate-200 text-xs">⏹ 停止</button>' : '') + '</div>'
                + (t.result ? '<details><summary class="text-[10px] text-slate-400">結果</summary><div style="white-space:pre-wrap">' + esc(String(t.result).slice(0, 1500)) + '</div></details>' : '') + '</div>';
        }).join('');
        return '<p class="text-[11px] text-slate-300" style="margin-top:6px">☁️ 雲端任務（網頁任務交給雲端做，可以看即時畫面）</p>'
            + '<div style="display:flex;gap:6px"><input type="text" id="cl-task-text" style="' + IN + 'flex:1;min-width:0" placeholder="例如：到某網站查某商品最新價格">'
            + '<button type="button" id="cl-task-go" class="px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs">交給雲端</button><button type="button" id="cl-task-refresh" class="px-2 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">🔄</button></div>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">也可以在聊天輸入框打「/cloud 任務內容」或「雲端：任務內容」。結果會回到「📮 NOVA 通知」與 Telegram；送出類（下單、送出表單）照樣在 Telegram 核准；要登入的網站要先在電腦版「🔑 登入網站」登入一次。</p>'
            + (TK.err ? '<p class="text-[10px] text-amber-400">讀不到雲端任務：' + esc(TK.err) + '</p>' : '')
            + (rows || '<p class="text-[10px] text-slate-500">（還沒有雲端任務）</p>');
    }
    function renderTasks() {
        var box = document.getElementById('cl-tasks');
        if (!box) return;
        var ae = document.activeElement, keep = ae && ae.id === 'cl-task-text' ? ae.value : null;
        if (keep !== null) return;   // 正在打字就不重畫
        box.innerHTML = tasksHtml();
        bindTasks(box);
    }
    function bindTasks(box) {
        var go = box.querySelector('#cl-task-go');
        if (go) go.onclick = async function () {
            var inp = box.querySelector('#cl-task-text'), b = this; b.disabled = true;
            try { await cloudTask(inp.value); inp.value = ''; toast('☁️ 已交給雲端（結果會在「📮 NOVA 通知」）', 5000); }
            catch (e) { toast('⚠️ ' + ((e && e.message) || e), 6000); }
            b.disabled = false; renderTasks();
        };
        var rf = box.querySelector('#cl-task-refresh'); if (rf) rf.onclick = function () { loadTasks().then(renderTasks); };
        box.querySelectorAll('[data-cl-live]').forEach(function (el) { el.onclick = function () { openExt(el.getAttribute('data-cl-live')); }; });
        box.querySelectorAll('[data-cl-stop]').forEach(function (el) {
            el.onclick = async function () { try { var r = await cloudPost('/sync/task/stop', { id: el.getAttribute('data-cl-stop') }, 20000); toast(r.ok ? '⏹ 已請雲端停止' : '⚠️ ' + (r.error || ''), 5000); } catch (e) { toast('⚠️ ' + ((e && e.message) || e), 6000); } loadTasks().then(renderTasks); };
        });
    }
    // ═══ v2.2.0：雲端記憶（同桌面 nova-cloud-sync.js v1.8.0） ═══
    var K_MEM = 'nova_cloud_mem_v1', MM = { busy: false, lastErr: '', lastNote: '', cloud: null, timer: null };
    function memCfg() { var d = {}; try { d = JSON.parse(lsGet(K_MEM) || '{}') || {}; } catch (e) { d = {}; } return { on: d.on !== false, hash: String(d.hash || ''), at: +d.at || 0, tried: +d.tried || 0 }; }
    function memSet(p) { var d = memCfg(); Object.keys(p).forEach(function (k) { d[k] = p[k]; }); lsSet(K_MEM, JSON.stringify(d)); }
    var MEM_SECRET = [/\bsk-[A-Za-z0-9_\-]{16,}/, /\bAIza[0-9A-Za-z_\-]{20,}/, /\bxai-[A-Za-z0-9]{16,}/, /\bgh[pousr]_[A-Za-z0-9]{20,}/, /\bBearer\s+[A-Za-z0-9._\-]{20,}/i,
        /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /(密碼|password|passwd|pwd|api[ _-]?key|金鑰|token|secret)\s*(是|為|[:：=])\s*\S{4,}/i, /\b(?:\d[ -]?){15,16}\b/, /\b[A-Z][12]\d{8}\b/];
    function memSecret(t) { for (var i = 0; i < MEM_SECRET.length; i++) if (MEM_SECRET[i].test(String(t || ''))) return true; return false; }
    var MEM_KW = { identity: 3, preference: 3, procedure: 2.5, project: 2, decision: 1.5, fact: 1, todo: 0.5 };
    var memClip = function (t, n) { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
    // core／epi 用桌面引擎的欄位名稱（entity、fact、hit_count、last_updated、use_count、x；summary、topic、created_at）
    function buildMemory(core, epi, now) {
        now = now || Date.now();
        var rows = [];
        (core || []).forEach(function (r) {
            if (!r || !r.entity) return;
            var x = (r.x && typeof r.x === 'object') ? r.x : {}, kind = MEM_KW[x.kind] ? x.kind : 'fact';
            var facts = (Array.isArray(x.facts) ? x.facts : []).filter(function (f) { return f && f.t && !f.until && !memSecret(f.t); }).map(function (f) { return String(f.t); });
            if (!facts.length && r.fact && !memSecret(r.fact)) facts = [String(r.fact)];
            if (!facts.length || memSecret(r.entity)) return;
            var t = memClip(facts.join('；'), 400), age = (now - (+r.last_updated || 0)) / 86400000;
            var score = (x.pinned ? 5 : 0) + MEM_KW[kind] + Math.log(1 + (+r.use_count || 0) + (+r.hit_count || 0)) + (age < 30 ? 1 : (age < 180 ? 0.4 : 0));
            rows.push({ e: memClip(r.entity, 60), k: kind, t: t, a: (Array.isArray(x.aliases) ? x.aliases : []).slice(0, 4).map(function (a) { return memClip(a, 30); }), p: x.pinned ? 1 : 0, s: Math.round(score * 100) / 100 });
        });
        rows.sort(function (a, b) { return b.s - a.s; });
        var items = [], total = 0;
        for (var i = 0; i < rows.length && items.length < 300; i++) { var len = rows[i].e.length + rows[i].t.length; if (total + len > 30000) continue; items.push(rows[i]); total += len; }
        var since = now - 30 * 86400000, eps = (epi || []).filter(function (e) { return e && e.summary && (+e.created_at || 0) >= since && !memSecret(e.summary); })
            .sort(function (a, b) { return (+b.created_at || 0) - (+a.created_at || 0); }).slice(0, 40)
            .map(function (e) { var d = new Date(+e.created_at); return { d: (d.getMonth() + 1) + '/' + d.getDate(), topic: memClip(e.topic, 60), summary: memClip(e.summary, 200) }; });
        return { v: 1, built: now, items: items, episodes: eps };
    }
    function b64(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
    async function memEncrypt(obj, syncKey) {
        var enc = new TextEncoder(), sub = (window.crypto || crypto).subtle;
        if (!sub) throw new Error('這個 WebView 不支援加密（crypto.subtle）');
        var base = await sub.importKey('raw', enc.encode(syncKey), 'HKDF', false, ['deriveKey']);
        var key = await sub.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('nova-cloud-memory/v1'), info: enc.encode('aes-256-gcm') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
        var iv = (window.crypto || crypto).getRandomValues(new Uint8Array(12));
        var ct = await sub.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc.encode('nova-cloud-memory/v1') }, key, enc.encode(JSON.stringify(obj)));
        return { iv: b64(iv), ct: b64(ct) };
    }
    function memHash(obj) { var s = JSON.stringify({ i: obj.items, e: obj.episodes }), h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + ':' + s.length; }
    async function readPhoneMemory() {
        var M = window.NovaMemory;   // 只讀主記憶；私密記憶（NovaMemoryPrivate）永遠不上傳
        if (!M || !M._getAll) throw new Error('記憶系統還沒載入');
        var core = (await M._getAll('core')).map(function (r) { return { entity: r.entity, fact: r.fact || '', hit_count: r.hitCount || 0, last_updated: r.lastUpdated || 0, use_count: r.useCount || 0, x: r.x }; });
        var epi = (await M._getAll('episodic')).map(function (e) { return { summary: e.summary || '', topic: e.topic || '', created_at: e.createdAt || 0 }; });
        return { core: core, epi: epi };
    }
    async function memTick(force) {
        if (MM.busy || !cloudReady() || phoneLocked() || !memCfg().on) return null;
        var mc = memCfg();
        if (!force && Date.now() - mc.tried < 30 * 60000) return null;
        MM.busy = true; memSet({ tried: Date.now() });
        try {
            var src = await readPhoneMemory(), mem = buildMemory(src.core, src.epi), h = memHash(mem);
            if (!mem.items.length) { MM.lastNote = '手機上沒有長期記憶'; return { ok: true, skipped: true, n: 0 }; }
            if (!force && h === mc.hash && Date.now() - mc.at < 24 * 3600000) { MM.lastNote = '內容沒變'; return { ok: true, skipped: true }; }
            var blob = await memEncrypt(mem, clGet().key);
            var r = await cloudPost('/sync/memory', { iv: blob.iv, ct: blob.ct, built: mem.built, n: mem.items.length, device_id: 'phone-' + clGet().device, device_name: clGet().name }, 60000);
            memSet({ hash: h, at: Date.now() }); MM.lastErr = ''; MM.cloud = r.cloud_memory || null;
            MM.lastNote = '已上傳 ' + mem.items.length + ' 個主題、' + mem.episodes.length + ' 則對話摘要';
            return { ok: true, n: mem.items.length, episodes: mem.episodes.length };
        } catch (e) { MM.lastErr = String((e && e.message) || e).slice(0, 160); return { ok: false, error: MM.lastErr }; }
        finally { MM.busy = false; }
    }
    function memHtml() {
        var mc = memCfg(), cm = MM.cloud;
        var st = !cm ? '' : (cm.has ? '雲端版本：' + new Date(+cm.built || 0).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '・' + (cm.n || 0) + ' 個主題' + (cm.device ? '（' + esc(cm.device) + '）' : '') : '雲端目前沒有記憶');
        return '<p class="text-[11px] text-slate-300" style="margin-top:6px">🧠 雲端記憶（電腦關機時，雲端也記得你的人、專案和偏好）</p>'
            + '<label style="' + LB + '"><input type="checkbox" id="cl-mem-on"' + (mc.on ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 把手機的長期記憶整理成摘要、加密後同步到雲端（雲端只留電腦和手機裡最新的那份）</label>'
            + '<p class="text-[10px] text-slate-400">' + [st, MM.lastNote ? '這支手機：' + esc(MM.lastNote) : '', MM.lastErr ? '⚠️ ' + esc(MM.lastErr) : ''].filter(Boolean).join('｜') + '</p>'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="cl-mem-now" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">⬆️ 立即更新雲端記憶</button>'
            + '<button type="button" id="cl-mem-clear" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">🗑 清除雲端記憶</button></div>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">只帶主記憶（私密對話的記憶不帶）裡目前有效的事實；像密碼、金鑰、卡號的不帶。雲端硬碟只存密文，用到時才在記憶體解開。App 開著時才會上傳。</p>';
    }
    function bindMem(box) {
        var g = function (id) { return box.querySelector('#' + id); };
        if (g('cl-mem-on')) g('cl-mem-on').onchange = async function () {
            var on = this.checked; memSet({ on: on });
            if (on) { var r = await memTick(true); toast(r && r.ok ? '🧠 已上傳雲端記憶（' + (r.n || 0) + ' 個主題）' : '⚠️ ' + ((r && r.error) || MM.lastErr || '上傳失敗'), 6000); }
            else { try { await cloudPost('/sync/memory/clear', {}, 20000); memSet({ hash: '', at: 0 }); MM.cloud = { has: false }; toast('已關閉，雲端那份記憶也清掉了', 5000); } catch (e) { toast('⚠️ 清除失敗：' + ((e && e.message) || e), 6000); } }
            renderSettings();
        };
        if (g('cl-mem-now')) g('cl-mem-now').onclick = async function () { var b = this; b.disabled = true; var r = await memTick(true); b.disabled = false; toast(r && r.ok ? (r.skipped && !r.n ? '手機上沒有長期記憶可上傳' : '🧠 已上傳雲端記憶（' + (r.n || 0) + ' 個主題、' + (r.episodes || 0) + ' 則對話摘要）') : '⚠️ ' + ((r && r.error) || MM.lastErr || '請確認已連上雲端並解鎖'), 6000); renderSettings(); };
        if (g('cl-mem-clear')) g('cl-mem-clear').onclick = async function () { var b = this; b.disabled = true; try { await cloudPost('/sync/memory/clear', {}, 20000); memSet({ hash: '', at: 0 }); MM.cloud = { has: false }; toast('🗑 雲端記憶已清除（開關還開著的話，下次會重新上傳）', 6000); } catch (e) { toast('⚠️ 清除失敗：' + ((e && e.message) || e), 6000); } b.disabled = false; renderSettings(); };
    }
    async function cloudAct(id, act, el) {
        if (!cloudReady()) { toast('⚠️ 要先在設定連上雲端分身'); return; }
        try {
            if (el) el.style.opacity = '.5';
            var r = await cloudPost('/sync/rem-act', { id: id, act: act, device_name: clGet().name }, 60000);
            toast((r.ok ? '' : '⚠️ ') + (r.label || r.error || '已送出'), 5000);
            setTimeout(function () { phoneSync(false); }, 800);
        } catch (e) { toast('⚠️ 送不到雲端：' + ((e && e.message) || e), 6000); }
        finally { if (el) el.style.opacity = ''; }
    }
    async function cloudNow(kind) {
        await phoneSync(true);
        return cloudPost('/sync/rem-now', { kind: kind }, 150000);
    }
    // 手機行事曆清單（勾選要上傳的 Outlook 行事曆；第一次預設勾所有 Outlook／Exchange 帳號的行事曆）
    async function loadCals(ask) {
        var na = NA();
        if (!na || !na.listCalendars) { CL.cals = null; return null; }
        try {
            var r = await na.listCalendars();
            if (r && !r.granted && ask) {
                var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorCalendar;
                var fn = P && (P.requestReadOnlyCalendarAccess || P.requestFullCalendarAccess || P.requestAllPermissions);
                try { if (fn) await fn.call(P); else if (P && P.requestPermission) await P.requestPermission({ alias: 'readCalendar' }); } catch (e) { /* 使用者拒絕 */ }
                r = await na.listCalendars();
            }
            CL.calGranted = !!(r && r.granted);
            CL.cals = (r && r.calendars) || [];
            if (clGet().calIds === null && CL.cals.length) clSet({ calIds: CL.cals.filter(function (x) { return x.outlook; }).map(function (x) { return String(x.id); }) });
            return CL.cals;
        } catch (e) { CL.cals = null; return null; }
    }
    function cloudDigestText() {
        var d = clGet().digest;
        if (!d || !d.unit) return '還沒收到電腦上的提醒設定（電腦版要更新到 nova-digest.js v2.0.0，並啟用雲端分身）。';
        var wd = d.freq === 'weekdays' ? '週一到週五' : (d.freq === 'custom' ? '自訂星期' : '每天');
        return (d.enabled ? '開啟' : '關閉') + '｜' + wd + ' ' + esc(d.start) + ' 起，' + (d.unit === 'd' ? '每 ' + d.every + ' 天一則完整提醒' : '每 ' + d.every + ' 小時（到 ' + esc(d.until) + '），第一則完整、之後有事才發')
            + '｜Telegram：' + (d.tg ? '推' : '不推') + '。這組設定所有裝置共用：在電腦的「🔔 提醒」或手機下面的「每日提醒」改都會同步（手機沒有的選項，例如 0.5 小時間隔、以天為間距，要在電腦上改）。' + remByText();
    }
    // ═══ v2.7.0-android.1：🩺 測試雲端連線（對標桌面 nova-cloud-engine.js v1.1.0 的狀態列；雲端 v0.15.0 起有 /engine/status） ═══
    var CT = { busy: false, lines: null, at: 0 };
    function cmpVer(a, b) { a = String(a || '0').split('.').map(Number); b = String(b || '0').split('.').map(Number); for (var i = 0; i < 3; i++) { var d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
    async function cloudTest() {
        var c = clGet(), L = [], fail = false;
        if (!/^https?:\/\//.test(c.url)) return { ok: false, lines: ['❌ 還沒填雲端網址'] };
        if (!c.key) return { ok: false, lines: ['❌ 還沒填同步金鑰'] };
        var h = null;
        try {
            var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 15000);
            var r = await fetch(c.url + '/health', { method: 'GET', signal: ctl.signal }).finally(function () { clearTimeout(to); });
            h = await r.json().catch(function () { return null; });
            if (!r.ok || !h || h.service !== 'nova-cloud') throw new Error(h ? 'HTTP ' + r.status : '回應不是 NOVA 雲端分身');
            L.push('✅ 連得上雲端（v' + h.version + '，已開機 ' + Math.round((h.uptime_s || 0) / 3600) + ' 小時）');
            if (cmpVer(h.version, '0.11.0') < 0) L.push('⚠️ 雲端版本太舊（共用提醒設定要 v0.11.0 以上）');
        } catch (e) { return { ok: false, lines: ['❌ 連不上雲端網址：' + ((e && e.name === 'AbortError') ? '15 秒沒有回應' : ((e && e.message) || e)) + '（檢查網址、手機網路，或雲端主機有沒有開）'] }; }
        var st = null;
        try {
            st = await cloudGet('/engine/status', 20000);
            L.push('✅ 同步金鑰正確');
        } catch (e) {
            var m = String((e && e.message) || e);
            if (/金鑰|401/.test(m)) { fail = true; L.push('❌ 同步金鑰不對：請重新複製電腦版雲端分身卡片上的那一組'); }
            else if (/404|Not Found/i.test(m)) {
                try { await cloudGet('/sync/tasks', 20000); L.push('✅ 同步金鑰正確'); } catch (e2) { fail = true; L.push('❌ ' + ((e2 && e2.message) || e2)); }
            } else L.push('⚠️ 讀不到雲端引擎狀態：' + m.slice(0, 120));
        }
        if (fail) return { ok: false, lines: L };
        if (st) {
            L.push('🔐 金鑰代理：' + (st.broker ? (st.broker_locked ? '鎖定中' + (st.broker_reason ? '（' + st.broker_reason.slice(0, 80) + '）' : '') + '——雲端暫時不能用 AI 與 Telegram' : '已解鎖') : '未安裝（金鑰照舊存在雲端主機）'));
            L.push('🧠 引擎分身：' + (st.engine ? '執行中' + (st.engine_health && st.engine_health.version ? '（v' + st.engine_health.version + '）' : '') + '，雲端代辦可用引擎工具 ' + ((st.tools || []).length) + ' 個' : '未執行'));
            if (st.kb !== undefined || st.kb_mode !== undefined) L.push('📚 雲端向量資料庫：' + (st.kb && st.kb.loaded ? st.kb.chunks + ' 段、' + st.kb.docs + ' 份文件' : '還沒有') + '｜雲端檢索：' + (st.kb_mode ? '開（Telegram /kb off 關閉）' : '關（Telegram /kb on 開啟）'));
        }
        try {
            var ex = await cloudGet('/exec/status', 20000);
            L.push('🐍 雲端 Python 隔離環境：' + (ex.ok ? '可以用（' + (ex.isolation || '隔離') + '）' : '不能用' + (ex.note ? '：' + String(ex.note).slice(0, 100) : '')));
        } catch (e) { L.push('🐍 雲端 Python 隔離環境：這版雲端沒有（要 v0.13.0 以上）'); }
        var sy = await phoneSync(true);
        L.push(sy ? '✅ 手機同步正常（提醒、交辦結果收得到）' : '❌ 手機同步失敗：' + (CL.lastErr || '不明原因'));
        if (window.NovaOutlookMd && window.NovaOutlookMd.enabled()) {
            L.push(CL.lastOwaErr ? ('⚠️ 本機 OWA .md：' + CL.lastOwaErr) : ('📬 本機 OWA .md：' + (CL.lastOwaNote || '尚未讀取')));
        }
        return { ok: !!sy, lines: L, ver: h && h.version };
    }

    function owaMdCardHtml() {
        var M = window.NovaOutlookMd;
        if (!M) return '';
        var cfg = M.loadCfg(), st = M.lastStatus();
        return '<div style="border-top:1px dashed rgba(148,163,184,.25);padding-top:6px;margin-top:6px">'
            + '<p class="text-[11px] font-bold text-indigo-300" style="margin-bottom:2px">📬 本機 OWA 信件與行事曆（獨立「OWA 常駐同步」App 產出 .md）</p>'
            + '<label style="' + LB + '"><input type="checkbox" id="cl-owamd-on"' + (cfg.enabled ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 讀取本機固定 .md 檔並上傳給雲端分身統合分析（補足手機讀取公司 Outlook 信件能力）</label>'
            + '<input type="text" id="cl-owamd-path" style="' + IN + 'width:100%;font-size:12px" placeholder="Download/NOVA_Outlook/outlook_sync.md" value="' + esc(cfg.relPath) + '">'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">'
            + '<button type="button" id="cl-owamd-sync" class="px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs">⬆️ 立即讀取 .md 並上傳雲端</button>'
            + (CL.owaPerm === false ? '<button type="button" id="cl-owamd-perm" class="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs">📂 授權所有檔案存取</button>' : '')
            + '</div>'
            + '<p class="text-[10px] text-slate-400 leading-relaxed" style="margin-top:3px">'
            + (CL.lastOwaNote ? '✅ ' + esc(CL.lastOwaNote) : (st.ok ? ('本機已讀到：收件 ' + st.inbox + '（未讀 ' + st.unread + '）・寄件 ' + st.sent + '・行程 ' + st.events) : '尚未讀取 outlook_sync.md'))
            + (CL.lastOwaErr ? '｜⚠️ ' + esc(CL.lastOwaErr) : '')
            + '</p></div>';
    }

    function cloudCardHtml() {
        var c = clGet(), ok = cloudOkAt();
        var calList = CL.cals === null ? '<p class="text-[10px] text-amber-400">目前的 APK 沒有讀手機行事曆的功能，要安裝 v2.6.187 之後重新編譯的 APK。</p>'
            : (!CL.calGranted ? '<button type="button" id="cl-calperm" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">📅 允許讀取手機行事曆</button>'
                : (CL.cals.length ? CL.cals.map(function (x) {
                    return '<label style="' + LB + '"><input type="checkbox" data-clcal="' + esc(x.id) + '"' + ((c.calIds || []).indexOf(String(x.id)) >= 0 ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> '
                        + esc(x.name || '(無名稱)') + ' <span class="text-[10px] text-slate-500">' + esc(x.account) + (x.outlook ? '・Outlook' : (x.google ? '・Google（雲端已經讀得到，不用勾）' : '')) + '</span></label>';
                }).join('') : '<p class="text-[10px] text-slate-400">手機上沒有行事曆帳號。</p>'));
        return '<div style="border-top:1px dashed rgba(148,163,184,.3);padding-top:8px;margin-top:4px">'
            + '<p class="text-[11px] font-bold text-sky-300" style="margin-bottom:2px">☁️ 雲端分身（統一提醒：彙整電腦與手機的資料，三台都收到）</p>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">連上後，提醒由雲端發：手機上傳 Outlook 行事曆，收到的提醒寫進「📮 NOVA 通知」並跳手機通知（Telegram 也會響）。每一項底下可以按 ✅ 知道了、⏰ 1 小時後、✉️ 擬回覆、📅 接受邀請，三台同步。雲端連不上超過 1 小時，才用下面的設定由手機自己發。</p>'
            + '<label style="' + LB + '"><input type="checkbox" id="cl-on"' + (c.on ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> <b>連上雲端分身</b></label>'
            + '<input type="text" id="cl-url" style="' + IN + 'width:100%" placeholder="雲端網址，例如 https://129-221-172-173.sslip.io" value="' + esc(c.url) + '">'
            + '<input type="password" id="cl-key" style="' + IN + 'width:100%" placeholder="同步金鑰（電腦版雲端分身卡片上的那一組）" value="' + esc(c.key) + '">'
            + '<input type="text" id="cl-name" style="' + IN + 'width:100%" placeholder="這支手機的名稱" value="' + esc(c.name) + '">'
            + '<p class="text-[11px] text-slate-300" style="margin-top:4px">要上傳給雲端的 Outlook 行事曆</p>' + calList
            + owaMdCardHtml()
            + (c.remOn === false ? '<p class="text-[10px] text-amber-400 leading-relaxed">⚠️ 雲端提醒目前是關的：雲端不發，手機也不自己發。打開下面的「開啟每日提醒」（或電腦上的「定時提醒」）就會由雲端發。</p>' : '')
            + '<p class="text-[10px] text-slate-400 leading-relaxed">提醒設定（所有裝置共用）：' + cloudDigestText() + '</p>'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="cl-sync" class="px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs">🔄 立即同步</button>'
            + '<button type="button" id="cl-full" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">▶ 請雲端發一則完整提醒</button>'
            + '<button type="button" id="cl-test" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">' + (CT.busy ? '測試中…' : '🩺 測試雲端連線') + '</button></div>'   // v2.7.0
            + (CT.lines ? '<p class="text-[10px] text-slate-300 leading-relaxed" id="cl-test-out" style="white-space:pre-wrap">' + esc(fmtDate(new Date(CT.at)) + ' 測試結果：\n' + CT.lines.join('\n')) + '</p>' : '')
            + (cloudReady() ? '<div id="cl-tasks">' + tasksHtml() + '</div>' + memHtml() : '')   // v2.2.0 雲端記憶
            + '<p class="text-[10px] text-slate-400" id="cl-status">' + (cloudReady() ? (ok ? '上次同步：' + fmtDate(new Date(ok)) + (c.ver ? '（雲端 v' + esc(c.ver) + '）' : '') + (cloudFine() ? (c.remOn === false ? '（雲端提醒目前是關的：雲端不發，手機也不自己發）' : '（雲端在發提醒，手機不自己發）') : '（超過 1 小時沒連上，手機自己發）') : '還沒同步過') : '沒連上雲端：手機照下面的設定自己發') + (CL.lastErr ? '｜⚠️ ' + esc(CL.lastErr) : '') + (phoneLocked() ? '｜🔒 尚未輸入暗碼：' + (CL.held ? '雲端有 ' + CL.held + ' 則等你解鎖後顯示' : '解鎖前不顯示提醒') + '（連點頂列 ∞ 三下）' : '') + '</p>'
            + '</div>';
    }
    function bindCloud(box) {
        var g = function (id) { return box.querySelector('#' + id); };
        var after = function () { renderSettings(); syncAway(); try { if (window.NovaTermux && window.NovaTermux.renderCloudPy) window.NovaTermux.renderCloudPy(); } catch (e) { /* */ } };   // v2.7.0：雲端 Python 卡片的連線狀態跟著更新
        if (g('cl-on')) g('cl-on').onchange = async function () { clSet({ on: this.checked }); if (this.checked) { await loadCals(true); await phoneSync(true); } after(); };
        ['url', 'key', 'name'].forEach(function (k) { var el = g('cl-' + k); if (el) el.onchange = function () { var o = {}; o[k] = this.value.trim(); clSet(o); after(); }; });
        if (g('cl-calperm')) g('cl-calperm').onclick = async function () { await loadCals(true); after(); };
        if (g('cl-owamd-on')) g('cl-owamd-on').onchange = async function () { if (window.NovaOutlookMd) window.NovaOutlookMd.saveCfg({ enabled: this.checked }); if (this.checked && cloudReady()) await phoneSync(true); after(); };
        if (g('cl-owamd-path')) g('cl-owamd-path').onchange = function () { if (window.NovaOutlookMd) window.NovaOutlookMd.saveCfg({ relPath: this.value }); CL.lastOwaFileAt = 0; after(); };
        if (g('cl-owamd-perm')) g('cl-owamd-perm').onclick = async function () { try { if (window.NovaOutlookMd) await window.NovaOutlookMd.requestAccess(); toast('請在系統設定頁開啟 NOVA 的「所有檔案存取」權限，返回後再按立即讀取', 6000); } catch (e) { toast('⚠️ ' + ((e && e.message) || e), 5000); } };
        if (g('cl-owamd-sync')) g('cl-owamd-sync').onclick = async function () {
            var b = this; b.disabled = true; b.textContent = '讀取上傳中…';
            try {
                var M = window.NovaOutlookMd;
                var snap = await M.readSnapshot();
                CL.owaPerm = true;
                if (cloudReady()) {
                    await phoneSync(true);
                    toast(CL.lastOwaErr ? ('⚠️ ' + CL.lastOwaErr) : ('📬 已上傳雲端：收件 ' + snap.inbox.length + '、寄件 ' + snap.sent.length + '、行程 ' + snap.events.length), 6000);
                } else {
                    CL.lastOwaNote = '本機讀取成功（收件 ' + snap.inbox.length + '・未讀 ' + snap.unreadCount + '・寄件 ' + snap.sent.length + '・行程 ' + snap.events.length + '；尚未連上雲端分身）';
                    CL.lastOwaErr = '';
                    toast('✅ 本機 .md 讀取成功（收件 ' + snap.inbox.length + ' 封）', 5000);
                }
            } catch (e) {
                CL.lastOwaErr = String((e && e.message) || e).slice(0, 120);
                try { var acc2 = await window.NovaOutlookMd.accessInfo(); CL.owaPerm = !!(acc2 && acc2.granted); } catch (e2) { /* */ }
                toast('⚠️ ' + CL.lastOwaErr, 6000);
            }
            b.disabled = false; b.textContent = '⬆️ 立即讀取 .md 並上傳雲端';
            renderSettings();
        };
        box.querySelectorAll('[data-clcal]').forEach(function (el) {
            el.onchange = function () { var id = el.getAttribute('data-clcal'), ids = (clGet().calIds || []).filter(function (x) { return x !== id; }); if (el.checked) ids.push(id); clSet({ calIds: ids }); CL.lastCalAt = 0; syncAway(); };
        });
        if (g('cl-sync')) g('cl-sync').onclick = async function () { var b = this; b.disabled = true; var r = await phoneSync(true); b.disabled = false; toast(r ? '☁️ 已跟雲端同步' : '⚠️ 同步失敗：' + CL.lastErr, 5000); renderSettings(); };
        var tb = box.querySelector('#cl-tasks'); if (tb) { bindTasks(tb); if (!TK.list) loadTasks().then(renderTasks); }   // v2.1.0
        bindMem(box);   // v2.2.0
        if (g('cl-test')) g('cl-test').onclick = async function () {   // v2.7.0
            if (CT.busy) return;
            CT.busy = true; this.disabled = true; this.textContent = '測試中…';
            try { var r = await cloudTest(); CT.lines = r.lines; CT.at = Date.now(); if (r.ver) clSet({ ver: String(r.ver) }); toast(r.ok ? '🩺 雲端連線正常' : '🩺 雲端連線有問題，詳見卡片', 4000); }
            catch (e) { CT.lines = ['❌ ' + ((e && e.message) || e)]; CT.at = Date.now(); }
            CT.busy = false; renderSettings();
        };
        if (g('cl-full')) g('cl-full').onclick = async function () {
            var b = this; b.disabled = true; b.textContent = '雲端整理中…';
            try { var r = await cloudNow('full'); toast(r.ok ? '☀️ 雲端已發出完整提醒，稍後出現在「📮 NOVA 通知」' : '⚠️ ' + (r.error || '失敗'), 6000); setTimeout(function () { phoneSync(false); }, 3000); }
            catch (e) { toast('⚠️ ' + ((e && e.message) || e), 6000); }
            b.disabled = false; b.textContent = '▶ 請雲端發一則完整提醒';
        };
    }
    async function awayStatus() { var na = NA(); if (!na) return null; try { AW.status = await na.status(); } catch (e) { /* */ } return AW.status; }

    // ───────────── 設定卡片（手機排版；放在 設定 → AI 自主任務 分頁最下方）─────────────
    var LB = 'display:flex;gap:8px;align-items:center;font-size:12px;color:#cbd5e1;min-height:32px;cursor:pointer';
    function cb(k, on, label) { return '<label style="' + LB + '"><input type="checkbox" data-dg="' + k + '"' + (on ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> ' + label + '</label>'; }
    function fmtDate(d) { return d ? (d.getMonth() + 1) + '/' + d.getDate() + '（' + WD[d.getDay()] + '）' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '—'; }
    var IN = 'background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:6px 8px;font-size:14px;';

    function mount() {
        var tab = document.getElementById('tab-autotask');
        if (!tab || document.getElementById('nova-digest-box')) return !!document.getElementById('nova-digest-box');
        var box = document.createElement('div');
        box.id = 'nova-digest-box';
        box.className = 'space-y-2 border border-slate-700 rounded-lg p-3';
        tab.appendChild(box);
        renderSettings();
        return true;
    }
    function renderSettings() {
        var box = document.getElementById('nova-digest-box');
        if (!box) return;
        var ae = document.activeElement;
        if (ae && box.contains(ae) && ae.tagName === 'INPUT' && (ae.type === 'text' || ae.type === 'number')) return;   // 正在打字就不重畫
        var st = load(), ns = window.NovaNotify ? window.NovaNotify.settings() : { os: true, routeSched: true };
        var lastAt = parseInt(lsGet(K_LAST_AT) || '0', 10) || 0;
        var nx = st.enabled ? nextRun(st, new Date(), getLast()) : null;
        var g = window.NovaGoogle, gOk = !!(g && g._connected && g._connected() && (!g._has || g._has('gmail')));
        var html = '<div class="flex items-center gap-2"><span class="text-xs font-bold text-amber-400">☀️ 每日提醒（Gmail＋未完成事項）</span></div>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">每天定時把收到的信、寄出的信與排程管理裡的未完成事項整理成一則提醒，寫進「📮 NOVA 通知」對話並跳手機通知。只提醒、不動信箱：不寄信、不建草稿、不改已讀。App 開著時由 App 提醒；App 關掉時見下方「📴 App 關掉時也提醒」。</p>'
            + (st.mail !== 'none' && !gOk ? '<p class="text-[10px] text-amber-400">⚠️ 還沒連接 Google 或沒有「Gmail 唯讀」授權：到 + 選單 → Google → 連接。</p>' : '')
            + '<label style="' + LB + '"><input type="checkbox" id="dg-enabled"' + (st.enabled ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> <b>開啟每日提醒</b></label>'
            + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">'
            + '<label class="text-[11px] text-slate-400">提醒時間（可多個，用逗號分開）<input type="text" id="dg-times" style="' + IN + 'width:150px;display:block" value="' + esc(st.times.join(', ')) + '" placeholder="08:30, 17:30"></label>'
            + '<label class="text-[11px] text-slate-400">頻率<select id="dg-freq" style="' + IN + 'display:block">'
            + [['daily', '每天'], ['weekdays', '週一到週五'], ['custom', '自訂星期']].map(function (o) { return '<option value="' + o[0] + '"' + (st.freq === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
            + '<label class="text-[11px] text-slate-400">信箱<select id="dg-mail" style="' + IN + 'display:block">'
            + [['gmail', 'Gmail（啟用 OWA .md 時自動併入 Outlook）'], ['both', 'Gmail＋Outlook (.md)'], ['outlook', '僅 Outlook (.md)'], ['gmail_only', '僅 Gmail'], ['none', '不讀信']].map(function (o) { return '<option value="' + o[0] + '"' + (st.mail === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
            + '</div>'
            + (st.freq === 'custom' ? '<div style="display:flex;gap:4px 12px;flex-wrap:wrap">' + WD.map(function (w, i) { return '<label style="' + LB + '"><input type="checkbox" data-dgday="' + i + '"' + (st.days.indexOf(i) >= 0 ? ' checked' : '') + ' style="width:18px;height:18px"> 週' + w + '</label>'; }).join('') + '</div>' : '')
            + '<div>'
            + cb('events', st.events !== false, '📅 今日行程與明日行程（Google＋Outlook）')
            + cb('inbox', st.inbox, '📬 收件匣裡需要處理的來信')
            + '<label style="' + LB + '"><input type="checkbox" data-dg="follow"' + (st.follow ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> ⏳ 寄出超過 <input type="number" id="dg-fdays" min="1" max="14" value="' + st.followDays + '" style="' + IN + 'width:56px;padding:2px 4px"> 天對方還沒回</label>'
            + cb('commit', st.commit, '🤝 從寄出的信找出我答應要做的事')
            + cb('sentSum', st.sentSum, '📤 整理我昨天寄了什麼')
            + cb('todos', st.todos, '✅ 排程管理裡的未完成事項')
            + (function () { var n = pendingTodoChanges(), gi = gsyncInfo(); return n ? '<p class="text-[10px] text-amber-400 leading-relaxed" style="margin:-2px 0 4px 26px">⚠️ 手機有 ' + n + ' 筆排程改動還沒同步' + (gi.last ? '（上次同步 ' + fmtDate(new Date(gi.last)) + '）' : '') + '。' + (phoneLocked() ? '資料保管鎖定中不會同步：連點左上 ∞ 三下解鎖。' : '會在下次同步時送出。') + '電腦與雲端發的每日提醒要等同步後才看得到這些改動。</p>' : ''; })()
            + cb('catchup', st.catchup, '⏰ 錯過時間時，打開 App 後 6 小時內補提醒')
            + '</div>'
            + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
            + '<button type="button" id="dg-run" class="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold">▶ 現在提醒一次</button>'
            + '<button type="button" id="dg-open" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">📮 打開通知對話</button>'
            + '</div>'
            + '<p class="text-[10px] text-slate-400" id="dg-status">' + (S.busy ? '整理中…' : ('上次：' + (lastAt ? fmtDate(new Date(lastAt)) : '還沒跑過') + (st.enabled ? '｜下次：' + fmtDate(nx) : '｜目前關閉')) + (S.lastErr ? '｜⚠️ ' + esc(S.lastErr.slice(0, 120)) : '')) + '</p>'
            + '<div style="border-top:1px dashed rgba(148,163,184,.3);padding-top:8px;margin-top:4px">'
            + '<p class="text-[11px] font-bold text-sky-400" style="margin-bottom:2px">📮 NOVA 通知對話（NOVA 自己發出的訊息都集中在這裡）</p>'
            + '<label style="' + LB + '"><input type="checkbox" data-nn="os"' + (ns.os ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 有新通知時跳手機通知</label>'
            + '<label style="' + LB + '"><input type="checkbox" data-nn="routeSched"' + (ns.routeSched ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> AI 排程任務的結果放進來（關掉就照舊寫在目前的對話）</label>'
            + '<label style="' + LB + '"><input type="checkbox" data-nn="tgToNotify"' + (ns.tgToNotify !== false ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> Telegram 傳來的訊息進通知對話（用 Telegram 交辦）</label>'
            + '<label style="' + LB + '"><input type="checkbox" id="dg-desk"' + (window.NovaDesk && window.NovaDesk.enabled() ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 在通知對話打字＝交辦給 NOVA（關掉就是一般聊天）</label>'
            + '<p class="text-[10px] text-slate-500 leading-relaxed">主動研究的新發現也會放一份進來。AI 自主模式的排程任務仍在目前對話執行，通知對話只收到「已啟動」的提示。交辦「現在做」要開多 Bot 模式並有啟用的 Bot。</p>'
            + '<button type="button" id="dg-board" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs" style="margin-top:4px">🗂 工作看板</button></div>'
            // v1.1.0：需要你注意
            + '<div style="border-top:1px dashed rgba(148,163,184,.3);padding-top:8px;margin-top:4px">'
            + '<p class="text-[11px] font-bold text-rose-300" style="margin-bottom:2px">🔔 需要你注意（沒事不吵，有事才找你）</p>'
            + '<label style="' + LB + '"><input type="checkbox" data-dg="triOn"' + (st.triOn ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 啟用</label>'
            + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12px;color:#cbd5e1">'
            + '<label>每 <select id="dg-trievery" style="' + IN + 'padding:2px 4px">' + [2, 3, 4, 6].map(function (h) { return '<option value="' + h + '"' + (st.triEvery === h ? ' selected' : '') + '>' + h + '</option>'; }).join('') + '</select> 小時</label>'
            + '<label>時段 <input type="text" id="dg-trifrom" style="' + IN + 'width:64px;padding:2px 4px" value="' + esc(st.triFrom) + '"> – <input type="text" id="dg-trito" style="' + IN + 'width:64px;padding:2px 4px" value="' + esc(st.triTo) + '"></label>'
            + '</div>'
            + '<label style="' + LB + '"><input type="checkbox" data-dg="triTg"' + (st.triTg ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> 也推到 Telegram</label>'
            + '<button type="button" id="dg-tri" class="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs">🔎 現在檢查一次</button>'
            + '<p class="text-[10px] text-slate-400 leading-relaxed" id="dg-tristatus">看新信、3 小時內的 Google 行事曆行程、快到期的待辦；AI 判斷「現在就要知道」才通知，不急的留到每日提醒。'
            + (lsGet(K_TRI_LAST) ? '上次檢查：' + fmtDate(new Date(+lsGet(K_TRI_LAST))) + (T.lastNote ? '（' + esc(T.lastNote) + '）' : '') : '') + (T.lastErr ? '｜⚠️ ' + esc(T.lastErr.slice(0, 120)) : '') + '</p></div>'
            // v1.1.0：App 關掉時
            + '<div style="border-top:1px dashed rgba(148,163,184,.3);padding-top:8px;margin-top:4px">'
            + '<p class="text-[11px] font-bold text-emerald-300" style="margin-bottom:2px">📴 App 關掉時也提醒</p>'
            + (NA() ? '<label style="' + LB + '"><input type="checkbox" data-dg="away"' + (st.away ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"> App 關掉或在背景時，由手機系統排程照常做每日提醒與「需要你注意」</label>'
                + '<p class="text-[10px] text-slate-400 leading-relaxed" id="dg-awaystatus">' + awayStatusText() + '</p>'
                + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="dg-exact" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">⏰ 允許精確鬧鐘</button>'
                + '<button type="button" id="dg-battery" class="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-200 text-xs">🔋 電池設為不限制</button></div>'
                + '<p class="text-[10px] text-slate-500 leading-relaxed">背景執行時用信件摘要整理，結果下次打開 App 時寫進通知對話。連線資料（Google、Gemini、Telegram）只存在 NOVA 的私有空間；關掉這個選項就會清除。</p>'
              : '<p class="text-[10px] text-amber-400 leading-relaxed">目前安裝的 APK 還沒有背景排程功能，要安裝 v2.6.186 之後重新編譯的 APK 才能在 App 關掉時提醒。</p>')
            + '</div>';
        box.innerHTML = cloudCardHtml() + html;   // v2.0.0：雲端分身放最上面
        bind(box);
        bindCloud(box);
        if (CL.cals === null && NA() && NA().listCalendars && !CL._loading) { CL._loading = true; loadCals(false).then(function () { CL._loading = false; if (CL.cals) renderSettings(); }); }
    }
    function bind(box) {
        var upd = function (fn) { var st = load(); fn(st); save(st); renderSettings(); syncAway().then(function () { awayStatus().then(function () { var e2 = document.getElementById('dg-awaystatus'); if (e2) e2.textContent = awayStatusText(); }); }); };
        var g = function (id) { return box.querySelector('#' + id); };
        g('dg-enabled').onchange = function () {
            var on = this.checked; upd(function (st) { st.enabled = on; }); toast(on ? '☀️ 每日提醒已開啟' : '每日提醒已關閉'); if (on) start();
            if (on && window.NovaNotify && window.NovaNotify.settings().os) { try { var ln = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; if (ln && ln.requestPermissions) ln.requestPermissions(); } catch (e) { /* */ } }
        };
        g('dg-times').onchange = function () {
            var t = normTimes(this.value);
            if (!t.length) { toast('⚠️ 時間格式請用 08:30 這種寫法'); this.value = load().times.join(', '); return; }
            this.blur(); upd(function (st) { st.times = t; });
        };
        g('dg-freq').onchange = function () { var v = this.value; upd(function (st) { st.freq = v; }); };
        g('dg-mail').onchange = function () { var v = this.value; upd(function (st) { st.mail = v; }); };
        g('dg-fdays').onchange = function () { var v = this.value; this.blur(); upd(function (st) { st.followDays = v; }); };
        g('dg-fdays').onclick = function (e) { e.stopPropagation(); e.preventDefault(); this.focus(); };
        box.querySelectorAll('[data-dg]').forEach(function (el) { el.onchange = function () { var k = el.getAttribute('data-dg'), on = el.checked; upd(function (st) { st[k] = on; }); }; });
        box.querySelectorAll('[data-dgday]').forEach(function (el) {
            el.onchange = function () {
                var d = +el.getAttribute('data-dgday'), on = el.checked;
                upd(function (st) { st.days = st.days.filter(function (x) { return x !== d; }); if (on) st.days.push(d); st.days.sort(); });
            };
        });
        box.querySelectorAll('[data-nn]').forEach(function (el) { el.onchange = function () { if (window.NovaNotify) window.NovaNotify.setSetting(el.getAttribute('data-nn'), el.checked); }; });
        g('dg-run').onclick = async function () {
            var b = this; b.disabled = true; b.textContent = '整理中…';
            var s = box.querySelector('#dg-status'); if (s) s.textContent = '讀取信件與未完成事項、交給 AI 整理中（約 10～60 秒）…';
            var r = await run('', true);
            b.disabled = false; b.textContent = '▶ 現在提醒一次';
            toast(r.ok ? '☀️ 每日提醒已寫進「📮 NOVA 通知」' + (r.errors && r.errors.length ? '（有部分資料讀取失敗，詳見提醒最後一行）' : '') : '⚠️ 每日提醒失敗：' + (r.error || ''), 6000);
            renderSettings();
        };
        var dk = g('dg-desk'); if (dk) dk.onchange = function () { if (window.NovaDesk) { window.NovaDesk.setEnabled(this.checked); try { window.NovaDesk.onSession(appState.currentSessionId); } catch (e) { /* */ } } };
        var bd = g('dg-board'); if (bd) bd.onclick = function () { if (window.NovaDesk) window.NovaDesk.openBoard(); };
        g('dg-trievery').onchange = function () { var v = +this.value; upd(function (st) { st.triEvery = v; }); syncAway(); };
        g('dg-trifrom').onchange = function () { var v = this.value; this.blur(); upd(function (st) { st.triFrom = v; }); syncAway(); };
        g('dg-trito').onchange = function () { var v = this.value; this.blur(); upd(function (st) { st.triTo = v; }); syncAway(); };
        g('dg-tri').onclick = async function () {
            var b = this; b.disabled = true; b.textContent = '🔎 檢查中…';
            var r = await triage(true);
            b.disabled = false; b.textContent = '🔎 現在檢查一次';
            toast(r.ok ? (r.posted ? '🔔 有 ' + r.now + ' 件事要你注意，已寫進「📮 NOVA 通知」' : '✅ 目前沒有需要馬上處理的事' + (r.later ? '（' + r.later + ' 件留到每日提醒）' : '')) : '⚠️ 檢查失敗：' + (r.error || ''), 5000);
            syncAway(); renderSettings();
        };
        var ex = g('dg-exact'); if (ex) ex.onclick = function () { try { var P = window.Capacitor.Plugins.NovaProactive; if (P && P.requestExactAlarm) P.requestExactAlarm(); } catch (e) { /* */ } };
        var bt = g('dg-battery'); if (bt) bt.onclick = function () { try { var P = window.Capacitor.Plugins.NovaProactive; if (P && P.openBatterySettings) P.openBatterySettings(); } catch (e) { /* */ } };
        g('dg-open').onclick = function () {
            if (!window.NovaNotify) return;
            try { var m = document.getElementById('settings-modal'); if (m) m.classList.add('hidden'); if (typeof window.closeSettings === 'function') window.closeSettings(); } catch (e) { /* */ }
            window.NovaNotify.open();
        };
    }

    function awayStatusText() {
        var a = AW.status;
        if (!NA()) return '';
        if (!load().away) return '目前關閉：App 關掉時不會提醒。';
        if (!a) return '狀態讀取中…';
        var p = function (ms) { return ms ? fmtDate(new Date(+ms)) : '—'; };
        return '下次醒來：' + p(a.next) + '｜精確鬧鐘：' + (a.exactAlarm ? '✅' : '⚠️ 未允許（時間可能延後）') + '｜電池：' + (a.batteryUnrestricted ? '✅ 不限制' : '⚠️ 受限制（可能被延後或略過）')
            + (a.lastRun ? '｜上次背景執行：' + p(a.lastRun) + (a.lastNote ? '（' + a.lastNote + '）' : '') : '') + (a.lastError ? '｜⚠️ ' + String(a.lastError).slice(0, 120) : '');
    }

    window.NovaDigest = { VERSION: '2.8.0-android.1', cloudApi: { ready: cloudReady, post: cloudPost, get: cloudGet }, cloudTest: cloudTest, remPatch: remPatch, applyShared: applyShared, deskFan: deskFan, memTick: memTick, _mem: { buildMemory: buildMemory, memEncrypt: memEncrypt, readPhoneMemory: readPhoneMemory }, cloudTask: cloudTask, cloudSlash: cloudSlash, cloudAct: cloudAct, phoneSync: phoneSync, cloudFine: cloudFine, cloudNow: cloudNow, load: load, save: save, run: run, tick: tick, triage: triage, renderSettings: renderSettings, mount: mount, gmailDigest: gmailDigest, outlookMdDigest: outlookMdDigest,
        syncAway: syncAway, pullAway: pullAway, awayStatus: awayStatus, awayConfig: awayConfig,
        _t: { normTimes: normTimes, norm: norm, dayAllowed: dayAllowed, dueSlots: dueSlots, nextRun: nextRun, stripQuoted: stripQuoted, shapeEvents: shapeEvents, buildData: buildData, buildPrompt: buildPrompt, fallbackText: fallbackText, parseMsg: parseMsg,
            triageCandidates: triageCandidates, recalcTodos: recalcTodos, triagePrompt: triagePrompt, triageDue: triageDue, inHours: inHours } };
    function boot() {
        start();
        if (window.NovaOutlookMd && window.NovaOutlookMd.accessInfo) {
            window.NovaOutlookMd.accessInfo().then(function (a) { CL.owaPerm = !!(a && a.granted); });
        }
        setTimeout(function () { syncAway().then(awayStatus).then(function () { var e2 = document.getElementById('dg-awaystatus'); if (e2) e2.textContent = awayStatusText(); }); }, 8000);
        if (!mount()) { var n = 0, t = setInterval(function () { if (mount() || ++n > 40) clearInterval(t); }, 500); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
