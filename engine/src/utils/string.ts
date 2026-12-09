export const isStringNumber = value => {
  const parsedNumber = Number(value);
  return !isNaN(parsedNumber);
};
export const isJSONString = jsonString => {
  try {
    JSON.parse(jsonString);
    return true;
  } catch (error) {
    console.error("isJSONString error", error);
    return false;
  }
};
export const parsedJSONString = jsonString => {
  try {
    const parsedValue = JSON.parse(jsonString);
    return parsedValue;
  } catch (error) {
    console.error("parsedJSONString error", error);
    return null;
  }
};
export function cleanObject(source) {
  return parsedJSONString(JSON.stringify(source));
}
export function toNameTitleCase(name) {
  return name && typeof name === "string" && (name === name.toUpperCase() || name === name.toLowerCase()) ? name.split(/(\s+|-)/).map(segment => /^\s+$/.test(segment) || segment === "-" || segment.length === 0 ? segment : segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase()).join("") : name;
}
