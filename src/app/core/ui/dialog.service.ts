import { Injectable } from "@angular/core";
import { Subject } from "rxjs";

type ConfirmRequest = {
  type: "confirm";
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  resolve: (value: boolean) => void;
};

type PromptRequest = {
  type: "prompt";
  title?: string;
  message: string;
  placeholder?: string;
  defaultValue?: string;
  confirmText?: string;
  cancelText?: string;
  resolve: (value: string | null) => void;
};

export type DialogRequest = ConfirmRequest | PromptRequest;

@Injectable({ providedIn: "root" })
export class DialogService {
  private requests = new Subject<DialogRequest>();
  requests$ = this.requests.asObservable();

  confirm(opts: Omit<ConfirmRequest, "type" | "resolve">): Promise<boolean> {
    return new Promise((resolve) => {
      this.requests.next({ type: "confirm", ...opts, resolve });
    });
  }

  prompt(opts: Omit<PromptRequest, "type" | "resolve">): Promise<string | null> {
    return new Promise((resolve) => {
      this.requests.next({ type: "prompt", ...opts, resolve });
    });
  }
}
