#!/usr/bin/env node
/**
 * Copies shared extension files into the firefox/ directory so the Firefox
 * manifest can reference them without ../ relative paths.
 *
 * Run before packaging: node scripts/build-firefox.js
 * Output directory:     firefox/dist/  (gitignored)
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'fs';
import { basename, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT = join(ROOT, 'firefox', 'dist');

const SHARED_FILES = [
  'background.js',
  'popup.html',
  'popup.js',
  'content-overlay.js',
  'domain_plugins.js',
];

const SHARED_DIRS = [
  'lib',
];

const FIREFOX_ONLY = [
  join(ROOT, 'firefox', 'manifest.json'),
];

function copyFile(src, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
}

function copyDir(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, destPath);
    else copyFile(srcPath, destPath);
  }
}

// Clean output
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });

for (const file of SHARED_FILES) {
  copyFile(join(ROOT, file), join(OUT, file));
  console.log(`  copied ${file}`);
}

for (const dir of SHARED_DIRS) {
  copyDir(join(ROOT, dir), join(OUT, dir));
  console.log(`  copied ${dir}/`);
}

for (const file of FIREFOX_ONLY) {
  const dest = join(OUT, basename(file));
  copyFile(file, dest);
  console.log(`  copied ${basename(file)}`);
}

console.log(`\nFirefox build ready at: ${OUT}`);
console.log('Package the contents of firefox/dist/ as your Firefox extension.');
