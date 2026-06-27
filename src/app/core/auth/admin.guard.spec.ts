import { TestBed } from "@angular/core/testing";
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from "@angular/router";
import { firstValueFrom, isObservable, of, throwError } from "rxjs";
import { AdminGuard } from "./admin.guard";
import { AuthService } from "./auth.service";

class MockAuthService {
  user = jasmine.createSpy().and.returnValue(null);
  hasAdminRole = jasmine.createSpy().and.returnValue(false);
  isAuthenticated = jasmine.createSpy().and.returnValue(false);
  fetchMe = jasmine.createSpy().and.returnValue(of({ user: { id: "1" } }));
  refreshToken = jasmine.createSpy().and.returnValue(of({ accessToken: "next-token" }));
}

class MockRouter {
  createUrlTree = jasmine.createSpy().and.callFake((commands: string[]) => ({ commands }) as unknown as UrlTree);
}

describe("AdminGuard", () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;
  const resolveResult = async () => {
    const result = TestBed.runInInjectionContext(() => AdminGuard(route, state));
    return isObservable(result) ? firstValueFrom(result) : result;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useClass: MockAuthService },
        { provide: Router, useClass: MockRouter }
      ]
    });
  });

  it("allows access immediately for an in-memory admin user", () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.user.and.returnValue({ id: "1" });
    auth.hasAdminRole.and.returnValue(true);

    const result = TestBed.runInInjectionContext(() => AdminGuard(route, state));

    expect(result).toBeTrue();
    expect(auth.fetchMe).not.toHaveBeenCalled();
    expect(auth.refreshToken).not.toHaveBeenCalled();
  });

  it("redirects an in-memory non-admin user to dashboard", () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router) as unknown as MockRouter;

    auth.user.and.returnValue({ id: "1" });
    auth.hasAdminRole.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() => AdminGuard(route, state));

    expect(result).toBe(router.createUrlTree.calls.mostRecent().returnValue);
    expect(router.createUrlTree).toHaveBeenCalledWith(["/dashboard"]);
  });

  it("fetches the user before allowing an authenticated admin", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.isAuthenticated.and.returnValue(true);
    auth.hasAdminRole.and.returnValue(true);

    const result = await resolveResult();

    expect(auth.fetchMe).toHaveBeenCalled();
    expect(result).toBeTrue();
  });

  it("redirects to login when fetchMe fails for an authenticated user", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.isAuthenticated.and.returnValue(true);
    auth.fetchMe.and.returnValue(throwError(() => new Error("boom")));

    const result = await resolveResult();

    expect(result).toBe((TestBed.inject(Router) as unknown as MockRouter).createUrlTree.calls.mostRecent().returnValue);
  });

  it("refreshes then fetches the user when no session is loaded yet", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.hasAdminRole.and.returnValue(true);

    const result = await resolveResult();

    expect(auth.refreshToken).toHaveBeenCalled();
    expect(auth.fetchMe).toHaveBeenCalled();
    expect(result).toBeTrue();
  });

  it("redirects to login when refresh flow fails", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.refreshToken.and.returnValue(throwError(() => new Error("refresh failed")));

    const result = await resolveResult();

    expect(result).toBe((TestBed.inject(Router) as unknown as MockRouter).createUrlTree.calls.mostRecent().returnValue);
  });
});
