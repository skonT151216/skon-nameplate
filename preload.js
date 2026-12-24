const { contextBridge, ipcRenderer: r } = require('electron');
const api = {};
for (const c of ['load', 'save', 'fonts', 'fontBytes', 'pickFont', 'printers', 'print', 'pdf', 'version', 'update']) api[c] = (a) => r.invoke(c, a);
contextBridge.exposeInMainWorld('api', api);
