var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createAutofillSnapshotStorage",
    () => createAutofillSnapshotStorage
  );
var _storage = require("@plasmohq/storage");
let createAutofillSnapshotStorage = () => new _storage.Storage({ area: "local" })
