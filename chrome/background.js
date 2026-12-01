chrome.runtime.onInstalled.addListener(() => {
  console.log('[SmartApply] Extension installed.');
});

function getApiBaseUrl(value) {
  const url = new URL(value || '');
  const isLocalHttp = url.protocol === 'http:' &&
    (url.hostname === 'localhost' || url.hostname === '127.0.0.1');

  if (url.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('Use an HTTPS SmartApply server URL. HTTP is allowed only for localhost.');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('Enter only the SmartApply server origin, without credentials or URL parameters.');
  }
  return url.origin;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type !== 'SMARTAPPLY_FETCH_PROFILE') return;

  (async () => {
    try {
      const settings = await new Promise((resolve) => {
        chrome.storage.sync.get(['apiBaseUrl', 'apiToken'], resolve);
      });
      if (!settings.apiToken) {
        throw new Error('No API token saved. Open the extension popup and paste your token.');
      }

      const baseUrl = getApiBaseUrl(settings.apiBaseUrl);
      const response = await fetch(`${baseUrl}/api/profile-data`, {
        headers: { Authorization: `Bearer ${settings.apiToken}` },
      });
      let body = {};
      try {
        body = await response.json();
      } catch {
        if (response.ok) throw new Error('The SmartApply server returned invalid JSON.');
      }
      if (!response.ok) {
        throw new Error(body.error || `Server returned ${response.status}`);
      }

      sendResponse({ ok: true, profile: body });
    } catch (error) {
      sendResponse({ ok: false, error: error.message });
    }
  })();

  return true;
});