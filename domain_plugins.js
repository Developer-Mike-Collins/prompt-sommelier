// ---------------------------------------------------------------------------
// Catalog origin allowlist — hard-coded; do not import from an external file.
// Any origin here must also appear in manifest.json host_permissions.
// ---------------------------------------------------------------------------
const CATALOG_ORIGINS_ALLOWLIST = [
  'https://llmsizer.dev',
  'https://plugins.llmsizer.dev'
];

export const DOMAIN_PLUGINS = [
  {
    id: 'openai-chat',
    label: 'OpenAI ChatGPT LoRA',
    domains: [/chat\.openai\.com|chatgpt\.com/i],
    topics: [],
    tier: 'Tier 2: Medium Efficiency Model',
    className: 'tier-2',
    reason: 'Applied the OpenAI chat domain plugin for prompt routing and response shaping.',
    lora: 'openai-chat-v1',
    promptBias: 'Prefer concise, structured, multi-turn chat reasoning.'
  },
  {
    id: 'claude-chat',
    label: 'Claude LoRA',
    domains: [/claude\.ai/i],
    topics: [],
    tier: 'Tier 3: Heavy Frontier Model',
    className: 'tier-3',
    reason: 'Applied the Claude domain plugin for deeper reasoning and long-context prompts.',
    lora: 'claude-reasoning-v1',
    promptBias: 'Prefer long-context, layered reasoning and careful synthesis.'
  },
  {
    id: 'gemini-chat',
    label: 'Gemini LoRA',
    domains: [/gemini\.google\.com/i],
    topics: [],
    tier: 'Tier 2: Medium Efficiency Model',
    className: 'tier-2',
    reason: 'Applied the Gemini domain plugin for fast, information-rich routing.',
    lora: 'gemini-flash-v1',
    promptBias: 'Prefer high-recall retrieval and compact explanation.'
  },
  {
    id: 'perplexity-chat',
    label: 'Perplexity LoRA',
    domains: [/perplexity\.ai/i],
    topics: [],
    tier: 'Tier 1: Lightweight Edge Model',
    className: 'tier-1',
    reason: 'Applied the Perplexity domain plugin for concise research-style guidance.',
    lora: 'perplexity-research-v1',
    promptBias: 'Prefer quick synthesis, references, and short answer formats.'
  }
];

// ---------------------------------------------------------------------------
// ReDoS guard — reject patterns that contain unbounded quantifiers (+, *, or
// {n,} without an upper bound). Built-in DOMAIN_PLUGINS use pre-compiled
// RegExp objects and bypass this check entirely. Plugin-supplied strings are
// domain/topic keyword matchers and have no legitimate need for unbounded
// repetition. The previous heuristic-based guard missed known ReDoS classes
// such as (a|aa)+b; this strict blanket ban eliminates the entire class.
// ---------------------------------------------------------------------------
const MAX_PATTERN_LENGTH = 200;

function isSafePattern(str) {
  if (str.length > MAX_PATTERN_LENGTH) return false;
  // Reject all quantifiers that can cause catastrophic backtracking.
  if (/[+*?]/.test(str)) return false;
  if (/\{/.test(str)) return false;
  // Reject any grouping — plugins have no legitimate need for capture groups,
  // and groups are the primary enabler of nested-alternation ReDoS.
  if (/\(/.test(str)) return false;
  return true;
}

export function normalizePattern(pattern) {
  if (pattern instanceof RegExp) return pattern;
  if (typeof pattern === 'string' && pattern.trim()) {
    if (!isSafePattern(pattern)) {
      console.warn('[LLMSizer] Rejected unsafe pattern:', pattern);
      return null;
    }
    return new RegExp(pattern, 'i');
  }
  return null;
}

// ---------------------------------------------------------------------------
// Plugin id/label allowlist regex — prevents prototype-pollution via crafted
// key strings and keeps ids predictable for lookup/deduplication.
// ---------------------------------------------------------------------------
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_LABEL_LENGTH = 128;
const MAX_LORA_LENGTH = 128;
const MAX_REASON_LENGTH = 500;
const MAX_PROMPT_BIAS_LENGTH = 500;

// ---------------------------------------------------------------------------
// Prototype-safe plugin sanitizer — copies only known keys into a null-
// prototype object to prevent __proto__ / constructor / prototype pollution.
// ---------------------------------------------------------------------------
function sanitizePlugin(p) {
  const id = typeof p.id === 'string' ? p.id : '';
  const label = typeof p.label === 'string' ? p.label.slice(0, MAX_LABEL_LENGTH) : '';
  if (!SAFE_ID_RE.test(id)) return null;
  if (!label.trim()) return null;

  const obj = Object.create(null);
  obj.id = id;
  obj.label = label;
  obj.domains = Array.isArray(p.domains) ? p.domains : [];
  obj.topics = Array.isArray(p.topics) ? p.topics : [];
  obj.tier = typeof p.tier === 'string' ? p.tier : undefined;
  obj.className = typeof p.className === 'string' ? p.className : undefined;
  obj.reason = typeof p.reason === 'string' ? p.reason.slice(0, MAX_REASON_LENGTH) : '';
  obj.lora = typeof p.lora === 'string' ? p.lora.slice(0, MAX_LORA_LENGTH) : null;
  obj.promptBias = typeof p.promptBias === 'string' ? p.promptBias.slice(0, MAX_PROMPT_BIAS_LENGTH) : '';
  return obj;
}

function normalizePlugins(plugins = []) {
  return (plugins || []).map((plugin) => {
    const safe = sanitizePlugin(plugin);
    if (!safe) return null;
    return {
      id: safe.id,
      label: safe.label,
      domains: safe.domains.map(normalizePattern).filter(Boolean),
      topics: safe.topics.map(normalizePattern).filter(Boolean),
      tier: safe.tier,
      className: safe.className,
      reason: safe.reason,
      lora: safe.lora,
      promptBias: safe.promptBias
    };
  }).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Regex matching wrapped in try/catch so a pathological pattern that somehow
// passes isSafePattern cannot hang the service worker.
// ---------------------------------------------------------------------------
function safeTest(pattern, str) {
  try {
    return pattern.test(str);
  } catch {
    return false;
  }
}

function matchesPlugin(plugin, targetUrl, promptText) {
  const domainMatch = (plugin.domains || []).some((p) => safeTest(p, targetUrl));
  const topicMatch = (plugin.topics || []).some((p) => safeTest(p, promptText));
  return domainMatch || topicMatch;
}

function normalizeCustomPlugin(plugin) {
  if (!plugin || typeof plugin !== 'object' || Array.isArray(plugin)) return null;

  return {
    ...plugin,
    domains: Array.isArray(plugin.domains)
      ? plugin.domains.map(normalizePattern).filter(Boolean)
      : [],
    topics: Array.isArray(plugin.topics)
      ? plugin.topics.map(normalizePattern).filter(Boolean)
      : []
  };
}

export function resolveDomainPlugin(url, promptText = '', customPlugins = []) {
  const target = url || '';
  const prompt = promptText || '';
  const pluginSet = [...DOMAIN_PLUGINS, ...(customPlugins || []).map(normalizeCustomPlugin).filter(Boolean)];
  return pluginSet.find((plugin) => matchesPlugin(plugin, target, prompt)) || null;
}

export function getDomainProfile(url, promptText = '', customPlugins = []) {
  const plugin = resolveDomainPlugin(url, promptText, customPlugins);
  if (!plugin) {
    return {
      isChatPage: false,
      vendor: 'General page',
      suggestion: 'No LLM chat page detected',
      detail: 'This heuristic only activates on common LLM chat domains.',
      lora: null
    };
  }
  return {
    isChatPage: true,
    vendor: plugin.label,
    suggestion: plugin.tier,
    detail: plugin.reason,
    lora: plugin.lora,
    promptBias: plugin.promptBias
  };
}

export function mergePluginCatalogs(...sources) {
  return sources.flatMap((source) => normalizePlugins(source || [])).filter(Boolean);
}

export function hasChromeStorage() {
  return typeof chrome !== 'undefined' && !!chrome.storage?.local;
}

function isAllowedCatalogUrl(rawUrl) {
  try {
    const { origin, protocol } = new URL(rawUrl);
    return protocol === 'https:' && CATALOG_ORIGINS_ALLOWLIST.includes(origin);
  } catch {
    return false;
  }
}

export const VALID_TIERS = new Set([
  'Tier 1: Lightweight Edge Model',
  'Tier 2: Medium Efficiency Model',
  'Tier 3: Heavy Frontier Model'
]);
export const VALID_CLASS_NAMES = new Set(['tier-1', 'tier-2', 'tier-3']);

// Maximum number of plugins accepted from storage/remote to limit blast radius
// of a poisoned payload.
const MAX_PLUGIN_COUNT = 50;

function isValidPluginShape(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
  if (typeof p.id !== 'string' || !SAFE_ID_RE.test(p.id)) return false;
  if (typeof p.label !== 'string' || !p.label.trim() || p.label.length > MAX_LABEL_LENGTH) return false;
  if (!Array.isArray(p.topics) && !Array.isArray(p.domains)) return false;
  if (p.tier !== undefined && !VALID_TIERS.has(p.tier)) return false;
  if (p.className !== undefined && !VALID_CLASS_NAMES.has(p.className)) return false;
  if (p.reason !== undefined && (typeof p.reason !== 'string' || p.reason.length > MAX_REASON_LENGTH)) return false;
  if (p.lora !== undefined && p.lora !== null && (typeof p.lora !== 'string' || p.lora.length > MAX_LORA_LENGTH)) return false;
  if (p.promptBias !== undefined && (typeof p.promptBias !== 'string' || p.promptBias.length > MAX_PROMPT_BIAS_LENGTH)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// In-memory cache with 60-second TTL.
// fetchInFlight prevents concurrent double-fetches from racing — a single
// Promise is shared across all concurrent callers until it resolves.
// ---------------------------------------------------------------------------
let pluginCache = null;
let pluginCacheExpiry = 0;
let fetchInFlight = null;

export function loadStoredPlugins() {
  if (!hasChromeStorage()) return Promise.resolve([]);

  const now = Date.now();
  if (pluginCache && now < pluginCacheExpiry) return Promise.resolve(pluginCache);
  if (fetchInFlight) return fetchInFlight;

  fetchInFlight = _fetchPlugins().finally(() => { fetchInFlight = null; });
  return fetchInFlight;
}

async function _fetchPlugins() {
  const now = Date.now();

  const data = await new Promise((resolve) => {
    chrome.storage.local.get(['llmSizerPlugins', 'llmSizerPluginCatalogUrl'], resolve);
  });

  const localPlugins = Array.isArray(data.llmSizerPlugins)
    ? data.llmSizerPlugins.slice(0, MAX_PLUGIN_COUNT).filter(isValidPluginShape)
    : [];
  const remotePlugins = [];

  if (data.llmSizerPluginCatalogUrl) {
    if (!isAllowedCatalogUrl(data.llmSizerPluginCatalogUrl)) {
      console.warn('[LLMSizer] Catalog URL not in allowlist, skipping:', data.llmSizerPluginCatalogUrl);
    } else {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const response = await fetch(data.llmSizerPluginCatalogUrl, {
          signal: controller.signal,
          referrerPolicy: 'no-referrer',
          credentials: 'omit',
          redirect: 'error'
        });
        clearTimeout(timeout);
        if (response.ok) {
          const ct = response.headers.get('content-type') || '';
          if (!ct.includes('application/json')) throw new Error('Unexpected catalog content-type');
          const json = await response.json();
          const candidates = Array.isArray(json) ? json : (json.plugins || json.items || []);
          const valid = candidates.slice(0, MAX_PLUGIN_COUNT).filter(isValidPluginShape);
          if (valid.length !== Math.min(candidates.length, MAX_PLUGIN_COUNT)) {
            console.warn(`[LLMSizer] Dropped ${candidates.length - valid.length} invalid plugin(s) from remote catalog.`);
          }
          remotePlugins.push(...valid);
        }
      } catch (error) {
        console.warn('[LLMSizer] Failed to load plugin catalog:', error);
      }
    }
  }

  const combined = [...localPlugins, ...remotePlugins].slice(0, MAX_PLUGIN_COUNT);
  pluginCache = normalizePlugins(combined);
  pluginCacheExpiry = now + 60000;
  return pluginCache;
}

// Invalidate cache when storage changes so new plugins are picked up promptly
if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.llmSizerPlugins || changes.llmSizerPluginCatalogUrl)) {
      pluginCache = null;
      pluginCacheExpiry = 0;
      // Do NOT clear fetchInFlight here. If a fetch is in progress, let it
      // complete and write its result. The expired cache will trigger a fresh
      // fetch on the next loadStoredPlugins() call.
    }
  });
}
