// Create a safe initialization wrapper
function initLoader() {
  // Only initialize if chrome APIs are available
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.storage) {

    
    // Check initial state
    chrome.storage.local.get('isActive', ({ isActive = true }) => {

      if (isActive) {
        injectScripts();
      }
    });

    // Listen for activation changes
    chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    
    // Set up message bridge
    setupMessageBridge();
  } else {
    // Retry after short delay

    setTimeout(initLoader, 100);
  }
}

function setupMessageBridge() {
  // Listen for messages from page scripts
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    
    // Handle API requests from page scripts
    if (event.data.type === 'EXTENSION_API_REQUEST') {
      const { requestId, method, args } = event.data;
      
      if (method === 'sendMessage') {
        chrome.runtime.sendMessage(...args, (response) => {
          window.postMessage({
            type: 'EXTENSION_API_RESPONSE',
            requestId,
            response
          }, '*');
        });
      }
    }
  });
}

function handleRuntimeMessage(message) {

  
  if (message.action === "toggleExtension") {
    if (message.isActive) {
      injectScripts();
    } else {
      removeInjectedScripts();
    }
  }
  
  if (message.command === "focus-tag-input") {
    window.dispatchEvent(new CustomEvent("extensionCommand", { 
      detail: "focus-tag-input" 
    }));
  }
}

function injectScripts() {
  if (document.__extensionElements) return;

  
  // Initialize extension elements array
  document.__extensionElements = [];
  
  // Inject CSS
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = chrome.runtime.getURL('style.css');
  document.head.appendChild(css);
  document.__extensionElements.push(css);
  
  // Define script injection order
  const scriptOrder = [
    'utilities.js',
    'tag-dialog.js',
    'tag-feedback.js',
    'tag-shortcuts.js',
    'selection-box.js',
    'fullscreen.js',
    'init.js'
  ];
  
  // Create a function to load scripts sequentially
  function loadScript(index) {
    if (index >= scriptOrder.length) {
      injectResizer();
      return;
    }
    
    const scriptName = scriptOrder[index];

    
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL(scriptName);
    script.onload = function() {

      loadScript(index + 1);
    };
    script.onerror = function() {
      console.error(`[LOADER] Failed to load ${scriptName}, skipping`);
      loadScript(index + 1);
    };
    (document.head || document.documentElement).appendChild(script);
    document.__extensionElements.push(script);
  }
  
  function injectResizer() {
    const resizerUrl = chrome.runtime.getURL('resizer.js');
    const resizerScript = document.createElement('script');
    resizerScript.src = resizerUrl;
    resizerScript.onload = function() {

    };
    (document.head || document.documentElement).appendChild(resizerScript);
    document.__extensionElements.push(resizerScript);

  }
  
  // Start loading scripts
  loadScript(0);
}

function removeInjectedScripts() {
  if (document.__extensionElements) {

    document.__extensionElements.forEach(element => {
      if (element.parentNode) {
        element.parentNode.removeChild(element);
      }
    });
    delete document.__extensionElements;
  }
  
  // Clean up any pending timeouts
  if (window.TagShortcuts && window.TagShortcuts.updateTimeout) {
    clearTimeout(window.TagShortcuts.updateTimeout);
  }
}

// Start initialization
initLoader();