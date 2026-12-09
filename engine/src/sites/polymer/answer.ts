export function formatAnswer(answer) {
  if (!answer.regular) return answer;
  const linkedinKeys = Object.keys(answer.regular).filter(key => {
    const normalizedKey = key.trim().replace(/\s*\((?:required|optional)\)\s*$/i, "").replace(/[\s_*:]/g, "").toLowerCase();
    return ["linkedin", "linkedinurl", "linkedinprofile", "linkedinprofileurl", "linkedinlink", "linkedinprofilelink"].includes(normalizedKey);
  });
  for (const key of linkedinKeys) {
    let value = answer.regular[key];
    if (Array.isArray(value)) value = value[0];
    if (typeof value === "string" && value) {
      const match = value.match(/^(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([^\/\?#]+)(?:[\/\?#].*)?$/i);
      if (match && match[1]) answer.regular[key] = match[1];else answer.regular[key] = value;
    }
  }
  Object.keys(answer.regular).forEach(key => {
    const value = answer.regular[key];
    if (typeof value === "boolean") answer.regular[key] = value ? "Yes" : "No";
  });
  return answer;
}
