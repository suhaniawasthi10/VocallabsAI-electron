// VocalFlow Configuration
// Hardcode your Deepgram API key here before running the app.
// Get a free key at: https://console.deepgram.com/signup

module.exports = {
  deepgram: {
    apiKey: '6c6a31d94ed0594db86993ba3b6643c5561bac0e',
    defaultModel: 'nova-3-general',
    defaultLanguage: 'en-US',
    wsUrl: 'wss://api.deepgram.com/v1/listen',
    apiBaseUrl: 'https://api.deepgram.com/v1'
  },
  groq: {
    apiBaseUrl: 'https://api.groq.com/openai/v1'
  }
};
