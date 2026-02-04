import { CommonModule } from "@angular/common";
import { Component, OnDestroy } from "@angular/core";
import { Subscription, timer } from "rxjs";
import { SnackbarMessage, SnackbarService } from "./snackbar.service";

@Component({
  selector: "ui-snackbar-container",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './snackbar-container.component.html',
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
        background: var(--surface);
        color: var(--text);
        box-shadow: var(--shadow);
        border: 1px solid var(--border);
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
