# Safari compatibility notes

The current project already uses Chrome/Firefox-style MV3 extension code in [manifest.json](../manifest.json). Safari can use the same WebExtension code, but the final package still needs Safari-specific build steps.

## What to do for Safari
1. Open the project in Xcode and use Safari's Web Extension conversion flow.
2. Keep the same content scripts, popup UI, and background logic from this repo.
3. Verify Safari-specific permissions and host access in the converted app.
4. Test the overlay and popup on Safari 17+.

## Current compatibility status
- Chrome: ready for MV3 loading and testing.
- Safari: possible, but requires Xcode/Safari WebExtension packaging to verify the final build.
- VS Code: scaffolded in the `vscode-extension/` folder for a separate editor-side companion.
