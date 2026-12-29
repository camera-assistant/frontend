// The router needs URLPattern, which older browsers do not have.
if (!("URLPattern" in globalThis)) await import("urlpattern-polyfill");
await import("./ca-app");

export {};
