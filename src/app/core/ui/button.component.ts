import { CommonModule } from "@angular/common";
import { Component, HostBinding, Input } from "@angular/core";

type ButtonVariant = "primary" | "ghost" | "tonal" | "danger" | "text";

@Component({
  selector: "ui-button",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './button.component.html',
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 999px;
        border: 1px solid transparent;
        cursor: pointer;
        user-select: none;
        transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.1s ease;
        font-weight: 600;
        background: var(--button-bg);
        color: var(--button-fg);
      }
      :host(:active) {
        transform: translateY(1px);
      }
      :host(.primary) {
        --button-bg: linear-gradient(var(--btn-grad-angle), var(--btn-grad-start), var(--btn-grad-end));
        --button-fg: var(--btn-text);
        border-color: transparent;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.18);
      }
      :host(.ghost) {
        --button-bg: transparent;
        --button-fg: var(--text);
        border-color: var(--border);
      }
      :host(.tonal) {
        --button-bg: var(--surface-2);
        --button-fg: var(--text);
        border-color: var(--border);
      }
      :host(.danger) {
        --button-bg: var(--danger);
        --button-fg: var(--btn-text);
        border-color: var(--danger);
      }
      :host(.text) {
        --button-bg: transparent;
        --button-fg: var(--text);
        border-color: transparent;
        padding: 8px 10px;
      }
      :host([disabled]) {
        opacity: 0.6;
        cursor: not-allowed;
      }
    `
  ]
})
export class ButtonComponent {
  @Input() variant: ButtonVariant = "primary";

  @HostBinding("class")
  get variantClass() {
    return this.variant;
  }
}
