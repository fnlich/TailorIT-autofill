import '../shared/zod-setup';
import { defineBackground } from 'wxt/utils/define-background';
import {
  engineSupportsAddress, engineSupportsFrameAddress, handleReferenceMessage,
} from '../../engine/dist/background.js';
import { startWorker } from '../background';

export default defineBackground(() => {
  // The autofill engine's own browser-only handlers (engine/README.md), handed to the worker, with its support rules
  // (2026-12-10, the audit's S6-03: its frame rule too).
  startWorker({ engineReference: handleReferenceMessage, engineSupports: engineSupportsAddress,
    engineSupportsFrame: engineSupportsFrameAddress });
});
