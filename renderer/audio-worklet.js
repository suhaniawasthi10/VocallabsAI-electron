// AudioWorkletProcessor — runs in the audio thread
// Replaces Swift's AVAudioEngine + AVAudioConverter
//
// Swift did: capture at hardware native rate → AVAudioConverter → 16kHz mono Int16
// We do:    capture at browser rate (48kHz) → downsample → Float32 to Int16

class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetSampleRate = 16000;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;

    // Take first channel (mono) — same as Swift's channels: 1
    const channelData = input[0];

    // Downsample from browser sample rate (usually 48000) to 16000
    // Swift used AVAudioConverter; we use linear interpolation
    const ratio = sampleRate / this.targetSampleRate;
    const outputLength = Math.floor(channelData.length / ratio);
    const int16Buffer = new Int16Array(outputLength);

    for (let i = 0; i < outputLength; i++) {
      // Linear interpolation between source samples
      const srcIndex = i * ratio;
      const srcFloor = Math.floor(srcIndex);
      const srcCeil = Math.min(srcFloor + 1, channelData.length - 1);
      const fraction = srcIndex - srcFloor;

      const sample = channelData[srcFloor] * (1 - fraction) + channelData[srcCeil] * fraction;

      // Convert Float32 [-1.0, 1.0] to Int16 [-32768, 32767]
      // Same as Swift's pcmFormatInt16
      int16Buffer[i] = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
    }

    // Send PCM buffer to main thread
    this.port.postMessage(int16Buffer.buffer, [int16Buffer.buffer]);

    return true; // Keep processor alive
  }
}

registerProcessor('pcm-processor', PCMProcessor);
