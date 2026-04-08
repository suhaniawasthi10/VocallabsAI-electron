// Overlay logic — handles waveform display + audio capture
// Combines Swift's RecordingOverlayController (show/hide) with AudioEngine (mic capture)

let audioContext = null;
let mediaStream = null;
let workletNode = null;

const overlay = document.getElementById('overlay');

// --- Show/Hide overlay (mirrors Swift RecordingOverlayController.show/hide) ---

window.api.onStartCapture(async () => {
  // Play start chime (mirrors Swift: NSSound(named: "Tink")?.play())
  playChime(800, 0.12);

  // Show waveform
  overlay.classList.remove('hidden');
  overlay.classList.add('visible');

  // Start audio capture
  await startAudioCapture();
});

window.api.onStopCapture(() => {
  // Hide waveform
  overlay.classList.remove('visible');
  overlay.classList.add('hidden');

  // Stop audio capture
  stopAudioCapture();

  // Play stop chime (slightly lower pitch to distinguish from start)
  playChime(600, 0.12);
});

// --- Audio Capture ---
// Replaces Swift AudioEngine.startCapture()
// Swift: AVAudioEngine → tap on inputNode → AVAudioConverter → callback(buffer)
// JS:    getUserMedia → AudioWorklet → PCMProcessor → IPC to main

async function startAudioCapture() {
  try {
    // Request microphone access
    // (mirrors Swift PermissionsManager.requestMicrophoneAccess)
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        sampleRate: 48000
      }
    });

    // Create AudioContext (mirrors Swift AVAudioEngine())
    audioContext = new AudioContext({ sampleRate: 48000 });

    // Load our PCM processor worklet (mirrors Swift's inputNode.installTap)
    await audioContext.audioWorklet.addModule('audio-worklet.js');

    // Connect: microphone → worklet processor
    const source = audioContext.createMediaStreamSource(mediaStream);
    workletNode = new AudioWorkletNode(audioContext, 'pcm-processor');

    // Receive PCM buffers from worklet and send to main process
    // (mirrors Swift's callback: (AVAudioPCMBuffer, AVAudioFormat) -> Void)
    workletNode.port.onmessage = (event) => {
      const pcmBuffer = event.data;
      window.api.sendAudioData(pcmBuffer);
    };

    source.connect(workletNode);
    workletNode.connect(audioContext.destination);

    window.api.notifyAudioReady();
    console.log('[Overlay] Audio capture started');
  } catch (err) {
    console.error('[Overlay] Failed to start audio capture:', err);
  }
}

// Mirrors Swift AudioEngine.stopCapture()
// Swift: removeTap(onBus: 0) → engine.stop() → engine = nil
function stopAudioCapture() {
  if (workletNode) {
    workletNode.disconnect();
    workletNode = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
  console.log('[Overlay] Audio capture stopped');
}

// --- Chime Sound ---
// Replaces Swift's NSSound(named: "Tink")?.play()
// Generates a short beep tone using Web Audio API (no sound files needed)

function playChime(frequency, duration) {
  try {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gainNode.gain.value = 0.3;

    // Quick fade-out to avoid click
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);

    // Clean up
    oscillator.onended = () => ctx.close();
  } catch {
    // Chime is non-critical — ignore errors
  }
}
