import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { Router } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { CvDto } from "personal-cloud-shared";
import { DialogService } from "../../core/ui/dialog.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-my-cv-list",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./my-cv-list.component.html",
  styleUrls: ["./my-cv-list.component.css"]
})
export class MyCvListComponent implements OnInit {
  items: CvDto[] = [];
  unavailable = false;

  constructor(private api: ApiService, private router: Router, private dialog: DialogService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listCv().subscribe({
      next: (items) => (this.items = items),
      error: () => (this.unavailable = true)
    });
  }

  async create() {
    const title = await this.dialog.prompt({
      title: this.i18n.t("cv.dialog.create.title"),
      message: this.i18n.t("cv.dialog.create.message"),
      placeholder: this.i18n.t("cv.dialog.create.placeholder")
    });
    if (!title) return;
    this.api.createCv({ id: "", title, content: "", isPublic: false }).subscribe({
      next: (cv) => {
        this.items = [cv, ...this.items];
        this.router.navigate(["/cv/edit", cv.id]);
      },
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("cv.error.createFailed")
        })
    });
  }

  edit(cv: CvDto) {
    this.router.navigate(["/cv/edit", cv.id]);
  }

  toggle(cv: CvDto) {
    this.api.updateCv(cv.id, { isPublic: !cv.isPublic }).subscribe({
      next: (updated) => {
        this.items = this.items.map((item) => (item.id === cv.id ? updated : item));
      },
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("cv.error.updateFailed")
        })
    });
  }
}
