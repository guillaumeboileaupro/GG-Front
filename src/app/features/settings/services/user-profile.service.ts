import { Injectable } from "@angular/core";
import { BehaviorSubject, catchError, map, of } from "rxjs";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { AppConfigService } from "../../../core/config/app-config.service";
import { ApiService } from "../../../core/api/api.service";
import { ProfileState, SessionInfo } from "../settings.model";

const PROFILE_KEY = "pc_profile";

const defaultProfile: ProfileState = {
  firstName: "",
  displayName: "",
  username: "",
  bio: "",
  avatarUrl: ""
};

type MeProfile = {
  firstName?: string;
  displayName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
  avatarAssetId?: string;
};

@Injectable({ providedIn: "root" })
export class UserProfileService {
  private profileSubject = new BehaviorSubject<ProfileState>(this.loadProfile());
  profile$ = this.profileSubject.asObservable();

  constructor(private api: ApiService, private http: HttpClient, private cfg: AppConfigService) {
    this.http
      .get<MeProfile>(this.url("/me"))
      .pipe(catchError(() => of(null)))
      .subscribe((profile) => {
        if (!profile) return;
        const next = {
          ...this.profileSubject.value,
          firstName: profile.firstName ?? this.profileSubject.value.firstName,
          displayName: profile.displayName ?? this.profileSubject.value.displayName,
          username: profile.username ?? this.profileSubject.value.username,
          bio: profile.bio ?? this.profileSubject.value.bio,
          avatarUrl: profile.avatarUrl ?? this.profileSubject.value.avatarUrl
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
      .patch(this.url("/me"), patch)
      .pipe(catchError(() => of(null)));
  }

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return this.http.post(this.url("/security/change-password"), payload).pipe(catchError(() => of({ error: true })));
  }

  listSessions() {
    return this.http
      .get<
        {
          id: string;
          userAgent: string;
          ip: string;
          createdAt: string;
          lastSeenAt: string;
          isCurrent: boolean;
        }[]
      >(this.url("/security/sessions"))
      .pipe(
        map((sessions) =>
          sessions.map((session) => ({
            id: session.id,
            device: session.userAgent,
            lastSeen: session.lastSeenAt || session.createdAt
          }))
        ),
        catchError(() => of([] as SessionInfo[]))
      );
  }

  logoutAllSessions() {
    return this.http
      .post(this.url("/security/sessions/revoke-all"), { keepCurrent: true })
      .pipe(catchError(() => of({ error: true })));
  }

  requestAccountDeletion() {
    return this.http
      .request("delete", this.url("/account"), { body: { confirm: "DELETE" } })
      .pipe(catchError(() => of({ error: true })));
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
