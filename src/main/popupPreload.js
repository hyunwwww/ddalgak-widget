'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getId: () => ipcRenderer.invoke('popup:getId'),
  getMemo: (id) => ipcRenderer.invoke('memos:get', id),
  save: (data) => ipcRenderer.invoke('memos:save', data),
  remove: (id) => ipcRenderer.invoke('memos:delete', id),
  confirmDelete: () => ipcRenderer.invoke('popup:confirmDelete'),
  close: () => ipcRenderer.send('popup:close'),
  onSet: (cb) => ipcRenderer.on('popup:set', (e, id) => cb(id))
});
