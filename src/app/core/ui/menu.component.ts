import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";

@Component({
  selector: "ui-menu",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./menu.component.html",
  styles: [
    `
      .menu {
        position: absolute;
        min-width: 180px;
        border: 1px solid var(--border);
        background: var(--surface);
        border-radius: 12px;
        box-shadow: var(--shadow);
        padding: 6px;
        right: 0;
        z-index: 50;
      }
    `
  ]
})
export class MenuComponent {
  @Input() open = false;
}
