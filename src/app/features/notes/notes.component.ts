import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit, AfterViewInit, ViewChildren, QueryList, ElementRef, HostListener } from "@angular/core";
import { MatIconModule } from "@angular/material/icon";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import {
  CreateNoteBlockRequestDto,
  NoteBlockDto,
  NoteBlockType,
  NotePageDto,
  NotePageListResponseDto,
  NotePageState,
  ReorderBlocksRequestDto
} from "personal-cloud-shared";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { NotesApiService } from "./notes-api.service";
import { NotesStateService, SaveStatus } from "./notes-state.service";
import { I18nService } from "../../core/utils/i18n.service";
import { I18nPipe } from "../../core/utils/i18n.pipe";
import { SharePanelComponent } from "../../core/ui/share-panel.component";

@Component({
  selector: "app-notes",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule, I18nPipe, SharePanelComponent],
  templateUrl: "./notes.component.html",
  styleUrls: ["./notes.component.css"]
})
export class NotesComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChildren("blockEditor") blockEditors!: QueryList<ElementRef<HTMLElement>>;

  pages: NotePageDto[] = [];
  blocks: NoteBlockDto[] = [];
  selectedPage: NotePageDto | null = null;
  loadingList = false;
  loadingPage = false;
  errorMessage = "";
  searchQuery = "";
  searchResults: { pages: { pageId: string; title: string }[]; blocks: { pageId: string; snippet: string }[] } | null =
    null;
  savingState: SaveStatus = "idle";
  slashIndex: number | null = null;
  draggingId: string | null = null;
  shareOpen = false;

  state: NotePageState = "active";
  pageSize = 200;

  private subs = new Subscription();
  private treeMap = new Map<string | null, NotePageDto[]>();
  private pendingFocusId: string | null = null;
  private pinnedIds = new Set<string>();

  readonly blockTypes: { labelKey: string; type: NoteBlockType }[] = [
    { labelKey: "notes.block.text", type: "paragraph" },
    { labelKey: "notes.block.h1", type: "heading1" },
    { labelKey: "notes.block.h2", type: "heading2" },
    { labelKey: "notes.block.todo", type: "todo" },
    { labelKey: "notes.block.bullet", type: "bulleted_list" },
    { labelKey: "notes.block.number", type: "numbered_list" },
    { labelKey: "notes.block.quote", type: "quote" },
    { labelKey: "notes.block.code", type: "code" },
    { labelKey: "notes.block.divider", type: "divider" }
  ];

  constructor(
    private api: NotesApiService,
    private stateService: NotesStateService,
    private route: ActivatedRoute,
    private router: Router,
    private snack: SnackbarService,
    private i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadPinned();
    this.subs.add(
      this.route.queryParamMap.subscribe((params) => {
        const state = (params.get("state") as NotePageState | null) || "active";
        this.state = state;
        this.stateService.setView({ state: this.state, sort: "updatedAt" });
        this.loadPages();
      })
    );

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        const id = params.get("id");
        if (id) {
          this.openPage(id);
        }
      })
    );

    this.subs.add(
      this.stateService.saveState$.subscribe((state) => {
        this.savingState = state;
      })
    );

    this.loadPages();
  }

  ngAfterViewInit(): void {
    this.subs.add(
      this.blockEditors.changes.subscribe(() => {
        this.focusPending();
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  @HostListener("window:keydown", ["$event"])
  handleGlobalKeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      this.stateService.flushNow();
    }
  }

  setState(state: NotePageState) {
    this.state = state;
    this.router.navigate(["/notes"], { queryParams: { state } });
  }

  loadPages() {
    this.loadingList = true;
    this.api
      .listPages({
        state: this.state,
        q: this.searchQuery || undefined,
        page: 1,
        pageSize: this.pageSize
      })
      .subscribe({
        next: (resp: NotePageListResponseDto) => {
          this.pages = resp.items;
          this.rebuildTree();
          this.loadingList = false;
        },
        error: () => {
          this.loadingList = false;
          this.errorMessage = this.i18n.t("notes.notice.loadFailed");
        }
      });

    if (this.searchQuery.trim().length > 1) {
      this.api.search(this.searchQuery.trim()).subscribe({
        next: (res) => (this.searchResults = res),
        error: () => (this.searchResults = null)
      });
    } else {
      this.searchResults = null;
    }
  }

  createPage(parentId?: string | null) {
    this.api.createPage({ parentId: parentId || undefined }).subscribe({
      next: (page) => {
        this.pages = [page, ...this.pages];
        this.rebuildTree();
        this.openPage(page.id);
      },
      error: () => this.snack.show(this.i18n.t("notes.notice.pageCreateFailed"), "error")
    });
  }

  openPage(id: string) {
    this.loadingPage = true;
    this.api.getPage(id).subscribe({
      next: (page) => {
        this.selectedPage = page;
        this.slashIndex = null;
        this.shareOpen = false;
        this.stateService.selectPage(page.id);
        this.loadBlocks(page.id);
      },
      error: () => {
        this.loadingPage = false;
        this.snack.show(this.i18n.t("notes.notice.pageNotFound"), "error");
      }
    });
  }

  loadBlocks(pageId: string) {
    this.api.listBlocks(pageId).subscribe({
      next: (blocks) => {
        this.blocks = blocks.sort((a, b) => a.order - b.order);
        this.slashIndex = null;
        this.shareOpen = false;
        if (this.blocks.length === 0) {
          this.addBlock("paragraph");
        }
        this.loadingPage = false;
      },
      error: () => {
        this.loadingPage = false;
        this.snack.show(this.i18n.t("notes.notice.blocksFailed"), "error");
      }
    });
  }

  updateTitle(value: string) {
    if (!this.selectedPage) return;
    this.selectedPage.title = value;
    this.stateService.queuePagePatch(this.selectedPage.id, { title: value });
  }

  textareaValue(event: Event): string {
    const target = event.target as HTMLTextAreaElement | null;
    return target?.value ?? "";
  }

  inputValue(event: Event): string {
    const target = event.target as HTMLInputElement | null;
    return target?.value ?? "";
  }

  toggleFavorite() {
    if (!this.selectedPage) return;
    this.selectedPage.isFavorite = !this.selectedPage.isFavorite;
    this.stateService.queuePagePatch(this.selectedPage.id, { isFavorite: this.selectedPage.isFavorite });
  }

  togglePin() {
    if (!this.selectedPage) return;
    if (this.pinnedIds.has(this.selectedPage.id)) {
      this.pinnedIds.delete(this.selectedPage.id);
    } else {
      this.pinnedIds.add(this.selectedPage.id);
    }
    this.persistPinned();
  }

  isPinned(page: NotePageDto | null): boolean {
    if (!page) return false;
    return this.pinnedIds.has(page.id);
  }

  archivePage() {
    if (!this.selectedPage) return;
    this.selectedPage.isArchived = true;
    this.stateService.queuePagePatch(this.selectedPage.id, { isArchived: true });
  }

  deletePage() {
    if (!this.selectedPage) return;
    this.api.softDeletePage(this.selectedPage.id).subscribe({
      next: () => {
        this.snack.show(this.i18n.t("notes.notice.pageDeleted"), "success");
        this.selectedPage = null;
        this.loadPages();
      },
      error: () => this.snack.show(this.i18n.t("notes.notice.pageDeleteFailed"), "error")
    });
  }

  restorePage(page: NotePageDto) {
    this.api.restorePage(page.id).subscribe({
      next: () => this.loadPages(),
      error: () => this.snack.show(this.i18n.t("notes.notice.pageRestoreFailed"), "error")
    });
  }

  addBlock(type: NoteBlockType, afterId?: string | null, parentBlockId?: string | null) {
    if (!this.selectedPage) return;
    const order = this.computeNextOrder(afterId);
    const payload: CreateNoteBlockRequestDto = { type, order, props: this.defaultProps(type), parentBlockId: parentBlockId || null };
    this.api.createBlock(this.selectedPage.id, payload).subscribe({
      next: (block) => {
        this.blocks = [...this.blocks, block].sort((a, b) => a.order - b.order);
        this.pendingFocusId = block.id;
      },
      error: () => this.snack.show(this.i18n.t("notes.notice.blockCreateFailed"), "error")
    });
  }

  defaultProps(type: NoteBlockType): Record<string, unknown> {
    if (type === "todo") return { richText: [{ text: "" }], checked: false };
    if (type === "code") return { text: "", language: "plain" };
    if (type === "divider") return {};
    return { richText: [{ text: "" }] };
  }

  computeNextOrder(afterId?: string | null) {
    if (!afterId) return Date.now();
    const index = this.blocks.findIndex((b) => b.id === afterId);
    if (index === -1 || index === this.blocks.length - 1) return Date.now();
    const current = this.blocks[index];
    const next = this.blocks[index + 1];
    return (current.order + next.order) / 2;
  }

  updateBlockText(block: NoteBlockDto, value: string) {
    const props = { ...(block.props || {}) };
    if (block.type === "code") {
      props["text"] = value;
    } else {
      props["richText"] = [{ text: value }];
    }
    block.props = props;
    this.stateService.queueBlockPatch(block.id, { props });
    if (this.selectedPage) {
      const matches = value.match(/\[\[([a-f0-9]{24})\]\]/gi) || [];
      matches.forEach((m) => {
        const id = m.replace(/\[|\]/g, "");
        this.api.createLink({ fromPageId: this.selectedPage!.id, toPageId: id }).subscribe();
      });
    }
  }

  toggleTodo(block: NoteBlockDto) {
    const props = { ...(block.props || {}) };
    props["checked"] = !props["checked"];
    block.props = props;
    this.stateService.queueBlockPatch(block.id, { props });
  }

  handleKeydown(event: KeyboardEvent, block: NoteBlockDto) {
    const index = this.blocks.findIndex((b) => b.id === block.id);
    if (event.key === "/" && this.getText(block).length === 0) {
      event.preventDefault();
      this.slashIndex = index;
      return;
    }

    if (event.key === "Escape" && this.slashIndex !== null) {
      this.slashIndex = null;
      return;
    }

    if (event.key === "Enter" && this.slashIndex === index) {
      event.preventDefault();
      this.applySlash("paragraph");
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      this.addBlock("paragraph", block.id, block.parentBlockId || null);
      return;
    }

    if (event.key === "Backspace" && this.getText(block).length === 0 && this.blocks.length > 1) {
      event.preventDefault();
      this.deleteBlock(block, true);
      return;
    }

    if (event.key === "Tab") {
      if (!this.isListBlock(block)) return;
      event.preventDefault();
      if (event.shiftKey) {
        if (block.parentBlockId) {
          block.parentBlockId = null;
          this.stateService.queueBlockPatch(block.id, { parentBlockId: null });
        }
        return;
      }
      const prev = this.blocks[index - 1];
      if (prev) {
        block.parentBlockId = prev.id;
        this.stateService.queueBlockPatch(block.id, { parentBlockId: prev.id });
      }
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const target = event.target as HTMLTextAreaElement | HTMLInputElement | HTMLElement;
      const value = "value" in target ? String(target.value || "") : "";
      const caret = "selectionStart" in target ? (target.selectionStart ?? 0) : 0;
      const atStart = caret === 0;
      const atEnd = caret === value.length;

      if (event.key === "ArrowUp" && atStart) {
        event.preventDefault();
        this.focusBlockByIndex(index - 1);
      }
      if (event.key === "ArrowDown" && atEnd) {
        event.preventDefault();
        this.focusBlockByIndex(index + 1);
      }
    }
  }

  getText(block: NoteBlockDto) {
    if (block.type === "code") return (block.props?.["text"] as string) || "";
    const rich = (block.props?.["richText"] as { text: string }[] | undefined) || [];
    return rich.map((t) => t.text).join("");
  }

  applySlash(type: NoteBlockType) {
    if (this.slashIndex === null) return;
    const block = this.blocks[this.slashIndex];
    if (!block) return;
    block.type = type;
    const props = this.defaultProps(type);
    block.props = props;
    this.stateService.queueBlockPatch(block.id, { type, props });
    this.slashIndex = null;
    this.pendingFocusId = block.id;
  }

  deleteBlock(block: NoteBlockDto, focusPrevious?: boolean) {
    const index = this.blocks.findIndex((b) => b.id === block.id);
    this.blocks = this.blocks.filter((b) => b.id !== block.id);
    if (focusPrevious) {
      this.focusBlockByIndex(index - 1);
    }
    this.api.deleteBlock(block.id).subscribe({
      error: () => this.snack.show(this.i18n.t("notes.notice.blockDeleteFailed"), "error")
    });
  }

  onDragStart(block: NoteBlockDto) {
    this.draggingId = block.id;
  }

  onDrop(target: NoteBlockDto) {
    if (!this.draggingId || !this.selectedPage) return;
    const draggedIndex = this.blocks.findIndex((b) => b.id === this.draggingId);
    const targetIndex = this.blocks.findIndex((b) => b.id === target.id);
    if (draggedIndex === -1 || targetIndex === -1) return;
    const reordered = [...this.blocks];
    const [dragged] = reordered.splice(draggedIndex, 1);
    reordered.splice(targetIndex, 0, dragged);
    this.blocks = reordered.map((b, idx) => ({ ...b, order: (idx + 1) * 1000 }));
    const moves: ReorderBlocksRequestDto = {
      pageId: this.selectedPage.id,
      moves: this.blocks.map((b) => ({ blockId: b.id, newOrder: b.order, newParentBlockId: b.parentBlockId || null }))
    };
    this.stateService.queueReorder(moves);
    this.draggingId = null;
  }

  saveStatusLabel() {
    if (this.savingState === "saving") return this.i18n.t("notes.status.saving");
    if (this.savingState === "error") return this.i18n.t("notes.status.error");
    if (this.savingState === "saved") return this.i18n.t("notes.status.saved");
    return "";
  }

  retrySave() {
    this.stateService.retry();
  }

  toggleSharePanel() {
    if (!this.selectedPage) return;
    this.shareOpen = !this.shareOpen;
  }

  childrenOf(parentId: string | null): NotePageDto[] {
    return this.treeMap.get(parentId) || [];
  }

  listNumber(block: NoteBlockDto): number {
    if (block.type !== "numbered_list") return 0;
    const index = this.blocks.findIndex((b) => b.id === block.id);
    if (index === -1) return 1;
    let count = 1;
    for (let i = index - 1; i >= 0; i -= 1) {
      const prev = this.blocks[i];
      if (prev.type !== "numbered_list" || prev.parentBlockId !== block.parentBlockId) break;
      count += 1;
    }
    return count;
  }

  trackByPageId(_idx: number, page: NotePageDto) {
    return page.id;
  }

  trackByBlockId(_idx: number, block: NoteBlockDto) {
    return block.id;
  }

  private rebuildTree() {
    const map = new Map<string | null, NotePageDto[]>();
    for (const page of this.pages) {
      const key = page.parentId || null;
      const list = map.get(key) || [];
      list.push(page);
      map.set(key, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => a.title.localeCompare(b.title));
      map.set(key, list);
    }
    this.treeMap = map;
  }

  private isListBlock(block: NoteBlockDto) {
    return block.type === "bulleted_list" || block.type === "numbered_list";
  }

  private focusBlockByIndex(index: number) {
    if (index < 0 || index >= this.blocks.length) return;
    const el = this.blockEditors.get(index)?.nativeElement;
    el?.focus();
  }

  private focusBlockById(blockId: string) {
    const index = this.blocks.findIndex((b) => b.id === blockId);
    this.focusBlockByIndex(index);
  }

  private focusPending() {
    if (!this.pendingFocusId) return;
    this.focusBlockById(this.pendingFocusId);
    this.pendingFocusId = null;
  }

  private loadPinned() {
    try {
      const raw = localStorage.getItem("notes.pins");
      if (raw) {
        const data = JSON.parse(raw) as string[];
        this.pinnedIds = new Set(data);
      }
    } catch {
      this.pinnedIds = new Set();
    }
  }

  private persistPinned() {
    try {
      localStorage.setItem("notes.pins", JSON.stringify([...this.pinnedIds]));
    } catch {
      // Ignore storage errors.
    }
  }

}
