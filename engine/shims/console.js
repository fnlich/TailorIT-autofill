// One vendored module requires Node's "console" module: the bundle's own console (engine/shims/quiet-console.js in a
// production build, the page's in a dev one), named as a free identifier so the build's inject answers it.
module.exports = console;
