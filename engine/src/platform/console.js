// One of the reference's modules (sites/gusto/rules.ts) imports Node's "console" module: the bundle's own console
// (platform/quiet-console.ts in a production build, the page's in a dev one), named as a free identifier so the build's
// inject answers it. It stays CommonJS, as the reference's build loaded it (console.d.ts gives its types).
module.exports = console;
