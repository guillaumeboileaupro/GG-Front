import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { SharesApiService } from "../../core/api/shares-api.service";
import { I18nPipe } from "../../core/utils/i18n.pipe";
import { I18nService } from "../../core/utils/i18n.service";
import { NoteBlockDto, ResolveShareResponseDto } from "personal-cloud-shared";

@Component({
  selector: "app-share-viewer",
  standalone: true,
  imports: [CommonModule, I18nPipe],
  templateUrl: "./share-viewer.component.html",
  styleUrls: ["./share-viewer.component.css"]
})
export class ShareViewerComponent implements OnInit {
  loading = true;
  errorType: "invalid" | "expired" | "revoked" | "error" | null = null;
  share?: ResolveShareResponseDto;

  constructor(private route: ActivatedRoute, private api: SharesApiService, private i18n: I18nService) {}

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get("token");
    if (!token) {
      this.errorType = "invalid";
      this.loading = false;
      return;
    }

    this.api.resolvePublicShare(token).subscribe({
      next: (share) => {
        if (share.targetType !== "note_page") {
          this.errorType = "invalid";
          this.loading = false;
          return;
        }
        this.share = share;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        const status = err?.status;
        const reason = String(err?.error?.reason || err?.error?.code || err?.error?.message || "").toLowerCase();
        if (status === 404) {
          this.errorType = "invalid";
          return;
        }
        if (status === 403 || reason.includes("revok") || reason.includes("disabled")) {
          this.errorType = "revoked";
          return;
        }
        if (status === 410 || reason.includes("expir")) {
          this.errorType = "expired";
          return;
        }
        this.errorType = "error";
      }
    });
  }

  noteTitle(): string {
    const target = this.share?.target as { title?: string } | undefined;
    return target?.title || "";
  }

  noteBlocks(): NoteBlockDto[] {
    const target = this.share?.target as { blocks?: NoteBlockDto[] } | undefined;
    const blocks = target?.blocks || [];
    return [...blocks].sort((a, b) => a.order - b.order);
  }

  blockText(block: NoteBlockDto): string {
    const props = (block?.props ?? {}) as { text?: string; richText?: { text?: string }[] };
    if (props.text) return props.text;
    if (props.richText && props.richText.length) return props.richText.map((r) => r.text || "").join("");
    return "";
  }

  listNumber(block: NoteBlockDto): number {
    if (block.type !== "numbered_list") return 0;
    const blocks = this.noteBlocks();
    const index = blocks.findIndex((b) => b.id === block.id);
    if (index === -1) return 1;
    let count = 1;
    for (let i = index - 1; i >= 0; i -= 1) {
      const prev = blocks[i];
      if (prev.type !== "numbered_list" || prev.parentBlockId !== block.parentBlockId) break;
      count += 1;
    }
    return count;
  }

  errorTitle(): string {
    if (this.errorType === "expired") return this.i18n.t("notes.public.expiredTitle");
    if (this.errorType === "revoked") return this.i18n.t("notes.public.revokedTitle");
    if (this.errorType === "invalid") return this.i18n.t("notes.public.invalidTitle");
    return this.i18n.t("notes.public.errorTitle");
  }

  errorBody(): string {
    if (this.errorType === "expired") return this.i18n.t("notes.public.expiredBody");
    if (this.errorType === "revoked") return this.i18n.t("notes.public.revokedBody");
    if (this.errorType === "invalid") return this.i18n.t("notes.public.invalidBody");
    return this.i18n.t("notes.public.errorBody");
  }
}
