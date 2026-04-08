// Preload script — exposes safe IPC methods to the renderer
// Electron security: renderers can't access Node.js directly,
// so we use contextBridge to expose only specific functions.

const { contextBridge, ipcRenderer, shell } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSetting: (key, value) => ipcRenderer.invoke('save-setting', key, value),

  // Deepgram
  fetchDeepgramModels: () => ipcRenderer.invoke('fetch-deepgram-models'),
  fetchDeepgramBalance: () => ipcRenderer.invoke('fetch-deepgram-balance'),

  // Groq
  fetchGroqModels: () => ipcRenderer.invoke('fetch-groq-models'),
  getGroqRateLimits: () => ipcRenderer.invoke('get-groq-rate-limits'),

  // Audio — send PCM buffer from renderer to main process
  sendAudioData: (buffer) => ipcRenderer.send('audio-data', buffer),
  notifyAudioReady: () => ipcRenderer.send('audio-capture-ready'),

  // Listen for commands from main process (start/stop capture)
  onStartCapture: (callback) => ipcRenderer.on('start-capture', callback),
  onStopCapture: (callback) => ipcRenderer.on('stop-capture', callback),

  // Open external URL in default browser
  openExternal: (url) => shell.openExternal(url)
});
