import { getDomainProfile, loadStoredPlugins, VALID_CLASS_NAMES, VALID_TIERS } from './domain_plugins.js';

const analyzeBtn = document.getElementById('analyzeBtn');
const statusDiv = document.getElementById('status');
const promptInput = document.getElementById('promptInput');
const resultBox = document.getElementById('resultBox');
const tierTitle = document.getElementById('tierTitle');
const tierReason = document.getElementById('tierReason');
const pageHint = document.getElementById('pageHint');
const overlayEnabled = document.getElementById('overlayEnabled');
const requireClickToOpen = document.getElementById('requireClickToOpen');
const darkModeEnabled = document.getElementById('darkModeEnabled');

// Use a persistent port so the background can send targeted notifications
// instead of broadcasting to all extension contexts.
// If the port disconnects immediately (service worker cold-start race), fall
// back to polling check_status every 2 seconds until the model is ready.
const backgroundPort = chrome.runtime.connect({ name: 'popup' });
let _pollTimer = null;
let _uiReady = false;

function setUIReady() {
  if (_uiReady) return;
  _uiReady = true;
  if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
  analyzeBtn.disabled = false;
  analyzeBtn.innerText = 'Analyze Prompt Complexity';
  statusDiv.innerText = 'Local background engine ready.';
}

// Clean up the poll timer when the popup is closed so the interval does not
// survive the page context tear-down phase.
window.addEventListener('unload', () => {
  if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
});

backgroundPort.onMessage.addListener((message) => {
  if (message.action === 'model_ready_async') setUIReady();
});

backgroundPort.onDisconnect.addListener(() => {
  // Port disconnected before model_ready_async arrived — start polling.
  if (_pollTimer) return;
  _pollTimer = setInterval(() => {
    chrome.runtime.sendMessage({ action: 'check_status' }, (response) => {
      void chrome.runtime.lastError;
      if (response && response.status === 'ready') setUIReady();
    });
  }, 2000);
});

async function updatePageHint(tabUrl) {
  const plugins = await loadStoredPlugins();
  const profile = getDomainProfile(tabUrl, promptInput.value, plugins);

  pageHint.textContent = '';

  if (profile.isChatPage) {
    const line1 = document.createElement('span');
    line1.textContent = 'Detected LLM chat page: ';
    const vendorStrong = document.createElement('strong');
    vendorStrong.textContent = profile.vendor;
    line1.appendChild(vendorStrong);
    pageHint.appendChild(line1);
    pageHint.appendChild(document.createElement('br'));

    const line2 = document.createElement('span');
    line2.textContent = 'Suggested model tier: ';
    const tierTag = document.createElement('span');
    tierTag.className = 'tag';
    tierTag.textContent = profile.suggestion;
    line2.appendChild(tierTag);
    pageHint.appendChild(line2);
    pageHint.appendChild(document.createElement('br'));

    const detail = document.createElement('span');
    detail.textContent = profile.detail;
    pageHint.appendChild(detail);

    if (profile.lora) {
      pageHint.appendChild(document.createElement('br'));
      const loraLine = document.createElement('span');
      const loraStrong = document.createElement('strong');
      loraStrong.textContent = 'LoRA: ';
      loraLine.appendChild(loraStrong);
      loraLine.appendChild(document.createTextNode(profile.lora));
      pageHint.appendChild(loraLine);
    }
  } else {
    pageHint.textContent = 'No common LLM chat page was detected on this tab. The heuristic will activate on OpenAI, Claude, Gemini, Perplexity, or any installed topic plugin.';
  }
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs && tabs[0];
  updatePageHint(tab && tab.url ? tab.url : '');
});

let inputDebounceTimer = null;
promptInput.addEventListener('input', () => {
  clearTimeout(inputDebounceTimer);
  inputDebounceTimer = setTimeout(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      updatePageHint(tab && tab.url ? tab.url : '');
    });
  }, 300);
});

function saveOverlayPrefs() {
  const prefs = {
    enabled: overlayEnabled.checked,
    requireClick: requireClickToOpen.checked,
    darkMode: darkModeEnabled.checked,
  };
  chrome.storage.local.set({ llmSizerOverlayPrefs: prefs });
  applyTheme(prefs);
}

function applyTheme(prefs) {
  const isDark = !!prefs.darkMode;
  document.body.style.background = isDark
    ? 'linear-gradient(145deg, #04070d, #0b1322)'
    : 'linear-gradient(145deg, #07111f, #101d31)';
  document.body.style.color = isDark ? '#edf4ff' : '#1e293b';
  document.body.style.fontFamily = 'DejaVu Sans Mono, Courier New, monospace';
}

chrome.storage.local.get('llmSizerOverlayPrefs', (data) => {
  const saved = data.llmSizerOverlayPrefs || {};
  overlayEnabled.checked = saved.enabled !== false;
  requireClickToOpen.checked = !!saved.requireClick;
  darkModeEnabled.checked = !!saved.darkMode;
  applyTheme(saved);
});

overlayEnabled.addEventListener('change', saveOverlayPrefs);
requireClickToOpen.addEventListener('change', saveOverlayPrefs);
darkModeEnabled.addEventListener('change', saveOverlayPrefs);

chrome.runtime.sendMessage({ action: "check_status" }, (response) => {
  void chrome.runtime.lastError;
  if (response && response.status === "ready") {
    setUIReady();
  } else {
    setUILoading();
  }
});

function setUILoading() {
  analyzeBtn.disabled = true;
  analyzeBtn.innerText = "Loading Local Engine...";
  statusDiv.innerText = "Warming up local neural components...";
}

analyzeBtn.addEventListener('click', () => {
  const text = promptInput.value;
  if (!text.trim()) return;

  analyzeBtn.disabled = true;
  analyzeBtn.innerText = "Processing vectors...";
  statusDiv.innerText = "Computing background tensor mechanics...";

  // Do NOT send url or plugins — the background resolves the active tab URL
  // and loads plugins from storage directly, preventing caller-supplied spoofing.
  chrome.runtime.sendMessage({ action: "analyze_prompt", text }, (response) => {
      void chrome.runtime.lastError;
      analyzeBtn.disabled = false;
      analyzeBtn.innerText = "Analyze Prompt Complexity";
      statusDiv.innerText = "Local background engine ready.";

      if (response && response.success && response.evaluation) {
        const evaluation = response.evaluation;
        const safeClass = VALID_CLASS_NAMES.has(evaluation.className) ? evaluation.className : 'tier-1';
        const safeTier = VALID_TIERS.has(evaluation.tier) ? evaluation.tier : 'Unknown tier';
        resultBox.className = `result ${safeClass}`;
        tierTitle.innerText = safeTier;
        tierReason.innerText = `${evaluation.reason}${evaluation.lora ? `\nLoRA plugin: ${evaluation.lora}` : ''}`;
        resultBox.style.display = "block";
      } else {
        statusDiv.innerText = "Error running structural tensor pass.";
        console.error(response ? response.error : "Unknown backend communication fault.");
      }
  });
});
