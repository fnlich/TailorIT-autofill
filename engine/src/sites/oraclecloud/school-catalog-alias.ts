import { ORACLE_SCHOOL_CATALOG_ALIASES } from "../../constants/sites/oraclecloud";
export function getOracleSchoolCatalogAlias(schoolName) {
  const normalizedSchoolName = schoolName?.trim().replace(/\s+/g, " ").toLowerCase();
  return ORACLE_SCHOOL_CATALOG_ALIASES.find(alias => alias.source.toLowerCase() === normalizedSchoolName);
}
