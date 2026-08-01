# Rider companion plan

This folder is a starting point for a JetBrains Rider companion for LLM Sizer.

## Proposed integration
- Add a Rider tool window that shows the same page heuristic and model-tier suggestion summary.
- Reuse the same heuristic logic from the browser extension for prompt classification.
- Optionally expose a quick action to send the current file or selection to the same routing engine.

## Implementation path
1. Create a Rider plugin project in IntelliJ Platform SDK.
2. Add a tool window with the current suggestion chip and prompt input.
3. Wire the background classifier into the plugin via the same JS/TS logic or a small backend service.
4. Package and test under Rider/IntelliJ.
