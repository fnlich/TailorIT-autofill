// The engine draws nothing: the reference's in-page widgets (its textarea "Generate" button) are left out
// (textarea-generate-button.js), and the one site module that mounts one (GoHire) mounts nothing through this.
export const createElement = () => null;
export const Fragment = 'fragment';
export const jsx = () => null;
export const jsxs = () => null;
export function createRoot() {
  return { render() {}, unmount() {} };
}
export function render() {}
export function useState(initial) {
  return [typeof initial === 'function' ? initial() : initial, () => {}];
}
export function useEffect() {}
export function useRef(initial) {
  return { current: initial };
}
export function useCallback(callback) {
  return callback;
}
export function useMemo(factory) {
  return factory();
}
export default { createElement, Fragment, createRoot, render, useState, useEffect, useRef, useCallback, useMemo };
