var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "parseInventoryUrl", () => parseInventoryUrl),
  parcelHelpers.export(exports, "resolveInventoryUrl", () => resolveInventoryUrl);
var _rulesJson = require("./rules.json"),
  _rulesJsonDefault = parcelHelpers.interopDefault(_rulesJson),
  _enterpriseRulesJson = require("./enterprise-rules.json"),
  _enterpriseRulesJsonDefault = parcelHelpers.interopDefault(_enterpriseRulesJson);
let COMPILED_RULES = [...(0, _rulesJsonDefault.default), ...(0, _enterpriseRulesJsonDefault.default)].map(rule => ({
  ...rule,
  hostRegex: new RegExp(rule.host),
  pathRegex: new RegExp(rule.path),
  fragmentRegex: rule.fragment ? new RegExp(rule.fragment) : null,
  idRegex: new RegExp(rule.idPattern)
}));
function parseInventoryUrl(url) {
  if (!url
    || !/^https?:\/\/[^/]/i.test(url)
    || url.length > 8192
    || /[\u0000-\u0020\\]/.test(url)
    || /%(?![0-9a-fA-F]{2})/.test(url))
    return null;
  try {
    let parsedUrl = new URL(url);
    if (!/^https?:$/.test(parsedUrl.protocol)
      || parsedUrl.username
      || parsedUrl.password
      || parsedUrl.port
      || /%(?:2e|2f|5c)/i.test(parsedUrl.pathname)
      || /(?:^|\/)\.{1,2}(?:\/|$)/.test(url.split(/[?#]/)[0]))
      return null;
    return parsedUrl
  } catch {
    return null
  }
}
function collectUrlParams(url) {
  let params = new Map,
    fragment = url.hash.slice(1),
    fragmentQuery = fragment.includes("?") ? fragment.slice(fragment.indexOf("?") + 1) : fragment;
  for (let queryString of [url.search.slice(1), fragmentQuery]) {
    if (/%(?![0-9a-fA-F]{2})/.test(queryString)) return null;
    for (let[key, value]of new URLSearchParams(queryString)) {
      if (params.has(key) && params.get(key) !== value) return null;
      params.set(key, value)
    }
  }
  return params
}
function resolveInventoryUrl(url) {
  let parsedUrl = parseInventoryUrl(url);
  if (!parsedUrl) return { managed: true, identity: null };
  let hostRules = COMPILED_RULES.filter(rule => rule.hostRegex.test(parsedUrl.hostname));
  if (!hostRules.length) return { managed: false, identity: null };
  let params = collectUrlParams(parsedUrl);
  if (!params) return { managed: true, identity: null };
  let identities = new Map;
  for (let rule of hostRules) {
    let hostMatch = rule.hostRegex.exec(parsedUrl.hostname),
      pathMatch = rule.pathRegex.exec(parsedUrl.pathname);
    if (!pathMatch) continue;
    let fragmentPath = parsedUrl.hash.slice(1).split("?", 1)[0],
      fragmentMatch = rule.fragmentRegex?.exec(fragmentPath) ?? null;
    if (rule.fragmentRegex && !fragmentMatch) continue;
    let resolveToken = token => token.startsWith("lower:")
        ? resolveToken(token.slice(6))?.toLowerCase()
        : "host" === token
          ? parsedUrl.hostname
          : token.startsWith("literal:")
            ? token.slice(8)
            : token.startsWith("q:")
              ? params.get(token.slice(2))
              : /^h\d+$/.test(token)
                ? hostMatch[Number(token.slice(1))]
                : /^p\d+$/.test(token)
                  ? pathMatch[Number(token.slice(1))]
                  : /^f\d+$/.test(token) ? fragmentMatch?.[Number(token.slice(1))] : undefined,
      scope = rule.scope.map(resolveToken),
      rawId = resolveToken(rule.id);
    if (!rawId || scope.some(scopeValue => !scopeValue || !/^[A-Za-z0-9_.-]{1,160}$/.test(scopeValue))) continue;
    let idMatch = rule.idRegex.exec(rawId);
    if (!idMatch) continue;
    let externalId = rule.kind.endsWith("-uuid") ? idMatch[1].toLowerCase() : idMatch[1],
      identity = { source: rule.source, scope: scope, kind: rule.kind, externalId: externalId };
    identities.set(JSON.stringify(identity), identity)
  }
  return {
    managed: true,
    identity: 1 === identities.size ? [...identities.values()][0] : null
  }
}
