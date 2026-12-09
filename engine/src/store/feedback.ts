import { create } from "zustand";
import { setRatingModalVisible } from "../core/submission-prompt-priority";
export const useFeedbackStore = create<any>(setState => ({
  openFeedbackPopup: false,
  showStarRatingModal: false,
  setOpenFeedbackPopup: openFeedbackPopup => {
    setState({
      openFeedbackPopup
    });
  },
  setShowStarRatingModal: showStarRatingModal => {
    setState({
      showStarRatingModal
    });
  }
}));
useFeedbackStore.subscribe(state => {
  setRatingModalVisible(state.showStarRatingModal);
});
