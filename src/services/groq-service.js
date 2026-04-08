const config = require('../../config');

// Same 16 code-mix styles as Swift's codeMixStyles set
const CODE_MIX_STYLES = new Set([
  'Hinglish', 'Tanglish', 'Benglish', 'Kanglish', 'Tenglish',
  'Minglish', 'Punglish', 'Spanglish', 'Franglais', 'Portuñol',
  'Chinglish', 'Japlish', 'Konglish', 'Arabizi', 'Sheng', 'Camfranglais'
]);

class GroqService {
  constructor() {
    // Store latest rate limit info from API responses (NEW FEATURE)
    this.rateLimitInfo = null;
  }

  // --- Fetch Models (mirrors Swift GroqService.fetchModels) ---

  async fetchModels(apiKey) {
    if (!apiKey) return [];

    try {
      const response = await fetch(`${config.groq.apiBaseUrl}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` }
      });
      const root = await response.json();

      return (root.data || [])
        .filter((m) => m.object === 'model')
        .map((m) => ({ id: m.id, displayName: m.id }))
        .sort((a, b) => a.id.localeCompare(b.id));
    } catch (err) {
      console.error('[Groq] Failed to fetch models:', err.message);
      return [];
    }
  }

  // --- Process Text (mirrors Swift GroqService.processText exactly) ---

  async processText(text, options, apiKey, model) {
    if (!apiKey || !model || !options.hasAnyStep) return text;

    // Build numbered instruction steps — same order as Swift
    const instructions = [];
    let stepNumber = 1;

    if (options.codeMix) {
      instructions.push(
        `${stepNumber}. The input is in ${options.codeMix}. Transliterate any non-Roman script (such as Devanagari, Tamil, etc.) to Roman script. Keep English words as-is. Do not translate — preserve the original meaning in mixed form.`
      );
      stepNumber++;
    }

    if (options.fixSpelling) {
      instructions.push(
        `${stepNumber}. Fix any spelling mistakes. Do not change meaning or structure.`
      );
      stepNumber++;
    }

    if (options.fixGrammar) {
      instructions.push(
        `${stepNumber}. Fix any grammar mistakes. Do not change meaning or add content.`
      );
      stepNumber++;
    }

    if (options.targetLanguage) {
      if (CODE_MIX_STYLES.has(options.targetLanguage)) {
        instructions.push(
          `${stepNumber}. Rewrite the text in ${options.targetLanguage} style: keep English words as-is, and transliterate any non-Roman script (such as Devanagari, Tamil, etc.) to Roman script. Do not translate — preserve the original meaning in mixed form.`
        );
      } else {
        instructions.push(
          `${stepNumber}. Translate the entire text to ${options.targetLanguage}. Every word must be in ${options.targetLanguage}.`
        );
      }
    }

    const systemPrompt =
      'Process the following text by applying these steps in order:\n' +
      instructions.join('\n') +
      '\nReturn only the final processed text with no explanation.';

    try {
      const response = await fetch(`${config.groq.apiBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: text }
          ],
          temperature: 0
        })
      });

      // Capture rate limit headers (NEW FEATURE — Groq has no balance API)
      this.rateLimitInfo = {
        remainingRequests: response.headers.get('x-ratelimit-remaining-requests'),
        limitRequests: response.headers.get('x-ratelimit-limit-requests'),
        remainingTokens: response.headers.get('x-ratelimit-remaining-tokens'),
        limitTokens: response.headers.get('x-ratelimit-limit-tokens')
      };

      const data = await response.json();
      const result = data.choices?.[0]?.message?.content;

      return result && result.trim() ? result.trim() : text;
    } catch (err) {
      console.error('[Groq] Failed to process text:', err.message);
      return text;
    }
  }

  // --- Get Rate Limit Info (NEW FEATURE) ---

  getRateLimitInfo() {
    return this.rateLimitInfo;
  }
}

module.exports = GroqService;
