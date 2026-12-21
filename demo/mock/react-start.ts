/** In the browser build a server function is a plain async function. */
export const useServerFn = <T>(fn: T): T => fn;
export const createServerFn = () => {
  throw new Error("Server functions are replaced in the demo build");
};
export const createMiddleware = createServerFn;
