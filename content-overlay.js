(function () {
  const ROOT_ID = 'llmsizer-overlay-root';
  const STORAGE_KEY = 'llmSizerOverlayPrefs';
  const VALID_TIERS = new Set([
    'Tier 1: Lightweight Edge Model',
    'Tier 2: Medium Efficiency Model',
    'Tier 3: Heavy Frontier Model',
  ]);

  // Stores { shadow, panel } keyed on the host element. Using a WeakMap keeps
  // the references entirely private — page scripts cannot access them even if
  // they obtain the host element, defeating the closed shadow root bypass that
  // would occur if we stored them as properties directly on host.
  const overlayRefs = new WeakMap();

  // Guard against duplicate injection on extension reload within same page context
  if (document.getElementById(ROOT_ID)) return;

  function detectLlmPage(url = location.href) {
    const currentUrl = url.toLowerCase();
    if (/chat\.openai\.com|chatgpt\.com/.test(currentUrl)) return { vendor: 'OpenAI ChatGPT LoRA', suggestion: 'Tier 2: Medium Efficiency Model', detail: 'OpenAI chat pages fit medium-efficiency routing for multi-step prompts.' };
    if (/claude\.ai/.test(currentUrl)) return { vendor: 'Claude LoRA', suggestion: 'Tier 3: Heavy Frontier Model', detail: 'Claude-style chat pages often benefit from heavier frontier routing.' };
    if (/gemini\.google\.com/.test(currentUrl)) return { vendor: 'Gemini LoRA', suggestion: 'Tier 2: Medium Efficiency Model', detail: 'Gemini pages are a good fit for responsive medium-efficiency routing.' };
    if (/perplexity\.ai/.test(currentUrl)) return { vendor: 'Perplexity LoRA', suggestion: 'Tier 1: Lightweight Edge Model', detail: 'Perplexity-style research pages work well with lighter routing.' };
    return null;
  }

  function getPrefs() {
    return new Promise((resolve) => {
      chrome.storage.local.get(STORAGE_KEY, (data) => {
        const saved = data[STORAGE_KEY] || {};
        resolve({
          enabled: saved.enabled !== false,
          requireClick: !!saved.requireClick,
          darkMode: !!saved.darkMode,
        });
      });
    });
  }

  function applyTheme(shadow, panel, prefs) {
    const isDark = !!prefs.darkMode;
    const surface = isDark
      ? 'linear-gradient(145deg, rgba(4, 7, 13, 0.96), rgba(10, 17, 29, 0.94))'
      : 'linear-gradient(145deg, rgba(16, 24, 40, 0.92), rgba(28, 39, 60, 0.88))';
    const border = isDark ? '1px solid rgba(148, 163, 184, 0.18)' : '1px solid rgba(148, 163, 184, 0.22)';
    const accent = isDark ? 'linear-gradient(135deg,#8b5cf6,#22d3ee)' : 'linear-gradient(135deg,#7c3aed,#22d3ee)';

    if (panel) {
      panel.style.background = surface;
      panel.style.border = border;
    }
    const pill = shadow.getElementById('llmsizer-pill');
    if (pill) pill.style.background = accent;
  }

  function createOverlay(profile, prefs) {
    // Host element — minimal footprint in page DOM, no accessible IDs
    const host = document.createElement('div');
    host.id = ROOT_ID;
    host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;pointer-events:none;';

    // Closed shadow root isolates all overlay elements from page JS
    const shadow = host.attachShadow({ mode: 'closed' });

    const panel = document.createElement('div');
    panel.style.cssText = `
      width:320px; max-width:calc(100vw - 24px);
      background:linear-gradient(145deg,rgba(16,24,40,0.92),rgba(28,39,60,0.88));
      color:#edf4ff; border-radius:18px;
      box-shadow:0 18px 46px rgba(7,10,18,0.35);
      border:1px solid rgba(148,163,184,0.22);
      backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);
      overflow:hidden; pointer-events:auto;
      display:${prefs.requireClick ? 'none' : 'block'};
      font-family:Inter,system-ui,sans-serif;
    `;

    // Static header markup — no user data interpolated
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:12px 12px 8px;';
    const headerLeft = document.createElement('div');
    const titleLabel = document.createElement('div');
    titleLabel.style.cssText = 'font-size:12px;text-transform:uppercase;letter-spacing:0.18em;color:#c7d2fe;font-weight:700;';
    titleLabel.textContent = 'LLM Sizer';
    const titleSub = document.createElement('div');
    titleSub.style.cssText = 'font-size:13px;color:#ffffff;font-weight:600;';
    titleSub.textContent = 'Overlay mode';
    headerLeft.appendChild(titleLabel);
    headerLeft.appendChild(titleSub);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'llmsizer-close';
    closeBtn.style.cssText = 'border:0;border-radius:999px;background:rgba(148,163,184,0.18);color:#eff6ff;cursor:pointer;font-size:12px;padding:6px 8px;';
    closeBtn.textContent = 'Hide';
    header.appendChild(headerLeft);
    header.appendChild(closeBtn);

    // Body — all user-visible strings set via textContent, never innerHTML
    const body = document.createElement('div');
    body.style.padding = '0 12px 12px';

    const detectedLabel = document.createElement('div');
    detectedLabel.style.cssText = 'font-size:12px;color:#c7d2fe;margin-bottom:6px;';
    detectedLabel.textContent = 'Detected page';

    const vendorEl = document.createElement('div');
    vendorEl.id = 'llmsizer-vendor';
    vendorEl.style.cssText = 'font-size:14px;font-weight:700;margin-bottom:4px;';
    vendorEl.textContent = profile ? profile.vendor : 'General page';

    const detailEl = document.createElement('div');
    detailEl.id = 'llmsizer-detail';
    detailEl.style.cssText = 'font-size:12px;color:#e5eefb;line-height:1.35;margin-bottom:8px;';
    detailEl.textContent = profile ? profile.detail : 'This overlay is available on common LLM chat domains.';

    const suggRow = document.createElement('div');
    suggRow.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:8px;';
    const suggSpan = document.createElement('span');
    suggSpan.id = 'llmsizer-suggestion';
    suggSpan.style.cssText = 'display:inline-flex;align-items:center;gap:6px;background:rgba(56,189,248,0.14);color:#eff6ff;border-radius:999px;padding:6px 8px;font-size:12px;font-weight:700;';
    suggSpan.textContent = 'Suggested: ' + (profile ? profile.suggestion : 'No LLM chat page detected');
    suggRow.appendChild(suggSpan);

    const promptInput = document.createElement('textarea');
    promptInput.id = 'llmsizer-prompt';
    promptInput.rows = 3;
    promptInput.style.cssText = "width:100%;box-sizing:border-box;border:1px solid rgba(148,163,184,0.25);border-radius:10px;background:rgba(8,13,24,0.85);color:#eff6ff;padding:8px;font-size:12px;resize:none;font-family:'DejaVu Sans Mono','Courier New',monospace;";
    // Stop keyboard events from reaching the host page. Without this, LLM chat
    // pages (ChatGPT, Claude, etc.) intercept keydown and steal focus back to
    // their own prompt box after the first keystroke.
    promptInput.addEventListener('keydown', (e) => e.stopPropagation());
    promptInput.addEventListener('keypress', (e) => e.stopPropagation());
    promptInput.addEventListener('keyup', (e) => e.stopPropagation());
    promptInput.value = profile ? 'Paste a prompt to route or review.' : 'Open an LLM chat page to activate detection.';

    const analyzeBtn = document.createElement('button');
    analyzeBtn.id = 'llmsizer-analyze';
    analyzeBtn.type = 'button';
    analyzeBtn.style.cssText = 'margin-top:8px;width:100%;border:0;border-radius:10px;background:linear-gradient(135deg,#7c3aed,#22d3ee);color:#fff;font-weight:700;padding:10px;cursor:pointer;';
    analyzeBtn.textContent = 'Analyze prompt';

    const statusEl = document.createElement('div');
    statusEl.id = 'llmsizer-status';
    statusEl.style.cssText = 'font-size:11px;color:#c7d2fe;margin-top:8px;min-height:14px;';
    statusEl.textContent = 'Overlay ready. Click to keep it visible.';

    body.appendChild(detectedLabel);
    body.appendChild(vendorEl);
    body.appendChild(detailEl);
    body.appendChild(suggRow);
    body.appendChild(promptInput);
    body.appendChild(analyzeBtn);
    body.appendChild(statusEl);

    panel.appendChild(header);
    panel.appendChild(body);

    // Pill toggle button
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'llmsizer-pill';
    pill.style.cssText = 'display:block;pointer-events:auto;border:0;border-radius:999px;background:linear-gradient(135deg,#7c3aed,#22d3ee);color:#f8fbff;font-weight:700;padding:10px 12px;box-shadow:0 14px 26px rgba(124,58,237,0.28);cursor:pointer;font-size:12px;margin-top:8px;font-family:Inter,system-ui,sans-serif;';
    pill.textContent = 'LLM Sizer';

    shadow.appendChild(panel);
    shadow.appendChild(pill);

    // Event handlers reference shadow-internal elements — not accessible from page JS
    pill.addEventListener('click', () => {
      const isHidden = panel.style.display === 'none';
      panel.style.display = isHidden ? 'block' : 'none';
      if (isHidden) promptInput.focus();
    });

    closeBtn.addEventListener('click', () => {
      panel.style.display = 'none';
    });

    analyzeBtn.addEventListener('click', () => {
      const text = promptInput.value.trim();
      if (!text) {
        statusEl.textContent = 'Enter a prompt to analyze.';
        return;
      }
      statusEl.textContent = 'Analyzing prompt with the local routing engine…';
      chrome.runtime.sendMessage({ action: 'analyze_prompt', text }, (response) => {
        void chrome.runtime.lastError;
        if (response && response.success && response.evaluation) {
          const tier = response.evaluation.tier;
          statusEl.textContent = VALID_TIERS.has(tier) ? tier : 'Unknown tier';
        } else {
          statusEl.textContent = (response && response.error)
            ? `Error: ${response.error}`
            : 'No response from background — try reopening the popup.';
        }
      });
    });

    document.body.appendChild(host);
    applyTheme(shadow, panel, prefs);

    // Window-level capture guard against page capture listeners (e.g. ChatGPT's
    // focus-stealing keydown handler). For a closed shadow root, e.target is
    // retargeted to the shadow host for any event originating inside it — so this
    // check correctly identifies keyboard events from our textarea. Adding at
    // window (not document) ensures we fire before any document capture listeners.
    const _stopHostKeys = (e) => { if (e.target === host) e.stopImmediatePropagation(); };
    window.addEventListener('keydown',  _stopHostKeys, true);
    window.addEventListener('keypress', _stopHostKeys, true);
    window.addEventListener('keyup',    _stopHostKeys, true);

    overlayRefs.set(host, { shadow, panel });
  }

  async function boot() {
    const prefs = await getPrefs();
    if (!prefs.enabled) return;
    const profile = detectLlmPage();
    createOverlay(profile, prefs);
  }

  // Storage change listener — registered once, not per boot() call
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.llmSizerOverlayPrefs) return;
    const host = document.getElementById(ROOT_ID);
    if (!host) return;
    const refs = overlayRefs.get(host);
    if (!refs) return;
    const prefs = changes.llmSizerOverlayPrefs.newValue || {};
    applyTheme(refs.shadow, refs.panel, prefs);
    // Re-apply requireClick visibility so live popup toggle takes effect.
    if (refs.panel) {
      refs.panel.style.display = !!prefs.requireClick ? 'none' : 'block';
    }
  });

  boot();
})();
