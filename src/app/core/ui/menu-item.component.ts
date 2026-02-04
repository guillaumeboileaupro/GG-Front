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
        border: none;
        background: transparent;
        color: var(--text);
        text-align: left;
        padding: 10px 12px;
        border-radius: 10px;
        cursor: pointer;
      }
      .item:hover {
        background: var(--hover);
      }
    `
  ]
})
export class MenuItemComponent {
  @Output() select = new EventEmitter<void>();
}
