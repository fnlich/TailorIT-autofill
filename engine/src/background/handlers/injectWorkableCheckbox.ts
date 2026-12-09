function workableCheckboxInMainWorld() {
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  function isChecked(input) {
    return input.checked === true;
  }
  function pushUnique(list, item) {
    if (item && !list.includes(item)) list.push(item);
  }
  function normalizeText(text) {
    return String(text ?? "").toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim();
  }
  function getElementText(element) {
    return element ? normalizeText(element.innerText || element.textContent || "") : "";
  }
  function createMouseEvent(eventType) {
    return new MouseEvent(eventType, {
      bubbles: true,
      cancelable: true,
      view: window
    });
  }
  function sendResponse(payload) {
    document.dispatchEvent(new CustomEvent("__ti_workable_checkbox_response", {
      detail: payload
    }));
  }
  if (!window.__ti_workable_checkbox_injected) {
    window.__ti_workable_checkbox_injected = true;
    document.addEventListener("__ti_workable_checkbox_request", async (event: CustomEvent) => {
      const detail = event.detail || {};
      const requestId = detail.requestId;
      const selector = detail.selector;
      const label = detail.label;
      const options = Array.isArray(detail.options) ? detail.options : [];
      const response: Record<string, any> = {
        requestId,
        success: false
      };
      try {
        const checkboxInput = document.querySelector(selector);
        if (!(checkboxInput instanceof HTMLInputElement)) {
          response.error = "checkbox input not found";
          sendResponse(response);
          return;
        }
        if (!isChecked(checkboxInput)) {
          for (const clickTarget of function (inputElement, labelText, optionTexts) {
            const targets = [];
            const optionContainer = inputElement.closest("[data-ui='option']");
            for (const matchedElement of (pushUnique(targets, inputElement.closest("label")), pushUnique(targets, function (checkbox) {
              if (!checkbox.id) return null;
              const escapedId = checkbox.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
              try {
                return document.querySelector(`label[for="${escapedId}"]`);
              } catch {
                return null;
              }
            }(inputElement)), pushUnique(targets, inputElement.closest("[role='checkbox']")), pushUnique(targets, optionContainer), function (fieldLabel, fieldOptions) {
              const searchPhrases = function (labelValue, optionValues) {
                const phrases = [labelValue, ...optionValues].map(normalizeText).filter(phrase => phrase && phrase !== "*" && phrase.length >= 4);
                const joinedPhrases = phrases.join(" ");
                if (["agree", "accept", "acknowledge", "authorize", "certify", "consent", "privacy", "terms", "notice", "read understand"].some(consentKeyword => joinedPhrases.includes(consentKeyword))) phrases.push("privacy notice", "consent to the processing", "processing of my data", "part of this application");
                return Array.from(new Set(phrases));
              }(fieldLabel, fieldOptions);
              return searchPhrases.length ? Array.from(document.querySelectorAll("label, [role='checkbox'], [data-ui='option'], button, span, div")).filter(candidate => function (candidateElement, phraseList) {
                const elementText = getElementText(candidateElement);
                return !!elementText && phraseList.some(searchPhrase => searchPhrase.length < 8 ? elementText === searchPhrase : elementText.includes(searchPhrase) || searchPhrase.includes(elementText) && elementText.length >= 16);
              }(candidate, searchPhrases)).sort((firstElement, secondElement) => getElementText(firstElement).length - getElementText(secondElement).length) : [];
            }(labelText, optionTexts))) pushUnique(targets, matchedElement);
            pushUnique(targets, inputElement);
            return targets;
          }(checkboxInput, label, options)) {
            clickTarget.scrollIntoView?.({
              block: "center",
              inline: "nearest"
            });
            clickTarget.focus?.();
            clickTarget.dispatchEvent(createMouseEvent("mousedown"));
            clickTarget.dispatchEvent(createMouseEvent("mouseup"));
            clickTarget.click();
            await sleep(120);
            if (isChecked(checkboxInput) && (await sleep(150), isChecked(checkboxInput))) break;
          }
        }
        if (isChecked(checkboxInput)) {
          checkboxInput.dispatchEvent(new Event("input", {
            bubbles: true,
            cancelable: true
          }));
          checkboxInput.dispatchEvent(new Event("change", {
            bubbles: true,
            cancelable: true
          }));
          checkboxInput.dispatchEvent(new Event("blur", {
            bubbles: true,
            cancelable: true
          }));
          await sleep(120);
        }
        response.success = isChecked(checkboxInput);
        response.checked = checkboxInput.checked;
        response.visualState = function (targetInput) {
          const optionWrapper = targetInput.closest("[data-ui='option']");
          const stateElements = [targetInput.closest("[role='checkbox']"), targetInput.closest("label[data-checked]"), optionWrapper?.querySelector("label[data-checked]"), targetInput.closest("label")];
          for (const stateElement of stateElements) {
            const checkedState = function (node) {
              if (!node) return null;
              for (const attributeName of ["aria-checked", "data-checked"]) {
                const attributeValue = node.getAttribute(attributeName);
                if (attributeValue === "true") return true;
                if (attributeValue === "false") return false;
              }
              return null;
            }(stateElement);
            if (checkedState !== null) return checkedState;
          }
          return null;
        }(checkboxInput);
      } catch (error) {
        response.error = String(error);
      }
      sendResponse(response);
    });
  }
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const frameId = req.sender?.frameId ?? 0;
    if (!tabId) {
      res.send({
        success: false
      });
      return;
    }
    await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: workableCheckboxInMainWorld,
      world: "MAIN"
    });
    res.send({
      success: true
    });
  } catch (error) {
    console.error("[injectWorkableCheckbox] injection failed:", error);
    res.send({
      success: false
    });
  }
};
export default _default;
