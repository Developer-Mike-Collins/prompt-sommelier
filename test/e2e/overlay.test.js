import { test, expect } from '@playwright/test';
import { launchWithExtension } from './helpers.js';

// Each LLM domain is tested in its own browser context so the content script
// sees the correct URL and the overlay reflects the right plugin.
const LLM_PAGES = [
  {
    label: 'ChatGPT',
    // Playwright navigates to a real URL; we use a mock page that just sets
    // document.location via a data: URI trick.  For full E2E runs against live
    // sites, replace with real URLs and guard behind an env flag.
    url: 'https://chat.openai.com',
    expectedVendor: 'OpenAI ChatGPT LoRA',
    expectedTier: 'Tier 2',
  },
  {
    label: 'Claude',
    url: 'https://claude.ai',
    expectedVendor: 'Claude LoRA',
    expectedTier: 'Tier 3',
  },
  {
    label: 'Gemini',
    url: 'https://gemini.google.com',
    expectedVendor: 'Gemini LoRA',
    expectedTier: 'Tier 2',
  },
  {
    label: 'Perplexity',
    url: 'https://www.perplexity.ai',
    expectedVendor: 'Perplexity LoRA',
    expectedTier: 'Tier 1',
  },
];

for (const site of LLM_PAGES) {
  test(`overlay appears on ${site.label} and shows correct plugin label`, async () => {
    const { context } = await launchWithExtension();

    try {
      const page = await context.newPage();

      // Navigate to the real LLM page. The content script fires on document_idle.
      // If the site requires login, the overlay still renders based on the URL.
      await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 20000 });

      // The overlay root is injected by content-overlay.js
      const overlay = page.locator('#llmsizer-overlay-root');
      await expect(overlay).toBeAttached({ timeout: 8000 });

      // The vendor label is set via textContent — confirm it matches the plugin
      const vendor = page.locator('#llmsizer-vendor');
      await expect(vendor).toHaveText(site.expectedVendor, { timeout: 5000 });

      // The suggestion span should reference the expected tier
      const suggestion = page.locator('#llmsizer-suggestion');
      await expect(suggestion).toContainText(site.expectedTier, { timeout: 5000 });
    } finally {
      await context.close();
    }
  });
}

test('overlay does not appear on a non-LLM page', async () => {
  const { context } = await launchWithExtension();
  try {
    const page = await context.newPage();
    await page.goto('https://example.com', { waitUntil: 'domcontentloaded', timeout: 10000 });

    // Give the content script time to run
    await page.waitForTimeout(2000);

    // Overlay root should still be injected (it always injects when enabled)
    // but the vendor text should show "General page"
    const vendor = page.locator('#llmsizer-vendor');
    await expect(vendor).toHaveText('General page', { timeout: 5000 });
  } finally {
    await context.close();
  }
});

test('overlay pill button toggles the panel', async () => {
  const { context } = await launchWithExtension();
  try {
    const page = await context.newPage();
    await page.goto('https://claude.ai', { waitUntil: 'domcontentloaded', timeout: 20000 });

    const overlay = page.locator('#llmsizer-overlay-root');
    await expect(overlay).toBeAttached({ timeout: 8000 });

    const pill = page.locator('#llmsizer-pill');
    const panel = overlay.locator('div').first();

    // Click pill to hide panel
    await pill.click();
    await expect(panel).toBeHidden({ timeout: 3000 });

    // Click pill again to show panel
    await pill.click();
    await expect(panel).toBeVisible({ timeout: 3000 });
  } finally {
    await context.close();
  }
});
