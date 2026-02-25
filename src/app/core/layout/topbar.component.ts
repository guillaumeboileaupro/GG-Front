import { CommonModule } from "@angular/common";
import { Component, computed, OnDestroy, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { Subscription } from "rxjs";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { MenuComponent } from "../ui/menu.component";
import { MenuItemComponent } from "../ui/menu-item.component";
import { GlobalAudioPlayerService } from "../media/global-audio-player.service";
import { formatDateTimeFull, formatDateTimeFullWithZone } from "../utils/date.util";
import { buildUserFullName, buildUserInitial, UserNameLike } from "../utils/user-name.util";
import { I18nService } from "../utils/i18n.service";
import { SettingsService } from "../../features/settings/services/settings.service";
import { UserProfileService } from "../../features/settings/services/user-profile.service";

@Component({
  selector: "topbar",
  standalone: true,
  imports: [CommonModule, FormsModule, MenuComponent, MenuItemComponent],
  templateUrl: "./topbar.component.html",
  styleUrls: ["./topbar.component.css"]
})
export class TopbarComponent implements OnInit, OnDestroy {
  user = computed(() => this.auth.user());
  menuOpen = false;
  searchTerm = "";
  timeLabel = "";
  secondaryTimeLabel = "";
  secondaryZoneLabel = "";
  timeMenuOpen = false;
  secondaryTimeZone = "";
  audioTitle = "";
  audioHasTrack = false;
  audioPlaying = false;
  audioMuted = false;
  audioVolume = 1;
  audioTime = 0;
  audioDuration = 0;
  profileAvatarUrl = "";
  private timeHandle?: number;
  private settingsSub?: Subscription;
  private audioSub?: Subscription;
  private profileSub?: Subscription;
  private readonly secondaryTzKey = "pc_topbar_secondary_timezone";

  constructor(
    private auth: AuthService,
    private router: Router,
    private layout: LayoutService,
    private globalAudio: GlobalAudioPlayerService,
    private settings: SettingsService,
    private profile: UserProfileService,
    public i18n: I18nService
  ) {}

  ngOnInit() {
    this.loadSecondaryZone();
    this.updateTime();
    this.settingsSub = this.settings.state$.subscribe(() => this.updateTime());
    this.audioSub = this.globalAudio.state$.subscribe((state) => {
      this.audioTitle = state.title;
      this.audioHasTrack = state.hasTrack;
      this.audioPlaying = state.playing;
      this.audioMuted = state.muted;
      this.audioVolume = state.volume;
      this.audioTime = state.currentTime;
      this.audioDuration = state.duration;
    });
    this.profileSub = this.profile.profile$.subscribe((state) => {
      this.profileAvatarUrl = (state.avatarUrl || "").trim();
    });
    if (typeof window !== "undefined") {
      this.timeHandle = window.setInterval(() => this.updateTime(), 1000);
    }
  }

  ngOnDestroy() {
    if (this.timeHandle) {
      window.clearInterval(this.timeHandle);
    }
    this.settingsSub?.unsubscribe();
    this.audioSub?.unsubscribe();
    this.profileSub?.unsubscribe();
  }

  toggleAudioPlayback() {
    this.globalAudio.togglePlayback();
  }

  seekAudio(value: string) {
    this.globalAudio.seek(Number(value) || 0);
  }

  setAudioVolume(value: string) {
    this.globalAudio.setVolume(Number(value) || 0);
  }

  toggleAudioMute() {
    this.globalAudio.toggleMute();
  }

  clearAudio() {
    this.globalAudio.clear();
  }

  formatDuration(seconds: number) {
    if (!isFinite(seconds) || seconds <= 0) return "00:00";
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl("/login");
  }

  toggleSidebar() {
    this.layout.toggleSidebar();
  }

  goHome() {
    this.router.navigateByUrl("/accueil");
  }

  submitSearch() {
    const term = this.searchTerm.trim();
    this.router.navigate(["/drive"], { queryParams: { search: term || null } });
  }

  toggleMenu() {
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) {
      this.timeMenuOpen = false;
    }
  }

  closeMenu() {
    this.menuOpen = false;
  }

  goUser() {
    this.menuOpen = false;
    this.router.navigateByUrl("/user");
  }

  goSettings() {
    this.menuOpen = false;
    this.router.navigateByUrl("/settings");
  }

  userLabel(u: UserNameLike) {
    return buildUserFullName(u, this.i18n.t("user.missingFirstName"));
  }

  userInitial(u: UserNameLike) {
    return buildUserInitial(u, this.i18n.t("user.missingFirstName"));
  }

  userAvatarUrl(u: UserNameLike) {
    const value = ((u as UserNameLike & { avatarUrl?: string })?.avatarUrl || this.profileAvatarUrl || "").trim();
    return value;
  }

  userRoleLabel(u: { roles?: string[]; role?: string }) {
    const roles = (u.roles || []).map((r) => r.toLowerCase());
    const role = (u.role || "").toLowerCase();
    if (roles.includes("admin") || role.includes("admin")) return this.i18n.t("roles.admin");
    if (roles.length) return u.roles?.join(", ") || this.i18n.t("roles.user");
    if (role.includes("user")) return this.i18n.t("roles.user");
    return this.i18n.t("roles.user");
  }

  toggleTimeMenu() {
    this.timeMenuOpen = !this.timeMenuOpen;
    if (this.timeMenuOpen) {
      this.menuOpen = false;
    }
  }

  setSecondaryZone(zoneId: string) {
    this.secondaryTimeZone = zoneId;
    try {
      if (zoneId) {
        localStorage.setItem(this.secondaryTzKey, zoneId);
      } else {
        localStorage.removeItem(this.secondaryTzKey);
      }
    } catch {
      // ignore
    }
    this.timeMenuOpen = false;
    this.updateTime();
  }

  private updateTime() {
    const now = new Date();
    this.timeLabel = formatDateTimeFull(now);
    if (this.secondaryTimeZone) {
      this.secondaryTimeLabel = formatDateTimeFullWithZone(now, this.secondaryTimeZone);
      this.secondaryZoneLabel = this.resolveZoneLabel(this.secondaryTimeZone);
    } else {
      this.secondaryTimeLabel = "";
      this.secondaryZoneLabel = "";
    }
  }

  private resolveZoneLabel(zoneId: string) {
    return this.timezoneOptions.find((option) => option.id === zoneId)?.label || zoneId;
  }

  private loadSecondaryZone() {
    try {
      this.secondaryTimeZone = localStorage.getItem(this.secondaryTzKey) || "";
    } catch {
      this.secondaryTimeZone = "";
    }
  }

  get timezoneOptions() {
    return [
      { id: "", label: this.i18n.t("topbar.timezone.none") },
      { id: "UTC", label: "UTC" },
      { id: "Europe/Paris", label: "Europe/Paris" },
      { id: "Europe/London", label: "Europe/London" },
      { id: "America/New_York", label: "America/New_York" },
      { id: "America/Los_Angeles", label: "America/Los_Angeles" },
      { id: "Asia/Dubai", label: "Asia/Dubai" },
      { id: "Asia/Tokyo", label: "Asia/Tokyo" }
    ];
  }
}
