import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SettingsService } from "./features/settings/services/settings.service";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html',})
export class AppComponent {
  constructor(private settings: SettingsService) {
    void this.settings;
  }
}
