function workableCheckboxInMainWorld() {
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
  function isChecked(input) {
    return true === input.checked
  }
  function pushUnique(list, item) {
    item && !list.includes(item) && list.push(item)
  }
  function normalizeText(text) {
    return String(text ?? "").toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim()
  }
  function getElementText(element) {
    return element ? normalizeText(element.innerText || element.textContent || "") : ""
  }
  function createMouseEvent(eventType) {
    return new MouseEvent(eventType, { bubbles: true, cancelable: true, view: window })
  }
  function sendResponse(payload) {
    document.dispatchEvent(new CustomEvent("__ti_workable_checkbox_response", { detail: payload }))
  }
  window.__ti_workable_checkbox_injected
    || (window.__ti_workable_checkbox_injected = true,
      document.addEventListener("__ti_workable_checkbox_request", async event => {
        let detail = event.detail || {},
          requestId = detail.requestId,
          selector = detail.selector,
          label = detail.label,
          options = Array.isArray(detail.options) ? detail.options : [],
          response = { requestId: requestId, success: false };
        try {
          let checkboxInput = document.querySelector(selector);
          if (!(checkboxInput instanceof HTMLInputElement)) {
            response.error = "checkbox input not found",
              sendResponse(response);
            return
          }
          if (!isChecked(checkboxInput)) {
            for (let clickTarget of function (inputElement, labelText, optionTexts) {
              let targets = [],
                optionContainer = inputElement.closest("[data-ui='option']");
              for (let matchedElement of (pushUnique(targets, inputElement.closest("label")),
                pushUnique(
                  targets,
                  function (checkbox) {
                    if (!checkbox.id) return null;
                    let escapedId = checkbox.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
                    try {
                      return document.querySelector(`label[for="${escapedId}"]`)
                    } catch {
                      return null
                    }
                  }(inputElement)
                ),
                pushUnique(targets, inputElement.closest("[role='checkbox']")),
                pushUnique(targets, optionContainer),
                function (fieldLabel, fieldOptions) {
                  let searchPhrases = function (labelValue, optionValues) {
                    let phrases = [labelValue, ...optionValues].map(normalizeText)
                        .filter(phrase => phrase && "*" !== phrase && phrase.length >= 4),
                      joinedPhrases = phrases.join(" ");
                    return [
                        "agree", "accept", "acknowledge", "authorize", "certify", "consent", "privacy", "terms", "notice",
                        "read understand"
                      ].some(consentKeyword => joinedPhrases.includes(consentKeyword))
                      && phrases.push(
                        "privacy notice",
                        "consent to the processing",
                        "processing of my data",
                        "part of this application"
                      ),
                      Array.from(new Set(phrases))
                  }(
                    fieldLabel,
                    fieldOptions
                  );
                  return searchPhrases.length
                    ? Array
                      .from(document.querySelectorAll("label, [role='checkbox'], [data-ui='option'], button, span, div"))
                      .filter(candidate => (function (candidateElement, phraseList) {
                        let elementText = getElementText(candidateElement);
                        return !!elementText
                          && phraseList.some(searchPhrase => searchPhrase.length < 8
                            ? elementText === searchPhrase
                            : elementText.includes(searchPhrase) || searchPhrase.includes(elementText) && elementText.length >= 16)
                      })(
                        candidate,
                        searchPhrases
                      ))
                      .sort((firstElement, secondElement) => getElementText(firstElement).length - getElementText(secondElement).length)
                    : []
                }(
                  labelText,
                  optionTexts
                )))
                pushUnique(targets, matchedElement);
              return pushUnique(targets, inputElement), targets
            }(
              checkboxInput,
              label,
              options
            ))
              if (clickTarget.scrollIntoView?.({ block: "center", inline: "nearest" }),
                clickTarget.focus?.(),
                clickTarget.dispatchEvent(createMouseEvent("mousedown")),
                clickTarget.dispatchEvent(createMouseEvent("mouseup")),
                clickTarget.click(),
                await sleep(120),
                isChecked(checkboxInput) && (await sleep(150), isChecked(checkboxInput)))
                break
          }
          isChecked(checkboxInput)
            && (checkboxInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
              checkboxInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
              checkboxInput.dispatchEvent(new Event("blur", { bubbles: true, cancelable: true })),
              await sleep(120)),
            response.success = isChecked(checkboxInput),
            response.checked = checkboxInput.checked,
            response.visualState = function (targetInput) {
              let optionWrapper = targetInput.closest("[data-ui='option']"),
                stateElements = [
                  targetInput.closest("[role='checkbox']"),
                  targetInput.closest("label[data-checked]"),
                  optionWrapper?.querySelector("label[data-checked]"),
                  targetInput.closest("label")
                ];
              for (let stateElement of stateElements) {
                let checkedState = function (node) {
                  if (!node) return null;
                  for (let attributeName of ["aria-checked", "data-checked"]) {
                    let attributeValue = node.getAttribute(attributeName);
                    if ("true" === attributeValue) return true;
                    if ("false" === attributeValue) return false
                  }
                  return null
                }(stateElement);
                if (null !== checkedState) return checkedState
              }
              return null
            }(checkboxInput)
        } catch (error) {
          response.error = String(error)
        }
        sendResponse(response)
      }))
}
require("@parcel/transformer-js/src/esmodule-helpers.js").defineInteropFlag(exports);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      frameId = req.sender?.frameId ?? 0;
    if (!tabId) {
      res.send({ success: false });
      return
    }
    await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: workableCheckboxInMainWorld,
      world: "MAIN"
    }),
      res.send({ success: true })
  } catch (error) {
    console.error("[injectWorkableCheckbox] injection failed:", error),
      res.send({ success: false })
  }
};
exports.default = _default
