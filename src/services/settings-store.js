const Store = require('electron-store');
const config = require('../../config');

const store = new Store({
  defaults: {
    // Deepgram settings
    deepgramApiKey: config.deepgram.apiKey,
    selectedModel: config.deepgram.defaultModel,
    selectedLanguage: config.deepgram.defaultLanguage,

    // Groq settings
    groqApiKey: '',
    selectedGroqModel: '',

    // Correction & feature toggles
    correctionModeEnabled: false,
    grammarCorrectionEnabled: false,
    codeMixEnabled: false,
    selectedCodeMix: '',
    targetLanguageEnabled: false,
    selectedTargetLanguage: 'English',

    // Hotkey
    selectedHotkey: 'right_alt'
  }
});

module.exports = store;
