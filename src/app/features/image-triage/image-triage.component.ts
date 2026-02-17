import { CommonModule } from "@angular/common";
import { Component, HostListener, OnDestroy, OnInit } from "@angular/core";
import { Subscription } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AiLabelsService, MockAiLabelsService } from "./ai-labels.service";
import { Decision, ImageItem } from "./image-triage.types";
import { ImageTriageStoreService } from "./image-triage.store.service";

@Component({
  selector: "app-image-triage",
  standalone: true,
  imports: [CommonModule],
  providers: [{ provide: AiLabelsService, useExisting: MockAiLabelsService }],
  templateUrl: "./image-triage.component.html",
  styleUrls: ["./image-triage.component.css"]
})
export class ImageTriageComponent implements OnInit, OnDestroy {
  readonly swipeThresholdPx = 120;

  loading = false;
  loadingError = "";

  showTrashList = false;
  showHistory = true;

  activeLabels: string[] = [];

  private labelsSub?: Subscription;
  private reviewTrashSnapshot: ImageItem[] = [];
  private reviewTrashIndex = 0;

  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private dragging = false;
  private animating = false;
  dragX = 0;
  dragY = 0;
  animatedDecision: Decision | null = null;

  constructor(
    public triage: ImageTriageStoreService,
    private aiLabels: AiLabelsService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.reloadTrashDeck();
  }

  ngOnDestroy(): void {
    this.labelsSub?.unsubscribe();
  }

  get total() {
    return this.reviewTrashSnapshot.length;
  }

  get currentPosition() {
    if (!this.total) return 0;
    return Math.min(this.reviewTrashIndex + 1, this.total);
  }

  get activeItem() {
    return this.reviewTrashSnapshot[this.reviewTrashIndex] || null;
  }

  get done() {
    return this.reviewTrashIndex >= this.reviewTrashSnapshot.length && this.reviewTrashSnapshot.length > 0;
  }

  get hasTrashToReview() {
    return this.reviewTrashSnapshot.length > 0;
  }

  get keepOverlayOpacity() {
    const value = Math.max(0, this.dragX) / this.swipeThresholdPx;
    if (this.animatedDecision === "KEEP") return 1;
    return Math.min(1, value);
  }

  get trashOverlayOpacity() {
    const value = Math.max(0, -this.dragX) / this.swipeThresholdPx;
    if (this.animatedDecision === "TRASH") return 1;
    return Math.min(1, value);
  }

  cardStyle() {
    const rotate = this.dragX * 0.04;
    return {
      transform: `translate(${this.dragX}px, ${this.dragY}px) rotate(${rotate}deg)`,
      transition: this.dragging ? "none" : "transform 180ms ease"
    };
  }

  onPointerDown(event: PointerEvent) {
    if (this.animating || !this.activeItem) return;
    this.pointerId = event.pointerId;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.dragging = true;
    this.animatedDecision = null;
  }

  onPointerMove(event: PointerEvent) {
    if (!this.dragging || this.pointerId !== event.pointerId) return;
    this.dragX = event.clientX - this.startX;
    this.dragY = (event.clientY - this.startY) * 0.25;
  }

  onPointerUp(event: PointerEvent) {
    if (!this.dragging || this.pointerId !== event.pointerId) return;
    this.dragging = false;
    this.pointerId = null;

    if (Math.abs(this.dragX) >= this.swipeThresholdPx) {
      this.triggerDecision(this.dragX > 0 ? "KEEP" : "TRASH");
      return;
    }
    this.resetCardPosition();
  }

  keepByButton() {
    this.triggerDecision("KEEP");
  }

  trashByButton() {
    this.triggerDecision("TRASH");
  }

  undo() {
    return;
  }

  clearTrash() {
    const confirmed = window.confirm(this.i18n.t("triage.confirm.clearTrash"));
    if (!confirmed) return;
    this.triage.clearTrash();
  }

  restart() {
    this.reloadTrashDeck();
    this.resetCardPosition(false);
    this.refreshActiveLabels();
  }

  reloadTrashDeck() {
    this.reviewTrashSnapshot = [...this.triage.trashedItems()];
    this.reviewTrashIndex = 0;
    this.resetCardPosition(false);
    this.refreshActiveLabels();
  }

  exportJson() {
    const payload = this.triage.exportPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `image-triage-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  formatTs(ts: string) {
    try {
      return new Date(ts).toLocaleString();
    } catch {
      return ts;
    }
  }

  @HostListener("document:keydown", ["$event"])
  onKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    if (target?.isContentEditable) return;

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      this.undo();
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      this.keepByButton();
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.trashByButton();
    }
  }

  private triggerDecision(decision: Decision) {
    if (this.animating || !this.activeItem) return;

    this.animating = true;
    this.animatedDecision = decision;
    this.dragX = decision === "KEEP" ? window.innerWidth * 0.75 : -window.innerWidth * 0.75;
    this.dragY = 12;

    window.setTimeout(() => {
      const current = this.activeItem;
      if (current) {
        if (decision === "KEEP") {
          this.triage.restoreFromTrash(current.id);
        } else {
          this.triage.keepInTrash(current.id);
        }
      }
      this.reviewTrashIndex += 1;
      this.resetCardPosition(false);
      this.animating = false;
      this.animatedDecision = null;
      this.refreshActiveLabels();
    }, 170);
  }

  private resetCardPosition(withTransition = true) {
    this.dragX = 0;
    this.dragY = 0;
    if (!withTransition) {
      this.dragging = false;
    }
  }

  private refreshActiveLabels() {
    this.labelsSub?.unsubscribe();
    const current = this.activeItem;
    if (!current) {
      this.activeLabels = [];
      return;
    }
    this.labelsSub = this.aiLabels.getLabels(current).subscribe({
      next: (labels) => {
        this.activeLabels = labels || [];
      },
      error: () => {
        this.activeLabels = [];
      }
    });
  }
}
