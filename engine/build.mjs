// Builds the autofill engine (engine/README.md) from its TypeScript in engine/src into two files:
//   engine/dist/content.js     the driver and every site filler, one classic script the worker injects into a tab's
//                              frames (chrome.scripting.executeScript); published in the extension as engine.js
//   engine/dist/background.js  the background handlers, an ES module the worker imports
// wxt.config.ts runs this before every build; `npm run engine:build` runs it alone. esbuild only strips the types (it
// checks none): `npx tsc -p engine/tsconfig.json` checks them (scripts/verify.mjs runs it).
//
// Usage: node engine/build.mjs [--dev]
//   --dev     unminified, with inline source maps, and the fillers' console diagnostics kept (a production build
//             silences them: engine/src/platform/quiet-console.ts)
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = dirname(fileURLToPath(import.meta.url)).replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const ROOT = resolve(ENGINE, '..');
export const ENGINE_SRC = join(ENGINE, 'src');
export const ENGINE_DIST = join(ENGINE, 'dist');
const TSCONFIG = join(ENGINE, 'tsconfig.json');

/**
 * The packages the engine imports, each pinned to the one file the reference's build loaded. The reference required
 * them as CommonJS; an ES import would otherwise resolve some to their ES builds, other code than the reference ran.
 */
export const PACKAGE_FILES = {
  '@webext-core/match-patterns': '@webext-core/match-patterns/dist/index.mjs',
  'dataurl-to-blob': 'dataurl-to-blob/index.js',
  dayjs: 'dayjs/dayjs.min.js',
  'dayjs/plugin/customParseFormat': 'dayjs/plugin/customParseFormat.js',
  'dayjs/plugin/relativeTime': 'dayjs/plugin/relativeTime.js',
  'fuse.js': 'fuse.js/dist/fuse.cjs',
  'intl-tel-input/data': 'intl-tel-input/build/js/data.js',
  'intl-tel-input/i18n/en': 'intl-tel-input/build/js/i18n/en/index.js',
  'libphonenumber-js/core': 'libphonenumber-js/core/index.cjs',
  'libphonenumber-js/min/metadata': 'libphonenumber-js/metadata.min.json',
  'lodash-es': 'lodash-es/lodash.js',
  zustand: 'zustand/esm/index.js',
};

/**
 * The packages the engine answers with a stand-in of its own (engine/src/platform), whoever imports them, as the
 * reference's build did: React for zustand's store hook, the others for the reference's own imports (which now name the
 * stand-ins themselves). A path inside @plasmohq/messaging or @plasmohq/storage is that package's stand-in too.
 */
const STAND_INS = {
  '@plasmohq/messaging': 'platform/messaging',
  '@plasmohq/storage': 'platform/storage',
  react: 'platform/react-stub',
  'react-dom': 'platform/react-stub',
  'react-dom/client': 'platform/react-stub',
  'react/jsx-runtime': 'platform/react-stub',
  'react/jsx-dev-runtime': 'platform/react-stub',
  ahooks: 'platform/ahooks-stub',
  console: 'platform/console',
};

/** Whether `file` is in the folder `dir` (on another drive, relative() answers an absolute path). */
function isInside(/** @type {string} */ dir, /** @type {string} */ file) {
  const path = relative(dir, file);
  return !path.startsWith('..') && !isAbsolute(path);
}

/** A module of the engine's source, whichever language its file is in (engine/src is TypeScript; .js is accepted). */
function sourceFile(source, path) {
  const file = [`${path}.ts`, `${path}.js`].map((candidate) => join(source, candidate)).find((candidate) => existsSync(candidate));
  if (!file) throw new Error(`engine/build.mjs: ${relative(ROOT, join(source, path))}.ts is missing`);
  return file;
}

/**
 * The engine's imports of packages: a stand-in's (STAND_INS), from anywhere; the engine's own others, pinned
 * (PACKAGE_FILES). Any other package import of the engine's own code fails the build: pin it first.
 */
function packagesPlugin(source, unpinned) {
  const inSource = (/** @type {string} */ file) => isInside(source, file);
  return {
    name: 'tailorit-engine-packages',
    setup(/** @type {import('esbuild').PluginBuild} */ build) {
      build.onResolve({ filter: /^[^./]/ }, (args) => {
        if (args.kind === 'entry-point') return undefined;
        const packageName = args.path.replace(/^(@[^/]+\/[^/]+|[^/@]+).*$/, '$1');
        const standIn = Object.hasOwn(STAND_INS, args.path) ? args.path
          : packageName === '@plasmohq/messaging' || packageName === '@plasmohq/storage' ? packageName : null;
        if (standIn) return { path: sourceFile(source, STAND_INS[/** @type {keyof typeof STAND_INS} */ (standIn)]) };
        if (!args.importer || !inSource(args.importer)) return undefined;
        if (Object.hasOwn(PACKAGE_FILES, args.path)) {
          const pinned = PACKAGE_FILES[/** @type {keyof typeof PACKAGE_FILES} */ (args.path)];
          return { path: join(ROOT, 'node_modules', ...pinned.split('/')) };
        }
        unpinned.add(`${args.path} <- ${relative(ROOT, args.importer)}`);
        return undefined;
      });
    },
  };
}

/** Builds both bundles from `source` (engine/src) into `outDir`. Throws on an error. */
export async function buildEngine({ source = ENGINE_SRC, outDir = ENGINE_DIST, dev = false, quiet = false } = {}) {
  const require = createRequire(join(ROOT, 'package.json'));
  /** @type {typeof import('esbuild')} */
  const esbuild = require('esbuild');
  /** @type {Set<string>} */
  const unpinned = new Set();
  /** @type {import('esbuild').BuildOptions} */
  const common = {
    bundle: true,
    platform: 'browser',
    target: ['chrome120'],
    legalComments: 'none',
    charset: 'utf8',
    logLevel: 'silent',
    metafile: true,
    minify: !dev,
    keepNames: true,
    sourcemap: dev ? 'inline' : false,
    tsconfig: TSCONFIG,
    nodePaths: [join(ROOT, 'node_modules')],
    define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
    plugins: [packagesPlugin(source, unpinned)],
  };
  // 2026-12-06: a production engine writes nothing to the console (engine/src/platform/quiet-console.ts says why).
  const quietConsole = dev ? [] : [sourceFile(source, 'platform/quiet-console')];
  mkdirSync(outDir, { recursive: true });
  const [content, background] = await Promise.all([
    // 2026-12-08: the page side sees engine/src/platform/chrome-content.ts as `chrome`: once the extension is gone
    // (reloaded, updated, removed), what the engine left in the page calls nothing and throws nothing.
    esbuild.build({ ...common, entryPoints: [sourceFile(source, 'entries/content')], format: 'iife',
      outfile: join(outDir, 'content.js'), inject: [sourceFile(source, 'platform/chrome-content'), ...quietConsole] }),
    // The background handlers see engine/src/platform/chrome-background.ts as `chrome` (no webNavigation permission).
    // 2026-12-07 (the owner: "some ats platform auto-apply delay time is so slow"): no keepNames here. Its handlers hand
    // functions to chrome.scripting.executeScript({ func, world: 'MAIN' }), which runs each function's own source in the
    // page; keepNames writes `__name(inner, "inner")` into them, and the page has no `__name`, so each one threw before
    // it listened (Greenhouse's react-select helper: every select waited out its 3 s answer, twice when it clicked).
    esbuild.build({ ...common, keepNames: false, entryPoints: [sourceFile(source, 'entries/background')], format: 'esm',
      outfile: join(outDir, 'background.js'), inject: [sourceFile(source, 'platform/chrome-background'), ...quietConsole] }),
  ]);
  if (unpinned.size > 0) {
    throw new Error(`The engine imports packages engine/build.mjs PACKAGE_FILES does not pin:\n  ${[...unpinned].join('\n  ')}`);
  }
  writeFileSync(join(outDir, 'background.d.ts'), BACKGROUND_TYPES);
  const inputs = new Set([...Object.keys(content.metafile?.inputs ?? {}), ...Object.keys(background.metafile?.inputs ?? {})]
    .map((input) => resolve(ROOT, input.replace(/^[a-z-]+:/, ''))));
  if (!quiet) {
    const size = (/** @type {string} */ name) => statSync(join(outDir, name)).size;
    console.log(`engine: content.js ${size('content.js')} bytes, background.js ${size('background.js')} bytes, `
      + `${[...inputs].filter((input) => isInside(source, input)).length} modules of engine/src`);
  }
  return { inputs: [...inputs] };
}

/** The background bundle's types, for src/background/engine (written beside the bundle on every build). */
const BACKGROUND_TYPES = `// Written by engine/build.mjs.
export declare const REFERENCE_HANDLER_NAMES: readonly string[];
export declare function engineSupportsAddress(href: string): boolean;
export declare function engineSupportsFrameAddress(href: string): boolean;
export declare function handleReferenceMessage(name: string, body: unknown, sender: unknown):
  Promise<{ handled: false } | { handled: true; data: unknown }>;
`;

const isMain = process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (isMain) {
  try {
    await buildEngine({ dev: process.argv.slice(2).includes('--dev') });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
