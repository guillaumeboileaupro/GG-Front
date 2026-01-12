import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { UsersAdminComponent } from "./users-admin.component";
import { GroupsAdminComponent } from "./groups-admin.component";
import { AclAdminComponent } from "./acl-admin.component";

@Component({
  selector: "app-admin",
  standalone: true,
  imports: [CommonModule, UsersAdminComponent, GroupsAdminComponent, AclAdminComponent],
  templateUrl: "./admin.component.html",
  styleUrls: ["./admin.component.css"]
})
export class AdminComponent {}
