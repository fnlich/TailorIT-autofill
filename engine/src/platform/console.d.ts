// The types of console.js, the `console` package's stand-in: CommonJS, module.exports = the page's console (it stays
// JavaScript so that what the bundle loads is exactly what it was).
declare const pageConsole: Console;
export = pageConsole;
