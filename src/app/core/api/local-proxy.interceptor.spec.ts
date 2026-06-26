/// <reference types="jasmine" />
import { HttpEvent, HttpRequest } from "@angular/common/http";
import { of } from "rxjs";
import { localProxyInterceptor } from "./local-proxy.interceptor";

describe("localProxyInterceptor", () => {
  it("rewrites localhost API URLs to relative proxy paths", () => {
    const req = new HttpRequest("GET", "http://localhost:3000/auth/me");
    const response$ = of({ type: 0 } as HttpEvent<unknown>);
    const next = jasmine.createSpy().and.returnValue(response$);

    const result = localProxyInterceptor(req, next);

    expect(next).toHaveBeenCalledTimes(1);
    const forwarded = next.calls.mostRecent().args[0] as HttpRequest<unknown>;
    expect(forwarded.url).toBe("/auth/me");
    expect(result).toBe(response$);
  });

  it("keeps query params when rewriting local URLs", () => {
    const req = new HttpRequest("GET", "http://127.0.0.1:3000/files?path=docs%2Freport.txt");
    const next = jasmine.createSpy().and.returnValue(of({ type: 0 } as HttpEvent<unknown>));

    localProxyInterceptor(req, next);

    const forwarded = next.calls.mostRecent().args[0] as HttpRequest<unknown>;
    expect(forwarded.url).toBe("/files?path=docs%2Freport.txt");
  });

  it("does not rewrite non-local origins", () => {
    const req = new HttpRequest("GET", "https://api.example.test/auth/me");
    const next = jasmine.createSpy().and.returnValue(of({ type: 0 } as HttpEvent<unknown>));

    localProxyInterceptor(req, next);

    const forwarded = next.calls.mostRecent().args[0] as HttpRequest<unknown>;
    expect(forwarded).toBe(req);
  });

  it("does not rewrite invalid URLs", () => {
    const req = new HttpRequest("GET", "http://%");
    const next = jasmine.createSpy().and.returnValue(of({ type: 0 } as HttpEvent<unknown>));

    localProxyInterceptor(req, next);

    const forwarded = next.calls.mostRecent().args[0] as HttpRequest<unknown>;
    expect(forwarded).toBe(req);
  });
});
