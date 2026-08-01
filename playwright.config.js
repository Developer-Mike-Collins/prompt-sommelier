import { defineConfig } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extensionPath = __dirname;

export default defineConfig({
  testDir: './test/e2e',
  timeout: 30000,
  use: {
    // Launch Chromium with the extension loaded
    // Playwright does not support Firefox/Safari extension testing yet
    browserName: 'chromium',
    launchOptions: {
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
      headless: false, // extensions require a headed browser in Chromium
    },
  },
  reporter: [['list'], ['html', { open: 'never' }]],
});
