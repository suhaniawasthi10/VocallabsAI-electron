const { clipboard } = require('electron');
const { exec } = require('child_process');

// Mirrors Swift TextInjector.inject(text:)
// Flow: save clipboard → write text → simulate paste → restore clipboard

function inject(text) {
  // 1. Save current clipboard content
  const savedClipboard = clipboard.readText();

  // 2. Clear and write transcript to clipboard (clear first for reliability)
  clipboard.clear();
  clipboard.writeText(text);

  // 3. Wait 200ms for clipboard propagation (increased from 50ms for reliability)
  setTimeout(() => {
    // 4. Verify clipboard has our text before pasting
    const verify = clipboard.readText();
    if (verify !== text) {
      // Retry write if clipboard didn't take
      clipboard.clear();
      clipboard.writeText(text);
    }

    // 5. Simulate Ctrl+V (Windows/Linux) or Cmd+V (macOS)
    simulatePaste(() => {
      // 6. Restore original clipboard after paste completes (600ms delay)
      setTimeout(() => {
        clipboard.writeText(savedClipboard || '');
      }, 600);
    });
  }, 200);
}

function simulatePaste(callback) {
  if (process.platform === 'darwin') {
    // macOS: use AppleScript to simulate Cmd+V
    exec(
      `osascript -e 'tell application "System Events" to keystroke "v" using command down'`,
      () => { if (callback) callback(); }
    );
  } else if (process.platform === 'win32') {
    // Windows: use PowerShell to simulate Ctrl+V
    exec(
      `powershell -command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^v')"`,
      () => { if (callback) callback(); }
    );
  } else {
    // Linux: use xdotool
    exec('xdotool key ctrl+v', () => { if (callback) callback(); });
  }
}

module.exports = { inject };
