/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { HttpClientTestingModule, HttpTestingController } from "@angular/common/http/testing";
import { of, throwError } from "rxjs";
import { UserProfileService } from "./user-profile.service";
import { ApiService } from "../../../core/api/api.service";
import { AppConfigService } from "../../../core/config/app-config.service";

describe("UserProfileService", () => {
  let api: jasmine.SpyObj<ApiService>;
  let cfg: Pick<AppConfigService, "apiUrl">;

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<ApiService>("ApiService", ["me"]);
    cfg = { apiUrl: "https://api.example.test" };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        UserProfileService,
        { provide: ApiService, useValue: api },
        { provide: AppConfigService, useValue: cfg }
      ]
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it("hydrates the profile from the me payload in the constructor", () => {
    api.me.and.returnValue(
      of({
        user: {
          id: "user-1",
          email: "jane@example.test",
          displayName: "Jane Doe",
          firstName: "Jane",
          lastName: "Doe",
          username: "jdoe",
          bio: "Hello",
          avatarUrl: "/avatar.png"
        }
      }) as unknown as ReturnType<ApiService["me"]>
    );

    const service = TestBed.inject(UserProfileService);

    expect(service.snapshot).toEqual({
      displayName: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      username: "jdoe",
      bio: "Hello",
      avatarUrl: "/avatar.png"
    });
  });

  it("loads the cached profile when localStorage is populated", () => {
    localStorage.setItem(
      "pc_profile",
      JSON.stringify({
        displayName: "Cached",
        username: "cached-user"
      })
    );
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);

    const service = TestBed.inject(UserProfileService);

    expect(service.snapshot.displayName).toBe("Cached");
    expect(service.snapshot.username).toBe("cached-user");
    expect(service.snapshot.firstName).toBe("");
  });

  it("falls back to the default profile when the me request fails", () => {
    api.me.and.returnValue(throwError(() => new Error("unavailable")) as unknown as ReturnType<ApiService["me"]>);

    const service = TestBed.inject(UserProfileService);

    expect(service.snapshot).toEqual({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "",
      bio: "",
      avatarUrl: ""
    });
  });

  it("ignores localStorage write errors while updating the snapshot", () => {
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    spyOn(localStorage, "setItem").and.throwError("quota exceeded");

    service.setProfile({
      displayName: "Local",
      firstName: "",
      lastName: "",
      username: "local-user",
      bio: "",
      avatarUrl: ""
    });

    expect(service.snapshot.displayName).toBe("Local");
    expect(service.snapshot.username).toBe("local-user");
  });

  it("persists optimistic profile updates and keeps server values on success", () => {
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    const http = TestBed.inject(HttpTestingController);

    let result: unknown;
    service.updateProfile({ displayName: "Updated", bio: "Draft" }).subscribe((value) => {
      result = value;
    });

    expect(service.snapshot.displayName).toBe("Updated");
    expect(JSON.parse(localStorage.getItem("pc_profile") || "{}").displayName).toBe("Updated");

    const req = http.expectOne("/users/me");
    expect(req.request.method).toBe("PATCH");
    req.flush({
      user: {
        displayName: "Server Name",
        bio: "Saved",
        username: "server-user"
      }
    });

    expect(service.snapshot.displayName).toBe("Server Name");
    expect(service.snapshot.bio).toBe("Saved");
    expect(service.snapshot.username).toBe("server-user");
    expect(result).toEqual(service.snapshot);
  });

  it("normalizes flattened empty profile values returned by the server", () => {
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    const http = TestBed.inject(HttpTestingController);

    service.updateProfile({ displayName: "Draft", firstName: "Ada", lastName: "Lovelace" }).subscribe();

    const req = http.expectOne("/users/me");
    req.flush({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "",
      bio: "",
      avatarUrl: ""
    });

    expect(service.snapshot).toEqual({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "",
      bio: "",
      avatarUrl: ""
    });
  });

  it("uses absolute API urls outside localhost", () => {
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    spyOn(service as unknown as { isLocalHost: () => boolean }, "isLocalHost").and.returnValue(false);
    const http = TestBed.inject(HttpTestingController);

    service.updateProfile({ displayName: "Remote" }).subscribe();

    const req = http.expectOne("https://api.example.test/users/me");
    expect(req.request.method).toBe("PATCH");
    req.flush({ displayName: "Remote" });
  });

  it("falls back to relative urls when no api base is configured", () => {
    (cfg as { apiUrl: string }).apiUrl = "";
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    const http = TestBed.inject(HttpTestingController);

    service.updateProfile({ displayName: "Relative" }).subscribe();

    const req = http.expectOne("/users/me");
    expect(req.request.method).toBe("PATCH");
    req.flush({ displayName: "Relative" });
  });

  it("rolls back optimistic profile updates on error", () => {
    api.me.and.returnValue(of({ displayName: "Initial" }) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    const http = TestBed.inject(HttpTestingController);

    let capturedError: unknown;
    service.updateProfile({ displayName: "Broken" }).subscribe({
      error: (error) => {
        capturedError = error;
      }
    });

    expect(service.snapshot.displayName).toBe("Broken");

    const req = http.expectOne("/users/me");
    req.flush({ message: "nope" }, { status: 500, statusText: "Server Error" });

    expect(service.snapshot.displayName).toBe("Initial");
    expect(capturedError).toBeTruthy();
  });

  it("posts password, logout, and deletion requests with graceful error fallbacks", () => {
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);
    const http = TestBed.inject(HttpTestingController);

    let passwordResult: unknown;
    let logoutResult: unknown;
    let deleteResult: unknown;

    service.changePassword({ currentPassword: "old", newPassword: "new" }).subscribe((value) => {
      passwordResult = value;
    });
    service.logoutAllSessions().subscribe((value) => {
      logoutResult = value;
    });
    service.requestAccountDeletion().subscribe((value) => {
      deleteResult = value;
    });

    http.expectOne("/auth/password").flush({}, { status: 500, statusText: "Server Error" });
    http.expectOne("/auth/logout-all").flush({}, { status: 500, statusText: "Server Error" });
    http.expectOne("/users/me/delete").flush({}, { status: 500, statusText: "Server Error" });

    expect(passwordResult).toEqual({ error: true });
    expect(logoutResult).toEqual({ error: true });
    expect(deleteResult).toEqual({ error: true });
  });

  it("exports the current profile and exposes the empty sessions list", async () => {
    api.me.and.returnValue(of({ displayName: "Exported" }) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService);

    let sessions: unknown;
    service.listSessions().subscribe((value) => {
      sessions = value;
    });

    const blob = service.exportProfile();
    const payload = JSON.parse(await blob.text());

    expect(sessions).toEqual([]);
    expect(blob.type).toBe("application/json");
    expect(payload.profile.displayName).toBe("Exported");
    expect(typeof payload.exportedAt).toBe("string");
  });

  it("ignores invalid cached profile data", () => {
    localStorage.setItem("pc_profile", "{invalid");
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);

    const service = TestBed.inject(UserProfileService);

    expect(service.snapshot).toEqual({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "",
      bio: "",
      avatarUrl: ""
    });
  });

  it("covers defensive profile source fallbacks", () => {
    api.me.and.returnValue(of(null) as unknown as ReturnType<ApiService["me"]>);
    const service = TestBed.inject(UserProfileService) as unknown as {
      extractProfileSource: (payload: unknown) => unknown;
    };

    expect(service.extractProfileSource(null)).toEqual({});
    expect(service.extractProfileSource(0)).toEqual({});
  });
});
