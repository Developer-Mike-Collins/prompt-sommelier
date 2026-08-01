# Manual Testing Checklist — Firefox & Safari

Run this checklist after any change to `manifest.json`, `background.js`, `content-overlay.js`, `popup.js`, or `domain_plugins.js`. The Playwright suite covers Chrome/Edge automatically; these browsers require manual verification.

Mark each item with **pass**, **fail**, or **skip** (with a reason) before shipping a release.

---

## Prerequisites

Complete the [setup steps](../README.md#setup) first — the model assets must be present in `lib/` before testing any analysis feature.

---

## Firefox

**Load the extension**

1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select `firefox/manifest.json`
4. Confirm the extension appears in the list with no errors shown

**Background worker**

- [ ] No errors shown in the extension card on `about:debugging`
- [ ] Open the background script console (click **Inspect** on the extension card) — confirm `[Background] Local ONNX engine fully loaded and warm.` appears within 30 seconds

**Popup**

- [ ] Click the LLM Sizer toolbar icon — popup opens
- [ ] Status line reads "Warming up local neural components..." then transitions to "Local background engine ready."
- [ ] Analyze button becomes enabled
- [ ] Enter a short prompt ("Who wrote Hamlet?") and click Analyze — a tier result appears
- [ ] Enter a code prompt ("Write a FastAPI endpoint with JWT auth") — tier result appears and differs from the lookup result above
- [ ] Page hint area is visible and shows text

**Domain plugin detection — popup**

Navigate to each URL, open the popup, and confirm the page hint shows the correct plugin label:

| URL | Expected label |
|---|---|
| `https://chat.openai.com` | OpenAI ChatGPT LoRA |
| `https://claude.ai` | Claude LoRA |
| `https://gemini.google.com` | Gemini LoRA |
| `https://www.perplexity.ai` | Perplexity LoRA |
| `https://example.com` | No LLM chat page detected |

- [ ] chat.openai.com — correct label
- [ ] claude.ai — correct label
- [ ] gemini.google.com — correct label
- [ ] perplexity.ai — correct label
- [ ] example.com — no detection

**Content overlay**

Navigate to `https://claude.ai` (or any supported LLM domain):

- [ ] Overlay appears in the bottom-right corner of the page
- [ ] Vendor label shows the correct plugin name
- [ ] Suggested tier is shown
- [ ] Clicking the **LLM Sizer** pill hides the panel
- [ ] Clicking the pill again shows the panel
- [ ] Clicking **Hide** closes the panel
- [ ] Entering a prompt and clicking **Analyze prompt** returns a result in the status line

**Storage and prefs**

- [ ] Open popup, toggle **Dark mode** — background gradient changes
- [ ] Toggle **Require click to open** — reload the page and confirm overlay is collapsed until the pill is clicked
- [ ] Toggle **Enable overlay** off — reload the page and confirm the overlay does not appear

---

## Safari

**Requirements:** macOS, Xcode installed, Safari developer mode enabled (`Safari → Settings → Advanced → Show features for web developers`).

**Wrap the extension**

Follow the [Safari Web Extension conversion guide](https://developer.apple.com/documentation/safariservices/safari_web_extensions/converting_a_web_extension_for_safari) to wrap the `safari/` folder using `xcrun safari-web-extension-converter`. This only needs to be done once unless the manifest changes.

**Load the extension**

1. Build and run the generated Xcode project
2. Open Safari → Settings → Extensions
3. Enable **LLM Power Router (Safari)**
4. Grant permissions when prompted

**Background worker**

- [ ] Open the Web Inspector for the background service worker (Develop → Service Workers) — confirm no errors
- [ ] Confirm `[Background] Local ONNX engine fully loaded and warm.` appears in the console within 30 seconds

**Popup**

- [ ] Click the toolbar icon — popup opens
- [ ] Model loads and analyze button becomes enabled
- [ ] Short lookup prompt returns a tier result
- [ ] Code generation prompt returns a tier result

**Domain plugin detection — popup**

- [ ] chat.openai.com — correct label in page hint
- [ ] claude.ai — correct label
- [ ] gemini.google.com — correct label
- [ ] perplexity.ai — correct label
- [ ] example.com — no detection

**Content overlay**

- [ ] Overlay appears on `https://claude.ai`
- [ ] Correct vendor label and tier shown
- [ ] Pill toggle hides/shows panel
- [ ] Prompt analysis returns a result

**Known Safari-specific checks**

- [ ] WASM loads without errors (Safari has stricter WASM streaming restrictions than Chrome)
- [ ] No `Content-Security-Policy` violations in the Web Inspector console
- [ ] `chrome.runtime.getURL` resolves correctly for model and WASM paths

---

## Regression notes

Record any failures here before opening a bug report:

| Date | Browser | Version | Failing check | Notes |
|---|---|---|---|---|
|  |  |  |  |  |
