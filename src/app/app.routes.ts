import { inject } from "@angular/core";
import { CanMatchFn, Routes } from "@angular/router";
import { ShellComponent } from "./core/layout/shell.component";
import { LoginComponent } from "./features/auth/login.component";
import { DashboardComponent } from "./features/dashboard/dashboard.component";
import { DriveComponent } from "./features/drive/drive.component";
import { PhotosComponent } from "./features/photos/photos.component";
import { RawDevelopComponent } from "./features/photos/raw-develop/raw-develop.component";
import { AlbumsComponent } from "./features/albums/albums.component";
import { ShareViewerComponent } from "./features/share-viewer/share-viewer.component";
import { SharesComponent } from "./features/shares/shares.component";
import { CalendarComponent } from "./features/calendar/calendar.component";
import { MailComponent } from "./features/mail/mail.component";
import { MyCvListComponent } from "./features/cv/my-cv-list.component";
import { CvEditComponent } from "./features/cv/cv-edit.component";
import { PublicCvComponent } from "./features/public/public-cv.component";
import { PublicCvSiteComponent } from "./features/public/public-cv-site.component";
import { PublicContactComponent } from "./features/public/public-contact.component";
import { PublicAboutComponent } from "./features/public/public-about.component";
import { AdminComponent } from "./features/admin/admin.component";
import { AdminUsersPageComponent } from "./features/admin/admin-users-page.component";
import { AdminGroupsPageComponent } from "./features/admin/admin-groups-page.component";
import { AdminAclPageComponent } from "./features/admin/admin-acl-page.component";
import { AdminCvImportPageComponent } from "./features/admin/admin-cv-import-page.component";
import { AdminCvAgentPageComponent } from "./features/admin/admin-cv-agent-page.component";
import { AdminCvAgentMemoryImportPageComponent } from "./features/admin/admin-cv-agent-memory-import-page.component";
import { AdminMakeLogsPageComponent } from "./features/admin/admin-make-logs-page.component";
import { AdminErrorLogsPageComponent } from "./features/admin/admin-error-logs-page.component";
import { AdminStorageRedundancyPageComponent } from "./features/admin/admin-storage-redundancy-page.component";
import { AuthGuard } from "./core/auth/auth.guard";
import { AdminGuard } from "./core/auth/admin.guard";
import { AuthService } from "./core/auth/auth.service";
import { FeatureGuard } from "./core/auth/feature.guard";
import { RegisterComponent } from "./features/auth/register.component";
import { ForgotPasswordComponent } from "./features/auth/forgot-password.component";
import { ResetPasswordComponent } from "./features/auth/reset-password.component";
import { GoogleCallbackComponent } from "./features/auth/google-callback.component";
import { SettingsComponent } from "./features/settings/settings.component";
import { UserComponent } from "./features/user/user.component";
import { NotesComponent } from "./features/notes/notes.component";
import { MonitoringComponent } from "./features/monitoring/monitoring.component";
import { StorageExplorerComponent } from "./features/storage/storage-explorer.component";
import { FilesComponent } from "./features/files/files.component";
import { ContactsComponent } from "./features/contacts/contacts.component";
import { HelpComponent } from "./features/help/help.component";
import { WeatherPageComponent } from "./features/weather/weather-page.component";
import { MediaComponent } from "./features/media/media.component";
import { PasswordManagerComponent } from "./features/password-manager/password-manager.component";
import { PasswordVaultComponent } from "./features/password-vault/password-vault.component";

const PublicCvLoggedOutOnlyMatch: CanMatchFn = () => !inject(AuthService).isAuthenticated();

export const routes: Routes = [
  { path: "register", component: RegisterComponent },
  { path: "login", component: LoginComponent },
  { path: "forgot-password", component: ForgotPasswordComponent },
  { path: "reset-password", component: ResetPasswordComponent },
  { path: "auth/google/callback", component: GoogleCallbackComponent },
  { path: "cv", component: PublicCvSiteComponent, pathMatch: "full", canMatch: [PublicCvLoggedOutOnlyMatch] },
  { path: "contact", component: PublicContactComponent, pathMatch: "full", canMatch: [PublicCvLoggedOutOnlyMatch] },
  { path: "about", component: PublicAboutComponent, pathMatch: "full", canMatch: [PublicCvLoggedOutOnlyMatch] },
  { path: "public/cv", component: PublicCvSiteComponent, pathMatch: "full" },
  { path: "u/:username", component: PublicCvComponent },
  { path: "cv/:username", component: PublicCvComponent },
  { path: "public/cv/:id", component: PublicCvComponent },
  { path: "s/:token", component: ShareViewerComponent },
  {
    path: "",
    component: ShellComponent,
    canActivate: [AuthGuard],
    children: [
      { path: "", pathMatch: "full", redirectTo: "accueil" },
      { path: "accueil", component: DashboardComponent },
      { path: "home", redirectTo: "accueil", pathMatch: "full" },
      { path: "drive", component: DriveComponent, canActivate: [FeatureGuard], data: { feature: "drive" } },
      { path: "files", component: FilesComponent, canActivate: [FeatureGuard], data: { feature: "files" } },
      { path: "photos", component: PhotosComponent, canActivate: [FeatureGuard], data: { feature: "photos" } },
      { path: "media", component: MediaComponent, canActivate: [FeatureGuard], data: { feature: "media" } },
      { path: "photos/:id/raw", component: RawDevelopComponent, canActivate: [FeatureGuard], data: { feature: "photos" } },
      { path: "albums", component: AlbumsComponent, canActivate: [FeatureGuard], data: { feature: "albums" } },
      { path: "triage-images", redirectTo: "albums", pathMatch: "full" },
      { path: "shares", component: SharesComponent, canActivate: [FeatureGuard], data: { feature: "shares" } },
      { path: "shared", component: SharesComponent, canActivate: [FeatureGuard], data: { feature: "shares" } },
      { path: "storage/:type", component: StorageExplorerComponent, canActivate: [FeatureGuard], data: { feature: "storage" } },
      { path: "storage/:type/:volumeId", component: StorageExplorerComponent, canActivate: [FeatureGuard], data: { feature: "storage" } },
      { path: "calendar", component: CalendarComponent, canActivate: [FeatureGuard], data: { feature: "calendar" } },
      { path: "weather", component: WeatherPageComponent, canActivate: [FeatureGuard], data: { feature: "weather" } },
      { path: "password-manager", component: PasswordManagerComponent, canActivate: [FeatureGuard], data: { feature: "passwordManager" } },
      { path: "password-vault", component: PasswordVaultComponent, canActivate: [FeatureGuard], data: { feature: "passwordManager" } },
      { path: "passwords", redirectTo: "password-manager", pathMatch: "full" },
      { path: "notes", component: NotesComponent, canActivate: [FeatureGuard], data: { feature: "notes" } },
      { path: "notes/:id", component: NotesComponent, canActivate: [FeatureGuard], data: { feature: "notes" } },
      { path: "mail", component: MailComponent, canActivate: [FeatureGuard], data: { feature: "mail" } },
      { path: "contacts/table", component: ContactsComponent, canActivate: [FeatureGuard], data: { feature: "contacts", tableOnly: true } },
      { path: "contacts", component: ContactsComponent, canActivate: [FeatureGuard], data: { feature: "contacts" } },
      { path: "contact", component: PublicContactComponent },
      { path: "about", component: PublicAboutComponent },
      { path: "help", component: HelpComponent },
      { path: "cv", component: MyCvListComponent, canActivate: [FeatureGuard], data: { feature: "cv" } },
      { path: "app/cv", component: MyCvListComponent, canActivate: [FeatureGuard], data: { feature: "cv" } },
      { path: "cv/edit/:id", component: CvEditComponent, canActivate: [FeatureGuard], data: { feature: "cv" } },
      { path: "settings", component: SettingsComponent, data: { title: "Settings" } },
      { path: "user", component: UserComponent, data: { title: "User" } },
      { path: "compte", component: UserComponent, data: { title: "User" } },
      { path: "monitoring", component: MonitoringComponent, canActivate: [FeatureGuard], data: { title: "Monitoring", feature: "monitoring" } },
      { path: "admin/users", component: AdminUsersPageComponent, canActivate: [AdminGuard] },
      { path: "admin/groups", component: AdminGroupsPageComponent, canActivate: [AdminGuard] },
      { path: "admin/acl", component: AdminAclPageComponent, canActivate: [AdminGuard] },
      { path: "admin/cv-import", component: AdminCvImportPageComponent, canActivate: [AdminGuard] },
      { path: "admin/cv-agent", component: AdminCvAgentPageComponent, canActivate: [AdminGuard] },
      { path: "admin/cv-agent/memory-import", component: AdminCvAgentMemoryImportPageComponent, canActivate: [AdminGuard] },
      { path: "admin/make-logs", component: AdminMakeLogsPageComponent, canActivate: [AdminGuard] },
      { path: "admin/error-logs", component: AdminErrorLogsPageComponent, canActivate: [AdminGuard] },
      { path: "admin/storage-redundancy", component: AdminStorageRedundancyPageComponent, canActivate: [AdminGuard] },
      { path: "admin/cv-helper", component: AdminCvImportPageComponent, canActivate: [AdminGuard] },
      { path: "admin", component: AdminComponent, canActivate: [AdminGuard], pathMatch: "full" },
      { path: "**", redirectTo: "accueil" }
    ]
  },
  { path: "**", redirectTo: "accueil" }
];
