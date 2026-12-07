import '../shared/zod-setup';
import { defineBackground } from 'wxt/utils/define-background';
import { engineSupportsAddress, handleReferenceMessage } from '../../engine/dist/background.js';
import { startWorker } from '../background';

export default defineBackground(() => {
  // The autofill engine's own browser-only handlers (engine/README.md), handed to the worker.
  startWorker({ engineReference: handleReferenceMessage, engineSupports: engineSupportsAddress });
});
