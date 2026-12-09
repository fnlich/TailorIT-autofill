// The reference's stores import ahooks for React hooks the engine never calls (it draws no UI).
export function useRequest(...args: any[]): any;
export function useRequest() {
  return {
    data: undefined,
    loading: false,
    run() {},
    runAsync: async () => undefined,
    refresh() {}
  };
}
export default {
  useRequest
};
