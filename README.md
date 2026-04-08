# VocalFlow (Electron)

A cross-platform voice-to-text dictation app. Hold a hotkey, speak, release — your speech is transcribed and pasted at the cursor position in any application.

Built with Electron, ported from the original macOS Swift application.

## Features

- **Hold-to-record dictation** — hold a configurable hotkey, speak, release to transcribe
- **Real-time streaming** — audio streams to Deepgram via WebSocket for fast speech-to-text
- **Groq LLM post-processing** — optional spelling correction, grammar correction, code-mix transliteration, and translation
- **16 code-mix styles** — Hinglish, Tanglish, Spanglish, Franglais, and more
- **20+ translation languages** — English, Hindi, Spanish, French, Japanese, etc.
- **System tray app** — runs quietly in the background with no taskbar/dock window
- **Deepgram balance display** — view your remaining Deepgram credits in settings
- **Groq usage display** — view rate limit info after API calls
- **Cross-platform** — works on Windows, macOS, and Linux

## Prerequisites

- [Node.js](https://nodejs.org/) version 18 or higher
- npm (comes with Node.js)
- A [Deepgram API key](https://console.deepgram.com/signup) (free tier available)
- A [Groq API key](https://console.groq.com/) (optional, for LLM features)

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd vocalflow
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure your Deepgram API key — open `config.js` and replace the placeholder:
   ```js
   apiKey: 'YOUR_DEEPGRAM_API_KEY_HERE'  // ← paste your key here
   ```

4. Run the app:
   ```bash
   npm start
   ```

## Configuration

### Deepgram API Key (Required)

The Deepgram API key is hardcoded in `config.js`. Edit this file before running the app:

```js
module.exports = {
  deepgram: {
    apiKey: 'your-deepgram-api-key-here',
    ...
  }
};
```

### Groq API Key (Optional)

Enter your Groq API key in the Settings window (right-click tray icon → Settings). This enables:
- Spelling correction
- Grammar correction
- Code-mix transliteration (e.g., Hinglish, Tanglish)
- Translation to 20+ languages

## Usage

1. **Start the app** — it appears as a microphone icon in the system tray
2. **Open Settings** — right-click the tray icon → Settings
3. **Configure** — select your preferred model, language, and hotkey
4. **Dictate** — hold the hotkey (default: Right Alt), speak, release
5. **Text appears** — the transcription is automatically pasted at your cursor

### Hotkey Options

| Key | Description |
|-----|-------------|
| Right Alt | Default trigger key |
| Left Alt | Alternative |
| Right Ctrl | Alternative |
| Left Ctrl | Alternative |
| F13 | For keyboards with extended function keys |

## Project Structure

```
vocalflow/
├── main.js                          # Electron main process — app lifecycle + recording flow
├── preload.js                       # Security bridge — exposes IPC to renderer
├── config.js                        # Hardcoded API keys and defaults
├── package.json                     # Dependencies and build config
├── src/
│   ├── app-state.js                 # Central state manager (EventEmitter)
│   ├── tray.js                      # System tray icon and menu
│   ├── ipc-handlers.js              # IPC message handlers
│   └── services/
│       ├── deepgram-service.js      # Deepgram WebSocket streaming + REST APIs
│       ├── groq-service.js          # Groq LLM chat completions
│       ├── audio-capture.js         # Audio buffer coordination
│       ├── hotkey-manager.js        # Global hotkey detection
│       ├── text-injector.js         # Clipboard paste simulation
│       ├── audio-muter.js           # System volume mute/unmute
│       └── settings-store.js        # Persistent settings (JSON)
└── renderer/
    ├── settings.html/css/js         # Settings window UI
    ├── overlay.html/css/js          # Recording overlay with waveform
    └── audio-worklet.js             # Microphone capture + PCM conversion
```

## How It Works

1. **Hotkey pressed** → Deepgram WebSocket connects, microphone starts capturing
2. **Audio streams** → captured at 48kHz, downsampled to 16kHz mono Int16 PCM, sent to Deepgram
3. **Hotkey released** → audio stops, Deepgram returns final transcript
4. **Groq processing** (if enabled) → transcript sent to Groq LLM for corrections/translation
5. **Text injected** → result is pasted at cursor via clipboard + simulated Ctrl+V/Cmd+V

## Building for Distribution

```bash
# Build for current platform
npm run build

# Build specifically for Windows
npm run build:win

# Build specifically for macOS
npm run build:mac
```

## Troubleshooting

- **Microphone not working** — ensure the app has microphone permission in system settings
- **Hotkey not detected** — on macOS, grant Accessibility permission; on Windows, try running as administrator
- **Models not loading** — verify your API key is correct in `config.js`
- **Text not pasting** — on macOS, grant Accessibility permission for keyboard simulation

## License

See the LICENSE file in the root directory.
