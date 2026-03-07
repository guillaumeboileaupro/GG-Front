import { CommonModule } from "@angular/common";
import { Component, HostListener, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService, AdminGroupDto, AdminUserDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { USER_FEATURE_KEYS, UserFeatureKey } from "../../core/auth/auth.service";

const defaultFeatureFlags = USER_FEATURE_KEYS.reduce<Record<UserFeatureKey, boolean>>((acc, key) => {
  acc[key] = true;
  return acc;
}, {} as Record<UserFeatureKey, boolean>);

type UserFormState = {
  id?: string;
  name: string;
  email: string;
  role: "admin" | "user";
  groupIds: string[];
  password: string;
  isActive: boolean;
  featureFlags: Record<UserFeatureKey, boolean>;
};

@Component({
  selector: "admin-users-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./admin-users-page.component.html",
  styleUrls: ["./admin-users-page.component.css"]
})
export class AdminUsersPageComponent implements OnInit {
  readonly featureKeys = USER_FEATURE_KEYS;
  readonly featureLabelKey: Record<UserFeatureKey, string> = {
    drive: "admin.users.feature.drive",
    files: "admin.users.feature.files",
    photos: "admin.users.feature.photos",
    media: "admin.users.feature.media",
    albums: "admin.users.feature.albums",
    shares: "admin.users.feature.shares",
    storage: "admin.users.feature.storage",
    calendar: "admin.users.feature.calendar",
    weather: "admin.users.feature.weather",
    passwordManager: "admin.users.feature.passwordManager",
    notes: "admin.users.feature.notes",
    mail: "admin.users.feature.mail",
    contacts: "admin.users.feature.contacts",
    cv: "admin.users.feature.cv",
    monitoring: "admin.users.feature.monitoring"
  };

  users: AdminUserDto[] = [];
  groups: AdminGroupDto[] = [];
  search = "";
  loading = false;
  error = "";
  status = "";
  openMenuId = "";
  showForm = false;
  formMode: "create" | "edit" = "create";
  form: UserFormState = this.emptyForm();

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = "";
    this.api.listUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
      },
      error: (err: Error) => {
        this.error = err.message;
        this.loading = false;
      }
    });
    this.api.listGroups().subscribe({
      next: (groups) => (this.groups = groups),
      error: () => {}
    });
  }

  filteredUsers() {
    if (!this.search.trim()) return this.users;
    const q = this.search.trim().toLowerCase();
    return this.users.filter((user) => {
      return user.name.toLowerCase().includes(q) || user.email.toLowerCase().includes(q);
    });
  }

  groupLabel(id: string) {
    return this.groups.find((group) => group.id === id)?.name || id;
  }

  userGroupLabels(user: AdminUserDto) {
    if (!user.groupIds?.length) return this.i18n.t("admin.users.groupsNone");
    return user.groupIds.map((id) => this.groupLabel(id)).join(", ");
  }

  userFeatureSummary(user: AdminUserDto) {
    const flags = this.normalizeFeatureFlags(user.featureFlags);
    const enabled = this.featureKeys.filter((key) => flags[key] === true).length;
    return this.i18n.t("admin.users.featuresSummary", undefined, { enabled, total: this.featureKeys.length });
  }

  featureLabel(key: UserFeatureKey): string {
    return this.i18n.t(this.featureLabelKey[key]);
  }

  featureEnabled(key: UserFeatureKey): boolean {
    return this.form.featureFlags[key] === true;
  }

  setFeatureEnabled(key: UserFeatureKey, enabled: boolean): void {
    this.form.featureFlags[key] = enabled;
  }

  openMenu(id: string, event?: MouseEvent) {
    event?.stopPropagation();
    this.openMenuId = this.openMenuId === id ? "" : id;
  }

  closeMenu() {
    this.openMenuId = "";
  }

  @HostListener("document:click")
  onDocumentClick(): void {
    this.closeMenu();
  }

  trackByUserId(_index: number, user: AdminUserDto): string {
    return user.id || user.email;
  }

  openCreate() {
    this.formMode = "create";
    this.form = this.emptyForm();
    this.showForm = true;
  }

  openEdit(user: AdminUserDto) {
    this.formMode = "edit";
    this.form = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      groupIds: [...(user.groupIds || [])],
      password: "",
      isActive: user.isActive,
      featureFlags: this.normalizeFeatureFlags(user.featureFlags)
    };
    this.showForm = true;
    this.closeMenu();
  }

  closeForm() {
    this.showForm = false;
    this.form = this.emptyForm();
  }

  saveForm() {
    if (!this.formValid()) return;
    if (this.formMode === "create") {
      this.api
        .createUser({
          name: this.form.name,
          email: this.form.email,
          role: this.form.role,
          groupIds: this.form.groupIds,
          password: this.form.password,
          isActive: this.form.isActive,
          featureFlags: { ...this.form.featureFlags }
        })
        .subscribe({
          next: (user) => {
            this.users = [user, ...this.users];
            this.closeForm();
          },
          error: (err: Error) => (this.error = err.message)
        });
      return;
    }
    if (!this.form.id) return;
    this.api
      .updateUser(this.form.id, {
        name: this.form.name,
        email: this.form.email,
        role: this.form.role,
        groupIds: this.form.groupIds,
        isActive: this.form.isActive,
        featureFlags: { ...this.form.featureFlags }
      })
      .subscribe({
        next: (user) => {
          this.users = this.users.map((item) => (item.id === user.id ? user : item));
          this.closeForm();
        },
        error: (err: Error) => (this.error = err.message)
      });
  }

  resetPassword(user: AdminUserDto) {
    this.closeMenu();
    this.api.resetUserPassword(user.id).subscribe({
      next: (resp) => {
        this.status = this.i18n.t("admin.users.resetSuccess", undefined, { password: resp.tempPassword });
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  toggleActive(user: AdminUserDto) {
    this.closeMenu();
    this.api.toggleUserActive(user.id).subscribe({
      next: (updated) => {
        this.users = this.users.map((item) => (item.id === updated.id ? updated : item));
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  deleteUser(user: AdminUserDto) {
    this.closeMenu();
    if (!window.confirm(this.i18n.t("admin.users.confirmDelete"))) return;
    this.api.deleteUser(user.id).subscribe({
      next: () => {
        this.users = this.users.filter((item) => item.id !== user.id);
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  formValid() {
    if (!this.form.name.trim() || !this.form.email.trim()) return false;
    if (this.formMode === "create" && !this.form.password.trim()) return false;
    return true;
  }

  private emptyForm(): UserFormState {
    return {
      name: "",
      email: "",
      role: "user",
      groupIds: [],
      password: "",
      isActive: true,
      featureFlags: { ...defaultFeatureFlags }
    };
  }

  private normalizeFeatureFlags(flags?: AdminUserDto["featureFlags"]): Record<UserFeatureKey, boolean> {
    const normalized: Record<UserFeatureKey, boolean> = { ...defaultFeatureFlags };
    if (!flags) {
      return normalized;
    }
    for (const key of this.featureKeys) {
      if (typeof flags[key] === "boolean") {
        normalized[key] = flags[key] === true;
      }
    }
    return normalized;
  }
}
