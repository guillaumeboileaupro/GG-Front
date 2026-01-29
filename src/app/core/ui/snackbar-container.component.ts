import { CommonModule } from "@angular/common";
import { Component, OnDestroy } from "@angular/core";
import { Subscription, timer } from "rxjs";
import { SnackbarMessage, SnackbarService } from "./snackbar.service";

@Component({
  selector: "ui-snackbar-container",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="snackbar" *ngFor="let msg of messages">
      <span class="text">{{ msg.text }}</span>
    </div>
  `,
  styles: [
    `
      :host {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        gap: 8px;
        z-index: 200;
      }
      .snackbar {
        min-width: 240px;
        padding: 10px 14px;
        border-radius: 10px;
        background: #0f172a;
        color: #e5e7eb;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
        border: 1px solid #1f2937;
      }
    `
  ]
})
export class SnackbarContainerComponent implements OnDestroy {
  messages: SnackbarMessage[] = [];
  sub: Subscription;

  constructor(private snack: SnackbarService) {
    this.sub = this.snack.messages$.subscribe((msg) => {
      this.messages = [...this.messages, msg];
      timer(msg.duration || 3000).subscribe(() => {
        this.messages = this.messages.slice(1);
      });
    });
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }
}
