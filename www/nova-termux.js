/* ═════════════════════════════════════════════════════════════════
   nova-termux.js — NOVA Android「執行 Python／指令」（跟 index.html 放同一個資料夾 www/）
   版本：v1.2.0
   版本紀錄：
   v1.2.0 - App v2.6.196。AI 寫的 Python 可以改在雲端分身的隔離環境跑（對標桌面 nova-safety.js v1.1.0～v1.2.1「AI 寫的 Python 在哪裡跑 › 雲端分身」；
            搭配雲端 nova-cloud v0.13.0 以上〔/exec/python：bubblewrap 隔離、網路白名單；v0.14.0 起有 API 閘道〕、nova-digest.js v2.7.0-android.1〔NovaDigest.cloudApi〕）：
            ① 設定：nova_py_where（phone＝手機〔Termux，連不上退回 Pyodide；原本的做法，預設〕／cloud＝雲端分身）、nova_py_cloud_net（allowlist〔預設〕／none／open）、
               nova_py_cloud_allow（允許的網域，一行一個；預設 pypi、GitHub 那幾個）、nova_py_cloud_gw（AI API 閘道，預設開）。卡片在 設定 › 整合 › Termux 橋接 的下面。
            ② runPython(code, 秒數, engine)：engine 多 'cloud'；選了雲端或 AI 指定 cloud 時送 POST /exec/python（逾時上限 600 秒），
               雲端傳回的檔案（最多 50 個、合計 10MB）存到手機 Documents/NOVA_Cloud/<時間>/，回給 AI 的結果列出存放位置、被擋下的網域、用過的閘道。
               雲端連不上時：AI 沒有指定 cloud → 退回手機（Termux／Pyodide）並在結果註明；AI 指定 cloud → 直接回報錯誤。
            ③ 程式碼裡看起來有明文 API 金鑰（AIza…、sk-…、xai-…、ghp_…）就不送到雲端（比照桌面「程式碼有明文金鑰就不送進隔離環境」），請 AI 改用閘道。
            ④ run_python 只要連上雲端分身就會出現（就算沒設 Termux、也關了 Pyodide）；說明裡告訴 AI 在雲端跑時怎麼用閘道（NOVA_GW_GEMINI 等環境變數）。
            ⑤ 對外多 runCloudPython(code, 秒數)、pyWhere()、cloudPyCfg()。
            【限制】雲端跑的程式碼看不到手機的檔案（要處理的資料請寫在程式碼裡或從網路抓）；沒有 Termux 指令（run_shell／pip_install 仍只在 Termux）。
   v1.1.2 - App v2.6.94。安裝 markitdown 改 --no-deps＋只裝純 Python 相依，不再編譯 pandas／onnxruntime。
   v1.1.1 - App v2.6.93。安裝文件／影片工具前，先用 pkg 安裝預編譯的 python-lxml／numpy／pillow／cryptography 與 libxml2／libxslt（pip 在 Termux 編譯 lxml 會失敗）。
   v1.1.0 - App v2.6.92。新增橋接選用工具的呼叫：toolPost(path, body, timeoutMs)（給 nova-docs.js 打 /markitdown、/subtitles）、toolsStatus()（GET /tools/status）、
            installTools(upgradeYtdlp)（用 /pip 安裝 markitdown 與 yt-dlp）；設定頁 Termux 橋接卡片新增「文件／影片工具」狀態列與「安裝文件／影片工具」「更新 yt-dlp」按鈕。
   v1.0.2 - App v2.6.78。修正還原備份後設定卡片仍是空白的：還原只寫 localStorage，已建好的卡片沒更新，之後 syncFromDom 反而用空值蓋掉剛還原的 Token。
            importCfg 沒有資料（舊備份檔沒有 termuxConfig）時，改成把 localStorage 目前的值刷新到卡片；syncFromDom 只在使用者實際輸入過（或 localStorage 沒有值）時才寫回，
            卡片欄位空白但 localStorage 有值時不覆蓋。
   v1.0.1 - App v2.6.77。修正 Termux Token／網址沒進完整備份與快照：設定卡片原本只在欄位「失焦（change）」時才存到 localStorage，貼上 Token 後直接關設定或直接備份就沒存到；
            且改設定不會觸發 NOVA_Live.json 快照。現在：輸入時（input／change／blur）即存、2 秒後自動重寫快照；備份與快照時直接讀畫面上欄位的值存檔；
            備份新增專用欄位 termuxConfig（url／token／auto／pyodide），還原時寫回並更新設定卡片。新增 exportCfg()／importCfg()。
   v1.0.0 - App v2.6.72。讓工具呼叫（一般對話）與自主任務（/ap）能執行真正的 Python 與指令：
            ① Termux 橋接（主要）：把程式碼送到 Termux 裡的 nova_bridge.py（repo 的 termux/ 資料夾，install.sh 一行安裝）執行，
               原生 Python、可 pip 安裝、有網路與檔案系統、可呼叫 termux-* 指令；輸出、退出碼、新增或修改的檔案都會回傳。
            ② Pyodide 備援：橋接沒設定或連不上時，改在 App 內建的 Pyodide（Web Worker，有逾時）執行；只能做運算與文字處理，沒有網路與檔案。
            工具：run_python、run_shell、pip_install（後兩者只有設了橋接才出現）。預設每次執行前先問使用者，設定頁可改成自動允許。
            設定頁「🔌 工具」分頁新增「Termux 橋接」卡片：網址、Token、自動允許、Pyodide 備援、測試連線、安裝指令。
   對外：window.NovaTermux = { configured, ping, runPython, runShell, pipInstall, agentRun, exportCfg, importCfg, runCloudPython, pyWhere, cloudPyCfg, renderCloudPy, version }
   依賴：window.novaFcRegistry（index.html）、可選 window.showConfirm／showToast
   ═════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (window.NovaTermux) return;
    var W = window, D = document;
    var K_URL = 'nova_termux_url', K_TOKEN = 'nova_termux_token', K_AUTO = 'nova_termux_auto', K_PYO = 'nova_termux_pyodide';
    var DEF_URL = 'http://127.0.0.1:7913';
    var INSTALL_CMD = 'curl -fsSL https://raw.githubusercontent.com/kirishimatoka00/nova-android/main/termux/install.sh | bash';

    function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
    function toast(m, t) { try { if (typeof W.showToast === 'function') W.showToast(m, t || 3500); } catch (e) { /* ignore */ } }
    function cfg() { return { url: (lsGet(K_URL, DEF_URL) || DEF_URL).replace(/\/+$/, ''), token: lsGet(K_TOKEN, '').trim(), auto: lsGet(K_AUTO, '0') === '1', pyodide: lsGet(K_PYO, '1') === '1' }; }
    function configured() { return !!cfg().token; }
    /* ───────── v1.2.0：雲端分身的 Python 隔離環境 ───────── */
    var K_WHERE = 'nova_py_where', K_CNET = 'nova_py_cloud_net', K_CALLOW = 'nova_py_cloud_allow', K_CGW = 'nova_py_cloud_gw';
    var DEF_ALLOW = ['pypi.org', 'files.pythonhosted.org', 'github.com', 'raw.githubusercontent.com', 'objects.githubusercontent.com'];
    function pyWhere() { return lsGet(K_WHERE, 'phone') === 'cloud' ? 'cloud' : 'phone'; }
    function cloudPyCfg() {
        var net = lsGet(K_CNET, 'allowlist'); if (['allowlist', 'none', 'open'].indexOf(net) < 0) net = 'allowlist';
        var raw = lsGet(K_CALLOW, null), allow = raw == null ? DEF_ALLOW.slice() : String(raw).split(/[\s,]+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 200);
        return { net: net, allow: allow, gw: lsGet(K_CGW, '1') !== '0' };
    }
    function cloudApi() { var D = W.NovaDigest; return D && D.cloudApi && D.cloudApi.ready() ? D.cloudApi : null; }
    var KEY_RE = /(AIza[0-9A-Za-z_\-]{30,}|\bsk-[A-Za-z0-9_\-]{20,}|\bxai-[A-Za-z0-9]{20,}|\bghp_[A-Za-z0-9]{30,}|\bsk-ant-[A-Za-z0-9_\-]{20,})/;
    async function saveCloudFiles(files) {
        var FS = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.Filesystem, out = [];
        if (!files || !files.length) return out;
        var d = new Date(), p2 = function (n) { return String(n).padStart(2, '0'); };
        var dir = 'NOVA_Cloud/' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '_' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
        for (var i = 0; i < files.length; i++) {
            var f = files[i], name = String(f.name || ('file' + i)).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
            if (!FS) { out.push({ name: name, size: f.size, path: '' }); continue; }
            try { await FS.writeFile({ path: dir + '/' + name, data: f.b64 || '', directory: 'DOCUMENTS', recursive: true }); out.push({ name: name, size: f.size, path: 'Documents/' + dir + '/' + name }); }
            catch (e) { out.push({ name: name, size: f.size, path: '', err: String((e && e.message) || e) }); }
        }
        return out;
    }
    async function runCloudPython(code, timeoutSec) {
        var api = cloudApi();
        if (!api) throw new Error('還沒連上雲端分身（設定 › Agent 與自主任務 › ☁️ 雲端分身：打勾「連上雲端分身」並填網址與同步金鑰）');
        code = String(code || '');
        var km = code.match(KEY_RE);
        if (km) throw new Error('程式碼裡看起來有明文 API 金鑰（' + km[0].slice(0, 6) + '…），為了不外洩，不送到雲端執行。要呼叫 AI API 請改用 NOVA 閘道（環境變數 NOVA_GW_GEMINI 等，金鑰欄位填 "nova-gw"）。');
        var t = Math.max(5, Math.min(+timeoutSec || 60, 600)), cc = cloudPyCfg(), t0 = Date.now();
        var r = await api.post('/exec/python', { code: code, timeout: t, net: cc.net, allow: cc.allow, gateway: cc.gw }, (t + 45) * 1000);
        var saved = await saveCloudFiles(r.files || []);
        var o = ['【雲端 Python（隔離環境，網路：' + ({ allowlist: '只連允許的網域', none: '不連網路', open: '不限制' }[r.net || cc.net] || cc.net) + '）】'
            + (r.timed_out ? '⏱️ 逾時被強制結束' : (r.ok ? '執行成功' : '執行失敗（退出碼 ' + r.returncode + '）')) + '，耗時 ' + (Date.now() - t0) + ' ms'];
        if (r.stdout) o.push('— 標準輸出 —\n' + String(r.stdout).replace(/\s+$/, ''));
        if (r.stderr) o.push('— 標準錯誤 —\n' + String(r.stderr).replace(/\s+$/, ''));
        if (!r.stdout && !r.stderr) o.push('（沒有輸出；要看結果請用 print）');
        if (r.blocked && r.blocked.length) o.push('— 被擋下的網域（不在允許清單；要用請使用者到 設定 › 整合 › 🐍 AI 寫的 Python 在哪裡跑 加入）—\n' + r.blocked.join('、'));
        if (r.gateway && r.gateway.length) o.push('（用過 NOVA 閘道：' + r.gateway.join('、') + '）');
        if (saved.length) o.push('— 雲端產生的檔案（已存到手機）—\n' + saved.map(function (f) { return f.name + '（' + f.size + ' bytes）' + (f.path ? '→ ' + f.path : (f.err ? '→ ⚠️ 存檔失敗：' + f.err : '')); }).join('\n'));
        return o.join('\n');
    }
    function soft(msg) { var e = new Error(msg); e.soft = true; return e; }   // 自主任務裡的「軟失敗」：回報給 AI，不中止任務

    /* ───────── 橋接呼叫 ───────── */
    async function call(method, path, body, timeoutMs) {
        var c = cfg(), url = c.url + path, headers = { 'Content-Type': 'application/json', 'X-Nova-Token': c.token };
        var CH = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.CapacitorHttp, st, j;
        if (CH) {
            var r = await CH.request({ method: method, url: url, headers: headers, data: body || undefined, connectTimeout: 5000, readTimeout: timeoutMs || 15000, responseType: 'json' });
            st = r.status; j = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
        } else {
            var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, timeoutMs || 15000);
            try { var rr = await fetch(url, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal }); st = rr.status; j = await rr.json().catch(function () { return null; }); }
            finally { clearTimeout(to); }
        }
        if (st === 401) throw new Error('Token 不正確（請重新貼上 Termux 安裝完成時顯示的 Token）');
        if (st === 403) throw new Error('橋接服務拒絕了這個請求（Host／Origin 不符）');
        if (!j) throw new Error('橋接服務沒有回應有效內容（HTTP ' + st + '）');
        if (st >= 400) throw new Error(j.error || ('HTTP ' + st));
        return j;
    }
    async function ping() {
        var c = cfg(), CH = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.CapacitorHttp;
        var headers = { 'X-Nova-Token': c.token };
        if (CH) { var r = await CH.request({ method: 'GET', url: c.url + '/ping', headers: headers, connectTimeout: 4000, readTimeout: 6000, responseType: 'json' }); return typeof r.data === 'string' ? JSON.parse(r.data) : r.data; }
        var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 6000);
        try { return await (await fetch(c.url + '/ping', { headers: headers, signal: ctl.signal })).json(); } finally { clearTimeout(to); }
    }

    /* ───────── Pyodide 備援（Web Worker） ───────── */
    var pyW = null, pyIdle = null;
    function pyWorker() {
        if (pyW) return pyW;
        var src = 'var py=null;self.onmessage=async function(e){var m=e.data;try{' +
            'if(!py){importScripts(m.base+"pyodide.js");py=await loadPyodide({indexURL:m.base});}' +
            'var out="",err="";py.setStdout({batched:function(s){out+=s+"\\n";}});py.setStderr({batched:function(s){err+=s+"\\n";}});' +
            'try{try{await py.loadPackagesFromImports(m.code);}catch(x){}var r=await py.runPythonAsync(m.code);self.postMessage({ok:true,out:out,err:err,result:(r===undefined||r===null)?null:String(r)});}' +
            'catch(ex){self.postMessage({ok:false,out:out,err:err+String(ex&&ex.message||ex)});}' +
            '}catch(ex){self.postMessage({ok:false,out:"",err:"Pyodide 啟動失敗："+String(ex&&ex.message||ex)});}};';
        pyW = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        return pyW;
    }
    function pyKill() { if (pyW) { try { pyW.terminate(); } catch (e) { /* ignore */ } pyW = null; } if (pyIdle) { clearTimeout(pyIdle); pyIdle = null; } }
    function runPyodide(code, timeoutSec) {
        return new Promise(function (resolve) {
            var w = pyWorker(), base = new URL('./pyodide/', W.location.href).href, done = false, t0 = Date.now();
            var finish = function (r) { if (done) return; done = true; clearTimeout(tm); w.onmessage = null; w.onerror = null; if (pyIdle) clearTimeout(pyIdle); pyIdle = setTimeout(pyKill, 180000); r.ms = Date.now() - t0; resolve(r); };
            var tm = setTimeout(function () { pyKill(); finish({ ok: false, exit: -9, timed_out: true, stdout: '', stderr: '', files: [] }); }, Math.max(5, Math.min(timeoutSec || 60, 300)) * 1000 + 25000);   // +25 秒給第一次載入 Pyodide
            w.onmessage = function (e) { var m = e.data; finish({ ok: !!m.ok, exit: m.ok ? 0 : 1, timed_out: false, stdout: (m.out || '') + (m.result ? '（回傳值）' + m.result + '\n' : ''), stderr: m.err || '', files: [] }); };
            w.onerror = function (e) { pyKill(); finish({ ok: false, exit: 1, timed_out: false, stdout: '', stderr: 'Worker 錯誤：' + (e && e.message || e), files: [] }); };
            w.postMessage({ code: code, base: base });
        });
    }

    /* ───────── 對外執行函式（回傳統一格式文字） ───────── */
    function fmt(engine, r) {
        var o = ['【' + engine + '】' + (r.timed_out ? '⏱️ 逾時被強制結束' : (r.ok ? '執行成功' : '執行失敗（退出碼 ' + r.exit + '）')) + '，耗時 ' + (r.ms || 0) + ' ms'];
        if (r.stdout) o.push('— 標準輸出 —\n' + r.stdout.replace(/\s+$/, ''));
        if (r.stderr) o.push('— 標準錯誤 —\n' + r.stderr.replace(/\s+$/, ''));
        if (!r.stdout && !r.stderr) o.push('（沒有輸出；要看結果請用 print）');
        if (r.files && r.files.length) o.push('— 新增／修改的檔案（在 ~/nova_work）—\n' + r.files.map(function (f) { return f.path + '（' + f.size + ' bytes）'; }).join('\n'));
        return o.join('\n');
    }
    async function runPython(code, timeoutSec, engine) {
        var c = cfg(), want = engine || 'auto', t = Math.max(1, Math.min(+timeoutSec || 60, 600));
        // v1.2.0：雲端分身
        if (want === 'cloud' || (want === 'auto' && pyWhere() === 'cloud')) {
            try { return await runCloudPython(code, t); }
            catch (e) {
                var em = String((e && e.message) || e);
                if (want === 'cloud' || /明文 API 金鑰/.test(em) || (!c.token && !c.pyodide)) throw new Error('雲端 Python 無法執行：' + em);
                var back = await runPython(code, t, 'phone');
                return '⚠️ 雲端 Python 無法執行（' + em + '），已改在手機上跑。\n' + back;
            }
        }
        if (want === 'phone') want = 'auto';
        if (want === 'auto' && !c.token && !c.pyodide && cloudApi()) return await runCloudPython(code, t);   // 手機上沒有 Python 可用，只有雲端
        if (want !== 'pyodide' && c.token) {
            try { return fmt('Termux Python', await call('POST', '/run', { code: String(code), timeout: t }, (t + 15) * 1000)); }
            catch (e) {
                if (want === 'termux' || !c.pyodide) throw new Error('Termux 橋接無法使用：' + ((e && e.message) || e) + (/Token/.test(String((e && e.message) || e)) ? '' : '（請確認 Termux 有執行：bash ~/nova_bridge/start.sh）'));
                // 其餘情況退回 Pyodide
                var back = await runPyodide(String(code), t);
                return '⚠️ Termux 橋接無法使用（' + ((e && e.message) || e) + '），已改用 App 內建 Pyodide（沒有網路與檔案、套件有限）。\n' + fmt('Pyodide', back);
            }
        }
        if (!c.pyodide && want !== 'pyodide') throw new Error('尚未設定 Termux 橋接，且 Pyodide 備援已關閉（設定 → 🔌 工具 → Termux 橋接）');
        return fmt('Pyodide', await runPyodide(String(code), t));
    }
    async function runShell(cmd, timeoutSec) {
        if (!configured()) throw new Error('執行指令需要 Termux 橋接（設定 → 🔌 工具 → Termux 橋接）');
        var t = Math.max(1, Math.min(+timeoutSec || 60, 600));
        return fmt('Termux 指令', await call('POST', '/shell', { cmd: String(cmd), timeout: t }, (t + 15) * 1000));
    }
    async function pipInstall(pkgs) {
        if (!configured()) throw new Error('安裝套件需要 Termux 橋接');
        var list = (Array.isArray(pkgs) ? pkgs : String(pkgs || '').split(/[\s,]+/)).filter(Boolean);
        return fmt('pip install', await call('POST', '/pip', { packages: list, timeout: 300 }, 320000));
    }

    /* ───────── 選用工具（markitdown／yt-dlp；橋接 v1.1.0 以上） ───────── */
    async function toolPost(path, body, timeoutMs) {
        if (!configured()) throw new Error('需要先設定 Termux 橋接（設定 → 🔌 工具 → Termux 橋接）');
        try { return await call('POST', path, body, timeoutMs || 120000); }
        catch (e) {
            var m = String((e && e.message) || e);
            if (/not found|HTTP 404/i.test(m)) throw new Error('Termux 裡的橋接程式版本太舊，沒有這個功能。請在 Termux 重新執行安裝指令更新（設定頁可複製）。');
            if (/Failed to fetch|NetworkError|Load failed|ECONNREFUSED|timeout|Timeout/i.test(m) && !/Token/.test(m)) throw new Error('連不上 Termux 橋接（' + m + '）。請確認 Termux 有執行：bash ~/nova_bridge/start.sh');
            throw e;
        }
    }
    async function toolsStatus() {
        if (!configured()) return { ok: false, reason: 'noconfig' };
        try { return await call('GET', '/tools/status', null, 8000); }
        catch (e) { var m = String((e && e.message) || e); return { ok: false, reason: /not found|HTTP 404/i.test(m) ? 'old' : 'down', error: m }; }
    }
    async function installTools(upgradeYtdlp) {
        if (!configured()) throw new Error('安裝套件需要 Termux 橋接');
        var out = [];
        if (!upgradeYtdlp) { try { await call('POST', '/shell', { cmd: 'pkg install -y libxml2 libxslt libjpeg-turbo clang make pkg-config binutils python-lxml python-numpy python-pillow python-cryptography 2>&1 | tail -5', timeout: 600 }, 620000); } catch (e) { /* 繼續嘗試 pip */ } }
        if (upgradeYtdlp) out.push(await call('POST', '/pip', { packages: ['yt-dlp[default]'], upgrade: true, timeout: 600 }, 620000));
        else {
            out.push(await call('POST', '/pip', { packages: ['yt-dlp[default]'], timeout: 600 }, 620000));
            out.push(await call('POST', '/pip', { packages: ['markitdown'], nodeps: true, timeout: 600 }, 620000));
            out.push(await call('POST', '/pip', { packages: ['beautifulsoup4', 'defusedxml', 'markdownify', 'requests', 'charset-normalizer', 'mammoth', 'python-pptx', 'pdfminer.six', 'pdfplumber', 'openpyxl'], timeout: 600 }, 620000));
        }
        return out;
    }

    /* 自主任務用：先確認（除非設成自動允許），失敗一律丟軟失敗 */
    async function agentRun(kind, a) {
        var c = cfg();
        var desc = kind === 'python' ? 'Python 程式碼：\n' + String(a.code || '').slice(0, 600) : '指令：\n' + String(a.cmd || a.command || '').slice(0, 600);
        if (!c.auto && typeof W.showConfirm === 'function') {
            var ok = await W.showConfirm('自主任務想在手機上執行' + desc + '\n\n要允許嗎？');
            if (!ok) throw soft('使用者拒絕了這次執行。請改用其他方式，或在 say 欄位說明為什麼需要執行。');
        }
        try { return kind === 'python' ? await runPython(a.code, a.timeout_sec) : await runShell(a.cmd || a.command, a.timeout_sec); }
        catch (e) { throw soft((e && e.message) || String(e)); }
    }

    /* ───────── 註冊成工具呼叫來源 ───────── */
    function toolList() {
        var c = cfg(), need = !c.auto;
        var base = function (o) { o.readOnly = false; o.needsConfirm = need; o.serial = true; return o; };
        var out = [];
        var cl = !!cloudApi(), cloudNote = cl ? ('可以加 engine:"cloud" 改在雲端分身的隔離環境跑（' + (pyWhere() === 'cloud' ? '目前預設就在雲端跑；' : '') + '完整 CPython、看不到手機的檔案，產生的檔案會傳回手機；'
            + (cloudPyCfg().net === 'none' ? '不能連網路' : (cloudPyCfg().net === 'allowlist' ? '只能連允許的網域：' + cloudPyCfg().allow.slice(0, 8).join('、') : '可以連網路'))
            + (cloudPyCfg().gw && cloudPyCfg().net !== 'none' ? '；要呼叫 AI API 時用 NOVA 閘道：Gemini 用 os.environ["NOVA_GW_GEMINI"] + "/v1beta/models/<模型>:generateContent"，OpenAI／Anthropic SDK 已自動指向閘道，DeepSeek 用 NOVA_GW_DEEPSEEK、Grok 用 NOVA_GW_GROK，金鑰欄位填 "nova-gw"，不要把真金鑰寫進程式碼' : '') + '）。') : '';
        if (c.token || c.pyodide || cl) out.push(base({ name: 'run_python', label: '執行 Python',
            description: '在手機上執行 Python 程式碼並回傳輸出（用 print 輸出結果）。適合：計算、處理與整理文字／JSON／表格、解析網頁或搜尋結果、產生檔案、呼叫 API。' + (c.token ? '在手機時用 Termux 的原生 Python 執行（有網路、可讀寫 ~/nova_work、可 pip 安裝套件）；橋接連不上時自動退回內建 Pyodide（沒有網路與檔案）。' : (c.pyodide ? '在手機時只有內建 Pyodide（沒有網路與檔案系統、套件有限）。' : '手機上沒有 Python，一律在雲端跑。')) + cloudNote + '一次寫完整程式，不要假設上一次呼叫的變數還在。',
            parameters: { type: 'object', properties: { code: { type: 'string', description: '完整的 Python 程式碼' }, timeout_sec: { type: 'number', description: '逾時秒數，預設 60，最大 600' }, engine: { type: 'string', description: 'auto（預設：照設定）、termux、pyodide' + (cl ? '、cloud（雲端分身的隔離環境）' : '') } }, required: ['code'] },
            run: async function (a) { return await runPython(a.code, a.timeout_sec, a.engine); } }));
        if (c.token) {
            out.push(base({ name: 'run_shell', label: '執行指令',
                description: '在 Termux 執行 shell 指令（bash）。可用 termux-* 指令（需另外安裝 Termux:API）讀簡訊、定位、剪貼簿、通知等；也可用 curl、git、ls 等。工作資料夾 ~/nova_work。',
                parameters: { type: 'object', properties: { command: { type: 'string', description: '要執行的指令' }, timeout_sec: { type: 'number', description: '逾時秒數，預設 60' } }, required: ['command'] },
                run: async function (a) { return await runShell(a.command, a.timeout_sec); } }));
            out.push(base({ name: 'pip_install', label: '安裝 Python 套件',
                description: '用 pip 在 Termux 安裝 Python 套件（例如 requests、beautifulsoup4）。裝完後 run_python 才能 import。',
                parameters: { type: 'object', properties: { packages: { type: 'array', items: { type: 'string' }, description: '套件名稱清單' } }, required: ['packages'] },
                run: async function (a) { return await pipInstall(a.packages); } }));
        }
        return out;
    }
    function register() {
        if (!W.novaFcRegistry) return false;
        W.novaFcRegistry.register({ id: 'termux', label: 'Termux／Python', list: async function () { return toolList(); } });
        return true;
    }

    /* ───────── 備份／快照 ───────── */
    // 把設定卡片上目前的值寫進 localStorage（欄位還沒失焦也一樣）；卡片還沒建立就什麼都不做
    function syncFromDom() {
        var u = D.getElementById('ntx-url'), t = D.getElementById('ntx-token'), a = D.getElementById('ntx-auto'), p = D.getElementById('ntx-pyo');
        if (!u || !t) return;
        var tv = t.value.trim();
        lsSet(K_URL, u.value.trim() || DEF_URL);
        if (tv || !lsGet(K_TOKEN, '') || t.dataset.touched === '1') lsSet(K_TOKEN, tv);   // 卡片空白但儲存空間有值（剛還原、卡片還沒刷新）→ 不覆蓋
        if (a) lsSet(K_AUTO, a.checked ? '1' : '0'); if (p) lsSet(K_PYO, p.checked ? '1' : '0');
    }
    var snapTimer = null;
    function scheduleSnap() { clearTimeout(snapTimer); snapTimer = setTimeout(function () { try { if (typeof W._novaWalSnapshot === 'function') W._novaWalSnapshot(); } catch (e) { /* ignore */ } }, 2000); }
    function exportCfg() { syncFromDom(); var c = cfg(), cc = cloudPyCfg(); return { url: c.url, token: c.token, auto: c.auto ? '1' : '0', pyodide: c.pyodide ? '1' : '0', pyWhere: pyWhere(), cloudNet: cc.net, cloudAllow: cc.allow.join('\n'), cloudGw: cc.gw ? '1' : '0' }; }
    function importCfg(o) {
        o = (o && typeof o === 'object') ? o : {};
        if (o.url) lsSet(K_URL, String(o.url)); if (typeof o.token === 'string') lsSet(K_TOKEN, o.token);
        if (o.auto != null) lsSet(K_AUTO, String(o.auto) === '1' || o.auto === true ? '1' : '0'); if (o.pyodide != null) lsSet(K_PYO, String(o.pyodide) === '0' || o.pyodide === false ? '0' : '1');
        if (o.pyWhere) lsSet(K_WHERE, o.pyWhere === 'cloud' ? 'cloud' : 'phone'); if (o.cloudNet) lsSet(K_CNET, String(o.cloudNet)); if (typeof o.cloudAllow === 'string') lsSet(K_CALLOW, o.cloudAllow); if (o.cloudGw != null) lsSet(K_CGW, String(o.cloudGw) === '0' ? '0' : '1');   // v1.2.0
        try { renderCloudPy(); } catch (e) { /* */ }
        var c = cfg(), set = function (id, f) { var el = D.getElementById(id); if (el) f(el); };
        set('ntx-url', function (el) { el.value = c.url; }); set('ntx-token', function (el) { el.value = c.token; el.dataset.touched = '0'; });
        set('ntx-auto', function (el) { el.checked = c.auto; }); set('ntx-pyo', function (el) { el.checked = c.pyodide; });
        return true;
    }

    /* ───────── 設定頁卡片 ───────── */
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
    function injectCard() {
        var tab = D.getElementById('tab-tools'); if (!tab || D.getElementById('nv-termux-card')) return !!D.getElementById('nv-termux-card');
        var c = cfg(), card = D.createElement('div'); card.className = 'nv-card'; card.id = 'nv-termux-card';
        card.innerHTML = '<h4>Termux 橋接（執行 Python／指令）</h4>' +
            '<p class="nv-muted">讓 AI 在手機的 Termux 裡執行真正的 Python 與指令（可上網、讀寫檔案、pip 安裝套件）。沒設定時，只能用 App 內建的 Pyodide（沒有網路與檔案）。</p>' +
            '<div style="display:grid;gap:6px;margin-top:8px;">' +
            '<input id="ntx-url" class="nv-input" placeholder="橋接網址" value="' + esc(c.url) + '" autocomplete="off" inputmode="url">' +
            '<input id="ntx-token" type="password" class="nv-input" placeholder="Token（Termux 安裝完成時顯示）" value="' + esc(c.token) + '" autocomplete="off">' +
            '<label class="nova-em-item"><input id="ntx-auto" type="checkbox" ' + (c.auto ? 'checked' : '') + ' style="accent-color:#a855f7;"><span>執行前不再詢問（⚠️ 網頁或檔案內的惡意文字可能誘使 AI 執行危險指令，建議保持關閉）</span></label>' +
            '<label class="nova-em-item"><input id="ntx-pyo" type="checkbox" ' + (c.pyodide ? 'checked' : '') + ' style="accent-color:#a855f7;"><span>橋接連不上時，退回內建 Pyodide 執行 Python</span></label>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="nv-btn nv-primary" id="ntx-test">測試連線</button><button type="button" class="nv-btn" id="ntx-copy">複製 Termux 安裝指令</button></div>' +
            '<div id="ntx-status" class="nv-muted" style="min-height:18px;"></div>' +
            '<div style="border-top:1px solid rgba(148,163,184,.25);margin-top:6px;padding-top:8px;"><div style="font-weight:600;font-size:13px;">文件／影片工具（匯入 Word／PPT／PDF 轉文字、抓影片字幕）</div>' +
            '<div id="ntx-tools-status" class="nv-muted" style="min-height:18px;margin:4px 0;">尚未檢查</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="nv-btn" id="ntx-tools-check">檢查</button><button type="button" class="nv-btn nv-primary" id="ntx-tools-install">安裝文件／影片工具</button><button type="button" class="nv-btn" id="ntx-tools-upd">更新 yt-dlp</button></div></div></div>';
        var anchor = D.getElementById('fc-skill-list'); anchor = anchor && anchor.closest ? anchor.closest('.nv-card') : null;
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor); else tab.appendChild(card);
        var save = function () { syncFromDom(); scheduleSnap(); };
        ['ntx-url', 'ntx-token'].forEach(function (id) { ['input', 'change', 'blur'].forEach(function (ev) { D.getElementById(id).addEventListener(ev, function () { if (ev === 'input') D.getElementById(id).dataset.touched = '1'; save(); }); }); });
        ['ntx-auto', 'ntx-pyo'].forEach(function (id) { D.getElementById(id).addEventListener('change', save); });
        D.getElementById('ntx-test').onclick = async function () {
            save(); var st = D.getElementById('ntx-status'); st.textContent = '連線中…';
            try {
                var r = await ping();
                if (!r || !r.ok) st.textContent = '❌ 橋接服務回應異常';
                else if (!r.auth) st.textContent = '⚠️ 已連上橋接服務（v' + r.version + '），但 Token 不正確或沒填';
                else st.textContent = '✅ 連線成功：橋接 v' + r.version + '、Python ' + r.python + '、工作資料夾 ' + r.work_dir + '、Termux:API ' + (r.termux_api ? '可用' : '未安裝');
            } catch (e) { st.textContent = '❌ 連不上 ' + cfg().url + '：請確認 Termux 在執行（bash ~/nova_bridge/start.sh）。' + ((e && e.message) || ''); }
        };
        var toolsLine = async function () {
            var el = D.getElementById('ntx-tools-status'); if (!el) return; el.textContent = '檢查中…';
            var r = await toolsStatus();
            if (!r || !r.ok) { el.textContent = r && r.reason === 'noconfig' ? '⚠️ 尚未設定 Token' : r && r.reason === 'old' ? '⚠️ Termux 裡的橋接程式太舊（沒有這個功能）：請重新執行安裝指令更新' : '❌ 連不上橋接：' + ((r && r.error) || ''); return; }
            if (!r.tools) { el.textContent = '⚠️ 橋接沒載入 nova_tools.py：請重新執行安裝指令更新'; return; }
            var m = r.markitdown || {}, y = r.ytdlp || {};
            el.textContent = (m.available ? '✅ markitdown ' + m.version : '❌ markitdown 未安裝' + (m.error ? '（' + String(m.error).slice(0, 80) + '）' : '')) + '　' + (y.available ? '✅ yt-dlp ' + y.version + (y.stale ? '（版本偏舊，建議更新）' : '') : '❌ yt-dlp 未安裝');
        };
        D.getElementById('ntx-tools-check').onclick = function () { save(); toolsLine(); };
        var runInstall = async function (upg) {
            save(); var el = D.getElementById('ntx-tools-status'); el.textContent = '⏳ 安裝中，可能要幾分鐘，請不要離開這一頁…';
            try {
                var rs = await installTools(upg), bad = rs.filter(function (x) { return !x.ok; });
                await toolsLine();
                if (bad.length) { el.textContent += '　⚠️ 有項目安裝失敗：' + String((bad[0].stderr || bad[0].stdout || '')).replace(/\s+/g, ' ').slice(-220); }
            } catch (e) { el.textContent = '❌ ' + ((e && e.message) || e); }
        };
        D.getElementById('ntx-tools-install').onclick = function () { runInstall(false); };
        D.getElementById('ntx-tools-upd').onclick = function () { runInstall(true); };
        D.getElementById('ntx-copy').onclick = async function () {
            try { var CB = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.Clipboard; if (CB) await CB.write({ string: INSTALL_CMD }); else await navigator.clipboard.writeText(INSTALL_CMD); toast('已複製，到 Termux 貼上執行'); }
            catch (e) { D.getElementById('ntx-status').textContent = INSTALL_CMD; }
        };
        return true;
    }

    /* v1.2.0：設定卡片「🐍 AI 寫的 Python 在哪裡跑」（放在 Termux 橋接卡片下面） */
    function renderCloudPy() {
        var card = D.getElementById('nv-pywhere-card'); if (!card) return false;
        var cc = cloudPyCfg(), w = pyWhere(), api = cloudApi();
        card.innerHTML = '<h4>🐍 AI 寫的 Python 在哪裡跑</h4>'
            + '<label class="nova-em-item"><input type="radio" name="npw" value="phone"' + (w === 'phone' ? ' checked' : '') + ' style="accent-color:#a855f7;"><span>手機（Termux；連不上退回內建 Pyodide）</span></label>'
            + '<label class="nova-em-item"><input type="radio" name="npw" value="cloud"' + (w === 'cloud' ? ' checked' : '') + ' style="accent-color:#a855f7;"><span>雲端分身的隔離環境（完整 Python、跟手機與雲端其他資料隔開；產生的檔案傳回手機 Documents/NOVA_Cloud）</span></label>'
            + '<p class="nv-muted" style="margin:2px 0 6px">' + (api ? '☁️ 已連上雲端分身。雲端連不上時自動改在手機跑。' : '⚠️ 還沒連上雲端分身（設定 › Agent 與自主任務 › ☁️ 雲端分身）；選了雲端也會先在手機跑。') + '雲端要 v0.13.0 以上（v0.14.0 起有 AI API 閘道）。</p>'
            + '<div style="display:grid;gap:6px;">'
            + '<label class="nv-muted">雲端的網路 <select id="npw-net" class="nv-input" style="width:auto;display:inline-block">' + [['allowlist', '只連允許的網域'], ['none', '不連網路'], ['open', '不限制']].map(function (o) { return '<option value="' + o[0] + '"' + (cc.net === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
            + (cc.net === 'allowlist' ? '<label class="nv-muted">允許連線的網域（一行一個；*.example.com＝含子網域）<textarea id="npw-allow" rows="3" class="nv-input" style="font-family:monospace">' + esc(cc.allow.join('\n')) + '</textarea></label>' : '')
            + '<label class="nova-em-item"><input id="npw-gw" type="checkbox"' + (cc.gw ? ' checked' : '') + ' style="accent-color:#a855f7;"><span>讓程式透過 NOVA 閘道呼叫 AI API（用雲端自己的金鑰；程式碼裡不必、也不會放金鑰）</span></label>'
            + '<p class="nv-muted">程式碼裡有明文 API 金鑰就不會送到雲端。雲端跑的程式看不到手機的檔案。</p></div>';
        Array.prototype.forEach.call(card.querySelectorAll('input[name="npw"]'), function (r) { r.onchange = function () { lsSet(K_WHERE, r.value); renderCloudPy(); }; });
        var n = card.querySelector('#npw-net'); if (n) n.onchange = function () { lsSet(K_CNET, n.value); renderCloudPy(); };
        var al = card.querySelector('#npw-allow'); if (al) al.onchange = function () { lsSet(K_CALLOW, al.value.split(/[\s,]+/).map(function (x) { return x.trim(); }).filter(Boolean).join('\n')); };
        var gw = card.querySelector('#npw-gw'); if (gw) gw.onchange = function () { lsSet(K_CGW, gw.checked ? '1' : '0'); };
        return true;
    }
    function injectPyWhere() {
        var tc = D.getElementById('nv-termux-card'); if (!tc) return false;
        if (!D.getElementById('nv-pywhere-card')) { var c = D.createElement('div'); c.className = 'nv-card'; c.id = 'nv-pywhere-card'; tc.parentNode.insertBefore(c, tc.nextSibling); }
        return renderCloudPy();
    }
    function boot(n) {
        n = n || 0;
        var a = register(), b = injectCard();
        if (b) injectPyWhere();
        if ((!a || !b) && n < 40) setTimeout(function () { boot(n + 1); }, 500);
    }
    W.NovaTermux = { configured: configured, ping: ping, runPython: runPython, runShell: runShell, pipInstall: pipInstall, agentRun: agentRun, toolPost: toolPost, toolsStatus: toolsStatus, installTools: installTools, exportCfg: exportCfg, importCfg: importCfg, runCloudPython: runCloudPython, pyWhere: pyWhere, cloudPyCfg: cloudPyCfg, renderCloudPy: renderCloudPy, installCommand: INSTALL_CMD, version: '1.2.0' };
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { boot(0); }); else boot(0);
})();
