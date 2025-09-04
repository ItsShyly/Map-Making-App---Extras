window.TagFeedback = (function() {
  let tagFeedbackContainer = null;

  function createTagFeedbackContainer() {
    if (tagFeedbackContainer) {

      return tagFeedbackContainer;
    }


    
    tagFeedbackContainer = document.createElement("div");
    tagFeedbackContainer.id = "tag-feedback-container";
    tagFeedbackContainer.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 10px;
      z-index: 2147483647;
      max-width: 300px;
      pointer-events: none;
    `;

    document.body.appendChild(tagFeedbackContainer);


    return tagFeedbackContainer;
  }

  function showTagFeedback(tagName, bgColor, textColor) {

    
    const container = createTagFeedbackContainer();

    if (Utilities.isFullscreen) {

      const fullscreenElement = Utilities.getFullscreenElement();
      if (fullscreenElement && tagFeedbackContainer.parentNode !== fullscreenElement) {
        fullscreenElement.appendChild(tagFeedbackContainer);
      }
    }

    const feedback = document.createElement("div");
    feedback.className = "tag-feedback";
    feedback.style.cssText = `
      padding: 12px 20px;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      display: flex;
      align-items: center;
      animation: fadeIn 0.3s ease-out, fadeOut 0.3s ease-out 1.7s;
      opacity: 1;
      transform: translateY(0);
    `;

    feedback.style.backgroundColor = bgColor;
    feedback.style.color = textColor;

    feedback.innerHTML = `
      <span style="margin-right: 10px; font-size: 18px;">✓</span>
      ${tagName}
    `;

    container.appendChild(feedback);


    setTimeout(() => {
      feedback.remove();

    }, 2000);
  }

  return {
    createTagFeedbackContainer,
    showTagFeedback,
    tagFeedbackContainer
  };
})();