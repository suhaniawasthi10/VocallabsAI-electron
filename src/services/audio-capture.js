// Audio capture coordination for main process
// The actual microphone capture happens in the renderer (overlay window)
// using Web Audio API + AudioWorklet, then PCM buffers are sent here via IPC.
//
// Swift used AVAudioEngine with a tap on inputNode, converted to 16kHz mono Int16.
// We replicate this using Web Audio API's AudioWorkletProcessor in the renderer.

const EventEmitter = require('events');

class AudioCapture extends EventEmitter {
  constructor() {
    super();
    this.isCapturing = false;
  }

  start() {
    this.isCapturing = true;
    console.log('[AudioCapture] Capture started — waiting for PCM buffers from renderer');
  }

  // Called when renderer sends a PCM audio buffer via IPC
  handleAudioData(buffer) {
    if (!this.isCapturing) return;
    this.emit('audio-data', buffer);
  }

  stop() {
    this.isCapturing = false;
    console.log('[AudioCapture] Capture stopped');
  }
}

module.exports = AudioCapture;
