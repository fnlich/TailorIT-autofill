import { RAW_PAYCOM_PHONE_COUNTRY_OPTIONS } from "../../constants/sites/paycomonline-v3";
export const PAYCOM_PHONE_COUNTRY_CODE_OPTIONS = RAW_PAYCOM_PHONE_COUNTRY_OPTIONS.map(option => option.replace(/(\S)(\+\d+)$/, "$1 $2"));
