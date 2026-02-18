import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Output } from "@angular/core";

@Component({
  selector: "ui-menu-item",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./menu-item.component.html",
  styles: [
    `
      .item {
        width: 100%;
        border: 1px solid transparent;
        background: transparent;
        color: var(--menu-text, var(--text));
        text-align: left;
        padding: 9px 11px;
        border-radius: 10px;
        cursor: pointer;
        font: inherit;
        font-size: 12px;
        box-shadow: none;
      }
      .item:hover {
        background: var(--menu-hover-bg, var(--hover));
        border-color: var(--border);
      }
      .item .material-symbols-rounded {
        color: var(--menu-icon, var(--menu-text, var(--text)));
      }
      .item:focus-visible {
        outline: 2px solid var(--accent-soft);
        outline-offset: 1px;
      }
    `
  ]
})
export class MenuItemComponent {
  @Output() select = new EventEmitter<void>();
}
