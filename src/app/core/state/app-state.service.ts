import { Injectable, signal } from "@angular/core";
import { finalize } from "rxjs";
import { ApiService } from "../api/api.service";

@Injectable({ providedIn: "root" })
export class AppStateService {
  loading = signal(false);
  apiHealthy = signal(true);
  pinging = signal(false);

  constructor(private api: ApiService) {}

  setLoading(value: boolean) {
    this.loading.set(value);
  }

  pingApi() {
    this.pinging.set(true);
    this.api
      .me()
      .pipe(finalize(() => this.pinging.set(false)))
      .subscribe({
        next: () => this.apiHealthy.set(true),
        error: () => this.apiHealthy.set(false)
      });
  }
}
