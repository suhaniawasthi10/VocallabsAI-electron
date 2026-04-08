// Central state manager — mirrors Swift's AppState (ObservableObject)
// Swift used @Published properties + Combine; we use EventEmitter + settings store

const EventEmitter = require('events');
const store = require('./services/settings-store');
const DeepgramService = require('./services/deepgram-service');
const GroqService = require('./services/groq-service');
const AudioCapture = require('./services/audio-capture');

// Recording states — mirrors Swift's RecordingState enum
const RecordingState = {
  IDLE: 'idle',
  RECORDING: 'recording',
  TRANSCRIBING: 'transcribing',
  ERROR: 'error'
};

class AppState extends EventEmitter {
  constructor() {
    super();

    // Services (mirrors Swift's service instances in AppState)
    this.deepgramService = new DeepgramService();
    this.groqService = new GroqService();
    this.audioCapture = new AudioCapture();

    // State
    this.recordingState = RecordingState.IDLE;
    this.lastTranscript = '';
    this.availableModels = [];
    this.availableGroqModels = [];

    // Deepgram balance (NEW FEATURE)
    this.deepgramBalance = null;
    // Groq rate limits (NEW FEATURE)
    this.groqRateLimits = null;
  }

  // --- Getters that read from persistent store ---

  get deepgramApiKey() { return store.get('deepgramApiKey'); }
  get selectedModel() { return store.get('selectedModel'); }
  get selectedLanguage() { return store.get('selectedLanguage'); }
  get groqApiKey() { return store.get('groqApiKey'); }
  get selectedGroqModel() { return store.get('selectedGroqModel'); }
  get correctionModeEnabled() { return store.get('correctionModeEnabled'); }
  get grammarCorrectionEnabled() { return store.get('grammarCorrectionEnabled'); }
  get codeMixEnabled() { return store.get('codeMixEnabled'); }
  get selectedCodeMix() { return store.get('selectedCodeMix'); }
  get targetLanguageEnabled() { return store.get('targetLanguageEnabled'); }
  get selectedTargetLanguage() { return store.get('selectedTargetLanguage'); }
  get selectedHotkey() { return store.get('selectedHotkey'); }

  // --- Setters that persist to store (mirrors Swift's didSet -> UserDefaults) ---

  setSetting(key, value) {
    store.set(key, value);
    this.emit('setting-changed', key, value);
  }

  // --- State changes ---

  setRecordingState(state) {
    this.recordingState = state;
    this.emit('recording-state-changed', state);
  }

  // Build GroqProcessingOptions — mirrors Swift's GroqProcessingOptions struct
  getGroqOptions() {
    const codeMix = (this.codeMixEnabled && this.selectedCodeMix)
      ? this.selectedCodeMix : null;
    const targetLanguage = (this.targetLanguageEnabled && this.selectedTargetLanguage)
      ? this.selectedTargetLanguage : null;

    return {
      codeMix,
      fixSpelling: this.correctionModeEnabled,
      fixGrammar: this.grammarCorrectionEnabled,
      targetLanguage,
      get hasAnyStep() {
        return this.codeMix || this.fixSpelling || this.fixGrammar || this.targetLanguage;
      }
    };
  }
}

module.exports = { AppState, RecordingState };
