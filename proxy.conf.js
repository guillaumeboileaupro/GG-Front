const API_TARGET = "http://localhost:6000";

const proxyConfig = {
  "/auth": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/drive": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/photos": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/albums": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/shares": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/welcome": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/calendar": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/notes": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/public": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/mail": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/cv": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" },
  "/admin": { target: API_TARGET, secure: false, changeOrigin: true, logLevel: "debug" }
};

Object.values(proxyConfig).forEach((entry) => {
  entry.bypass = function (req) {
    const accept = req.headers.accept || "";
    if (accept.includes("text/html")) {
      return "/index.html";
    }
    return null;
  };
});

module.exports = proxyConfig;
