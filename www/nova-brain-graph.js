/* ═══════════════════════════════════════════════════════════
   NOVA Brain Graph（手機版 v2.0.0；移植自桌面 v1.3.0，AI 大腦狀態組織圖）
   ------------------------------------------------------------
   版本紀錄：
   手機 v2.2.0 (2026-12-04) - 對標桌面 v1.7.0（一次補上 v1.5.0～v1.7.0）：① 點圖上任一端點都能編輯或刪除——筆記（標題、標籤；刪除走原本的確認框）、向量庫文件（改名、刪除文件與段落）、
            記憶實體（一句話事實＋完整頁面，儲存會重新向量化並觸發記憶同步；刪除記同步墓碑）、技能（改檔名、刪除）、AI 思考（標題、內容）；對話摘要沿用原本的「重新向量化成功才儲存」，
            刪除改成按兩次確認。核心節點不可編輯；手機版沒有檔案卡，所以沒有檔案卡的編輯。② 「人腦記憶神經元」外觀：發光細胞體＋樹突、彎曲軸突、背景微光粒子；
            相關記憶之間自動放電（電信號沿軸突傳遞，最多傳 3 層），NOVA 實際檢索到某個節點時從核心送出信號；左上角即時遙測（節點、連線、30 天活躍、待處理）。
            節點超過 800 個或系統「減少動態效果」時自動改回簡化畫法、不放電。③ 🔍 搜尋／取代：搜尋每個節點的名稱與內容（可區分大小寫、正規表示式），結果列出前後文，
            點一下飛到該節點、圖上只留命中的發亮；可「取代這筆」或「全部取代」（要按兩次確認），透過同一套編輯介面儲存，可「↶ 復原上一次取代」。
            手機版：介面維持手機排版（標題列＋可橫滑的圖層列＋控制列；詳情、搜尋、待處理清單都改成底部或頂部滿寬面板；圖例預設收起），沒有實體鍵盤時用標題列的 🔍 開啟搜尋。
            3D 函式庫重新打包成 vendor/nova-graph3d.js v3（three r186、3d-force-graph 1.80.3、three-spritetext 1.10.0，同樣是單一 three 實例），多開放神經元外觀需要的 three 元件。
   手機 v2.1.1 (2026-10-23) - 對標桌面 v1.4.0：編輯對話摘要改成「重新向量化成功才儲存」，並記錄編輯時間讓記憶同步把編輯帶到其他裝置（nova-memsync.js v1.1.0）。
   手機 v2.1.0 (2026-10-23) - ① 修正「AI 思考」（與檔案卡）圖層取消勾選後選項消失、無法再勾回來：圖層按鈕的顯示條件改看原始資料（有思考／檔案卡就顯示），不再看目前畫得出幾個節點；② 點「對話摘要」節點的詳情新增 ✏️ 編輯（主題、摘要內容、提到的實體）與 🗑 刪除；改完圖譜即時重畫（寫入／刪除由 index 膠水層的 episodicOps 負責）。
   手機 v2.0.0 (2026-10-17) - 整套移植桌面 v1.3.0：中心「你」＋AI 兩顆核心、五層同心殼層（依活躍度）、AI 思考節點、紅黃圈提醒、相似度門檻；介面改手機版（圖層標籤可橫滑、資訊改底部面板）。無 WebGL 時退回舊 2D 圖。
   以下為桌面版紀錄：
   v1.7.0 - 新增「記憶內容搜尋／字串取代」（標題列「🔍 搜尋／取代」或在圖譜裡按 Ctrl+F；Esc 關閉）：
            【搜尋】搜尋範圍是圖上每個節點的「名稱＋內容」：記憶實體的一句話事實與完整頁面、對話摘要的主題／摘要／相關實體、
               AI 思考內容、檔案卡標題／比對詞／內文、技能名稱與說明、筆記標題／標籤／內文、向量庫文件名稱。
               可勾「區分大小寫」「正規表示式」。結果清單顯示類型、名稱、命中次數與前後文（命中字串標亮），點一下飛到該節點；
               圖上只留命中的節點發亮、其餘變暗，電信號也只在命中的節點之間跑。只搜目前有開的圖層（對話摘要圖層沒開就不會搜到）。
            【取代】可「取代這筆」或「全部取代」（全部取代要按兩次確認，按鈕上會寫出要改幾處、幾個節點）。
               透過原本的編輯介面儲存（D.edit[類型].save；對話摘要走 D.episodic.update，會重新向量化），所以跟在詳細面板手動改一樣安全。
               取代完自動重新讀取並重跑搜尋；可按「↶ 復原上一次取代」把那一批改回原值。
               不會改的部分（清單上會標「唯讀」）：筆記內文（請開啟筆記修改，這裡只改得到筆記標題／標籤）、技能檔名（改了等於改名，避免弄壞流程引用）、
               向量庫文件內容（只有向量，沒有原文）。正規表示式模式下取代字串可用 $1、$2 引用群組；一般模式下 $ 照字面處理。
   v1.6.1 - 改成「人腦記憶神經元」風格（依使用者回饋修改 v1.6.0）：
            【拿掉】雷達掃描扇形、雷達刻度、殼層同心圓線與殼層名稱、底部極座標格線、選取時的鎖定框、連線上一直流動的光點、
               「科技感效果」開關（nova_brain_fx 不再讀寫）。殼層佈局本身保留（節點仍依活躍度由內往外排），只是不再畫出圈線。
            【神經元】每個節點＝一顆神經元：發光的細胞體＋細胞核＋向外分岔的樹突（末端有突觸小點），細胞體會輕微呼吸、樹突緩慢轉動；
               顏色仍代表類型、亮度仍代表最近 30 天被用到的次數，灰暗的神經元不發光。核心「你／NOVA」是更大、樹突更多的神經元。
               連線改成細的彎曲「軸突」（不畫箭頭），背景加上一層緩慢漂動的微光粒子。
            【電信號】相關的記憶／知識之間會自動放電：最近常被用到的神經元比較常發出信號，信號是一顆帶尾巴的光點沿著軸突跑到相鄰的神經元，
               抵達時對方閃一下，並有機會再往下一個相關節點傳（最多傳 3 層），看起來像一串被連帶喚起的記憶。
               NOVA 實際檢索／用到某個節點時（NovaBrain.hit），會從核心送出一道信號到該節點，再從該節點往相關記憶擴散。
               點選某個節點時，只有它和相鄰的節點會放電，其他變暗。只走「記憶之間」的連線，不走核心輻射線（輻射線只剩很淡的一層）。
            【效能】同時最多 60 道信號；節點超過 800 個自動改回 v1.5.0 的球體畫法且不放電；系統「減少動態效果」時不放電、不轉動。
   v1.6.0 - 科技感改版（只改這個檔；index.html、nova-app-main.js 不用換，沿用同一組 three／3d-force-graph／three-spritetext）：
            【整體氛圍】深藍黑底＋景深霧氣（越遠越淡）＋底部極座標格線地板；閒置 6 秒後鏡頭緩慢繞場自轉，滑鼠一碰就停。
               發光用「加成混合的光暈貼圖」做（每個節點與核心各一層），沒有用後處理泛光：3d-force-graph 內建自己那份 three.js，
               跨執行個體掛 UnrealBloomPass 不保證穩定，光暈貼圖效果接近、零額外下載、也不會讓舊顯示卡掉幀。
            【節點】改用形狀區分類型（色盲也分得出）：筆記＝八面體、記憶實體＝二十面體、向量庫文件＝立方體、技能＝四面體、檔案卡＝圓環、
               對話摘要＝十二面體、AI 思考＝小八面體；半透明線框外殼＋亮色內核＋光暈，各自緩慢自轉。亮度仍＝最近 30 天被用到的次數、
               灰暗節點不發光；紅／黃提醒圈與標籤照舊。核心「你／AI」＝線框二十面體＋三圈不同傾角的旋轉軌道環＋呼吸光暈。
            【連線】連線上有流動光點：最近 30 天越常用，光點越多越快；沒在用的連線不流動。
            【思考脈衝】圖譜開著時，NOVA 每次檢索記憶／知識庫、執行技能（NovaBrain.hit 被呼叫）都會從核心射出一顆光點到那個節點，
               節點閃一下，左上角「最近活動」同步顯示。
            【雷達殼層】殼層導引圈改成雷達樣式：刻度、殼層名稱用等寬字、一道慢慢掃過的掃描扇形。
            【HUD 介面】標題列、圖例、詳細面板、待處理清單改成半透明玻璃面板＋折角線；左上角新增即時遙測（節點、連線、30 天活躍、待處理，數字跳動），
               點選節點時節點外出現旋轉的鎖定框，其他不相關的節點與連線變暗，只留相鄰的；滑鼠移到節點上（沒有選取時）也會暫時高亮相鄰的。
               白晝模式改成藍圖風格（淺藍底、深藍細線、不用加成發光）。
            【效能與相容】標題列新增「科技感效果」開關（記在 nova_brain_fx）；節點超過 800 個自動改用簡化效果（不發光、不流動、不自轉），
               系統「減少動態效果」時不自轉、不流動、不閃爍。關掉效果＝回到 v1.5.0 的球體畫法。資料、殼層佈局、編輯／刪除功能都沒變。
            【誠實限制】在 Linux 的 Chromium（軟體 WebGL）用同版本 three 0.160／3d-force-graph 1.73.3／three-spritetext 1.8.2 實測過
               開啟、點選、高亮、脈衝、切換效果、白晝模式、關閉不殘留動畫；沒有在你的 Windows＋顯示卡上實測幀率。
   v1.5.0 - 點圖上任一端點都能編輯或刪除（原本只有對話摘要）：新增通用的「編輯／刪除」面板，由 index.html 在 init 時用 edit 參數提供每種節點的欄位與儲存／刪除函式——
            筆記（標題、標籤；內容走「開啟筆記」）、向量庫文件（名稱）、記憶實體（事實＋完整頁面）、技能（檔名改名；內容走既有技能管理）、檔案卡（標題、比對詞、內文）、AI 思考（標題、內容）。
            儲存或刪除後會重新讀取資料並重畫（節點位置可能重排）。核心節點（你／AI）不可編輯。沒提供 edit 的類型維持唯讀；對話摘要沿用 v1.4.0 的獨立編輯區。刪除一律要按兩次確認（筆記沿用它自己的確認框）。
   v1.4.0 - ① 修正「AI 思考」選項取消勾選後整顆選項消失（變成再也勾不回來）：選項是否顯示改看「有沒有思考資料」，不再看目前畫面上有幾個節點；
            ② 對話摘要節點點開後可直接編輯（主題、摘要內容、相關實體）與刪除：儲存會重新向量化並覆寫同一筆記錄，刪除要按兩次確認；
            需要 index.html 在 init 時提供 episodic.update／episodic.remove，沒提供時維持唯讀。
   v1.3.0 - ① 拖曳核心時整張圖譜跟著移動：兩顆核心綁在一起平移，殼層目標位置與導引圈都以兩核心中點為圓心，放開後停在新位置；
            ② AI 核心改顯示「使用者幫 AI 取的名字」（讀長期記憶，如「你的名字：你的名字是小希…」→「小希」；有多筆互相矛盾時取最新更新的；
            找不到才顯示 NOVA）。
   v1.2.0 - 新增金色「AI 思考」節點（nova-thoughts.js v0.1.0 產生的思考；input.thoughts），放在最外圍殼層，用「AI 思考來源」連線接到所屬記憶實體；
            點節點可看思考內容、叢集、是否已採納。沒有 nova-thoughts.js 或沒有思考時圖譜行為與 v1.1.0 完全相同。
   v1.1.0 - 同心殼層視覺：圖譜中心放「你」與「NOVA（AI）」兩顆核心；其餘節點向外依活躍度分五層殼層
            （近期常用 → 最近 30 天內 → 90 天內 → 更久 → 久未使用），同類型各佔一個扇區；核心與各節點之間有淡淡的輻射線，
            殼層有淡色導引圈。標題列新增「同心殼層」開關（關掉＝回到原本的自由力導向佈局）。為之後的「AI 思考」節點
            （thought 類型，金色）預留最外圍軌道。節點資料與連線種類不變。
   v1.0.0 - 新增（desktop-patch v3.34.0 起由 index.html 引入，需跟 index.html 放在同一個資料夾）。

   【這是什麼】
   把 NOVA 的「知識」整個畫成一張 3D 圖：筆記、向量庫文件、記憶 Wiki 的實體頁、
   （選用）對話摘要、技能、App／網站檔案卡——以及它們之間的關聯。原本只有「筆記↔筆記」的
   圖譜（openNoteGraph，沒有改動、繼續保留）；這張圖把記憶庫、向量庫、技能也接進來。

   【節點】筆記／向量庫文件／記憶實體頁／對話摘要（預設關）／技能／檔案卡
     （從筆記匯入向量庫產生的文件，就是那則筆記本身，不會另外畫一個重複的節點）
   【關聯（邊）】
     link    筆記→筆記的雙向連結（note.links，實線箭頭）
     xref    實體頁內文的 [[其他實體]] 交叉引用（對應記憶 Wiki schema 的寫法）
     source  實體頁的 source_refs → 它是從哪則筆記／文件／對話摘要固化出來的
     mention 對話摘要提到的實體（對話摘要層開啟時才有）
     sim     語意相似：筆記與文件各自取所有片段向量的平均當代表向量，算 cosine，
             每個節點只連最像的前 k 個且達到門檻（預設 0.65、k=3，介面上可調），
             已經有 link 的不重複畫。節點超過 500 個時略過這一類（避免卡住），圖上會提示。
     compose 組裝流程技能→它引用的子技能
     uses    檔案卡↔技能（比對詞出現在技能的目標／說明／步驟網域）
     same    檔案卡↔同名的記憶實體
   【狀態視覺】
     亮度＝最近 30 天被檢索／套用的次數（記憶檢索、知識庫檢索、技能執行／規劃參考、檔案卡套用）。
       活躍度「從這個版本起才開始累計」，剛升級時所有節點亮度一樣，用一陣子才有差別。
     灰暗＝超過 90 天沒更新、而且最近 30 天沒被用到。
     紅圈＝需要處理：實體頁超過 90 天沒更新（對應記憶健檢 ①）、檔案卡可能過時。
     黃圈＝提醒：實體還是舊格式只有一句話（健檢 ③）、半成品技能。
   【活躍度資料】存在 localStorage（nova_brain_hits，每個節點最多留最近 40 筆時間戳），
     不需要動 sidecar；換機器或清除瀏覽資料會歸零。

   對外只露出 window.NovaBrain；資料蒐集與開啟動作由 index.html 的膠水層用 init() 注入
   （buildGraph 是純函式，可用 node 測試）。
   ═══════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  var VERSION = '2.2.0-mobile';   // 對標桌面 1.7.0
  var FX_NODE_CAP = 800;   // v1.6.0：超過就自動簡化效果
  var SIG_MAX = 60;        // v1.6.1：同時最多幾道電信號
  var DAY = 86400000;
  function LIB() { return root.NovaGraph3D || {}; }   // 手機版：three／3d-force-graph／three-spritetext 都在 vendor/nova-graph3d.js 這一包裡
  var LS_HITS = 'nova_brain_hits';
  var SIM_NODE_CAP = 500;

  var D = {
    collect: null,     // async (opts:{episodic:boolean}) => input（見 buildGraph）
    loadLib: null,     // async () => void（載入 three／3d-force-graph／three-spritetext）
    isLight: null,     // () => boolean
    mountEl: null,     // () => Element|null（圖譜要掛在哪；預設 #nova-main-content，找不到就全螢幕）
    escapeHtml: null, showToast: null,
    open: {},          // { note(id), skill(name), card(name) }
    edit: {}           // v1.5.0：{ <節點類型>: { fields(n,input)->[{id,label,value,rows?,hint?,readonly?}], save(n,vals), remove(n)->false 代表使用者取消, noDelete?, ownConfirm?, replaceBody? } }
  };
  function init(deps) { Object.keys(deps || {}).forEach(function (k) { D[k] = deps[k]; }); }
  function esc(s) {
    s = String(s == null ? '' : s);
    if (D.escapeHtml) return D.escapeHtml(s);
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function toast(m, ms) { if (D.showToast) D.showToast(m, ms); else if (root.console) root.console.log('[NovaBrain] ' + m); }

  // ═══════════════════════════════════════════════════════════
  // 一、活躍度累計
  // ═══════════════════════════════════════════════════════════
  var _hits = null, _flushTimer = null;
  function loadHits() {
    if (_hits) return _hits;
    try { _hits = JSON.parse(root.localStorage.getItem(LS_HITS)) || {}; } catch (e) { _hits = {}; }
    return _hits;
  }
  function flushHits() {
    _flushTimer = null;
    try { root.localStorage.setItem(LS_HITS, JSON.stringify(_hits || {})); } catch (e) { /* 滿了就算了 */ }
  }
  function hit(key) {
    if (!key) return;
    try {
      var h = loadHits(), a = h[key] || (h[key] = []);
      a.push(Date.now());
      if (a.length > 40) a.splice(0, a.length - 40);
      if (!_flushTimer) _flushTimer = setTimeout(flushHits, 2000);
    } catch (e) { /* 不影響主流程 */ }
    try { if (_ui && _ui.pulse) _ui.pulse(key); } catch (e) { /* v1.6.0 思考脈衝；不影響主流程 */ }
  }
  function hitMany(keys) { (keys || []).forEach(hit); }
  function count30(key, now) {
    var a = loadHits()[key]; if (!a || !a.length) return 0;
    var cut = (now || Date.now()) - 30 * DAY, n = 0;
    for (var i = 0; i < a.length; i++) if (a[i] >= cut) n++;
    return n;
  }
  function resetHits() { _hits = {}; flushHits(); }
  if (typeof root.addEventListener === 'function') root.addEventListener('pagehide', function () { if (_flushTimer) { clearTimeout(_flushTimer); flushHits(); } });

  // ═══════════════════════════════════════════════════════════
  // 二、向量小工具
  // ═══════════════════════════════════════════════════════════
  function cosine(a, b) {
    if (!a || !b || !a.length || a.length !== b.length) return 0;
    var dot = 0, na = 0, nb = 0;
    for (var i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    return (na && nb) ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
  }
  function avgVectors(list) {
    if (!list.length) return null;
    var dim = list[0].length, out = new Array(dim).fill(0), n = 0;
    list.forEach(function (v) { if (v && v.length === dim) { n++; for (var i = 0; i < dim; i++) out[i] += v[i]; } });
    if (!n) return null;
    for (var j = 0; j < dim; j++) out[j] /= n;
    return out;
  }
  function termHits(term, hay, keys) {
    var t = String(term || '').trim().toLowerCase();
    if (t.length < 2) return false;
    if (String(hay || '').toLowerCase().indexOf(t) >= 0) return true;
    for (var i = 0; i < (keys || []).length; i++) {
      var k = String(keys[i] || '').toLowerCase();
      if (!k) continue;
      if (k === t || k.slice(-t.length - 1) === '.' + t || t.slice(-k.length - 1) === '.' + k) return true;
    }
    return false;
  }
  function hostsOf(steps) {
    var set = Object.create(null);
    (steps || []).forEach(function (st) {
      var code = String((st && (st.code || st.command)) || ''), re = /https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi, m;
      while ((m = re.exec(code))) set[m[1].toLowerCase().replace(/^www\./, '')] = 1;
    });
    return Object.keys(set);
  }

  // ═══════════════════════════════════════════════════════════
  // 三、組圖（純函式）
  // ═══════════════════════════════════════════════════════════
  var TYPE_META = {
    note: { label: '筆記', color: '#60a5fa' }, entity: { label: '記憶實體', color: '#fbbf24' },
    doc: { label: '向量庫文件', color: '#2dd4bf' }, skill: { label: '技能', color: '#4ade80' },
    card: { label: '檔案卡', color: '#c084fc' }, episodic: { label: '對話摘要', color: '#94a3b8' },
    thought: { label: 'AI 思考', color: '#facc15' }, core: { label: '核心', color: '#e0f2fe' }
  };
  var CORE_USER = 'core:user', CORE_AI = 'core:ai';
  var OWNER = { note: CORE_USER, doc: CORE_USER, entity: CORE_AI, skill: CORE_AI, card: CORE_AI, episodic: CORE_AI, thought: CORE_AI };
  var SHELL_R = [92, 138, 184, 230, 276, 322];                       // 殼層半徑：0 常用、1 近 30 天、2 近 90 天、3 更久、4 久未使用、5 AI 思考軌道
  var SHELL_NAME = ['近期常用', '30 天內', '90 天內', '更久以前', '久未使用', 'AI 思考軌道'];
  var SECTOR = { note: [1, 0.35, 0], entity: [-1, 0.35, 0], doc: [0.1, 1, 0.5], skill: [0.1, -1, 0.5], card: [0.35, 0.1, 1], episodic: [-0.35, 0.1, -1], thought: [0, 0.2, -1] };
  var KIND_META = {
    link: { label: '筆記連結', color: 'rgba(147,197,253,0.85)', width: 1.4, arrow: true },
    xref: { label: '實體交叉引用', color: 'rgba(251,191,36,0.85)', width: 1.4, arrow: true },
    source: { label: '來源（固化自）', color: 'rgba(251,146,60,0.6)', width: 1.0, arrow: true },
    mention: { label: '對話提到', color: 'rgba(148,163,184,0.45)', width: 0.8, arrow: false },
    sim: { label: '語意相似', color: 'rgba(45,212,191,0.4)', width: 0.8, arrow: false },
    compose: { label: '流程組成', color: 'rgba(74,222,128,0.8)', width: 1.4, arrow: true },
    uses: { label: '卡片×技能', color: 'rgba(192,132,252,0.6)', width: 1.0, arrow: false },
    same: { label: '同名', color: 'rgba(192,132,252,0.6)', width: 1.0, arrow: false },
    core: { label: '與核心的輻射線', color: 'rgba(148,163,184,0.18)', width: 0.3, arrow: false },
    insight: { label: 'AI 思考來源', color: 'rgba(250,204,21,0.55)', width: 1.0, arrow: true }
  };
  var DEFAULT_LAYERS = { note: true, entity: true, doc: true, skill: true, card: true, episodic: false, thought: true };

  // input: {notes, docs, chunks, core, episodic, skills, cards, cardState, now}
  // opts:  {layers, simThreshold, simTopK, staleDays, hitsFn}
  // 從長期記憶找出使用者幫 AI 取的名字（找不到回 ''）
  var AI_ENT = /(你的名字|你的名稱|你的暱稱|AI.{0,8}(名字|名稱|暱稱|稱呼)|助理.{0,6}(名字|名稱|暱稱|稱呼)|[祕秘]書.{0,6}(名字|名稱|暱稱|稱呼)|替你取名|幫你取名|給你取名)/i;
  var NAME_RE = [/(?:名字|名稱|暱稱|稱呼)\s*(?:是|為|叫|叫做|改為|改成|:|：)\s*[「『"“']?([^\s,，。；;、」』"”'（(]{1,12})/, /(?:叫做|叫|取名為|命名為)\s*[「『"“']?([^\s,，。；;、」』"”'（(]{1,12})/];
  var NAME_BAD = /^(ai|a\.i\.|助理|助手|秘書|祕書|使用者|用戶|我|你|他|她|它|機器人|模型|系統|不|沒有|未|無)$/i;
  function findAiName(core) {
    var best = null;
    (core || []).forEach(function (c) {
      var ent = String(c.entity || ''); if (!AI_ENT.test(ent)) return;
      var fact = String(c.fact || ''), nm = null;
      for (var i = 0; i < NAME_RE.length && !nm; i++) { var m = NAME_RE[i].exec(fact); if (m && !NAME_BAD.test(m[1])) nm = m[1]; }
      if (!nm) return;
      var ts = Number(c.last_updated) || 0, exact = /^你的(名字|名稱|暱稱)$/.test(ent.trim()) ? 1 : 0;
      if (!best || ts > best.ts || (ts === best.ts && exact > best.exact)) best = { name: nm, ts: ts, exact: exact };
    });
    return best ? best.name : '';
  }

  function buildGraph(input, opts) {
    input = input || {}; opts = opts || {};
    var layers = Object.assign({}, DEFAULT_LAYERS, opts.layers || {});
    var simThreshold = typeof opts.simThreshold === 'number' ? opts.simThreshold : 0.65;
    var simTopK = opts.simTopK || 3, staleMs = (opts.staleDays || 90) * DAY, now = input.now || Date.now();
    var hitsFn = opts.hitsFn || function (k) { return count30(k, now); };
    var nodes = [], byKey = Object.create(null), links = [], linkSet = Object.create(null);
    var stats = { nodes: {}, links: {}, issues: [], simSkipped: false, hasHits: false };

    function addNode(n) { if (byKey[n.key]) return byKey[n.key]; n.id = n.key; nodes.push(n); byKey[n.key] = n; stats.nodes[n.type] = (stats.nodes[n.type] || 0) + 1; return n; }
    function addLink(a, b, kind, w) {
      if (!a || !b || a === b || !byKey[a] || !byKey[b]) return false;
      var pairKey = (kind === 'link' || kind === 'xref' || kind === 'source' || kind === 'compose') ? a + '>' + b + '|' + kind : (a < b ? a + '|' + b : b + '|' + a) + '|' + kind;
      if (linkSet[pairKey]) return false;
      linkSet[pairKey] = 1;
      links.push({ source: a, target: b, kind: kind, w: w || 1 });
      stats.links[kind] = (stats.links[kind] || 0) + 1;
      return true;
    }

    var noteIds = Object.create(null);
    if (layers.note) (input.notes || []).forEach(function (n) {
      var k = 'note:' + n.id; noteIds[String(n.id)] = k;
      addNode({ key: k, type: 'note', name: n.title || '(未命名)', ts: Number(n._syncTs || n.id) || 0, group: n.folder || '未分類', tags: n.tags || [], ref: n.id, hits: 0 });
    });

    var docKeyById = Object.create(null);
    (input.docs || []).forEach(function (d) {
      if (d.sourceType === 'note' || String(d.id).indexOf('note_') === 0) {
        // 筆記匯入向量庫產生的文件＝那則筆記本身
        var nk = noteIds[String(d.sourceNoteId != null ? d.sourceNoteId : String(d.id).slice(5))];
        if (nk) { docKeyById[d.id] = nk; byKey[nk].indexed = true; }
        return;
      }
      if (!layers.doc) return;
      var k = 'doc:' + d.id; docKeyById[d.id] = k;
      addNode({ key: k, type: 'doc', name: d.name || d.id, ts: Number(d.addedAt) || 0, group: d.folderId || '', ref: d.id, hits: 0 });
    });

    var entKey = Object.create(null);
    if (layers.entity) (input.core || []).forEach(function (c) {
      var k = 'ent:' + c.entity; entKey[c.entity] = k;
      addNode({ key: k, type: 'entity', name: c.entity, ts: Number(c.last_updated) || 0, group: '', page: c.page_md || '', fact: c.fact || '', ref: c.entity, hits: 0, legacy: !c.page_md });
    });

    var epiKey = Object.create(null);
    if (layers.episodic) (input.episodic || []).forEach(function (e) {
      var k = 'epi:' + e.id; epiKey[e.id] = k;
      addNode({ key: k, type: 'episodic', name: e.topic || '(對話摘要)', ts: Number(e.createdAt) || 0, group: '', summary: e.summary || '', ref: e.id, hits: 0 });
    });

    var skillKey = Object.create(null);
    if (layers.skill) (input.skills || []).forEach(function (s) {
      if (s.type === 'script') return;
      var k = 'skill:' + s.name; skillKey[s.name] = k;
      addNode({ key: k, type: 'skill', name: s.description ? String(s.description).replace(/^【半成品】\s*/, '').slice(0, 30) : s.name, ts: Number(s.createdAt) || 0, group: s.type, partial: !!s.partial, ref: s.name, skillName: s.name, desc: s.description || '', hits: 0 });
    });

    var cardKey = Object.create(null), cardById = Object.create(null);
    if (layers.card) (input.cards || []).forEach(function (c) {
      var k = 'card:' + c.name; cardKey[c.name] = k; cardById[c.name] = c;
      var st = (input.cardState || {})[c.name] || {};
      addNode({ key: k, type: 'card', name: c.title || c.name, ts: Number(st.lastUsed) || (c.verified ? Date.parse(c.verified) : 0) || 0, group: c.kind, suspect: !!st.suspect, ref: c.name, body: c.body || '', hits: 0 });
    });

    if (layers.thought) (input.thoughts || []).forEach(function (t) {
      addNode({ key: 'thought:' + t.id, type: 'thought', name: t.title || '(AI 思考)', ts: Number(t.createdAt) || 0, group: t.cluster || '', body: t.text || '', adopted: t.status === 'adopted', thoughtKind: t.kind, ref: t.id, hits: 0 });
    });

    // ── 邊 ──
    if (layers.note) (input.notes || []).forEach(function (n) {
      (Array.isArray(n.links) ? n.links : []).forEach(function (l) { addLink('note:' + n.id, noteIds[String(l.id)], 'link'); });
    });
    (input.core || []).forEach(function (c) {
      var from = entKey[c.entity]; if (!from) return;
      var re = /\[\[([^\]\n]{1,60})\]\]/g, m;
      while ((m = re.exec(c.page_md || ''))) { var t = m[1].trim(); if (t !== c.entity) addLink(from, entKey[t], 'xref'); }
      (Array.isArray(c.source_refs) ? c.source_refs : []).forEach(function (ref) {
        var to = docKeyById[ref] || noteIds[String(ref).replace(/^note_/, '')] || epiKey[ref];
        addLink(from, to, 'source');
      });
    });
    (input.episodic || []).forEach(function (e) {
      (e.entities || []).forEach(function (en) { addLink(epiKey[e.id], entKey[en], 'mention'); });
    });
    (input.thoughts || []).forEach(function (t) {
      var tk = 'thought:' + t.id, ek = entKey[t.cluster] || entKey[Object.keys(entKey).filter(function (x) { return String(x).trim().toLowerCase() === String(t.cluster || '').trim().toLowerCase(); })[0]];
      addLink(tk, ek, 'insight');
    });
    (input.skills || []).forEach(function (s) {
      if (s.type !== 'flow') return;
      (s.steps || []).forEach(function (it) { if (it && it.blockKind === 'skill') addLink(skillKey[s.name], skillKey[it.skillName], 'compose'); });
    });
    (input.cards || []).forEach(function (c) {
      var ck = cardKey[c.name]; if (!ck) return;
      (input.skills || []).forEach(function (s) {
        var sk = skillKey[s.name]; if (!sk) return;
        var hay = [s.description, s.goal, s.name].join(' '), hosts = hostsOf(s.steps);
        if ((c.match || []).some(function (t) { return termHits(t, hay, hosts); })) addLink(ck, sk, 'uses');
      });
      var names = [c.title].concat(c.match || []).map(function (x) { return String(x || '').trim().toLowerCase(); });
      Object.keys(entKey).forEach(function (en) { if (names.indexOf(en.trim().toLowerCase()) >= 0) addLink(ck, entKey[en], 'same'); });
    });

    // ── 語意相似（筆記＋文件）──
    var vecByDoc = Object.create(null);
    (input.chunks || []).forEach(function (c) { if (c && c.docId && Array.isArray(c.vector) && c.vector.length) (vecByDoc[c.docId] || (vecByDoc[c.docId] = [])).push(c.vector); });
    var simNodes = [];
    Object.keys(vecByDoc).forEach(function (docId) {
      var nk = docKeyById[docId]; if (!nk || !byKey[nk]) return;
      var v = avgVectors(vecByDoc[docId]); if (v) simNodes.push({ key: nk, v: v });
    });
    if (simNodes.length > SIM_NODE_CAP) { stats.simSkipped = true; }
    else {
      var top = simNodes.map(function () { return []; });
      for (var i = 0; i < simNodes.length; i++) {
        for (var j = i + 1; j < simNodes.length; j++) {
          var sim = cosine(simNodes[i].v, simNodes[j].v);
          if (sim >= simThreshold) { top[i].push({ j: j, s: sim }); top[j].push({ j: i, s: sim }); }
        }
      }
      top.forEach(function (arr, i) {
        arr.sort(function (a, b) { return b.s - a.s; });
        arr.slice(0, simTopK).forEach(function (x) {
          var a = simNodes[i].key, b = simNodes[x.j].key;
          var already = linkSet[a + '>' + b + '|link'] || linkSet[b + '>' + a + '|link'];
          if (!already) addLink(a, b, 'sim', x.s);
        });
      });
    }

    // ── 狀態 ──
    var degree = Object.create(null);
    links.forEach(function (l) { degree[l.source] = (degree[l.source] || 0) + 1; degree[l.target] = (degree[l.target] || 0) + 1; });
    nodes.forEach(function (n) {
      var hk = n.type === 'note' ? ['note:' + n.ref, 'doc:note_' + n.ref] : [n.key];
      n.hits = hk.reduce(function (a, k) { return a + hitsFn(k); }, 0);
      if (n.hits) stats.hasHits = true;
      n.degree = degree[n.key] || 0;
      n.val = 1 + Math.min(n.degree, 12) + (n.hits ? 1 : 0);
      var staleAge = n.ts && (now - n.ts) > staleMs;
      n.stale = !!staleAge;
      n.issue = null;
      if (n.type === 'entity') {
        if (staleAge) n.issue = { level: 'bad', text: '超過 ' + Math.round((now - n.ts) / DAY) + ' 天沒更新，內容可能已過時' };
        else if (n.legacy) n.issue = { level: 'warn', text: '還是舊格式（只有一句話事實，沒有完整頁面）' };
        else if (n.legacy === false) { /* 正常 */ }
      } else if (n.type === 'card' && n.suspect) n.issue = { level: 'bad', text: '最近套用這張卡時任務失敗，內容可能已過時' };
      else if (n.type === 'skill' && n.partial) n.issue = { level: 'warn', text: '半成品技能（任務沒完成，只供參考，不能直接執行）' };
      if (n.issue) stats.issues.push({ key: n.key, name: n.name, level: n.issue.level, text: n.issue.text });
      // 灰暗：久未更新而且最近沒被用到（卡片沒有更新時間，不判定灰暗）
      n.dim = !!(staleAge && !n.hits && n.type !== 'card');
    });
    stats.issues.sort(function (a, b) { return (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1); });
    // ── 殼層（由內到外）與核心 ──
    nodes.forEach(function (n) {
      if (n.type === 'thought') { n.band = 5; return; }
      var age = n.ts ? now - n.ts : Infinity;
      n.band = n.hits >= 4 ? 0 : n.hits >= 1 ? 1 : age <= 30 * DAY ? 2 : age <= 90 * DAY ? 3 : n.ts ? 4 : 3;
    });
    if (opts.core !== false) {
      var regular = nodes.slice();
      addNode({ key: CORE_USER, type: 'core', name: '你', ts: now, group: '', hits: 0, degree: 0, val: 50, band: -1, who: 'user', stale: false, dim: false, issue: null });
      addNode({ key: CORE_AI, type: 'core', name: findAiName(input.core) || 'NOVA', ts: now, group: '', hits: 0, degree: 0, val: 50, band: -1, who: 'ai', stale: false, dim: false, issue: null });
      addLink(CORE_USER, CORE_AI, 'core', 1);
      regular.forEach(function (n) { addLink(OWNER[n.type] || CORE_AI, n.key, 'core', 1); });
      byKey[CORE_USER].degree = byKey[CORE_AI].degree = regular.length;
    }
    return { nodes: nodes, links: links, stats: stats };
  }

  function nodeAlpha(n, hasHits) {
    if (n.type === 'core') return 1;
    if (n.dim) return 0.22;
    if (!hasHits) return 0.85;
    return 0.5 + 0.5 * Math.min(n.hits, 8) / 8;
  }
  var CORE_COLOR = { user: '#38bdf8', ai: '#c084fc' };
  function nodeHex(n) { return n.type === 'core' ? (CORE_COLOR[n.who] || '#e0f2fe') : TYPE_META[n.type].color; }
  function hashStr(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rgba(hex, a) {
    var h = hex.replace('#', ''), r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(2) + ')';
  }

  // ═══════════════════════════════════════════════════════════
  // 四、介面
  // ═══════════════════════════════════════════════════════════
  var _ui = null;   // 目前開著的圖譜 {el, graph, input, layers, ...}
  function fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString('zh-TW') : '（無記錄）'; }

  // v1.6.0：HUD 樣式（玻璃面板＋折角線＋等寬數字；白晝＝藍圖風格）
  function injectHudStyle() {
    if (typeof document === 'undefined' || document.getElementById('nbg-hud-style')) return;
    var st = document.createElement('style'); st.id = 'nbg-hud-style';
    st.textContent = [
      '.nbg-root .nbg-hud{background:rgba(6,14,30,.72)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(34,211,238,.28)!important;box-shadow:inset 0 0 22px rgba(34,211,238,.07)}',
      '.nbg-root .nbg-hud::before,.nbg-root .nbg-hud::after{content:"";position:absolute;width:12px;height:12px;border-color:#22d3ee;border-style:solid;pointer-events:none;opacity:.9}',
      '.nbg-root .nbg-hud::before{top:-1px;left:-1px;border-width:2px 0 0 2px;border-top-left-radius:inherit}',
      '.nbg-root .nbg-hud::after{bottom:-1px;right:-1px;border-width:0 2px 2px 0;border-bottom-right-radius:inherit}',
      '.nbg-root .nbg-hud-bad{border-color:rgba(248,113,113,.45)!important}.nbg-root .nbg-hud-bad::before,.nbg-root .nbg-hud-bad::after{border-color:#f87171}',
      '.nbg-root .nbg-headbar{background:linear-gradient(180deg,rgba(8,18,38,.96),rgba(3,7,18,.92))!important;border-bottom:1px solid rgba(34,211,238,.25)!important;box-shadow:0 1px 0 rgba(34,211,238,.08),0 6px 18px rgba(0,0,0,.35)}',
      '.nbg-root .nbg-headbar button{background:rgba(34,211,238,.08)!important;border:1px solid rgba(34,211,238,.25)!important}',
      '.nbg-root .nbg-title{letter-spacing:.5px;text-shadow:0 0 10px rgba(34,211,238,.45)}',
      '.nbg-root .nbg-mono,.nbg-root .nbg-num{font-family:"JetBrains Mono","Cascadia Mono",Consolas,ui-monospace,monospace}',
      '.nbg-tele-row{display:flex;gap:14px}.nbg-tele-cell{display:flex;flex-direction:column;min-width:52px}',
      '.nbg-tele-cell b{font-size:1.15rem;font-weight:700;color:#e0f2fe;text-shadow:0 0 8px rgba(34,211,238,.55)}.nbg-tele-cell span{color:#67e8f9;opacity:.75;font-size:.66rem;letter-spacing:.5px}',
      '.nbg-live{display:inline-block;width:7px;height:7px;border-radius:50%;background:#22d3ee;box-shadow:0 0 8px #22d3ee;margin-right:6px;animation:nbgBlink 1.6s ease-in-out infinite}',
      '@keyframes nbgBlink{0%,100%{opacity:1}50%{opacity:.25}}',
      '@media (prefers-reduced-motion:reduce){.nbg-live{animation:none}}',
      '.nbg-root.nbg-light #nbg-legend.nbg-hud,.nbg-root.nbg-light #nbg-tele.nbg-hud{background:rgba(239,246,255,.86)!important;border-color:rgba(29,78,216,.35)!important;box-shadow:inset 0 0 18px rgba(29,78,216,.05)}',
      '.nbg-root.nbg-light #nbg-legend.nbg-hud::before,.nbg-root.nbg-light #nbg-legend.nbg-hud::after,.nbg-root.nbg-light #nbg-tele.nbg-hud::before,.nbg-root.nbg-light #nbg-tele.nbg-hud::after{border-color:#1d4ed8}',
      '.nbg-root.nbg-light #nbg-legend [style*="#e2e8f0"]{color:#0f2a5c!important}',
      '.nbg-root.nbg-light .nbg-headbar{background:linear-gradient(180deg,#f8fbff,#e8f0fb)!important;border-bottom-color:rgba(29,78,216,.3)!important;box-shadow:0 1px 0 rgba(29,78,216,.08)}',
      '.nbg-root.nbg-light .nbg-title{color:#0f2a5c!important;text-shadow:none}.nbg-root.nbg-light .nbg-headbar button{background:rgba(29,78,216,.06)!important;border-color:rgba(29,78,216,.25)!important;color:#1e3a8a!important}',
      '.nbg-root.nbg-light .nbg-tele-cell b{color:#0f2a5c;text-shadow:none}.nbg-root.nbg-light .nbg-tele-cell span{color:#1d4ed8}.nbg-root.nbg-light .nbg-live{background:#1d4ed8;box-shadow:none}',
      '.nbg-root.nbg-light #nbg-legend,.nbg-root.nbg-light #nbg-tele{color:#1e293b}',
      '.nbg-root #nbg-tele .nbg-tele-row{gap:8px}.nbg-root #nbg-tele .nbg-tele-cell{min-width:38px}.nbg-root #nbg-tele .nbg-tele-cell b{font-size:.9rem}.nbg-root #nbg-tele .nbg-tele-cell span{font-size:.6rem}',   // 手機版：遙測縮小，不擋圖
      '.nbg-root .scene-nav-info{display:none!important}'   // 手機版：不顯示滑鼠操作說明
    ].join('\n');
    document.head.appendChild(st);
  }

  function close() {
    if (!_ui) return;
    try { if (_ui.resizeHandler) root.removeEventListener('resize', _ui.resizeHandler); } catch (e) { /* 忽略 */ }
    try { if (_ui.raf) root.cancelAnimationFrame(_ui.raf); _ui.raf = 0; _ui.pulse = null; } catch (e) { /* 忽略 */ }
    try { if (_ui.keyHandler) document.removeEventListener('keydown', _ui.keyHandler, true); } catch (e) { /* 忽略 */ }
    try { if (_ui.graph && _ui.graph._destructor) _ui.graph._destructor(); } catch (e) { /* 忽略 */ }
    if (_ui.el && _ui.el.parentNode) _ui.el.parentNode.removeChild(_ui.el);
    _ui = null;
  }

  async function open() {
    if (_ui) close();
    if (!D.collect) { toast('大腦圖譜尚未就緒'); return; }
    var mount = (D.mountEl && D.mountEl()) || null;
    var el = document.createElement('div');
    el.style.cssText = (mount ? 'position:absolute;' : 'position:fixed;') + 'inset:0;z-index:230;display:flex;flex-direction:column;background:#020617;color:#cbd5e1;font-size:0.8rem;padding-top:env(safe-area-inset-top,0);';   // 手機版排版
    injectHudStyle();
    el.className = 'nbg-root' + ((D.isLight && D.isLight()) ? ' nbg-light' : '');
    var BTN = 'padding:6px 10px;border-radius:8px;border:none;background:#1e293b;color:#cbd5e1;font-size:0.8rem;white-space:nowrap;';
    el.innerHTML = '<div id="nbg-head" class="nbg-headbar" style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:#0f172a;border-bottom:1px solid #1e293b;">'
      + '<div class="nbg-title" style="font-weight:700;font-size:0.95rem;color:#fff;flex:1;">🧠 AI 大腦圖譜</div>'
      + '<button id="nbg-findbtn" title="搜尋記憶內容、字串取代" style="' + BTN + 'color:#67e8f9;">🔍</button>'
      + '<button id="nbg-refresh" style="' + BTN + '">🔄</button>'
      + '<button id="nbg-close" style="' + BTN + '">✕ 關閉</button></div>'
      + '<div id="nbg-layers" style="display:flex;gap:6px;padding:6px 12px;overflow-x:auto;white-space:nowrap;background:#0f172a;"></div>'
      + '<div id="nbg-ctl" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:4px 12px 8px;background:#0f172a;border-bottom:1px solid #1e293b;">'
      + '<label style="display:flex;align-items:center;gap:6px;color:#94a3b8;">相似度 ≥ <span id="nbg-simv">0.65</span><input id="nbg-sim" type="range" min="0.5" max="0.9" step="0.01" value="0.65" style="width:90px;"></label>'
      + '<label style="display:flex;align-items:center;gap:4px;color:#94a3b8;"><input id="nbg-labels" type="checkbox" checked>標籤</label>'
      + '<label style="display:flex;align-items:center;gap:4px;color:#94a3b8;"><input id="nbg-shell" type="checkbox" checked>同心殼層</label>'
      + '<button id="nbg-issues" style="' + BTN + 'color:#fca5a5;"></button>'
      + '<button id="nbg-legend-btn" style="' + BTN + '">圖例</button></div>'
      + '<div id="nbg-body" style="flex:1;position:relative;overflow:hidden;min-height:0;">'
      + '<div id="nbg-canvas" style="position:absolute;inset:0;touch-action:none;"></div>'
      + '<div id="nbg-tele" class="nbg-hud nbg-mono" style="position:absolute;left:8px;top:8px;padding:6px 10px;font-size:0.66rem;pointer-events:none;transform-origin:top left;"></div>'
      + '<div id="nbg-legend" class="nbg-hud" style="display:none;position:absolute;left:8px;bottom:8px;right:8px;max-height:45%;overflow:auto;background:rgba(15,23,42,0.94);border:1px solid #1e293b;border-radius:10px;padding:8px 10px;font-size:0.72rem;line-height:1.6;"></div>'
      + '<div id="nbg-detail" class="nbg-hud" style="display:none;position:absolute;left:8px;right:8px;bottom:8px;max-height:58%;background:rgba(15,23,42,0.97);border:1px solid #334155;border-radius:12px;padding:10px 12px;overflow:auto;"></div>'
      + '<div id="nbg-find" class="nbg-hud" style="display:none;position:absolute;left:8px;right:8px;top:8px;max-height:calc(100% - 16px);min-height:160px;background:rgba(15,23,42,0.97);border:1px solid #334155;border-radius:12px;padding:10px;overflow:hidden;flex-direction:column;z-index:3;"></div>'
      + '<div id="nbg-issuelist" class="nbg-hud nbg-hud-bad" style="display:none;position:absolute;left:8px;right:8px;top:8px;max-height:60%;background:rgba(15,23,42,0.97);border:1px solid #7f1d1d;border-radius:12px;padding:10px;overflow:auto;"></div>'
      + '<div id="nbg-msg" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#64748b;text-align:center;padding:24px;pointer-events:none;"></div></div>';
    (mount || document.body).appendChild(el);
    var $ = function (s) { return el.querySelector(s); };
    var ui = _ui = { el: el, graph: null, input: null, layers: Object.assign({}, DEFAULT_LAYERS), sim: 0.65, labels: true, selected: null, episodicLoaded: false, data: null, shell: true,
      hl: null, hover: null, lastAct: Date.now(), raf: 0, tele: {}, lastPulse: '' };
    $('#nbg-close').onclick = close;
    $('#nbg-msg').textContent = '載入圖譜函式庫與資料中…（第一次需要下載圖譜函式庫）';
    try {
      await (D.loadLib ? D.loadLib() : Promise.resolve());
      ui.input = await D.collect({ episodic: false });
    } catch (e) {
      $('#nbg-msg').textContent = '載入失敗：' + (e.message || e); return;
    }
    if (_ui !== ui) return;   // 載入中途被關掉

    var light = D.isLight ? !!D.isLight() : false;
    var colors = light ? { bg: '#eef4fb', text: '#1e293b', label: 'rgba(238,244,251,0.82)', accent: '#1d4ed8', accentHex: 0x1d4ed8 }
                       : { bg: '#030712', text: '#e0f2fe', label: 'rgba(3,7,18,0.72)', accent: '#22d3ee', accentHex: 0x22d3ee };
    el.style.background = colors.bg;
    var reduced = false; try { reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { reduced = false; }
    function fxOn() { return !!(ui.data && ui.data.nodes.length <= FX_NODE_CAP && LIB().THREE && LIB().THREE.Mesh); }   // 手機版：舊的 3D 函式庫包（v2）沒有 Mesh 時用簡化畫法

    function renderLayers() {
      $('#nbg-layers').innerHTML = Object.keys(TYPE_META).filter(function (t) { return t !== 'core' && (t !== 'thought' || ((ui.input && ui.input.thoughts && ui.input.thoughts.length) || (ui.data && ui.data.stats.nodes.thought))); }).map(function (t) {
        var n = ui.data ? (ui.data.stats.nodes[t] || 0) : 0;
        return '<label style="display:flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;border:1px solid ' + TYPE_META[t].color + ';cursor:pointer;color:' + TYPE_META[t].color + ';">'
          + '<input type="checkbox" data-layer="' + t + '"' + (ui.layers[t] ? ' checked' : '') + '>' + TYPE_META[t].label + (ui.layers[t] ? ' ' + n : '') + '</label>';
      }).join('');
      el.querySelectorAll('[data-layer]').forEach(function (cb) {
        cb.onchange = async function () {
          var t = cb.getAttribute('data-layer');
          ui.layers[t] = cb.checked;
          if (t === 'episodic' && cb.checked && !ui.episodicLoaded) {
            $('#nbg-msg').textContent = '讀取對話摘要中…';
            try { var more = await D.collect({ episodic: true }); ui.input.episodic = more.episodic || []; ui.episodicLoaded = true; } catch (e) { toast('讀取對話摘要失敗：' + (e.message || e)); }
            $('#nbg-msg').textContent = '';
          }
          rebuild();
        };
      });
    }
    function renderLegend() {
      var s = ui.data.stats;
      $('#nbg-legend').innerHTML = '<div style="color:#e2e8f0;font-weight:700;margin-bottom:2px;">圖例</div>'
        + (ui.shell ? '<div style="margin-bottom:3px;">中心＝<span style="color:#38bdf8;">你</span>＋<span style="color:#c084fc;">' + esc(((ui.data.nodes.find(function (x) { return x.key === CORE_AI; }) || {}).name) || 'NOVA') + '</span>；由內往外：' + SHELL_NAME.slice(0, 5).join(' → ') + '；同色同類型聚在同一扇區</div>' : '')
        + (fxOn() ? '<div style="margin-bottom:3px;">每顆神經元＝一則記憶／知識，顏色＝類型；沿著軸突跑的光點＝電信號（相關記憶被連帶喚起）</div>' : (ui.data.nodes.length > FX_NODE_CAP ? '<div style="margin-bottom:3px;color:#fbbf24;">節點超過 ' + FX_NODE_CAP + ' 個，已改用簡化畫法（不放電）</div>' : ''))
        + '<div>亮度＝最近 30 天被用到的次數' + (s.hasHits ? '' : '（<span style="color:#fbbf24;">活躍度從這個版本起才開始累計，目前還沒有資料</span>）') + '</div>'
        + '<div>灰暗＝超過 90 天沒更新且最近沒被用到</div>'
        + '<div><span style="color:#f87171;">◯ 紅圈</span>＝需要處理　<span style="color:#fbbf24;">◯ 黃圈</span>＝提醒</div>'
        + '<div style="margin-top:4px;color:#e2e8f0;font-weight:700;">連線</div>'
        + Object.keys(KIND_META).filter(function (k) { return s.links[k]; }).map(function (k) {
          return '<div><span style="display:inline-block;width:18px;height:3px;background:' + KIND_META[k].color + ';vertical-align:middle;margin-right:6px;"></span>' + KIND_META[k].label + ' ' + s.links[k] + '</div>';
        }).join('')
        + (s.simSkipped ? '<div style="color:#fbbf24;margin-top:4px;">筆記＋文件超過 ' + SIM_NODE_CAP + ' 個，已略過語意相似連線</div>' : '');
      var bad = s.issues.filter(function (i) { return i.level === 'bad'; }).length, warn = s.issues.length - bad;
      $('#nbg-issues').textContent = s.issues.length ? ('⚠️ ' + bad + ' 需處理・' + warn + ' 提醒') : '✅ 沒有需要處理的項目';
      $('#nbg-issues').style.color = s.issues.length ? '#fca5a5' : '#86efac';
    }
    function focus(key) {
      var n = ui.data && ui.data.nodes.find(function (x) { return x.key === key; });
      if (!n) return;
      if (ui.graph && n.x != null) {
        var r = 1 + 90 / Math.max(1, Math.hypot(n.x, n.y, n.z));
        bump(); ui.graph.cameraPosition({ x: n.x * r, y: n.y * r, z: n.z * r }, n, 800);
      }
      select(n);
    }
    // ── v1.6.0：鄰居高亮、鎖定框、連線顏色、流動光點 ──
    function lkKey(v) { return typeof v === 'object' && v ? v.key : v; }
    function computeHl(key) {
      var keys = {}, links = new Set(); keys[key] = 1;
      ui.data.links.forEach(function (l) {
        var a = lkKey(l.source), b = lkKey(l.target);
        if (a === key || b === key) { keys[a] = keys[b] = 1; links.add(l); }
      });
      return { keys: keys, links: links };
    }
    function fadeCol(c, f) { return c.replace(/rgba\(([^,]+),([^,]+),([^,]+),([^)]+)\)/, function (m, r, g, b, a) { return 'rgba(' + r + ',' + g + ',' + b + ',' + (Number(a) * f).toFixed(3) + ')'; }); }
    function linkCol(l) {
      var c = KIND_META[l.kind].color;
      if (fxOn()) c = l.kind === 'core' ? (light ? 'rgba(30,58,138,0.06)' : 'rgba(148,197,255,0.05)') : fadeCol(c, light ? 0.85 : 0.75);
      if (ui.hl) c = ui.hl.links.has(l) ? fadeCol(c.replace(/,[\d.]+\)$/, ',1)'), 0.95) : fadeCol(c, 0.12);
      return c;
    }
    function linkAct(l) {
      var a = l.source && typeof l.source === 'object' ? l.source : null, b = l.target && typeof l.target === 'object' ? l.target : null;
      return Math.max(a && a.type !== 'core' ? a.hits || 0 : 0, b && b.type !== 'core' ? b.hits || 0 : 0);
    }
    function linkParticles(l) {
      return 0;   // v1.6.1：改用電信號，不再常駐流動光點
      /* eslint-disable no-unreachable */
      if (!fxOn() || reduced) return 0;
      var act = linkAct(l); if (!act) return 0;
      if (ui.hl && !ui.hl.links.has(l)) return 0;
      return l.kind === 'core' ? 1 : Math.min(4, 1 + Math.floor(act / 2));
    }
    function linkPartCol(l) { return l.kind === 'core' ? colors.accent : KIND_META[l.kind].color.replace(/,[\d.]+\)$/, ',1)'); }
    function refreshLinks() {
      var g = ui.graph; if (!g) return;
      g.linkColor(linkCol).linkDirectionalParticles(linkParticles).linkDirectionalParticleColor(linkPartCol);
    }
    function applyHighlight() {
      Object.keys(ui.objs).forEach(function (k) {
        var o = ui.objs[k]; if (!o || !o.userData || !o.userData.mats) return;
        var f = !ui.hl || ui.hl.keys[k] ? 1 : 0.12;
        o.userData.mats.forEach(function (m) { m.opacity = (m.userData.base != null ? m.userData.base : 1) * f; });
      });
      refreshLinks();
    }
    function setReticle(key) { ui.selKey = fxOn() ? key : null; }   // v1.6.1：選取＝細胞體光暈放大呼吸（取代鎖定框）
    function clearSelection() {
      ui.selected = null; ui.hl = ui.searchHl || null; setReticle(null); applyHighlight();
    }
    function select(n) {
      ui.selected = n.key;
      if (fxOn()) { ui.hl = computeHl(n.key); applyHighlight(); setReticle(n.key); }
      var box = $('#nbg-detail'); box.style.display = 'block';
      try { var lg0 = $('#nbg-legend'); if (lg0) lg0.style.display = 'none'; var il0 = $('#nbg-issuelist'); if (il0) il0.style.display = 'none'; if (ui.find && ui.find.open) { $('#nbg-find').style.display = 'none'; ui.find.open = false; } } catch (e) { /* 手機版：面板不疊在一起 */ }
      var neigh = [];
      ui.data.links.forEach(function (l) {
        var s = typeof l.source === 'object' ? l.source.key : l.source, t = typeof l.target === 'object' ? l.target.key : l.target;
        var o = s === n.key ? t : (t === n.key ? s : null);
        if (o) { var on = ui.data.nodes.find(function (x) { return x.key === o; }); if (on) neigh.push({ n: on, kind: l.kind }); }
      });
      var body = '';
      if (n.type === 'entity') body = '<pre style="white-space:pre-wrap;background:#020617;border:1px solid #1e293b;border-radius:8px;padding:8px;max-height:240px;overflow:auto;margin:6px 0;">' + esc((n.page || n.fact || '').slice(0, 2000)) + '</pre>';
      else if (n.type === 'episodic') {
        var epi = (ui.input.episodic || []).find(function (e) { return e.id === n.ref; }) || {}, canEdit = !!(D.episodic && D.episodic.update);
        var fs = 'width:100%;box-sizing:border-box;background:#020617;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;font-size:15px;';
        body = canEdit
          ? '<div style="margin:8px 0 2px;color:#94a3b8;">主題</div><input id="nbg-ep-topic" style="' + fs + '" value="' + esc(epi.topic || '') + '">'
            + '<div style="margin:8px 0 2px;color:#94a3b8;">摘要內容</div><textarea id="nbg-ep-sum" rows="9" style="' + fs + 'resize:vertical;line-height:1.55;">' + esc(epi.summary || n.summary || '') + '</textarea>'
            + '<div style="margin:8px 0 2px;color:#94a3b8;">相關實體（用逗號分隔，會影響圖上的連線）</div><input id="nbg-ep-ents" style="' + fs + '" value="' + esc((epi.entities || []).join(', ')) + '">'
            + '<div style="display:flex;gap:8px;margin:10px 0 4px;"><button id="nbg-ep-save" style="flex:1;padding:6px 10px;border-radius:8px;border:none;cursor:pointer;background:#0ea5e9;color:#fff;font-weight:700;">💾 儲存修改</button>'
            + '<button id="nbg-ep-del" style="padding:6px 10px;border-radius:8px;border:none;cursor:pointer;background:#7f1d1d;color:#fecaca;">🗑 刪除</button></div><div id="nbg-ep-msg" style="min-height:1.2em;color:#94a3b8;font-size:0.72rem;"></div>'
          : '<div style="margin:6px 0;color:#cbd5e1;">' + esc((n.summary || '').slice(0, 800)) + '</div>';
      }
      else if (n.type === 'thought') body = '<div style="margin:6px 0;padding:8px;border-radius:8px;background:rgba(250,204,21,.12);border:1px solid rgba(250,204,21,.4);color:#fde68a;line-height:1.6;">' + esc(n.body || '') + '</div><div style="color:#94a3b8;">叢集：' + esc(n.group) + (n.adopted ? '　✅ 已採納為正式記憶' : '　（AI 推演，尚未採納）') + '</div>';
      else if (n.type === 'skill') body = '<div style="margin:6px 0;color:#cbd5e1;">' + esc(n.desc) + '</div>';
      else if (n.type === 'card') body = '<pre style="white-space:pre-wrap;background:#020617;border:1px solid #1e293b;border-radius:8px;padding:8px;max-height:200px;overflow:auto;margin:6px 0;">' + esc((n.body || '').slice(0, 1200)) + '</pre>';
      else if (n.type === 'note') body = '<div style="margin:6px 0;color:#94a3b8;">資料夾：' + esc(n.group) + (n.tags && n.tags.length ? '　標籤：' + esc(n.tags.join('、')) : '') + '<br>' + (n.indexed ? '✅ 已匯入向量庫' : '⚪ 尚未匯入向量庫（沒有語意相似連線）') + '</div>';
      var ed = (n.type !== 'episodic' && n.type !== 'core' && D.edit && D.edit[n.type]) || null, edFields = null;
      if (ed) { try { edFields = ed.fields(n, ui.input) || []; } catch (e) { edFields = null; } }
      if (ed && edFields) {
        var efs = 'width:100%;box-sizing:border-box;background:#020617;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;font-size:15px;';
        if (ed.replaceBody) body = '';
        body += '<div style="margin-top:8px;padding-top:6px;border-top:1px solid #1e293b;">'
          + edFields.map(function (f) {
              var lab = '<div style="margin:8px 0 2px;color:#94a3b8;">' + esc(f.label) + (f.hint ? ' <span style="color:#64748b;">（' + esc(f.hint) + '）</span>' : '') + '</div>';
              if (f.rows && f.rows > 1) return lab + '<textarea data-edf="' + esc(f.id) + '" rows="' + f.rows + '" style="' + efs + 'resize:vertical;line-height:1.55;"' + (f.readonly ? ' readonly' : '') + '>' + esc(f.value || '') + '</textarea>';
              return lab + '<input data-edf="' + esc(f.id) + '" style="' + efs + '" value="' + esc(f.value || '') + '"' + (f.readonly ? ' readonly' : '') + '>';
            }).join('')
          + '<div style="display:flex;gap:8px;margin:10px 0 4px;">'
          + (edFields.some(function (f) { return !f.readonly; }) ? '<button id="nbg-ed-save" style="flex:1;padding:6px 10px;border-radius:8px;border:none;cursor:pointer;background:#0ea5e9;color:#fff;font-weight:700;">💾 儲存修改</button>' : '')
          + (ed.noDelete ? '' : '<button id="nbg-ed-del" style="padding:6px 10px;border-radius:8px;border:none;cursor:pointer;background:#7f1d1d;color:#fecaca;">🗑 刪除</button>')
          + '</div><div id="nbg-ed-msg" style="min-height:1.2em;color:#94a3b8;font-size:0.72rem;"></div></div>';
      }
      var openBtn = (n.type === 'note' && D.open.note) || (n.type === 'skill' && D.open.skill) || (n.type === 'card' && D.open.card);
      box.innerHTML = '<div style="display:flex;gap:6px;align-items:flex-start;"><div style="flex:1;"><div style="color:' + TYPE_META[n.type].color + ';font-size:0.72rem;">' + TYPE_META[n.type].label + (n.partial ? '・半成品' : '') + '</div>'
        + '<div style="color:#f1f5f9;font-weight:700;font-size:0.95rem;word-break:break-all;">' + esc(n.name) + '</div></div>'
        + '<button id="nbg-dclose" style="border:none;background:#1e293b;color:#cbd5e1;border-radius:6px;padding:2px 8px;cursor:pointer;">✕</button></div>'
        + '<div style="color:#94a3b8;margin-top:4px;">最後更新：' + fmtDate(n.ts) + '<br>最近 30 天被用到：' + n.hits + ' 次　連線：' + n.degree + '</div>'
        + (n.issue ? '<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:' + (n.issue.level === 'bad' ? '#450a0a' : '#422006') + ';color:' + (n.issue.level === 'bad' ? '#fca5a5' : '#fde68a') + ';">' + (n.issue.level === 'bad' ? '🔴 ' : '🟡 ') + esc(n.issue.text) + '</div>' : '')
        + (n.dim ? '<div style="margin-top:6px;color:#64748b;">灰暗：超過 90 天沒更新，最近也沒被用到</div>' : '')
        + body
        + (openBtn ? '<button id="nbg-open" style="margin:4px 0 8px;padding:6px 12px;border-radius:8px;border:none;cursor:pointer;background:#0ea5e9;color:#fff;font-weight:700;">' + (n.type === 'note' ? '開啟筆記' : n.type === 'card' ? '開啟檔案卡管理' : '查看技能') + '</button>' : '')
        + '<div style="color:#e2e8f0;font-weight:700;margin-top:6px;">相連的節點（' + neigh.length + '）</div>'
        + neigh.slice(0, 20).map(function (x, i) { return '<div data-nb="' + esc(x.n.key) + '" style="padding:3px 0;cursor:pointer;color:' + TYPE_META[x.n.type].color + ';">• ' + esc(x.n.name.slice(0, 36)) + ' <span style="color:#64748b;">（' + KIND_META[x.kind].label + '）</span></div>'; }).join('')
        + (neigh.length > 20 ? '<div style="color:#64748b;">…還有 ' + (neigh.length - 20) + ' 個</div>' : '');
      box.querySelector('#nbg-dclose').onclick = function () { box.style.display = 'none'; clearSelection(); };
      var ob = box.querySelector('#nbg-open');
      if (ob) ob.onclick = function () {
        if (n.type === 'note') { close(); D.open.note(n.ref); }
        else if (n.type === 'card') D.open.card(n.ref);
        else if (n.type === 'skill') D.open.skill(n.ref);
      };
      box.querySelectorAll('[data-nb]').forEach(function (d) { d.onclick = function () { focus(d.getAttribute('data-nb')); }; });
      var esv = box.querySelector('#nbg-ed-save'), edl = box.querySelector('#nbg-ed-del');
      if (ed && (esv || edl)) {
        var emsg = function (tx, bad) { var m = box.querySelector('#nbg-ed-msg'); if (m) { m.textContent = tx; m.style.color = bad ? '#fca5a5' : '#94a3b8'; } };
        var lock = function (v) { if (esv) esv.disabled = v; if (edl) edl.disabled = v; };
        var reload = async function (reselect) {
          ui.input = await D.collect({ episodic: ui.layers.episodic }); ui.episodicLoaded = !!ui.layers.episodic; rebuild();
          if (reselect) { var nn = ui.data.nodes.find(function (x) { return x.key === reselect; }); if (nn) select(nn); else { box.style.display = 'none'; ui.selected = null; } }
        };
        if (esv) esv.onclick = async function () {
          var vals = {}; box.querySelectorAll('[data-edf]').forEach(function (e) { vals[e.getAttribute('data-edf')] = e.value; });
          lock(true); emsg('儲存中…');
          try { await ed.save(n, vals); toast('✅ 已儲存'); await reload(n.key); }
          catch (er) { emsg('儲存失敗：' + (er && er.message || er), true); lock(false); }
        };
        if (edl) {
          var armed2 = false;
          edl.onclick = async function () {
            if (!ed.ownConfirm && !armed2) { armed2 = true; edl.textContent = '⚠ 再按一次確認刪除'; setTimeout(function () { if (edl.isConnected) { armed2 = false; edl.textContent = '🗑 刪除'; } }, 4000); return; }
            lock(true); emsg('刪除中…');
            try {
              var r = await ed.remove(n);
              if (r === false) { emsg('已取消'); lock(false); armed2 = false; edl.textContent = '🗑 刪除'; return; }
              box.style.display = 'none'; ui.selected = null; toast('🗑 已刪除'); await reload(null);
            } catch (er) { emsg('刪除失敗：' + (er && er.message || er), true); lock(false); armed2 = false; edl.textContent = '🗑 刪除'; }
          };
        }
      }
      var sv = box.querySelector('#nbg-ep-save'), dl = box.querySelector('#nbg-ep-del');
      if (sv && dl) {
        var msg = function (t, bad) { var m = box.querySelector('#nbg-ep-msg'); if (m) { m.textContent = t; m.style.color = bad ? '#fca5a5' : '#94a3b8'; } };
        sv.onclick = async function () {
          var topic = box.querySelector('#nbg-ep-topic').value.trim(), sum = box.querySelector('#nbg-ep-sum').value.trim(), ents = box.querySelector('#nbg-ep-ents').value.split(/[,，、]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 8);
          if (!sum) { msg('摘要內容不能是空的（要清掉整則請按刪除）', true); return; }
          sv.disabled = dl.disabled = true; msg('儲存中…（重新向量化）');
          try {
            await D.episodic.update(n.ref, { topic: topic, summary: sum, entities: ents });
            var e0 = (ui.input.episodic || []).find(function (e) { return e.id === n.ref; }); if (e0) { e0.topic = topic; e0.summary = sum; e0.entities = ents; }
            toast('✅ 已儲存這則對話摘要'); rebuild();
          } catch (er) { msg('儲存失敗：' + (er && er.message || er), true); sv.disabled = dl.disabled = false; }
        };
        var armed = false;
        dl.onclick = async function () {
          if (!armed) { armed = true; dl.textContent = '⚠ 再按一次確認刪除'; setTimeout(function () { if (dl.isConnected) { armed = false; dl.textContent = '🗑 刪除'; } }, 4000); return; }
          sv.disabled = dl.disabled = true; msg('刪除中…');
          try {
            await D.episodic.remove(n.ref);
            ui.input.episodic = (ui.input.episodic || []).filter(function (e) { return e.id !== n.ref; });
            box.style.display = 'none'; ui.selected = null; toast('🗑 已刪除這則對話摘要'); rebuild();
          } catch (er) { msg('刪除失敗：' + (er && er.message || er), true); sv.disabled = dl.disabled = false; armed = false; dl.textContent = '🗑 刪除'; }
        };
      }
    }
    function renderIssueList() {
      var box = $('#nbg-issuelist');
      if (box.style.display === 'block') { box.style.display = 'none'; return; }
      if (ui.find && ui.find.open) toggleFind(false);
      var s = ui.data.stats;
      box.innerHTML = '<div style="color:#fca5a5;font-weight:700;margin-bottom:6px;">需要注意的項目（點一下飛到該節點）</div>'
        + (s.issues.length ? s.issues.map(function (i) {
          return '<div data-ik="' + esc(i.key) + '" style="padding:4px 0;border-top:1px solid #1e293b;cursor:pointer;"><span>' + (i.level === 'bad' ? '🔴' : '🟡') + '</span> <b style="color:#e2e8f0;">' + esc(i.name.slice(0, 30)) + '</b><div style="color:#94a3b8;font-size:0.72rem;">' + esc(i.text) + '</div></div>';
        }).join('') : '<div style="color:#86efac;">沒有需要處理的項目 🎉</div>');
      box.style.display = 'block';
      box.querySelectorAll('[data-ik]').forEach(function (d) { d.onclick = function () { focus(d.getAttribute('data-ik')); }; });
    }

    var ringTex = {};
    function ringSprite(level) {
      if (!LIB().THREE) return null;
      if (!ringTex[level]) {
        var c = document.createElement('canvas'); c.width = c.height = 64;
        var g = c.getContext('2d');
        if (!g) return null;
        g.lineWidth = 6; g.strokeStyle = level === 'bad' ? '#ef4444' : '#f59e0b';
        g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.stroke();
        ringTex[level] = new (LIB().THREE.CanvasTexture)(c);
        if (LIB().THREE.SRGBColorSpace) ringTex[level].colorSpace = LIB().THREE.SRGBColorSpace;   // 不設的話顏色會被當成線性色，紅色變粉紅
      }
      // depthTest 關掉＋renderOrder 拉高：圈圈一律畫在球體外面、不被半透明的球體蓋掉顏色
      var sp = new (LIB().THREE.Sprite)(new (LIB().THREE.SpriteMaterial)({ map: ringTex[level], transparent: true, depthWrite: false, depthTest: false }));
      sp.renderOrder = 10;
      return sp;
    }
    var glowTex = {};
    function glowSprite(hex) {
      var T = LIB().THREE; if (!T) return null;
      if (!glowTex[hex]) {
        var c = document.createElement('canvas'); c.width = c.height = 128;
        var g = c.getContext('2d'); if (!g) return null;
        var gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
        gr.addColorStop(0, rgba(hex, 0.85)); gr.addColorStop(0.35, rgba(hex, 0.28)); gr.addColorStop(1, rgba(hex, 0));
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        glowTex[hex] = new T.CanvasTexture(c);
        if (T.SRGBColorSpace) glowTex[hex].colorSpace = T.SRGBColorSpace;
      }
      var sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex[hex], transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      sp.renderOrder = 2; return sp;
    }
    // ── v1.6.0：科技感節點（形狀＝類型；線框外殼＋亮色內核＋光暈） ──
    var geoCache = {};
    function unitGeo(type) {
      var T = LIB().THREE;
      if (!geoCache[type]) {
        geoCache[type] = type === 'note' ? new T.OctahedronGeometry(1, 0) : type === 'entity' ? new T.IcosahedronGeometry(1, 0) : type === 'doc' ? new T.BoxGeometry(1.35, 1.35, 1.35)
          : type === 'skill' ? new T.TetrahedronGeometry(1.15, 0) : type === 'card' ? new T.TorusGeometry(0.85, 0.28, 6, 14) : type === 'episodic' ? new T.DodecahedronGeometry(1, 0)
          : type === 'thought' ? new T.OctahedronGeometry(0.8, 0) : type === 'sphere' ? new T.SphereGeometry(1, 16, 12) : type === 'ico1' ? new T.IcosahedronGeometry(1, 1) : new T.IcosahedronGeometry(1, 0);
      }
      return geoCache[type];
    }
    // v1.6.1：樹突幾何（固定亂數種子，同一節點每次長得一樣；幾種變體共用）
    var dendCache = {}, dotTexC = null;
    function dotTex() {   // 圓形柔邊點（避免 Points 畫成方塊）
      if (dotTexC) return dotTexC;
      var T = LIB().THREE, c = document.createElement('canvas'); c.width = c.height = 32; var g = c.getContext('2d'); if (!g) return null;
      var gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32); dotTexC = new T.CanvasTexture(c); return dotTexC;
    }
    function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function dendGeo(variant, count) {
      var key = variant + '_' + count; if (dendCache[key]) return dendCache[key];
      var T = LIB().THREE, R = rng(variant * 7919 + count), segs = [], tips = [];
      var rv = function () { var u = R() * 2 - 1, th = R() * Math.PI * 2, q = Math.sqrt(1 - u * u); return new T.Vector3(q * Math.cos(th), u, q * Math.sin(th)); };
      var grow = function (from, dir, len, depth) {
        var mid = from.clone().add(dir.clone().multiplyScalar(len * 0.5)).add(rv().multiplyScalar(len * 0.12));
        var end = from.clone().add(dir.clone().multiplyScalar(len));
        segs.push(from, mid, mid, end);
        if (depth >= 2) { tips.push(end); return; }
        var kids = depth === 0 ? 2 : (R() < 0.6 ? 2 : 1);
        for (var k = 0; k < kids; k++) grow(end, dir.clone().add(rv().multiplyScalar(0.75)).normalize(), len * (0.55 + R() * 0.2), depth + 1);
      };
      for (var i = 0; i < count; i++) { var d = rv(); grow(d.clone(), d, 1.3 + R() * 1.1, 0); }
      dendCache[key] = { lines: new T.BufferGeometry().setFromPoints(segs), tips: new T.BufferGeometry().setFromPoints(tips) };
      return dendCache[key];
    }
    function fxNodeObject(n) {
      var T = LIB().THREE, group = new T.Group(), hex = nodeHex(n), r = Math.cbrt(n.val) * 4, a = nodeAlpha(n, ui.data.stats.hasHits), h = hashStr(n.key), isCore = n.type === 'core';
      var add = light ? T.NormalBlending : T.AdditiveBlending, ud = { mats: [], spin: (0.04 + (h % 100) / 1500) * (h & 1 ? 1 : -1), ph: (h % 628) / 100 };
      var reg = function (m) { m.userData.base = m.opacity; ud.mats.push(m); return m; };
      var sr = r * (isCore ? 0.62 : 0.55);
      // 樹突＋突觸末端
      var dg = dendGeo(isCore ? 100 + (h % 3) : h % 7, isCore ? 14 : 5 + (h % 3));
      var dend = new T.Group();
      dend.add(new T.LineSegments(dg.lines, reg(new T.LineBasicMaterial({ color: hex, transparent: true, opacity: Math.max(0.12, a * (light ? 0.8 : 0.6)), depthWrite: false, blending: add }))));
      dend.add(new T.Points(dg.tips, reg(new T.PointsMaterial({ map: dotTex(), color: hex, size: isCore ? 3 : 2, transparent: true, opacity: Math.max(0.15, a * 0.9), depthWrite: false, blending: add }))));
      dend.scale.setScalar(sr); dend.rotation.set(h % 7, (h >>> 3) % 7, 0); group.add(dend); ud.dend = dend;
      // 細胞體＋細胞核
      var soma = new T.Mesh(unitGeo('sphere'), reg(new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: Math.max(0.2, a * 0.9) })));
      soma.scale.setScalar(sr); group.add(soma); ud.soma = soma; ud.somaBase = sr;
      if (!light) { var nuc = new T.Mesh(unitGeo('sphere'), reg(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: n.dim ? 0.08 : 0.35 + 0.4 * a, depthWrite: false, blending: add }))); nuc.scale.setScalar(sr * 0.42); group.add(nuc); }
      if (!n.dim || isCore) {
        var gl = glowSprite(hex);
        if (gl) { if (light) gl.material.blending = T.NormalBlending; var gsz = isCore ? r * 4.2 : r * (2.6 + 2.2 * a); gl.scale.set(gsz, gsz, 1); gl.material.opacity = isCore ? 0.9 : (light ? 0.25 : 0.3 + 0.5 * a); reg(gl.material); group.add(gl); ud.glow = gl; ud.glowBase = gsz; }
      }
      if (n.issue) {
        var sp = ringSprite(n.issue.level);
        if (sp) { var sz = r * 2 * 1.45 * (64 / 54); sp.scale.set(sz, sz, 1); reg(sp.material); group.add(sp); }
      }
      if (typeof LIB().SpriteText === 'function' && (isCore || ui.labels)) {
        var t = new (LIB().SpriteText)(isCore ? n.name : (n.name.length > 18 ? n.name.slice(0, 17) + '…' : n.name));
        if (isCore) { t.textHeight = 6; t.fontWeight = '700'; } else { t.textHeight = 2.2; t.backgroundColor = colors.label; t.padding = 1; t.borderRadius = 2; }
        t.color = colors.text; t.position.set(0, -(isCore ? r * 1.9 + 4 : r * (n.issue ? 1.55 : 1.2) + 3.5), 0); reg(t.material); group.add(t);
      }
      group.userData = ud; ui.objs[n.key] = group;
      return group;
    }
    function nodeObject(n) {
      if (fxOn() && LIB().THREE) return fxNodeObject(n);
      var group = null, T = LIB().THREE;
      if (!T) return false;
      group = new T.Group();
      if (n.type === 'core') {
        var gs = glowSprite(nodeHex(n)); if (gs) { gs.scale.set(86, 86, 1); group.add(gs); }
        if (typeof LIB().SpriteText === 'function') {
          var ct = new (LIB().SpriteText)(n.name); ct.textHeight = 8; ct.color = colors.text; ct.fontWeight = '700'; ct.position.set(0, -(Math.cbrt(n.val) * 4 + 7), 0); group.add(ct);
        }
        return group;
      }
      if (n.issue) {
        var sp = ringSprite(n.issue.level);
        // 3d-force-graph 的球體半徑＝cbrt(val)×4；圈圈要比球體大一圈（畫布裡的圓只佔 54/64）
        if (sp) { var sz = Math.cbrt(n.val) * 4 * 2 * 1.45 * (64 / 54); sp.scale.set(sz, sz, 1); group.add(sp); }
      }
      if (ui.labels && typeof LIB().SpriteText === 'function') {
        var t = new (LIB().SpriteText)(n.name.length > 18 ? n.name.slice(0, 17) + '…' : n.name);
        t.textHeight = 2.2; t.color = colors.text; t.backgroundColor = colors.label; t.padding = 1; t.borderRadius = 2;
        t.position.set(0, -(Math.cbrt(n.val) * 4 * (n.issue ? 1.55 : 1) + 3.5), 0);
        group.add(t);
      }
      return group.children.length ? group : false;
    }

    function clearGuides() {
      if (ui.guides) { try { ui.graph.scene().remove(ui.guides); ui.guides.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } catch (e) { /* 忽略 */ } ui.guides = null; }
    }
    function drawGuides() { clearGuides(); }   // v1.6.1：不再畫殼層同心圓／雷達（殼層佈局照舊）
    function tiltCamera() {
      if (!ui.graph || !ui.shell) return;
      var mr = 0; ui.data.nodes.forEach(function (n) { if (n.band >= 0) mr = Math.max(mr, SHELL_R[n.band]); });
      try { ui.graph.cameraPosition(fxOn() ? { x: 0, y: mr * 0.55, z: mr * 1.75 } : { x: 0, y: mr * 1.25, z: mr * 2.5 }, { x: 0, y: 0, z: 0 }, 900); } catch (e) { /* 忽略 */ }
    }
    function reheat(g) { setTimeout(function () { if (_ui === ui && ui.graph === g) { try { g.d3ReheatSimulation(); } catch (e) { /* 忽略 */ } } }, 120); }   // graphData 要等下一個畫面才會建好 layout，太早重啟會讓函式庫讀到 undefined
    // 殼層圓心＝兩顆核心的中點（拖曳核心時整張圖跟著走）
    function shellCenter() {
      var sx = 0, sy = 0, sz = 0, n = 0;
      (ui.data ? ui.data.nodes : []).forEach(function (x) { if (x.type === 'core') { sx += (x.fx != null ? x.fx : (x.x || 0)); sy += (x.fy != null ? x.fy : (x.y || 0)); sz += (x.fz != null ? x.fz : (x.z || 0)); n++; } });
      return n ? { x: sx / n, y: sy / n, z: sz / n } : { x: 0, y: 0, z: 0 };
    }
    function onCoreDrag(node, t) {
      if (!ui.shell || node.type !== 'core' || !t) return;
      ui.data.nodes.forEach(function (o) {      // 另一顆核心一起平移，兩核心維持相對位置
        if (o.type !== 'core' || o === node) return;
        ['x', 'y', 'z'].forEach(function (c) { if (o['f' + c] != null) o['f' + c] += t[c]; o[c] = (o[c] || 0) + t[c]; });
      });
    }
    function moveGuides() { if (ui.guides) { var c = shellCenter(); ui.guides.position.set(c.x, c.y, c.z); } }
    function applyShell() {
      var g = ui.graph; if (!g) return;
      if (!ui.shell) {
        g.d3Force('nbgShell', null);
        if (ui._center) g.d3Force('center', ui._center);   // 還原原本的置中力
        ui.data.nodes.forEach(function (n) { if (n.type === 'core') { n.fx = n.fy = n.fz = undefined; } n._sx = null; });
        var lk0 = g.d3Force('link'); if (lk0 && lk0.strength) lk0.strength(function (l) { return l.kind === 'core' ? 0 : 1; });
        var ch0 = g.d3Force('charge'); if (ch0 && ch0.strength) ch0.strength(-30);
        clearGuides(); reheat(g); return;
      }
      ui.data.nodes.forEach(function (n) {
        if (n.type === 'core') { n.fx = n.who === 'user' ? -14 : 14; n.fy = 0; n.fz = 0; return; }
        var d = SECTOR[n.type] || [0, 1, 0], h = hashStr(n.key);
        var v = [d[0] + ((h & 255) / 255 - 0.5) * 1.1, d[1] + (((h >>> 8) & 255) / 255 - 0.5) * 1.1, d[2] + (((h >>> 16) & 255) / 255 - 0.5) * 1.1];
        var L = Math.hypot(v[0], v[1], v[2]) || 1, r = SHELL_R[Math.max(0, Math.min(5, n.band))] * (0.93 + (h >>> 24) / 255 * 0.14);
        n._sx = v[0] / L * r; n._sy = v[1] / L * r; n._sz = v[2] / L * r;
        if (n.x == null) { n.x = n._sx; n.y = n._sy; n.z = n._sz; }
      });
      var cf = g.d3Force('center'); if (cf) { ui._center = cf; g.d3Force('center', null); }   // d3 的置中力會把整張圖拉回原點，拖曳核心時圖譜就不會跟著動
      var all = ui.data.nodes;
      var force = function (alpha) {
        var k = 0.32 * alpha, c = shellCenter();
        for (var i = 0; i < all.length; i++) { var n = all[i]; if (n._sx == null || n.type === 'core') continue; n.vx += (c.x + n._sx - n.x) * k; n.vy += (c.y + n._sy - n.y) * k; n.vz += (c.z + n._sz - n.z) * k; }
      };
      force.initialize = function (ns) { all = ns; };
      g.d3Force('nbgShell', force);
      var lk = g.d3Force('link'); if (lk && lk.strength) lk.strength(function (l) { return l.kind === 'core' ? 0 : 0.04; });
      var ch = g.d3Force('charge'); if (ch && ch.strength) ch.strength(-14);
      drawGuides(); reheat(g); if (!ui.tilted) { ui.tilted = true; setTimeout(function () { if (_ui === ui) tiltCamera(); }, 700); }
    }
    // ── v1.6.0：遙測、動畫迴圈、思考脈衝 ──
    function teleTargets() {
      var d = ui.data || { nodes: [], links: [], stats: { issues: [] } };
      return { n: d.nodes.length, l: d.links.length, a: d.nodes.filter(function (x) { return x.hits > 0 && x.type !== 'core'; }).length, i: (d.stats.issues || []).length };
    }
    function renderTele(snap) {
      var box = $('#nbg-tele'); if (!box) return;
      var tg = teleTargets(), cur = ui.tele.cur || { n: 0, l: 0, a: 0, i: 0 };
      if (snap || reduced) cur = Object.assign({}, tg);
      ui.tele.cur = cur; ui.tele.tg = tg;
      var cell = function (v, lb) { return '<div class="nbg-tele-cell"><b class="nbg-num">' + Math.round(v) + '</b><span>' + lb + '</span></div>'; };
      var last = ui.lastPulse ? esc(ui.lastPulse.name) + ' · ' + new Date(ui.lastPulse.t).toLocaleTimeString() : '待命中';
      box.innerHTML = '<div style="margin-bottom:5px;color:' + (light ? '#1d4ed8' : '#67e8f9') + ';letter-spacing:1px;"><span class="nbg-live"></span>LIVE · NEURAL MAP' + (fxOn() ? '' : ' · 簡化模式（節點 &gt; ' + FX_NODE_CAP + '）') + '</div>'
        + '<div class="nbg-tele-row">' + cell(cur.n, '節點') + cell(cur.l, '連線') + cell(cur.a, '30天活躍') + cell(cur.i, '待處理') + '</div>'
        + '<div style="margin-top:5px;opacity:.8;max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">最近活動：' + last + '</div>';
    }
    function teleStep() {
      var cur = ui.tele.cur, tg = ui.tele.tg; if (!cur || !tg) return;
      var moved = false;
      ['n', 'l', 'a', 'i'].forEach(function (k) { var d = tg[k] - cur[k]; if (Math.abs(d) > 0.5) { cur[k] += d * 0.12; moved = true; } else cur[k] = tg[k]; });
      if (moved || ui.tele.dirty) { ui.tele.dirty = false; renderTele(false); ui.tele.cur = cur; }
    }
    function bump() { ui.lastAct = Date.now(); }
    // ── v1.6.1：電信號 ──
    var sigs = [];
    function nodeOf(v) { return typeof v === 'object' && v ? v : ui.byKey[v]; }
    function killSig(sg) { sg.sps.forEach(function (sp) { try { if (sp.parent) sp.parent.remove(sp); sp.material.dispose(); } catch (e) { /* 忽略 */ } }); }
    function clearSigs() { sigs.forEach(killSig); sigs = []; }
    function spawnSig(l, fromKey, depth, force) {
      if (!ui.graph || sigs.length >= SIG_MAX || reduced) return;
      var a = nodeOf(l.source), b = nodeOf(l.target); if (!a || !b || a.x == null || b.x == null) return;
      var rev = a.key !== fromKey, from = rev ? b : a, to = rev ? a : b, T = LIB().THREE;
      if (ui.hl && !(ui.hl.keys[from.key] && ui.hl.keys[to.key])) return;
      var col = from.type === 'core' ? colors.accent : nodeHex(from), sps = [];
      [[15, 1], [10, 0.55], [7, 0.32], [5, 0.16]].forEach(function (q) {
        var sp = glowSprite(col); if (!sp) return;
        sp.material = sp.material.clone(); sp.material.opacity = q[1]; if (light) sp.material.blending = T.NormalBlending;
        sp.scale.set(q[0], q[0], 1); sp.renderOrder = 6; ui.graph.scene().add(sp); sps.push(sp);
      });
      var dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      sigs.push({ l: l, from: from, to: to, rev: rev, u: 0, dur: Math.max(0.35, Math.min(1.4, dist / 140)), depth: depth, force: !!force, sps: sps });
    }
    function sigPos(sg, u, out) {
      u = Math.max(0, Math.min(1, u)); var c = sg.l.__curve, uu = sg.rev ? 1 - u : u;
      if (c && c.getPoint) { var p = c.getPoint(uu); out.set(p.x, p.y, p.z); return; }
      var a = sg.rev ? sg.to : sg.from, b = sg.rev ? sg.from : sg.to;
      out.set(a.x + (b.x - a.x) * uu, a.y + (b.y - a.y) * uu, a.z + (b.z - a.z) * uu);
    }
    function relayFrom(node, viaLink, depth, force) {
      var list = (ui.adj[node.key] || []).filter(function (l) { return l !== viaLink; });
      if (!list.length) return;
      var n = force ? Math.min(3, list.length) : (Math.random() < 0.55 ? 1 : 2);
      for (var i = 0; i < n && list.length; i++) spawnSig(list.splice(Math.floor(Math.random() * list.length), 1)[0], node.key, depth, false);
    }
    function stepSigs(dt) {
      var T = LIB().THREE, v = new T.Vector3();
      for (var i = sigs.length - 1; i >= 0; i--) {
        var sg = sigs[i]; sg.u += dt / sg.dur;
        sg.sps.forEach(function (sp, j) { sigPos(sg, sg.u - j * 0.045, v); sp.position.copy(v); });
        if (sg.u >= 1 + 3 * 0.045) {
          killSig(sg); sigs.splice(i, 1);
          ui.flash[sg.to.key] = Date.now();
          if (sg.to.type !== 'core' && sg.depth < 3 && (sg.force || Math.random() < 0.5)) relayFrom(sg.to, sg.l, sg.depth + 1, sg.force && sg.depth === 0);
        }
      }
    }
    function fireSpontaneous() {
      var pool = ui.seeds; if (!pool || !pool.total) return;
      var seed = null;
      if (ui.selKey && ui.adj[ui.selKey] && ui.adj[ui.selKey].length && Math.random() < 0.6) seed = ui.byKey[ui.selKey];
      else { var x = Math.random() * pool.total; for (var i = 0; i < pool.list.length; i++) { x -= pool.list[i].w; if (x <= 0) { seed = pool.list[i].n; break; } } }
      if (!seed) return;
      if (ui.hl && !ui.hl.keys[seed.key]) return;
      ui.flash[seed.key] = Date.now();
      relayFrom(seed, null, 0, false);
    }
    function loop(ts) {
      if (_ui !== ui) return;
      ui.raf = root.requestAnimationFrame(loop);
      var dt = Math.min(0.05, ui._lt ? (ts - ui._lt) / 1000 : 0.016); ui._lt = ts;
      teleStep();
      if (!fxOn() || !ui.graph || (typeof document !== 'undefined' && document.hidden)) return;
      var t = ts / 1000, now = Date.now();
      if (reduced) return;
      Object.keys(ui.objs).forEach(function (k) {
        var o = ui.objs[k], u = o && o.userData; if (!u || !u.mats) return;
        if (u.dend) u.dend.rotation.y += u.spin * dt;
        var fl = ui.flash[k], boost = 0;
        if (fl) { var p = (now - fl) / 700; if (p >= 1) delete ui.flash[k]; else boost = Math.sin(p * Math.PI); }
        var sel = ui.selKey === k ? 0.6 + 0.25 * Math.sin(t * 3) : 0;
        if (u.soma) u.soma.scale.setScalar(u.somaBase * (1 + 0.05 * Math.sin(t * 1.6 + u.ph) + boost * 0.45));
        if (u.glow) { var s = u.glowBase * (1 + 0.06 * Math.sin(t * 1.6 + u.ph) + boost * 1.3 + sel); u.glow.scale.set(s, s, 1); }
      });
      if (ui.dust) ui.dust.rotation.y += 0.012 * dt;
      stepSigs(dt);
      ui.nextFire = (ui.nextFire || 0) - dt;
      if (ui.nextFire <= 0) { fireSpontaneous(); ui.nextFire = (ui.selKey ? 0.35 : 0.55) + Math.random() * 0.8; }
      if (now - ui.lastAct > 6000) {   // 閒置自轉
        try {
          var cam = ui.graph.cameraPosition(), c = shellCenter(), dx = cam.x - c.x, dz = cam.z - c.z, a = 0.06 * dt, ca = Math.cos(a), sa = Math.sin(a);
          ui.graph.cameraPosition({ x: c.x + dx * ca - dz * sa, y: cam.y, z: c.z + dx * sa + dz * ca }, c);
        } catch (e) { /* 忽略 */ }
      }
    }
    ui.objs = {}; ui.flash = {}; ui.adj = {}; ui.byKey = {};
    ui.pulse = function (key) {
      if (_ui !== ui || !ui.data) return;
      var n = ui.byKey[key]; if (!n) return;
      ui.lastPulse = { name: TYPE_META[n.type].label + '：' + n.name, t: Date.now() }; ui.tele.dirty = true;
      if (!fxOn() || !ui.graph) return;
      ui.flash[key] = Date.now();
      if (reduced) return;
      var lk = ui.data.links.find(function (l) { return l.kind === 'core' && lkKey(l.target) === key; });
      if (lk) spawnSig(lk, lkKey(lk.source), 0, true); else relayFrom(n, null, 1, true);
    };
    function makeDust() {
      var T = LIB().THREE; if (!T || !ui.graph) return;
      if (ui.dust) { try { ui.graph.scene().remove(ui.dust); ui.dust.geometry.dispose(); ui.dust.material.dispose(); } catch (e) { /* 忽略 */ } ui.dust = null; }
      if (!fxOn()) return;
      var R = rng(7), pts = [];
      for (var i = 0; i < 600; i++) { var u = R() * 2 - 1, th = R() * Math.PI * 2, q = Math.sqrt(1 - u * u), rr = 60 + Math.cbrt(R()) * 460; pts.push(new T.Vector3(q * Math.cos(th) * rr, u * rr * 0.7, q * Math.sin(th) * rr)); }
      ui.dust = new T.Points(new T.BufferGeometry().setFromPoints(pts), new T.PointsMaterial({ map: dotTex(), color: light ? 0x1e3a8a : 0x7dd3fc, size: 2, transparent: true, opacity: light ? 0.22 : 0.32, depthWrite: false, blending: light ? T.NormalBlending : T.AdditiveBlending }));
      ui.graph.scene().add(ui.dust);
    }
    function applyFx() {
      var g = ui.graph; if (!g) return;
      var on = fxOn(), T = LIB().THREE;
      clearSigs();
      ui.byKey = {}; ui.adj = {};
      ui.data.nodes.forEach(function (n) { ui.byKey[n.key] = n; });
      ui.data.links.forEach(function (l) {
        if (l.kind === 'core') return;
        var a = lkKey(l.source), b = lkKey(l.target);
        (ui.adj[a] || (ui.adj[a] = [])).push(l); (ui.adj[b] || (ui.adj[b] = [])).push(l);
      });
      var list = [], total = 0;
      ui.data.nodes.forEach(function (n) { if (n.type === 'core' || !ui.adj[n.key]) return; var w = n.dim ? 0.05 : 0.3 + Math.min(n.hits || 0, 8); list.push({ n: n, w: w }); total += w; });
      ui.seeds = { list: list, total: total };
      try { g.scene().fog = (on && T && T.FogExp2) ? new T.FogExp2(colors.bg, light ? 0.0008 : 0.0011) : null; } catch (e) { /* 忽略 */ }
      if (!on) { ui.hl = null; setReticle(null); }
      ui.objs = {};
      g.nodeThreeObjectExtend(function () { return !fxOn(); }).nodeThreeObject(nodeObject);
      refreshLinks();
      makeDust();
      if (ui.shell) drawGuides(); else clearGuides();
      if (ui.selected && on) { var sn = ui.byKey[ui.selected]; if (sn) { ui.hl = computeHl(sn.key); setTimeout(function () { if (_ui === ui) { applyHighlight(); setReticle(ui.selected); } }, 0); } }
      renderTele(false); renderLegend();
    }
    // ═════ v1.7.0：記憶內容搜尋／字串取代 ═════
    ui.find = { open: false, q: '', rep: '', cs: false, re: false, hits: [], undo: null, busy: false };
    function rawNote(n) { return (ui.input.notes || []).find(function (x) { return String(x.id) === String(n.ref); }) || {}; }
    function stripHtml(h) { return String(h || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
    function epiOf(n) { return (ui.input.episodic || []).find(function (e) { return e.id === n.ref; }) || {}; }
    // 每個節點可搜尋的文字段落：[{label, text, edit:欄位id|null}]
    function searchParts(n) {
      var P = function (label, text, edit) { return { label: label, text: String(text == null ? '' : text), edit: edit || null }; };
      switch (n.type) {
        case 'entity': return [P('名稱', n.name), P('一句話事實', n.fact, 'fact'), P('完整頁面', n.page, 'page')];
        case 'episodic': var e = epiOf(n); return [P('主題', e.topic || n.name, 'topic'), P('摘要', e.summary || n.summary, 'summary'), P('相關實體', (e.entities || []).join(', '))];
        case 'thought': return [P('標題', n.name, 'title'), P('AI 思考內容', n.body, 'text')];
        case 'card': var c = (ui.input.cards || []).find(function (x) { return x.name === n.ref; }) || {}; return [P('標題', c.title || n.name, 'title'), P('比對詞', (c.match || []).join(', '), 'match'), P('內文', c.body || n.body, 'body')];
        case 'skill': return [P('技能檔名', n.ref || n.name), P('說明', n.desc, 'desc')];
        case 'note': var x = rawNote(n); return [P('標題', x.title || n.name, 'title'), P('標籤', (x.tags || n.tags || []).join(', '), 'tags'), P('內文', stripHtml(x.content || x.body || x.text || ''))];
        case 'doc': return [P('文件名稱', n.name, 'name')];
        default: return [P('名稱', n.name)];
      }
    }
    function makeRe() {
      var f = ui.find; if (!f.q) return null;
      try { return new RegExp(f.re ? f.q : f.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + (f.cs ? '' : 'i')); } catch (e) { return { error: e.message }; }
    }
    function countIn(re, t) { re.lastIndex = 0; var c = 0, m; while ((m = re.exec(t))) { c++; if (m[0] === '') re.lastIndex++; if (c > 9999) break; } return c; }
    function replIn(re, t) { re.lastIndex = 0; var r = ui.find.rep; return ui.find.re ? t.replace(re, r) : t.replace(re, function () { return r; }); }
    function snippet(re, t) {
      re.lastIndex = 0; var m = re.exec(t); if (!m) return '';
      var a = Math.max(0, m.index - 28), b = Math.min(t.length, m.index + m[0].length + 40);
      return (a > 0 ? '…' : '') + esc(t.slice(a, m.index).replace(/\s+/g, ' ')) + '<mark style="background:#facc15;color:#0f172a;border-radius:2px;padding:0 1px;">' + esc(m[0]) + '</mark>' + esc(t.slice(m.index + m[0].length, b).replace(/\s+/g, ' ')) + (b < t.length ? '…' : '');
    }
    function canEditField(n, fid) {
      if (!fid) return false;
      if (n.type === 'episodic') return !!(D.episodic && D.episodic.update);
      return !!(D.edit && D.edit[n.type] && D.edit[n.type].save);
    }
    function runSearch() {
      var f = ui.find, re = makeRe(); f.hits = []; f.err = '';
      if (re && re.error) { f.err = '正規表示式有誤：' + re.error; re = null; }
      if (re) {
        ui.data.nodes.forEach(function (n) {
          if (n.type === 'core') return;
          var parts = searchParts(n), tot = 0, ed = 0, ro = 0, snip = '', where = [];
          parts.forEach(function (pt) {
            var c = countIn(re, pt.text); if (!c) return;
            tot += c; where.push(pt.label); if (canEditField(n, pt.edit)) ed += c; else ro += c;
            if (!snip) snip = '<span style="color:#64748b;">' + esc(pt.label) + '：</span>' + snippet(re, pt.text);
          });
          if (tot) f.hits.push({ n: n, tot: tot, ed: ed, ro: ro, snip: snip, where: where });
        });
        f.hits.sort(function (a, b) { return b.tot - a.tot; });
      }
      var keys = {}; f.hits.forEach(function (h) { keys[h.n.key] = 1; });
      ui.searchHl = f.hits.length ? { keys: keys, links: new Set() } : null;
      if (!ui.selected) { ui.hl = ui.searchHl; applyHighlight(); }
      renderFind();
    }
    function renderFind(msg) {
      var box = $('#nbg-find'), f = ui.find; if (!box) return;
      var inp = 'width:100%;box-sizing:border-box;background:#020617;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;font-size:15px;';
      var btn = function (id, label, bg, dis) { return '<button id="' + id + '"' + (dis ? ' disabled' : '') + ' style="padding:5px 10px;border-radius:8px;border:none;cursor:' + (dis ? 'default' : 'pointer') + ';background:' + bg + ';color:#fff;font-weight:700;opacity:' + (dis ? 0.45 : 1) + ';white-space:nowrap;">' + label + '</button>'; };
      var nEd = 0, nNodes = 0, nRo = 0; f.hits.forEach(function (h) { nEd += h.ed; nRo += h.ro; if (h.ed) nNodes++; });
      if (!box._built) {
        box._built = true;
        box.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;"><b style="color:#e2e8f0;">🔍 記憶內容搜尋／取代</b><button id="nbg-fx-close" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:1rem;">✕</button></div>'
          + '<input id="nbg-fq" placeholder="搜尋名稱與內容…" style="' + inp + '">'
          + '<div style="display:flex;gap:6px;margin-top:6px;"><input id="nbg-fr" placeholder="取代為…（留空＝刪除命中字串）" style="' + inp + 'flex:1;"></div>'
          + '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0;color:#94a3b8;font-size:0.75rem;">'
          + '<label style="display:flex;gap:4px;align-items:center;"><input id="nbg-fcs" type="checkbox">區分大小寫</label>'
          + '<label style="display:flex;gap:4px;align-items:center;"><input id="nbg-fre" type="checkbox">正規表示式</label></div>'
          + '<div id="nbg-fbar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;"></div>'
          + '<div id="nbg-fmsg" style="min-height:1.1em;font-size:0.72rem;margin:4px 0;color:#94a3b8;"></div>'
          + '<div id="nbg-flist" style="overflow:auto;flex:1;min-height:60px;"></div>';
        var q = box.querySelector('#nbg-fq'), r = box.querySelector('#nbg-fr');
        q.value = f.q; r.value = f.rep;
        q.oninput = function () { clearTimeout(f._t); f._t = setTimeout(function () { f.q = q.value; f.armed = false; runSearch(); }, 200); };
        r.oninput = function () { f.rep = r.value; f.armed = false; renderFind(); };
        box.querySelector('#nbg-fcs').onchange = function (e) { f.cs = e.target.checked; f.armed = false; runSearch(); };
        box.querySelector('#nbg-fre').onchange = function (e) { f.re = e.target.checked; f.armed = false; runSearch(); };
        box.querySelector('#nbg-fx-close').onclick = function () { toggleFind(false); };
        q.onkeydown = r.onkeydown = function (e) { if (e.key === 'Escape') { e.stopPropagation(); toggleFind(false); } };
      }
      box.querySelector('#nbg-fbar').innerHTML = btn('nbg-fall', f.armed ? '⚠ 再按一次：取代 ' + nEd + ' 處／' + nNodes + ' 個節點' : '全部取代（' + nEd + ' 處）', f.armed ? '#b91c1c' : '#0ea5e9', f.busy || !nEd)
        + (f.undo ? btn('nbg-fundo', '↶ 復原上一次取代（' + f.undo.length + ' 個節點）', '#475569', f.busy) : '');
      var m = box.querySelector('#nbg-fmsg');
      m.style.color = f.err ? '#fca5a5' : '#94a3b8';
      m.innerHTML = msg || f.err || (!f.q ? '輸入關鍵字開始搜尋' + (ui.layers.episodic ? '' : '（對話摘要圖層沒開，不會搜到對話摘要）')
        : f.hits.length ? '找到 ' + f.hits.length + ' 個節點、共 ' + (nEd + nRo) + ' 處' + (nRo ? '（其中 ' + nRo + ' 處在唯讀欄位，取代不會改到）' : '') : '沒有找到');
      var list = box.querySelector('#nbg-flist');
      list.innerHTML = f.hits.slice(0, 200).map(function (h, i) {
        var n = h.n, col = TYPE_META[n.type].color;
        return '<div data-fi="' + i + '" style="padding:6px 4px;border-top:1px solid #1e293b;cursor:pointer;">'
          + '<div style="display:flex;align-items:center;gap:6px;"><span style="color:' + col + ';font-size:0.7rem;white-space:nowrap;">' + esc(TYPE_META[n.type].label) + '</span>'
          + '<b style="color:#e2e8f0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(n.name.slice(0, 40)) + '</b>'
          + '<span style="color:#94a3b8;font-size:0.7rem;white-space:nowrap;">' + h.tot + ' 處' + (h.ro ? '・唯讀 ' + h.ro : '') + '</span>'
          + (h.ed && !f.busy ? '<button data-fr1="' + i + '" style="padding:2px 8px;border-radius:6px;border:none;cursor:pointer;background:#0369a1;color:#fff;font-size:0.7rem;">取代這筆</button>' : '') + '</div>'
          + '<div style="color:#cbd5e1;font-size:0.74rem;line-height:1.5;margin-top:2px;word-break:break-all;">' + h.snip + '</div>'
          + (h.ro && n.type === 'note' ? '<div style="color:#64748b;font-size:0.68rem;">筆記內文請按節點詳細面板的「開啟筆記」修改</div>' : '')
          + '</div>';
      }).join('') + (f.hits.length > 200 ? '<div style="color:#64748b;padding:6px 4px;">…只列前 200 筆（全部取代仍會處理全部 ' + f.hits.length + ' 筆）</div>' : '');
      list.querySelectorAll('[data-fi]').forEach(function (d) { d.onclick = function () { var h = f.hits[+d.getAttribute('data-fi')]; if (h) focus(h.n.key); }; });
      list.querySelectorAll('[data-fr1]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var h = f.hits[+b.getAttribute('data-fr1')]; if (h) doReplace([h]); }; });
      var all = box.querySelector('#nbg-fall');
      if (all) all.onclick = function () {
        if (!f.armed) { f.armed = true; renderFind(); setTimeout(function () { if (f.armed) { f.armed = false; if (f.open) renderFind(); } }, 5000); return; }
        f.armed = false; doReplace(f.hits.filter(function (h) { return h.ed; }));
      };
      var ub = box.querySelector('#nbg-fundo'); if (ub) ub.onclick = doUndo;
    }
    // 取代一個節點：回傳 { orig } 供復原；沒改到回傳 null
    async function replaceNode(n, re) {
      if (n.type === 'episodic') {
        var e = epiOf(n), topic = e.topic || '', sum = e.summary || '';
        var nt = replIn(re, topic), ns = replIn(re, sum);
        if (nt === topic && ns === sum) return null;
        if (!ns.trim()) throw new Error('取代後摘要會變成空的，已略過');
        await D.episodic.update(n.ref, { topic: nt, summary: ns, entities: e.entities || [] });
        return { kind: 'epi', ref: n.ref, key: n.key, orig: { topic: topic, summary: sum, entities: e.entities || [] } };
      }
      var ed = D.edit[n.type], fields = ed.fields(n, ui.input) || [], vals = {}, orig = {}, changed = false;
      var allowed = {}; searchParts(n).forEach(function (pt) { if (pt.edit) allowed[pt.edit] = 1; });
      fields.forEach(function (fd) {
        var v = String(fd.value == null ? '' : fd.value); orig[fd.id] = v; vals[fd.id] = v;
        if (fd.readonly || !allowed[fd.id]) return;
        var nv = replIn(re, v); if (nv !== v) { vals[fd.id] = nv; changed = true; }
      });
      if (!changed) return null;
      await ed.save(n, vals);
      return { kind: 'edit', type: n.type, key: n.key, orig: orig };
    }
    async function reloadAll() {
      ui.input = await D.collect({ episodic: ui.layers.episodic }); ui.episodicLoaded = !!ui.layers.episodic; rebuild();
    }
    async function doReplace(hits) {
      var f = ui.find, re = makeRe(); if (!re || re.error || !hits.length || f.busy) return;
      f.busy = true; renderFind('取代中…');
      var undo = [], fails = [];
      for (var i = 0; i < hits.length; i++) {
        try { var u = await replaceNode(hits[i].n, re); if (u) undo.push(u); }
        catch (e) { fails.push(hits[i].n.name + '：' + (e && e.message || e)); }
        if (i % 5 === 4) renderFind('取代中…（' + (i + 1) + '/' + hits.length + '）');
      }
      if (undo.length) f.undo = undo;
      f.busy = false;
      try { await reloadAll(); } catch (e) { fails.push('重新讀取失敗：' + (e && e.message || e)); }
      toast(undo.length ? '✅ 已取代 ' + undo.length + ' 個節點' : '沒有任何內容被改到');
      renderFind((undo.length ? '✅ 已取代 ' + undo.length + ' 個節點' : '沒有任何內容被改到') + (fails.length ? '<br><span style="color:#fca5a5;">失敗 ' + fails.length + ' 個：' + esc(fails.slice(0, 3).join('；')) + '</span>' : ''));
    }
    async function doUndo() {
      var f = ui.find; if (!f.undo || f.busy) return;
      f.busy = true; renderFind('復原中…');
      var ok = 0, fails = [];
      for (var i = 0; i < f.undo.length; i++) {
        var u = f.undo[i];
        try {
          if (u.kind === 'epi') await D.episodic.update(u.ref, u.orig);
          else { var n = ui.data.nodes.find(function (x) { return x.key === u.key; }) || { key: u.key, type: u.type, ref: u.key.slice(u.key.indexOf(':') + 1) }; await D.edit[u.type].save(n, u.orig); }
          ok++;
        } catch (e) { fails.push(u.key + '：' + (e && e.message || e)); }
      }
      f.undo = fails.length ? f.undo : null; f.busy = false;
      try { await reloadAll(); } catch (e) { /* 忽略 */ }
      renderFind('↶ 已復原 ' + ok + ' 個節點' + (fails.length ? '<br><span style="color:#fca5a5;">失敗：' + esc(fails.slice(0, 3).join('；')) + '</span>' : ''));
    }
    function toggleFind(on) {
      var box = $('#nbg-find'), f = ui.find; if (!box) return;
      f.open = on == null ? !f.open : !!on;
      box.style.display = f.open ? 'flex' : 'none';
      var lg = $('#nbg-legend'); if (lg && f.open) lg.style.display = 'none';   // 手機版：圖例由「圖例」鈕開關，關掉搜尋不自動打開
      if (f.open) {
        var il = $('#nbg-issuelist'); if (il) il.style.display = 'none';
        renderFind(); if (f.q) runSearch();
        var q = box.querySelector('#nbg-fq'); if (q) { q.focus(); q.select(); }
      } else {
        ui.searchHl = null; if (!ui.selected) { ui.hl = null; applyHighlight(); }
      }
    }
    function rebuild() {
      ui.data = buildGraph(ui.input, { layers: ui.layers, simThreshold: ui.sim });
      renderLayers(); renderLegend();
      var has = ui.data.nodes.length > 0;
      $('#nbg-msg').textContent = has ? '' : '圖上還沒有任何節點——先建立筆記、匯入向量庫，或讓記憶累積一些長期事實。';
      if (!ui.graph) {
        if (typeof LIB().ForceGraph3D !== 'function') { $('#nbg-msg').textContent = '圖譜函式庫沒有載入成功'; return; }
        var cv = $('#nbg-canvas');
        ui.graph = LIB().ForceGraph3D()(cv)
          .backgroundColor(colors.bg)
          .nodeLabel(function (n) { return TYPE_META[n.type].label + '：' + n.name + (n.hits ? '（30 天內 ' + n.hits + ' 次）' : ''); })
          .nodeVal('val')
          .nodeColor(function (n) { return rgba(nodeHex(n), nodeAlpha(n, ui.data.stats.hasHits)); })
          .nodeOpacity(1)
          .linkColor(function (l) { return KIND_META[l.kind].color; })
          .linkWidth(function (l) { return fxOn() ? (l.kind === 'core' ? 0 : 0.7) : KIND_META[l.kind].width; })
          .linkCurvature(function (l) { return fxOn() && l.kind !== 'core' ? 0.22 : 0; })
          .linkCurveRotation(function (l) { return (hashStr(lkKey(l.source) + '|' + lkKey(l.target)) % 628) / 100; })
          .linkDirectionalArrowLength(function (l) { return !fxOn() && KIND_META[l.kind].arrow ? 3 : 0; })
          .linkDirectionalArrowRelPos(1)
          .nodeThreeObject(nodeObject).nodeThreeObjectExtend(function () { return !fxOn(); })
          .linkDirectionalParticles(linkParticles).linkDirectionalParticleColor(linkPartCol).linkDirectionalParticleWidth(1.8)
          .linkDirectionalParticleSpeed(function (l) { return 0.004 + 0.002 * Math.min(4, linkAct(l)); })
          .onNodeHover(function (n) { if (!fxOn() || ui.selected) return; ui.hl = n ? computeHl(n.key) : (ui.searchHl || null); applyHighlight(); cv.style.cursor = n ? 'pointer' : ''; })
          .cooldownTime(7000)
          .onNodeDrag(onCoreDrag)
          .onEngineTick(moveGuides)
          .onNodeClick(function (n) { focus(n.key); })
          .onBackgroundClick(function () { $('#nbg-detail').style.display = 'none'; clearSelection(); });
        var fit = function () { if (ui.graph) ui.graph.width(cv.clientWidth).height(cv.clientHeight); };
        ui.resizeHandler = fit; root.addEventListener('resize', fit); fit();
        ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (ev) { cv.addEventListener(ev, bump, { passive: true }); });
        cv.addEventListener('pointermove', function (e) { if (e.buttons) bump(); }, { passive: true });
        ui.raf = root.requestAnimationFrame(loop);
      }
      ui.objs = {}; ui.hl = null; ui.selKey = null;
      ui.graph.graphData({ nodes: ui.data.nodes, links: ui.data.links });
      applyFx();
      applyShell();
      ui.searchHl = null;
      if (ui.find && ui.find.open && ui.find.q) runSearch();
      if (ui.selected) { var sn = ui.data.nodes.find(function (x) { return x.key === ui.selected; }); if (sn) select(sn); else $('#nbg-detail').style.display = 'none'; }
    }
    $('#nbg-sim').oninput = function (e) {
      $('#nbg-simv').textContent = Number(e.target.value).toFixed(2);
      clearTimeout(ui._simT); ui._simT = setTimeout(function () { ui.sim = Number(e.target.value); rebuild(); }, 150);
    };
    $('#nbg-labels').onchange = function (e) { ui.labels = e.target.checked; if (ui.graph) { ui.objs = {}; ui.graph.nodeThreeObject(nodeObject); if (ui.hl) setTimeout(function () { applyHighlight(); setReticle(ui.selected); }, 0); } };
    $('#nbg-shell').onchange = function (e) { ui.shell = e.target.checked; renderLegend(); applyShell(); };
    $('#nbg-issues').onclick = renderIssueList;
    $('#nbg-findbtn').onclick = function () { toggleFind(); };
    $('#nbg-legend-btn').onclick = function () { var l = $('#nbg-legend'); l.style.display = l.style.display === 'block' ? 'none' : 'block'; };   // 手機版：圖例預設收起
    ui.keyHandler = function (e) {
      if (_ui !== ui) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); toggleFind(true); }
      else if (e.key === 'Escape' && ui.find.open) toggleFind(false);
    };
    document.addEventListener('keydown', ui.keyHandler, true);
    $('#nbg-refresh').onclick = async function () {
      $('#nbg-msg').textContent = '重新讀取中…';
      try { ui.input = await D.collect({ episodic: ui.layers.episodic }); ui.episodicLoaded = !!ui.layers.episodic; } catch (e) { toast('讀取失敗：' + (e.message || e)); }
      $('#nbg-msg').textContent = ''; rebuild();
    };
    rebuild();
  }

  root.NovaBrain = {
    version: VERSION, init: init, open: open, close: close,
    hit: hit, hitMany: hitMany, count30: count30, resetHits: resetHits,
    buildGraph: buildGraph, cosine: cosine, avgVectors: avgVectors, nodeAlpha: nodeAlpha, TYPE_META: TYPE_META, KIND_META: KIND_META
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NovaBrain;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
/* ── 手機版接線層與舊 2D 備援（v2.0.0）── */
(function () {
  'use strict';
  var W = window, HIT_KEY = 'nova_brain_hits', DAY = 86400000;
  var KIND = {
    note:   { c: '#34d399', t: '筆記' },
    doc:    { c: '#60a5fa', t: '向量庫文件' },
    entity: { c: '#f59e0b', t: '記憶實體' },
    skill:  { c: '#c084fc', t: '技能' }
  };
  var S = null; // 目前狀態

  function hits() { try { return JSON.parse(localStorage.getItem(HIT_KEY) || '{}'); } catch (e) { return {}; } }
  function recordHit(id) {
    try {
      var h = hits(), now = Date.now(), a = (h[id] || []).filter(function (t) { return now - t < 30 * DAY; });
      a.push(now); h[id] = a.slice(-50); localStorage.setItem(HIT_KEY, JSON.stringify(h));
    } catch (e) {}
  }
  W.novaBrainRecordHit = recordHit;
  // 開啟筆記時記一次使用
  (function hook() {
    var o = W.openNoteEdit;
    if (typeof o === 'function' && !o._bgHooked) {
      var w = function (id) { try { recordHit('n:' + id); if (W.NovaBrain) W.NovaBrain.hit('note:' + id); } catch (e) {} return o.apply(this, arguments); };
      w._bgHooked = true; W.openNoteEdit = w;
    }
  })();

  function cos(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    var d = 0, x = 0, y = 0;
    for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
    return x && y ? d / Math.sqrt(x * y) : 0;
  }
  function avg(vs) {
    if (!vs.length) return null;
    var n = vs[0].length, o = new Array(n).fill(0);
    vs.forEach(function (v) { for (var i = 0; i < n; i++) o[i] += v[i]; });
    return o.map(function (x) { return x / vs.length; });
  }

  async function collect() {
    var nodes = [], edges = [], byId = {}, eset = {};
    function addN(n) { if (!byId[n.id]) { byId[n.id] = n; nodes.push(n); } return byId[n.id]; }
    function addE(a, b, kind) {
      if (a === b || !byId[a] || !byId[b]) return;
      var k = a < b ? a + '|' + b : b + '|' + a; if (eset[k]) return; eset[k] = 1;
      edges.push({ a: a, b: b, kind: kind });
    }
    var notes = (W.appState && appState.notes) || [];
    var h = hits(), now = Date.now();
    function heat(id) { var a = (h[id] || []).filter(function (t) { return now - t < 30 * DAY; }); return Math.min(1, a.length / 8); }
    var kbChunks = [], kbDocs = [];
    try { if (typeof novaKbGetAllChunks === 'function') kbChunks = await novaKbGetAllChunks(); } catch (e) {}
    try { if (typeof novaKbGetAllDocs === 'function') kbDocs = await novaKbGetAllDocs(); } catch (e) {}
    var chunksByDoc = {};
    kbChunks.forEach(function (c) { (chunksByDoc[c.docId] = chunksByDoc[c.docId] || []).push(c); });
    var titleToId = {};
    notes.forEach(function (n) {
      var id = 'n:' + n.id;
      addN({ id: id, kind: 'note', label: n.title || '(無標題)', ref: n.id, heat: heat(id), kb: !!chunksByDoc['note_' + n.id] });
      if (n.title) titleToId[String(n.title).toLowerCase()] = id;
    });
    notes.forEach(function (n) {
      (Array.isArray(n.links) ? n.links : []).forEach(function (l) { addE('n:' + n.id, 'n:' + l.id, 'link'); });
      var txt = n.isHtml ? String(n.content || '').replace(/<[^>]+>/g, ' ') : String(n.content || '');
      var re = /\[\[([^\]]+)\]\]/g, m;
      while ((m = re.exec(txt))) { var t = titleToId[m[1].trim().toLowerCase()]; if (t) addE('n:' + n.id, t, 'xref'); }
    });
    kbDocs.forEach(function (d) {
      var did = String(d.id || '');
      if (did.indexOf('note_') === 0) return; // 筆記本身已是節點
      var id = 'd:' + did;
      addN({ id: id, kind: 'doc', label: d.name || d.title || did, ref: did, heat: heat(id) });
    });
    // 記憶實體
    var ents = [];
    try { if (W.NovaMemory && NovaMemory._getAll) ents = await NovaMemory._getAll('core'); } catch (e) {}
    ents.forEach(function (r) {
      if (!r || !r.entity) return;
      var id = 'e:' + r.entity;
      addN({ id: id, kind: 'entity', label: r.entity, ref: r.entity, heat: heat(id), vec: r.vector });
      var refs = r.sourceRefs || r.source_refs || [];
      (Array.isArray(refs) ? refs : []).forEach(function (s) {
        var m = String(s).match(/note[_:]?(\d+)/i); if (m) addE(id, 'n:' + m[1], 'src');
      });
      var en = String(r.entity).toLowerCase();
      if (en.length >= 2) notes.forEach(function (n) {
        if ((n.title || '').toLowerCase().indexOf(en) !== -1) addE(id, 'n:' + n.id, 'src');
      });
    });
    // 技能
    try {
      var sk = (W.NovaSkills && NovaSkills.getManifest && NovaSkills.getManifest()) || [];
      sk.forEach(function (s) { addN({ id: 's:' + s.name, kind: 'skill', label: s.name, ref: s.name, heat: heat('s:' + s.name) }); });
    } catch (e) {}
    // 筆記→向量庫文件（有對應的 note_ 文件則標記 kb；一般文件沒有明確關係，不連）
    // 語意相似
    if (nodes.length <= 500) {
      var vecs = [];
      notes.forEach(function (n) {
        var cs = chunksByDoc['note_' + n.id];
        if (cs && cs.length) { var v = avg(cs.map(function (c) { return c.vector || c.embedding; }).filter(Boolean)); if (v) vecs.push({ id: 'n:' + n.id, v: v }); }
      });
      kbDocs.forEach(function (d) {
        var did = String(d.id || ''); if (did.indexOf('note_') === 0) return;
        var cs = chunksByDoc[did]; if (cs && cs.length) { var v = avg(cs.map(function (c) { return c.vector || c.embedding; }).filter(Boolean)); if (v) vecs.push({ id: 'd:' + did, v: v }); }
      });
      ents.forEach(function (r) { if (r && r.vector && r.vector.length) vecs.push({ id: 'e:' + r.entity, v: r.vector }); });
      // 維度不同者不比較（cos 內已處理）
      vecs.forEach(function (a) {
        var sc = [];
        vecs.forEach(function (b) { if (a !== b) { var s = cos(a.v, b.v); if (s >= 0.65) sc.push({ id: b.id, s: s }); } });
        sc.sort(function (x, y) { return y.s - x.s; }).slice(0, 3).forEach(function (t) { addE(a.id, t.id, 'sem'); });
      });
    }
    var deg = {};
    edges.forEach(function (e) { deg[e.a] = (deg[e.a] || 0) + 1; deg[e.b] = (deg[e.b] || 0) + 1; });
    nodes.forEach(function (n) { n.deg = deg[n.id] || 0; });
    return { nodes: nodes, edges: edges };
  }

  function layout(g, w, h) {
    var N = g.nodes, idx = {};
    N.forEach(function (n, i) { idx[n.id] = i; var a = Math.random() * 6.283, r = 40 + Math.random() * Math.min(w, h) * 0.35; n.x = w / 2 + Math.cos(a) * r; n.y = h / 2 + Math.sin(a) * r; n.vx = 0; n.vy = 0; });
    var E = g.edges.map(function (e) { return [idx[e.a], idx[e.b]]; });
    var it = N.length > 300 ? 120 : 260;
    for (var k = 0; k < it; k++) {
      var cool = 1 - k / it, rep = 2600 * cool + 300;
      for (var i = 0; i < N.length; i++) for (var j = i + 1; j < N.length; j++) {
        var dx = N[i].x - N[j].x, dy = N[i].y - N[j].y, d2 = dx * dx + dy * dy + 0.01;
        if (d2 > 90000) continue;
        var f = rep / d2, d = Math.sqrt(d2);
        dx = dx / d * f; dy = dy / d * f;
        N[i].vx += dx; N[i].vy += dy; N[j].vx -= dx; N[j].vy -= dy;
      }
      E.forEach(function (p) {
        var a = N[p[0]], b = N[p[1]], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, f = (d - 70) * 0.02;
        a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f;
      });
      N.forEach(function (n) {
        n.vx += (w / 2 - n.x) * 0.004; n.vy += (h / 2 - n.y) * 0.004;
        n.x += Math.max(-12, Math.min(12, n.vx)); n.y += Math.max(-12, Math.min(12, n.vy)); n.vx *= 0.6; n.vy *= 0.6;
      });
    }
  }

  function draw() {
    if (!S) return;
    var c = S.ctx, W2 = S.cv.width, H2 = S.cv.height, dpr = S.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W2, H2);
    c.setTransform(dpr * S.k, 0, 0, dpr * S.k, S.tx * dpr, S.ty * dpr);
    var byId = S.byId;
    c.lineWidth = 1 / S.k;
    S.g.edges.forEach(function (e) {
      var a = byId[e.a], b = byId[e.b];
      c.strokeStyle = e.kind === 'sem' ? 'rgba(148,163,184,0.22)' : e.kind === 'src' ? 'rgba(245,158,11,0.35)' : 'rgba(167,139,250,0.55)';
      if (e.kind === 'sem') c.setLineDash([3 / S.k, 3 / S.k]); else c.setLineDash([]);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    });
    c.setLineDash([]);
    S.g.nodes.forEach(function (n) {
      var r = 5 + Math.min(8, n.deg * 1.2), col = KIND[n.kind].c;
      c.globalAlpha = 0.35 + 0.65 * n.heat;
      c.fillStyle = col; c.beginPath(); c.arc(n.x, n.y, r, 0, 6.283); c.fill();
      c.globalAlpha = 1;
      if (n.kind === 'note' && !n.kb) { c.strokeStyle = '#facc15'; c.lineWidth = 2 / S.k; c.beginPath(); c.arc(n.x, n.y, r + 3, 0, 6.283); c.stroke(); }
      if (n.deg === 0) { c.strokeStyle = '#f87171'; c.lineWidth = 2 / S.k; c.beginPath(); c.arc(n.x, n.y, r + (n.kind === 'note' && !n.kb ? 6 : 3), 0, 6.283); c.stroke(); }
      if (S.sel === n) { c.strokeStyle = '#fff'; c.lineWidth = 2 / S.k; c.beginPath(); c.arc(n.x, n.y, r + 2, 0, 6.283); c.stroke(); }
      if (S.k > 0.7 || S.sel === n) {
        c.fillStyle = '#e2e8f0'; c.font = (11 / Math.max(S.k, 0.8)) + 'px sans-serif'; c.textAlign = 'center';
        c.fillText(String(n.label).slice(0, 14), n.x, n.y + r + 12 / Math.max(S.k, 0.8));
      }
    });
  }

  function pick(px, py) {
    var x = (px - S.tx) / S.k, y = (py - S.ty) / S.k, best = null, bd = 1e9;
    S.g.nodes.forEach(function (n) { var d = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y), r = 14 / S.k; if (d < r * r && d < bd) { bd = d; best = n; } });
    return best;
  }

  function info(n) {
    var el = document.getElementById('brain-graph-info'); if (!el) return;
    if (!n) { el.textContent = '點節點查看詳情；雙指縮放、單指拖曳。'; return; }
    var st = [];
    if (n.kind === 'note') st.push(n.kb ? '已匯入向量庫' : '⚠️ 尚未匯入向量庫（AI 檢索不到）');
    if (n.deg === 0) st.push('⚠️ 孤立：沒有任何連線');
    st.push('連線 ' + n.deg + '・近 30 天使用熱度 ' + Math.round(n.heat * 100) + '%');
    el.innerHTML = '<b style="color:' + KIND[n.kind].c + '">' + KIND[n.kind].t + '</b>・' + String(n.label).replace(/[<>&]/g, '') + '<br>' + st.join('・') +
      (n.kind === 'note' ? ' <button id="bg-open" style="margin-left:6px;padding:2px 10px;border-radius:8px;background:#059669;color:#fff;">開啟</button>' : '');
    var b = document.getElementById('bg-open');
    if (b) b.onclick = function () { closeBrainGraph(); if (W.openNoteEdit) W.openNoteEdit(String(n.ref)); };
  }

  function bind(cv) {
    var pts = {}, last = null, moved = 0, startPinch = null;
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    cv.addEventListener('pointerdown', function (e) {
      cv.setPointerCapture(e.pointerId); pts[e.pointerId] = pos(e); moved = 0;
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; startPinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: S.k }; }
      last = pos(e);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var p = pos(e), ids = Object.keys(pts);
      if (ids.length === 2 && startPinch) {
        pts[e.pointerId] = p;
        var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        var nk = Math.max(0.2, Math.min(5, startPinch.k * d / startPinch.d)), r = nk / S.k;
        S.tx = cx - (cx - S.tx) * r; S.ty = cy - (cy - S.ty) * r; S.k = nk; moved = 99; draw(); return;
      }
      moved += Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
      S.tx += p.x - last.x; S.ty += p.y - last.y; last = p; pts[e.pointerId] = p; draw();
    });
    function up(e) {
      var p = pos(e);
      if (Object.keys(pts).length === 1 && moved < 8) { S.sel = pick(p.x, p.y); if (S.onPick) { if (S.sel) S.onPick(S.sel); } else info(S.sel); draw(); }
      delete pts[e.pointerId]; startPinch = null; last = null;
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; startPinch = null; });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault(); var p = pos(e), nk = Math.max(0.2, Math.min(5, S.k * (e.deltaY < 0 ? 1.15 : 0.87))), r = nk / S.k;
      S.tx = p.x - (p.x - S.tx) * r; S.ty = p.y - (p.y - S.ty) * r; S.k = nk; draw();
    }, { passive: false });
  }


  /* v2.0.0：預設用 NovaBrain（桌面版移植：核心＋同心殼層）；無 WebGL／使用者切到 2D／3D 函式庫載入失敗時才退回這裡的舊 2D 圖 */
  function use3D() { try { return localStorage.getItem('nova_brain_3d') !== '0'; } catch (e) { return true; } }
  function webglOk() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  async function ensure3D() {
    if (W.NovaGraph3D && (W.NovaGraph3D.version || 0) >= 3) return true;   // v2.2.0：神經元外觀需要 v3 的函式庫包；舊包已載入時再載一次 v3 覆蓋（舊的圖譜實例不受影響）
    await new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = './vendor/nova-graph3d.js?v=3'; sc.onload = res; sc.onerror = function () { rej(new Error('3D 模組載入失敗')); }; document.head.appendChild(sc); });
    return !!W.NovaGraph3D;
  }
  W.novaBrainToggle3D = function () { try { localStorage.setItem('nova_brain_3d', use3D() ? '0' : '1'); } catch (e) {} W.openBrainGraph(); };

  // 把手機版資料轉成桌面版 buildGraph 的輸入格式
  async function collectForBrain(o) {
    var out = { now: Date.now(), notes: ((W.appState && W.appState.notes) || []).slice(), docs: [], chunks: [], core: [], episodic: [], skills: [], cards: [], cardState: {}, thoughts: [] };
    try { if (typeof W.novaKbGetAllDocs === 'function') out.docs = await W.novaKbGetAllDocs(); } catch (e) {}
    try { if (typeof W.novaKbGetAllChunks === 'function') out.chunks = (await W.novaKbGetAllChunks()).map(function (c) { return { docId: c.docId, vector: c.vector || c.embedding }; }); } catch (e) {}
    try {
      if (W.NovaMemory && W.NovaMemory._getAll) {
        out.core = (await W.NovaMemory._getAll('core')).filter(function (r) { return r && r.entity; }).map(function (r) {
          return { entity: r.entity, fact: r.fact || '', last_updated: r.lastUpdated || r.last_updated || 0, page_md: r.pageMd || r.page_md || '',
            source_refs: (r.sourceRefs || r.source_refs || []).map(function (s) { return String(s).replace(/^note[:_]?/i, 'note_'); }) };
        });
        if (o && o.episodic) out.episodic = (await W.NovaMemory._getAll('episodic')).map(function (e) { return { id: e.id, topic: e.topic, summary: e.summary, entities: e.entities, createdAt: e.createdAt }; });
      }
    } catch (e) {}
    try { out.skills = (W.NovaSkills && W.NovaSkills.getManifest && W.NovaSkills.getManifest()) || []; } catch (e) {}
    try { out.thoughts = W.NovaThoughts ? W.NovaThoughts.list() : []; } catch (e) {}
    return out;
  }
  /* v2.2.0：圖上每種節點的編輯／刪除（對標桌面 nova-app-main.js v3.120.0 的 edit；手機版資料都在本機 IndexedDB／localStorage） */
  function tombstone(id) { try { W.appState.deletedIds[String(id)] = Date.now(); localStorage.setItem('nova_deleted_ids', JSON.stringify(W.appState.deletedIds)); } catch (e) {} }
  function memChanged() { try { if (W.NovaMemSync && W.NovaMemSync.touch) W.NovaMemSync.touch(); } catch (e) {} try { W.dispatchEvent(new Event('nova-memory-changed')); } catch (e) {} }
  async function embedText(title, text) {
    if (typeof W.novaKbEmbedDocumentBatch !== 'function' || !(W.appState && appState.keys && appState.keys.gemini)) return null;
    try { var v = await Promise.race([W.novaKbEmbedDocumentBatch(['task: search result | title: ' + title + ' | text: ' + text]), new Promise(function (_, rej) { setTimeout(function () { rej(new Error('向量化逾時')); }, 15000); })]); return (v && v[0]) || null; } catch (e) { return null; }
  }
  var EDIT = {
    note: {
      fields: function (n) {
        var x = ((W.appState && appState.notes) || []).find(function (a) { return String(a.id) === String(n.ref); }) || {};
        return [{ id: 'title', label: '標題', value: x.title || n.name || '' }, { id: 'tags', label: '標籤', value: (x.tags || []).join(', '), hint: '用逗號分隔；筆記內容請按下方「開啟筆記」編輯' }];
      },
      save: async function (n, v) {
        var x = ((W.appState && appState.notes) || []).find(function (a) { return String(a.id) === String(n.ref); });
        if (!x) throw new Error('找不到這則筆記（可能已被刪除，請按 🔄 重新讀取）');
        x.title = String(v.title || '').trim() || '未命名筆記';
        x.tags = String(v.tags || '').split(/[,，、]/).map(function (t) { return t.trim(); }).filter(Boolean);
        if (typeof W.saveToDB === 'function') W.saveToDB('notes', x); else if (typeof saveToDB === 'function') saveToDB('notes', x);
        try { if (typeof W.renderNotes === 'function') W.renderNotes(); } catch (e) {}
        try { if (typeof W.scheduleEmergencyBackup === 'function') W.scheduleEmergencyBackup(); } catch (e) {}
      },
      ownConfirm: true,   // deleteNote 自己會跳確認框
      remove: async function (n) {
        if (typeof W.deleteNote !== 'function') throw new Error('筆記模組尚未就緒');
        await W.deleteNote(n.ref);
        if (((W.appState && appState.notes) || []).some(function (a) { return String(a.id) === String(n.ref); })) return false;   // 按了取消
      }
    },
    doc: {
      fields: function (n) { return [{ id: 'name', label: '文件名稱', value: n.name || '', hint: '只改顯示名稱，不影響已向量化的內容' }]; },
      save: async function (n, v) {
        var name = String(v.name || '').trim(); if (!name) throw new Error('名稱不能是空的');
        var d = (await W.novaKbGetAllDocs()).find(function (x) { return String(x.id) === String(n.ref); });
        if (!d) throw new Error('找不到這份文件（可能已被刪除，請按 🔄 重新讀取）');
        d.name = name; d._syncTs = Date.now(); await W.novaKbPut('documents', d);
      },
      remove: async function (n) {
        var db = await W.novaKbOpenDb();
        await new Promise(function (resolve, reject) {
          var tx = db.transaction(['documents', 'chunks'], 'readwrite');
          tx.objectStore('documents').delete(n.ref);
          var cur = tx.objectStore('chunks').index('docId').openCursor(IDBKeyRange.only(n.ref));
          cur.onsuccess = function (e) { var c = e.target.result; if (c) { c.delete(); c.continue(); } };
          tx.oncomplete = function () { resolve(); }; tx.onerror = function (e) { reject(e.target.error); };
        });
        tombstone(n.ref);   // 跨裝置同步：別台不會再把它推回來
      }
    },
    entity: {
      replaceBody: true,
      fields: function (n) {
        return [{ id: 'fact', label: '一句話事實', value: n.fact || '', rows: 3 }, { id: 'page', label: '完整頁面（Markdown）', value: n.page || '', rows: 10, hint: '清空＝維持原本頁面不動' }];
      },
      save: async function (n, v) {
        var M = W.NovaMemory; if (!M || !M._getOne) throw new Error('記憶模組尚未就緒');
        var r = await M._getOne('core', n.ref); if (!r) throw new Error('找不到這個記憶實體（可能已被刪除，請按 🔄 重新讀取）');
        var fact = String(v.fact || '').trim(), page = String(v.page || '').trim();
        if (!fact && !page) throw new Error('事實與頁面不能同時是空的（要清掉整筆請按刪除）');
        if (fact && fact !== r.fact) { var vec = await embedText(r.entity, fact); if (vec) { r.vector = vec; try { r.embModel = (typeof NOVA_KB_EMBED_MODEL !== 'undefined' && NOVA_KB_EMBED_MODEL) || r.embModel || ''; } catch (e) {} } }   // 沒有金鑰或失敗：保留舊向量
        if (fact) r.fact = fact;
        if (page) r.pageMd = page;
        r.lastUpdated = Date.now();
        await M._put('core', r); memChanged();
      },
      remove: async function (n) {
        var M = W.NovaMemory; if (!M || !M._del) throw new Error('記憶模組尚未就緒');
        await M._del('core', n.ref);
        try { if (W.NovaMemSync && W.NovaMemSync.markCoreDeleted) W.NovaMemSync.markCoreDeleted(n.ref); } catch (e) {}
        memChanged();
      }
    },
    skill: {
      fields: function (n) { return [{ id: 'name', label: '技能檔名（可改名）', value: n.ref || '', hint: '僅英文字母／數字／底線，不能以數字開頭' }, { id: 'desc', label: '說明（唯讀；內容請到技能管理修改）', value: n.desc || '', rows: 3, readonly: true }]; },
      save: async function (n, v) {
        var nn = String(v.name || '').trim(); if (!nn || nn === n.ref) return;
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nn)) throw new Error('檔名只能用英文字母、數字、底線，不能以數字開頭');
        if (!W.NovaSkills || !W.NovaSkills.renameSkill) throw new Error('技能模組沒有載入');
        await W.NovaSkills.renameSkill(n.ref, nn);
      },
      remove: async function (n) { if (!W.NovaSkills || !W.NovaSkills.deleteSkill) throw new Error('技能模組沒有載入'); await W.NovaSkills.deleteSkill(n.ref); }
    },
    thought: {
      replaceBody: true,
      fields: function (n) { return [{ id: 'title', label: '標題', value: n.name || '' }, { id: 'text', label: 'AI 思考內容', value: n.body || '', rows: 8, hint: n.adopted ? '已採納的長期事實不會跟著改，請到實體節點修改' : '' }]; },
      save: async function (n, v) {
        var T = W.NovaThoughts && W.NovaThoughts._t; if (!T) throw new Error('AI 思考模組沒有載入');
        var o = T.load(), t = o.thoughts.find(function (x) { return x.id === n.ref; }); if (!t) throw new Error('找不到這則 AI 思考（可能已被刪除）');
        var title = String(v.title || '').trim(), text = String(v.text || '').trim(); if (!title || !text) throw new Error('標題與內容都不能是空的');
        t.title = title; t.text = text; T.save(o);
      },
      remove: async function (n) { var T = W.NovaThoughts && W.NovaThoughts._t; if (!T) throw new Error('AI 思考模組沒有載入'); var o = T.load(); o.thoughts = o.thoughts.filter(function (x) { return x.id !== n.ref; }); T.save(o); }
    }
  };
  var EPI_OPS = {   // v2.1.0：對話摘要編輯／刪除（主記憶；跟「設定→記憶」的刪除一樣會標記雲端同步）
      update: async function (id, f) {   // 對標桌面 v3.79.2：編輯＝重新向量化後同 id 覆寫；向量化失敗就不儲存
        var M = W.NovaMemory; if (!M || !M._getOne) throw new Error('記憶模組尚未就緒');
        var r = await M._getOne('episodic', id); if (!r) throw new Error('找不到這則對話摘要（可能已被刪除，請按「重新讀取」）');
        var topic = String(f.topic || '').trim(), summary = String(f.summary || '').trim();
        if (!summary) throw new Error('摘要內容不能是空的');
        if (typeof W.novaKbEmbedDocumentBatch !== 'function' || !(W.appState && appState.keys && appState.keys.gemini)) throw new Error('需要 Gemini 金鑰才能重新向量化，這次沒有儲存');
        var vec = await Promise.race([W.novaKbEmbedDocumentBatch(['task: search result | title: ' + (topic || '對話摘要') + ' | text: ' + summary]), new Promise(function (_, rej) { setTimeout(function () { rej(new Error('向量化逾時')); }, 15000); })]);
        if (!vec || !vec[0]) throw new Error('向量化失敗，這次沒有儲存');
        r.topic = topic; r.summary = summary; r.entities = Array.isArray(f.entities) ? f.entities.slice(0, 8) : (r.entities || []); r.vector = vec[0];
        await M._put('episodic', r);
        try { if (W.NovaMemSync && W.NovaMemSync.markEpisodicEdited) W.NovaMemSync.markEpisodicEdited(id); else if (W.NovaMemSync && W.NovaMemSync.touch) W.NovaMemSync.touch(); } catch (e) {}
        try { W.dispatchEvent(new Event('nova-memory-changed')); } catch (e) {}
      },
      remove: async function (id) {
        var M = W.NovaMemory; if (!M || !M._del) throw new Error('記憶模組尚未就緒');
        await M._del('episodic', id);
        try { if (W.NovaMemSync && W.NovaMemSync.markEpisodicDeleted) W.NovaMemSync.markEpisodicDeleted(id); } catch (e) {}
        try { W.dispatchEvent(new Event('nova-memory-changed')); } catch (e) {}
      }
  };
  function initBrain() {
    if (!W.NovaBrain) return;
    W.NovaBrain.init({
      escapeHtml: function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },
      showToast: function (m, ms) { try { if (typeof W.showToast === 'function') W.showToast(m, ms); } catch (e) {} },
      loadLib: ensure3D,
      isLight: function () { return document.documentElement.classList.contains('theme-light'); },
      collect: collectForBrain,
      episodic: EPI_OPS,      // v2.2.0：桌面 v1.4.0 起的名稱（同一組 update／remove）
      episodicOps: EPI_OPS,   // 舊名稱，保留相容
      edit: EDIT,             // v2.2.0：其他節點的編輯／刪除
      open: {
        note: function (id) { if (W.openNoteEdit) W.openNoteEdit(String(id)); },
        skill: function (name) {
          var t = ((W.NovaSkills && W.NovaSkills.getManifest && W.NovaSkills.getManifest()) || []).find(function (x) { return x.name === name; });
          if (typeof W.showToast === 'function') W.showToast('技能「' + name + '」：' + ((t && (t.description || t.goal)) || '（沒有說明）'), 6000);
        }
      }
    });
  }
  initBrain();

  W.openBrainGraph = async function () {
    if (use3D() && webglOk() && W.NovaBrain) {
      try { await ensure3D(); await W.NovaBrain.open(); return; } catch (e) { console.warn('[NOVA] 大腦圖譜 3D 失敗，改 2D：', e); try { W.NovaBrain.close(); } catch (e2) {} }
    }
    var m = document.getElementById('brain-graph-modal'), box = document.getElementById('brain-graph-container');
    if (!m || !box) return;
    m.classList.remove('hidden'); m.classList.add('flex');
    box.innerHTML = '<div style="color:#94a3b8;padding:16px;font-size:13px;">載入圖譜中…</div>';
    var g;
    try { g = await collect(); } catch (e) { box.innerHTML = '<div style="color:#f87171;padding:16px;">圖譜資料讀取失敗：' + (e.message || e) + '</div>'; return; }
    if (!g.nodes.length) { box.innerHTML = '<div style="color:#94a3b8;padding:24px;text-align:center;">還沒有任何筆記、向量庫文件、記憶或技能可以畫成圖。</div>'; return; }
    renderInto(box, g);
    var cnt = {}; g.nodes.forEach(function (n) { cnt[n.kind] = (cnt[n.kind] || 0) + 1; });
    var lg = document.getElementById('brain-graph-legend');
    if (lg) lg.innerHTML = Object.keys(KIND).map(function (k) { return '<span style="display:inline-flex;align-items:center;gap:4px;"><i style="width:9px;height:9px;border-radius:50%;background:' + KIND[k].c + ';display:inline-block"></i>' + KIND[k].t + ' ' + (cnt[k] || 0) + '</span>'; }).join('') +
      '<span style="color:#facc15">◯ 筆記未匯入向量庫</span><span style="color:#f87171">◯ 孤立</span><span style="color:#94a3b8">虛線＝語意相似（簡易 2D 版）</span>' +
      (webglOk() ? '<button onclick="novaBrainToggle3D()" style="margin-left:auto;padding:2px 10px;border-radius:8px;background:#334155;color:#e2e8f0;">切到 3D（核心＋殼層）</button>' : '<span style="margin-left:auto;color:#64748b;">（此裝置無 3D）</span>');
    info(null); draw();
  };
  function renderInto(box, g, onPick) {
    box.innerHTML = '';
    var cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;';
    box.appendChild(cv);
    var dpr = Math.min(2, W.devicePixelRatio || 1), w = box.clientWidth || 360, h = box.clientHeight || 520;
    cv.width = w * dpr; cv.height = h * dpr;
    layout(g, w, h);
    var byId = {}; g.nodes.forEach(function (n) { byId[n.id] = n; });
    S = { g: g, byId: byId, cv: cv, ctx: cv.getContext('2d'), dpr: dpr, k: 1, tx: 0, ty: 0, sel: null, onPick: onPick || null };
    bind(cv);
    draw();
  }
  // 筆記圖譜的離線備援：3D 函式庫（需連網載入 CDN）載入失敗時，改畫 2D 版（只含筆記與其連結）
  W.novaRenderNoteGraph2D = async function (box) {
    var g = await collect();
    var ids = {}; g.nodes = g.nodes.filter(function (n) { if (n.kind === 'note') { ids[n.id] = 1; return true; } return false; });
    g.edges = g.edges.filter(function (e) { return ids[e.a] && ids[e.b] && e.kind !== 'src'; });
    var deg = {}; g.edges.forEach(function (e) { deg[e.a] = (deg[e.a] || 0) + 1; deg[e.b] = (deg[e.b] || 0) + 1; }); g.nodes.forEach(function (n) { n.deg = deg[n.id] || 0; });
    if (!g.nodes.length) { box.innerHTML = '<div style="color:#94a3b8;padding:24px;text-align:center;">還沒有筆記。</div>'; return; }
    renderInto(box, g, function (n) { if (n && W.closeNoteGraph) { W.closeNoteGraph(); if (W.openNoteEdit) W.openNoteEdit(String(n.ref)); } });
    box.insertAdjacentHTML('beforeend', '<div style="position:absolute;left:8px;bottom:8px;right:8px;font-size:11px;color:#94a3b8;background:rgba(2,6,23,.7);padding:4px 8px;border-radius:8px;">離線 2D 版（3D 函式庫需連網）。點節點開啟筆記；虛線＝語意相似。</div>');
  };
  (function wrapNoteGraph() {
    var o = W.openNoteGraph;
    if (typeof o !== 'function' || o._bgWrapped) return;
    var w = async function () {
      await o.apply(this, arguments);
      var box = document.getElementById('note-graph-container');
      if (box && /函式庫載入失敗/.test(box.innerText || '')) { try { await W.novaRenderNoteGraph2D(box); } catch (e) {} }
    };
    w._bgWrapped = true; W.openNoteGraph = w;
  })();
  W.closeBrainGraph = function () {
    var m = document.getElementById('brain-graph-modal'); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    S = null; try { if (W.NovaBrain) W.NovaBrain.close(); } catch (e) {}
  };
  W._novaBrainCollect = collect; // 供測試
})();
