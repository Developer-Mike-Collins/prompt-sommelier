// transformers.js is intentionally NOT statically imported here.
// It is loaded via dynamic import() inside initModel(), AFTER fetchVerifiedAsset()
// confirms the bundle hash matches the value in lib/asset_integrity.js.
// A static import would hoist and execute the module before any integrity check runs,
// making the check a post-hoc no-op for module-level side effects.
import { resolveDomainPlugin, loadStoredPlugins } from './domain_plugins.js';
import { cosineSimilarity, classifyTier, buildTierResult } from './lib/tier_logic.js';
import { fetchVerifiedAsset } from './lib/asset_integrity.js';

// Firefox rejects WebAssembly.instantiateStreaming()/compileStreaming() with
// DOMException:AbortError for extension-origin (moz-extension://) responses,
// regardless of Content-Type. Patch both globally before any ONNX Runtime code
// runs so they ALWAYS resolve the source to bytes and use the non-streaming
// buffer form, which works in Chrome, Firefox, and Safari. The minor loss of
// streaming compilation is irrelevant for a one-time model load.
if (typeof WebAssembly !== 'undefined' && WebAssembly.instantiateStreaming) {
  WebAssembly.instantiateStreaming = async (source, importObject) => {
    const response = await Promise.resolve(source);
    return WebAssembly.instantiate(await response.arrayBuffer(), importObject);
  };
}
if (typeof WebAssembly !== 'undefined' && WebAssembly.compileStreaming) {
  WebAssembly.compileStreaming = async (source) => {
    const response = await Promise.resolve(source);
    return WebAssembly.compile(await response.arrayBuffer());
  };
}

const MAX_PROMPT_CHARS = 10000;

// Per-tab rate limit: max 10 analyze_prompt calls per second per tab.
const TAB_RATE_MAP = new Map();
const RATE_LIMIT_WINDOW_MS = 1000;
const RATE_LIMIT_MAX_CALLS = 10;

function isRateLimited(tabId) {
  const now = Date.now();
  const entry = TAB_RATE_MAP.get(tabId) || { count: 0, windowStart: now };
  if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    TAB_RATE_MAP.set(tabId, { count: 1, windowStart: now });
    return false;
  }
  if (entry.count >= RATE_LIMIT_MAX_CALLS) return true;
  entry.count++;
  return false;
}

let extractor = null;
let anchorVectors = null;
let modelInitInFlight = null;

// Track the popup port so we can send targeted notifications instead of broadcasting
let popupPort = null;

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'popup' && port.sender.id === chrome.runtime.id && !port.sender.tab) {
    popupPort = port;
    port.onDisconnect.addListener(() => { popupPort = null; });
  }
});

function initModel() {
  if (extractor) return Promise.resolve(extractor);
  if (modelInitInFlight) return modelInitInFlight;
  modelInitInFlight = _doInitModel().finally(() => { modelInitInFlight = null; });
  return modelInitInFlight;
}

async function _doInitModel() {
  console.log("[Background] Initializing local model pipeline...");

  // Verify all assets BEFORE transformers.js executes. Dynamic import() is used
  // (never a static import) so the module is not hoisted: the integrity check
  // runs first and, if it throws, the import never happens and a tampered file
  // never executes. The ORT WASM buffers are captured so they can be served back
  // to ONNX Runtime from memory by the fetch interceptor below.
  const [, ortWasmBuf, ortSimdBuf] = await Promise.all([
    fetchVerifiedAsset('lib/transformers.js'),
    fetchVerifiedAsset('lib/ort-wasm.wasm'),
    fetchVerifiedAsset('lib/ort-wasm-simd.wasm'),
    fetchVerifiedAsset('lib/models/all-MiniLM-L6-v2/onnx/model_quantized.onnx'),
  ]);

  // Firefox MV3 serves moz-extension:// .wasm files without the application/wasm
  // Content-Type, which makes ONNX Runtime's WebAssembly.instantiateStreaming()
  // reject with DOMException:AbortError. Serve the pre-verified WASM buffers from
  // memory as octet-stream; the global instantiateStreaming/compileStreaming
  // patches (top of file) then fall back to WebAssembly.instantiate(buffer),
  // which works in Chrome, Firefox, and Safari. ort 1.14 requests ort-wasm-simd.wasm
  // when SIMD is available (it is in MV3) and ort-wasm.wasm otherwise — both are
  // served so either selection is covered. The interceptor is installed BEFORE
  // the dynamic import so the global fetch reference ORT captures is already ours.
  const wasmFetchMap = new Map([
    [chrome.runtime.getURL('lib/ort-wasm.wasm'),      ortWasmBuf],
    [chrome.runtime.getURL('lib/ort-wasm-simd.wasm'), ortSimdBuf],
  ]);
  const _origFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input
              : input instanceof URL       ? input.href
              :                              input.url;
    const buf = wasmFetchMap.get(url);
    if (buf) {
      return new Response(buf.slice(0), {
        status: 200,
        headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.byteLength) },
      });
    }
    return _origFetch(input, init);
  };

  try {
    const { pipeline, env } = await import('./lib/transformers.js');

    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    env.useBrowserCache = false;
    env.localModelPath = chrome.runtime.getURL('lib/models/');
    env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('lib/');
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;

    // Load the pipeline into a local variable first. extractor is only assigned
    // once anchorVectors is fully populated, so there is never a window where
    // extractor is non-null but anchorVectors is null — which would otherwise
    // crash every subsequent processPromptTier call on anchorVectors.lookup.
    const pipe = await pipeline('feature-extraction', 'all-MiniLM-L6-v2', { quantized: true });

    const lookupAnchor = "what is who wrote search summarize lookup find read identify translate list extract";
    const systemsAnchor = "create build write architecture devops compile configure script implement debug program logic code";
    const [lookupOut, systemsOut] = await Promise.all([
      pipe(lookupAnchor, { pooling: 'mean', normalize: true }),
      pipe(systemsAnchor, { pooling: 'mean', normalize: true })
    ]);
    anchorVectors = {
      lookup: Object.values(lookupOut.data),
      systems: Object.values(systemsOut.data)
    };
    extractor = pipe;
    console.log("[Background] Local ONNX engine fully loaded and warm.");
    return extractor;
  } catch (err) {
    console.error('[Background] Model init failed:', err.name, '|', err.message, '\n', err.stack);
    throw err;
  } finally {
    globalThis.fetch = _origFetch;
  }
}

// Reduce the URL to hostname only before passing into the analysis pipeline.
// Plugins only need the hostname for domain matching; stripping the path
// prevents session IDs or conversation IDs in the URL from being passed to
// the catalog server via the Referer header on a cache-miss fetch.
function extractHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

async function processPromptTier(promptText, pageUrl = '') {
  await initModel();

  // Normalize Unicode and strip null bytes before feeding into the ONNX pipeline
  const normalizedText = promptText.normalize('NFC').replace(/\0/g, '');
  const cappedText = normalizedText.slice(0, MAX_PROMPT_CHARS).trim();
  const words = cappedText.split(/\s+/).filter(Boolean);
  const totalWords = words.length;

  if (totalWords === 0) return null;

  const sentences = cappedText.split(/[.!?\n]+/).map(s => s.trim()).filter(Boolean);
  const coreInstruction = sentences[0] || cappedText;

  const output = await extractor(coreInstruction, { pooling: 'mean', normalize: true });
  const promptVector = Object.values(output.data);

  const simToLookup = cosineSimilarity(promptVector, anchorVectors.lookup);
  const simToSystems = cosineSimilarity(promptVector, anchorVectors.systems);

  const { baseTier, semanticReason } = classifyTier(simToLookup, simToSystems, totalWords);

  // Load plugins in the background — never accept them from message senders
  const storedPlugins = await loadStoredPlugins();
  const plugin = resolveDomainPlugin(pageUrl, promptText, storedPlugins);
  let result = buildTierResult(baseTier, semanticReason);

  if (plugin) {
    return {
      ...result,
      tier: plugin.tier || result.tier,
      className: plugin.className || result.className,
      reason: `${plugin.reason} ${result.reason}`,
      domainPlugin: plugin.id,
      lora: plugin.lora,
      promptBias: plugin.promptBias,
      domainLabel: plugin.label
    };
  }

  return result;
}

function isFromPopup(sender) {
  return (
    sender.id === chrome.runtime.id &&
    !sender.tab &&
    sender.url === chrome.runtime.getURL('popup.html')
  );
}

// Accepts messages from any context that belongs to this extension: popup,
// options pages, and content scripts injected by this extension into tabs.
// Content scripts always have sender.tab set, so the previous !sender.tab
// guard was incorrectly blocking the overlay's analyze_prompt calls.
function isFromExtension(sender) {
  return sender.id === chrome.runtime.id;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // check_status and model_ready_async are only for the popup
  if (request.action === "check_status") {
    if (!isFromPopup(sender)) return;
    if (extractor) {
      sendResponse({ status: "ready" });
    } else {
      initModel()
        .then(() => { if (popupPort) popupPort.postMessage({ action: "model_ready_async" }); })
        .catch((e) => console.error("Popup check_status lazy init failed:", e));
      sendResponse({ status: "loading" });
    }
    return true;
  }

  // analyze_prompt is accepted from popup and content scripts of this extension only
  if (request.action === "analyze_prompt") {
    if (!isFromExtension(sender)) return;
    // Rate-limit per tab to prevent DoS from a malicious page
    const tabId = sender.tab?.id ?? -1;
    if (isRateLimited(tabId)) {
      sendResponse({ success: false, error: 'Rate limit exceeded.' });
      return true;
    }
    // Reject oversized payloads immediately without entering the ONNX pipeline
    if (typeof request.text !== 'string' || request.text.length === 0) {
      sendResponse({ success: false, error: 'Invalid prompt.' });
      return true;
    }
    // When called from a content script sender.tab.url is authoritative.
    // When called from the popup sender.tab is absent — query the active tab
    // in the background rather than trusting the caller-supplied request.url.
    const resolveUrl = sender.tab
      ? Promise.resolve(sender.tab.url)
      : chrome.tabs.query({ active: true, currentWindow: true })
          .then(tabs => tabs[0]?.url || '');

    resolveUrl
      .then(trustedUrl => processPromptTier(request.text, extractHostname(trustedUrl)))
      .then(result => sendResponse({ success: true, evaluation: result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

// Prune closed tabs from the rate-limit map to prevent unbounded memory growth.
chrome.tabs.onRemoved.addListener((tabId) => {
  TAB_RATE_MAP.delete(tabId);
});

chrome.runtime.onInstalled.addListener(() => {
  initModel()
    .then(() => console.log("[Background] Neural components fully warm on install."))
    .catch(e => console.error("[Background] Automated load aborted:", e));
});

chrome.runtime.onStartup.addListener(() => {
  initModel()
    .then(() => console.log("[Background] Neural components fully warm on startup."))
    .catch(e => console.error("[Background] Automated load aborted:", e));
});
