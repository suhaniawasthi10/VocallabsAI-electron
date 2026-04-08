// System tray setup — mirrors Swift's MenuBarController
// Swift used NSStatusBar + NSStatusItem; Electron uses Tray

const { Tray, Menu, nativeImage } = require('electron');

let tray = null;

function createTray(onSettingsClick, onQuitClick) {
  // Create a 16x16 tray icon using raw pixel data
  // (mirrors Swift's SF Symbol "mic.fill" in the menu bar)
  const icon = createTrayIcon(false);
  tray = new Tray(icon);

  tray.setToolTip('VocalFlow — Voice to Text');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Settings', click: onSettingsClick },
    { type: 'separator' },
    { label: 'Quit', click: onQuitClick }
  ]);

  tray.setContextMenu(contextMenu);

  // On Windows/Linux, left-click opens settings (like macOS menu bar click)
  tray.on('click', onSettingsClick);

  return tray;
}

// Update tray icon based on recording state
// (mirrors Swift's MenuBarController observing recordingState)
function updateTrayIcon(isRecording) {
  if (!tray) return;
  const icon = createTrayIcon(isRecording);
  tray.setImage(icon);
  tray.setToolTip(isRecording ? 'VocalFlow — Recording...' : 'VocalFlow — Voice to Text');
}

// Create a 16x16 mic icon using raw RGBA pixel data
// macOS doesn't support SVG in nativeImage, so we draw pixels directly
function createTrayIcon(isRecording) {
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4, 0); // RGBA, all transparent

  const r = isRecording ? 255 : 255;
  const g = isRecording ? 59 : 255;
  const b = isRecording ? 48 : 255;
  const a = 255;

  // Draw a simple mic shape using pixel coordinates
  // Mic body (rectangle with rounded feel): columns 6-9, rows 2-8
  for (let y = 2; y <= 8; y++) {
    for (let x = 6; x <= 9; x++) {
      setPixel(buffer, size, x, y, r, g, b, a);
    }
  }

  // Mic curve (arc below body): row 9-10
  for (let x = 5; x <= 10; x++) {
    setPixel(buffer, size, x, 9, r, g, b, a);
  }
  for (let x = 6; x <= 9; x++) {
    setPixel(buffer, size, x, 10, r, g, b, a);
  }

  // Stem: column 7-8, rows 11-12
  for (let y = 11; y <= 12; y++) {
    setPixel(buffer, size, 7, y, r, g, b, a);
    setPixel(buffer, size, 8, y, r, g, b, a);
  }

  // Base: columns 5-10, row 13
  for (let x = 5; x <= 10; x++) {
    setPixel(buffer, size, x, 13, r, g, b, a);
  }

  const img = nativeImage.createFromBuffer(buffer, { width: size, height: size });

  // On macOS, set as template image so it adapts to dark/light menu bar
  if (process.platform === 'darwin' && !isRecording) {
    img.setTemplateImage(true);
  }

  return img;
}

function setPixel(buffer, size, x, y, r, g, b, a) {
  const offset = (y * size + x) * 4;
  buffer[offset] = r;
  buffer[offset + 1] = g;
  buffer[offset + 2] = b;
  buffer[offset + 3] = a;
}

module.exports = { createTray, updateTrayIcon };
