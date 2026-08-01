import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DOMAIN_PLUGINS,
  resolveDomainPlugin,
  getDomainProfile,
  mergePluginCatalogs,
  normalizePattern,
} from '../domain_plugins.js';

// ---------------------------------------------------------------------------
// Built-in domain plugins
// ---------------------------------------------------------------------------

test('resolves openai-chat plugin for chat.openai.com', () => {
  const plugin = resolveDomainPlugin('https://chat.openai.com/chat', '');
  assert.ok(plugin, 'expected a plugin match');
  assert.equal(plugin.id, 'openai-chat');
  assert.equal(plugin.className, 'tier-2');
});

test('resolves openai-chat plugin for chatgpt.com', () => {
  const plugin = resolveDomainPlugin('https://chatgpt.com', '');
  assert.ok(plugin);
  assert.equal(plugin.id, 'openai-chat');
});

test('resolves claude-chat plugin for claude.ai', () => {
  const plugin = resolveDomainPlugin('https://claude.ai/new', '');
  assert.ok(plugin);
  assert.equal(plugin.id, 'claude-chat');
  assert.equal(plugin.className, 'tier-3');
});

test('resolves gemini-chat plugin for gemini.google.com', () => {
  const plugin = resolveDomainPlugin('https://gemini.google.com/app', '');
  assert.ok(plugin);
  assert.equal(plugin.id, 'gemini-chat');
  assert.equal(plugin.className, 'tier-2');
});

test('resolves perplexity-chat plugin for perplexity.ai', () => {
  const plugin = resolveDomainPlugin('https://www.perplexity.ai/', '');
  assert.ok(plugin);
  assert.equal(plugin.id, 'perplexity-chat');
  assert.equal(plugin.className, 'tier-1');
});

test('returns null for an unknown domain with no matching prompt', () => {
  const plugin = resolveDomainPlugin('https://news.ycombinator.com', 'hello world');
  assert.equal(plugin, null);
});

// ---------------------------------------------------------------------------
// getDomainProfile shape
// ---------------------------------------------------------------------------

test('getDomainProfile returns isChatPage true for a known LLM domain', () => {
  const profile = getDomainProfile('https://claude.ai', '');
  assert.equal(profile.isChatPage, true);
  assert.equal(typeof profile.vendor, 'string');
  assert.equal(typeof profile.suggestion, 'string');
  assert.equal(typeof profile.detail, 'string');
  assert.equal(typeof profile.lora, 'string');
});

test('getDomainProfile returns isChatPage false for an unknown domain', () => {
  const profile = getDomainProfile('https://example.com', '');
  assert.equal(profile.isChatPage, false);
  assert.equal(profile.lora, null);
});

// ---------------------------------------------------------------------------
// Custom domain plugins
// ---------------------------------------------------------------------------

test('custom domain plugin matches by URL host pattern', () => {
  const custom = [{
    id: 'my-domain',
    label: 'My Domain',
    domains: [/mydomain\.com/i],
    topics: [],
    tier: 'Tier 1: Lightweight Edge Model',
    className: 'tier-1',
    reason: 'Custom domain match.',
    lora: 'my-lora-v1',
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('https://mydomain.com/page', '', custom);
  assert.ok(plugin);
  assert.equal(plugin.id, 'my-domain');
});

test('custom domain plugin supplied as string pattern is normalized to RegExp', () => {
  const custom = [{
    id: 'string-pattern',
    label: 'String Pattern Plugin',
    domains: ['stringhost\\.io'],
    topics: [],
    tier: 'Tier 2: Medium Efficiency Model',
    className: 'tier-2',
    reason: 'String pattern match.',
    lora: null,
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('https://stringhost.io/path', '', custom);
  assert.ok(plugin);
  assert.equal(plugin.id, 'string-pattern');
});

// ---------------------------------------------------------------------------
// Topic plugins
// ---------------------------------------------------------------------------

test('topic plugin matches when prompt contains a keyword', () => {
  const custom = [{
    id: 'python-dev',
    label: 'Python Dev',
    domains: [],
    topics: [/python/i, /fastapi/i],
    tier: 'Tier 3: Heavy Frontier Model',
    className: 'tier-3',
    reason: 'Python topic match.',
    lora: 'python-dev-v1',
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('https://any.com', 'Write a FastAPI endpoint in Python', custom);
  assert.ok(plugin);
  assert.equal(plugin.id, 'python-dev');
});

test('topic plugin does not match when prompt has no relevant keywords', () => {
  const custom = [{
    id: 'aws-ops',
    label: 'AWS Ops',
    domains: [],
    topics: [/\baws\b/i, /lambda/i],
    tier: 'Tier 2: Medium Efficiency Model',
    className: 'tier-2',
    reason: 'AWS topic match.',
    lora: 'aws-ops-v1',
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('https://any.com', 'Tell me a joke', custom);
  assert.equal(plugin, null);
});

test('topic plugin with string topic pattern is normalized', () => {
  const custom = [{
    id: 'react-dev',
    label: 'React Dev',
    domains: [],
    topics: ['react', 'nextjs'],
    tier: 'Tier 2: Medium Efficiency Model',
    className: 'tier-2',
    reason: 'React topic match.',
    lora: 'react-dev-v1',
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('', 'Build a React component with Next.js', custom);
  assert.ok(plugin);
  assert.equal(plugin.id, 'react-dev');
});

// ---------------------------------------------------------------------------
// Built-in plugins take precedence over custom plugins
// ---------------------------------------------------------------------------

test('built-in plugin wins over a custom plugin for the same domain', () => {
  const custom = [{
    id: 'custom-openai',
    label: 'Custom OpenAI Override',
    domains: [/chat\.openai\.com/i],
    topics: [],
    tier: 'Tier 1: Lightweight Edge Model',
    className: 'tier-1',
    reason: 'Should not win.',
    lora: null,
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('https://chat.openai.com', '', custom);
  assert.equal(plugin.id, 'openai-chat');
});

// ---------------------------------------------------------------------------
// mergePluginCatalogs
// ---------------------------------------------------------------------------

test('mergePluginCatalogs combines two arrays and normalizes patterns', () => {
  const a = [{ id: 'a', label: 'A', domains: ['asite\\.com'], topics: [], tier: 'Tier 1: Lightweight Edge Model', className: 'tier-1', reason: '', lora: null, promptBias: '' }];
  const b = [{ id: 'b', label: 'B', domains: [], topics: ['kubernetes'], tier: 'Tier 2: Medium Efficiency Model', className: 'tier-2', reason: '', lora: null, promptBias: '' }];
  const merged = mergePluginCatalogs(a, b);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'a');
  assert.equal(merged[1].id, 'b');
  assert.ok(merged[0].domains[0] instanceof RegExp);
  assert.ok(merged[1].topics[0] instanceof RegExp);
});

test('mergePluginCatalogs handles undefined/null sources gracefully', () => {
  const result = mergePluginCatalogs(null, undefined, []);
  assert.deepEqual(result, []);
});

// ---------------------------------------------------------------------------
// isValidPluginShape (tested indirectly via loadStoredPlugins edge cases)
// and pattern edge cases
// ---------------------------------------------------------------------------

test('resolveDomainPlugin handles empty url and prompt without throwing', () => {
  assert.doesNotThrow(() => resolveDomainPlugin('', '', []));
  assert.doesNotThrow(() => resolveDomainPlugin(null, null, []));
  assert.doesNotThrow(() => resolveDomainPlugin(undefined, undefined, []));
});

test('plugin with no domains and no topics never matches', () => {
  const custom = [{
    id: 'empty',
    label: 'Empty',
    domains: [],
    topics: [],
    tier: 'Tier 1: Lightweight Edge Model',
    className: 'tier-1',
    reason: '',
    lora: null,
    promptBias: ''
  }];
  const plugin = resolveDomainPlugin('https://anything.com', 'any prompt', custom);
  assert.equal(plugin, null);
});

test('all built-in plugins have required fields', () => {
  const required = ['id', 'label', 'domains', 'topics', 'tier', 'className', 'reason', 'lora', 'promptBias'];
  for (const plugin of DOMAIN_PLUGINS) {
    for (const field of required) {
      assert.ok(Object.prototype.hasOwnProperty.call(plugin, field), `plugin "${plugin.id}" missing field "${field}"`);
    }
    assert.ok(Array.isArray(plugin.domains), `plugin "${plugin.id}": domains must be an array`);
    assert.ok(Array.isArray(plugin.topics), `plugin "${plugin.id}": topics must be an array`);
  }
});
