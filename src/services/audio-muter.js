// Mirrors Swift SystemAudioMuter — mutes/unmutes system audio during recording
// Uses the 'loudness' npm package for cross-platform volume control
// (replaces Swift's CoreAudio AudioObjectPropertyAddress)

let loudness;

try {
  loudness = require('loudness');
} catch {
  console.warn('[AudioMuter] loudness package not available — muting disabled');
  loudness = null;
}

let wasMuted = false;

async function mute() {
  if (!loudness) return;
  try {
    // Save current mute state so we can restore it (not just force-unmute)
    wasMuted = await loudness.getMuted();
    await loudness.setMuted(true);
    console.log('[AudioMuter] System audio muted');
  } catch (err) {
    console.warn('[AudioMuter] Failed to mute:', err.message);
  }
}

async function unmute() {
  if (!loudness) return;
  try {
    // Only unmute if it wasn't muted before recording
    if (!wasMuted) {
      await loudness.setMuted(false);
    }
    console.log('[AudioMuter] System audio restored');
  } catch (err) {
    console.warn('[AudioMuter] Failed to unmute:', err.message);
  }
}

module.exports = { mute, unmute };
