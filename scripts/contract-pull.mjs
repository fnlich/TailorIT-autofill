// Copies TailorIT's contract into the extension from a TailorIT checkout or worktree, byte for byte, as folder pairs:
//   - the autofill contract: the files contract.json records (packages/shared/src/autofill/*.ts but the tests) into
//     src/contract/tailorit/, and the record itself with its examples (packages/shared/contract/autofill/v1/ -> v1/);
//   - v3.9.1 (TailorIT's v391 AUTO): the extension's contract files outside the hash-pinned autofill folder, the
//     automatic job adds' route and the posting patterns (packages/shared/src/extension/*.ts but the tests) into
//     src/contract/tailorit-extension/, with their record and examples (packages/shared/contract/extension/v1/ -> v1/);
// then SOURCE.json (in src/contract/tailorit/) naming the commit they came from. Every file is checked against its
// record's SHA-256 (over the LF text, as TailorIT computes it) before anything is written, and TailorIT may hold no
// uncommitted change in any of the folders, so that commit holds exactly these bytes. The copies are never edited by
// hand: test/contract.test.ts and test/contract-extension.test.ts check them against the same records. With --check
// nothing is written.
// Usage: node scripts/contract-pull.mjs <TailorIT folder> [--check]   (npm run contract:pull -- F:\Develop\TailorIT)
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { paint } from './proc.mjs';

const ROOT = resolve(import.meta.dirname, '..');

/** The folder pairs, in order: the first holds SOURCE.json. */
const PAIRS = [
  {
    name: 'autofill',
    dest: join(ROOT, 'src', 'contract', 'tailorit'),
    shown: 'src/contract/tailorit',
    source: 'packages/shared/src/autofill',
    record: 'packages/shared/contract/autofill/v1',
    command: 'npm run autofill:contract',
  },
  {
    name: 'extension',
    dest: join(ROOT, 'src', 'contract', 'tailorit-extension'),
    shown: 'src/contract/tailorit-extension',
    source: 'packages/shared/src/extension',
    record: 'packages/shared/contract/extension/v1',
    command: 'WRITE_EXTENSION_CONTRACT=1 npx vitest run apps/api/test/v391-extension-contract.test.ts',
  },
];

/** @param {string} message @returns {never} */
function fail(message) {
  console.error(paint('red', `✗ contract:pull: ${message}`));
  process.exit(1);
}

const args = process.argv.slice(2);
const check = args.includes('--check');
const [folder, ...extra] = args.filter((arg) => arg !== '--check');
if (folder === undefined || extra.length > 0 || folder.startsWith('-')) {
  fail('name the TailorIT folder once: npm run contract:pull -- F:\\Develop\\TailorIT [--check]');
}
const TAILORIT = resolve(folder);
for (const pair of PAIRS) {
  if (!existsSync(join(TAILORIT, pair.record, 'contract.json'))) fail(`${TAILORIT} holds no ${pair.record}/contract.json`);
}

/** TailorIT's hash: SHA-256 over the text with LF line ends. @param {Buffer} bytes */
const sha256 = (bytes) =>
  createHash('sha256').update(bytes.toString('utf8').replace(/\r\n?/g, '\n'), 'utf8').digest('hex');

/** @param {string[]} gitArgs */
function git(...gitArgs) {
  const result = spawnSync('git', ['-C', TAILORIT, ...gitArgs], { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) fail(`git ${gitArgs.join(' ')} failed: ${(result.stderr ?? '').trim()}`);
  return result.stdout.trim();
}

/** Every file under `dir`, relative to it with forward slashes, sorted. @param {string} dir @returns {string[]} */
function filesUnder(dir, prefix = '') {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory() ? filesUnder(join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`],
    )
    .sort();
}

const folders = PAIRS.flatMap((pair) => [pair.source, pair.record]);
const dirty = git('status', '--porcelain', '--untracked-files=all', '--', ...folders);
if (dirty) fail(`TailorIT has uncommitted changes in its contract; commit them first:\n${dirty}`);

/** @param {string[]} a @param {string[]} b */
const same = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * One pair's copy: each path under its folder (forward slashes) and its bytes, and its record.
 * @param {(typeof PAIRS)[number]} pair
 */
function copyOf(pair) {
  const recordBytes = readFileSync(join(TAILORIT, pair.record, 'contract.json'));
  /** @type {{ apiVersion: number; zod: string; files: Record<string, string>; fixtures: Record<string, string> }} */
  const record = JSON.parse(recordBytes.toString('utf8'));
  // The record must list every file the two folders hold, and only those, as TailorIT's own check insists.
  const sources = readdirSync(join(TAILORIT, pair.source))
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .sort();
  const examples = filesUnder(join(TAILORIT, pair.record, 'fixtures'));
  if (!same(sources, Object.keys(record.files).sort()) || !same(examples, Object.keys(record.fixtures).sort())) {
    fail(`${pair.record}/contract.json does not list the files TailorIT holds: run ${pair.command} there, and commit it`);
  }
  /** @type {Map<string, Buffer>} */
  const copy = new Map();
  /** @param {string} path @param {string} from @param {string} expected */
  const take = (path, from, expected) => {
    const bytes = readFileSync(from);
    if (sha256(bytes) !== expected) fail(`${from} does not match its contract.json: run ${pair.command} in TailorIT`);
    copy.set(path, bytes);
  };
  for (const [file, hash] of Object.entries(record.files)) take(file, join(TAILORIT, pair.source, file), hash);
  copy.set('v1/contract.json', recordBytes);
  for (const [file, hash] of Object.entries(record.fixtures)) {
    take(`v1/fixtures/${file}`, join(TAILORIT, pair.record, 'fixtures', ...file.split('/')), hash);
  }
  return { pair, record, copy };
}

const copies = PAIRS.map(copyOf);
const autofill = copies[0] ?? fail('no folder pair to pull');
if (copies.some(({ record }) => record.apiVersion !== autofill.record.apiVersion || record.zod !== autofill.record.zod)) {
  fail("TailorIT's records name different API versions or zods: run their commands there, and commit them");
}

const source = {
  repository: 'TailorIT',
  branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
  commit: git('rev-parse', 'HEAD'),
  folders,
  apiVersion: autofill.record.apiVersion,
  zod: autofill.record.zod,
};
/** @param {{ record: { files: object; fixtures: object } }} copy */
const countsOf = ({ record }) => `${Object.keys(record.files).length} files and ${Object.keys(record.fixtures).length} examples`;
const counts = copies.map((copy) => `${copy.pair.name}: ${countsOf(copy)}`).join('; ');
const at = `TailorIT ${source.branch} ${source.commit.slice(0, 7)}`;
const SOURCE_FILE = join(autofill.pair.dest, 'SOURCE.json');

if (check) {
  const problems = [];
  for (const { pair, copy } of copies) {
    const present = new Set(filesUnder(pair.dest));
    for (const [path, bytes] of copy) {
      if (!present.has(path)) problems.push(`missing: ${pair.shown}/${path}`);
      else if (!readFileSync(join(pair.dest, ...path.split('/'))).equals(bytes)) problems.push(`differs: ${pair.shown}/${path}`);
      present.delete(path);
    }
    if (pair === autofill.pair && !present.delete('SOURCE.json')) problems.push(`missing: ${pair.shown}/SOURCE.json`);
    for (const path of present) problems.push(`not in TailorIT's contract: ${pair.shown}/${path}`);
  }
  if (problems.length > 0) fail(`the contract copies are not ${at}'s contract:\n  ${problems.join('\n  ')}`);
  // Another commit with the same contract files is still current; SOURCE.json just names the older one.
  const recorded = JSON.parse(readFileSync(SOURCE_FILE, 'utf8')).commit;
  if (recorded !== source.commit) console.log(paint('yellow', `! SOURCE.json names ${String(recorded).slice(0, 7)}`));
  console.log(paint('green', `✓ the contract copies are current (${counts}), the same as ${at}'s`));
  process.exit(0);
}

// Only pulled files live there, so each folder is written afresh: a file TailorIT dropped goes too.
for (const { pair, copy } of copies) {
  rmSync(pair.dest, { recursive: true, force: true });
  for (const [path, bytes] of copy) {
    const to = join(pair.dest, ...path.split('/'));
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, bytes);
  }
}
writeFileSync(SOURCE_FILE, `${JSON.stringify(source, null, 2)}\n`);
console.log(paint('green', `✓ pulled ${counts} from ${at} into ${copies.map(({ pair }) => pair.shown).join(' and ')}`));
