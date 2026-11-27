const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('petBridge', {
  onState: (callback) => ipcRenderer.on('pet:state', (event, state) => callback(state)),
  onMessage: (callback) => ipcRenderer.on('pet:message', (event, payload) => callback(payload)),
  action: (payload) => ipcRenderer.send('pet:action', payload),
  close: () => ipcRenderer.invoke('pet:close'),
  focus: () => ipcRenderer.invoke('app:focus')
})
