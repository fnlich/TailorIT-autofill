import { Storage } from "../platform/storage";
export const createAutofillSnapshotStorage = () => new Storage({
  area: "local"
});
