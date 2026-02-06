import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService, AdminAclRuleDto, AdminGroupDto, AdminUserDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

type AclFormState = {
  id?: string;
  targetType: "nas" | "ftp" | "local" | "module";
  targetId: string;
  subjectType: "group" | "user";
  subjectId: string;
  permission: "read" | "write" | "deny";
};

@Component({
  selector: "admin-acl-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./admin-acl-page.component.html",
  styleUrls: ["./admin-acl-page.component.css"]
})
export class AdminAclPageComponent implements OnInit {
  rules: AdminAclRuleDto[] = [];
  groups: AdminGroupDto[] = [];
  users: AdminUserDto[] = [];
  filterGroupId = "";
  loading = false;
  error = "";
  openMenuId = "";
  showForm = false;
  formMode: "create" | "edit" = "create";
  form: AclFormState = this.emptyForm();

  moduleTargets = [
    { value: "Drive", labelKey: "sidebar.item.drive" },
    { value: "Photos", labelKey: "sidebar.item.photos" },
    { value: "Albums", labelKey: "sidebar.item.albums" },
    { value: "Mail", labelKey: "sidebar.item.mail" },
    { value: "Notes", labelKey: "sidebar.item.notes" },
    { value: "Calendar", labelKey: "sidebar.item.calendar" }
  ];

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = "";
    this.api.listAcl().subscribe({
      next: (rules) => {
        this.rules = rules;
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
    this.api.listUsers().subscribe({
      next: (users) => (this.users = users),
      error: () => {}
    });
  }

  filteredRules() {
    if (!this.filterGroupId) return this.rules;
    return this.rules.filter((rule) => rule.subjectType === "group" && rule.subjectId === this.filterGroupId);
  }

  openMenu(id: string) {
    this.openMenuId = this.openMenuId === id ? "" : id;
  }

  closeMenu() {
    this.openMenuId = "";
  }

  openCreate() {
    this.formMode = "create";
    this.form = this.emptyForm();
    this.showForm = true;
  }

  openEdit(rule: AdminAclRuleDto) {
    this.formMode = "edit";
    this.form = {
      id: rule.id,
      targetType: rule.targetType,
      targetId: rule.targetId || "",
      subjectType: rule.subjectType,
      subjectId: rule.subjectId,
      permission: rule.permission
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
    const payload = {
      targetType: this.form.targetType,
      targetId: this.form.targetType === "local" ? null : this.form.targetId,
      subjectType: this.form.subjectType,
      subjectId: this.form.subjectId,
      permission: this.form.permission
    };
    if (this.formMode === "create") {
      this.api.createAcl(payload).subscribe({
        next: (rule) => {
          this.rules = [rule, ...this.rules];
          this.closeForm();
        },
        error: (err: Error) => (this.error = err.message)
      });
      return;
    }
    if (!this.form.id) return;
    this.api.updateAcl(this.form.id, payload).subscribe({
      next: (rule) => {
        this.rules = this.rules.map((item) => (item.id === rule.id ? rule : item));
        this.closeForm();
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  deleteRule(rule: AdminAclRuleDto) {
    this.closeMenu();
    if (!window.confirm(this.i18n.t("admin.acl.confirmDelete"))) return;
    this.api.deleteAcl(rule.id).subscribe({
      next: () => {
        this.rules = this.rules.filter((item) => item.id !== rule.id);
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  targetLabel(rule: AdminAclRuleDto) {
    if (rule.targetType === "local") return this.i18n.t("admin.acl.target.local");
    if (rule.targetType === "module") {
      return `${this.i18n.t("admin.acl.target.module")}:${rule.targetId || ""}`;
    }
    const labelKey = rule.targetType === "nas" ? "admin.acl.target.nas" : "admin.acl.target.ftp";
    return `${this.i18n.t(labelKey)}:${rule.targetId || ""}`;
  }

  subjectLabel(rule: AdminAclRuleDto) {
    if (rule.subjectType === "group") {
      const group = this.groups.find((item) => item.id === rule.subjectId);
      return group ? group.name : rule.subjectId;
    }
    const user = this.users.find((item) => item.id === rule.subjectId);
    return user ? user.email : rule.subjectId;
  }

  formValid() {
    if (!this.form.targetType || !this.form.subjectType || !this.form.subjectId || !this.form.permission) {
      return false;
    }
    if (this.form.targetType !== "local" && !this.form.targetId.trim()) return false;
    if (this.form.targetType === "module" && !this.form.targetId.trim()) return false;
    return true;
  }

  private emptyForm(): AclFormState {
    return {
      targetType: "nas",
      targetId: "",
      subjectType: "group",
      subjectId: "",
      permission: "read"
    };
  }
}
