const vscode = require('vscode');

function getWebviewContent() {
  const nonce = require('crypto').randomBytes(16).toString('base64');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}';" />
  <title>LLM Sizer</title>
  <style nonce="${nonce}">
    :root { color-scheme: dark; font-family: 'DejaVu Sans Mono', 'Courier New', monospace; }
    body { margin: 0; padding: 16px; background: #07111f; color: #edf4ff; }
    .card { border: 1px solid rgba(148,163,184,0.25); border-radius: 14px; padding: 14px; background: rgba(8,13,24,0.92); box-shadow: 0 10px 28px rgba(7,10,18,0.35); }
    h2 { margin: 0 0 8px; font-size: 16px; }
    p { margin: 0 0 10px; color: #c7d2fe; font-size: 12px; line-height: 1.35; }
    .chip { display: inline-block; padding: 6px 8px; border-radius: 999px; background: linear-gradient(135deg, #7c3aed, #22d3ee); color: #fff; font-weight: 700; font-size: 11px; }
    button { margin-top: 8px; width: 100%; border: 0; border-radius: 10px; background: linear-gradient(135deg, #7c3aed, #22d3ee); color: #fff; font-weight: 700; padding: 10px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h2>LLM Sizer</h2>
    <p>This panel is the VS Code companion to the browser extension. It can later host the same heuristic, model-tier suggestions, and prompt routing controls inside the editor.</p>
    <div class="chip">Current heuristic: OpenAI / Claude / Gemini / Perplexity</div>
    <button id="openBrowser">Open browser extension guidance</button>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.getElementById('openBrowser').addEventListener('click', () => {
      vscode.postMessage({ type: 'openGuide' });
    });
  </script>
</body>
</html>`;
}

function activate(context) {
  const disposable = vscode.commands.registerCommand('llmSizer.openPanel', () => {
    const panel = vscode.window.createWebviewPanel(
      'llmSizerPanel',
      'LLM Sizer',
      vscode.ViewColumn.One,
      { enableScripts: true, localResourceRoots: [] }
    );

    panel.webview.html = getWebviewContent();

    panel.webview.onDidReceiveMessage((message) => {
      if (message.type === 'openGuide') {
        vscode.window.showInformationMessage('Use the browser extension for page detection and the VS Code panel for editor-side routing guidance.');
      }
    });
  });

  context.subscriptions.push(disposable);
}

function deactivate() {}

module.exports = { activate, deactivate };
