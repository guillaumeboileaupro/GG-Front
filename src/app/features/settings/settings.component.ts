import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { AccountSectionComponent } from "./sections/account-section.component";
import { ProfileSectionComponent } from "./sections/profile-section.component";
import { SecuritySectionComponent } from "./sections/security-section.component";
import { AppearanceSectionComponent } from "./sections/appearance-section.component";
import { NotificationsSectionComponent } from "./sections/notifications-section.component";
import { PrivacySectionComponent } from "./sections/privacy-section.component";
import { AdvancedSectionComponent } from "./sections/advanced-section.component";
import { LanguageSectionComponent } from "./sections/language-section.component";
import { I18nPipe } from "../../core/utils/i18n.pipe";

@Component({
  selector: "app-settings",
  standalone: true,
  imports: [
    CommonModule,
    I18nPipe,
    AccountSectionComponent,
    ProfileSectionComponent,
    SecuritySectionComponent,
    AppearanceSectionComponent,
    NotificationsSectionComponent,
    PrivacySectionComponent,
    AdvancedSectionComponent,
    LanguageSectionComponent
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
    { id: "language", labelKey: "settings.menu.language" },
    { id: "advanced", labelKey: "settings.menu.advanced" }
  ];

  activeSection = "account";

  select(id: string) {
    this.activeSection = id;
  }
}
