const { uIOhook, UiohookKey } = require('uiohook-napi');
const EventEmitter = require('events');

// Hotkey options — maps to Swift's HotkeyOption enum
// Swift used macOS keyCodes (61, 58, 54, 55, 63)
// uiohook-napi uses cross-platform keycodes
const HOTKEY_OPTIONS = {
  right_alt:   { label: 'Right Alt',   keycode: UiohookKey.AltRight },
  left_alt:    { label: 'Left Alt',    keycode: UiohookKey.Alt },
  right_ctrl:  { label: 'Right Ctrl',  keycode: UiohookKey.CtrlRight },
  left_ctrl:   { label: 'Left Ctrl',   keycode: UiohookKey.Ctrl },
  f13:         { label: 'F13',         keycode: UiohookKey.F13 }
};

class HotkeyManager extends EventEmitter {
  constructor() {
    super();
    this.selectedHotkey = 'right_alt';
    this.triggerKeyIsDown = false;
    this.started = false;
  }

  // Set which hotkey to listen for (called when settings change)
  setHotkey(hotkeyId) {
    this.selectedHotkey = hotkeyId;
    this.triggerKeyIsDown = false; // Reset state on hotkey change
  }

  // Start listening for global keyboard events
  // mirrors Swift HotkeyManager.startListening()
  startListening() {
    if (this.started) return;

    uIOhook.on('keydown', (event) => {
      const hotkey = HOTKEY_OPTIONS[this.selectedHotkey];
      if (!hotkey) return;

      if (event.keycode === hotkey.keycode && !this.triggerKeyIsDown) {
        this.triggerKeyIsDown = true;
        this.emit('start-recording');
      }
    });

    uIOhook.on('keyup', (event) => {
      const hotkey = HOTKEY_OPTIONS[this.selectedHotkey];
      if (!hotkey) return;

      if (event.keycode === hotkey.keycode && this.triggerKeyIsDown) {
        this.triggerKeyIsDown = false;
        this.emit('stop-recording');
      }
    });

    try {
      uIOhook.start();
      this.started = true;
      console.log('[HotkeyManager] Listening for global keyboard events');
    } catch (err) {
      console.warn('[HotkeyManager] Could not start — grant Accessibility permission and restart.');
      console.warn('[HotkeyManager] Error:', err.message);
    }
  }

  stop() {
    if (this.started) {
      uIOhook.stop();
      this.started = false;
    }
  }
}

// Export both the class and the hotkey options list (for settings UI)
module.exports = { HotkeyManager, HOTKEY_OPTIONS };
