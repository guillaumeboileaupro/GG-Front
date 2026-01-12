import { CommonModule } from "@angular/common";
import { Component, computed, signal } from "@angular/core";
import { Router } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { AppStateService } from "../state/app-state.service";

@Component({
  selector: "topbar",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./topbar.component.html",
  styleUrls: ["./topbar.component.css"]
})
export class TopbarComponent {
  user = computed(() => this.auth.user());
  apiHealthy = this.appState.apiHealthy;
  pinging = this.appState.pinging;

  constructor(private auth: AuthService, private appState: AppStateService, private router: Router) {}

  logout() {
    this.auth.logout();
    this.router.navigateByUrl("/login");
  }

  pingApi() {
    this.appState.pingApi();
  }
}
