import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { UsersAdminComponent } from "./users-admin.component";
import { GroupsAdminComponent } from "./groups-admin.component";
import { AclAdminComponent } from "./acl-admin.component";
import { I18nService } from "../../core/utils/i18n.service";
import { ApiService, AdminStatsDto } from "../../core/api/api.service";
import { CvAgentTextKey, cvAgentText } from "./cv-agent.i18n";

@Component({
  selector: "app-admin",
  standalone: true,
  imports: [CommonModule, RouterLink, UsersAdminComponent, GroupsAdminComponent, AclAdminComponent],
  templateUrl: "./admin.component.html",
  styleUrls: ["./admin.component.css"]
})
export class AdminComponent implements OnInit {
  stats: AdminStatsDto = { usersCount: 0, groupsCount: 0, rulesCount: 0 };
  loading = false;
  error = "";

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.loading = true;
    this.api.getAdminStats().subscribe({
      next: (stats) => {
        this.stats = stats;
        this.loading = false;
      },
      error: (err: Error) => {
        this.error = err.message;
        this.loading = false;
      }
    });
  }

  cvAgentText(key: CvAgentTextKey): string {
    return cvAgentText(this.i18n.getLocale(), key);
  }
}
