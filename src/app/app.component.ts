import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { AuthService } from "./core/auth/auth.service";
import { SettingsService } from "./features/settings/services/settings.service";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet></router-outlet>`
})
export class AppComponent {
  constructor(private auth: AuthService, private settings: SettingsService) {
    this.auth.initFromStorage();
    void this.settings;
  }
}
