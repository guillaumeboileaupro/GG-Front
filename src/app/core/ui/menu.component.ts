import { CommonModule } from "@angular/common";
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild
} from "@angular/core";

@Component({
  selector: "ui-menu",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./menu.component.html",
  styles: [
    `
      .menu {
        position: fixed;
        min-width: 200px;
        max-width: min(320px, 92vw);
        border: 1px solid var(--border);
        background: var(--menu-bg, var(--card));
        color: var(--menu-text, var(--text));
        border-radius: 14px;
        box-shadow: var(--menu-shadow, var(--shadow-strong));
        padding: 8px;
        left: 0;
        top: 0;
        z-index: 2200;
        backdrop-filter: blur(6px);
      }
      .menu .material-symbols-rounded {
        color: var(--menu-icon, var(--menu-text, var(--text)));
      }
    `
  ]
})
export class MenuComponent implements OnChanges, AfterViewInit, OnDestroy {
  @ViewChild("menuEl") menuEl?: ElementRef<HTMLElement>;
  @Input() open = false;
  @Output() dismiss = new EventEmitter<void>();
  menuStyle: Record<string, string> = {};

  private rafId?: number;
  private readonly gutter = 8;

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  ngOnChanges(changes: SimpleChanges) {
    if (!changes["open"]) return;
    if (this.open) {
      this.schedulePositionUpdate();
    } else {
      this.menuStyle = {};
      this.clearPositionFrame();
    }
  }

  ngAfterViewInit() {
    if (this.open) this.schedulePositionUpdate();
  }

  ngOnDestroy() {
    this.clearPositionFrame();
  }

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

  @HostListener("window:resize")
  onWindowResize() {
    if (!this.open) return;
    this.schedulePositionUpdate();
  }

  @HostListener("window:scroll")
  onWindowScroll() {
    if (!this.open) return;
    this.schedulePositionUpdate();
  }

  private schedulePositionUpdate() {
    this.clearPositionFrame();
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = undefined;
      this.updateMenuPosition();
    });
  }

  private clearPositionFrame() {
    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
  }

  private updateMenuPosition() {
    const menu = this.menuEl?.nativeElement;
    if (!menu) return;
    const hostRect = this.host.nativeElement.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();

    let left = Math.round(hostRect.right - menuRect.width);
    let top = Math.round(hostRect.bottom + 6);

    if (left < this.gutter) left = this.gutter;
    if (left + menuRect.width > window.innerWidth - this.gutter) {
      left = Math.max(this.gutter, Math.round(window.innerWidth - menuRect.width - this.gutter));
    }
    if (top + menuRect.height > window.innerHeight - this.gutter) {
      top = Math.max(this.gutter, Math.round(hostRect.top - menuRect.height - 6));
    }
    if (top < this.gutter) top = this.gutter;

    this.menuStyle = {
      left: `${left}px`,
      top: `${top}px`,
      maxWidth: `min(320px, calc(100vw - ${this.gutter * 2}px))`
    };
  }
}
