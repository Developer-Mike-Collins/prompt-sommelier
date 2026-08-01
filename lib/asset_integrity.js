// SHA-256 integrity verification for bundled WASM and ONNX model assets.
// Hashes are generated at release time (see scripts/generate-hashes.js).
//
// FAIL-CLOSED: fetchVerifiedAsset() throws if the path is not in ASSET_HASHES.
// To add a new asset to the verified set: add its path to ASSET_HASHES and to
// the ASSETS array in scripts/generate-hashes.js, then regenerate.

const ASSET_HASHES = {
  'lib/transformers.js': 'sha256-PUxTf1wswWmDQFi94R1dJf6pEPANkqMuyXm4M0Ybs7Q=',
  'lib/ort-wasm.wasm': 'sha256-3Dh7h2t+po0wvpSmGdfW8O3+md8G7bsd0EYUZahwkZo=',
  'lib/ort-wasm-simd.wasm': 'sha256-CFV1n7DvhtTGTfHMqqvq0OxAKmimWK0QfPLjYWtf1I8=',
  'lib/models/all-MiniLM-L6-v2/onnx/model_quantized.onnx': 'sha256-r9tvGg5FtxXQu5sRdy8DLDmbq9I7/DH+0cFwr8hIvbE=',
};

async function sha256Base64(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return 'sha256-' + btoa(binary);
}

/**
 * Fetch an extension asset, verify its SHA-256 hash if a known hash exists,
 * and return the ArrayBuffer. Throws if the hash does not match.
 */
export async function fetchVerifiedAsset(relativePath) {
  const url = chrome.runtime.getURL(relativePath);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch asset: ${relativePath}`);
  const buffer = await response.arrayBuffer();

  const expected = ASSET_HASHES[relativePath];
  if (!expected) {
    throw new Error(
      `No integrity hash registered for asset: ${relativePath}.\n` +
      'Add its SHA-256 hash to ASSET_HASHES in lib/asset_integrity.js and ' +
      'regenerate via scripts/generate-hashes.js before use.'
    );
  }

  const actual = await sha256Base64(buffer);
  if (actual !== expected) {
    throw new Error(
      `Asset integrity check failed for ${relativePath}.\n` +
      `Expected: ${expected}\nActual:   ${actual}\n` +
      'The extension assets may have been tampered with. Reinstall the extension.'
    );
  }

  return buffer;
}
