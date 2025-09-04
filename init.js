// ==================== INITIALIZATION GUARD ====================
if (window.__extensionInitialized) {

} else {
  window.__extensionInitialized = true;

  // ==================== MAIN INITIALIZATION ====================
  function init() {


    // Initialize observer disable flag
    window.tagObserverDisable = false;

    // Initialize modules
    Utilities.initFullscreenDetection();
    TagFeedback.createTagFeedbackContainer();
    
    // Initialize tag shortcuts system
    TagShortcuts.initTagShortcutSystem();
    
    // Initialize selection box
    SelectionBox.init();

    // Initialize key listeners - REMOVED DUPLICATE LISTENERS
    // These are now handled inside TagShortcuts.initTagShortcutSystem()
    //window.addEventListener("keyup", TagShortcuts.handleNumberKeyUp);
   // window.addEventListener("keydown", handleGlobalKeyDown);

    // Add delay for initial update - REMOVED
    // This is now handled inside TagShortcuts.initTagShortcutSystem()
    // setTimeout(() => {
    //   TagShortcuts.scheduleShortcutUpdate();
    // }, 2500);
    window.addEventListener("keydown", handleGlobalKeyDown);


  }

  // Global keydown handler
 function handleGlobalKeyDown(event) {
    const key = event.key;
    const isInputField =
      event.target.tagName === "INPUT" ||
      event.target.tagName === "TEXTAREA" ||
      event.target.isContentEditable;

    // Handle Escape key
    if (event.key === "Escape" && TagDialog.isTagOverlayOpen) {
      TagDialog.closeTagOverlay();
    }

    // Handle Ctrl+Space
    if (event.ctrlKey && event.code === "Space") {
      return; // Skip handling
    }
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}