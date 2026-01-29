import { CommonModule } from "@angular/common";
import { Component, HostListener, OnDestroy } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Subscription } from "rxjs";
import { DialogRequest, DialogService } from "./dialog.service";

@Component({
  selector: "ui-dialog-container",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="backdrop" *ngIf="current" (click)="cancel()">
      <div class="dialog" (click)="$event.stopPropagation()">
        <div class="title">{{ current?.title || "Confirmation" }}</div>
        <p class="message">{{ current?.message }}</p>
        <input
          *ngIf="current?.type === 'prompt'"
          type="text"
          [(ngModel)]="promptValue"
          [placeholder]="current?.placeholder || ''"
          (keydown.enter)="confirm()"
        />
        <div class="actions">
          <button class="btn ghost" (click)="cancel()">{{ current?.cancelText || "Annuler" }}</button>
          <button class="btn" (click)="confirm()">{{ current?.confirmText || "OK" }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(4, 10, 24, 0.6);
        display: grid;
        place-items: center;
        z-index: 300;
      }
      .dialog {
        width: min(420px, 90vw);
        background: #0f172a;
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
      }
      .title {
        font-weight: 700;
      }
      .message {
        margin: 0;
        color: var(--muted);
        font-size: 13px;
      }
      input {
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--text);
        font-size: 12px;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .ghost {
        border: 1px solid var(--border);
        background: var(--card);
        border-radius: 10px;
        padding: 6px 10px;
        cursor: pointer;
        font-size: 12px;
        color: var(--text);
      }
      .btn {
        border-radius: 10px;
        border: 1px solid var(--primary);
        background: linear-gradient(135deg, #3b82f6, #22d3ee);
        color: #0b1221;
        padding: 6px 12px;
        cursor: pointer;
        font-size: 12px;
      }
    `
  ]
})
export class DialogContainerComponent implements OnDestroy {
  current: DialogRequest | null = null;
  promptValue = "";
  private sub: Subscription;

  constructor(private dialog: DialogService) {
    this.sub = this.dialog.requests$.subscribe((req) => {
      this.current = req;
      this.promptValue = req.type === "prompt" ? req.defaultValue || "" : "";
    });
  }

  @HostListener("document:keydown.escape")
  onEscape() {
    if (this.current) this.cancel();
  }

  confirm() {
    if (!this.current) return;
    if (this.current.type === "confirm") {
      this.current.resolve(true);
    } else {
      const value = this.promptValue.trim();
      this.current.resolve(value ? value : null);
    }
    this.current = null;
  }

  cancel() {
    if (!this.current) return;
    if (this.current.type === "confirm") {
      this.current.resolve(false);
    } else {
      this.current.resolve(null);
    }
    this.current = null;
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }
}
