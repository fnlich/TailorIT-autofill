// Most of the engine's values are untyped (any), as the JavaScript it came from. Given one, TypeScript's own types
// make Array.from(x), Object.values(x), Object.entries(x) and new Set(x) answer unknown values, which the code then
// cannot read; these overloads answer any instead, as TypeScript already does for new Map() and [...x]. They match an
// untyped argument only (nothing else has the property `Untyped` requires), and new Set() with none: a typed list
// still gives its own element type. new Promise(...) resolves to what its context says, else to any (where
// TypeScript would say unknown); an explicit type argument (new Promise<number>(...)) still decides.
declare const untyped: unique symbol;
type Untyped = { readonly [untyped]: never };

declare global {
  interface ArrayConstructor {
    from(iterable: Untyped): any[];
    from<U>(iterable: Untyped, mapfn: (value: any, index: number) => U, thisArg?: any): U[];
  }
  interface ObjectConstructor {
    values(o: Untyped): any[];
    entries(o: Untyped): [string, any][];
  }
  interface SetConstructor {
    new (values?: Untyped): Set<any>;
  }
  interface PromiseConstructor {
    new <T = any>(executor: (resolve: (value?: T | PromiseLike<T>) => void, reject: (reason?: any) => void) => void): Promise<T>;
  }
}

export {};
