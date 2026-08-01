// Run this script after fetching the model and WASM assets to generate
// the SHA-256 hashes for lib/asset_integrity.js.
//
// Usage:
//   node scripts/generate-hashes.js
//
// Paste the output into the ASSET_HASHES object in lib/asset_integrity.js
// before building a release zip.

import { readFile } from 'fs/promises';
import { createHash } from 'crypto';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const ASSETS = [
  // JS bundle — must be listed first; it is integrity-checked before dynamic import()
  'lib/transformers.js',
  // WASM runtimes (onnxruntime-web 1.14.x, non-asyncify CPU build).
  // numThreads=1 loads ort-wasm-simd.wasm; ort-wasm.wasm is the non-SIMD fallback.
  'lib/ort-wasm.wasm',
  'lib/ort-wasm-simd.wasm',
  // ONNX model
  'lib/models/all-MiniLM-L6-v2/onnx/model_quantized.onnx',
];

for (const asset of ASSETS) {
  try {
    const buf = await readFile(join(root, asset));
    const hash = 'sha256-' + createHash('sha256').update(buf).digest('base64');
    console.log(`  '${asset}': '${hash}',`);
  } catch {
    console.warn(`  // MISSING: ${asset}`);
  }
}
