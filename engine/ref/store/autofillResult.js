var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "useAutofillResultStore", () => useAutofillResultStore);
var _zustand = require("zustand"),
  _autofillProgressProtocol = require("~core/autofill-progress-protocol");
let useAutofillResultStore = (0, _zustand.create)((setState, getState) => ({
  isFilling: false,
  setIsFilling: isFilling => setState({ isFilling: isFilling }),
  stopCurrentFilling: () => setState(state => ({
    isFilling: false,
    autoFillResult: state.autoFillResult ? { ...state.autoFillResult, currentField: null } : state.autoFillResult
  })),
  fillingMode: "standard_autofill",
  setFillingMode: fillingMode => setState({ fillingMode: fillingMode }),
  progressTitle: null,
  setProgressTitle: progressTitle => setState({ progressTitle: progressTitle }),
  hasClickedAutoFill: false,
  setHasClickedAutoFill: hasClickedAutoFill => setState({ hasClickedAutoFill: hasClickedAutoFill }),
  autoFillResult: null,
  progressSessionId: null,
  latestProgressSessionId: null,
  setAutoFillResult: autoFillResult => setState({ autoFillResult: autoFillResult, progressSessionId: null }),
  applyAutoFillProgressMessage: progressMessage => setState(state => {
    let nextProgress = (0, _autofillProgressProtocol.applyAutofillProgressMessage)(
      { sessionId: state.progressSessionId, data: state.autoFillResult },
      progressMessage
    );
    return nextProgress.sessionId === state.progressSessionId && nextProgress.data === state.autoFillResult
      ? state
      : {
        autoFillResult: nextProgress.data,
        latestProgressSessionId: nextProgress.sessionId ?? state.latestProgressSessionId,
        progressSessionId: nextProgress.sessionId
      }
  })
}))
