const { app, BrowserWindow, protocol, net, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { scanRoot } = require('./scan');

const SRC = __dirname;
const WEB = new Set(['icon.png', 'index.html','app.js','style.css','jszip.min.js','firebase-config.js','firebase-bundle.js','manifest.json','icon-192.png','icon-512.png']);

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

// Conserva los datos (avance, biblioteca) de la versión anterior, que se llamaba "Lector CBZ"
app.setPath('userData', path.join(app.getPath('appData'), 'Lector CBZ'));

let win = null;
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 850,
    backgroundColor: '#0a1020',
    autoHideMenuBar: true,
    title: 'Poké Mangas',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => {
    if (!url.startsWith('app://')) {
      ev.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });
  win.loadURL('app://lector/index.html');
}

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const u = new URL(request.url);
    let rel = decodeURIComponent(u.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const name = rel.replace(/^\/+/, '');
    if (!WEB.has(name)) return new Response('No encontrado', { status: 404 });
    const file = path.join(SRC, name);
    return net.fetch(pathToFileURL(file).toString());
  });

  ipcMain.handle('pick-folder', async (_e, current) => {
    const opts = { title: 'Carpeta con tus mangas', properties: ['openDirectory'] };
    if (current && typeof current === 'string' && fs.existsSync(current)) opts.defaultPath = current;
    const r = await dialog.showOpenDialog(win, opts);
    return r.canceled || !r.filePaths.length ? null : r.filePaths[0];
  });
  ipcMain.handle('scan-root', async (_e, root) => {
    if (typeof root !== 'string') return [];
    return scanRoot(root);
  });
  ipcMain.handle('is-dir', async (_e, p) => {
    try { return typeof p === 'string' && fs.statSync(p).isDirectory(); } catch (e) { return false; }
  });
  ipcMain.handle('read-file', async (_e, p) => {
    if (typeof p !== 'string' || !/\.(cbz|zip)$/i.test(p)) throw new Error('Archivo no permitido');
    const buf = await fs.promises.readFile(p);
    return buf; // llega como Uint8Array
  });

  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
