var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function formatAnswer(answer) {
  let applyKeyAliases = (entries, keyAliases) => Array.isArray(entries)
      ? entries.map(entry => {
        if (!entry || "object" != typeof entry) return entry;
        let aliasedEntry = { ...entry };
        for (let[sourceKey, targetKey]of Object.entries(keyAliases))
          undefined === aliasedEntry[targetKey]
            && undefined !== aliasedEntry[sourceKey]
            && (aliasedEntry[targetKey] = aliasedEntry[sourceKey]);
        return aliasedEntry
      })
      : [],
    toSkillList = skillsValue => Array.isArray(skillsValue)
      ? skillsValue.flatMap(item => String(item ?? "").split(/[,\n]/)).map(skill => skill.trim()).filter(Boolean)
      : "string" == typeof skillsValue ? skillsValue.split(/[,\n]/).map(part => part.trim()).filter(Boolean) : [];
  if (answer.skills = toSkillList(answer.skills),
    answer.education = applyKeyAliases(answer.education, { Study: "Field of Study" }),
    answer.regular) {
    let skillsKey = Object.keys(answer.regular).find(regularKey => "skills" === regularKey.toLowerCase());
    if (skillsKey) {
      let mergedSkills = [...answer.skills, ...toSkillList(answer.regular[skillsKey])];
      answer.skills = Array.from(new Set(mergedSkills))
    }
  }
  if (answer.regular) {
    let phoneKeys = Object.keys(answer.regular)
      .filter(key => {
        let lowerKey = key.toLowerCase();
        return (lowerKey.includes("phone") || lowerKey.includes("mobile"))
          && !lowerKey.includes("country code")
          && !lowerKey.includes("dial code")
      });
    phoneKeys.forEach(phoneKey => {
      let phoneValue = answer.regular[phoneKey];
      "string" == typeof phoneValue
        && phoneValue.trim().startsWith("+")
        && (answer.regular[phoneKey] = (0, _phoneCountryCode.resolvePhoneFieldValue)(phoneValue))
    })
  }
  return answer
}
