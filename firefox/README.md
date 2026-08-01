# Firefox extension

This folder is a Firefox-specific packaging wrapper for the existing MV3 extension.

What is included
- Firefox manifest with `browser_specific_settings.gecko.id`
- Same popup, background, and content overlay code as the Chrome extension

How to use
1. Load the root project in Firefox as a temporary extension.
2. Or package the folder with `web-ext build` for a distributable Firefox build.
