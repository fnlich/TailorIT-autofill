import { MESSAGE_EVENTS } from "../../constants/core-enums";
export async function runIcimsContinuation(runContinuation, postMessageToParent, initialProgress) {
  postMessageToParent({
    type: MESSAGE_EVENTS.autoFillStartFromIframe,
    ...(initialProgress ? {
      initialProgress
    } : {})
  });
  try {
    return await runContinuation();
  } finally {
    postMessageToParent({
      type: MESSAGE_EVENTS.autoFillCompleteFromIframe
    });
  }
}
