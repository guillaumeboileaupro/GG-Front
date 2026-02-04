import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { AccountSectionComponent } from "./sections/account-section.component";
import { ProfileSectionComponent } from "./sections/profile-section.component";
import { SecuritySectionComponent } from "./sections/security-section.component";
import { AppearanceSectionComponent } from "./sections/appearance-section.component";
import { NotificationsSectionComponent } from "./sections/notifications-section.component";
import { PrivacySectionComponent } from "./sections/privacy-section.component";
import { AdvancedSectionComponent } from "./sections/advanced-section.component";
import { GoogleSectionComponent } from "./sections/google-section.component";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-settings",
  standalone: true,
  imports: [
    CommonModule,
    AccountSectionComponent,
    ProfileSectionComponent,
    SecuritySectionComponent,
    AppearanceSectionComponent,
    NotificationsSectionComponent,
    PrivacySectionComponent,
    AdvancedSectionComponent,
    GoogleSectionComponent
  ],
  templateUrl: "./settings.component.html",
  styleUrls: ["./settings.component.css"]
})
export class SettingsComponent {
  sections = [
    { id: "account", labelKey: "settings.menu.account" },
    { id: "profile", labelKey: "settings.menu.profile" },
    { id: "security", labelKey: "settings.menu.security" },
    { id: "appearance", labelKey: "settings.menu.appearance" },
    { id: "notifications", labelKey: "settings.menu.notifications" },
    { id: "privacy", labelKey: "settings.menu.privacy" },
    { id: "google", labelKey: "settings.menu.google" },
    { id: "advanced", labelKey: "settings.menu.advanced" }
  ];

  activeSection = "account";

  constructor(public i18n: I18nService) {}

  select(id: string) {
    this.activeSection = id;
  }
}
