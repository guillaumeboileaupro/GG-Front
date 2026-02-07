import { Component, OnDestroy } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SidebarComponent } from "./sidebar.component";
import { TopbarComponent } from "./topbar.component";
import { LayoutService } from "./layout.service";
import { SnackbarContainerComponent } from "../ui/snackbar-container.component";
import { DialogContainerComponent } from "../ui/dialog-container.component";
import { SettingsService } from "../../features/settings/services/settings.service";
import { I18nService } from "../utils/i18n.service";
import { Subscription } from "rxjs";

@Component({
  selector: "app-shell",
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, TopbarComponent, SnackbarContainerComponent, DialogContainerComponent],
  templateUrl: './shell.component.html',
  styleUrls: ["./shell.component.css"]
})
export class ShellComponent implements OnDestroy {
  sidebarOpen = this.layout.sidebarOpen;
  currentLang = this.settings.snapshot.advanced.language === "en" ? "en" : "fr";
  currentTheme = this.settings.snapshot.theme;
  private sub: Subscription;

  constructor(private layout: LayoutService, private settings: SettingsService, public i18n: I18nService) {
    this.sub = this.settings.state$.subscribe((state) => {
      this.currentLang = state.advanced.language === "en" ? "en" : "fr";
      this.currentTheme = state.theme;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  setLang(lang: "fr" | "en") {
    this.settings.setLanguage(lang);
  }

  setTheme(mode: "light" | "dark") {
    this.settings.setTheme(mode);
  }

  isThemeActive(mode: "light" | "dark") {
    if (this.currentTheme === "system") {
      return document.documentElement.dataset["theme"] === mode;
    }
    return this.currentTheme === mode;
  }
}
