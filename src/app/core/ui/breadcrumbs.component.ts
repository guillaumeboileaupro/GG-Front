import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";

export type Crumb = { label: string; active?: boolean; id?: string | null; clickable?: boolean };

@Component({
  selector: "ui-breadcrumbs",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './breadcrumbs.component.html',
  styles: [
    `
      .crumbs {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--muted);
        font-size: 12px;
      }
      .crumb {
        color: var(--muted);
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
      }
      .crumb.active {
        color: var(--text);
        font-weight: 600;
        cursor: default;
      }
      .sep {
        color: var(--muted);
      }
    `
  ]
})
export class BreadcrumbsComponent {
  @Input() items: Crumb[] = [];
  @Output() navigate = new EventEmitter<Crumb>();

  isClickable(item: Crumb) {
    return item.clickable !== false && !item.active;
  }
}
