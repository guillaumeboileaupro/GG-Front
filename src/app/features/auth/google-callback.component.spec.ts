/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ActivatedRoute, Router, convertToParamMap } from "@angular/router";
import { GoogleCallbackComponent } from "./google-callback.component";

class MockRouter {
  navigateByUrl = jasmine.createSpy().and.returnValue(Promise.resolve(true));
}

function buildRoute(query: Record<string, string>) {
  return {
    snapshot: {
      queryParamMap: convertToParamMap(query)
    }
  };
}

describe("GoogleCallbackComponent", () => {
  let originalOpener: Window["opener"];
  let originalClose: typeof window.close;

  beforeEach(() => {
    originalOpener = window.opener;
    originalClose = window.close;
  });

  afterEach(() => {
    Object.defineProperty(window, "opener", { configurable: true, value: originalOpener });
    window.close = originalClose;
  });

  it("posts a message to the opener and closes the popup when available", () => {
    const postMessage = jasmine.createSpy("postMessage");
    Object.defineProperty(window, "opener", {
      configurable: true,
      value: { postMessage }
    });
    window.close = jasmine.createSpy("close");

    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        { provide: ActivatedRoute, useValue: buildRoute({ provider: "google", google: "connected" }) },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    fixture.componentInstance.ngOnInit();

    expect(postMessage).toHaveBeenCalled();
    expect(window.close).toHaveBeenCalled();
  });

  it("redirects contacts callbacks to /contacts", () => {
    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        { provide: ActivatedRoute, useValue: buildRoute({ source: "contacts", status: "ok" }) },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    const router = TestBed.inject(Router) as unknown as MockRouter;
    fixture.componentInstance.ngOnInit();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/contacts");
  });

  it("redirects cv callbacks with linkedin status", () => {
    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: buildRoute({ source: "cv", status: "error", reason: "denied", description: "nope" })
        },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    const router = TestBed.inject(Router) as unknown as MockRouter;
    fixture.componentInstance.ngOnInit();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/app/cv?linkedin=error&reason=denied&description=nope");
  });

  it("redirects successful cv callbacks with linkedin connected", () => {
    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: buildRoute({ source: "cv", status: "ok" })
        },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    const router = TestBed.inject(Router) as unknown as MockRouter;
    fixture.componentInstance.ngOnInit();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/app/cv?linkedin=connected");
  });

  it("redirects generic callbacks to compte with google status", () => {
    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: buildRoute({ provider: "google", google: "connected" })
        },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    const router = TestBed.inject(Router) as unknown as MockRouter;
    fixture.componentInstance.ngOnInit();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/compte?google=connected");
  });

  it("maps google=error to an error callback and keeps details", () => {
    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: buildRoute({ google: "error", reason: "denied", description: "expired" })
        },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    const router = TestBed.inject(Router) as unknown as MockRouter;
    fixture.componentInstance.ngOnInit();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/compte?google=error&reason=denied&description=expired");
  });

  it("falls back to an error callback when no status is provided", () => {
    TestBed.configureTestingModule({
      imports: [GoogleCallbackComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: buildRoute({})
        },
        { provide: Router, useClass: MockRouter }
      ]
    });

    const fixture = TestBed.createComponent(GoogleCallbackComponent);
    const router = TestBed.inject(Router) as unknown as MockRouter;
    fixture.componentInstance.ngOnInit();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/compte?google=error");
  });
});
