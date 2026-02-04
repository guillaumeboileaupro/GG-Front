import { CommonModule } from "@angular/common";
import { Component, computed, OnDestroy, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { Subscription } from "rxjs";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { IconButtonComponent } from "../ui/icon-button.component";
import { MenuComponent } from "../ui/menu.component";
import { MenuItemComponent } from "../ui/menu-item.component";
import { formatDateTimeFull, formatDateTimeFullWithZone } from "../utils/date.util";
import { buildUserFullName, buildUserInitial, UserNameLike } from "../utils/user-name.util";
import { I18nService } from "../utils/i18n.service";
import { SettingsService } from "../../features/settings/services/settings.service";

@Component({
  selector: "topbar",
  standalone: true,
  imports: [CommonModule, FormsModule, IconButtonComponent, MenuComponent, MenuItemComponent],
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
  private timeHandle?: number;
  private settingsSub?: Subscription;
  private readonly secondaryTzKey = "pc_topbar_secondary_timezone";

  constructor(
    private auth: AuthService,
    private router: Router,
    private layout: LayoutService,
    private settings: SettingsService,
    public i18n: I18nService
  ) {}

  ngOnInit() {
    this.loadSecondaryZone();
    this.updateTime();
    this.settingsSub = this.settings.state$.subscribe(() => this.updateTime());
    if (typeof window !== "undefined") {
      this.timeHandle = window.setInterval(() => this.updateTime(), 1000);
    }
  }

  ngOnDestroy() {
    if (this.timeHandle) {
      window.clearInterval(this.timeHandle);
    }
    this.settingsSub?.unsubscribe();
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
