// transformers.js is intentionally NOT statically imported.
// It is loaded via dynamic import() inside _doInitModel(), AFTER
// fetchVerifiedAsset() confirms the bundle hash. A static import would
// hoist and execute the module before any integrity check runs.
import { fetchVerifiedAsset } from '../lib/asset_integrity.js';

// Firefox/Safari reject WebAssembly.instantiateStreaming()/compileStreaming()
// for extension-origin responses (AbortError / missing application/wasm).
// Patch both to ALWAYS resolve to bytes and use the non-streaming buffer form,
// which works in all browsers. Negligible cost for a one-time model load.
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

function isFromExtension(sender) {
  return sender.id === chrome.runtime.id;
}

let extractor = null;
let modelInitInFlight = null;

function initModel() {
  if (extractor) return Promise.resolve(extractor);
  if (modelInitInFlight) return modelInitInFlight;
  modelInitInFlight = _doInitModel().finally(() => { modelInitInFlight = null; });
  return modelInitInFlight;
}

async function _doInitModel() {
  const [, ortWasmBuf, ortSimdBuf] = await Promise.all([
    fetchVerifiedAsset('lib/transformers.js'),
    fetchVerifiedAsset('lib/ort-wasm.wasm'),
    fetchVerifiedAsset('lib/ort-wasm-simd.wasm'),
    fetchVerifiedAsset('lib/models/all-MiniLM-L6-v2/onnx/model_quantized.onnx'),
  ]);

  // Serve the pre-verified non-asyncify WASM buffers from memory as octet-stream;
  // the global instantiateStreaming/compileStreaming patches (top of file) then
  // fall back to WebAssembly.instantiate(buffer). ort 1.14 requests ort-wasm-simd.wasm
  // (SIMD available) or ort-wasm.wasm otherwise — both are served. Installed BEFORE
  // the dynamic import so the global fetch reference ORT captures is already ours.
  const wasmFetchMap = new Map([
    [chrome.runtime.getURL('lib/ort-wasm.wasm'),      ortWasmBuf],
    [chrome.runtime.getURL('lib/ort-wasm-simd.wasm'), ortSimdBuf],
  ]);
  const _origFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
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
    const { pipeline, env } = await import('../lib/transformers.js');
    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    env.useBrowserCache = false;
    env.localModelPath = chrome.runtime.getURL('lib/models/');
    env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('lib/');
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;

    const pipe = await pipeline('feature-extraction', 'all-MiniLM-L6-v2', { quantized: true });
    // IMPORTANT — when porting full tier logic: compute anchorVectors here,
    // THEN assign extractor = pipe. Never assign extractor before anchorVectors is set.
    extractor = pipe;
    return extractor;
  } finally {
    globalThis.fetch = _origFetch;
  }
}

chrome.tabs.onRemoved.addListener((tabId) => {
  TAB_RATE_MAP.delete(tabId);
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyze_prompt') {
    if (!isFromExtension(sender)) return;

    const tabId = sender.tab?.id ?? -1;
    if (isRateLimited(tabId)) {
      sendResponse({ success: false, error: 'Rate limit exceeded.' });
      return true;
    }

    if (typeof request.text !== 'string' || request.text.length === 0) {
      sendResponse({ success: false, error: 'Invalid prompt.' });
      return true;
    }

    // Input validated — text is not used by the Safari scaffold yet
    // but must still pass through the guards before any future port.
    void request.text.normalize('NFC').replace(/\0/g, '').slice(0, MAX_PROMPT_CHARS);

    initModel()
      .then(() => sendResponse({
        success: true,
        evaluation: {
          tier: 'Tier 2: Medium Efficiency Model',
          className: 'tier-2',
          reason: 'Safari scaffold: local routing logic pending full port.'
        }
      }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});
