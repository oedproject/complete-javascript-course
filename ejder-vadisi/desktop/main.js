// Ejder Vadisi · masaüstü uygulaması (Electron). Oyun dosyaları ejder:// adresinden sunulur.
const { app, BrowserWindow, protocol, net, Menu, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// Mac'in gerçek (harici/ayrık) GPU'sunu kullan, kare hızını sınırlama listesine takılma
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

protocol.registerSchemesAsPrivileged([
  { scheme: 'ejder', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

const ROOT = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, '..');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 600,
    backgroundColor: '#0b0d10', title: 'Ejder Vadisi', show: false,
    webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true, spellcheck: false }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL('ejder://oyun/index.html');
  return win;
}

app.whenReady().then(() => {
  protocol.handle('ejder', (req) => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (!p || p === '/') p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT + path.sep)) return new Response('yasak', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const isMac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(isMac ? [{ label: 'Ejder Vadisi', submenu: [{ role: 'about', label: 'Ejder Vadisi Hakkında' }, { type: 'separator' }, { role: 'hide', label: 'Gizle' }, { role: 'quit', label: 'Çıkış' }] }] : []),
    { label: 'Görünüm', submenu: [{ role: 'togglefullscreen', label: 'Tam Ekran' }, { role: 'reload', label: 'Yeniden Yükle' }, { type: 'separator' }, { role: 'toggleDevTools', label: 'Geliştirici Araçları' }] },
    { label: 'Pencere', submenu: [{ role: 'minimize', label: 'Küçült' }, { role: 'close', label: 'Kapat' }] }
  ]));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => app.quit());
