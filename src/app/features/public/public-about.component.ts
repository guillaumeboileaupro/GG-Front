import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-public-about",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./public-about.component.html",
  styleUrls: ["./public-about.component.css"]
})
export class PublicAboutComponent {
  constructor(public i18n: I18nService) {}
}
