import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService, AdminGroupDto, AdminUserDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

type GroupFormState = {
  id?: string;
  name: string;
  description: string;
};

@Component({
  selector: "admin-groups-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./admin-groups-page.component.html",
  styleUrls: ["./admin-groups-page.component.css"]
})
export class AdminGroupsPageComponent implements OnInit {
  groups: AdminGroupDto[] = [];
  users: AdminUserDto[] = [];
  search = "";
  loading = false;
  error = "";
  openMenuId = "";
  showForm = false;
  formMode: "create" | "edit" = "create";
  form: GroupFormState = this.emptyForm();
  showMembers = false;
  membersGroup?: AdminGroupDto;
  memberToAdd = "";

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = "";
    this.api.listGroups().subscribe({
      next: (groups) => {
        this.groups = groups;
        this.loading = false;
      },
      error: (err: Error) => {
        this.error = err.message;
        this.loading = false;
      }
    });
    this.api.listUsers().subscribe({
      next: (users) => (this.users = users),
      error: () => {}
    });
  }

  filteredGroups() {
    if (!this.search.trim()) return this.groups;
    const q = this.search.trim().toLowerCase();
    return this.groups.filter((group) => group.name.toLowerCase().includes(q));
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

  openEdit(group: AdminGroupDto) {
    this.formMode = "edit";
    this.form = {
      id: group.id,
      name: group.name,
      description: group.description || ""
    };
    this.showForm = true;
    this.closeMenu();
  }

  closeForm() {
    this.showForm = false;
    this.form = this.emptyForm();
  }

  saveForm() {
    if (!this.form.name.trim()) return;
    if (this.formMode === "create") {
      this.api.createGroup({ name: this.form.name, description: this.form.description }).subscribe({
        next: (group) => {
          this.groups = [group, ...this.groups];
          this.closeForm();
        },
        error: (err: Error) => (this.error = err.message)
      });
      return;
    }
    if (!this.form.id) return;
    this.api.updateGroup(this.form.id, { name: this.form.name, description: this.form.description }).subscribe({
      next: (group) => {
        this.groups = this.groups.map((item) => (item.id === group.id ? group : item));
        if (this.membersGroup?.id === group.id) {
          this.membersGroup = group;
        }
        this.closeForm();
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  openMembers(group: AdminGroupDto) {
    this.membersGroup = group;
    this.showMembers = true;
    this.memberToAdd = "";
    this.closeMenu();
  }

  closeMembers() {
    this.showMembers = false;
    this.membersGroup = undefined;
    this.memberToAdd = "";
  }

  addMember() {
    if (!this.membersGroup || !this.memberToAdd) return;
    const group = this.membersGroup;
    this.api.updateGroupMembers(group.id, { add: [this.memberToAdd] }).subscribe({
      next: (updated) => {
        this.replaceGroup(updated);
        this.membersGroup = updated;
        this.memberToAdd = "";
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  removeMember(userId: string) {
    if (!this.membersGroup) return;
    const group = this.membersGroup;
    this.api.updateGroupMembers(group.id, { remove: [userId] }).subscribe({
      next: (updated) => {
        this.replaceGroup(updated);
        this.membersGroup = updated;
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  deleteGroup(group: AdminGroupDto) {
    this.closeMenu();
    if (!window.confirm(this.i18n.t("admin.groups.confirmDelete"))) return;
    this.api.deleteGroup(group.id).subscribe({
      next: () => {
        this.groups = this.groups.filter((item) => item.id !== group.id);
      },
      error: (err: Error) => (this.error = err.message)
    });
  }

  memberLabel(userId: string) {
    const user = this.users.find((item) => item.id === userId);
    return user ? `${user.name} (${user.email})` : userId;
  }

  availableUsers() {
    if (!this.membersGroup) return [];
    const members = new Set(this.membersGroup.memberUserIds || []);
    return this.users.filter((user) => !members.has(user.id));
  }

  private replaceGroup(updated: AdminGroupDto) {
    this.groups = this.groups.map((item) => (item.id === updated.id ? updated : item));
  }

  private emptyForm(): GroupFormState {
    return {
      name: "",
      description: ""
    };
  }
}
