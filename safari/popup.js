document.getElementById('open').addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'analyze_prompt', text: 'Safari scaffold ready for local routing.' }, (response) => {
    if (response && response.success) {
      alert(response.evaluation.tier + '\n' + response.evaluation.reason);
    }
  });
});
