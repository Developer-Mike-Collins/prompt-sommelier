import test from 'node:test';
import assert from 'node:assert/strict';

import { cosineSimilarity, classifyTier, buildTierResult } from '../lib/tier_logic.js';

// ---------------------------------------------------------------------------
// cosineSimilarity
// ---------------------------------------------------------------------------

test('cosineSimilarity returns 1.0 for identical non-zero vectors', () => {
  const v = [0.5, 0.5, 0.5, 0.5];
  assert.ok(Math.abs(cosineSimilarity(v, v) - 1.0) < 1e-6);
});

test('cosineSimilarity returns 0 for orthogonal vectors', () => {
  const a = [1, 0, 0];
  const b = [0, 1, 0];
  assert.ok(Math.abs(cosineSimilarity(a, b)) < 1e-6);
});

test('cosineSimilarity returns -1.0 for opposite vectors', () => {
  const a = [1, 0];
  const b = [-1, 0];
  assert.ok(Math.abs(cosineSimilarity(a, b) - (-1.0)) < 1e-6);
});

test('cosineSimilarity returns 0 when vecA is all zeros (no NaN)', () => {
  const result = cosineSimilarity([0, 0, 0], [1, 2, 3]);
  assert.equal(result, 0);
  assert.ok(!Number.isNaN(result));
});

test('cosineSimilarity returns 0 when vecB is all zeros (no NaN)', () => {
  const result = cosineSimilarity([1, 2, 3], [0, 0, 0]);
  assert.equal(result, 0);
  assert.ok(!Number.isNaN(result));
});

test('cosineSimilarity returns 0 when both vectors are all zeros', () => {
  const result = cosineSimilarity([0, 0], [0, 0]);
  assert.equal(result, 0);
});

test('cosineSimilarity handles single-element vectors', () => {
  assert.ok(Math.abs(cosineSimilarity([3], [3]) - 1.0) < 1e-6);
  assert.ok(Math.abs(cosineSimilarity([1], [-1]) - (-1.0)) < 1e-6);
});

// ---------------------------------------------------------------------------
// classifyTier — semantic similarity thresholds
// ---------------------------------------------------------------------------

test('classifyTier returns Tier 1 when lookup similarity dominates', () => {
  // simToSystems NOT > simToLookup + 0.05
  const { baseTier } = classifyTier(0.8, 0.7, 10);
  assert.equal(baseTier, 1);
});

test('classifyTier returns Tier 2 when systems similarity is clearly higher', () => {
  const { baseTier } = classifyTier(0.5, 0.65, 10);
  assert.equal(baseTier, 2);
});

test('classifyTier does not promote to Tier 2 when difference is exactly 0.05', () => {
  // requires STRICTLY greater than +0.05
  const { baseTier } = classifyTier(0.5, 0.55, 10);
  assert.equal(baseTier, 1);
});

test('classifyTier promotes Tier-2 prompt to Tier 3 when word count exceeds 400', () => {
  const { baseTier } = classifyTier(0.5, 0.65, 401);
  assert.equal(baseTier, 3);
});

test('classifyTier promotes Tier-1 prompt to Tier 3 when word count exceeds 400', () => {
  const { baseTier } = classifyTier(0.8, 0.5, 401);
  assert.equal(baseTier, 3);
});

test('classifyTier keeps Tier 1 for short lookup prompt', () => {
  const { baseTier } = classifyTier(0.9, 0.3, 30);
  assert.equal(baseTier, 1);
});

test('classifyTier keeps Tier 2 for medium-length systems prompt (<=400 words)', () => {
  const { baseTier } = classifyTier(0.4, 0.6, 200);
  assert.equal(baseTier, 2);
});

test('classifyTier includes word count in reason for large prompts', () => {
  const { semanticReason } = classifyTier(0.5, 0.65, 450);
  assert.ok(semanticReason.includes('450 words'));
});

test('classifyTier reason reflects lookup classification for Tier 1', () => {
  const { semanticReason } = classifyTier(0.9, 0.3, 10);
  assert.ok(semanticReason.includes('retrieval'));
});

test('classifyTier reason reflects systems classification for Tier 2', () => {
  const { semanticReason } = classifyTier(0.4, 0.6, 10);
  assert.ok(semanticReason.includes('programmatic'));
});

// ---------------------------------------------------------------------------
// buildTierResult — output shape
// ---------------------------------------------------------------------------

test('buildTierResult Tier 1 has correct tier string and className', () => {
  const result = buildTierResult(1, 'test reason');
  assert.equal(result.className, 'tier-1');
  assert.ok(result.tier.startsWith('Tier 1'));
  assert.ok(result.reason.includes('test reason'));
});

test('buildTierResult Tier 2 has correct tier string and className', () => {
  const result = buildTierResult(2, 'test reason');
  assert.equal(result.className, 'tier-2');
  assert.ok(result.tier.startsWith('Tier 2'));
});

test('buildTierResult Tier 3 has correct tier string and className', () => {
  const result = buildTierResult(3, 'test reason');
  assert.equal(result.className, 'tier-3');
  assert.ok(result.tier.startsWith('Tier 3'));
});

test('buildTierResult result always has tier, className, and reason fields', () => {
  for (const tier of [1, 2, 3]) {
    const result = buildTierResult(tier, 'r');
    assert.ok('tier' in result);
    assert.ok('className' in result);
    assert.ok('reason' in result);
  }
});
