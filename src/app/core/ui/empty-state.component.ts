import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";

@Component({
  selector: "ui-empty-state",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './empty-state.component.html',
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
  @Input() title = "";
  @Input() description?: string;
}
