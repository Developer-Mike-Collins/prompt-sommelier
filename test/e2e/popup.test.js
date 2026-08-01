import { test, expect } from '@playwright/test';
import { launchWithExtension, openPopup } from './helpers.js';

// One persistent browser context is shared across all popup tests for speed.
let context;
let extensionId;
let popup;

test.beforeAll(async () => {
  ({ context, extensionId } = await launchWithExtension());
  popup = await openPopup(context, extensionId);
  // Wait for the popup to finish its initial chrome.tabs.query + getDomainProfile pass
  await popup.waitForLoadState('domcontentloaded');
});

test.afterAll(async () => {
  await context.close();
});

// ---------------------------------------------------------------------------
// Basic structure
// ---------------------------------------------------------------------------

test('popup renders the analyze button', async () => {
  await expect(popup.locator('#analyzeBtn')).toBeVisible();
});

test('popup renders the prompt textarea', async () => {
  await expect(popup.locator('#promptInput')).toBeVisible();
});

test('popup renders the page hint area', async () => {
  await expect(popup.locator('#pageHint')).toBeVisible();
});

test('popup result box is hidden before analysis', async () => {
  await expect(popup.locator('#resultBox')).toBeHidden();
});

// ---------------------------------------------------------------------------
// Model loading state
// ---------------------------------------------------------------------------

test('analyze button is disabled while model is loading', async () => {
  // Immediately after open the model is likely still loading; button should
  // be disabled or show the loading label.
  const btn = popup.locator('#analyzeBtn');
  const isDisabled = await btn.isDisabled();
  const label = await btn.innerText();
  // Either disabled OR labelled as loading is acceptable
  const isLoading = label.toLowerCase().includes('loading') || isDisabled;
  expect(isLoading).toBe(true);
});

// ---------------------------------------------------------------------------
// Prompt analysis — wait for model ready then submit
// ---------------------------------------------------------------------------

test('analyze button becomes enabled once model is ready', async () => {
  const btn = popup.locator('#analyzeBtn');
  // The model can take up to 20 s on a cold start
  await expect(btn).toBeEnabled({ timeout: 25000 });
});

test('submitting a short lookup prompt shows a tier result', async () => {
  const btn = popup.locator('#analyzeBtn');
  await expect(btn).toBeEnabled({ timeout: 25000 });

  await popup.fill('#promptInput', 'Who wrote Hamlet?');
  await btn.click();

  await expect(popup.locator('#resultBox')).toBeVisible({ timeout: 20000 });
  const tierText = await popup.locator('#tierTitle').innerText();
  expect(tierText).toMatch(/Tier \d/);
});

test('submitting a code generation prompt shows a tier result', async () => {
  const btn = popup.locator('#analyzeBtn');
  await expect(btn).toBeEnabled({ timeout: 25000 });

  await popup.fill('#promptInput', 'Write a Python FastAPI service with JWT authentication and PostgreSQL.');
  await btn.click();

  await expect(popup.locator('#resultBox')).toBeVisible({ timeout: 20000 });
  const tierText = await popup.locator('#tierTitle').innerText();
  expect(tierText).toMatch(/Tier \d/);
});

test('result box shows a reason string', async () => {
  const reason = await popup.locator('#tierReason').innerText();
  expect(reason.length).toBeGreaterThan(10);
});
