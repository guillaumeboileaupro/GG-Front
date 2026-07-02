import { Injectable } from "@angular/core";
import { BehaviorSubject, catchError, map, of, throwError } from "rxjs";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { AppConfigService } from "../../../core/config/app-config.service";
import { ApiService } from "../../../core/api/api.service";
import { ProfileState, SessionInfo } from "../settings.model";

const PROFILE_KEY = "pc_profile";

const defaultProfile: ProfileState = {
  displayName: "",
  firstName: "",
  lastName: "",
  username: "",
  bio: "",
  avatarUrl: ""
};

type MeProfile = {
  user?: {
    displayName?: string;
    firstName?: string;
    lastName?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string;
  };
  displayName?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
};

type ProfileLike = {
  displayName?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
};

@Injectable({ providedIn: "root" })
export class UserProfileService {
  private profileSubject = new BehaviorSubject<ProfileState>(this.loadProfile());
  profile$ = this.profileSubject.asObservable();

  constructor(private api: ApiService, private http: HttpClient, private cfg: AppConfigService) {
    this.api.me().pipe(catchError(() => of(null))).subscribe((me) => {
      if (!me) return;
      const source = this.extractProfileSource(me);
      this.setProfile(this.mergeProfile(this.profileSubject.value, source), false);
    });
  }

  get snapshot(): ProfileState {
    return this.profileSubject.value;
  }

  setProfile(profile: ProfileState, persist = true) {
    this.profileSubject.next(profile);
    if (!persist) return;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }

  updateProfile(patch: Partial<ProfileState>) {
    const previous = this.snapshot;
    const next = { ...this.snapshot, ...patch };
    this.setProfile(next);
    return this.http
      .patch(this.url("/users/me"), patch)
      .pipe(
        map((resp) => {
          const source = this.extractProfileSource(resp);
          const merged = this.mergeProfile(next, source);
          this.setProfile(merged);
          return merged;
        }),
        catchError((error) => {
          this.setProfile(previous);
          return throwError(() => error);
        })
      );
  }

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return this.http.post(this.url("/auth/password"), payload).pipe(catchError(() => of({ error: true })));
  }

  listSessions() {
    return of<SessionInfo[]>([]);
  }

  logoutAllSessions() {
    return this.http.post(this.url("/auth/logout-all"), {}).pipe(catchError(() => of({ error: true })));
  }

  requestAccountDeletion() {
    return this.http.post(this.url("/users/me/delete"), {}).pipe(catchError(() => of({ error: true })));
  }

  exportProfile(): Blob {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: this.snapshot
    };
    return new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  }

  private loadProfile(): ProfileState {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return defaultProfile;
      const parsed = JSON.parse(raw) as ProfileState;
      return { ...defaultProfile, ...parsed };
    } catch {
      return defaultProfile;
    }
  }

  private url(path: string) {
    const base = (this.cfg.apiUrl || environment.apiUrl || "").trim();
    if (!base || this.isLocalHost()) return path;
    return `${base}${path}`;
  }

  private isLocalHost() {
    return ["localhost", "127.0.0.1"].includes(window.location.hostname);
  }

  private extractProfileSource(payload: JsonValue): ProfileLike {
    const profile = payload as MeProfile;
    const source = (profile?.user ?? profile ?? {}) as ProfileLike;
    return source || {};
  }

  private mergeProfile(current: ProfileState, source: ProfileLike): ProfileState {
    const next = { ...current };
    if (source.displayName !== undefined) next.displayName = source.displayName || "";
    if (source.firstName !== undefined) next.firstName = source.firstName || "";
    if (source.lastName !== undefined) next.lastName = source.lastName || "";
    if (source.username !== undefined) next.username = source.username || "";
    if (source.bio !== undefined) next.bio = source.bio || "";
    if (source.avatarUrl !== undefined) next.avatarUrl = source.avatarUrl || "";
    return next;
  }
}
