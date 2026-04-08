// Settings window logic — mirrors Swift SettingsView's methods and onAppear
// All communication with main process goes through window.api (preload.js)

// --- Load settings on page open (mirrors Swift .onAppear) ---

window.addEventListener('DOMContentLoaded', async () => {
  const settings = await window.api.getSettings();

  // Populate API keys
  document.getElementById('deepgramApiKey').value = settings.deepgramApiKey || '';
  document.getElementById('groqApiKey').value = settings.groqApiKey || '';

  // Populate dropdowns
  document.getElementById('selectedHotkey').value = settings.selectedHotkey;

  // Populate toggles
  document.getElementById('correctionModeEnabled').checked = settings.correctionModeEnabled;
  document.getElementById('grammarCorrectionEnabled').checked = settings.grammarCorrectionEnabled;
  document.getElementById('codeMixEnabled').checked = settings.codeMixEnabled;
  document.getElementById('selectedCodeMix').value = settings.selectedCodeMix;
  document.getElementById('targetLanguageEnabled').checked = settings.targetLanguageEnabled;
  document.getElementById('selectedTargetLanguage').value = settings.selectedTargetLanguage;

  // Show/hide conditional fields (mirrors Swift's if appState.codeMixEnabled { ... })
  document.getElementById('codeMixField').style.display =
    settings.codeMixEnabled ? 'block' : 'none';
  document.getElementById('targetLanguageField').style.display =
    settings.targetLanguageEnabled ? 'block' : 'none';

  // If models were already fetched, populate them
  if (settings.availableModels && settings.availableModels.length > 0) {
    populateDeepgramModels(settings.availableModels, settings.selectedModel, settings.selectedLanguage);
  }
  if (settings.availableGroqModels && settings.availableGroqModels.length > 0) {
    populateGroqModels(settings.availableGroqModels, settings.selectedGroqModel);
  }

  // Auto-fetch models if key exists but models aren't loaded yet
  // (mirrors Swift onAppear: if models.isEmpty && !apiKey.isEmpty { fetchModels() })
  if (settings.deepgramApiKey && (!settings.availableModels || settings.availableModels.length === 0)) {
    fetchDeepgramModels();
  }
  if (settings.groqApiKey && (!settings.availableGroqModels || settings.availableGroqModels.length === 0)) {
    fetchGroqModels();
  }

  // Show balance if already fetched
  if (settings.deepgramBalance) {
    displayDeepgramBalance(settings.deepgramBalance);
  }
  if (settings.groqRateLimits) {
    displayGroqRateLimits(settings.groqRateLimits);
  }
});

// --- Save a single setting (mirrors Swift's didSet property observers) ---

async function saveSetting(key, value) {
  await window.api.saveSetting(key, value);
}

// --- API Key Save (mirrors Swift Save button actions) ---

async function saveDeepgramKey() {
  const key = document.getElementById('deepgramApiKey').value;
  await saveSetting('deepgramApiKey', key);
  showStatus('deepgramSaveStatus', 'Saved!');
}

async function saveGroqKey() {
  const key = document.getElementById('groqApiKey').value;
  await saveSetting('groqApiKey', key);
  showStatus('groqSaveStatus', 'Saved!');
}

function showStatus(elementId, message) {
  const el = document.getElementById(elementId);
  el.textContent = message;
  // Auto-clear after 2 seconds (same as Swift's DispatchQueue.main.asyncAfter 2s)
  setTimeout(() => { el.textContent = ''; }, 2000);
}

// --- Toggle visibility (mirrors Swift showAPIKey toggle) ---

function toggleVisibility(inputId) {
  const input = document.getElementById(inputId);
  const btn = input.parentElement.querySelector('.btn-toggle');
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = 'Hide';
  } else {
    input.type = 'password';
    btn.textContent = 'Show';
  }
}

// --- Fetch Deepgram Models (mirrors Swift fetchModels()) ---

async function fetchDeepgramModels() {
  const btn = document.getElementById('fetchDeepgramModelsBtn');
  const errorEl = document.getElementById('deepgramModelError');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';
  errorEl.textContent = '';

  const models = await window.api.fetchDeepgramModels();

  btn.disabled = false;
  btn.textContent = models.length > 0 ? 'Refresh' : 'Fetch Models';

  if (models.length === 0) {
    errorEl.textContent = 'Could not fetch models. Check your API key.';
    return;
  }

  const settings = await window.api.getSettings();
  populateDeepgramModels(models, settings.selectedModel, settings.selectedLanguage);
}

function populateDeepgramModels(models, selectedModel, selectedLanguage) {
  const modelSelect = document.getElementById('selectedModel');
  modelSelect.innerHTML = '';

  models.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.canonicalName;
    opt.textContent = m.canonicalName;
    modelSelect.appendChild(opt);
  });

  // Select current model or default to first
  if (models.find((m) => m.canonicalName === selectedModel)) {
    modelSelect.value = selectedModel;
  } else {
    modelSelect.value = models[0].canonicalName;
    saveSetting('selectedModel', models[0].canonicalName);
  }

  document.getElementById('deepgramModelField').style.display = 'block';

  // Populate languages for selected model
  updateLanguages(models, modelSelect.value, selectedLanguage);
}

// Mirrors Swift resetLanguageForCurrentModel()
function updateLanguages(models, selectedModelName, currentLanguage) {
  const model = models.find((m) => m.canonicalName === selectedModelName);
  const languages = model ? model.languages : [];
  const langSelect = document.getElementById('selectedLanguage');
  langSelect.innerHTML = '';

  languages.forEach((lang) => {
    const opt = document.createElement('option');
    opt.value = lang;
    opt.textContent = lang === 'multi' ? 'multi (Code-switching)' : lang;
    langSelect.appendChild(opt);
  });

  if (languages.includes(currentLanguage)) {
    langSelect.value = currentLanguage;
  } else if (languages.length > 0) {
    langSelect.value = languages[0];
    saveSetting('selectedLanguage', languages[0]);
  }

  document.getElementById('deepgramLanguageField').style.display =
    languages.length > 0 ? 'block' : 'none';
}

// Called when model dropdown changes (mirrors Swift onChange(of: selectedModel))
async function onModelChange() {
  const modelSelect = document.getElementById('selectedModel');
  await saveSetting('selectedModel', modelSelect.value);

  const settings = await window.api.getSettings();
  updateLanguages(settings.availableModels, modelSelect.value, settings.selectedLanguage);
}

// --- Fetch Groq Models (mirrors Swift fetchGroqModels()) ---

async function fetchGroqModels() {
  const btn = document.getElementById('fetchGroqModelsBtn');
  const errorEl = document.getElementById('groqModelError');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';
  errorEl.textContent = '';

  const models = await window.api.fetchGroqModels();

  btn.disabled = false;
  btn.textContent = models.length > 0 ? 'Refresh' : 'Fetch Models';

  if (models.length === 0) {
    errorEl.textContent = 'Could not fetch models. Check your Groq API key.';
    return;
  }

  const settings = await window.api.getSettings();
  populateGroqModels(models, settings.selectedGroqModel);
}

function populateGroqModels(models, selectedModel) {
  const select = document.getElementById('selectedGroqModel');
  select.innerHTML = '';

  models.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.displayName;
    select.appendChild(opt);
  });

  if (models.find((m) => m.id === selectedModel)) {
    select.value = selectedModel;
  } else {
    select.value = models[0].id;
    saveSetting('selectedGroqModel', models[0].id);
  }

  document.getElementById('groqModelField').style.display = 'block';
}

// --- Toggle handlers (mirrors Swift conditional UI) ---

function onCodeMixToggle() {
  const checked = document.getElementById('codeMixEnabled').checked;
  saveSetting('codeMixEnabled', checked);
  document.getElementById('codeMixField').style.display = checked ? 'block' : 'none';
}

function onTargetLanguageToggle() {
  const checked = document.getElementById('targetLanguageEnabled').checked;
  saveSetting('targetLanguageEnabled', checked);
  document.getElementById('targetLanguageField').style.display = checked ? 'block' : 'none';
}

// --- NEW FEATURE: Deepgram Balance ---

async function fetchDeepgramBalance() {
  const textEl = document.getElementById('deepgramBalanceText');
  textEl.textContent = 'Loading...';

  const balances = await window.api.fetchDeepgramBalance();
  displayDeepgramBalance(balances);
}

function displayDeepgramBalance(balances) {
  const textEl = document.getElementById('deepgramBalanceText');

  if (!balances || balances.length === 0) {
    textEl.textContent = 'Could not fetch balance';
    return;
  }

  // Display each balance entry
  const parts = balances.map((b) => {
    const amount = b.amount != null ? parseFloat(b.amount).toFixed(2) : 'N/A';
    const units = b.units || 'credits';
    return `$${amount} (${units})`;
  });

  textEl.innerHTML = parts
    .map((p) => `<span class="balance-amount">${p}</span>`)
    .join(', ');
}

// --- NEW FEATURE: Groq Rate Limits ---

async function refreshGroqRateLimits() {
  const info = await window.api.getGroqRateLimits();
  displayGroqRateLimits(info);
}

function displayGroqRateLimits(info) {
  const textEl = document.getElementById('groqRateLimitText');

  if (!info || !info.remainingRequests) {
    textEl.textContent = 'Available after first API call';
    return;
  }

  textEl.innerHTML =
    `Requests: <span class="balance-amount">${info.remainingRequests}/${info.limitRequests}</span> ` +
    `| Tokens: <span class="balance-amount">${info.remainingTokens}/${info.limitTokens}</span>`;
}
