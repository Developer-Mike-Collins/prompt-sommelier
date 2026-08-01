# Compatibility plan

## Chrome
- The existing [manifest.json](manifest.json) is already MV3-compatible and suitable for Chrome.
- The popup, background worker, and overlay logic can be loaded directly in Chrome.

## Safari
- Safari can use the same WebExtension code path, but the final signing/build must be done through Xcode.
- Use the notes in [safari/README.md](safari/README.md) for the packaging workflow.

## VS Code
- A minimal companion extension is now scaffolded in [vscode-extension](vscode-extension).
- It opens a panel with the same LLM Sizer branding and can later be expanded to host the routing logic inside the editor.

## Claude Code / CLI
- A starter CLI companion lives in [plugins/claude-code](plugins/claude-code).

## Rider
- A starter IntelliJ/Rider plugin scaffold lives in [plugins/rider](plugins/rider).

## Aider
- A lightweight Aider helper lives in [plugins/aider](plugins/aider).

## Jupyter
- A starter notebook-side helper lives in [jupyter-extension](jupyter-extension).
