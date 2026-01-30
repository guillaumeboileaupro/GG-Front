import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";

@Component({
  selector: "groups-admin",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="panel">
      <h3>Groupes</h3>
      <div *ngIf="unavailable" class="empty">Non disponible</div>
      <ul *ngIf="!unavailable">
        <li *ngFor="let group of groups">
          {{ group.name || group.id }}
        </li>
        <li *ngIf="!groups.length" class="empty">Aucun groupe</li>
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
export class GroupsAdminComponent implements OnInit {
  groups: Array<{ id?: string; name?: string } & Record<string, unknown>> = [];
  unavailable = false;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listGroups().subscribe({
      next: (groups) => (this.groups = groups),
      error: () => (this.unavailable = true)
    });
  }
}
