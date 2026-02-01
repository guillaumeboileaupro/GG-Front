import { Routes } from "@angular/router";
import { ShellComponent } from "./core/layout/shell.component";
import { LoginComponent } from "./features/auth/login.component";
import { DashboardComponent } from "./features/dashboard/dashboard.component";
import { DriveComponent } from "./features/drive/drive.component";
import { PhotosComponent } from "./features/photos/photos.component";
import { RawDevelopComponent } from "./features/photos/raw-develop/raw-develop.component";
import { AlbumsComponent } from "./features/albums/albums.component";
import { SharesComponent } from "./features/shares/shares.component";
import { ShareViewerComponent } from "./features/share-viewer/share-viewer.component";
import { CalendarComponent } from "./features/calendar/calendar.component";
import { MailComponent } from "./features/mail/mail.component";
import { MyCvListComponent } from "./features/cv/my-cv-list.component";
import { CvEditComponent } from "./features/cv/cv-edit.component";
import { PublicCvComponent } from "./features/public/public-cv.component";
import { AdminComponent } from "./features/admin/admin.component";
import { AuthGuard } from "./core/auth/auth.guard";
import { AdminGuard } from "./core/auth/admin.guard";
import { RegisterComponent } from "./features/auth/register.component";
import { ForgotPasswordComponent } from "./features/auth/forgot-password.component";
import { ResetPasswordComponent } from "./features/auth/reset-password.component";
import { GoogleCallbackComponent } from "./features/auth/google-callback.component";
import { SettingsComponent } from "./features/settings/settings.component";
import { UserComponent } from "./features/user/user.component";
import { NotesComponent } from "./features/notes/notes.component";
import { PublicNoteComponent } from "./features/notes/public-note.component";


export const routes: Routes = [
  { path: "register", component: RegisterComponent },
  { path: "login", component: LoginComponent },
  { path: "forgot-password", component: ForgotPasswordComponent },
  { path: "reset-password", component: ResetPasswordComponent },
  { path: "auth/google/callback", component: GoogleCallbackComponent },
  { path: "public/notes/:token", component: PublicNoteComponent },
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
      { path: "drive", component: DriveComponent },
      { path: "photos", component: PhotosComponent },
      { path: "photos/:id/raw", component: RawDevelopComponent },
      { path: "albums", component: AlbumsComponent },
      { path: "shares", component: SharesComponent },
      { path: "calendar", component: CalendarComponent },
      { path: "notes", component: NotesComponent },
      { path: "notes/:id", component: NotesComponent },
      { path: "mail", component: MailComponent },
      { path: "cv", component: MyCvListComponent },
      { path: "cv/edit/:id", component: CvEditComponent },
      { path: "settings", component: SettingsComponent, data: { title: "Settings" } },
      { path: "user", component: UserComponent, data: { title: "User" } },
      { path: "admin", component: AdminComponent, canActivate: [AdminGuard] },
      { path: "**", redirectTo: "accueil" }
    ]
  },
  { path: "**", redirectTo: "accueil" }
];
