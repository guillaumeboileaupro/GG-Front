import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import {
  BirthdayDto,
  CalendarEventDto,
  CalendarNoteDto,
  CalendarRecurrenceDto,
  CalendarVisibility,
  ShareTargetType
} from "personal-cloud-shared";
import { I18nService } from "../../core/utils/i18n.service";
import { CalendarApiService, GoogleCalendarDto, GoogleCalendarEventDto } from "./calendar-api.service";
import { SharePanelComponent } from "../share-panel/share-panel.component";
import {
  addDays,
  addMonths,
  buildMonthCells,
  buildYearMonths,
  endOfMonth,
  endOfWeek,
  endOfYear,
  formatDayLabel,
  formatMonthTitle,
  formatTime,
  formatYearTitle,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear
} from "./calendar.util";

@Component({
  selector: "app-calendar",
  standalone: true,
  imports: [CommonModule, FormsModule, SharePanelComponent],
  templateUrl: "./calendar.component.html",
  styleUrls: ["./calendar.component.css"]
})
export class CalendarComponent implements OnInit {
  view: "month" | "week" | "year" = "month";
  current = new Date();

  events: CalendarEventDto[] = [];
  notes: CalendarNoteDto[] = [];
  birthdays: BirthdayDto[] = [];
  googleCalendars: GoogleCalendarDto[] = [];
  googleEvents: GoogleCalendarEventDto[] = [];

  loading = false;
  googleLoading = false;
  errorMessage = "";
  notesError = "";
  birthdaysError = "";
  searchError = "";
  googleError = "";
  googleConnected = false;
  googleEmail = "";
  googleScopes: string[] = [];
  googleSelectedCalendarId = "primary";
  googleEventDraft = { summary: "", description: "", location: "", startInput: "", endInput: "" };

  showBirthdays = true;
  showNotes = true;
  sidebarTab: "agenda" | "notes" | "birthdays" = "agenda";
  createMenuOpen = false;

  selectedDay: Date | null = new Date();
  searchQuery = "";
  searchResults: { events: CalendarEventDto[]; notes: CalendarNoteDto[] } | null = null;

  eventModalOpen = false;
  eventEditing: CalendarEventDto | null = null;
  eventDraft: EventDraft = this.defaultEventDraft();
  reminderInput = "30";
  weekdayPick: Record<number, boolean> = { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false, 0: false };
  hours = Array.from({ length: 24 }, (_, i) => i);
  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;

  noteModalOpen = false;
  noteEditing: CalendarNoteDto | null = null;
  noteDraft = { title: "", content: "", pinned: false, relatedDate: "" };

  birthdayModalOpen = false;
  birthdayEditing: BirthdayDto | null = null;
  birthdayDraft = { name: "", date: "", year: undefined as number | undefined, relation: "", notes: "", reminderDaysBefore: 7 };

  weekdayShortKeys = [
    "calendar.weekdays.short.mon",
    "calendar.weekdays.short.tue",
    "calendar.weekdays.short.wed",
    "calendar.weekdays.short.thu",
    "calendar.weekdays.short.fri",
    "calendar.weekdays.short.sat",
    "calendar.weekdays.short.sun"
  ];
  weekdayLongKeys = [
    "calendar.weekdays.long.mon",
    "calendar.weekdays.long.tue",
    "calendar.weekdays.long.wed",
    "calendar.weekdays.long.thu",
    "calendar.weekdays.long.fri",
    "calendar.weekdays.long.sat",
    "calendar.weekdays.long.sun"
  ];
  weekdayOptions = [
    { labelKey: "calendar.weekdays.short.mon", value: 1 },
    { labelKey: "calendar.weekdays.short.tue", value: 2 },
    { labelKey: "calendar.weekdays.short.wed", value: 3 },
    { labelKey: "calendar.weekdays.short.thu", value: 4 },
    { labelKey: "calendar.weekdays.short.fri", value: 5 },
    { labelKey: "calendar.weekdays.short.sat", value: 6 },
    { labelKey: "calendar.weekdays.short.sun", value: 0 }
  ];

  constructor(
    private calendar: CalendarApiService,
    private route: ActivatedRoute,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.restoreView();
    this.resetGoogleEventDraft();
    this.loadAll();
    this.loadGoogleIntegration();
    this.applyContactPrefillFromQuery();
  }

  loadAll() {
    this.loading = true;
    this.errorMessage = "";
    this.notesError = "";
    this.birthdaysError = "";
    this.searchError = "";
    const range = this.currentRange();

    this.calendar
      .listEvents({ from: range.start.toISOString(), to: range.end.toISOString(), view: this.view })
      .subscribe({
        next: (events) => {
          this.events = events;
          this.loading = false;
        },
        error: () => {
          this.errorMessage = this.i18n.t("calendar.error.loadFailed");
          this.loading = false;
        }
      });

    this.calendar.listNotes({ from: range.start.toISOString(), to: range.end.toISOString() }).subscribe({
      next: (notes) => {
        this.notes = [...notes].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
      },
      error: () => (this.notesError = this.i18n.t("calendar.error.notesUnavailable"))
    });

    this.calendar.listBirthdays().subscribe({
      next: (birthdays) => (this.birthdays = birthdays),
      error: () => (this.birthdaysError = this.i18n.t("calendar.error.birthdaysUnavailable"))
    });

    if (this.googleConnected) {
      this.loadGoogleEvents();
    }
  }

  restoreView() {
    try {
      const stored = localStorage.getItem("calendar:view");
      if (stored === "month" || stored === "week" || stored === "year") {
        this.view = stored;
      }
      const last = localStorage.getItem("calendar:date");
      if (last) {
        const parsed = new Date(last);
        if (!Number.isNaN(parsed.getTime())) this.current = parsed;
      }
    } catch {
      // ignore
    }
  }

  persistView() {
    try {
      localStorage.setItem("calendar:view", this.view);
      localStorage.setItem("calendar:date", this.current.toISOString());
    } catch {
      // ignore
    }
  }

  setView(view: "month" | "week" | "year") {
    this.view = view;
    this.persistView();
    this.loadAll();
  }

  goToday() {
    this.current = new Date();
    this.persistView();
    this.loadAll();
  }

  shift(direction: -1 | 1) {
    if (this.view === "month") {
      this.current = addMonths(this.current, direction);
    } else if (this.view === "week") {
      this.current = addDays(this.current, 7 * direction);
    } else {
      this.current = new Date(this.current.getFullYear() + direction, this.current.getMonth(), 1);
    }
    this.persistView();
    this.loadAll();
  }

  toggleCreateMenu() {
    this.createMenuOpen = !this.createMenuOpen;
  }

  closeCreateMenu() {
    this.createMenuOpen = false;
  }

  selectDay(day: Date) {
    this.selectedDay = day;
    this.sidebarTab = "agenda";
  }

  openEventModal(event?: CalendarEventDto, day?: Date) {
    this.closeCreateMenu();
    if (event) {
      this.eventEditing = event;
      this.eventDraft = this.toDraft(event);
    } else {
      this.eventEditing = null;
      this.eventDraft = this.defaultEventDraft(day);
    }
    this.syncWeekdayPick();
    this.eventModalOpen = true;
  }

  closeEventModal() {
    this.eventModalOpen = false;
  }

  openEventShare() {
    if (!this.eventEditing) return;
    this.shareTargetType = "calendar";
    this.shareTargetId = this.eventEditing.id;
    this.shareTargetName = this.eventEditing.title || this.i18n.t("calendar.event.untitled");
    this.sharePanelOpen = true;
  }

  closeSharePanel() {
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
  }

  saveEvent() {
    const payload = this.toPayload(this.eventDraft);
    if (!payload) return;
    if (this.eventEditing) {
      this.calendar.updateEvent(this.eventEditing.id, payload).subscribe({
        next: () => this.loadAll(),
        error: () => (this.errorMessage = this.i18n.t("calendar.error.eventSaveFailed"))
      });
    } else {
      this.calendar.createEvent(payload).subscribe({
        next: () => this.loadAll(),
        error: () => (this.errorMessage = this.i18n.t("calendar.error.eventCreateFailed"))
      });
    }
    this.closeEventModal();
  }

  deleteEvent(event: CalendarEventDto) {
    this.calendar.deleteEvent(event.id).subscribe({
      next: () => this.loadAll(),
      error: () => (this.errorMessage = this.i18n.t("calendar.error.deleteFailed"))
    });
  }

  addReminder() {
    const value = Number(this.reminderInput);
    if (Number.isNaN(value) || value < 0) return;
    if (!this.eventDraft.reminders.includes(value)) {
      this.eventDraft.reminders.push(value);
      this.eventDraft.reminders.sort((a, b) => a - b);
    }
    this.reminderInput = "";
  }

  removeReminder(value: number) {
    this.eventDraft.reminders = this.eventDraft.reminders.filter((r) => r !== value);
  }

  toggleWeekday(day: number) {
    this.weekdayPick[day] = !this.weekdayPick[day];
    this.eventDraft.recurrence.byWeekday = Object.entries(this.weekdayPick)
      .filter(([, enabled]) => enabled)
      .map(([key]) => Number(key));
  }

  private syncWeekdayPick() {
    const selected = new Set(this.eventDraft.recurrence.byWeekday ?? []);
    this.weekdayPick = { 0: false, 1: false, 2: false, 3: false, 4: false, 5: false, 6: false };
    selected.forEach((day) => {
      if (day in this.weekdayPick) this.weekdayPick[day] = true;
    });
    if (!selected.size) {
      this.weekdayPick[1] = true;
    }
  }

  openNoteModal(note?: CalendarNoteDto) {
    this.closeCreateMenu();
    if (note) {
      this.noteEditing = note;
      this.noteDraft = {
        title: note.title,
        content: note.content,
        pinned: note.pinned ?? false,
        relatedDate: note.relatedDate ? note.relatedDate.slice(0, 10) : ""
      };
    } else {
      this.noteEditing = null;
      this.noteDraft = { title: "", content: "", pinned: false, relatedDate: "" };
    }
    this.noteModalOpen = true;
  }

  closeNoteModal() {
    this.noteModalOpen = false;
  }

  saveNote() {
    const payload = {
      title: this.noteDraft.title.trim(),
      content: this.noteDraft.content.trim(),
      pinned: this.noteDraft.pinned,
      relatedDate: this.noteDraft.relatedDate || undefined
    };
    if (!payload.title || !payload.content) return;
    if (this.noteEditing) {
      this.calendar.updateNote(this.noteEditing.id, payload).subscribe({
        next: () => this.loadAll(),
        error: () => (this.notesError = this.i18n.t("calendar.error.noteSaveFailed"))
      });
    } else {
      this.calendar.createNote(payload).subscribe({
        next: () => this.loadAll(),
        error: () => (this.notesError = this.i18n.t("calendar.error.noteCreateFailed"))
      });
    }
    this.closeNoteModal();
  }

  deleteNote(note: CalendarNoteDto) {
    this.calendar.deleteNote(note.id).subscribe({
      next: () => this.loadAll(),
      error: () => (this.notesError = this.i18n.t("calendar.error.noteDeleteFailed"))
    });
  }

  openBirthdayModal(birthday?: BirthdayDto) {
    this.closeCreateMenu();
    if (birthday) {
      this.birthdayEditing = birthday;
      this.birthdayDraft = {
        name: birthday.name,
        date: birthday.date,
        year: birthday.year,
        relation: birthday.relation ?? "",
        notes: birthday.notes ?? "",
        reminderDaysBefore: birthday.reminderDaysBefore ?? 7
      };
    } else {
      this.birthdayEditing = null;
      this.birthdayDraft = { name: "", date: "", year: undefined, relation: "", notes: "", reminderDaysBefore: 7 };
    }
    this.birthdayModalOpen = true;
  }

  closeBirthdayModal() {
    this.birthdayModalOpen = false;
  }

  saveBirthday() {
    const payload = {
      name: this.birthdayDraft.name.trim(),
      date: this.birthdayDraft.date.trim(),
      year: this.birthdayDraft.year,
      relation: this.birthdayDraft.relation?.trim() || undefined,
      notes: this.birthdayDraft.notes?.trim() || undefined,
      reminderDaysBefore: this.birthdayDraft.reminderDaysBefore
    };
    if (!payload.name || !payload.date) return;
    if (this.birthdayEditing) {
      this.calendar.updateBirthday(this.birthdayEditing.id, payload).subscribe({
        next: () => this.loadAll(),
        error: () => (this.birthdaysError = this.i18n.t("calendar.error.birthdaySaveFailed"))
      });
    } else {
      this.calendar.createBirthday(payload).subscribe({
        next: () => this.loadAll(),
        error: () => (this.birthdaysError = this.i18n.t("calendar.error.birthdayCreateFailed"))
      });
    }
    this.closeBirthdayModal();
  }

  deleteBirthday(birthday: BirthdayDto) {
    this.calendar.deleteBirthday(birthday.id).subscribe({
      next: () => this.loadAll(),
      error: () => (this.birthdaysError = this.i18n.t("calendar.error.deleteFailed"))
    });
  }

  search() {
    const q = this.searchQuery.trim();
    if (!q) {
      this.searchResults = null;
      return;
    }
    const range = this.currentRange();
    this.calendar.search(q, range.start.toISOString(), range.end.toISOString()).subscribe({
      next: (results) => (this.searchResults = results),
      error: () => (this.searchError = this.i18n.t("calendar.error.searchFailed"))
    });
  }

  clearSearch() {
    this.searchQuery = "";
    this.searchResults = null;
  }

  loadGoogleIntegration() {
    this.googleLoading = true;
    this.googleError = "";
    this.calendar.googleStatus().subscribe({
      next: (status) => {
        this.googleConnected = status.connected === true;
        this.googleEmail = status.email || "";
        this.googleScopes = status.scopes || [];
        if (!this.googleConnected) {
          this.googleCalendars = [];
          this.googleEvents = [];
          this.googleLoading = false;
          return;
        }
        this.calendar.listGoogleCalendars().subscribe({
          next: (response) => {
            this.googleCalendars = response.items || [];
            const preferred = this.googleCalendars.find((item) => item.primary)?.id || this.googleCalendars[0]?.id || "primary";
            this.googleSelectedCalendarId = preferred;
            this.loadGoogleEvents();
          },
          error: () => {
            this.googleLoading = false;
            this.googleError = this.i18n.t("calendar.google.error.loadCalendars");
          }
        });
      },
      error: () => {
        this.googleLoading = false;
        this.googleConnected = false;
        this.googleError = this.i18n.t("calendar.google.error.status");
      }
    });
  }

  refreshGoogle() {
    this.loadGoogleIntegration();
  }

  openGoogleSettings() {
    window.location.href = "/settings";
  }

  onGoogleCalendarChange() {
    this.loadGoogleEvents();
  }

  createGoogleEvent() {
    if (!this.googleConnected || this.googleLoading) return;
    const summary = this.googleEventDraft.summary.trim();
    if (!summary) {
      this.googleError = this.i18n.t("calendar.google.error.summary");
      return;
    }

    const start = new Date(this.googleEventDraft.startInput);
    const end = new Date(this.googleEventDraft.endInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      this.googleError = this.i18n.t("calendar.google.error.dates");
      return;
    }
    if (end.getTime() <= start.getTime()) {
      this.googleError = this.i18n.t("calendar.google.error.dates");
      return;
    }

    this.googleLoading = true;
    this.googleError = "";
    this.calendar.createGoogleEvent({
      calendarId: this.googleSelectedCalendarId || "primary",
      summary,
      description: this.googleEventDraft.description.trim() || undefined,
      location: this.googleEventDraft.location.trim() || undefined,
      start: start.toISOString(),
      end: end.toISOString()
    }).subscribe({
      next: () => {
        this.resetGoogleEventDraft();
        this.loadGoogleEvents();
      },
      error: () => {
        this.googleLoading = false;
        this.googleError = this.i18n.t("calendar.google.error.create");
      }
    });
  }

  private loadGoogleEvents() {
    if (!this.googleConnected) return;
    this.googleLoading = true;
    this.googleError = "";
    this.calendar.listGoogleUpcoming({
      calendarId: this.googleSelectedCalendarId || "primary",
      max: 10
    }).subscribe({
      next: (response) => {
        this.googleEvents = response.items || [];
        this.googleLoading = false;
      },
      error: () => {
        this.googleLoading = false;
        this.googleError = this.i18n.t("calendar.google.error.loadEvents");
      }
    });
  }

  private resetGoogleEventDraft() {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    this.googleEventDraft = {
      summary: "",
      description: "",
      location: "",
      startInput: start.toISOString().slice(0, 16),
      endInput: end.toISOString().slice(0, 16)
    };
  }

  monthCells() {
    return buildMonthCells(this.current);
  }

  weekDays() {
    const start = startOfWeek(this.current);
    return Array.from({ length: 7 }, (_, idx) => addDays(start, idx));
  }

  yearMonths() {
    return buildYearMonths(this.current);
  }

  monthCellsFor(month: Date) {
    return buildMonthCells(month);
  }

  isSameDay(a: Date, b: Date) {
    return sameDay(a, b);
  }

  monthTitle() {
    return formatMonthTitle(this.current, this.i18n.getLocale());
  }

  yearTitle() {
    return formatYearTitle(this.current);
  }

  dayLabel(date: Date) {
    return formatDayLabel(date, this.i18n.getLocale());
  }

  formatTimeLabel(date: string) {
    return formatTime(new Date(date), this.i18n.getLocale());
  }

  eventsForDay(date: Date) {
    return this.events.filter((event) => this.occursOn(event, date));
  }

  eventsForWeekDay(date: Date) {
    return this.eventsForDay(date).filter((event) => !event.allDay);
  }

  allDayEventsForDay(date: Date) {
    return this.eventsForDay(date).filter((event) => event.allDay);
  }

  gridRowFor(event: CalendarEventDto) {
    const start = new Date(event.startAt);
    const end = new Date(event.endAt);
    const startRow = start.getHours() * 2 + (start.getMinutes() >= 30 ? 2 : 1);
    const endRow = end.getHours() * 2 + (end.getMinutes() >= 30 ? 2 : 1);
    const span = Math.max(1, endRow - startRow);
    return `${startRow} / span ${span}`;
  }

  notesForDay(date: Date) {
    return this.notes.filter((note) => note.relatedDate && sameDay(new Date(note.relatedDate), date));
  }

  birthdaysForDay(date: Date) {
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    return this.birthdays.filter((b) => b.date === `${mm}-${dd}`);
  }

  occursOn(event: CalendarEventDto, date: Date) {
    const start = startOfDay(new Date(event.startAt));
    const end = startOfDay(new Date(event.endAt));
    return date >= start && date <= end;
  }

  currentRange() {
    if (this.view === "week") {
      return { start: startOfWeek(this.current), end: endOfWeek(this.current) };
    }
    if (this.view === "year") {
      return { start: startOfYear(this.current), end: endOfYear(this.current) };
    }
    return { start: startOfMonth(this.current), end: endOfMonth(this.current) };
  }

  dayRangeLabel(date: Date) {
    return date.toLocaleDateString(this.i18n.getLocale(), { weekday: "long", day: "2-digit", month: "long" });
  }

  private defaultEventDraft(day?: Date): EventDraft {
    const base = day ? startOfDay(day) : new Date();
    const start = new Date(base);
    start.setHours(9, 0, 0, 0);
    const end = new Date(start);
    end.setHours(start.getHours() + 1);
    return {
      title: "",
      description: "",
      location: "",
      startInput: start.toISOString().slice(0, 16),
      endInput: end.toISOString().slice(0, 16),
      allDay: false,
      timezone: "local",
      colorTag: "",
      visibility: "private" as const,
      reminders: [30],
      recurrence: {
        freq: "none",
        interval: 1,
        byWeekday: [1],
        until: ""
      } as CalendarRecurrenceDto,
      notes: ""
    };
  }

  private toDraft(event: CalendarEventDto): EventDraft {
    return {
      title: event.title,
      description: event.description ?? "",
      location: event.location ?? "",
      startInput: event.startAt.slice(0, 16),
      endInput: event.endAt.slice(0, 16),
      allDay: event.allDay ?? false,
      timezone: event.timezone ?? "local",
      colorTag: event.colorTag ?? "",
      visibility: (event.visibility ?? "private") as "private" | "shared",
      reminders: event.reminders?.length ? [...event.reminders] : [30],
      recurrence: event.recurrence ?? ({ freq: "none", interval: 1, byWeekday: [1] } as CalendarRecurrenceDto),
      notes: event.notes ?? ""
    };
  }

  private toPayload(draft: EventDraft) {
    if (!draft.title.trim()) return null;
    const start = new Date(draft.startInput);
    const end = new Date(draft.endInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    const recurrence: CalendarRecurrenceDto = {
      ...(draft.recurrence ?? { freq: "none" })
    };
    if (recurrence.until) {
      const untilDate = new Date(recurrence.until);
      if (Number.isNaN(untilDate.getTime())) {
        delete recurrence.until;
      } else {
        recurrence.until = untilDate.toISOString();
      }
    } else {
      delete recurrence.until;
    }
    if (recurrence.freq === "none") {
      delete recurrence.byWeekday;
      delete recurrence.interval;
      delete recurrence.count;
      delete recurrence.until;
    }
    return {
      title: draft.title.trim(),
      description: draft.description.trim() || undefined,
      location: draft.location.trim() || undefined,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      allDay: draft.allDay,
      timezone: draft.timezone,
      colorTag: draft.colorTag || undefined,
      visibility: draft.visibility,
      reminders: draft.reminders,
      recurrence: recurrence,
      notes: draft.notes.trim() || undefined
    };
  }

  private applyContactPrefillFromQuery() {
    const prefill = (this.route.snapshot.queryParamMap.get("prefill") || "").trim().toLowerCase();
    if (prefill !== "contact") return;

    const name = this.cleanQueryParam(this.route.snapshot.queryParamMap.get("name"));
    const email = this.cleanQueryParam(this.route.snapshot.queryParamMap.get("email"));
    const phone = this.cleanQueryParam(this.route.snapshot.queryParamMap.get("phone"));
    const company = this.cleanQueryParam(this.route.snapshot.queryParamMap.get("company"));
    const location = this.cleanQueryParam(this.route.snapshot.queryParamMap.get("location"));
    const notes = this.cleanQueryParam(this.route.snapshot.queryParamMap.get("notes"));

    this.openEventModal(undefined, new Date());
    this.eventDraft.title = name
      ? this.i18n.t("calendar.prefill.contactTitle", undefined, { name })
      : this.i18n.t("calendar.create.event");
    this.eventDraft.location = location || "";

    const descriptionLines: string[] = [];
    if (email) descriptionLines.push(`Email: ${email}`);
    if (phone) descriptionLines.push(`Tel: ${phone}`);
    if (company) descriptionLines.push(`${this.i18n.t("contacts.form.company")}: ${company}`);
    if (notes) descriptionLines.push(`${this.i18n.t("contacts.form.notes")}: ${notes}`);
    this.eventDraft.description = descriptionLines.join("\n");
    this.eventDraft.notes = notes || "";

    this.clearContactPrefillQuery();
  }

  private clearContactPrefillQuery() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        prefill: null,
        name: null,
        email: null,
        phone: null,
        company: null,
        location: null,
        notes: null
      },
      queryParamsHandling: "merge",
      replaceUrl: true
    });
  }

  private cleanQueryParam(value: string | null): string {
    return (value || "").trim();
  }
}

type EventDraft = {
  title: string;
  description: string;
  location: string;
  startInput: string;
  endInput: string;
  allDay: boolean;
  timezone: string;
  colorTag: string;
  visibility: CalendarVisibility;
  reminders: number[];
  recurrence: CalendarRecurrenceDto;
  notes: string;
};
