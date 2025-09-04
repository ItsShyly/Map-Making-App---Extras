window.chromeBridge = {
  getURL: function(path) {
    return chrome.runtime.getURL(path);
  },
  sendMessage: function(message, callback) {
    const callbackId = Math.random().toString(36).substr(2, 9);
    window._chromeCallbacks = window._chromeCallbacks || {};
    window._chromeCallbacks[callbackId] = callback;
    window.postMessage({
      type: 'FROM_PAGE_TO_EXTENSION',
      payload: message,
      callbackId: callbackId
    }, '*');
  }
};