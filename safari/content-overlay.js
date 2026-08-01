(function () {
  // Guard against duplicate injection on extension reload within same page context.
  const HOST_ID = 'llmsizer-safari-overlay-host';
  if (document.getElementById(HOST_ID)) return;

  // Host element — minimal DOM footprint.
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483647;pointer-events:none;';

  // Closed shadow root isolates overlay elements from page scripts,
  // matching the protection used by the Chrome/Firefox overlay.
  const shadow = host.attachShadow({ mode: 'closed' });

  const panel = document.createElement('div');
  panel.style.cssText = [
    'padding:10px;',
    'border-radius:14px;',
    'background:rgba(8,13,24,0.92);',
    'color:#edf4ff;',
    'font-family:DejaVu Sans Mono,monospace;',
    'pointer-events:auto;',
  ].join('');

  const title = document.createElement('div');
  title.style.cssText = 'font-size:12px;font-weight:700;';
  title.textContent = 'LLM Sizer Safari';

  const subtitle = document.createElement('div');
  subtitle.style.cssText = 'font-size:11px;color:#c7d2fe;';
  subtitle.textContent = 'Safari scaffold ready for the same overlay flow.';

  panel.appendChild(title);
  panel.appendChild(subtitle);
  shadow.appendChild(panel);
  document.body.appendChild(host);
})();
