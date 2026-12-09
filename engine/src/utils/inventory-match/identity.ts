import rulesJson from "../../constants/inventory-match/rules.json";
import enterpriseRulesJson from "../../constants/inventory-match/enterprise-rules.json";
const COMPILED_RULES = [...rulesJson, ...enterpriseRulesJson].map((rule: Record<string, any>) => ({
  ...rule,
  hostRegex: new RegExp(rule.host),
  pathRegex: new RegExp(rule.path),
  fragmentRegex: rule.fragment ? new RegExp(rule.fragment) : null,
  idRegex: new RegExp(rule.idPattern)
}));
export function parseInventoryUrl(url) {
  if (!url || !/^https?:\/\/[^/]/i.test(url) || url.length > 8192 || /[\u0000-\u0020\\]/.test(url) || /%(?![0-9a-fA-F]{2})/.test(url)) return null;
  try {
    const parsedUrl = new URL(url);
    if (!/^https?:$/.test(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password || parsedUrl.port || /%(?:2e|2f|5c)/i.test(parsedUrl.pathname) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(url.split(/[?#]/)[0])) return null;
    return parsedUrl;
  } catch {
    return null;
  }
}
function collectUrlParams(url) {
  const params = new Map();
  const fragment = url.hash.slice(1);
  const fragmentQuery = fragment.includes("?") ? fragment.slice(fragment.indexOf("?") + 1) : fragment;
  for (const queryString of [url.search.slice(1), fragmentQuery]) {
    if (/%(?![0-9a-fA-F]{2})/.test(queryString)) return null;
    for (const [key, value] of new URLSearchParams(queryString)) {
      if (params.has(key) && params.get(key) !== value) return null;
      params.set(key, value);
    }
  }
  return params;
}
export function resolveInventoryUrl(url) {
  const parsedUrl = parseInventoryUrl(url);
  if (!parsedUrl) return {
    managed: true,
    identity: null
  };
  const hostRules = COMPILED_RULES.filter(rule => rule.hostRegex.test(parsedUrl.hostname));
  if (!hostRules.length) return {
    managed: false,
    identity: null
  };
  const params = collectUrlParams(parsedUrl);
  if (!params) return {
    managed: true,
    identity: null
  };
  const identities = new Map();
  for (const rule of (hostRules as any)) {
    const hostMatch = rule.hostRegex.exec(parsedUrl.hostname);
    const pathMatch = rule.pathRegex.exec(parsedUrl.pathname);
    if (!pathMatch) continue;
    const fragmentPath = parsedUrl.hash.slice(1).split("?", 1)[0];
    const fragmentMatch = rule.fragmentRegex?.exec(fragmentPath) ?? null;
    if (rule.fragmentRegex && !fragmentMatch) continue;
    const resolveToken = token => token.startsWith("lower:") ? resolveToken(token.slice(6))?.toLowerCase() : token === "host" ? parsedUrl.hostname : token.startsWith("literal:") ? token.slice(8) : token.startsWith("q:") ? params.get(token.slice(2)) : /^h\d+$/.test(token) ? hostMatch[Number(token.slice(1))] : /^p\d+$/.test(token) ? pathMatch[Number(token.slice(1))] : /^f\d+$/.test(token) ? fragmentMatch?.[Number(token.slice(1))] : undefined;
    const scope = rule.scope.map(resolveToken);
    const rawId = resolveToken(rule.id);
    if (!rawId || scope.some(scopeValue => !scopeValue || !/^[A-Za-z0-9_.-]{1,160}$/.test(scopeValue))) continue;
    const idMatch = rule.idRegex.exec(rawId);
    if (!idMatch) continue;
    const externalId = rule.kind.endsWith("-uuid") ? idMatch[1].toLowerCase() : idMatch[1];
    const identity = {
      source: rule.source,
      scope,
      kind: rule.kind,
      externalId
    };
    identities.set(JSON.stringify(identity), identity);
  }
  return {
    managed: true,
    identity: identities.size === 1 ? [...identities.values()][0] : null
  };
}
