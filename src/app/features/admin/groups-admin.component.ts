import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";
import { RouterModule } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "groups-admin",
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './groups-admin.component.html',
  styles: [
    `
      .admin-card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .admin-card h3 {
        margin: 0;
        font-size: 16px;
      }
      .admin-count {
        font-size: 13px;
        color: var(--muted);
      }
      .admin-card .btn {
        align-self: flex-start;
      }
    `
  ]
})
export class GroupsAdminComponent {
  @Input() count = 0;
  @Input() loading = false;

  constructor(public i18n: I18nService) {}
}
