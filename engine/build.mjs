// Builds the autofill engine (engine/README.md): the reference extension's fillers, vendored in engine/ref, bundled with
// the shims in engine/shims into two files:
//   engine/dist/content.js     the driver and every site filler, one classic script the worker injects into a tab's
//                              frames (chrome.scripting.executeScript); published in the extension as engine.js
//   engine/dist/background.js  the reference's browser-only background handlers, an ES module the worker imports
// wxt.config.ts runs this before every build; `npm run engine:build` runs it alone.
//
// Usage: node engine/build.mjs [--dev] [--vendor <reference src folder>]
//   --dev     unminified, with inline source maps, and the fillers' console diagnostics kept (a production build
//             silences them: engine/shims/quiet-console.js)
//   --vendor  build from the reference's own src folder instead of engine/ref, then copy exactly the files the two
//             bundles read into engine/ref (and nothing else), so engine/ref stays the reachable set
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = dirname(fileURLToPath(import.meta.url)).replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const ROOT = resolve(ENGINE, '..');
const SHIMS = join(ENGINE, 'shims');
const ENTRIES = join(ENGINE, 'entries');
export const ENGINE_REF = join(ENGINE, 'ref');
export const ENGINE_DIST = join(ENGINE, 'dist');

/** The vendored modules' package names the engine answers with a shim of its own (engine/shims). */
const PACKAGE_SHIMS = {
  '@parcel/transformer-js/src/esmodule-helpers.js': 'parcel-helpers.js',
  '@plasmohq/messaging': 'plasmo-messaging.js',
  '@plasmohq/storage': 'plasmo-storage.js',
  react: 'react-stub.js',
  'react-dom': 'react-stub.js',
  'react-dom/client': 'react-stub.js',
  'react/jsx-runtime': 'react-stub.js',
  'react/jsx-dev-runtime': 'react-stub.js',
  ahooks: 'ahooks-stub.js',
  console: 'console.js',
};
/** Vendored files the engine replaces whole (engine/shims says why for each). */
const FILE_SHIMS = {
  'contents/index.js': 'contents-index.js',
  'api/env-resolver.js': 'env-resolver.js',
  'components/TextareaGenerateButton.js': 'textarea-generate-button.js',
};
/** Parcel's dynamic imports kept the bundle's module ids; the comment beside each names the file. */
const PARCEL_IDS = {
  '9e0fd0fecdcdba85': '~contents/methods/answer',
  '6653ca6748e08ee0': '~contents/methods/answer',
  a02371f5412f50f4: '~contents/methods/dom',
  da3ae0c8d8acafe1: '~contents/sites/JobScore/rules',
};
/** Two Eightfold modules moved a folder up when the reference's sources were laid out: their imports, as written. */
const MOVED_IMPORTS = [
  { from: 'contents/sites/eightfold/careerhub.js', path: '../../option-resolve-rollout',
    to: 'contents/sites/option-resolve-rollout.js' },
  { from: 'contents/sites/eightfold/location-operation.js', path: './route', to: 'contents/sites/eightfold/careerhub/route.js' },
];

/**
 * Exact edits the engine makes to vendored files as it bundles them; engine/ref itself is never edited. Each `find`
 * must occur exactly once in its file, and each file must be bundled, so a reference whose code changed fails the build
 * rather than bundling unpatched.
 */
export const SOURCE_PATCHES = {
  // 2026-12-07 (the owner's error page: 'The specified value "2" does not conform to the required format,
  // "yyyy-MM-dd"', then "20", "202" … from Paylocity's Available to Start): its filler types the date a character at a
  // time and writes each part to the box. A date box rejects every part ("2" … "2026-12-1") with that warning and
  // clears itself, so only the last write ever held. On a box of a date's types only the whole value is written now:
  // the same keystrokes, the same waits and the same value, without the rejected writes before it.
  'contents/sites/paylocity/operations.js': [{
    find: 'input.value = typedValue,',
    replace: '(i === text.length - 1 || !/^(?:date|datetime-local|month|time|week)$/i.test(input.type))'
      + ' && (input.value = typedValue),',
  }],
  // 2026-12-08 (the owner's "can you make all select box work?"; UltiPro's "Please select the highest level of education
  // you have attained.", fixtures/ultipro/jr7-ultipro2-apply-1): several site fillers draw a group of radio buttons as a
  // checkbox rule ($checkboxs: the radio inputs; ultipro/rules.js), and the request's copy of a rule drops its elements,
  // so the worker planned one choice as boxes, which TailorIT's AI never answers and few rules read. The copy now says
  // when every one of its boxes is a radio button (background/engine/answerer.ts kindOf reads it).
  'contents/methods/answer.js': [{
    find: 'let serializedRule = (0, _lodashEs.omit)(rule, ...REQUEST_OMITTED_RULE_KEYS);',
    replace: 'let serializedRule = (0, _lodashEs.omit)(rule, ...REQUEST_OMITTED_RULE_KEYS);'
      + ' Array.isArray(rule?.$checkboxs) && rule.$checkboxs.length > 1'
      + ' && rule.$checkboxs.every((box) => "radio" === box?.type) && (serializedRule.inputType = "radio");',
  }],
};

/** `contents` of the vendored file at `rel` (its path in the source, with forward slashes), with SOURCE_PATCHES' edits
 *  made. Throws where an edit's `find` does not occur exactly once. */
export function patchSource(rel, contents) {
  return (SOURCE_PATCHES[rel] ?? []).reduce((text, { find, replace }) => {
    const at = text.indexOf(find);
    if (at < 0 || text.indexOf(find, at + find.length) >= 0) {
      throw new Error(`engine/build.mjs SOURCE_PATCHES: ${rel} no longer holds ${JSON.stringify(find)} exactly once`);
    }
    return text.slice(0, at) + replace + text.slice(at + find.length);
  }, contents);
}

function isFile(path) {
  return existsSync(path) && statSync(path).isFile();
}

/** A module path as Parcel resolved it: the file, then .js, .json, the folder's index.js; a .mjs import is its .js. */
function resolveFile(path) {
  const candidates = [path, `${path}.js`, `${path}.json`, join(path, 'index.js')];
  if (path.endsWith('.mjs')) candidates.push(path.replace(/\.mjs$/, '.js'));
  return candidates.find(isFile) ?? null;
}

const posix = (path) => path.split(sep).join('/');

function referencePlugin(source, missing, patched) {
  const inSource = (file) => !relative(source, file).startsWith('..');
  const shimOfBase = (base) => {
    if (!inSource(base)) return null;
    const rel = posix(relative(source, base)).replace(/\.js$/, '');
    const key = [`${rel}.js`, `${rel}/index.js`].find((candidate) => FILE_SHIMS[candidate]);
    return key ? join(SHIMS, FILE_SHIMS[key]) : null;
  };
  return {
    name: 'tailorit-reference',
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (args.kind === 'entry-point') return undefined;
        const spec = args.path;
        if (PACKAGE_SHIMS[spec]) return { path: join(SHIMS, PACKAGE_SHIMS[spec]) };
        const pkgRoot = spec.replace(/^(@[^/]+\/[^/]+|[^/@]+).*$/, '$1');
        if ((pkgRoot === '@plasmohq/messaging' || pkgRoot === '@plasmohq/storage') && PACKAGE_SHIMS[pkgRoot]) {
          return { path: join(SHIMS, PACKAGE_SHIMS[pkgRoot]) };
        }
        if (PARCEL_IDS[spec]) return build.resolve(PARCEL_IDS[spec], { importer: args.importer, kind: args.kind, resolveDir: args.resolveDir });
        if (spec.startsWith('~node_modules/')) {
          return build.resolve(spec.slice('~node_modules/'.length), { importer: args.importer, kind: args.kind, resolveDir: ROOT });
        }
        if (/^(url|data-text|raw):/.test(spec)) return { path: spec, namespace: 'tailorit-empty' };
        if (spec.startsWith('data-base64:')) {
          const target = spec.slice('data-base64:'.length).replace(/^~\/?/, '');
          const file = resolveFile(join(source, target));
          if (!file) {
            missing.add(`${spec} <- ${posix(relative(ROOT, args.importer))}`);
            return { path: spec, namespace: 'tailorit-empty' };
          }
          return { path: file, namespace: 'tailorit-dataurl' };
        }
        let base = null;
        if (spec.startsWith('~')) base = join(source, spec.slice(1).replace(/^\//, ''));
        else if (spec.startsWith('.')) {
          const importerRel = args.importer && inSource(args.importer) ? posix(relative(source, args.importer)) : '';
          const moved = MOVED_IMPORTS.find((entry) => entry.from === importerRel && entry.path === spec);
          base = moved ? join(source, moved.to) : join(args.resolveDir, spec);
        } else return undefined;
        // A file the engine replaces is answered by its shim whether or not engine/ref holds it (it never does).
        const shimmed = shimOfBase(base);
        if (shimmed) return { path: shimmed };
        const file = resolveFile(base);
        if (!file) {
          missing.add(`${spec} <- ${posix(relative(ROOT, args.importer))}`);
          return { path: spec, namespace: 'tailorit-empty' };
        }
        return { path: file };
      });
      build.onLoad({ filter: /\.js$/, namespace: 'file' }, (args) => {
        const rel = inSource(args.path) ? posix(relative(source, args.path)) : '';
        if (!SOURCE_PATCHES[rel]) return undefined;
        patched.add(rel);
        return { contents: patchSource(rel, readFileSync(args.path, 'utf8')), loader: 'js' };
      });
      build.onLoad({ filter: /.*/, namespace: 'tailorit-empty' }, () => ({ contents: 'module.exports = {};', loader: 'js' }));
      build.onLoad({ filter: /.*/, namespace: 'tailorit-dataurl' }, (args) => ({
        contents: readFileSync(args.path), loader: 'dataurl' }));
    },
  };
}

/**
 * Builds both bundles. Throws on an error, or when a vendored module imports a file the source does not hold (the
 * reference's layout, not ours: engine/build.mjs MOVED_IMPORTS and PARCEL_IDS name the known ones).
 */
export async function buildEngine({ source = ENGINE_REF, outDir = ENGINE_DIST, dev = false, quiet = false } = {}) {
  const require = createRequire(join(ROOT, 'package.json'));
  const esbuild = require('esbuild');
  const missing = new Set();
  const patched = new Set();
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
    nodePaths: [join(ROOT, 'node_modules')],
    define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
    plugins: [referencePlugin(source, missing, patched)],
  };
  // 2026-12-06: a production engine writes nothing to the console (engine/shims/quiet-console.js says why).
  const quietConsole = dev ? [] : [join(SHIMS, 'quiet-console.js')];
  mkdirSync(outDir, { recursive: true });
  const [content, background] = await Promise.all([
    // 2026-12-08: the page side sees engine/shims/chrome-content.js as `chrome`: once the extension is gone (reloaded,
    // updated, removed), what the reference left in the page calls nothing and throws nothing.
    esbuild.build({ ...common, entryPoints: [join(ENTRIES, 'content.js')], format: 'iife', outfile: join(outDir, 'content.js'),
      inject: [join(SHIMS, 'chrome-content.js'), ...quietConsole] }),
    // The background handlers see engine/shims/chrome-background.js as `chrome` (no webNavigation permission).
    // 2026-12-07 (the owner: "some ats platform auto-apply delay time is so slow"): no keepNames here. Its handlers hand
    // functions to chrome.scripting.executeScript({ func, world: 'MAIN' }), which runs each function's own source in the
    // page; keepNames writes `__name(inner, "inner")` into them, and the page has no `__name`, so each one threw before
    // it listened (Greenhouse's react-select helper: every select waited out its 3 s answer, twice when it clicked).
    esbuild.build({ ...common, keepNames: false, entryPoints: [join(ENTRIES, 'background.js')], format: 'esm',
      outfile: join(outDir, 'background.js'), inject: [join(SHIMS, 'chrome-background.js'), ...quietConsole] }),
  ]);
  if (missing.size > 0) {
    throw new Error(`The engine imports files its source does not hold:\n  ${[...missing].join('\n  ')}`);
  }
  const unpatched = Object.keys(SOURCE_PATCHES).filter((rel) => !patched.has(rel));
  if (unpatched.length > 0) {
    throw new Error(`engine/build.mjs SOURCE_PATCHES names files the engine no longer bundles:\n  ${unpatched.join('\n  ')}`);
  }
  writeFileSync(join(outDir, 'background.d.ts'), BACKGROUND_TYPES);
  const inputs = new Set([...Object.keys(content.metafile?.inputs ?? {}), ...Object.keys(background.metafile?.inputs ?? {})]
    .map((input) => resolve(ROOT, input.replace(/^[a-z-]+:/, ''))));
  if (!quiet) {
    const size = (name) => statSync(join(outDir, name)).size;
    console.log(`engine: content.js ${size('content.js')} bytes, background.js ${size('background.js')} bytes, `
      + `${[...inputs].filter((input) => !relative(source, input).startsWith('..')).length} vendored modules`);
  }
  return { inputs: [...inputs] };
}

/** The background bundle's types, for src/background/engine (written beside the bundle on every build). */
const BACKGROUND_TYPES = `// Written by engine/build.mjs.
export declare const REFERENCE_HANDLER_NAMES: readonly string[];
export declare function engineSupportsAddress(href: string): boolean;
export declare function handleReferenceMessage(name: string, body: unknown, sender: unknown):
  Promise<{ handled: false } | { handled: true; data: unknown }>;
`;

/** Copies the files a build from `source` read into engine/ref, replacing what was there. */
function vendor(source, inputs) {
  const files = inputs.filter((input) => !relative(source, input).startsWith('..') && isFile(input));
  rmSync(ENGINE_REF, { recursive: true, force: true });
  for (const file of files) {
    const target = join(ENGINE_REF, relative(source, file));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
  }
  console.log(`engine: vendored ${files.length} files from ${source} into ${ENGINE_REF}`);
}

const isMain = process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (isMain) {
  const args = process.argv.slice(2);
  const dev = args.includes('--dev');
  const vendorAt = args.indexOf('--vendor');
  try {
    if (vendorAt >= 0) {
      const source = resolve(args[vendorAt + 1] ?? '');
      const { inputs } = await buildEngine({ source, dev: true, quiet: true });
      vendor(source, inputs);
    }
    await buildEngine({ dev });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
