// Runs Vitest from the project folder with an upper-case drive letter. On Windows a terminal opened on "f:\..."
// (VS Code opens folders this way) makes Node load Vitest's runner under "F:\..." and the test files' "vitest" import
// under "f:\...": two copies of one module, and every test file fails with "Vitest failed to find the runner".
// Usage: node scripts/vitest.mjs <vitest arguments>
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..').replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const result = spawnSync(process.execPath, [join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), ...process.argv.slice(2)], {
  cwd: ROOT,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
