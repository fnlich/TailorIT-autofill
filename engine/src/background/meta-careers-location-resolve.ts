// 2026-12-10 (TailorIT, engine/README.md "Changes since v4.0"; the audit's S4-01): the part of Meta Careers' "Current
// location" that the reference's backend did. Its worker handed the backend the city search Meta's own page had just made
// (its typeahead POST to www.metacareers.com/ajax/typeahead/global_cities.php, captured in the page's world:
// meta-careers-location-request-capture.ts), and the backend made that search again and chose a city of its answer.
// Here the asking frame makes it again itself, same-origin with the page's cookies as the page made it
// (`replayMetaCareersLocationSearchInMainWorld`), and the city is chosen in the worker (`chooseMetaCareersCity`). Its
// text is the one Meta's own list draws, which the filler then finds and presses in that list.
import {
  META_CAREERS_CITY_ALIASES, META_CAREERS_CITY_TEXT_KEYS, META_CAREERS_COUNTRY_ALIASES,
  META_CAREERS_RESPONSE_PREFIX_REGEX
} from "../constants/background";
import { COUNTRY_OPTIONS } from "../constants/country";
import { STATE_MAP } from "../constants/general";

/**
 * Runs in the asking frame's own world (chrome.scripting.executeScript `func`, so it names nothing outside itself): the
 * text Meta answers to the captured search, made again as the page made it (a POST of the same form, with the same
 * headers, same-origin with the page's cookies); null for another origin, a failure, an answer over `maxBytes` bytes,
 * or one past `timeoutMs`.
 */
export async function replayMetaCareersLocationSearchInMainWorld(request) {
  try {
    if (!request || typeof request.url !== "string") return null;
    const searchUrl = new URL(request.url, location.href);
    if (searchUrl.origin !== location.origin) return null;
    const body = new URLSearchParams();
    for (const [name, values] of Object.entries(request.formData ?? {})) {
      if (!Array.isArray(values)) continue;
      for (const value of values) if (typeof value === "string") body.append(name, value);
    }
    const headers = {};
    for (const [name, value] of Object.entries(request.headers ?? {})) {
      if (typeof value === "string") headers[name] = value;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);
    try {
      const response = await fetch(searchUrl.href, {
        method: "POST",
        headers,
        body,
        credentials: "same-origin",
        signal: controller.signal
      });
      if (!response.ok) return null;
      // 2026-12-10 (the audit's review, D-6): read through the body's stream, its bytes counted as they come, and the
      // read cancelled once they pass maxBytes (not awaited: the page's stream may never settle; a cap that is no
      // number passes no byte). The whole body was read first, and its size then counted in UTF-16 units, not bytes.
      if (!response.body) return "";
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let size = 0;
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        size += value.byteLength;
        if (!(size <= request.maxBytes)) {
          reader.cancel().catch(() => undefined);
          return null;
        }
        text += decoder.decode(value, { stream: true });
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

/** The cities of an answer of Meta's typeahead (`for (;;);` and its JSON: the entries of its `payload`, each one's
 *  text), in Meta's order; [] for an answer that is no such JSON. */
export function readMetaCareersCityOptions(body) {
  if (typeof body !== "string") return [];
  let parsed;
  try {
    parsed = JSON.parse(body.replace(META_CAREERS_RESPONSE_PREFIX_REGEX, ""));
  } catch {
    return [];
  }
  const found = [];
  const textOf = entry => {
    for (const key of META_CAREERS_CITY_TEXT_KEYS) {
      const value = entry[key];
      if (typeof value === "string" && value.trim() && !/^\d+$/.test(value.trim())) return value;
    }
    return null;
  };
  // An entry is an object in a list; what it holds besides its text (its photo, its path) is not read.
  const walk = (node, depth, inList) => {
    if (depth > 8 || found.length >= 100 || !node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1, true);
      return;
    }
    const text = inList ? textOf(node) : null;
    if (text !== null) {
      found.push(text);
      return;
    }
    for (const value of Object.values(node)) walk(value, depth + 1, false);
  };
  walk(parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.payload !== undefined ? parsed.payload : parsed, 0, false);
  return [...new Set(found.map(text => text.replace(/\s+/g, " ").trim()).filter(Boolean))];
}

/** A part of a place as compared: without case, accents, dots, apostrophes or spacing, a hyphen a space ("São Paulo"
 *  is "sao paulo", "St. John's" is "st johns", "Winston-Salem" is "winston salem"). */
function placePart(text) {
  return String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.'\u2019]/g, "")
    .replace(/-/g, " ").replace(/\s+/g, " ").trim();
}

/** A place's parts, each as `placePart` reads it ("São Paulo ,SP" is "sao paulo", "sp"). */
function placeParts(text) {
  return String(text ?? "").split(",").map(placePart).filter(Boolean);
}

/** A place's city as compared: an other name of it as the one it maps to (META_CAREERS_CITY_ALIASES). */
function cityKey(part) {
  return META_CAREERS_CITY_ALIASES.get(part) ?? part;
}

/** A part of a place after its city (a state, a region, a country) as compared: a state's code as its state ("IL" is
 *  "illinois": STATE_MAP), an other name of a country as the country list's (META_CAREERS_COUNTRY_ALIASES). */
function areaKey(part) {
  const code = part.toUpperCase();
  if (Object.hasOwn(STATE_MAP, code)) return placePart(STATE_MAP[code]);
  return META_CAREERS_COUNTRY_ALIASES.get(part) ?? part;
}

// The states and the countries the extension knows by name, as compared: two places that each name one of them, and
// none alike, are different places (Ohio is not California; Canada is not the United Kingdom).
const knownStates = new Set(Object.values(STATE_MAP).map(placePart));
const knownCountries = new Set([...COUNTRY_OPTIONS.map(country => placePart(country.label.split(",")[0])),
  ...META_CAREERS_COUNTRY_ALIASES.values()]);

/** Whether the parts `offered` name another place than the parts `wanted`, of those that `known` holds. */
function namesAnother(wanted, offered, known) {
  const ours = wanted.filter(part => known.has(part));
  const theirs = offered.filter(part => known.has(part));
  return ours.length > 0 && theirs.length > 0 && !theirs.some(part => ours.includes(part));
}

/**
 * The city of `options` (the cities Meta answered to the search for `expected`, the person's place) that is the place:
 * the one that reads the same; else one named as the place's city that names its state or its country too and no other
 * state or country, the one that names most of them, the first of them on a tie (Meta's "Seattle, Washington" for
 * "Seattle, WA, United States"; "Paris, Île-de-France, France", never "Paris, Texas", for "Paris, France"; "Bangalore,
 * Karnataka" for "Bengaluru, Karnataka, India"). A place of its city alone takes the one city of that name Meta
 * answered. '' for none, for no options or no place.
 *
 * 2026-12-10 (the audit's review, D-2): it took a city of the same name in another state or country ("Springfield,
 * Missouri" for "Springfield, Illinois, United States"), and else Meta's first answer, whatever its name; '' now, and
 * the handler answers RETURN_EMPTY, so the field is left for the person.
 */
export function chooseMetaCareersCity(options, expected) {
  const wanted = placeParts(expected);
  const cities = (Array.isArray(options) ? options : [])
    .filter(option => typeof option === "string" && placeParts(option).length > 0);
  if (wanted.length === 0 || cities.length === 0) return "";
  const same = cities.find(option => placeParts(option).join(",") === wanted.join(","));
  if (same !== undefined) return same;
  const city = cityKey(wanted[0]);
  const areas = wanted.slice(1).map(areaKey);
  const named = cities.filter(option => cityKey(placeParts(option)[0]) === city);
  if (areas.length === 0) return named.length === 1 ? named[0] : "";
  let best = "";
  let bestShared = 0;
  for (const option of named) {
    const offered = placeParts(option).slice(1).map(areaKey);
    if (namesAnother(areas, offered, knownStates) || namesAnother(areas, offered, knownCountries)) continue;
    const shared = areas.filter(area => offered.includes(area)).length;
    if (shared > bestShared) {
      best = option;
      bestShared = shared;
    }
  }
  return best;
}
