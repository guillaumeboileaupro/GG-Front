import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { MeDto } from "personal-cloud-shared";

@Component({
  selector: "users-admin",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="panel">
      <h3>Utilisateurs</h3>
      <div *ngIf="unavailable" class="empty">Non disponible</div>
      <ul *ngIf="!unavailable">
        <li *ngFor="let user of users">
          {{ user.displayName || user.email }} <span class="meta">{{ user.roles?.join(", ") }}</span>
        </li>
        <li *ngIf="!users.length" class="empty">Aucun utilisateur</li>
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

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listUsers().subscribe({
      next: (users) => (this.users = users),
      error: () => (this.unavailable = true)
    });
  }
}
