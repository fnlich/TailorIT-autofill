import { create } from "zustand";
import { applyAutofillProgressMessage } from "../core/autofill-progress-protocol";
export const useAutofillResultStore = create<any>((setState, getState) => ({
  isFilling: false,
  setIsFilling: isFilling => setState({
    isFilling
  }),
  stopCurrentFilling: () => setState(state => ({
    isFilling: false,
    autoFillResult: state.autoFillResult ? {
      ...state.autoFillResult,
      currentField: null
    } : state.autoFillResult
  })),
  fillingMode: "standard_autofill",
  setFillingMode: fillingMode => setState({
    fillingMode
  }),
  progressTitle: null,
  setProgressTitle: progressTitle => setState({
    progressTitle
  }),
  hasClickedAutoFill: false,
  setHasClickedAutoFill: hasClickedAutoFill => setState({
    hasClickedAutoFill
  }),
  autoFillResult: null,
  progressSessionId: null,
  latestProgressSessionId: null,
  setAutoFillResult: autoFillResult => setState({
    autoFillResult,
    progressSessionId: null
  }),
  applyAutoFillProgressMessage: progressMessage => setState(state => {
    const nextProgress = applyAutofillProgressMessage({
      sessionId: state.progressSessionId,
      data: state.autoFillResult
    }, progressMessage);
    return nextProgress.sessionId === state.progressSessionId && nextProgress.data === state.autoFillResult ? state : {
      autoFillResult: nextProgress.data,
      latestProgressSessionId: nextProgress.sessionId ?? state.latestProgressSessionId,
      progressSessionId: nextProgress.sessionId
    };
  })
}));
