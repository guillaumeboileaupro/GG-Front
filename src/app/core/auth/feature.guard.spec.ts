import { ActivatedRouteSnapshot, Router } from "@angular/router";
import { FeatureGuard } from "./feature.guard";
import { AuthService } from "./auth.service";

class MockAuthService {
  hasFeature = jasmine.createSpy().and.returnValue(false);
}

class MockRouter {
  parseUrl = jasmine.createSpy().and.callFake((url: string) => ({ url }));
}

describe("FeatureGuard", () => {
  let guard: FeatureGuard;
  let auth: MockAuthService;
  let router: MockRouter;

  beforeEach(() => {
    auth = new MockAuthService();
    router = new MockRouter();
    guard = new FeatureGuard(auth as unknown as AuthService, router as unknown as Router);
  });

  it("allows access when no feature is required", () => {
    const route = { data: {} } as unknown as ActivatedRouteSnapshot;

    expect(guard.canActivate(route)).toBeTrue();
    expect(auth.hasFeature).not.toHaveBeenCalled();
  });

  it("allows access when the user has the required feature", () => {
    const route = { data: { feature: "drive" } } as unknown as ActivatedRouteSnapshot;
    auth.hasFeature.and.returnValue(true);

    expect(guard.canActivate(route)).toBeTrue();
    expect(auth.hasFeature).toHaveBeenCalledWith("drive");
  });

  it("redirects to accueil when the user lacks the feature", () => {
    const route = { data: { feature: "notes" } } as unknown as ActivatedRouteSnapshot;

    expect(guard.canActivate(route)).toBe(router.parseUrl.calls.mostRecent().returnValue);
    expect(router.parseUrl).toHaveBeenCalledWith("/accueil");
  });
});
