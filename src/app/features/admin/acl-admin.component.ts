import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";

@Component({
  selector: "acl-admin",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="panel">
      <h3>ACL</h3>
      <div *ngIf="unavailable" class="empty">Non disponible</div>
      <ul *ngIf="!unavailable">
        <li *ngFor="let rule of acl">{{ rule.name || rule.id || rule }}</li>
        <li *ngIf="!acl.length" class="empty">Aucune règle</li>
      </ul>
    </div>
  `,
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
      .empty {
        color: var(--muted);
      }
    `
  ]
})
export class AclAdminComponent implements OnInit {
  acl: Array<Record<string, unknown> | string> = [];
  unavailable = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listAcl().subscribe({
      next: (acl) => (this.acl = acl),
      error: () => (this.unavailable = true)
    });
  }
}
