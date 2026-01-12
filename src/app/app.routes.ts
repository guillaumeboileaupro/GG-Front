import { Routes } from "@angular/router";
import { ShellComponent } from "./core/layout/shell.component";
import { LoginComponent } from "./features/auth/login.component";
import { DashboardComponent } from "./features/dashboard/dashboard.component";
import { DriveComponent } from "./features/drive/drive.component";
import { PhotosComponent } from "./features/photos/photos.component";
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

export const routes: Routes = [
  { path: "login", component: LoginComponent },
  { path: "public/cv/:id", component: PublicCvComponent },
  { path: "s/:token", component: ShareViewerComponent },
  {
    path: "",
    component: ShellComponent,
    canActivate: [AuthGuard],
    children: [
      { path: "", pathMatch: "full", redirectTo: "dashboard" },
      { path: "dashboard", component: DashboardComponent },
      { path: "drive", component: DriveComponent },
      { path: "photos", component: PhotosComponent },
      { path: "albums", component: AlbumsComponent },
      { path: "shares", component: SharesComponent },
      { path: "calendar", component: CalendarComponent },
      { path: "mail", component: MailComponent },
      { path: "cv", component: MyCvListComponent },
      { path: "cv/edit/:id", component: CvEditComponent },
      { path: "admin", component: AdminComponent, canActivate: [AdminGuard] },
      { path: "**", redirectTo: "dashboard" }
    ]
  },
  { path: "**", redirectTo: "dashboard" }
];
