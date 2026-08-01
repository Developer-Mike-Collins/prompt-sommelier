# Plugins

LLM Sizer has two types of plugins and one distribution format. You do not need a build step or any registration to write or use a plugin.

---

## Plugin types

### Domain plugin

Activates when the user is on a specific website. Use this for known LLM hosts.

```js
{
  id: 'my-llm-site',           // unique string, no spaces
  label: 'My LLM Site',        // shown in the overlay and popup
  domains: [/myllmsite\.com/i],// array of RegExp or string host patterns
  topics: [],
  tier: 'Tier 2: Medium Efficiency Model',
  className: 'tier-2',         // 'tier-1' | 'tier-2' | 'tier-3'
  reason: 'Explanation shown to the user.',
  lora: 'my-lora-v1',          // LoRA routing hint (string or null)
  promptBias: 'Prefer concise answers.'
}
```

### Topic plugin

Activates when the prompt text matches a keyword or regex. Use this for subject-matter routing regardless of which site the user is on.

```js
{
  id: 'rust-dev',
  label: 'Rust Development',
  domains: [],                 // leave empty to match any site
  topics: [/\brust\b/i, /cargo/i, /tokio/i],
  tier: 'Tier 3: Heavy Frontier Model',
  className: 'tier-3',
  reason: 'Applied the Rust topic plugin for systems-level guidance.',
  lora: 'rust-dev-v1',
  promptBias: 'Prefer idiomatic Rust, ownership patterns, and async runtimes.'
}
```

### Marketplace manifest

A JSON array of plugin objects that can be loaded from a local file or hosted URL. The extension fetches the catalog from the URL stored in `chrome.storage.local.llmSizerPluginCatalogUrl`. See [marketplace/example-topic-plugins.json](marketplace/example-topic-plugins.json) for a working example.

---

## Field reference

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | string | yes | Unique identifier. Use kebab-case. |
| `label` | string | yes | Human-readable name shown in the UI. |
| `domains` | RegExp[] or string[] | yes | URL host patterns. Empty array = match any site. |
| `topics` | RegExp[] or string[] | yes | Prompt keyword patterns. Empty array = never match on topic. |
| `tier` | string | yes | Must be one of the three valid tier strings (see below). |
| `className` | string | yes | `'tier-1'`, `'tier-2'`, or `'tier-3'`. |
| `reason` | string | yes | Displayed to the user as the routing justification. |
| `lora` | string or null | yes | LoRA profile hint. Use `null` if not applicable. |
| `promptBias` | string | yes | Guidance passed to the routing engine. Use `''` if not applicable. |

**Valid tier strings:**

- `'Tier 1: Lightweight Edge Model'`
- `'Tier 2: Medium Efficiency Model'`
- `'Tier 3: Heavy Frontier Model'`

---

## Publishing a plugin

### Option 1 — Submit a built-in plugin (PR)

If your plugin covers a domain or topic that would be broadly useful, submit a pull request adding it to `DOMAIN_PLUGINS` in [domain_plugins.js](../domain_plugins.js).

1. Fork the repository on GitHub.
2. Add your plugin object to the `DOMAIN_PLUGINS` array.
3. Add a test case to [test/domain_plugins.test.js](../test/domain_plugins.test.js) that confirms the plugin matches its intended URL or prompt.
4. Run `npm test` and confirm all tests pass.
5. Open a pull request with a short description of what the plugin does and why it belongs in the built-in set.

### Option 2 — Publish a marketplace manifest (self-hosted)

Host a JSON file containing an array of plugin objects at any HTTPS URL. Users load it by setting `llmSizerPluginCatalogUrl` in `chrome.storage.local`.

The URL must match an origin in `CATALOG_ORIGINS_ALLOWLIST` in the user's local `config.js`. This is intentional — users control which catalog hosts they trust.

**To propose adding your host to the default allowlist**, open a GitHub issue with:
- Your catalog URL
- A description of the plugins it contains
- Evidence of ownership (e.g. a DNS TXT record or GitHub Pages link)

### Option 3 — Distribute a JSON file directly

Share a `.json` file containing your plugin array. Users can load it by:

1. Opening the browser console on any page.
2. Running:
```js
chrome.storage.local.set({ llmSizerPlugins: [ /* your plugin objects */ ] });
```

No catalog URL or allowlist entry is needed for local installs.

---

## Companion integrations

- **Rider:** see [rider/README.md](rider/README.md)
- **Claude Code / CLI:** see [claude-code/README.md](claude-code/README.md)
- **Aider:** see [aider/README.md](aider/README.md)
- **Jupyter:** see [../jupyter-extension/README.md](../jupyter-extension/README.md)
