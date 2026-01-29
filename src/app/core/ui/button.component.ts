import { CommonModule } from "@angular/common";
import { Component, HostBinding, Input } from "@angular/core";

type ButtonVariant = "primary" | "ghost" | "tonal" | "danger" | "text";

@Component({
  selector: "ui-button",
  standalone: true,
  imports: [CommonModule],
  template: `<ng-content></ng-content>`,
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
        background: var(--button-bg, #2563eb);
        color: var(--button-fg, #0b1221);
      }
      :host(:active) {
        transform: translateY(1px);
      }
      :host(.primary) {
        --button-bg: linear-gradient(135deg, #3b82f6, #22d3ee);
        --button-fg: #0b1221;
        border-color: #3b82f6;
      }
      :host(.ghost) {
        --button-bg: transparent;
        --button-fg: var(--text);
        border-color: var(--border);
      }
      :host(.tonal) {
        --button-bg: #1f2937;
        --button-fg: #e5e7eb;
        border-color: #273449;
      }
      :host(.danger) {
        --button-bg: #ef4444;
        --button-fg: #0b1221;
        border-color: #f87171;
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
