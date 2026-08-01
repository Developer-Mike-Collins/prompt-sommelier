# LLM Sizer

A free, open-source, local-first browser extension that analyzes prompt intent and suggests a model tier (lightweight / medium / frontier) for the current page. All inference runs entirely on your device — no data is sent to any server, ever.

Contributions, bug reports, and new plugins are welcome. See [Contributing](#contributing) below.

## Features

- Local ONNX semantic analysis using `all-MiniLM-L6-v2`
- Tier classification: Lightweight / Medium / Frontier
- Domain plugin support (ChatGPT, Claude, Gemini, Perplexity)
- Topic plugin support (Python, AWS, React, Node, etc.)
- Optional page overlay with prompt analysis entry point
- Companion scaffolds for Firefox, Safari, VS Code, Rider, Aider, and Jupyter

## Setup

### 1. Fetch model and runtime assets

The ONNX model weights and WASM binaries are not committed to this repository (they are large public assets). The versions below are **known-good** — newer releases may work but have not been tested against this codebase.

| Asset | Known-good version |
|---|---|
| `onnxruntime-web` WASM binaries | **1.14.0** (single-threaded, non-asyncify) |
| `@xenova/transformers` bundle | **2.17.2** |
| `Xenova/all-MiniLM-L6-v2` model | HuggingFace `main` branch as of initial release |

> The extension runs ONNX Runtime single-threaded with the non-asyncify WASM. This is
> the combination that loads reliably inside a Firefox MV3 background context; the
> WebGPU/asyncify builds shipped by `@xenova/transformers` v3/v4 do not.

Run the following to download them into the expected paths:

```powershell
# ONNX Runtime WASM binaries — known-good: 1.14.0
# numThreads=1 loads ort-wasm-simd.wasm; ort-wasm.wasm is the non-SIMD fallback.
$wasmVersion = "1.14.0"
$wasmBase = "https://cdn.jsdelivr.net/npm/onnxruntime-web@$wasmVersion/dist"
$libDir = "lib"

foreach ($file in @("ort-wasm.wasm","ort-wasm-simd.wasm")) {
  Invoke-WebRequest "$wasmBase/$file" -OutFile "$libDir/$file"
}

# Transformers.js bundle — known-good: @xenova/transformers 2.17.2 (ESM dist)
Invoke-WebRequest "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.js" -OutFile "$libDir/transformers.js"

# all-MiniLM-L6-v2 model (Xenova quantized ONNX port, from Hugging Face)
# NOTE: the quantized ONNX lives in an onnx/ subdirectory.
$modelDir = "$libDir/models/all-MiniLM-L6-v2"
New-Item -ItemType Directory -Force "$modelDir/onnx" | Out-Null
$hfBase = "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main"
foreach ($file in @("config.json","tokenizer.json","tokenizer_config.json")) {
  Invoke-WebRequest "$hfBase/$file" -OutFile "$modelDir/$file"
}
Invoke-WebRequest "$hfBase/onnx/model_quantized.onnx" -OutFile "$modelDir/onnx/model_quantized.onnx"
```

The pinned versions above match the SHA-256 hashes in [lib/asset_integrity.js](lib/asset_integrity.js),
which are verified at load time. If you bump a version, regenerate them with `npm run generate-hashes`.

### 2. Configure the plugin catalog allowlist

Copy `config.example.js` to `config.js` and add any trusted catalog origins:

```powershell
Copy-Item config.example.js config.js
```

Then edit `config.js` to add your catalog hosts. Leave the array empty if you are not using a remote plugin catalog.

### 3. Load the extension

**Chrome / Edge:**
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this directory

**Firefox:**
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select `firefox/manifest.json`

> **Note:** The Firefox `manifest.json` uses the extension ID `llm-sizer@example.dev`. Replace this with your registered AMO extension ID before submitting to the Firefox Add-ons store.

**Safari:**
Follow Apple's [Safari Web Extension guide](https://developer.apple.com/documentation/safariservices/safari_web_extensions) to wrap the `safari/` directory with Xcode.

## Plugin system

Anyone can author a plugin — no build step or registration required.

- **Domain plugins** — match by page URL host (e.g. `chat.openai.com`)
- **Topic plugins** — match by prompt keyword/regex (e.g. `python`, `aws`, `react`)
- **Marketplace manifests** — shareable JSON catalogs loadable from `chrome.storage.local` or a hosted URL

See [plugins/README.md](plugins/README.md) for the full authoring guide and schema reference.

## Architecture

- [background.js](background.js) — local model initialization and the prompt analysis pipeline; applies domain/topic plugin overrides to the tier, reason, and routing metadata.
- [popup.js](popup.js) / [popup.html](popup.html) — popup UI; sends the current page URL + prompt text into the background analysis path.
- [content-overlay.js](content-overlay.js) — optional page overlay (closed shadow DOM) with a prompt-analysis entry point.
- [domain_plugins.js](domain_plugins.js) — domain/topic plugin registry and resolution.
- [lib/tier_logic.js](lib/tier_logic.js) — cosine similarity and tier classification.
- [lib/asset_integrity.js](lib/asset_integrity.js) — SHA-256 verification of the WASM/ONNX assets before they are loaded.

All inference runs locally via ONNX Runtime (WASM) — no remote model calls.

## Privacy

No prompt text or page data ever leaves your device. The ONNX model runs entirely in the browser's WASM sandbox. No telemetry is collected.

## Testing

### Unit tests

Uses Node's built-in test runner — no extra install required.

```powershell
npm test
```

Covers `domain_plugins.js` (all built-in plugins, custom plugin matching, edge cases) and `lib/tier_logic.js` (cosine similarity, tier classification, result shape). 40 tests, no external dependencies.

### Playwright end-to-end tests

Tests the popup UI and the content overlay on each supported LLM domain in a real Chromium instance with the extension loaded.

```powershell
npm install          # installs Playwright
npx playwright install chromium
npm run test:e2e
```

> **Note:** The overlay tests navigate to live LLM sites (`chat.openai.com`, `claude.ai`, etc.). These pages may require login to render fully, but the overlay activates based on the URL alone so the plugin label and tier are still verifiable without an account. Run behind a VPN or skip individual tests by adding `.skip` if a site is blocked in your environment.
>
> Playwright only supports Chromium for extension testing. Firefox and Safari require manual verification — see [docs/manual-testing.md](docs/manual-testing.md).

### Run everything

```powershell
npm run test:all
```

---

## Publishing plugins

See [plugins/README.md](plugins/README.md) for the full plugin authoring guide and three ways to publish:

1. **PR** — add a built-in plugin directly to `domain_plugins.js`
2. **Self-hosted manifest** — host a JSON catalog at your own HTTPS URL
3. **Direct JSON** — share a `.json` file users load into local storage

---

## Contributing

Pull requests are welcome. Some good places to start:

- Add a new built-in domain or topic plugin in [domain_plugins.js](domain_plugins.js)
- Add an example marketplace plugin in [plugins/marketplace/](plugins/marketplace/)
- Improve the companion integrations for VS Code, Rider, Aider, or Jupyter
- Report bugs or suggest features via [GitHub Issues](../../issues)

Please open an issue before starting any large change so the direction can be agreed on first.

## License

[MIT](LICENSE) — free to use, modify, and fork. Attribution is required: all copies and forks must retain the original copyright notice and this permission notice. See [LICENSE](LICENSE) for the full terms.
