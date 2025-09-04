window.SelectionBox = (function() {
  'use strict';


  
  let isDrawing = false;
  let startX, startY, endX, endY;
  let selectionBox;
  let mapOverview;
  let locationPreview;
  let observer;

  function init() {

    
    if (document.querySelector('#debug-selection-box')) {

      return;
    }

    // Remove existing listeners to prevent duplicates
    if (mapOverview) {
      mapOverview.removeEventListener('mousedown', handleMouseDown);
    }
    
    // Find the current map overview element
    mapOverview = document.querySelector('.map-overview');
   

    if (!mapOverview) {
      console.warn('[SELECTION] Map overview element not found!');
      return;
    }

    


    // Add new listeners
    mapOverview.addEventListener('mousedown', handleMouseDown);

    
    // Schedule shortcut update instead of immediate
    if (window.TagShortcuts && window.TagShortcuts.scheduleShortcutUpdate) {

      window.TagShortcuts.scheduleShortcutUpdate();
    }
  }

  function handleMouseDown(e) {
    // Only left mouse button
    if (e.button !== 0) return;


    
    // key press check:
    const keyActive = window.TagShortcuts?.currentPressedNumber;
    if (keyActive) {

      return;
    }


    // Skip if we're clicking on interactive elements
    const interactiveElements = ['li.tag.has-button', 'button', 'input', 'textarea', '.tag__text', '.tag__button', '.tag-shortcut-number'];
    const isInteractive = interactiveElements.some(selector => e.target.closest(selector));
    
    if (isInteractive) {

      return;
    }


    isDrawing = true;
    startX = e.clientX;
    startY = e.clientY;

    
    document.body.style.userSelect = 'none';
    
    // Create selection box with visible styles
    selectionBox = document.createElement('div');
    selectionBox.id = 'debug-selection-box';
    selectionBox.style.cssText = `
      position: fixed;
      border: 3px solid rgb(0, 102, 255);
      background: rgba(0, 102, 255, 0.2);
      pointer-events: none;
      z-index: 2147483647;
    `;
    document.body.appendChild(selectionBox);

    
    // Add global move/up listeners
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }
  
  function handleMouseMove(e) {
    if (!isDrawing) return;
  
    endX = e.clientX;
    endY = e.clientY;


    const width = Math.abs(endX - startX);
    const height = Math.abs(endY - startY);
    
    selectionBox.style.left = `${Math.min(startX, endX)}px`;
    selectionBox.style.top = `${Math.min(startY, endY)}px`;
    selectionBox.style.width = `${width}px`;
    selectionBox.style.height = `${height}px`;
    

  }

  function handleMouseUp(e) {
    if (!isDrawing) return;
    

    isDrawing = false;
    
    // Clean up global listeners
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
    
    // Get selection box dimensions before removal
    const rect = selectionBox.getBoundingClientRect();

    
    // Remove selection box
    if (selectionBox.parentNode) {
      selectionBox.parentNode.removeChild(selectionBox);
    }
    
    document.body.style.userSelect = 'text';

    const tags = document.querySelectorAll('.map-overview .tag-list li.tag.has-button');

    
    let selectedCount = 0;
    
    tags.forEach(tag => {
      const tagRect = tag.getBoundingClientRect();
      
      // Check for ANY overlap between tag and selection box
      const overlapX = (tagRect.left < rect.right) && (tagRect.right > rect.left);
      const overlapY = (tagRect.top < rect.bottom) && (tagRect.bottom > rect.top);
      
      if (overlapX && overlapY) {

        tag.click();
        selectedCount++;
      }
    });
    

  }

  function setupObserver() {
    // Clean up existing observer
    if (observer) observer.disconnect();
    
    // Create new mutation observer
    observer = new MutationObserver((mutations) => {

      let mapOverviewChanged = false;
      const mapOverviewExists = !!document.querySelector('.map-overview');

      // Check if map overview was added or removed
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          const removed = Array.from(mutation.removedNodes);
          const added = Array.from(mutation.addedNodes);
    
          // Check if current map overview was removed
          if (mapOverview && removed.some(node => node.contains(mapOverview))) {

            mapOverview = null;
            mapOverviewChanged = true;
          }
          
          // Check if new map overview was added
          if (!mapOverview && added.some(node => {
            // Check if node is the map overview or contains it
            if (node.classList && node.classList.contains('map-overview')) {
              return true;
            }
            return node.querySelector && node.querySelector('.map-overview');
          })) {

            mapOverviewChanged = true;
          }
        }
      });
      
      // Also check if map overview reappeared after being absent
      if (!mapOverview && mapOverviewExists) {

        mapOverviewChanged = true;
      }
      
      // Reinitialize if needed
      if (mapOverviewChanged) {

        init();
      } 
      else if (mapOverview && !mapOverviewExists) {

        mapOverview = null;
      }
    });
    
    // Start observing the document body
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    

  }

  // Initialize when DOM is ready
 function tryInit() {
    if (document.querySelector('.map-overview')) {

      init();
    } else {

    }
    
    // Start monitoring for DOM changes
    setupObserver();
  }

  return {
    init: tryInit
  };
})();