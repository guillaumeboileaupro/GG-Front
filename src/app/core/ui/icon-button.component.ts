import { CommonModule } from "@angular/common";
import { Component, HostBinding, Input } from "@angular/core";

@Component({
  selector: "ui-icon-button",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './icon-button.component.html',
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text);
        cursor: pointer;
        transition: background 0.1s ease;
      }
      :host(:hover) {
        background: var(--surface-2);
      }
      :host([disabled]) {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `
  ]
})
export class IconButtonComponent {
  @Input() ariaLabel = "";

  @HostBinding("attr.aria-label")
  get label() {
    return this.ariaLabel;
  }
}
