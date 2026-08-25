import { inject } from "@angular/core";
import { CanMatchFn, Routes } from "@angular/router";
import { AuthGuard } from "./core/auth/auth.guard";
import { AdminGuard } from "./core/auth/admin.guard";
import { AuthService } from "./core/auth/auth.service";
import { FeatureGuard } from "./core/auth/feature.guard";

const PublicCvLoggedOutOnlyMatch: CanMatchFn = () => !inject(AuthService).isAuthenticated();

export const routes: Routes = [
  {
    path: "register",
    loadComponent: () => import("./features/auth/register.component").then((m) => m.RegisterComponent)
  },
  {
    path: "login",
    loadComponent: () => import("./features/auth/login.component").then((m) => m.LoginComponent)
  },
  {
    path: "forgot-password",
    loadComponent: () => import("./features/auth/forgot-password.component").then((m) => m.ForgotPasswordComponent)
  },
  {
    path: "reset-password",
    loadComponent: () => import("./features/auth/reset-password.component").then((m) => m.ResetPasswordComponent)
  },
  {
    path: "auth/google/callback",
    loadComponent: () => import("./features/auth/google-callback.component").then((m) => m.GoogleCallbackComponent)
  },
  {
    path: "cv",
    loadComponent: () => import("./features/public/public-cv-site.component").then((m) => m.PublicCvSiteComponent),
    pathMatch: "full",
    canMatch: [PublicCvLoggedOutOnlyMatch]
  },
  {
    path: "contact",
    loadComponent: () => import("./features/public/public-contact.component").then((m) => m.PublicContactComponent),
    pathMatch: "full",
    canMatch: [PublicCvLoggedOutOnlyMatch]
  },
  {
    path: "about",
    loadComponent: () => import("./features/public/public-about.component").then((m) => m.PublicAboutComponent),
    pathMatch: "full",
    canMatch: [PublicCvLoggedOutOnlyMatch]
  },
  {
    path: "public/cv",
    loadComponent: () => import("./features/public/public-cv-site.component").then((m) => m.PublicCvSiteComponent),
    pathMatch: "full"
  },
  {
    path: "u/:username",
    loadComponent: () => import("./features/public/public-cv.component").then((m) => m.PublicCvComponent)
  },
  {
    path: "cv/:username",
    loadComponent: () => import("./features/public/public-cv.component").then((m) => m.PublicCvComponent)
  },
  {
    path: "public/cv/:id",
    loadComponent: () => import("./features/public/public-cv.component").then((m) => m.PublicCvComponent)
  },
  {
    path: "s/:token",
    loadComponent: () => import("./features/share-viewer/share-viewer.component").then((m) => m.ShareViewerComponent)
  },
  {
    path: "",
    loadComponent: () => import("./core/layout/shell.component").then((m) => m.ShellComponent),
    canActivate: [AuthGuard],
    children: [
      { path: "", pathMatch: "full", redirectTo: "accueil" },
      {
        path: "accueil",
        loadComponent: () => import("./features/dashboard/dashboard.component").then((m) => m.DashboardComponent)
      },
      { path: "home", redirectTo: "accueil", pathMatch: "full" },
      {
        path: "drive",
        loadComponent: () => import("./features/drive/drive.component").then((m) => m.DriveComponent),
        canActivate: [FeatureGuard],
        data: { feature: "drive" }
      },
      {
        path: "files",
        loadComponent: () => import("./features/files/files.component").then((m) => m.FilesComponent),
        canActivate: [FeatureGuard],
        data: { feature: "files" }
      },
      {
        path: "photos",
        loadComponent: () => import("./features/photos/photos.component").then((m) => m.PhotosComponent),
        canActivate: [FeatureGuard],
        data: { feature: "photos" }
      },
      {
        path: "media",
        loadComponent: () => import("./features/media/media.component").then((m) => m.MediaComponent),
        canActivate: [FeatureGuard],
        data: { feature: "media" }
      },
      {
        path: "photos/:id/raw",
        loadComponent: () =>
          import("./features/photos/raw-develop/raw-develop.component").then((m) => m.RawDevelopComponent),
        canActivate: [FeatureGuard],
        data: { feature: "photos" }
      },
      {
        path: "albums",
        loadComponent: () => import("./features/albums/albums.component").then((m) => m.AlbumsComponent),
        canActivate: [FeatureGuard],
        data: { feature: "albums" }
      },
      { path: "triage-images", redirectTo: "albums", pathMatch: "full" },
      {
        path: "shares",
        loadComponent: () => import("./features/shares/shares.component").then((m) => m.SharesComponent),
        canActivate: [FeatureGuard],
        data: { feature: "shares" }
      },
      {
        path: "shared",
        loadComponent: () => import("./features/shares/shares.component").then((m) => m.SharesComponent),
        canActivate: [FeatureGuard],
        data: { feature: "shares" }
      },
      {
        path: "storage/:type",
        loadComponent: () =>
          import("./features/storage/storage-explorer.component").then((m) => m.StorageExplorerComponent),
        canActivate: [FeatureGuard],
        data: { feature: "storage" }
      },
      {
        path: "storage/:type/:volumeId",
        loadComponent: () =>
          import("./features/storage/storage-explorer.component").then((m) => m.StorageExplorerComponent),
        canActivate: [FeatureGuard],
        data: { feature: "storage" }
      },
      {
        path: "calendar",
        loadComponent: () => import("./features/calendar/calendar.component").then((m) => m.CalendarComponent),
        canActivate: [FeatureGuard],
        data: { feature: "calendar" }
      },
      {
        path: "weather",
        loadComponent: () => import("./features/weather/weather-page.component").then((m) => m.WeatherPageComponent),
        canActivate: [FeatureGuard],
        data: { feature: "weather" }
      },
      {
        path: "password-manager",
        loadComponent: () =>
          import("./features/password-manager/password-manager.component").then((m) => m.PasswordManagerComponent),
        canActivate: [FeatureGuard],
        data: { feature: "passwordManager" }
      },
      {
        path: "password-vault",
        loadComponent: () =>
          import("./features/password-vault/password-vault.component").then((m) => m.PasswordVaultComponent),
        canActivate: [FeatureGuard],
        data: { feature: "passwordManager" }
      },
      { path: "passwords", redirectTo: "password-manager", pathMatch: "full" },
      {
        path: "notes",
        loadComponent: () => import("./features/notes/notes.component").then((m) => m.NotesComponent),
        canActivate: [FeatureGuard],
        data: { feature: "notes" }
      },
      {
        path: "notes/:id",
        loadComponent: () => import("./features/notes/notes.component").then((m) => m.NotesComponent),
        canActivate: [FeatureGuard],
        data: { feature: "notes" }
      },
      {
        path: "mail",
        loadComponent: () => import("./features/mail/mail.component").then((m) => m.MailComponent),
        canActivate: [FeatureGuard],
        data: { feature: "mail" }
      },
      {
        path: "contacts/table",
        loadComponent: () => import("./features/contacts/contacts.component").then((m) => m.ContactsComponent),
        canActivate: [FeatureGuard],
        data: { feature: "contacts", tableOnly: true }
      },
      {
        path: "contacts",
        loadComponent: () => import("./features/contacts/contacts.component").then((m) => m.ContactsComponent),
        canActivate: [FeatureGuard],
        data: { feature: "contacts" }
      },
      {
        path: "contact",
        loadComponent: () => import("./features/public/public-contact.component").then((m) => m.PublicContactComponent)
      },
      {
        path: "about",
        loadComponent: () => import("./features/public/public-about.component").then((m) => m.PublicAboutComponent)
      },
      {
        path: "help",
        loadComponent: () => import("./features/help/help.component").then((m) => m.HelpComponent)
      },
      {
        path: "cv",
        loadComponent: () => import("./features/cv/my-cv-list.component").then((m) => m.MyCvListComponent),
        canActivate: [FeatureGuard],
        data: { feature: "cv" }
      },
      {
        path: "app/cv",
        loadComponent: () => import("./features/cv/my-cv-list.component").then((m) => m.MyCvListComponent),
        canActivate: [FeatureGuard],
        data: { feature: "cv" }
      },
      {
        path: "cv/edit/:id",
        loadComponent: () => import("./features/cv/cv-edit.component").then((m) => m.CvEditComponent),
        canActivate: [FeatureGuard],
        data: { feature: "cv" }
      },
      {
        path: "settings",
        loadComponent: () => import("./features/settings/settings.component").then((m) => m.SettingsComponent),
        data: { title: "Settings" }
      },
      {
        path: "user",
        loadComponent: () => import("./features/user/user.component").then((m) => m.UserComponent),
        data: { title: "User" }
      },
      {
        path: "compte",
        loadComponent: () => import("./features/user/user.component").then((m) => m.UserComponent),
        data: { title: "User" }
      },
      {
        path: "monitoring",
        loadComponent: () => import("./features/monitoring/monitoring.component").then((m) => m.MonitoringComponent),
        canActivate: [FeatureGuard],
        data: { title: "Monitoring", feature: "monitoring" }
      },
      {
        path: "admin/users",
        loadComponent: () =>
          import("./features/admin/admin-users-page.component").then((m) => m.AdminUsersPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/groups",
        loadComponent: () =>
          import("./features/admin/admin-groups-page.component").then((m) => m.AdminGroupsPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/acl",
        loadComponent: () => import("./features/admin/admin-acl-page.component").then((m) => m.AdminAclPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/cv-import",
        loadComponent: () =>
          import("./features/admin/admin-cv-import-page.component").then((m) => m.AdminCvImportPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/cv-agent",
        loadComponent: () =>
          import("./features/admin/admin-cv-agent-page.component").then((m) => m.AdminCvAgentPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/cv-agent/memory-import",
        loadComponent: () =>
          import("./features/admin/admin-cv-agent-memory-import-page.component").then(
            (m) => m.AdminCvAgentMemoryImportPageComponent
          ),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/make-logs",
        loadComponent: () =>
          import("./features/admin/admin-make-logs-page.component").then((m) => m.AdminMakeLogsPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/error-logs",
        loadComponent: () =>
          import("./features/admin/admin-error-logs-page.component").then((m) => m.AdminErrorLogsPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/storage-redundancy",
        loadComponent: () =>
          import("./features/admin/admin-storage-redundancy-page.component").then(
            (m) => m.AdminStorageRedundancyPageComponent
          ),
        canActivate: [AdminGuard]
      },
      {
        path: "admin/cv-helper",
        loadComponent: () =>
          import("./features/admin/admin-cv-import-page.component").then((m) => m.AdminCvImportPageComponent),
        canActivate: [AdminGuard]
      },
      {
        path: "admin",
        loadComponent: () => import("./features/admin/admin.component").then((m) => m.AdminComponent),
        canActivate: [AdminGuard],
        pathMatch: "full"
      },
      { path: "**", redirectTo: "accueil" }
    ]
  },
  { path: "**", redirectTo: "accueil" }
];
