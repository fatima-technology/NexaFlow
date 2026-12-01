const { app, BrowserWindow, Menu, session, shell, ipcMain, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
const path = require('path');
const fs = require('fs');

// Ek hi window: dobara icon dabane par wohi khule
if (!app.requestSingleInstanceLock()) { app.quit(); }

// Web app exe ke andar band hai (offline bhi chalti hai). Nayi version "Update" button se aati hai (master jise chahe usi ko bhejta hai).
// app:// custom address: iska local data alag, stable jagah par rehta hai aur update ke baad bhi safe rehta hai.
const APP_URL = 'app://nexaflow/index.html';
const APP_DIR = path.join(__dirname, 'app');
const RELEASE_REPO = 'fatima-technology/NexaFlow';
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

function registerAppProtocol() {
  protocol.handle('app', (request) => {
    let rel = decodeURIComponent(new URL(request.url).pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep) && file !== APP_DIR) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1366, height: 820, minWidth: 1000, minHeight: 640,
    title: 'NexaFlow', autoHideMenuBar: true,
    // Bina frame: Windows ke apne title bar / buttons nahi. Header hi title bar hai aur minimize / maximize / close buttons app ke andar
    // (theme ke rang mein) bante hain. Pehle wale overlay ka rang theme ke saath nahi badalta tha, isliye safed dabba nazar aata tha.
    frame: false,
    icon: path.join(__dirname, 'app', 'icons', 'icon-512.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  });
  Menu.setApplicationMenu(null);
  // Menu band hai, isliye F5 / Ctrl+R se refresh khud handle karte hain
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' || ((input.control || input.meta) && input.key.toLowerCase() === 'r')) { e.preventDefault(); win.webContents.reload(); }
  });
  const sendState = () => { if (win && !win.isDestroyed()) win.webContents.send('nexa-win-state', win.isMaximized()); };
  win.on('maximize', sendState); win.on('unmaximize', sendState); win.on('enter-full-screen', sendState); win.on('leave-full-screen', sendState);
  win.webContents.on('did-finish-load', sendState);
  win.maximize();
  win.loadURL(APP_URL);
  // Pehli baar net na ho (cache abhi bana nahi) to saaf paigham, data alag jagah nahi banta
  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'), { query: { u: APP_URL } });
  });
  // Bahar ke links (http/https) default browser mein khulen
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

// Day End backup (.json) bina poochhe Documents\NexaFlow Backups mein save ho
function setupBackupFolder() {
  const dir = path.join(app.getPath('documents'), 'NexaFlow Backups');
  session.defaultSession.on('will-download', (event, item) => {
    const name = item.getFilename();
    if (!/\.json$/i.test(name)) return; // baqi downloads (Excel/PDF) normal dialog se
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return; }
    item.setSavePath(path.join(dir, name));
  });
}

// ---- Update: master jis version ka kahe wohi GitHub Release se download karke install ----
let updating = false;
function sendUpd(msg) { if (win && !win.isDestroyed()) win.webContents.send('nexa-update-status', msg); }
// Sab se nayi release ka version. GitHub API ki jagah wohi latest.yml jo electron-updater padhta hai: is par API ki
// rate limit (60/ghanta per IP, shared internet par jaldi khatam) nahi lagti aur CORS ka masla bhi nahi (main process).
/* Print: page ka size / orientation Electron ko seedha batate hain (window.print() par bharosa nahi: wo @page orientation ignore kar sakta hai) */
ipcMain.handle('nexa-print', async (e, opt) => {
  opt = opt || {};
  const os = require('os');
  const f = path.join(os.tmpdir(), 'nexaflow-print-' + Date.now() + '.html');
  fs.writeFileSync(f, String(opt.html || ''), 'utf8');
  const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const cleanup = () => { try { if (!pw.isDestroyed()) pw.destroy(); } catch (err) {} try { fs.unlinkSync(f); } catch (err) {} };
  try {
    await pw.loadFile(f);
    await new Promise(r => setTimeout(r, 250));
    const paper = opt.paper === 'A5' ? 'A5' : 'A4';
    return await new Promise(resolve => {
      pw.webContents.print({ silent: false, printBackground: true, landscape: !!opt.landscape, pageSize: paper, margins: { marginType: 'none' } },
        (ok, why) => { cleanup(); resolve({ ok: !!ok, why: why || '' }); });
    });
  } catch (err) { cleanup(); return { ok: false, why: String(err && err.message || err) }; }
});
/* Print preview (Chrome jaisa): PDF bana kar Chromium ke apne PDF viewer mein kholte hain (pages, zoom, Print, Save) */
ipcMain.handle('nexa-print-pdf', async (e, opt) => {
  opt = opt || {};
  const os = require('os');
  const base = path.join(os.tmpdir(), 'nexaflow-preview-' + Date.now());
  fs.writeFileSync(base + '.html', String(opt.html || ''), 'utf8');
  const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    await pw.loadFile(base + '.html');
    await new Promise(r => setTimeout(r, 250));
    const buf = await pw.webContents.printToPDF({ landscape: !!opt.landscape, pageSize: opt.paper === 'A5' ? 'A5' : 'A4', printBackground: true, margins: { marginType: 'none' } });
    fs.writeFileSync(base + '.pdf', buf);
    try { pw.destroy(); } catch (err) {}
    const v = new BrowserWindow({ width: 1100, height: 850, autoHideMenuBar: true, title: 'Print preview', icon: path.join(__dirname, 'icon.ico'), webPreferences: { plugins: true, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    v.loadURL(pathToFileURL(base + '.pdf').href).catch(() => { try { shell.openPath(base + '.pdf'); v.destroy(); } catch (err2) {} });
    v.on('closed', () => { try { fs.unlinkSync(base + '.pdf'); } catch (err) {} try { fs.unlinkSync(base + '.html'); } catch (err) {} });
    return { ok: true };
  } catch (err) { try { if (!pw.isDestroyed()) pw.destroy(); } catch (e2) {} return { ok: false, why: String(err && err.message || err) }; }
});
ipcMain.handle('nexa-latest', async () => {
  try {
    const r = await net.fetch('https://github.com/' + RELEASE_REPO + '/releases/latest/download/latest.yml', { headers: { 'Cache-Control': 'no-cache' } });
    if (!r.ok) return '';
    const m = (await r.text()).match(/^version:\s*['"]?(\d+\.\d+\.\d+)['"]?\s*$/m);
    return m ? m[1] : '';
  } catch (e) { return ''; }
});
ipcMain.on('nexa-update', (e, version) => {
  if (updating) return;
  if (!/^\d+\.\d+\.\d+$/.test(String(version))) return sendUpd({ type: 'error', message: 'Version galat hai.' });
  if (!app.isPackaged) return sendUpd({ type: 'error', message: 'Update sirf install ki hui app mein chalta hai.' });
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (err) { return sendUpd({ type: 'error', message: 'Updater nahi mila: ' + err.message }); }
  updating = true;
  autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = false; autoUpdater.allowDowngrade = true;
  autoUpdater.removeAllListeners();
  autoUpdater.setFeedURL({ provider: 'generic', url: 'https://github.com/' + RELEASE_REPO + '/releases/download/v' + version });
  autoUpdater.on('update-available', () => { sendUpd({ type: 'progress', percent: 0 }); autoUpdater.downloadUpdate().catch(() => {}); });
  autoUpdater.on('update-not-available', () => { updating = false; sendUpd({ type: 'none' }); });
  autoUpdater.on('download-progress', (p) => sendUpd({ type: 'progress', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', () => { sendUpd({ type: 'downloaded' }); setTimeout(() => autoUpdater.quitAndInstall(true, true), 1500); });
  autoUpdater.on('error', (err) => { updating = false; sendUpd({ type: 'error', message: String((err && err.message) || err).slice(0, 200) }); });
  autoUpdater.checkForUpdates().catch((err) => { updating = false; sendUpd({ type: 'error', message: String((err && err.message) || err).slice(0, 200) }); });
});

ipcMain.on('nexa-reload', () => { if (win) win.webContents.reload(); });
ipcMain.on('nexa-titlebar', () => { /* ab frame nahi hai: buttons page ke andar hain */ });
ipcMain.on('nexa-win', (e, action) => {
  if (!win || win.isDestroyed()) return;
  if (action === 'min') win.minimize();
  else if (action === 'max') { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
  else if (action === 'close') win.close();
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => { registerAppProtocol(); setupBackupFolder(); createWindow(); });
app.on('window-all-closed', () => app.quit());
