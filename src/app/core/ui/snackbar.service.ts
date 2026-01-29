import { Injectable } from "@angular/core";
import { Subject } from "rxjs";

export type SnackbarMessage = { text: string; variant?: "info" | "success" | "error"; duration?: number };

@Injectable({ providedIn: "root" })
export class SnackbarService {
  private queue = new Subject<SnackbarMessage>();
  messages$ = this.queue.asObservable();

  show(text: string, variant: "info" | "success" | "error" = "info", duration = 3000) {
    this.queue.next({ text, variant, duration });
  }
}
