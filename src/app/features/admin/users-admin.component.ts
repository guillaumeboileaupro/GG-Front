import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { MeDto } from "personal-cloud-shared";
import { buildUserFullName, UserNameLike } from "../../core/utils/user-name.util";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "users-admin",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './users-admin.component.html',
  styles: [
    `
      .panel {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 12px;
      }
      ul {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      li {
        background: var(--surface-2);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 8px 10px;
      }
      .meta {
        color: var(--muted);
        font-size: 12px;
      }
      .empty {
        color: var(--muted);
      }
    `
  ]
})
export class UsersAdminComponent implements OnInit {
  users: MeDto[] = [];
  unavailable = false;

  constructor(private api: ApiService, private i18n: I18nService) {}

  ngOnInit(): void {
    this.api.listUsers().subscribe({
      next: (users) => (this.users = users),
      error: () => (this.unavailable = true)
    });
  }

  formatName(user: MeDto) {
    return buildUserFullName(user as unknown as UserNameLike, this.i18n.t("user.missingFirstName"));
  }
}
