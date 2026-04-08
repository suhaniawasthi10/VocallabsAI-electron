// IPC handlers — bridges renderer (settings UI, overlay) with main process services
// In Swift, the UI directly called methods on AppState/services.
// In Electron, the renderer can't access Node.js directly, so we use IPC.

const { ipcMain } = require('electron');

function registerIpcHandlers(appState) {
  // --- Settings ---

  ipcMain.handle('get-settings', () => {
    return {
      deepgramApiKey: appState.deepgramApiKey,
      selectedModel: appState.selectedModel,
      selectedLanguage: appState.selectedLanguage,
      groqApiKey: appState.groqApiKey,
      selectedGroqModel: appState.selectedGroqModel,
      correctionModeEnabled: appState.correctionModeEnabled,
      grammarCorrectionEnabled: appState.grammarCorrectionEnabled,
      codeMixEnabled: appState.codeMixEnabled,
      selectedCodeMix: appState.selectedCodeMix,
      targetLanguageEnabled: appState.targetLanguageEnabled,
      selectedTargetLanguage: appState.selectedTargetLanguage,
      selectedHotkey: appState.selectedHotkey,
      availableModels: appState.availableModels,
      availableGroqModels: appState.availableGroqModels,
      deepgramBalance: appState.deepgramBalance,
      groqRateLimits: appState.groqRateLimits
    };
  });

  ipcMain.handle('save-setting', (_event, key, value) => {
    appState.setSetting(key, value);
    return true;
  });

  // --- Deepgram ---

  ipcMain.handle('fetch-deepgram-models', async () => {
    const models = await appState.deepgramService.fetchModels(appState.deepgramApiKey);
    appState.availableModels = models;
    return models;
  });

  ipcMain.handle('fetch-deepgram-balance', async () => {
    const balances = await appState.deepgramService.fetchBalance(appState.deepgramApiKey);
    appState.deepgramBalance = balances;
    return balances;
  });

  // --- Groq ---

  ipcMain.handle('fetch-groq-models', async () => {
    const models = await appState.groqService.fetchModels(appState.groqApiKey);
    appState.availableGroqModels = models;
    return models;
  });

  ipcMain.handle('get-groq-rate-limits', () => {
    return appState.groqService.getRateLimitInfo();
  });

  // --- Audio (from overlay renderer) ---

  ipcMain.on('audio-data', (_event, buffer) => {
    appState.audioCapture.handleAudioData(Buffer.from(buffer));
  });

  ipcMain.on('audio-capture-ready', () => {
    console.log('[IPC] Audio capture ready in renderer');
  });
}

module.exports = { registerIpcHandlers };
