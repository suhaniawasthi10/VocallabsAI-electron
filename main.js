// main.js — Electron main process entry point
// Mirrors Swift's main.swift + AppDelegate.applicationDidFinishLaunching()
//
// Orchestrates: tray, settings window, overlay window, hotkey → recording flow

const { app, BrowserWindow, screen } = require('electron');
const path = require('path');
const { AppState, RecordingState } = require('./src/app-state');
const { createTray, updateTrayIcon } = require('./src/tray');
const { HotkeyManager } = require('./src/services/hotkey-manager');
const { registerIpcHandlers } = require('./src/ipc-handlers');
const textInjector = require('./src/services/text-injector');
const audioMuter = require('./src/services/audio-muter');

// --- Global references ---
let appState;
let hotkeyManager;
let settingsWindow = null;
let overlayWindow = null;

// --- App Lifecycle (mirrors AppDelegate) ---

app.whenReady().then(() => {
  // Hide dock icon on macOS (matches Swift's LSUIElement = true in Info.plist)
  if (process.platform === 'darwin') {
    app.dock.hide();
  }

  // Initialize state (mirrors AppDelegate.applicationDidFinishLaunching)
  appState = new AppState();
  registerIpcHandlers(appState);

  // Create system tray (mirrors MenuBarController init)
  createTray(
    () => openSettingsWindow(),
    () => app.quit()
  );

  // Create overlay window (hidden initially)
  createOverlayWindow();

  // Setup hotkey manager (mirrors PermissionsManager + HotkeyManager init)
  hotkeyManager = new HotkeyManager();
  hotkeyManager.setHotkey(appState.selectedHotkey);

  // Listen for hotkey setting changes
  appState.on('setting-changed', (key, value) => {
    if (key === 'selectedHotkey') {
      hotkeyManager.setHotkey(value);
    }
  });

  // --- Recording Flow (mirrors HotkeyManager.startRecording / stopRecordingAndTranscribe) ---

  hotkeyManager.on('start-recording', () => {
    if (appState.recordingState !== RecordingState.IDLE) return;

    appState.setRecordingState(RecordingState.RECORDING);
    updateTrayIcon(true);

    // Connect Deepgram WebSocket early (same as Swift)
    appState.deepgramService.connect(
      appState.deepgramApiKey,
      appState.selectedModel,
      appState.selectedLanguage
    );

    // Show overlay
    if (overlayWindow) {
      overlayWindow.showInactive();
    }

    // Mute system audio after a short delay (same 150ms as Swift)
    setTimeout(async () => {
      await audioMuter.mute();

      // Tell overlay renderer to start capturing audio
      appState.audioCapture.start();
      if (overlayWindow) {
        overlayWindow.webContents.send('start-capture');
      }

      // Forward audio buffers to Deepgram
      appState.audioCapture.on('audio-data', (buffer) => {
        appState.deepgramService.sendAudio(buffer);
      });
    }, 150);
  });

  hotkeyManager.on('stop-recording', async () => {
    if (appState.recordingState !== RecordingState.RECORDING) return;

    appState.setRecordingState(RecordingState.TRANSCRIBING);
    updateTrayIcon(false);

    // Stop audio capture
    appState.audioCapture.stop();
    appState.audioCapture.removeAllListeners('audio-data');
    if (overlayWindow) {
      overlayWindow.webContents.send('stop-capture');
      overlayWindow.hide();
    }

    // Unmute system audio
    await audioMuter.unmute();

    // Get final transcript from Deepgram (mirrors Swift closeStream completion handler)
    const finalTranscript = await appState.deepgramService.closeStream();

    if (!finalTranscript) {
      appState.setRecordingState(RecordingState.IDLE);
      return;
    }

    // Groq post-processing (mirrors Swift's hasGroqConfig + options.hasAnyStep check)
    const hasGroqConfig = appState.groqApiKey && appState.selectedGroqModel;
    const options = appState.getGroqOptions();

    let textToInject = finalTranscript;

    if (hasGroqConfig && options.hasAnyStep) {
      textToInject = await appState.groqService.processText(
        finalTranscript,
        options,
        appState.groqApiKey,
        appState.selectedGroqModel
      );
      // Update rate limit info (NEW FEATURE)
      appState.groqRateLimits = appState.groqService.getRateLimitInfo();
    }

    // Inject text at cursor (mirrors Swift textInjector.inject)
    appState.lastTranscript = textToInject;
    textInjector.inject(textToInject);
    appState.setRecordingState(RecordingState.IDLE);
  });

  // Start listening for hotkey
  hotkeyManager.startListening();
  console.log('[VocalFlow] App ready — listening for hotkey');
});

// --- Window Management ---

function openSettingsWindow() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 500,
    height: 720,
    resizable: false,
    title: 'VocalFlow Settings',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'settings.html'));

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

function createOverlayWindow() {
  // Frameless, transparent, always-on-top, click-through
  // (mirrors Swift RecordingOverlayController)
  overlayWindow = new BrowserWindow({
    width: 160,
    height: 60,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  overlayWindow.loadFile(path.join(__dirname, 'renderer', 'overlay.html'));

  // Make click-through (mirrors Swift's ignoresMouseEvents = true)
  overlayWindow.setIgnoreMouseEvents(true);

  // Position at bottom-center of primary display
  // (mirrors Swift's screenFrame.midX, screenFrame.minY + 40)
  const display = screen.getPrimaryDisplay();
  const { width: screenW, height: screenH } = display.workAreaSize;
  overlayWindow.setPosition(
    Math.round(screenW / 2 - 80),
    screenH - 80
  );
}

// --- App Lifecycle ---

app.on('window-all-closed', () => {
  // Don't quit when settings window closes — tray app stays running
  // On Windows, the default behavior is to quit, so we prevent that
});

app.on('before-quit', () => {
  if (hotkeyManager) hotkeyManager.stop();
});
