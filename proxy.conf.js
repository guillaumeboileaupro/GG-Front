const PROXY_CONTEXTS = [
  "/api",
  "/auth",
  "/drive",
  "/photos",
  "/albums",
  "/shares",
  "/s",
  "/welcome",
  "/calendar",
  "/notes",
  "/public",
  "/mail",
  "/contacts",
  "/google",
  "/cv",
  "/settings",
  "/users",
  "/health",
  "/admin",
  "/monitoring",
  "/weather",
  "/vault",
  "/storage",
  "/files",
  "/folders"
];

const isHtmlNavigationRequest = (req) => {
  const method = (req.method || "").toUpperCase();
  const accept = typeof req.headers?.accept === "string" ? req.headers.accept : "";
  return method === "GET" && accept.includes("text/html");
};

const createProxyConfig = (target) =>
  PROXY_CONTEXTS.reduce((config, context) => {
    config[context] = {
      target,
      secure: false,
      changeOrigin: true,
      logLevel: "debug",
      ...(context === "/api" ? { pathRewrite: { "^/api": "" } } : {}),
      ...(context === "/api"
        ? {}
        : {
            // Keep route-level proxies while preserving SPA refresh on front routes.
            bypass(req) {
              if (!isHtmlNavigationRequest(req)) return undefined;
              return "/index.html";
            }
          })
    };
    return config;
  }, {});

module.exports = createProxyConfig("http://localhost:6000");
