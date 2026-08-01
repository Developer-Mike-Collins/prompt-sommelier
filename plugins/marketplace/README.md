# Topic Plugin Marketplace

The extension now supports topic/domain plugins in two ways:

1. Local user-defined plugins stored in `chrome.storage.local` under `llmSizerPlugins`.
2. Remote plugin catalog manifests fetched from `llmSizerPluginCatalogUrl`.

Example manifest shape:

[
  {
    "id": "python-aws",
    "label": "Python + AWS",
    "domains": ["https://example.com"],
    "topics": ["python", "aws", "lambda"],
    "tier": "Tier 3: Specialized Dev Model",
    "className": "tier-3",
    "reason": "Applied the Python/AWS plugin for backend deployment guidance.",
    "lora": "python-aws-dev-v1",
    "promptBias": "Prefer Python, AWS deployment, and production-ready code patterns."
  }
]

You can create your own plugin JSON and either:
- save it to `chrome.storage.local.llmSizerPlugins`, or
- point `llmSizerPluginCatalogUrl` at a hosted JSON manifest.
