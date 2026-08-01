// Pure tier-classification helpers, extracted so they can be unit-tested
// without loading the ONNX pipeline.

export function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function classifyTier(simToLookup, simToSystems, totalWords) {
  let baseTier = 1;
  let semanticReason = 'Identified as a direct information retrieval request.';

  if (simToSystems > simToLookup + 0.05) {
    baseTier = 2;
    semanticReason = 'Identified as a programmatic or architectural generation task.';
  }

  if (totalWords > 400 && baseTier > 1) {
    baseTier = 3;
    semanticReason += ` Large context window detected (${totalWords} words).`;
  } else if (totalWords > 400 && baseTier === 1) {
    baseTier = 3;
    semanticReason += ` Large context window detected (${totalWords} words).`;
  }

  return { baseTier, semanticReason };
}

export function buildTierResult(baseTier, semanticReason) {
  if (baseTier === 3) {
    return {
      tier: 'Tier 3: Heavy Frontier Model',
      className: 'tier-3',
      reason: semanticReason + ' Requires intense attention to nested functional layers (e.g., Claude 3.5 Sonnet, GPT-4o).'
    };
  }
  if (baseTier === 2) {
    return {
      tier: 'Tier 2: Medium Efficiency Model',
      className: 'tier-2',
      reason: semanticReason + ' Optimized for moderate logic or code layouts (e.g., Gemini 1.5 Flash).'
    };
  }
  return {
    tier: 'Tier 1: Lightweight Edge Model',
    className: 'tier-1',
    reason: semanticReason + ' Readily addressed via low-parameter engines (e.g., Llama-3-8B, GPT-4o-mini).'
  };
}
