import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";

@Component({
  selector: "ui-menu",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="menu" *ngIf="open">
      <ng-content></ng-content>
    </div>
  `,
  styles: [
    `
      .menu {
        position: absolute;
        min-width: 180px;
        border: 1px solid var(--border);
        background: var(--surface);
        border-radius: 12px;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.25);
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

@Component({
  selector: "ui-menu-item",
  standalone: true,
  imports: [CommonModule],
  template: `<button class="btn item" type="button" (click)="select.emit()"><ng-content></ng-content></button>`,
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
