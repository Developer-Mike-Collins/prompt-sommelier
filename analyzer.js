// DEV-ONLY: This file is a standalone debug entry point and is NOT imported by the extension.
// It exists for manual testing of the local inference pipeline outside the background worker.
// Do not wire this file into any production path — it lacks plugin resolution and has
// divergent tier logic compared to background.js.

// Guard: throw immediately if this module is accidentally loaded inside the extension
// context, where it would bypass asset integrity checks and run without the hardened
// input pipeline from background.js.
if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
  throw new Error(
    'analyzer.js must not run inside the browser extension. ' +
    'Use background.js for all production inference paths.'
  );
}

import { pipeline, env } from './lib/transformers.js';
import { cosineSimilarity, classifyTier, buildTierResult } from './lib/tier_logic.js';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('lib/');
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
env.backends.onnx.wasm.initWasmAsynchronously = false;

let extractor = null;


export async function initAnalyzer(progressCallback) {
  if (!extractor) {
    const modelPath = chrome.runtime.getURL('lib/models/all-MiniLM-L6-v2/');
    extractor = await pipeline('feature-extraction', modelPath, {
      progress_callback: progressCallback,
      device: 'wasm'
    });
  }
}

const MAX_PROMPT_CHARS = 10000;

export async function analyzePrompt(promptText) {
  if (!extractor) throw new Error('Call initAnalyzer() before analyzePrompt()');

  const cleanText = promptText.normalize('NFC').replace(/\0/g, '').slice(0, MAX_PROMPT_CHARS).trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  const totalWords = words.length;

  if (totalWords === 0) return null;

  const sentences = cleanText.split(/[.!?\n]+/).map(s => s.trim()).filter(Boolean);
  const coreInstruction = sentences[0] || cleanText;

  const output = await extractor(coreInstruction, { pooling: 'mean', normalize: true });
  const promptVector = Object.values(output.data);

  const lookupAnchor = "what is who wrote search summarize lookup find read identify translate list extract";
  const systemsAnchor = "create build write architecture devops compile configure script implement debug program logic code";

  const [lookupOutput, systemsOutput] = await Promise.all([
    extractor(lookupAnchor, { pooling: 'mean', normalize: true }),
    extractor(systemsAnchor, { pooling: 'mean', normalize: true })
  ]);

  const simToLookup = cosineSimilarity(promptVector, Object.values(lookupOutput.data));
  const simToSystems = cosineSimilarity(promptVector, Object.values(systemsOutput.data));

  const { baseTier, semanticReason } = classifyTier(simToLookup, simToSystems, totalWords);
  return buildTierResult(baseTier, semanticReason);
}
