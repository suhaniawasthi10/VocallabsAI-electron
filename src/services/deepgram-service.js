const WebSocket = require('ws');
const config = require('../../config');

class DeepgramService {
  constructor() {
    this.ws = null;
    this.accumulatedTranscript = '';
    this.isWaitingForFinal = false;
    this.finalResolve = null;
    this.timeoutHandle = null;
  }

  // --- WebSocket Streaming (mirrors Swift DeepgramService.connect) ---

  connect(apiKey, model, language) {
    this.accumulatedTranscript = '';
    this.isWaitingForFinal = false;
    this.finalResolve = null;

    if (!apiKey) return;

    // Build WebSocket URL with query params — same as Swift's URLComponents
    const params = new URLSearchParams({
      encoding: 'linear16',
      sample_rate: '16000',
      channels: '1',
      model: model,
      language: language,
      punctuate: 'true',
      interim_results: 'true'
    });

    const url = `${config.deepgram.wsUrl}?${params.toString()}`;

    this.ws = new WebSocket(url, {
      headers: { Authorization: `Token ${apiKey}` }
    });

    this.ws.on('open', () => {
      console.log('[Deepgram] WebSocket connected');
    });

    this.ws.on('message', (data) => {
      this.handleMessage(data.toString());
    });

    this.ws.on('close', () => {
      console.log('[Deepgram] WebSocket closed');
      if (this.isWaitingForFinal) {
        this.deliverAndDisconnect();
      }
    });

    this.ws.on('error', (err) => {
      console.error('[Deepgram] WebSocket error:', err.message);
      if (this.isWaitingForFinal) {
        this.deliverAndDisconnect();
      }
    });
  }

  // Send raw PCM audio buffer — mirrors Swift sendAudioBuffer()
  sendAudio(buffer) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(buffer);
    }
  }

  // Close stream and get final transcript — mirrors Swift closeStream()
  closeStream() {
    return new Promise((resolve) => {
      this.finalResolve = resolve;
      this.isWaitingForFinal = true;

      // Send empty buffer — Deepgram's signal to flush and finalize
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(Buffer.alloc(0), (err) => {
          if (err) this.deliverAndDisconnect();
        });
      } else {
        this.deliverAndDisconnect();
        return;
      }

      // Safety timeout: deliver what we have after 3 seconds (same as Swift)
      this.timeoutHandle = setTimeout(() => {
        if (this.isWaitingForFinal) {
          this.deliverAndDisconnect();
        }
      }, 3000);
    });
  }

  // --- Message Handling (mirrors Swift handleMessage) ---

  handleMessage(json) {
    let response;
    try {
      response = JSON.parse(json);
    } catch {
      return;
    }

    const transcript = response.channel?.alternatives?.[0]?.transcript || '';

    // Accumulate final transcripts (same logic as Swift)
    if (response.is_final === true && transcript) {
      if (this.accumulatedTranscript) {
        this.accumulatedTranscript += ' ';
      }
      this.accumulatedTranscript += transcript;
    }

    // speech_final means Deepgram received our close signal and is done
    if (this.isWaitingForFinal && response.is_final === true && response.speech_final === true) {
      clearTimeout(this.timeoutHandle);
      this.deliverAndDisconnect();
    }
  }

  deliverAndDisconnect() {
    if (!this.isWaitingForFinal) return;
    this.isWaitingForFinal = false;

    const transcript = this.accumulatedTranscript;
    const resolve = this.finalResolve;
    this.finalResolve = null;

    if (resolve) resolve(transcript);
    this.disconnect();
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  // --- REST: Fetch Models (mirrors Swift fetchModels) ---

  async fetchModels(apiKey) {
    if (!apiKey) return [];

    try {
      const response = await fetch(`${config.deepgram.apiBaseUrl}/models`, {
        headers: { Authorization: `Token ${apiKey}` }
      });
      const root = await response.json();

      // Group by canonical_name, collect languages, filter streaming-capable
      const streamingSupport = {};
      const displayNames = {};
      const languageMap = {};

      for (const m of root.stt || []) {
        const canonical = m.canonical_name;
        if (!canonical) continue;

        streamingSupport[canonical] = streamingSupport[canonical] || m.streaming || false;
        if (!displayNames[canonical]) displayNames[canonical] = m.name;

        const existing = languageMap[canonical] || [];
        const newLangs = (m.languages || []).filter((l) => !existing.includes(l));
        languageMap[canonical] = [...existing, ...newLangs];
      }

      // Build model list — only streaming models, inject "multi" for nova families
      const models = Object.entries(streamingSupport)
        .filter(([, isStreaming]) => isStreaming)
        .map(([canonical]) => {
          const langs = (languageMap[canonical] || []).sort();
          if (canonical.startsWith('nova-2') || canonical.startsWith('nova-3')) {
            langs.push('multi');
          }
          return {
            canonicalName: canonical,
            displayName: displayNames[canonical] || canonical,
            languages: langs
          };
        })
        .sort((a, b) => a.canonicalName.localeCompare(b.canonicalName));

      return models;
    } catch (err) {
      console.error('[Deepgram] Failed to fetch models:', err.message);
      return [];
    }
  }

  // --- REST: Fetch Balance (NEW FEATURE) ---

  async fetchBalance(apiKey) {
    if (!apiKey) return null;

    try {
      // Step 1: Get project ID
      const projectsRes = await fetch(`${config.deepgram.apiBaseUrl}/projects`, {
        headers: { Authorization: `Token ${apiKey}` }
      });
      const projectsData = await projectsRes.json();
      const projectId = projectsData.projects?.[0]?.project_id;

      if (!projectId) return null;

      // Step 2: Get balance for that project
      const balanceRes = await fetch(
        `${config.deepgram.apiBaseUrl}/projects/${projectId}/balances`,
        { headers: { Authorization: `Token ${apiKey}` } }
      );
      const balanceData = await balanceRes.json();

      return balanceData.balances || [];
    } catch (err) {
      console.error('[Deepgram] Failed to fetch balance:', err.message);
      return null;
    }
  }
}

module.exports = DeepgramService;
