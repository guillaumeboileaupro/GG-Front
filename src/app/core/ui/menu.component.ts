import { CommonModule } from "@angular/common";
import { Component, ElementRef, EventEmitter, HostListener, Input, Output } from "@angular/core";

@Component({
  selector: "ui-menu",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./menu.component.html",
  styles: [
    `
      .menu {
        position: absolute;
        min-width: 200px;
        max-width: min(320px, 92vw);
        border: 1px solid var(--border);
        background: var(--menu-bg, var(--card));
        color: var(--menu-text, var(--text));
        border-radius: 14px;
        box-shadow: var(--menu-shadow, var(--shadow-strong));
        padding: 8px;
        right: 0;
        z-index: 120;
        backdrop-filter: blur(6px);
      }
      .menu .material-symbols-rounded {
        color: var(--menu-icon, var(--menu-text, var(--text)));
      }
    `
  ]
})
export class MenuComponent {
  @Input() open = false;
  @Output() dismiss = new EventEmitter<void>();

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  @HostListener("document:mousedown", ["$event"])
  onDocumentMouseDown(event: MouseEvent) {
    if (!this.open) return;
    const target = event.target as Node | null;
    if (!target) return;
    if (!this.host.nativeElement.contains(target)) {
      this.dismiss.emit();
    }
  }

  @HostListener("document:keydown", ["$event"])
  onDocumentKeyDown(event: KeyboardEvent) {
    if (!this.open) return;
    if (event.key === "Escape") {
      this.dismiss.emit();
    }
  }
}
