import { HttpHandlerFn, HttpInterceptorFn, HttpRequest } from "@angular/common/http";

const LOCAL_ORIGINS = new Set(["http://localhost:3000", "http://127.0.0.1:3000"]);

export const localProxyInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  try {
    const url = new URL(req.url, window.location.origin);
    if (LOCAL_ORIGINS.has(url.origin)) {
      const relative = `${url.pathname}${url.search}`;
      return next(req.clone({ url: relative }));
    }
  } catch {
    // ignore parse errors
  }
  return next(req);
};
