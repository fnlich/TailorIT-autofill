import { cancellableDelay } from "../fill/methods/cancellation";
export const delay = ms => cancellableDelay(ms);
