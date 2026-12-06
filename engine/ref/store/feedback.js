var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "useFeedbackStore", () => useFeedbackStore);
var _zustand = require("zustand"),
  _submissionPromptPriority = require("~core/submission-prompt-priority");
let useFeedbackStore = (0, _zustand.create)(setState => ({
  openFeedbackPopup: false,
  showStarRatingModal: false,
  setOpenFeedbackPopup: openFeedbackPopup => {
    setState({ openFeedbackPopup: openFeedbackPopup })
  },
  setShowStarRatingModal: showStarRatingModal => {
    setState({ showStarRatingModal: showStarRatingModal })
  }
}));
useFeedbackStore.subscribe(state => {
  (0, _submissionPromptPriority.setRatingModalVisible)(state.showStarRatingModal)
})
