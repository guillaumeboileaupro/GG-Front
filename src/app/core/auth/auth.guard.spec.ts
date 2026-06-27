import { TestBed } from "@angular/core/testing";
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from "@angular/router";
import { firstValueFrom, isObservable, of, throwError } from "rxjs";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";

class MockAuthService {
  isAuthenticated = jasmine.createSpy().and.returnValue(false);
  user = jasmine.createSpy().and.returnValue(null);
  fetchMe = jasmine.createSpy().and.returnValue(of({ user: { id: "1" } }));
}

class MockRouter {
  createUrlTree = jasmine.createSpy().and.callFake((commands: string[]) => ({ commands }) as unknown as UrlTree);
}

describe("AuthGuard", () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;
  const resolveResult = async () => {
    const result = TestBed.runInInjectionContext(() => AuthGuard(route, state));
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

  it("redirects immediately to login when there is no access token", () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router) as unknown as MockRouter;

    auth.isAuthenticated.and.returnValue(false);

    const result = TestBed.runInInjectionContext(() => AuthGuard(route, state));

    expect(result).toBe(router.createUrlTree.calls.mostRecent().returnValue);
    expect(auth.fetchMe).not.toHaveBeenCalled();
  });

  it("allows access immediately when user data is already loaded", () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.isAuthenticated.and.returnValue(true);
    auth.user.and.returnValue({ id: "1" });

    const result = TestBed.runInInjectionContext(() => AuthGuard(route, state));

    expect(result).toBeTrue();
  });

  it("fetches the user when a token exists but user data is missing", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.isAuthenticated.and.returnValue(true);

    const result = await resolveResult();

    expect(auth.fetchMe).toHaveBeenCalled();
    expect(result).toBeTrue();
  });

  it("redirects to login when fetchMe fails", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.isAuthenticated.and.returnValue(true);
    auth.fetchMe.and.returnValue(throwError(() => new Error("boom")));

    const result = await resolveResult();

    expect(result).toBe((TestBed.inject(Router) as unknown as MockRouter).createUrlTree.calls.mostRecent().returnValue);
  });
});
