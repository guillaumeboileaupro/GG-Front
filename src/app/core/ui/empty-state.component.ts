import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";

@Component({
  selector: "ui-empty-state",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="empty">
      <div class="icon material-symbols-rounded">cloud</div>
      <div class="title">{{ title }}</div>
      <div class="desc" *ngIf="description">{{ description }}</div>
      <ng-content></ng-content>
    </div>
  `,
  styles: [
    `
      .empty {
        border: 1px dashed var(--border);
        border-radius: 12px;
        padding: 18px;
        text-align: center;
        color: var(--muted);
        background: var(--surface);
      }
      .icon {
        font-size: 22px;
        margin-bottom: 6px;
      }
      .title {
        font-weight: 700;
        color: var(--text);
      }
      .desc {
        margin-top: 4px;
      }
    `
  ]
})
export class EmptyStateComponent {
  @Input() title = "Aucun élément";
  @Input() description?: string;
}
