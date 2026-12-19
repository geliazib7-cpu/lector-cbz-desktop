const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  pickFolder: (current) => ipcRenderer.invoke('pick-folder', current),
  scanRoot: (root) => ipcRenderer.invoke('scan-root', root),
  readFile: (p) => ipcRenderer.invoke('read-file', p),
  pathForFile: (file) => webUtils.getPathForFile(file),
});
