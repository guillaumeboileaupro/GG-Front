import { Injectable } from "@angular/core";
import { BehaviorSubject, catchError, map, of } from "rxjs";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { AppConfigService } from "../../../core/config/app-config.service";
import { ApiService } from "../../../core/api/api.service";
import { ProfileState, SessionInfo } from "../settings.model";

const PROFILE_KEY = "pc_profile";

const defaultProfile: ProfileState = {
  displayName: "",
  username: "",
  bio: "",
  avatarUrl: ""
};

type MeProfile = {
  displayName?: string;
  username?: string;
};

@Injectable({ providedIn: "root" })
export class UserProfileService {
  private profileSubject = new BehaviorSubject<ProfileState>(this.loadProfile());
  profile$ = this.profileSubject.asObservable();

  constructor(private api: ApiService, private http: HttpClient, private cfg: AppConfigService) {
    this.api.me().pipe(catchError(() => of(null))).subscribe((me) => {
      if (!me) return;
      const profile = me as unknown as MeProfile;
      const next = {
        ...this.profileSubject.value,
        displayName: profile.displayName || this.profileSubject.value.displayName,
        username: profile.username || this.profileSubject.value.username
      };
      this.setProfile(next, false);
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
    const next = { ...this.snapshot, ...patch };
    this.setProfile(next);
    return this.http
      .patch(this.url("/users/me"), patch)
      .pipe(catchError(() => of(null)));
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
    const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!base || isLocal) return path;
    return `${base}${path}`;
  }
}
