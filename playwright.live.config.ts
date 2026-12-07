import { defineConfig } from '@playwright/test';
import type { ExtensionOptions } from './e2e/fixtures.ts';

// A live check (never part of verify): the e2e build against the mock TailorIT, on real ATS pages
// (e2e/live/live.spec.ts). Run: node scripts/e2e.mjs --skip-build -- --config playwright.live.config.ts
// The browser may resolve real hosts (e2e/fixtures.ts noNetwork).
process.env.TIA_LIVE_NET = '1';

export default defineConfig<ExtensionOptions>({
  testDir: './e2e/live',
  outputDir: './e2e/artifacts/.live',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  reporter: [['list']],
  // TIA_LIVE_EXT: another build of the e2e variant (`TAILORIT_BUILD=e2e npx wxt build --mode development` writes
  // .output-e2e/chrome-mv3-dev, whose engine keeps the reference fillers' console: engine/build.mjs --dev).
  projects: [{ name: 'live', use: { extensionPath: process.env.TIA_LIVE_EXT ?? '.output-e2e/chrome-mv3', build: 'e2e' } }],
});
