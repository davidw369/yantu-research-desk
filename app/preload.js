const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktopAPI', {
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.invoke('data:save', data),
  saveDeepSeekKey: (key) => ipcRenderer.invoke('config:deepseek-key', key),
  appInfo: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-dir'),
  focusMain: () => ipcRenderer.invoke('app:focus'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  importPdf: (payload) => ipcRenderer.invoke('pdf:import', payload),
  openPdf: (filePath) => ipcRenderer.invoke('pdf:open', filePath),
  fetchJson: (url) => ipcRenderer.invoke('net:json', url),
  fetchRss: (url) => ipcRenderer.invoke('net:rss', url),
  cacheImage: (url) => ipcRenderer.invoke('image:cache', url),
  petOpen: (state) => ipcRenderer.invoke('pet:open', state),
  petClose: () => ipcRenderer.invoke('pet:close'),
  petUpdate: (state) => ipcRenderer.invoke('pet:update', state),
  petNotify: (payload) => ipcRenderer.invoke('pet:notify', payload),
  onPetAction: (callback) => ipcRenderer.on('pet:action', (event, payload) => callback(payload)),
  lookupJournals: (entries) => ipcRenderer.invoke('journal:lookup', entries),
  fetchTranslate: (payload) => ipcRenderer.invoke('translate:text', payload),
  aiAsk: (messages) => ipcRenderer.invoke('ai:ask', messages),
  chooseFolder: () => ipcRenderer.invoke('dialog:folder'),
  scanFolder: (folder) => ipcRenderer.invoke('fs:scan-folder', folder),
  exportFile: (payload) => ipcRenderer.invoke('dialog:export', payload)
})
