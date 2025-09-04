window.TagDialog = (function () {
  let tagOverlay = null;
  let originalTags = null;
  let originalTagsParent = null;
  let originalTagsNextSibling = null;
  let isTagOverlayOpen = false;

  function createTagOverlay() {
    if (tagOverlay) {
      tagOverlay.remove();
      tagOverlay = null;
    }

    tagOverlay = document.createElement("div");
    tagOverlay.className = "tag-overlay";
    tagOverlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.85);
      z-index: 2147483647;
      display: flex;
      justify-content: center;
      align-items: center;
    `;

    if (Utilities.isFullscreen) {
      const fullscreenElement = Utilities.getFullscreenElement();
      if (fullscreenElement) {
        fullscreenElement.appendChild(tagOverlay);
      } else {
        document.body.appendChild(tagOverlay);
      }
    } else {
      document.body.appendChild(tagOverlay);
    }

    return tagOverlay;
  }

  function showTagOverlay() {
    if (isTagOverlayOpen || document.querySelector(".tag-overlay")) {
      return;
    }

    const overlay = createTagOverlay();
    originalTags = document.querySelector(".location-preview__tags");

    if (!originalTags) {
      return;
    }

    const container = document.createElement("div");
    container.className = "tag-overlay-container";
    container.style.cssText = `
      position: relative;
      width: 90%;
      max-width: 600px;
      max-height: 80vh;
      background: #1a1a1a;
      border-radius: 12px;
      padding: 20px;
      overflow: auto;
      z-index: 2147483647;
      box-shadow: 0 10px 50px rgba(0, 0, 0, 0.7);
      border: 1px solid #444;
    `;

    const closeButton = document.createElement("button");
    closeButton.textContent = "×";
    closeButton.className = "tag-overlay-close";
    closeButton.style.cssText = `
      position: absolute;
      top: 15px;
      right: 15px;
      background: none;
      border: none;
      font-size: 24px;
      cursor: pointer;
      color: white;
      z-index: 10;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      transition: all 0.2s ease;
    `;

    closeButton.addEventListener("mouseenter", () => {
      closeButton.style.background = "rgba(255, 255, 255, 0.1)";
    });

    closeButton.addEventListener("mouseleave", () => {
      closeButton.style.background = "none";
    });

    container.appendChild(closeButton);

    originalTagsParent = originalTags.parentNode;
    originalTagsNextSibling = originalTags.nextSibling;

    container.appendChild(originalTags);
    overlay.appendChild(container);

    originalTags.classList.add("tag-overlay-content");

    setTimeout(() => {
      const input = originalTags.querySelector(".form-add-tag__input");
      if (input) {
        input.focus();
        input.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
      }
    }, 100);

    const closeOverlay = () => {
      closeTagOverlay();
    };

    closeButton.addEventListener("click", closeOverlay);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        closeOverlay();
      }
    });

    const handleEscape = (e) => {
      if (e.key === "Escape" || e.key === "Esc") {
        closeOverlay();
      }
    };
    document.addEventListener("keydown", handleEscape, true);

    overlay._escapeHandler = handleEscape;

    isTagOverlayOpen = true;

    return overlay;
  }

  function restoreOriginalTags() {
    if (originalTags && originalTagsParent) {
      originalTags.classList.remove("tag-overlay-content");
      if (originalTagsNextSibling) {
        originalTagsParent.insertBefore(originalTags, originalTagsNextSibling);
      } else {
        originalTagsParent.appendChild(originalTags);
      }
    } else {
    }
  }

  function closeTagOverlay() {
    if (isTagOverlayOpen) {
      if (tagOverlay && tagOverlay._escapeHandler) {
        document.removeEventListener("keydown", tagOverlay._escapeHandler);
      }

      restoreOriginalTags();

      if (tagOverlay) {
        tagOverlay.remove();
        tagOverlay = null;
      }

      isTagOverlayOpen = false;
    } else {
    }
  }

  function toggleTagOverlay() {
    if (isTagOverlayOpen) {
      closeTagOverlay();
    } else {
      showTagOverlay();
    }
  }

  function focusTagInput() {
    if (Utilities.isFullscreen) {
      toggleTagOverlay();
      return;
    }

    if (isTagOverlayOpen) {
      closeTagOverlay();
      return;
    }

    const input = document.querySelector(".form-add-tag__input");
    if (input && input.offsetParent !== null) {
      input.focus();

      input.classList.add("input-focused");

      setTimeout(() => {
        input.classList.remove("input-focused");
      }, 1000);
    } 
  }

  return {
    isTagOverlayOpen,
    showTagOverlay,
    closeTagOverlay,
    toggleTagOverlay,
    focusTagInput,
  };
})();

// Command handling
window.addEventListener(
  "extensionCommand",
  (event) => {
    if (event.detail === "focus-tag-input") {
      TagDialog.focusTagInput();
      event.preventDefault();
    }
  },
  true
);
