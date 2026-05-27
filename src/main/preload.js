'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getBounds: () => ipcRenderer.invoke('win:getBounds'),
  setBounds: (b) => ipcRenderer.send('win:setBounds', b),
  dragStart: (mode) => ipcRenderer.send('drag:start', mode),
  dragEnd: () => ipcRenderer.send('drag:end'),
  closeWidget: () => ipcRenderer.send('win:close'),
  quit: () => ipcRenderer.send('app:quit'),
  listMemos: () => ipcRenderer.invoke('memos:list'),
  copyMemo: (id) => ipcRenderer.invoke('clipboard:copy', id),
  openPopup: (id, anchor) => ipcRenderer.send('popup:open', { id: id || null, anchor: anchor || null }),
  onChanged: (cb) => ipcRenderer.on('memos:changed', () => cb())
});
