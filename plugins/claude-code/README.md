# Claude Code / CLI companion plan

This folder is a starting point for a lightweight Claude Code or CLI-style companion for LLM Sizer.

## Proposed integration
- Add a small command-line or editor command that analyzes the current prompt or file context.
- Return the same model-tier suggestion the browser extension uses.
- Make it easy to paste the result into a chat or coding session.

## Implementation path
1. Wrap the current prompt-classification heuristic in a small reusable service.
2. Expose it through a CLI or command plugin.
3. Add a simple output format: tier, confidence, and suggested model family.
4. Integrate with Claude Code or other local assistant workflows as a helper command.
