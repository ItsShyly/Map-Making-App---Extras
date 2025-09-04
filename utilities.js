window.Utilities = (function() {
  let isFullscreen = false;
  
  // Enhanced Fullscreen Detection
  function getFullscreenElement() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement ||
      document.fullscreenElement // Standard
    );
  }

  function initFullscreenDetection() {

    
    const handleFullscreenChange = () => {
      const wasFullscreen = isFullscreen;
      isFullscreen = !!getFullscreenElement();

    };

    // Set up event listeners with all browser prefixes
    const events = [
      'fullscreenchange',
      'webkitfullscreenchange',
      'mozfullscreenchange',
      'MSFullscreenChange'
    ];
    
    events.forEach(event => {
      document.addEventListener(event, handleFullscreenChange);
    });

    // Initialize immediately
    handleFullscreenChange();
    

  }

  // DOM stabilization utility
  function stabilizeDOM(callback, attempts = 3, delay = 300) {
    let lastHTML = document.body.innerHTML;
    let stableCount = 0;
    
    const check = () => {
      const currentHTML = document.body.innerHTML;
      if (currentHTML === lastHTML) {
        stableCount++;
        if (stableCount >= 2) {
          callback();
          return;
        }
      } else {
        stableCount = 0;
        lastHTML = currentHTML;
      }
      
      if (attempts-- > 0) {
        setTimeout(check, delay);
      }
    };
    
    setTimeout(check, delay);
  }

  return {
    get isFullscreen() { return isFullscreen; },
    getFullscreenElement,
    initFullscreenDetection,
    stabilizeDOM
  };
})();