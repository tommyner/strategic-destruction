// Strategic Destruction desktop shell: serves the bundled game files to one window. The only network access is WebSocket (ws:, wss:) to the multiplayer server of the game, or to one the player types in.
const {app, BrowserWindow, Menu, protocol, session} = require('electron'), path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, 'site'), TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
protocol.registerSchemesAsPrivileged([{scheme: 'game', privileges: {standard: true, secure: true, supportFetchAPI: true}}]);
app.setPath('userData', path.join(app.getPath('appData'), 'Steel Horizon')); // the folder of the first versions: settings and colours stay after the change of name
app.commandLine.appendSwitch('force_high_performance_gpu');
// a click on an invite link in the browser: strategicdestruction://j/<server>/<code>. Only this exact form gets through to the game
const LINK = /^strategicdestruction:\/\/jh?\/[\w.:-]{1,200}\/[\w-]{10,60}\/?$/i, linkIn = l => l.find(a => LINK.test(a)) || null; let win = null, link = linkIn(process.argv);
const pass = () => { if (win && link) { const t = JSON.stringify(link); link = null; win.webContents.executeJavaScript(`window.SD_INVITE=${t};dispatchEvent(new Event('sd-invite'))`).catch(() => {}); } };
if (app.isPackaged) app.setAsDefaultProtocolClient('strategicdestruction');
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (e, argv) => { link = linkIn(argv) || link; if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (!win.webContents.isLoading()) pass(); } });
app.whenReady().then(() => {
  protocol.handle('game', async req => {
    const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
    if (!f.startsWith(ROOT + path.sep)) return new Response('', {status: 403});
    try { return new Response(await fs.promises.readFile(f), {headers: {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}}); } catch { return new Response('', {status: 404}); }
  });
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({cancel: /^(https?|ftp):/.test(d.url)}));
  session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(p === 'fullscreen' || p === 'pointerLock' || p === 'clipboard-sanitized-write'));
  Menu.setApplicationMenu(null);
  const w = new BrowserWindow({width: 1600, height: 900, minWidth: 1024, minHeight: 640, show: false, backgroundColor: '#0c1117', title: 'Strategic Destruction', autoHideMenuBar: true, webPreferences: {autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false}});
  win = w; w.on('closed', () => { win = null; }); w.webContents.on('did-finish-load', pass);
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  w.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  w.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('game://')) e.preventDefault(); });
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.loadURL('game://steel/index.html#play');
  if (process.env.SH_TEST) w.webContents.on('console-message', (e, l, m) => console.log('CONSOLE', e.level ?? l, e.message ?? m));
});
app.on('window-all-closed', () => app.quit());
