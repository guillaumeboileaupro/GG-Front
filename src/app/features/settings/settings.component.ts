import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { AccountSectionComponent } from "./sections/account-section.component";
import { ProfileSectionComponent } from "./sections/profile-section.component";
import { SecuritySectionComponent } from "./sections/security-section.component";
import { AppearanceSectionComponent } from "./sections/appearance-section.component";
import { NotificationsSectionComponent } from "./sections/notifications-section.component";
import { PrivacySectionComponent } from "./sections/privacy-section.component";
import { AdvancedSectionComponent } from "./sections/advanced-section.component";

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
    AdvancedSectionComponent
  ],
  templateUrl: "./settings.component.html",
  styleUrls: ["./settings.component.css"]
})
export class SettingsComponent {
  sections = [
    { id: "account", label: "Compte" },
    { id: "profile", label: "Profil" },
    { id: "security", label: "Securite" },
    { id: "appearance", label: "Apparence" },
    { id: "notifications", label: "Notifications" },
    { id: "privacy", label: "Confidentialite" },
    { id: "advanced", label: "Avance" }
  ];

  activeSection = "account";

  select(id: string) {
    this.activeSection = id;
  }
}
