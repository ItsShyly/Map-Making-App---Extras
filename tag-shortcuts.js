window.TagShortcuts = (function () {
  // Constants and variables
  let currentPressedNumber = null;
  let lastKeyPressTime = 0;
  let tagShortcutMap = {};
  let updateTimeout = null;
  const UPDATE_DEBOUNCE = 100;
  const EXTENSION_MARKER = "data-extension-modified";
  let isUpdating = false;
  let clearNumberTimeout = null;
  const SHORTCUT_MAP = new Map(); // In-memory cache for quick access
  let shouldTriggerShortcut = true;
  let escapeKeyDown = false;

  const DEBUG = false; // Set to true only when debugging
  function log(...args) {}

  // Message handling functions
  const ExtensionBridge = {
    sendMessage: (message, callback) => {
      const requestId = Math.random().toString(36).substr(2, 9);

      const responseHandler = (event) => {
        if (
          event.source !== window ||
          event.data.type !== "EXTENSION_API_RESPONSE"
        )
          return;
        if (event.data.requestId === requestId) {
          window.removeEventListener("message", responseHandler);
          callback(event.data.response);
        }
      };

      window.addEventListener("message", responseHandler);

      window.postMessage(
        {
          type: "EXTENSION_API_REQUEST",
          requestId,
          method: "sendMessage",
          args: [message],
        },
        "*"
      );
    },
  };

  // Inject CSS styles
  function injectShortcutStyles() {
    const style = document.createElement("style");
    style.id = "tag-shortcut-styles";
    style.textContent = `
      .tag-shortcut-number {
        position: absolute;
        top: -5px;
        right: -5px;
        background: rgb(0, 102, 255);
        color: white;
        border-radius: 50%;
        width: 18px;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.7rem;
        font-weight: bold;
        z-index: 10;
      }
      
      .map-overview .tag[${EXTENSION_MARKER}] {
        box-shadow: inset 0 0 0 3px rgb(0, 102, 255); !important;
      }
      
      .location-preview .tag[${EXTENSION_MARKER}] {
        position: relative;
        box-shadow: 0 0 0 3px rgb(0, 102, 255); !important;
      }
      
      .location-preview .tag.is-small .tag-shortcut-number {
        top: -5px;
        right: -5px;
        width: 18px;
        height: 18px;
        font-size: 0.7rem;
      }
      
      .location-preview__tags .tag-list .tag[${EXTENSION_MARKER}] {
        position: relative;
        box-shadow: 0 0 0 3px rgb(0, 102, 255); !important;
      }
    `;

    if (!document.getElementById("tag-shortcut-styles")) {
      document.head.appendChild(style);
    }
  }
  // Get tag buttons
  function getTagButtons() {
    // First, try map-overview
    const mapButtons = document.querySelectorAll(
      ".map-overview .tag__button--add"
    );
    if (mapButtons.length > 0) return mapButtons;

    // Then try location-preview
    const locationButtons = document.querySelectorAll(`
      .location-preview .tag__button--add,
      .location-preview__tags .tag__button--add
    `);
    if (locationButtons.length > 0) return locationButtons;
    // Then try tag-overlay if open
    if (TagDialog.isTagOverlayOpen) {
      const overlay = document.querySelector(".tag-overlay");
      if (overlay) {
        return overlay.querySelectorAll(".tag__button--add");
      }
    }
    // Finally, fallback to any tag buttons
    return document.querySelectorAll(".tag__button--add");
  }

  // Extract tag name from element - ENHANCED
  function getTagName(tagElement) {
    if (!tagElement || !tagElement.querySelector) return "";

    try {
      const textElements = [
        ".tag__text",
        ".tag__text-container",
        "label[for]",
        "span",
      ];

      for (const selector of textElements) {
        const element = tagElement.querySelector(selector);
        if (element) {
          const clone = element.cloneNode(true);
          clone
            .querySelectorAll(".tag-shortcut-number")
            .forEach((el) => el.remove());
          clone.querySelectorAll("small").forEach((small) => small.remove());
          return clone.textContent.trim();
        }
      }

      return tagElement.textContent.trim().replace(/\s*\d+$/, "");
    } catch (e) {
      return "";
    }
  }

  // Get current map ID from URL
  function getMapId() {
    const pathParts = window.location.pathname.split("/");
    const mapIdIndex = pathParts.indexOf("maps") + 1;
    return mapIdIndex > 0 && mapIdIndex < pathParts.length
      ? pathParts[mapIdIndex]
      : null;
  }

  // Get namespaced storage key
  function getStorageKey() {
    const mapId = getMapId();
    return mapId ? `tagShortcuts_${mapId}` : null;
  }

  // Extract tag name from element
  function getTagName(tagElement) {
    if (!tagElement || !tagElement.querySelector) return "";

    try {
      const textElements = [
        ".tag__text",
        ".tag__text-container",
        "label[for]",
        "span", // For location-preview tags
      ];

      for (const selector of textElements) {
        const element = tagElement.querySelector(selector);
        if (element) {
          const clone = element.cloneNode(true);

          // Remove our shortcut indicators
          clone
            .querySelectorAll(".tag-shortcut-number")
            .forEach((el) => el.remove());

          // Remove count numbers (<small> elements with specific styling)
          clone.querySelectorAll("small").forEach((small) => {
            // Check if it has the count number style
            small.remove();
          });

          const text = clone.textContent.trim();
          if (text) return text;
        }
      }

      // Fallback: Remove count numbers from full text
      const fullText = tagElement.textContent.trim();

      return fullText.replace(/\s*\d+$/, ""); // Remove trailing numbers
    } catch (e) {
      return "";
    }
  }

  // Find tags by name only
  function findTagByName(name) {
    const tags = document.querySelectorAll(`
      .map-overview .tag,
      .location-preview .tag,
      .location-preview__tags .tag
    `);
    const matches = [];

    if (!name) return matches;

    for (const tag of tags) {
      const tagName = getTagName(tag);
      if (tagName === name) {
        matches.push(tag);
      }
    }

    return matches;
  }

  function loadShortcuts(callback) {
    const key = getStorageKey();
    if (!key) {
      callback({});
      return;
    }

    ExtensionBridge.sendMessage(
      { type: "loadShortcuts", key: key },
      (response) => {
        if (!response) {
          callback({});
          return;
        }

        try {
          const data = response && response.data ? response.data : "{}";
          const parsed = JSON.parse(data);
          callback(parsed);
        } catch (e) {
          callback({});
        }
      }
    );
  }

  function saveShortcuts(shortcuts, callback) {
    const key = getStorageKey();
    if (!key) return;

    const copy = JSON.parse(JSON.stringify(shortcuts));

    ExtensionBridge.sendMessage(
      { type: "saveShortcuts", key: key, shortcuts: copy },
      (response) => {
        if (!response || !response.success) {
          setTimeout(() => saveShortcuts(copy, callback), 1000);
        } else {
          if (callback) callback();
        }
      }
    );
  }

  function saveTagShortcut(tagElement, number) {
    if (!tagElement || !number) return;

    const tagName = getTagName(tagElement);
    if (!tagName) return;

    // Clear any previous shortcut for this number
    const currentTagForNumber = [...SHORTCUT_MAP.entries()].find(
      ([_, num]) => num === number.toString()
    )?.[0];

    if (currentTagForNumber && currentTagForNumber !== tagName) {
      // Clear UI for previous tag
      const previousTags = findTagByName(currentTagForNumber);
      previousTags.forEach((tag) => {
        tag.removeAttribute(EXTENSION_MARKER);
        const numberIndicator = tag.querySelector(".tag-shortcut-number");
        if (numberIndicator) numberIndicator.remove();
      });

      // Remove from SHORTCUT_MAP
      SHORTCUT_MAP.delete(currentTagForNumber);
    }

    // Clear any existing shortcut for this tag
    const currentNumberForTag = [...SHORTCUT_MAP.entries()].find(
      ([name, _]) => name === tagName
    )?.[1];

    if (currentNumberForTag) {
      // Clear UI for this tag (will be reapplied below)
      tagElement.removeAttribute(EXTENSION_MARKER);
      const existingNumber = tagElement.querySelector(".tag-shortcut-number");
      if (existingNumber) existingNumber.remove();

      // Remove old number mapping
      SHORTCUT_MAP.delete(tagName);
    }

    // Update in-memory cache
    SHORTCUT_MAP.set(tagName, number.toString());

    // Save to persistent storage
    loadShortcuts((shortcuts) => {
      // Remove old number mapping
      Object.keys(shortcuts).forEach((num) => {
        if (
          shortcuts[num] === tagName ||
          shortcuts[num] === currentTagForNumber
        ) {
          delete shortcuts[num];
        }
      });

      // Add new mapping
      shortcuts[number] = tagName;

      saveShortcuts(shortcuts, () => {
        applyShortcutStyle(tagElement, number.toString());
      });
    });
  }

  // Apply shortcut styles
  function applyShortcutStyle(tag, number) {
    if (!tag || typeof tag.querySelector !== "function") return;
    if (tag.hasAttribute(EXTENSION_MARKER)) return;

    // Mark as processed by extension
    tag.setAttribute(EXTENSION_MARKER, "true");

    // Add number indicator
    const possibleContainers = [
      ".tag__text",
      ".tag__text-container",
      "label[for]",
      "span", // For location-preview tags
    ];

    let container = null;
    for (const selector of possibleContainers) {
      container = tag.querySelector(selector);
      if (container) break;
    }

    if (container) {
      // Remove existing number if present
      const existingNumber = container.querySelector(".tag-shortcut-number");
      if (existingNumber) existingNumber.remove();

      // Create and insert number indicator
      const numberIndicator = document.createElement("small");
      numberIndicator.className = "tag-shortcut-number";
      numberIndicator.textContent = number;

      // Position container
      container.style.position = "relative";
      container.style.display = "inline-block";
      container.appendChild(numberIndicator);
    } else {
      // Fallback: add directly to tag
      const numberIndicator = document.createElement("small");
      numberIndicator.className = "tag-shortcut-number";
      numberIndicator.textContent = number;
      numberIndicator.style.position = "absolute";
      numberIndicator.style.top = "0";
      numberIndicator.style.right = "0";
      tag.appendChild(numberIndicator);
    }
  }

  // Clear all existing outlines
  function clearAllExistingOutlines() {
    document.querySelectorAll(`.tag[${EXTENSION_MARKER}]`).forEach((tag) => {
      tag.removeAttribute(EXTENSION_MARKER);
      const numberIndicator = tag.querySelector(".tag-shortcut-number");
      if (numberIndicator) numberIndicator.remove();
    });
  }

  // Refresh shortcuts periodically
  function refreshShortcuts() {
    if (isUpdating) return;

    const hasRelevantSection = document.querySelector(
      ".map-overview, .location-preview"
    );
    if (!hasRelevantSection) return;

    isUpdating = true;

    // Get all tags with optimized selector
    const allTags = document.querySelectorAll(".tag");
    if (allTags.length === 0) {
      isUpdating = false;
      return;
    }

    // 1. Collect current tag names
    const currentTagNames = new Set();
    for (const tag of allTags) {
      const tagName = getTagName(tag);
      if (tagName) currentTagNames.add(tagName);
    }

    // 2. Clean up SHORTCUT_MAP (only if needed)
    let needsCleanup = false;
    const mapOverviewActive = document.querySelector(".map-overview") !== null;
    if (mapOverviewActive) {
      for (const tagName of SHORTCUT_MAP.keys()) {
        if (!currentTagNames.has(tagName)) {
          SHORTCUT_MAP.delete(tagName);
          needsCleanup = true;
        }
      }
    }

    // 3. Save only if cleanup was needed
    if (needsCleanup) {
      const storageFormat = {};
      for (const [tagName, number] of SHORTCUT_MAP) {
        storageFormat[number] = tagName;
      }
      saveShortcuts(storageFormat);
    }

    // 4. Apply shortcuts from cache
    for (const tag of allTags) {
      const tagName = getTagName(tag);
      if (!tagName) continue;

      const shortcut = SHORTCUT_MAP.get(tagName);
      if (shortcut && !tag.hasAttribute(EXTENSION_MARKER)) {
        applyShortcutStyle(tag, shortcut);
      }
    }

    isUpdating = false;
  }

  // Save tag shortcut assignment
  function saveTagShortcut(tagElement, number) {
    if (!tagElement || !number) return;

    const tagName = getTagName(tagElement);
    if (!tagName) return;

    // Clear any previous shortcut for this number
    const currentTagForNumber = [...SHORTCUT_MAP.entries()].find(
      ([_, num]) => num === number.toString()
    )?.[0];

    if (currentTagForNumber) {
      // Clear UI for previous tag
      const previousTags = findTagByName(currentTagForNumber);
      previousTags.forEach((tag) => {
        tag.removeAttribute(EXTENSION_MARKER);
        const numberIndicator = tag.querySelector(".tag-shortcut-number");
        if (numberIndicator) numberIndicator.remove();
      });

      // Remove from cache
      SHORTCUT_MAP.delete(currentTagForNumber);
    }

    // Update in-memory cache
    SHORTCUT_MAP.set(tagName, number.toString());

    // Save to persistent storage
    const updatedShortcuts = {};
    for (const [tName, num] of SHORTCUT_MAP) {
      updatedShortcuts[num] = tName;
    }

    saveShortcuts(updatedShortcuts, () => {
      // Clear existing style before reapplying (in case this tag had a different shortcut)
      tagElement.removeAttribute(EXTENSION_MARKER);
      const existingNumber = tagElement.querySelector(".tag-shortcut-number");
      if (existingNumber) existingNumber.remove();

      applyShortcutStyle(tagElement, number.toString());

      // Update all tags with this name (in case there are duplicates)
      const allTags = findTagByName(tagName);
      allTags.forEach((tag) => {
        tag.removeAttribute(EXTENSION_MARKER);
        const existingNum = tag.querySelector(".tag-shortcut-number");
        if (existingNum) existingNum.remove();
        applyShortcutStyle(tag, number.toString());
      });
    });
  }

  function removeTagShortcut(tagElement) {
    if (!tagElement) return false;

    const tagName = getTagName(tagElement);
    if (!tagName) return false;

    // Check if tag has a shortcut
    if (SHORTCUT_MAP.has(tagName)) {
      const number = SHORTCUT_MAP.get(tagName);

      // Remove from cache
      SHORTCUT_MAP.delete(tagName);

      // Remove from storage
      const updatedShortcuts = {};
      for (const [tName, num] of SHORTCUT_MAP) {
        updatedShortcuts[num] = tName;
      }

      saveShortcuts(updatedShortcuts, () => {
        // Remove UI indicators
        const allTags = findTagByName(tagName);
        allTags.forEach((tag) => {
          tag.removeAttribute(EXTENSION_MARKER);
          const numberIndicator = tag.querySelector(".tag-shortcut-number");
          if (numberIndicator) numberIndicator.remove();
        });
      });

      return true; // Removal was successful
    }

    return false; // No shortcut to remove
  }

  // Set up tag shortcut listeners
  function setupTagShortcutListeners() {
    document.body.addEventListener(
      "mousedown",
      (e) => {
        const tag = e.target.closest("li.tag") || e.target.closest(".tag");
        if (!tag || e.button !== 0) return;
        if (e.target.classList.contains("tag-shortcut-number")) return;

        // Handle remove mode
        if (escapeKeyDown) {
          const removed = removeTagShortcut(tag);

          e.stopImmediatePropagation();
          e.preventDefault();
          return;
        }

        // Existing assignment logic
        if (currentPressedNumber) {
          saveTagShortcut(tag, currentPressedNumber.toString());
          shouldTriggerShortcut = false;
          currentPressedNumber = null;

          if (clearNumberTimeout) {
            clearTimeout(clearNumberTimeout);
            clearNumberTimeout = null;
          }

          e.stopImmediatePropagation();
          e.preventDefault();
        }
      },
      true
    );
  }

  // Add tag with shortcut
  function addTagWithShortcut(index) {
    const tagName = [...SHORTCUT_MAP.entries()].find(
      ([key, value]) => value === index.toString()
    )?.[0];

    let handled = false;

    if (tagName) {
      const tags = findTagByName(tagName);

      if (tags.length > 0) {
        const tag = tags[0];

        // CHECK IF TAG IS ALREADY ADDED (has delete button)
        const deleteButton = tag.querySelector(".tag__button--delete");
        const addButton = tag.querySelector(".tag__button--add");

        let buttonToClick = null;
        let actionType = "add";

        if (deleteButton) {
          buttonToClick = deleteButton;
          actionType = "remove";
        } else if (addButton) {
          buttonToClick = addButton;
        }

        if (buttonToClick) {
          buttonToClick.classList.add("tag-shortcut-active");
          setTimeout(
            () => buttonToClick.classList.remove("tag-shortcut-active"),
            300
          );
          buttonToClick.click();

          if (Utilities.isFullscreen) {
            const bgColor = tag.style.backgroundColor || "rgb(100, 100, 100)";
            const textColor = tag.style.color || "rgb(255, 255, 255)";
            // Show appropriate feedback message
            const message =
              actionType === "add"
                ? `Added: ${tagName}`
                : `Removed: ${tagName}`;
            TagFeedback.showTagFeedback(message, bgColor, textColor);
          }
          handled = true;
        }
      }
    }

    // FALLBACK: Only execute if shortcut wasn't handled
    if (!handled) {
      const buttons = getTagButtons();
      if (!buttons || buttons.length === 0) return;

      const buttonIndex = Math.min(index - 1, buttons.length - 1);
      if (buttonIndex >= 0 && buttonIndex < buttons.length) {
        const button = buttons[buttonIndex];
        button.classList.add("tag-shortcut-active");
        setTimeout(() => button.classList.remove("tag-shortcut-active"), 300);
        button.click();

        if (Utilities.isFullscreen) {
          // Get the tag element associated with the button
          const tagElement = button.closest(".tag");
          let fallbackTagName = `Tag ${index}`; // Default fallback name

          // First, try to get the clean tag name from the delete button's data attribute
          if (tagElement) {
            const deleteButton = tagElement.querySelector(
              ".tag__button--delete[data-tag-name]"
            );
            if (deleteButton) {
              fallbackTagName = deleteButton.getAttribute("data-tag-name");
            }
            // If delete button isn't found, fall back to text content (without <small>)
            else {
              const tagTextElement = tagElement.querySelector(".tag__text");
              if (tagTextElement && tagTextElement.textContent) {
                fallbackTagName = tagTextElement.textContent;

                // Remove any <small> tag content if present
                const smallTag = tagTextElement.querySelector("small");
                if (smallTag) {
                  fallbackTagName = fallbackTagName
                    .replace(smallTag.textContent, "")
                    .trim();
                }
              }
            }
          }

          // Use styles from the tag element if available, otherwise from button
          const bgColor = tagElement
            ? tagElement.style.backgroundColor || "rgb(100, 100, 100)"
            : button.style.backgroundColor || "rgb(100, 100, 100)";

          const textColor = tagElement
            ? tagElement.style.color || "rgb(255, 255, 255)"
            : button.style.color || "rgb(255, 255, 255)";

          TagFeedback.showTagFeedback(
            `Added: ${fallbackTagName}`,
            bgColor,
            textColor
          );
        }
      }
    }
  }
  // Update the Escape key handlers
  function handleEscapeKeyDown(event) {
    if (event.key === "Escape") {
      escapeKeyDown = true;
    }
  }

  function handleEscapeKeyUp(event) {
    if (event.key === "Escape") {
      escapeKeyDown = false;
    }
  }

  // Updated key handlers
  function handleNumberKeyDown(event) {
    // Prevent only if not in input field
    const isInputField =
      event.target.tagName === "INPUT" ||
      event.target.tagName === "TEXTAREA" ||
      event.target.isContentEditable;

    if (isInputField) return;

    let key = event.key;

    if (key >= "1" && key <= "9") {
      // Reset trigger flag
      shouldTriggerShortcut = true;

      // Clear any existing timeout
      if (clearNumberTimeout) {
        clearTimeout(clearNumberTimeout);
        clearNumberTimeout = null;
      }

      currentPressedNumber = parseInt(key);
      lastKeyPressTime = Date.now();

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation(); // Crucial for Google Maps
    }
  }

  function handleNumberKeyUp(event) {
    // Check if we're in an input field
    const isInputField =
      event.target.tagName === "INPUT" ||
      event.target.tagName === "TEXTAREA" ||
      event.target.isContentEditable;

    // EXIT EARLY if in input field
    if (isInputField) return;

    let key = event.key;

    // Normalize numpad keys to regular number keys
    if (
      event.code.startsWith("Numpad") &&
      event.key >= "0" &&
      event.key <= "9"
    ) {
      key = event.key; // already the number string, e.g., "1"
    }

    if (key >= "1" && key <= "9") {
      const number = parseInt(key);

      // Only trigger if we should
      if (shouldTriggerShortcut) {
        addTagWithShortcut(number);
      }

      currentPressedNumber = null;
      lastKeyPressTime = Date.now();

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation(); // Crucial for Google Maps
    }
  }

  // Reset key state on blur
  function handleWindowBlur() {
    currentPressedNumber = null;
    escapeKeyDown = false; // Reset escape state on blur
    if (clearNumberTimeout) {
      clearTimeout(clearNumberTimeout);
      clearNumberTimeout = null;
    }
  }

  // Cleanup on unload
  function handleBeforeUnload() {
    if (clearNumberTimeout) {
      clearTimeout(clearNumberTimeout);
      clearNumberTimeout = null;
    }
    document.removeEventListener("keydown", handleNumberKeyDown);
    document.removeEventListener("keyup", handleNumberKeyUp);
  }

  // Initialize tag shortcut system
  // Initialize with optimized approach
  function initTagShortcutSystem() {
    injectShortcutStyles();

    // Initialize shortcut cache
    loadShortcuts((shortcuts) => {
      SHORTCUT_MAP.clear();
      Object.entries(shortcuts).forEach(([number, tagName]) => {
        SHORTCUT_MAP.set(tagName, number);
      });
      refreshShortcuts();
    });

    // Set up periodic refresh (100ms)
    setInterval(refreshShortcuts, 100);

    // Add DOM change observer for immediate refresh when tags change
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.addedNodes.length || mutation.removedNodes.length) {
          refreshShortcuts();
          break;
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false,
    });
    // Add key event listeners
    document.addEventListener("keydown", handleNumberKeyDown, true);
    document.addEventListener("keyup", handleNumberKeyUp, true);
    document.addEventListener("keydown", handleEscapeKeyDown);
    document.addEventListener("keyup", handleEscapeKeyUp);

    setupTagShortcutListeners();

    // Add blur and unload listeners
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("beforeunload", handleBeforeUnload);
  }

  return {
    currentPressedNumber,
    lastKeyPressTime,
    handleNumberKeyUp,
    addTagWithShortcut,
    initTagShortcutSystem,
    saveTagShortcut,
    refreshShortcuts,
  };
})();
