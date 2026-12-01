const apiBaseUrlInput = document.getElementById('apiBaseUrl');
const apiTokenInput = document.getElementById('apiToken');
const saveBtn = document.getElementById('saveBtn');
const fillBtn = document.getElementById('fillBtn');
const statusEl = document.getElementById('status');
const DEFAULT_API_BASE_URL = 'https://smartapply-ukuh.onrender.com';

function showStatus(message, isError) {
  statusEl.textContent = message;
  statusEl.className = isError ? 'err' : 'ok';
}

// Load saved values when popup opens
chrome.storage.sync.get(['apiBaseUrl', 'apiToken'], (data) => {
  apiBaseUrlInput.value = data.apiBaseUrl || DEFAULT_API_BASE_URL;
  apiTokenInput.value = data.apiToken || '';
});

saveBtn.addEventListener('click', () => {
  let apiBaseUrl;
  try {
    const url = new URL(apiBaseUrlInput.value.trim());
    const isLocalHttp = url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
    if ((url.protocol !== 'https:' && !isLocalHttp) ||
        url.username || url.password || url.search || url.hash) {
      throw new Error();
    }
    apiBaseUrl = url.origin;
  } catch {
    showStatus('Enter a valid HTTPS SmartApply server URL (localhost is allowed for development).', true);
    return;
  }

  const apiToken = apiTokenInput.value.trim();

  if (!apiToken) {
    showStatus('Please paste your API token first.', true);
    return;
  }

  chrome.storage.sync.set({ apiBaseUrl, apiToken }, () => {
    if (chrome.runtime.lastError) {
      showStatus('Could not save your settings. Check Chrome storage permissions and try again.', true);
      return;
    }
    showStatus('Saved! You can now use Auto Fill on any job page.', false);
  });
});

fillBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    showStatus('No active tab found.', true);
    return;
  }

  try {
    // Explicitly (re)inject the content script into this tab first — this
    // makes Auto Fill work even on tabs that were open before the
    // extension was installed or reloaded, not just newly-opened ones.
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
  } catch (err) {
    showStatus('Cannot run on this page (browser-restricted page).', true);
    return;
  }

  chrome.tabs.sendMessage(tab.id, { type: 'SMARTAPPLY_FILL' }, (response) => {
    if (chrome.runtime.lastError) {
      showStatus('Could not reach this page. Try refreshing it.', true);
      return;
    }
    if (response && response.ok) {
      showStatus(`Filled ${response.filledCount} field(s).`, false);
    } else {
      showStatus((response && response.error) || 'Something went wrong.', true);
    }
  });
});